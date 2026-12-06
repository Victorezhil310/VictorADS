'use client';

import { Capacitor, registerPlugin } from '@capacitor/core';

const VictorAdMob = registerPlugin('VictorAdMob');
const VictorPayments = registerPlugin('VictorPayments');
const VictorNotifications = registerPlugin('VictorNotifications');

export function isNativeAndroid() {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export const nativeAdMob = {
  async getDiagnostics() {
    if (!isNativeAndroid()) {
      return {
        platform: 'web',
        initialized: true,
        isDebugBuild: process.env.NODE_ENV !== 'production',
        sdkVersion: 'Web AdSense / Interactive Preview',
        isTestDevice: false,
        testDeviceIds: [],
        lastMediationAdapterClassName: 'WebBrowser',
        adapterStatuses: {}
      };
    }
    return VictorAdMob.getDiagnostics();
  },

  async setTestDeviceIds(testDeviceIds) {
    if (!isNativeAndroid()) {
      return { applied: false, reason: 'Native Android only. Use AdMob Test Mode on Android device.' };
    }
    return VictorAdMob.setTestDeviceIds({ testDeviceIds });
  },

  async showAppOpenAd(unitId) {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.showAppOpenAd({ unitId });
  },

  async showInterstitialAd(unitId) {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.showInterstitialAd({ unitId });
  },

  async showRewardedAd(unitId) {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.showRewardedAd({ unitId });
  },

  async showRewardedInterstitialAd(unitId) {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.showRewardedInterstitialAd({ unitId });
  },

  async showBannerAd(unitId) {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.showBannerAd({ unitId });
  },

  async hideBannerAd() {
    if (!isNativeAndroid()) return null;
    return VictorAdMob.hideBannerAd();
  }
};

export const nativePayments = {
  async getAvailablePaymentApps() {
    if (!isNativeAndroid()) {
      return {
        googlePay: typeof window !== 'undefined' && 'PaymentRequest' in window,
        phonePe: false,
        paytm: false,
        bhim: false,
        playBillingReady: false
      };
    }
    return VictorPayments.getAvailablePaymentApps();
  },

  async launchUpiApp({ app, vpa, payeeName, amount, note, txnRef }) {
    if (!isNativeAndroid()) {
      throw new Error('Direct UPI app intent requires Android device; use QR or web gateway.');
    }
    return VictorPayments.launchUpiApp({ app, vpa, payeeName, amount: String(amount), note, txnRef });
  },

  async launchSubscriptionBilling({ productId, offerToken = '' }) {
    if (!isNativeAndroid()) {
      throw new Error('Google Play Billing requires Android Google Play app.');
    }
    return VictorPayments.launchSubscriptionBilling({ productId, offerToken });
  },

  async queryActiveSubscriptions() {
    if (!isNativeAndroid()) {
      return { purchases: [] };
    }
    return VictorPayments.queryActiveSubscriptions();
  }
};

export const nativeNotifications = {
  async checkPermission() {
    if (isNativeAndroid()) {
      return VictorNotifications.checkNotificationPermission();
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { status: 'unsupported' };
    }
    const perm = Notification.permission;
    return { status: perm === 'granted' ? 'granted' : perm === 'denied' ? 'denied' : 'prompt' };
  },

  async requestPermission() {
    if (isNativeAndroid()) {
      return VictorNotifications.requestNotificationPermission();
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { status: 'unsupported' };
    }
    const result = await Notification.requestPermission();
    return { status: result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'prompt' };
  },

  async sendLocalNotification({ title, body }) {
    if (isNativeAndroid()) {
      return VictorNotifications.sendLocalNotification({ title, body });
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.showNotification(title, { body, icon: '/favicon.ico', badge: '/favicon.ico' });
            return { sent: true };
          }
        } catch (_) {}
      }
      new Notification(title, { body, icon: '/favicon.ico' });
      return { sent: true };
    }
    return { sent: false };
  }
};
