/**
 * VictorADS Server-Authoritative Cloud Functions (v1.2.1)
 *
 * Security model:
 * - Firestore rules forbid clients from modifying wallet balance, coins, adsWatched,
 *   subscriptionTier, role, purchasedDataGB, or verified payment/withdrawal statuses.
 * - All financial mutations run inside atomic Firestore transactions on the server.
 * - Ad rewards & durations are looked up server-side (never trusted from client input).
 * - Payment gateway secrets (Razorpay, PhonePe, PayPal) are read exclusively from
 *   environment variables / Firebase Secrets — never in client JS.
 */

const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const crypto = require('crypto');

initializeApp();
const db = getFirestore();

const DAILY_CAP_MB = 10240; // 10 GB daily cap
const MIN_WITHDRAWAL_INR = 250;
const BANDWIDTH_MIN_INTERVAL_MS = 8000; // Minimum 8s between bandwidth yield ticks
const GROSS_INR_PER_MB = 0.05; // ₹0.05 gross/MB -> ₹0.035/MB net user share (70%)

// Authoritative server-side ad format reward catalog (gross INR & required duration)
const AD_REWARD_CATALOG = {
  app_open: { grossReward: 1.43, duration: 5, format: 'App Open' },
  anchored_adaptive_banner: { grossReward: 0.71, duration: 5, format: 'Banner' },
  inline_adaptive_banner: { grossReward: 1.07, duration: 5, format: 'Inline Adaptive Banner' },
  fixed_size_banner: { grossReward: 0.71, duration: 5, format: 'Fixed Size Banner' },
  interstitial: { grossReward: 3.57, duration: 5, format: 'Interstitial' },
  rewarded: { grossReward: 5.00, duration: 15, format: 'Rewarded Ads' },
  rewarded_interstitial: { grossReward: 4.29, duration: 10, format: 'Rewarded Interstitial' },
  native: { grossReward: 2.14, duration: 5, format: 'Native Advanced' },
  native_video: { grossReward: 2.86, duration: 8, format: 'Native Advanced Video' },
  picture_in_picture: { grossReward: 1.79, duration: 5, format: 'Picture-in-picture' }
};

const SUBSCRIPTION_PLANS = {
  vip_ad_free: { name: 'VIP Ad-Free Member', monthlyPrice: 299, annualPrice: 2870 },
  data_trader_pro: { name: 'Data Trader Pro', monthlyPrice: 499, annualPrice: 4790 },
  enterprise_supporter: { name: 'Enterprise Supporter', monthlyPrice: 999, annualPrice: 9590 }
};

async function assertAuthenticated(request) {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  return request.auth;
}

async function assertAdmin(request) {
  const auth = await assertAuthenticated(request);
  if (auth.token && auth.token.admin === true) {
    return auth;
  }
  const adminDoc = await db.collection('admins').doc(auth.uid).get();
  if (!adminDoc.exists) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return auth;
}

async function createNotification(uid, { title, body, category = 'system', metadata = {} }) {
  const notifRef = db.collection('users').doc(uid).collection('notifications').doc();
  await notifRef.set({
    id: notifRef.id,
    title,
    body,
    category,
    metadata,
    read: false,
    createdAt: FieldValue.serverTimestamp()
  });
}

async function writeAuditLog(uid, type, message) {
  const logRef = db.collection('users').doc(uid).collection('logs').doc();
  await logRef.set({
    id: logRef.id,
    type,
    message,
    createdAt: FieldValue.serverTimestamp()
  });
}

/**
 * Shared transactional helper: marks a paymentOrder verified and unlocks
 * subscription or upcoming data feed access idempotently.
 */
