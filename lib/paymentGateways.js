'use client';

import { dbService } from './dbService';
import { nativePayments, isNativeAndroid } from './nativeBridge';

export const OFFICIAL_MERCHANT_VPA = 'arasu9629hf@okhdfcbank';
export const OFFICIAL_RAZORPAY_ME = 'https://razorpay.me/@victorezhil';
export const OFFICIAL_PAYPAL_ME = 'https://www.paypal.com/paypalme/victorads';

export const PAYMENT_GATEWAYS = [
  {
    id: 'google_play_billing',
    name: 'Google Play Subscriptions',
    subtitle: 'Native in-app billing with auto-renewal & Play Store receipt',
    badge: 'Android Recommended',
    androidOnly: true
  },
  {
    id: 'razorpay',
    name: 'Razorpay (UPI / Cards / Netbanking)',
    subtitle: 'Official Razorpay.me (@victorezhil) & Razorpay Orders API',
    badge: 'Razorpay Verified'
  },
  {
    id: 'google_pay',
    name: 'Google Pay (GPay)',
    subtitle: 'Direct GPay UPI intent on Android or Web Payment Request / QR',
    badge: 'Instant UPI'
  },
  {
    id: 'phonepe',
    name: 'PhonePe Gateway',
    subtitle: 'PhonePe app intent & PG v1 SHA-256 verified checkout',
    badge: 'UPI / Wallet'
  },
  {
    id: 'paypal',
    name: 'PayPal Global',
    subtitle: 'International USD/Card checkout via PayPal Orders v2',
    badge: 'Global USD'
  },
  {
    id: 'upi_qr',
    name: 'BHIM / Paytm / Any UPI QR',
    subtitle: 'Scan dynamic NPCI QR & submit 12-digit UTR for verification',
    badge: 'Universal UPI'
  }
];

export const WITHDRAWAL_METHODS = [
  { id: 'GOOGLE_PAY', label: 'Google Pay (GPay UPI)', placeholder: 'yourname@okhdfcbank or GPay UPI ID', hint: 'Supports @okaxis, @okicici, @oksbi, @okhdfcbank' },
  { id: 'PHONEPE', label: 'PhonePe UPI', placeholder: 'mobile@ybl or @ibl / @axl', hint: 'Supports @ybl, @ibl, @axl PhonePe handles' },
  { id: 'PAYPAL', label: 'PayPal (Global USD)', placeholder: 'your-email@example.com', hint: 'Converted at ~₹84/USD at payout dispatch' },
  { id: 'UPI', label: 'Paytm / BHIM / Other UPI', placeholder: 'name@paytm or name@upi', hint: 'Any NPCI-registered VPA' },
  { id: 'BANK_NEFT', label: 'Bank Account (IMPS / NEFT)', placeholder: 'Account Number + IFSC', hint: 'Direct bank transfer via NEFT/IMPS' },
  { id: 'AMAZON_PAY', label: 'Amazon Pay Balance / Voucher', placeholder: 'Email or phone for Amazon Pay', hint: 'Issued as verified Amazon Pay code' }
];

