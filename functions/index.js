/**
 * VictorADS Server-Authoritative Cloud Functions (v1.0.1)
 *
 * Security model:
 * - Firestore rules forbid clients from modifying wallet balance, coins, adsWatched,
 *   subscriptionTier, role, or verified payment/withdrawal statuses.
 * - All financial mutations run inside atomic Firestore transactions on the server.
 * - Payment gateway secrets (PhonePe Salt, PayPal Secret, Google Play Service Account)
 *   are read exclusively from environment variables / Firebase Secrets — never in client JS.
 */

const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const crypto = require('crypto');

initializeApp();
const db = getFirestore();

const DAILY_CAP_MB = 10240; // 10 GB daily cap
const MIN_WITHDRAWAL_INR = 250;
const AD_COOLDOWN_MS = 4000; // Minimum 4 seconds between rewarded claims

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
 * 1. Atomic Rewarded / AdMob View Credit (70% User / 30% Admin Vault)
 */
exports.claimAdReward = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { adId, format, unitId, grossReward, mediationAdapter = 'GoogleAdMob', isTestAd = false } = request.data || {};

  if (!adId || typeof grossReward !== 'number' || grossReward <= 0 || grossReward > 25) {
    throw new HttpsError('invalid-argument', 'Invalid ad reward payload.');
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

    // Server-side cooldown check to stop automated replay scripts
    const lastAdMs = user.lastAdClaimMs || 0;
    const nowMs = Date.now();
    if (nowMs - lastAdMs < AD_COOLDOWN_MS) {
      throw new HttpsError('resource-exhausted', 'Please wait before claiming the next ad reward.');
    }

    const customerShare = Math.round(grossReward * 0.70 * 100) / 100;
    const adminShare = Math.round(grossReward * 0.30 * 100) / 100;
    const coinsEarned = Math.round(customerShare * 10);

    tx.update(userRef, {
      balance: FieldValue.increment(customerShare),
      coins: FieldValue.increment(coinsEarned),
      adsWatched: FieldValue.increment(1),
      lastAdClaimMs: nowMs,
      updatedAt: FieldValue.serverTimestamp()
    });

    tx.set(vaultRef, {
      adminCommissionPool: FieldValue.increment(adminShare),
      totalAdImpressions: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.set(eventRef, {
      id: eventRef.id,
      adId,
      format: format || 'Rewarded',
      unitId: unitId || '',
      grossReward,
      customerShare,
      adminShare,
      coinsEarned,
      mediationAdapter,
      isTestAd: Boolean(isTestAd),
      createdAt: FieldValue.serverTimestamp()
    });

    return { customerShare, adminShare, coinsEarned };
  });

  await Promise.all([
    writeAuditLog(uid, 'Ad Yield', `Earned +₹${result.customerShare.toFixed(2)} (${result.coinsEarned} Coins) via ${format || adId}`),
    createNotification(uid, {
      title: 'Ad Reward Credited',
      body: `+₹${result.customerShare.toFixed(2)} & ${result.coinsEarned} VictorCoins added to your wallet.`,
      category: 'reward'
    })
  ]);

  return result;
});

/**
 * 2. Atomic Bandwidth Yield Credit (10 GB Daily Cap enforced server-side)
 */
exports.recordBandwidthYield = onCall(async (request) => {
  const auth = await assertAuthenticated(request);
  const uid = auth.uid;
  const { dataMB } = request.data || {};

  if (typeof dataMB !== 'number' || dataMB <= 0 || dataMB > 50) {
    throw new HttpsError('invalid-argument', 'Invalid bandwidth tick delta.');
  }

  const userRef = db.collection('users').doc(uid);
  const vaultRef = db.collection('adminVault').doc('stats');

  const result = await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new HttpsError('not-found', 'User profile not found.');
    }
    const user = userSnap.data();
    const todayDate = new Date().toISOString().split('T')[0];
    const currentTodayMB = user.lastBandwidthDate === todayDate ? (user.todaySharedMB || 0) : 0;
    const newTodayMB = currentTodayMB + dataMB;

    if (newTodayMB > DAILY_CAP_MB) {
      throw new HttpsError('resource-exhausted', 'Daily 10 GB bandwidth cap reached.');
    }

    const grossAmount = Math.round(dataMB * 0.05 * 10000) / 10000;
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
 * 5. PhonePe Checkout Initiation (Requires PHONEPE_MERCHANT_ID & PHONEPE_SALT_KEY env vars)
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

  if (!merchantId || !saltKey) {
    return {
      configured: false,
      orderId,
      message: 'PhonePe merchant credentials (PHONEPE_MERCHANT_ID, PHONEPE_SALT_KEY) not configured on server. Order saved as pending_verification.'
    };
  }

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

/**
 * 6. PayPal Order Creation & Capture (Requires PAYPAL_CLIENT_ID & PAYPAL_CLIENT_SECRET env vars)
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
    const orderId = `PPAL_${Date.now()}`;
    await db.collection('paymentOrders').doc(orderId).set({
      id: orderId,
      uid: auth.uid,
      amount: numInr,
      usdAmount: Number(usdAmount),
      currency: 'USD',
      gateway: 'paypal',
      purpose,
      planId,
      billingCycle,
      status: 'pending_verification',
      createdAt: FieldValue.serverTimestamp()
    });
    return {
      configured: false,
      orderId,
      usdAmount,
      message: 'PayPal server credentials (PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET) not configured.'
    };
  }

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
      }]
    })
  });
  const order = await res.json();

  await db.collection('paymentOrders').doc(order.id).set({
    id: order.id,
    uid: auth.uid,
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

/**
 * 6.5 Razorpay Order Creation (Requires RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET env vars)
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
      message: 'Razorpay API keys not configured on server; use https://razorpay.me/@victorezhil and submit payment reference.'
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

    tx.update(orderRef, {
      status: 'verified',
      verifiedBy: adminAuth.uid,
      verifiedAt: FieldValue.serverTimestamp()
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
    }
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
 * 9. Atomic Marketplace Package Purchase (with 10% survival fee)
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

    const fee = Math.round(cost * 0.10 * 100) / 100;
    const sellerProceeds = Math.round((cost - fee) * 100) / 100;

    tx.update(buyerRef, {
      balance: Math.round((buyer.balance - cost) * 100) / 100,
      dataSharedMB: FieldValue.increment(Number(pkg.amountGB) * 1024),
      updatedAt: FieldValue.serverTimestamp()
    });

    if (pkg.sellerUid) {
      tx.update(db.collection('users').doc(pkg.sellerUid), {
        balance: FieldValue.increment(sellerProceeds),
        updatedAt: FieldValue.serverTimestamp()
      });
    }

    tx.set(vaultRef, {
      adminCommissionPool: FieldValue.increment(fee),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    tx.update(pkgRef, {
      status: 'sold',
      buyerUid,
      soldAt: FieldValue.serverTimestamp()
    });

    return { cost, fee, sellerProceeds, sellerUid: pkg.sellerUid };
  });

  await createNotification(buyerUid, {
    title: 'Data Package Purchased',
    body: `Purchased marketplace package for ₹${res.cost.toFixed(2)}.`,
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