function applyVerifiedOrderInTx(tx, orderRef, order, verifierId, extraPatch = {}) {
  if (order.status === 'verified') {
    return { alreadyVerified: true, unlockedPlan: null };
  }

  let unlockedPlan = null;
  tx.update(orderRef, {
    status: 'verified',
    verifiedBy: verifierId,
    verifiedAt: FieldValue.serverTimestamp(),
    ...extraPatch
  });

  if (order.purpose === 'subscription' && order.planId && SUBSCRIPTION_PLANS[order.planId]) {
    const plan = SUBSCRIPTION_PLANS[order.planId];
    unlockedPlan = plan.name;
    const days = order.billingCycle === 'annual' ? 365 : 30;
    const periodEnd = new Date(Date.now() + days * 86400000).toISOString();

    tx.update(db.collection('users').doc(order.uid), {
      subscriptionTier: plan.name,
      updatedAt: FieldValue.serverTimestamp()
    });

    tx.set(db.collection('subscriptions').doc(order.uid), {
      uid: order.uid,
      planId: order.planId,
      planName: plan.name,
      billingCycle: order.billingCycle || 'monthly',
      gateway: order.gateway,
      orderId: order.id,
      status: 'active',
      autoRenew: true,
      currentPeriodEnd: periodEnd,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  } else if (order.purpose === 'upcoming_data_feed' && order.planId) {
    const dataOrderRef = db.collection('dataOrders').doc(order.id);
    tx.set(dataOrderRef, {
      id: order.id,
      buyerUid: order.uid,
      feedId: order.planId,
      amount: Number(order.amount || 0),
      gateway: order.gateway,
      status: 'reserved',
      createdAt: FieldValue.serverTimestamp()
    }, { merge: true });
  }

  return { alreadyVerified: false, unlockedPlan };
}

/**
 * 1. Atomic Rewarded / AdMob View Credit (70% User / 30% Admin Vault)
 * Server-authoritative: looks up ad reward & duration from Firestore or AD_REWARD_CATALOG.
 */
exports.claimAdReward = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { adId, unitKey, format, mediationAdapter = 'GoogleAdMob', isTestAd = false } = request.data || {};

  if (!adId || typeof adId !== 'string') {
    throw new HttpsError('invalid-argument', 'Valid adId is required.');
  }

  let serverAd = null;
  const adSnap = await db.collection('ads').doc(adId).get();
  if (adSnap.exists) {
    const adData = adSnap.data();
    if (adData.active === false) {
      throw new HttpsError('failed-precondition', 'This ad campaign is no longer active.');
    }
    const reward = Number(adData.reward || 0);
    if (reward <= 0 || reward > 25) {
      throw new HttpsError('failed-precondition', 'Invalid ad campaign reward configuration.');
    }
    serverAd = {
      grossReward: reward,
      duration: Math.max(5, Number(adData.duration || 15)),
      format: adData.format || format || 'Rewarded Ads',
      unitId: adData.unitId || ''
    };
  } else {
    const normalizedKey = (unitKey || adId.replace(/^ad_/, '')).toLowerCase();
    const catalogEntry = AD_REWARD_CATALOG[normalizedKey];
    if (!catalogEntry) {
      throw new HttpsError('not-found', 'Unknown ad unit or campaign.');
    }
    serverAd = { ...catalogEntry, unitId: '' };
  }

  const userRef = db.collection('users').doc(uid);
  const vaultRef = db.collection('adminVault').doc('stats');
  const eventRef = userRef.collection('adEvents').doc();

  const result = await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User profile not found.');
    }
    const user = userSnap.data();

    if (user.role === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is suspended.');
    }

    // Server-side cooldown check based on ad duration
    const requiredCooldownMs = Math.max(4000, (serverAd.duration - 1) * 1000);
    const lastAdMs = user.lastAdClaimMs || 0;
    const nowMs = Date.now();
    if (nowMs - lastAdMs < requiredCooldownMs) {
      const waitSec = Math.ceil((requiredCooldownMs - (nowMs - lastAdMs)) / 1000);
      throw new HttpsError('resource-exhausted', `Please wait ${waitSec}s before claiming the next ad reward.`);
    }

    const customerShare = Math.round(serverAd.grossReward * 0.70 * 100) / 100;
    const adminShare = Math.round(serverAd.grossReward * 0.30 * 100) / 100;
    const coinsEarned = Math.round(customerShare * 10);

    tx.update(userRef, {
      balance: FieldValue.increment(customerShare),
      coins: FieldValue.increment(coinsEarned),
      adsWatched: FieldValue.increment(1),
      lastAdClaimMs: nowMs,
      updatedAt: FieldValue.serverTimestamp()
    });

    if (adSnap.exists) {
      tx.update(db.collection('ads').doc(adId), {
        views: FieldValue.increment(1)
      });
    }

    tx.set(vaultRef, {
      adminCommissionPool: FieldValue.increment(adminShare),
      totalAdImpressions: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(eventRef, {
      id: eventRef.id,
      adId,
      format: serverAd.format,
      unitId: serverAd.unitId,
      grossReward: serverAd.grossReward,
      customerShare,
      adminShare,
      coinsEarned,
      mediationAdapter: String(mediationAdapter || 'GoogleAdMob').slice(0, 64),
      isTestAd: Boolean(isTestAd),
      createdAt: FieldValue.serverTimestamp()
    });

    return { customerShare, adminShare, coinsEarned, format: serverAd.format };
  });

  await Promise.all([
    writeAuditLog(uid, 'Ad Yield', `Earned +₹${result.customerShare.toFixed(2)} (${result.coinsEarned} Coins) via ${result.format}`),
    createNotification(uid, {
      title: 'Ad Reward Credited',
      body: `+₹${result.customerShare.toFixed(2)} & ${result.coinsEarned} VictorCoins added to your wallet.`,
      category: 'reward'
    })
  ]);

  return result;
});

/**
 * 2. Atomic Bandwidth Yield Credit (10 GB Daily Cap + 8s tick rate limit enforced server-side)
 */
exports.recordBandwidthYield = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { dataMB } = request.data || {};

  if (typeof dataMB !== 'number' || !Number.isFinite(dataMB) || dataMB <= 0 || dataMB > 25) {
    throw new HttpsError('invalid-argument', 'Invalid bandwidth tick delta (0 < MB <= 25).');
  }

  const userRef = db.collection('users').doc(uid);
  const vaultRef = db.collection('adminVault').doc('stats');

  const result = await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User profile not found.');
    }
    const user = userSnap.data();

    if (user.role === 'suspended') {
      throw new HttpsError('permission-denied', 'Account is suspended.');
    }

    const nowMs = Date.now();
    const lastTickMs = user.lastBandwidthTickMs || 0;
    if (nowMs - lastTickMs < BANDWIDTH_MIN_INTERVAL_MS) {
      throw new HttpsError('resource-exhausted', 'Bandwidth heartbeat too frequent.');
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const currentTodayMB = user.lastBandwidthDate === todayDate ? (user.todaySharedMB || 0) : 0;
    const newTodayMB = Math.round((currentTodayMB + dataMB) * 10000) / 10000;

    if (newTodayMB > DAILY_CAP_MB) {
      throw new HttpsError('resource-exhausted', 'Daily 10 GB bandwidth cap reached.');
    }

    const grossAmount = Math.round(dataMB * GROSS_INR_PER_MB * 10000) / 10000;
    const isVip = user.subscriptionTier === 'VIP Ad-Free Member';
    const bonusMultiplier = isVip ? 1.2 : 1.0;
    const customerShare = Math.round(grossAmount * 0.70 * bonusMultiplier * 10000) / 10000;
    const adminShare = Math.round(grossAmount * 0.30 * 10000) / 10000;
    const coinsEarned = Math.round(customerShare * 10);

    tx.update(userRef, {
      balance: FieldValue.increment(customerShare),
      coins: FieldValue.increment(coinsEarned),
      dataSharedMB: FieldValue.increment(dataMB),
      todaySharedMB: newTodayMB,
      lastBandwidthDate: todayDate,
      lastBandwidthTickMs: nowMs,
      updatedAt: FieldValue.serverTimestamp()
    });

    tx.set(vaultRef, {
      adminCommissionPool: FieldValue.increment(adminShare),
      totalBandwidthMB: FieldValue.increment(dataMB),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    return { customerShare, coinsEarned, todaySharedMB: newTodayMB };
  });

  return result;
});