export async function executePaymentCheckout({
  gateway,
  user,
  amountInr,
  purpose,
  planId = '',
  billingCycle = 'monthly',
  playProductId = '',
  utrNumber = ''
}) {
  if (!user || !user.uid) {
    throw new Error('Please sign in first to complete a payment.');
  }

  const txnRef = `VADS${Date.now()}`;

  // 1. Google Play Billing (Native Android Subscriptions)
  if (gateway === 'google_play_billing') {
    if (!isNativeAndroid()) {
      throw new Error('Google Play Subscriptions require the VictorADS Android app installed via Google Play.');
    }
    if (!playProductId) {
      throw new Error('Missing Google Play subscription product ID.');
    }
    const purchase = await nativePayments.launchSubscriptionBilling({ productId: playProductId });
    const order = await dbService.submitPaymentOrderForVerification({
      uid: user.uid,
      userEmail: user.email,
      amount: amountInr,
      currency: 'INR',
      gateway: 'google_play_billing',
      purpose,
      planId,
      referenceId: purchase.purchaseToken || purchase.orderId || txnRef
    });
    return {
      status: 'pending_verification',
      orderId: order.id,
      message: 'Google Play purchase recorded! Server verification will unlock your plan automatically.'
    };
  }

  // 2. Google Pay
  if (gateway === 'google_pay') {
    if (isNativeAndroid()) {
      const upiRes = await nativePayments.launchUpiApp({
        app: 'google_pay',
        vpa: OFFICIAL_MERCHANT_VPA,
        payeeName: 'VictorADS Official',
        amount: amountInr,
        note: `${purpose} ${planId}`.trim(),
        txnRef
      });
      if (upiRes.canceled) {
        throw new Error('Google Pay payment was canceled.');
      }
      const order = await dbService.submitPaymentOrderForVerification({
        uid: user.uid,
        userEmail: user.email,
        amount: amountInr,
        currency: 'INR',
        gateway: 'google_pay',
        purpose,
        planId,
        referenceId: upiRes.rawResponse || txnRef
      });
      return {
        status: 'pending_verification',
        orderId: order.id,
        message: 'Google Pay intent completed. Payment submitted for server/admin verification.'
      };
    }

    // Web Google Pay Payment Request API check, with UTR/QR fallback
    if (typeof window !== 'undefined' && 'PaymentRequest' in window && !utrNumber) {
      try {
        const methodData = [{
          supportedMethods: 'https://google.com/pay',
          data: {
            environment: 'TEST',
            apiVersion: 2,
            apiVersionMinor: 0,
            allowedPaymentMethods: [{
              type: 'CARD',
              parameters: {
                allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
                allowedCardNetworks: ['MASTERCARD', 'VISA']
              },
              tokenizationSpecification: {
                type: 'PAYMENT_GATEWAY',
                parameters: {
                  gateway: 'example',
                  gatewayMerchantId: 'victorads-merchant'
                }
              }
            }],
            transactionInfo: {
              totalPriceStatus: 'FINAL',
              totalPrice: String(amountInr.toFixed(2)),
              currencyCode: 'INR'
            }
          }
        }];
        const details = {
          total: { label: `VictorADS (${purpose})`, amount: { currency: 'INR', value: String(amountInr.toFixed(2)) } }
        };
        const req = new PaymentRequest(methodData, details);
        const canPay = await req.canMakePayment();
        if (canPay) {
          const response = await req.show();
          await response.complete('success');
          const order = await dbService.submitPaymentOrderForVerification({
            uid: user.uid,
            userEmail: user.email,
            amount: amountInr,
            currency: 'INR',
            gateway: 'google_pay',
            purpose,
            planId,
            referenceId: response.requestId || txnRef
          });
          return {
            status: 'pending_verification',
            orderId: order.id,
            message: 'Google Pay token received and queued for server verification.'
          };
        }
      } catch (err) {
        if (err?.name === 'AbortError') {
          throw new Error('Google Pay sheet dismissed.');
        }
      }
    }

    if (!utrNumber || utrNumber.trim().length < 10) {
      throw new Error('Scan the Google Pay QR or enter your 12-digit UPI UTR reference to record payment.');
    }
    const order = await dbService.submitPaymentOrderForVerification({
      uid: user.uid,
      userEmail: user.email,
      amount: amountInr,
      currency: 'INR',
      gateway: 'google_pay',
      purpose,
      planId,
      utr: utrNumber.trim(),
      referenceId: txnRef
    });
    return {
      status: 'pending_verification',
      orderId: order.id,
      message: 'Google Pay UTR submitted! An admin or gateway webhook will verify and activate your order.'
    };
  }

  // 3. PhonePe
  if (gateway === 'phonepe') {
    if (isNativeAndroid() && !utrNumber) {
      const upiRes = await nativePayments.launchUpiApp({
        app: 'phonepe',
        vpa: OFFICIAL_MERCHANT_VPA,
        payeeName: 'VictorADS Official',
        amount: amountInr,
        note: `${purpose} ${planId}`.trim(),
        txnRef
      });
      if (upiRes.canceled) {
        throw new Error('PhonePe payment was canceled.');
      }
      const order = await dbService.submitPaymentOrderForVerification({
        uid: user.uid,
        userEmail: user.email,
        amount: amountInr,
        currency: 'INR',
        gateway: 'phonepe',
        purpose,
        planId,
        referenceId: upiRes.rawResponse || txnRef
      });
      return {
        status: 'pending_verification',
        orderId: order.id,
        message: 'PhonePe UPI response recorded for verification.'
      };
    }

    try {
      const ppRes = await dbService.initiatePhonePePayment({
        amount: amountInr,
        purpose,
        planId,
        billingCycle
      });
      if (ppRes?.configured && ppRes?.redirectUrl) {
        window.open(ppRes.redirectUrl, '_blank', 'noopener,noreferrer');
        return {
          status: 'redirected',
          orderId: ppRes.orderId,
          message: 'PhonePe checkout opened in a new window.'
        };
      }
    } catch (_) {
      // Cloud Function not deployed yet -> fallback to UTR order record
    }

    if (!utrNumber || utrNumber.trim().length < 10) {
      throw new Error('PhonePe PG merchant keys are not active on server yet. Pay via PhonePe QR and enter your 12-digit UTR.');
    }
    const order = await dbService.submitPaymentOrderForVerification({
      uid: user.uid,
      userEmail: user.email,
      amount: amountInr,
      currency: 'INR',
      gateway: 'phonepe',
      purpose,
      planId,
      utr: utrNumber.trim(),
      referenceId: txnRef
    });
    return {
      status: 'pending_verification',
      orderId: order.id,
      message: 'PhonePe payment UTR recorded for verification.'
    };
  }

  // 4. PayPal
  if (gateway === 'paypal') {
    try {
      const ppOrder = await dbService.createPayPalOrder({
        amountInr,
        purpose,
        planId,
        billingCycle
      });
      if (ppOrder?.configured && ppOrder?.approveLink) {
        window.open(ppOrder.approveLink, '_blank', 'noopener,noreferrer');
        return {
          status: 'redirected',
          orderId: ppOrder.orderId,
          message: `PayPal Checkout ($${ppOrder.usdAmount} USD) opened.`
        };
      }
    } catch (_) {
      // Cloud Function not deployed yet -> fallback to PayPal Order ID submission
    }

    if (!utrNumber || utrNumber.trim().length < 6) {
      const usdAmount = Math.max(1.0, Math.round((amountInr / 84) * 100) / 100).toFixed(2);
      throw new Error(`PayPal API keys not active yet. Send $${usdAmount} USD via PayPal.me and enter your PayPal Transaction ID.`);
    }
    const order = await dbService.submitPaymentOrderForVerification({
      uid: user.uid,
      userEmail: user.email,
      amount: amountInr,
      currency: 'USD',
      gateway: 'paypal',
      purpose,
      planId,
      utr: utrNumber.trim(),
      referenceId: utrNumber.trim()
    });
    return {
      status: 'pending_verification',
      orderId: order.id,
      message: 'PayPal transaction reference submitted for verification.'
    };
  }

  // 4.5 Razorpay (Razorpay Orders API + Checkout JS SDK, or razorpay.me/@victorezhil fallback)
  if (gateway === 'razorpay') {
    try {
      const rpOrder = await dbService.createRazorpayOrder({
        amountInr,
        purpose,
        planId,
        billingCycle
      });
      if (rpOrder?.configured && rpOrder?.orderId && rpOrder?.keyId && typeof window !== 'undefined') {
        await new Promise((resolve, reject) => {
          if (window.Razorpay) {
            resolve();
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('Could not load Razorpay Checkout SDK.'));
          document.head.appendChild(script);
        });

        const verifyOutcome = await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: rpOrder.keyId,
            amount: Math.round(amountInr * 100),
            currency: 'INR',
            name: 'VictorADS Official',
            description: `${purpose}${planId ? ` (${planId})` : ''}`,
            order_id: rpOrder.orderId,
            prefill: { email: user.email || '' },
            handler: async (response) => {
              try {
                const verified = await dbService.verifyRazorpayPayment(response);
                resolve(verified);
              } catch (err) {
                reject(err);
              }
            },
            modal: {
              ondismiss: () => reject(new Error('Razorpay checkout dismissed.'))
            }
          });
          rzp.open();
        });

        return {
          status: 'verified',
          orderId: verifyOutcome.orderId,
          message: verifyOutcome.unlockedPlan
            ? `Razorpay payment verified! ${verifyOutcome.unlockedPlan} is now active.`
            : 'Razorpay payment verified successfully!'
        };
      }
    } catch (err) {
      if (err?.message?.includes('dismissed') || err?.message?.includes('signature')) {
        throw err;
      }
      // Cloud Function / Razorpay API keys not configured yet -> fallback to razorpay.me/@victorezhil
    }

    if (!utrNumber || utrNumber.trim().length < 6) {
      throw new Error('Complete payment on https://razorpay.me/@victorezhil and enter your Razorpay Payment ID (e.g. pay_...) or UTR.');
    }
    const order = await dbService.submitPaymentOrderForVerification({
      uid: user.uid,
      userEmail: user.email,
      amount: amountInr,
      currency: 'INR',
      gateway: 'razorpay',
      purpose,
      planId,
      utr: utrNumber.trim(),
      referenceId: utrNumber.trim()
    });
    return {
      status: 'pending_verification',
      orderId: order.id,
      message: 'Razorpay payment reference submitted for server/admin verification.'
    };
  }

  // 5. Generic UPI QR
  if (!utrNumber || utrNumber.trim().length < 10) {
    throw new Error('Please enter a valid 12-digit UPI UTR reference number.');
  }
  const order = await dbService.submitPaymentOrderForVerification({
    uid: user.uid,
    userEmail: user.email,
    amount: amountInr,
    currency: 'INR',
    gateway: 'upi_qr',
    purpose,
    planId,
    utr: utrNumber.trim(),
    referenceId: txnRef
  });
  return {
    status: 'pending_verification',
    orderId: order.id,
    message: 'UPI UTR submitted! Awaiting server/admin verification.'
  };
}
