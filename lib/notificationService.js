'use client';

import { nativeNotifications, isNativeAndroid } from './nativeBridge';

export async function registerNotificationWorker() {
  if (typeof window === 'undefined' || isNativeAndroid()) return null;
  if ('serviceWorker' in navigator) {
    try {
      return await navigator.serviceWorker.register('/sw.js');
    } catch (_) {
      return null;
    }
  }
  return null;
}

export async function getNotificationPermissionStatus() {
  const res = await nativeNotifications.checkPermission();
  return res?.status || 'prompt';
}

export async function allowNotificationsPermission() {
  await registerNotificationWorker();
  const res = await nativeNotifications.requestPermission();
  if (res?.status === 'granted') {
    await nativeNotifications.sendLocalNotification({
      title: 'VictorADS Notifications Active',
      body: 'You will receive real-time alerts for payouts, ad yields, subscriptions, and security events.'
    });
  }
  return res?.status || 'denied';
}

export async function triggerSystemNotification(title, body) {
  try {
    await nativeNotifications.sendLocalNotification({ title, body });
  } catch (_) {
    // Ignore if user has not granted system notification permission
  }
}