/**
 * 3. Atomic Withdrawal Request (Google Pay, PhonePe, PayPal, UPI, Bank NEFT/IMPS, Amazon Pay)
 */
exports.requestWithdrawal = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { amount, method, destination, holderName = '' } = request.data || {};

  const allowedMethods = ['GOOGLE_PAY', 'PHONEPE', 'PAYPAL', 'UPI', 'BANK_NEFT', 'AMAZON_PAY'];
  const numAmt = Number(amount);

  if (!allowedMethods.includes(method)) {
    throw new HttpsError('invalid-argument', 'Unsupported payout method.');
  }
  if (!Number.isFinite(numAmt) || numAmt < MIN_WITHDRAWAL_INR) {
    throw new HttpsError('invalid-argument', `Minimum payout is ₹${MIN_WITHDRAWAL_INR}.`);
  }
  if (!destination || typeof destination !== 'string' || destination.trim().length < 4) {
    throw new HttpsError('invalid-argument', 'Valid payout destination is required.');
  }

  const userRef = db.collection('users').doc(uid);
  const txRef = db.collection('withdrawals').doc();

  const txRecord = await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User account not found.');
    }
    const user = userSnap.data();
    const balance = Number(user.balance || 0);

    if (balance < numAmt) {
      throw new HttpsError('failed-precondition', `Insufficient balance (₹${balance.toFixed(2)}).`);
    }

    tx.update(userRef, {
      balance: Math.round((balance - numAmt) * 100) / 100,
      updatedAt: FieldValue.serverTimestamp()
    });

    const record = {
      id: txRef.id,
      uid,
      userEmail: user.email || '',
      amount: numAmt,
      method,
      address: destination.trim(),
      holderName: String(holderName || '').trim(),
      status: 'pending_review',
      reference: `REQ-${Date.now().toString().slice(-10)}`,
      date: new Date().toISOString().split('T')[0],
      createdAt: FieldValue.serverTimestamp()
    };

    tx.set(txRef, record);
    return record;
  });

  await Promise.all([
    writeAuditLog(uid, 'Withdrawal', `Requested ₹${numAmt.toFixed(2)} via ${method} (${destination})`),
    createNotification(uid, {
      title: 'Withdrawal Request Submitted',
      body: `₹${numAmt.toFixed(2)} via ${method} is queued for payout verification.`,
      category: 'payout'
    })
  ]);

  return txRecord;
});

/**
 * 4. Admin Review Withdrawal (Approve with payout ref OR Reject with atomic refund)
 */
exports.adminReviewWithdrawal = onCall(async (request) => {
  const adminAuth = await assertAdmin(request);
  const { txId, decision, payoutReference = '' } = request.data || {};

  if (!txId || !['approved', 'rejected'].includes(decision)) {
    throw new HttpsError('invalid-argument', 'Valid txId and decision (approved/rejected) required.');
  }

  const txRef = db.collection('withdrawals').doc(txId);
  let targetUid = null;
  let txAmount = 0;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(txRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Withdrawal record not found.');
    }
    const w = snap.data();
    if (w.status !== 'pending_review') {
      throw new HttpsError('failed-precondition', 'Withdrawal has already been processed.');
    }

    targetUid = w.uid;
    txAmount = Number(w.amount);

    if (decision === 'approved') {
      tx.update(txRef, {
        status: 'Approved & Dispatched',
        reference: payoutReference || w.reference,
        reviewedBy: adminAuth.uid,
        reviewedAt: FieldValue.serverTimestamp()
      });
    } else {
      const userRef = db.collection('users').doc(w.uid);
      tx.update(userRef, {
        balance: FieldValue.increment(txAmount),
        updatedAt: FieldValue.serverTimestamp()
      });
      tx.update(txRef, {
        status: 'Rejected (Refunded)',
        reviewedBy: adminAuth.uid,
        reviewedAt: FieldValue.serverTimestamp()
      });
    }
  });

  if (targetUid) {
    await createNotification(targetUid, {
      title: decision === 'approved' ? 'Payout Dispatched' : 'Withdrawal Refunded',
      body: decision === 'approved'
        ? `Your ₹${txAmount.toFixed(2)} payout has been approved. Ref: ${payoutReference || 'Processed'}`
        : `Your ₹${txAmount.toFixed(2)} withdrawal was declined and refunded to your wallet.`,
      category: 'payout'
    });
  }

  return { ok: true, txId, decision };
});

/**
 * 5. PhonePe Checkout Initiation + Webhook Verification
 */
exports.initiatePhonePePayment = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { amount, purpose = 'subscription', planId = '', billingCycle = 'monthly' } = request.data || {};
  const numAmt = Number(amount);
  if (!Number.isFinite(numAmt) || numAmt <= 0) {
    throw new HttpsError('invalid-argument', 'Valid positive amount required.');
  }

  const merchantId = process.env.PHONEPE_MERCHANT_ID;
  const saltKey = process.env.PHONEPE_SALT_KEY;
  const saltIndex = process.env.PHONEPE_SALT_INDEX || '1';
  const apiBase = process.env.PHONEPE_ENV === 'production'
    ? 'https://api.phonepe.com/apis/hermes'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';

  if (!merchantId || !saltKey) {
    return {
      configured: false,
      message: 'PhonePe merchant credentials (PHONEPE_MERCHANT_ID, PHONEPE_SALT_KEY) not configured on server.'
    };
  }

  const orderId = `PP_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
  const orderRef = db.collection('paymentOrders').doc(orderId);

  await orderRef.set({
    id: orderId,
    uid: auth.uid,
    userEmail: auth.token.email || '',
    amount: numAmt,
    currency: 'INR',
    gateway: 'phonepe',
    purpose,
    planId,
    billingCycle,
    status: 'created',
    createdAt: FieldValue.serverTimestamp()
  });

  const payload = {
    merchantId,
    merchantTransactionId: orderId,
    merchantUserId: auth.uid,
    amount: Math.round(numAmt * 100),
    redirectUrl: `${process.env.APP_BASE_URL || 'https://victorads.vercel.app'}/subscriptions?orderId=${orderId}`,
    redirectMode: 'REDIRECT',
    callbackUrl: `${process.env.FUNCTIONS_BASE_URL || ''}/phonePeWebhook`,
    paymentInstrument: { type: 'PAY_PAGE' }
  };

  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
  const checksum = crypto.createHash('sha256').update(`${base64Payload}/pg/v1/pay${saltKey}`).digest('hex') + `###${saltIndex}`;

  const resp = await fetch(`${apiBase}/pg/v1/pay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-VERIFY': checksum },
    body: JSON.stringify({ request: base64Payload })
  });
  const data = await resp.json();

  if (!data.success) {
    throw new HttpsError('internal', data.message || 'PhonePe gateway error.');
  }

  return {
    configured: true,
    orderId,
    redirectUrl: data.data?.instrumentResponse?.redirectInfo?.url
  };
});

exports.phonePeWebhook = onRequest(async (req, res) => {
  try {
    const saltKey = process.env.PHONEPE_SALT_KEY;
    const saltIndex = process.env.PHONEPE_SALT_INDEX || '1';
    if (!saltKey) {
      res.status(503).send('PhonePe not configured');
      return;
    }

    const xVerify = req.headers['x-verify'] || '';
    const base64Response = req.body?.response;
    if (!base64Response || typeof base64Response !== 'string') {
      res.status(400).send('Invalid payload');
      return;
    }

    const expected = crypto.createHash('sha256').update(`${base64Response}${saltKey}`).digest('hex') + `###${saltIndex}`;
    if (xVerify !== expected) {
      res.status(401).send('Checksum mismatch');
      return;
    }

    const decoded = JSON.parse(Buffer.from(base64Response, 'base64').toString('utf8'));
    const orderId = decoded?.data?.merchantTransactionId;
    if (!orderId) {
      res.status(400).send('Missing orderId');
      return;
    }

    if (decoded.code === 'PAYMENT_SUCCESS') {
      const orderRef = db.collection('paymentOrders').doc(orderId);
      let targetUid = null;
      let unlockedPlan = null;

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(orderRef);
        if (!snap.exists) return;
        const order = snap.data();
        targetUid = order.uid;
        const outcome = applyVerifiedOrderInTx(tx, orderRef, order, 'phonepe_webhook', {
          referenceId: decoded?.data?.transactionId || orderId
        });
        unlockedPlan = outcome.unlockedPlan;
      });

      if (targetUid) {
        await createNotification(targetUid, {
          title: 'PhonePe Payment Verified',
          body: unlockedPlan ? `Your ${unlockedPlan} subscription is now active!` : `Order ${orderId} verified.`,
          category: 'payment'
        });
      }
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    res.status(500).send(err.message || 'Webhook error');
  }
});

/**
 * 6. PayPal Order Creation & Server-Side Capture
 */
async function getPayPalAccessToken() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !secret) return null;

  const base = process.env.PAYPAL_ENV === 'production'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';

  const auth = Buffer.from(`${clientId}:${secret}`).toString('base64');
  const res = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  const json = await res.json();
  return { token: json.access_token, base };
}

exports.createPayPalOrder = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { amountInr, purpose = 'subscription', planId = '', billingCycle = 'monthly' } = request.data || {};
  const numInr = Number(amountInr);
  if (!Number.isFinite(numInr) || numInr <= 0) {
    throw new HttpsError('invalid-argument', 'Valid amount required.');
  }

  const usdAmount = Math.max(1.00, Math.round((numInr / 84) * 100) / 100).toFixed(2);
  const pp = await getPayPalAccessToken();

  if (!pp || !pp.token) {
    return {
      configured: false,
      usdAmount,
      message: 'PayPal server credentials (PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET) not configured.'
    };
  }

  const appBase = process.env.APP_BASE_URL || 'https://victorads.vercel.app';
  const res = await fetch(`${pp.base}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${pp.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: { currency_code: 'USD', value: usdAmount },
        custom_id: `${auth.uid}:${purpose}:${planId}:${billingCycle}`
      }],
      application_context: {
        return_url: `${appBase}/subscriptions?paypalCapture=1`,
        cancel_url: `${appBase}/subscriptions?paypalCanceled=1`
      }
    })
  });
  const order = await res.json();
  if (!order.id) {
    throw new HttpsError('internal', order.message || 'PayPal order creation failed.');
  }

  await db.collection('paymentOrders').doc(order.id).set({
    id: order.id,
    uid: auth.uid,
    userEmail: auth.token.email || '',
    amount: numInr,
    usdAmount: Number(usdAmount),
    currency: 'USD',
    gateway: 'paypal',
    purpose,
    planId,
    billingCycle,
    status: 'created',
    createdAt: FieldValue.serverTimestamp()
  });

  const approveLink = (order.links || []).find((l) => l.rel === 'approve')?.href;
  return { configured: true, orderId: order.id, usdAmount, approveLink };
});

exports.capturePayPalOrder = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { orderId } = request.data || {};
  if (!orderId) {
    throw new HttpsError('invalid-argument', 'PayPal orderId is required.');
  }

  const pp = await getPayPalAccessToken();
  if (!pp || !pp.token) {
    throw new HttpsError('failed-precondition', 'PayPal credentials not configured on server.');
  }

  const orderRef = db.collection('paymentOrders').doc(orderId);
  const preSnap = await orderRef.get();
  if (!preSnap.exists || preSnap.data().uid !== auth.uid) {
    throw new HttpsError('permission-denied', 'Order does not belong to current user.');
  }

  const capRes = await fetch(`${pp.base}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${pp.token}`,
      'Content-Type': 'application/json'
    }
  });
  const capJson = await capRes.json();
  if (capJson.status !== 'COMPLETED') {
    throw new HttpsError('failed-precondition', capJson.message || 'PayPal capture not completed.');
  }

  let unlockedPlan = null;
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Order not found.');
    const outcome = applyVerifiedOrderInTx(tx, orderRef, snap.data(), 'paypal_capture', {
      referenceId: capJson.id || orderId
    });
    unlockedPlan = outcome.unlockedPlan;
  });

  await createNotification(auth.uid, {
    title: 'PayPal Payment Verified',
    body: unlockedPlan ? `Your ${unlockedPlan} subscription is now active!` : `PayPal order ${orderId} captured.`,
    category: 'payment'
  });

  return { ok: true, orderId, verified: true, unlockedPlan };
});

/**
 * 6.5 Razorpay Order Creation & HMAC-SHA256 Signature Verification
 */
exports.createRazorpayOrder = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { amountInr, purpose = 'donation', planId = '', billingCycle = 'monthly' } = request.data || {};
  const numInr = Number(amountInr);
  if (!Number.isFinite(numInr) || numInr <= 0) {
    throw new HttpsError('invalid-argument', 'Valid positive amount required.');
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return {
      configured: false,
      donateLink: 'https://razorpay.me/@victorezhil',
      message: 'Razorpay API keys not configured on server; use razorpay.me/@victorezhil and submit payment reference.'
    };
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const resp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      amount: Math.round(numInr * 100),
      currency: 'INR',
      receipt: `vads_${Date.now()}`,
      notes: { uid: auth.uid, purpose, planId, billingCycle }
    })
  });
  const order = await resp.json();
  if (!order.id) {
    throw new HttpsError('internal', order.error?.description || 'Razorpay order creation failed.');
  }

  await db.collection('paymentOrders').doc(order.id).set({
    id: order.id,
    uid: auth.uid,
    userEmail: auth.token.email || '',
    amount: numInr,
    currency: 'INR',
    gateway: 'razorpay',
    purpose,
    planId,
    billingCycle,
    status: 'created',
    createdAt: FieldValue.serverTimestamp()
  });

  return { configured: true, orderId: order.id, keyId };
});

exports.verifyRazorpayPayment = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = request.data || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    throw new HttpsError('invalid-argument', 'Razorpay payment verification fields missing.');
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    throw new HttpsError('failed-precondition', 'Razorpay secret not configured on server.');
  }

  const expectedSig = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expectedSig !== razorpay_signature) {
    throw new HttpsError('permission-denied', 'Invalid Razorpay signature.');
  }

  const orderRef = db.collection('paymentOrders').doc(razorpay_order_id);
  let unlockedPlan = null;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) throw new HttpsError('not-found', 'Razorpay order not found.');
    const order = snap.data();
    if (order.uid !== auth.uid) {
      throw new HttpsError('permission-denied', 'Order belongs to another user.');
    }
    const outcome = applyVerifiedOrderInTx(tx, orderRef, order, 'razorpay_hmac', {
      referenceId: razorpay_payment_id
    });
    unlockedPlan = outcome.unlockedPlan;
  });

  await createNotification(auth.uid, {
    title: 'Razorpay Payment Verified',
    body: unlockedPlan ? `Your ${unlockedPlan} subscription is now active!` : `Payment ${razorpay_payment_id} verified.`,
    category: 'payment'
  });

  return { ok: true, orderId: razorpay_order_id, verified: true, unlockedPlan };
});

/**
 * 7. Admin Verify Payment Order & Unlock Subscription / Data Package
 */
exports.adminVerifyPaymentOrder = onCall(async (request) => {
  const adminAuth = await assertAdmin(request);
  const { orderId, verified } = request.data || {};
  if (!orderId || typeof verified !== 'boolean') {
    throw new HttpsError('invalid-argument', 'orderId and boolean verified required.');
  }

  const orderRef = db.collection('paymentOrders').doc(orderId);
  let targetUid = null;
  let unlockedPlan = null;

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Order not found.');
    }
    const order = snap.data();
    targetUid = order.uid;

    if (!verified) {
      tx.update(orderRef, {
        status: 'rejected',
        verifiedBy: adminAuth.uid,
        verifiedAt: FieldValue.serverTimestamp()
      });
      return;
    }

    const outcome = applyVerifiedOrderInTx(tx, orderRef, order, adminAuth.uid);
    unlockedPlan = outcome.unlockedPlan;
  });

  if (targetUid) {
    await createNotification(targetUid, {
      title: verified ? 'Payment Verified' : 'Payment Verification Failed',
      body: verified
        ? (unlockedPlan ? `Your ${unlockedPlan} subscription is now active!` : `Order ${orderId} verified.`)
        : `Order ${orderId} could not be verified.`,
      category: 'payment'
    });
  }

  return { ok: true, orderId, verified };
});

/**
 * 8. Atomic Gift Voucher Redemption
 */
exports.redeemVoucher = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { brand, amount } = request.data || {};
  const allowedBrands = ['Amazon', 'Flipkart', 'GooglePlay', 'UPI'];
  const numAmt = Number(amount);

  if (!allowedBrands.includes(brand) || ![100, 250, 500, 1000].includes(numAmt)) {
    throw new HttpsError('invalid-argument', 'Invalid voucher brand or denomination.');
  }

  const userRef = db.collection('users').doc(uid);
  const vouchRef = db.collection('vouchers').doc();
  const requiredCoins = numAmt * 10;

  const voucher = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new HttpsError('not-found', 'User not found.');
    const user = snap.data();

    if ((user.coins || 0) >= requiredCoins) {
      tx.update(userRef, {
        coins: user.coins - requiredCoins,
        updatedAt: FieldValue.serverTimestamp()
      });
    } else if ((user.balance || 0) >= numAmt) {
      tx.update(userRef, {
        balance: Math.round((user.balance - numAmt) * 100) / 100,
        updatedAt: FieldValue.serverTimestamp()
      });
    } else {
      throw new HttpsError('failed-precondition', `Requires ₹${numAmt} or ${requiredCoins} VictorCoins.`);
    }

    const record = {
      id: vouchRef.id,
      uid,
      brand,
      amount: numAmt,
      status: 'pending_fulfillment',
      date: new Date().toISOString().split('T')[0],
      createdAt: FieldValue.serverTimestamp()
    };
    tx.set(vouchRef, record);
    return record;
  });

  await createNotification(uid, {
    title: 'Voucher Request Recorded',
    body: `Your ${brand} ₹${numAmt} voucher request has been queued for fulfillment.`,
    category: 'reward'
  });

  return voucher;
});

/**
 * 9. Atomic Marketplace Package Purchase (10% fee, 0% for Data Trader Pro)
 */
exports.buyMarketplacePackage = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const buyerUid = auth.uid;
  const { pkgId } = request.data || {};
  if (!pkgId) throw new HttpsError('invalid-argument', 'pkgId is required.');

  const pkgRef = db.collection('marketplace').doc(pkgId);
  const buyerRef = db.collection('users').doc(buyerUid);
  const vaultRef = db.collection('adminVault').doc('stats');

  const res = await db.runTransaction(async (tx) => {
    const [pkgSnap, buyerSnap] = await Promise.all([tx.get(pkgRef), tx.get(buyerRef)]);
    if (!pkgSnap.exists) throw new HttpsError('not-found', 'Package not found.');
    if (!buyerSnap.exists) throw new HttpsError('not-found', 'Buyer profile not found.');

    const pkg = pkgSnap.data();
    if (pkg.status !== 'active') throw new HttpsError('failed-precondition', 'Package no longer available.');
    if (pkg.sellerUid === buyerUid) throw new HttpsError('failed-precondition', 'Cannot buy your own listing.');

    const buyer = buyerSnap.data();
    const cost = Number(pkg.totalCost);
    if ((buyer.balance || 0) < cost) {
      throw new HttpsError('failed-precondition', `Insufficient wallet balance (₹${cost.toFixed(2)} required).`);
    }

    let sellerSnap = null;
    if (pkg.sellerUid) {
      sellerSnap = await tx.get(db.collection('users').doc(pkg.sellerUid));
    }
    const sellerTier = sellerSnap?.exists ? sellerSnap.data().subscriptionTier : '';
    const isZeroFee = buyer.subscriptionTier === 'Data Trader Pro' || sellerTier === 'Data Trader Pro';

    const fee = isZeroFee ? 0 : Math.round(cost * 0.10 * 100) / 100;
    const sellerProceeds = Math.round((cost - fee) * 100) / 100;

    tx.update(buyerRef, {
      balance: Math.round((buyer.balance - cost) * 100) / 100,
      purchasedDataGB: FieldValue.increment(Number(pkg.amountGB)),
      updatedAt: FieldValue.serverTimestamp()
    });

    if (pkg.sellerUid && sellerSnap?.exists) {
      tx.update(db.collection('users').doc(pkg.sellerUid), {
        balance: FieldValue.increment(sellerProceeds),
        updatedAt: FieldValue.serverTimestamp()
      });
    }

    if (fee > 0) {
      tx.set(vaultRef, {
        adminCommissionPool: FieldValue.increment(fee),
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });
    }

    tx.update(pkgRef, {
      status: 'sold',
      buyerUid,
      soldAt: FieldValue.serverTimestamp()
    });

    const dataOrderRef = db.collection('dataOrders').doc(`mkt_${pkgId}`);
    tx.set(dataOrderRef, {
      id: dataOrderRef.id,
      buyerUid,
      sellerUid: pkg.sellerUid || '',
      pkgId,
      amountGB: Number(pkg.amountGB),
      totalCost: cost,
      fee,
      status: 'completed',
      createdAt: FieldValue.serverTimestamp()
    });

    return { cost, fee, sellerProceeds, sellerUid: pkg.sellerUid, amountGB: pkg.amountGB };
  });

  await createNotification(buyerUid, {
    title: 'Data Package Purchased',
    body: `Purchased ${res.amountGB} GB package for ₹${res.cost.toFixed(2)}${res.fee === 0 ? ' (0% Pro Fee)' : ''}.`,
    category: 'marketplace'
  });

  return res;
});

/**
 * 10. Google-style Subscription Management (Cancel / Resume Auto-Renew)
 */
exports.manageSubscription = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const { action } = request.data || {};
  if (!['cancel', 'resume'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Action must be cancel or resume.');
  }

  const subRef = db.collection('subscriptions').doc(auth.uid);
  const snap = await subRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', 'No active subscription found.');
  }

  await subRef.update({
    autoRenew: action === 'resume',
    status: action === 'cancel' ? 'canceled_at_period_end' : 'active',
    updatedAt: FieldValue.serverTimestamp()
  });

  await createNotification(auth.uid, {
    title: action === 'cancel' ? 'Subscription Auto-Renew Off' : 'Subscription Resumed',
    body: action === 'cancel'
      ? 'Your subscription will remain active until the end of the current billing period.'
      : 'Your subscription auto-renewal has been re-enabled.',
    category: 'subscription'
  });

  return { ok: true, action };
});

/**
 * 11. Admin Update User (Balance, Coins, Subscription Tier, or Role)
 */
exports.adminUpdateUser = onCall(async (request) => {
  const adminAuth = await assertAdmin(request);
  const { targetUid, balanceDelta = 0, coinsDelta = 0, subscriptionTier, role } = request.data || {};
  if (!targetUid) {
    throw new HttpsError('invalid-argument', 'targetUid is required.');
  }

  const userRef = db.collection('users').doc(targetUid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) {
      throw new HttpsError('not-found', 'Target user not found.');
    }
    const current = snap.data();
    const patch = { updatedAt: FieldValue.serverTimestamp() };

    if (typeof balanceDelta === 'number' && balanceDelta !== 0) {
      const nextBal = Math.max(0, Math.round(((current.balance || 0) + balanceDelta) * 100) / 100);
      patch.balance = nextBal;
    }
    if (typeof coinsDelta === 'number' && coinsDelta !== 0) {
      patch.coins = Math.max(0, Math.round((current.coins || 0) + coinsDelta));
    }
    if (subscriptionTier && typeof subscriptionTier === 'string') {
      patch.subscriptionTier = subscriptionTier;
    }
    if (role && ['user', 'suspended'].includes(role)) {
      patch.role = role;
    }

    tx.update(userRef, patch);
  });

  await writeAuditLog(targetUid, 'Admin Update', `Account updated by Admin (${adminAuth.uid}).`);
  return { ok: true, targetUid };
});

/**
 * 12. Admin Send Notification (Target User or All Recent Users)
 */
exports.adminSendNotification = onCall(async (request) => {
  await assertAdmin(request);
  const { targetUid = 'all', title, body, category = 'announcement' } = request.data || {};
  if (!title || !body) {
    throw new HttpsError('invalid-argument', 'title and body are required.');
  }

  if (targetUid && targetUid !== 'all') {
    await createNotification(targetUid, { title, body, category });
    return { ok: true, count: 1 };
  }

  const usersSnap = await db.collection('users').limit(200).get();
  await Promise.all(
    usersSnap.docs.map((d) => createNotification(d.id, { title, body, category }))
  );
  return { ok: true, count: usersSnap.size };
});

/**
 * 13. Atomic VictorCoins -> INR Wallet Cash Conversion (10 Coins = ₹1.00, Min 100 Coins)
 */
exports.convertCoinsToCash = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const coinsToConvert = Math.floor(Number(request.data?.coins || 0));

  if (!Number.isFinite(coinsToConvert) || coinsToConvert < 100 || coinsToConvert % 10 !== 0) {
    throw new HttpsError('invalid-argument', 'Enter a multiple of 10 VictorCoins (minimum 100 Coins = ₹10.00).');
  }

  const inrAdded = Math.round((coinsToConvert / 10) * 100) / 100;
  const userRef = db.collection('users').doc(uid);

  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new HttpsError('not-found', 'User account not found.');
    const user = snap.data();
    const currentCoins = Number(user.coins || 0);
    if (currentCoins < coinsToConvert) {
      throw new HttpsError('failed-precondition', `Insufficient VictorCoins (have ${currentCoins}, need ${coinsToConvert}).`);
    }

    tx.update(userRef, {
      coins: currentCoins - coinsToConvert,
      balance: FieldValue.increment(inrAdded),
      updatedAt: FieldValue.serverTimestamp()
    });

    return { coinsConverted: coinsToConvert, inrAdded };
  });

  await Promise.all([
    writeAuditLog(uid, 'Coin Swap', `Converted ${result.coinsConverted} VictorCoins into +₹${result.inrAdded.toFixed(2)} cash balance.`),
    createNotification(uid, {
      title: 'Coins Converted to Cash',
      body: `${result.coinsConverted} VictorCoins converted to +₹${result.inrAdded.toFixed(2)} withdrawable balance.`,
      category: 'reward'
    })
  ]);

  return result;
});

/**
 * 14. Purchase Certified Upcoming / Live Data Feed using Wallet Balance
 */
exports.buyDataFeedWithWallet = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const buyerUid = auth.uid;
  const { feedId } = request.data || {};
  if (!feedId) {
    throw new HttpsError('invalid-argument', 'feedId is required.');
  }

  const feedRef = db.collection('upcomingDataFeeds').doc(feedId);
  const buyerRef = db.collection('users').doc(buyerUid);
  const vaultRef = db.collection('adminVault').doc('stats');
  const orderRef = db.collection('dataOrders').doc();

  const outcome = await db.runTransaction(async (tx) => {
    const [feedSnap, buyerSnap] = await Promise.all([tx.get(feedRef), tx.get(buyerRef)]);
    if (!feedSnap.exists) throw new HttpsError('not-found', 'Data feed not found in Firestore.');
    if (!buyerSnap.exists) throw new HttpsError('not-found', 'Buyer account not found.');

    const feed = feedSnap.data();
    const buyer = buyerSnap.data();
    const price = Number(feed.priceInr || 0);
    if (!Number.isFinite(price) || price <= 0) {
      throw new HttpsError('failed-precondition', 'Invalid feed price.');
    }
    if (Number(buyer.balance || 0) < price) {
      throw new HttpsError('failed-precondition', `Insufficient wallet balance (₹${price.toFixed(2)} required).`);
    }

    const platformShare = Math.round(price * 0.30 * 100) / 100;
    const certId = `VADS-CERT-${Date.now().toString(36).toUpperCase()}`;

    tx.update(buyerRef, {
      balance: Math.round((Number(buyer.balance || 0) - price) * 100) / 100,
      updatedAt: FieldValue.serverTimestamp()
    });

    tx.set(vaultRef, {
      adminCommissionPool: FieldValue.increment(platformShare),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    const orderDoc = {
      id: orderRef.id,
      buyerUid,
      feedId,
      feedTitle: feed.title || feedId,
      category: feed.category || 'Network Telemetry',
      amount: price,
      gateway: 'wallet',
      certId,
      certified: true,
      status: 'verified',
      date: new Date().toISOString().split('T')[0],
      createdAt: FieldValue.serverTimestamp()
    };
    tx.set(orderRef, orderDoc);
    return orderDoc;
  });

  await Promise.all([
    writeAuditLog(buyerUid, 'Dataset Purchase', `Acquired certified dataset "${outcome.feedTitle}" (Cert: ${outcome.certId}).`),
    createNotification(buyerUid, {
      title: 'Certified Dataset Unlocked',
      body: `You purchased "${outcome.feedTitle}" (${outcome.certId}). Download is ready in Marketplace.`,
      category: 'marketplace'
    })
  ]);

  return outcome;
});

/**
 * 15. Admin Distribute Data Feed Mining Revenue (70% Miners Split / 30% Admin Vault)
 */
exports.adminDistributeDataRevenue = onCall(async (request) => {
  const adminAuth = await assertAdmin(request);
  const { feedId = '', feedTitle = 'Telemetry Data Feed', totalRevenueInr } = request.data || {};
  const totalAmt = Number(totalRevenueInr);

  if (!Number.isFinite(totalAmt) || totalAmt <= 0 || totalAmt > 10000000) {
    throw new HttpsError('invalid-argument', 'Valid positive revenue amount required.');
  }

  const optedInSnap = await db.collection('users').where('dataSharingOptIn', '==', true).limit(200).get();
  const miners = optedInSnap.docs.filter((d) => d.data().role !== 'suspended');
  if (miners.length === 0) {
    throw new HttpsError('failed-precondition', 'No opted-in data miners found yet.');
  }

  const minerPool = Math.round(totalAmt * 0.70 * 100) / 100;
  const adminShare = Math.round(totalAmt * 0.30 * 100) / 100;
  const weights = miners.map((d) => Math.max(10, Number(d.data().dataSharedMB || 0)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  const batch = db.batch();
  const payouts = [];

  miners.forEach((docSnap, idx) => {
    const shareInr = Math.max(0.5, Math.round((minerPool * (weights[idx] / totalWeight)) * 100) / 100);
    const bonusCoins = Math.round(shareInr * 10);
    batch.update(docSnap.ref, {
      balance: FieldValue.increment(shareInr),
      coins: FieldValue.increment(bonusCoins),
      updatedAt: FieldValue.serverTimestamp()
    });
    payouts.push({ uid: docSnap.id, shareInr, bonusCoins });
  });

  batch.set(db.collection('adminVault').doc('stats'), {
    adminCommissionPool: FieldValue.increment(adminShare),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });

  if (feedId) {
    batch.set(db.collection('upcomingDataFeeds').doc(feedId), {
      lastDistributedAt: FieldValue.serverTimestamp(),
      lastRevenueInr: totalAmt,
      certified: true
    }, { merge: true });
  }

  await batch.commit();

  await Promise.all(
    payouts.map((p) =>
      Promise.all([
        writeAuditLog(p.uid, 'Data Mining Dividend', `Earned +₹${p.shareInr.toFixed(2)} + ${p.bonusCoins} Coins from ${feedTitle} (${adminAuth.uid}).`),
        createNotification(p.uid, {
          title: 'Data Mining Payout Credited!',
          body: `+₹${p.shareInr.toFixed(2)} & ${p.bonusCoins} VictorCoins from "${feedTitle}" (70% Miner Pool).`,
          category: 'reward'
        })
      ])
    )
  );

  return { ok: true, minersPaid: payouts.length, minerPool, adminShare };
});
