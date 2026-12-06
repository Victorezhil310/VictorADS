'use client';

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  sendPasswordResetEmail,
  signOut,
  updateProfile
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, googleProvider, db, functions, isFirebaseConfigured } from './firebase';
import { ADMOB_UNITS } from './admobConfig';

export const DEFAULT_UPCOMING_DATA_FEEDS = [
  {
    id: 'feed_regional_latency',
    title: 'Global Mobile ISP Latency & Ping Index (Upcoming)',
    category: 'Network Telemetry',
    priceInr: 1499,
    launchDate: '2027-01-15',
    contributorShare: '70% Earner Split',
    status: 'upcoming',
    description: 'Anonymized carrier latency, RTT, and throughput benchmarks collected from opted-in VictorADS nodes.'
  },
  {
    id: 'feed_cdn_routing',
    title: 'Real-Time CDN Edge Bandwidth Availability Feed',
    category: 'Enterprise Bandwidth',
    priceInr: 2999,
    launchDate: '2027-02-01',
    contributorShare: '70% Earner Split',
    status: 'upcoming',
    description: 'Live regional capacity metrics for enterprise edge-caching partners and P2P relay routing.'
  },
  {
    id: 'feed_ad_engagement',
    title: 'Verified Ad Format Completion & Viewability Dataset',
    category: 'AdTech Analytics',
    priceInr: 1999,
    launchDate: '2027-02-20',
    contributorShare: '70% Earner Split',
    status: 'upcoming',
    description: 'Aggregated completion rates across App Open, Rewarded Video, Interstitial, and Native AdMob formats.'
  }
];

export const SUBSCRIPTION_PLANS = [
  {
    id: 'vip_ad_free',
    name: 'VIP Ad-Free Member',
    monthlyPrice: 299,
    annualPrice: 2870,
    playProductIdMonthly: 'victorads_vip_monthly',
    playProductIdAnnual: 'victorads_vip_annual',
    color: 'var(--cyan-accent)',
    badge: '20% Yield Boost',
    features: [
      'Automatic +20% Bonus on Bandwidth Yields',
      'Zero Banner Advertisements',
      'Priority Cashier Withdrawal Queue',
      '24/7 Dedicated Support'
    ]
  },
  {
    id: 'data_trader_pro',
    name: 'Data Trader Pro',
    monthlyPrice: 499,
    annualPrice: 4790,
    playProductIdMonthly: 'victorads_trader_monthly',
    playProductIdAnnual: 'victorads_trader_annual',
    popular: true,
    color: 'var(--emerald-primary)',
    badge: 'Most Popular',
    features: [
      '0% Marketplace Trading Commission',
      'Unlimited Wholesale & Upcoming Data Listings',
      'Advanced Link Analyzer Security Audits',
      'Custom QR Code SVG Vector Exports',
      'Priority Cashier Transfers'
    ]
  },
  {
    id: 'enterprise_supporter',
    name: 'Enterprise Supporter',
    monthlyPrice: 999,
    annualPrice: 9590,
    playProductIdMonthly: 'victorads_enterprise_monthly',
    playProductIdAnnual: 'victorads_enterprise_annual',
    color: 'var(--pink-accent)',
    badge: 'Enterprise SLA',
    features: [
      'Dedicated Enterprise Proxy Node Route',
      '100% P2P Trade Priority Matching',
      'Exclusive VIP Gold Badge on Community Wall',
      'Early Access to Upcoming Sellable Data Feeds'
    ]
  }
];

function buildZeroUserDoc(firebaseUser, extra = {}) {
  const rawName = (extra.name || firebaseUser.displayName || '').trim();
  const safeName = (rawName || 'New VictorADS User').slice(0, 100);
  const safePhone = String(extra.phone || '').trim().slice(0, 30);
  return {
    uid: firebaseUser.uid,
    name: safeName,
    email: firebaseUser.email || '',
    phone: safePhone,
    role: 'user',
    balance: 0,
    coins: 0,
    adsWatched: 0,
    dataSharedMB: 0,
    todaySharedMB: 0,
    dailyCapMB: 10240,
    subscriptionTier: 'Free Tier',
    upiId: '',
    paypalEmail: '',
    bankDetails: { accountNo: '', ifsc: '', holderName: '' },
    notificationsEnabled: false,
    fcmToken: '',
    dataSharingOptIn: false,
    memberSince: new Date().toISOString().split('T')[0],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
}

function assertConfigured() {
  if (!isFirebaseConfigured || !auth || !db || !functions) {
    throw new Error('Firebase SDK failed to initialize. Check your project configuration.');
  }
}

async function callFn(name, payload = {}) {
  assertConfigured();
  try {
    const fn = httpsCallable(functions, name);
    const res = await fn(payload);
    return res.data;
  } catch (err) {
    if (err?.code === 'functions/not-found' || err?.message === 'not-found') {
      throw new Error(`Cloud Function "${name}" is not deployed yet on Firebase project.`);
    }
    throw err;
  }
}

export const dbService = {
  subscribeToAuth(callback) {
    if (!isFirebaseConfigured || !auth) {
      callback({ firebaseUser: null, profile: null, isAdmin: false });
      return () => {};
    }
    getRedirectResult(auth).catch(() => {});
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        callback({ firebaseUser: null, profile: null, isAdmin: false });
        return;
      }
      try {
        const profile = await this.ensureUserProfile(firebaseUser);
        const isAdmin = await this.checkIsAdmin(firebaseUser);
        callback({ firebaseUser, profile, isAdmin });
      } catch (err) {
        callback({ firebaseUser, profile: null, isAdmin: false, error: err.message });
      }
    });
  },

  async checkIsAdmin(firebaseUser) {
    if (!firebaseUser) return false;
    try {
      const tokenResult = await firebaseUser.getIdTokenResult();
      if (tokenResult?.claims?.admin === true) return true;
      const adminDoc = await getDoc(doc(db, 'admins', firebaseUser.uid));
      return adminDoc.exists();
    } catch (_) {
      return false;
    }
  },

  async ensureUserProfile(firebaseUser, extra = {}) {
    const userRef = doc(db, 'users', firebaseUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() };
    }
    const zeroProfile = buildZeroUserDoc(firebaseUser, extra);
    await setDoc(userRef, zeroProfile);
    return zeroProfile;
  },

  async signUpWithEmail({ name, email, password, phone = '' }) {
    assertConfigured();
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    if (name) {
      await updateProfile(cred.user, { displayName: name });
    }
    return this.ensureUserProfile(cred.user, { name, phone });
  },

  async signInWithEmail({ email, password }) {
    assertConfigured();
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return this.ensureUserProfile(cred.user);
  },

  async signInWithGoogle() {
    assertConfigured();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return this.ensureUserProfile(cred.user);
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      throw err;
    }
  },

  async sendResetPassword(email) {
    assertConfigured();
    return sendPasswordResetEmail(auth, email);
  },

  async signOutUser() {
    if (!auth) return;
    return signOut(auth);
  },

  subscribeToUserProfile(uid, callback) {
    if (!uid || !db) return () => {};
    return onSnapshot(doc(db, 'users', uid), (snap) => {
      if (snap.exists()) {
        callback({ id: snap.id, ...snap.data() });
      }
    });
  },

  async updateSafeProfile(uid, updates) {
    const allowedKeys = [
      'name',
      'phone',
      'upiId',
      'paypalEmail',
      'bankDetails',
      'notificationsEnabled',
      'fcmToken',
      'dataSharingOptIn'
    ];
    const safePatch = { updatedAt: serverTimestamp() };
    for (const key of allowedKeys) {
      if (updates[key] !== undefined) {
        safePatch[key] = updates[key];
      }
    }
    await updateDoc(doc(db, 'users', uid), safePatch);
    const updated = await getDoc(doc(db, 'users', uid));
    return updated.data();
  },

  async deleteUserAccountData(uid) {
    await deleteDoc(doc(db, 'users', uid));
    if (auth.currentUser && auth.currentUser.uid === uid) {
      await auth.currentUser.delete();
    }
  },

  // Authoritative server-side Cloud Function operations (non-hackable)
  async claimAdReward(payload) {
    return callFn('claimAdReward', payload);
  },

  async recordBandwidthYield(dataMB) {
    return callFn('recordBandwidthYield', { dataMB });
  },

  async requestWithdrawal({ amount, method, destination, holderName = '' }) {
    return callFn('requestWithdrawal', { amount, method, destination, holderName });
  },

  async adminReviewWithdrawal({ txId, decision, payoutReference = '' }) {
    return callFn('adminReviewWithdrawal', { txId, decision, payoutReference });
  },

  async redeemVoucher(brand, amount) {
    return callFn('redeemVoucher', { brand, amount });
  },

  async buyMarketplacePackage(pkgId) {
    return callFn('buyMarketplacePackage', { pkgId });
  },

  async initiatePhonePePayment(payload) {
    return callFn('initiatePhonePePayment', payload);
  },

  async createPayPalOrder(payload) {
    return callFn('createPayPalOrder', payload);
  },

  async capturePayPalOrder(orderId) {
    return callFn('capturePayPalOrder', { orderId });
  },

  async createRazorpayOrder(payload) {
    return callFn('createRazorpayOrder', payload);
  },

  async verifyRazorpayPayment(payload) {
    return callFn('verifyRazorpayPayment', payload);
  },

  async adminVerifyPaymentOrder({ orderId, verified }) {
    return callFn('adminVerifyPaymentOrder', { orderId, verified });
  },

  async manageSubscription(action) {
    return callFn('manageSubscription', { action });
  },

  async convertCoinsToCash(coins) {
    return callFn('convertCoinsToCash', { coins });
  },

  async buyDataFeedWithWallet(feedId) {
    return callFn('buyDataFeedWithWallet', { feedId });
  },

  async adminDistributeDataRevenue(payload) {
    return callFn('adminDistributeDataRevenue', payload);
  },

  // Direct Firestore user-scoped payment order submission (pending server/admin verification)
  async submitPaymentOrderForVerification({
    uid,
    userEmail,
    amount,
    currency = 'INR',
    gateway,
    purpose,
    planId = '',
    utr = '',
    referenceId = ''
  }) {
    const orderRef = await addDoc(collection(db, 'paymentOrders'), {
      uid,
      userEmail: userEmail || '',
      amount: Number(amount),
      currency,
      gateway,
      purpose,
      planId,
      utr: String(utr || ''),
      referenceId: String(referenceId || ''),
      status: 'pending_verification',
      createdAt: serverTimestamp()
    });
    return { id: orderRef.id, status: 'pending_verification' };
  },

  // Ads list (falls back to ADMOB_UNITS defaults if admin hasn't seeded `ads` collection yet)
  async getAds() {
    if (!db) {
      return Object.values(ADMOB_UNITS).map((u) => ({
        id: `ad_${u.key}`,
        title: `${u.format} Ad`,
        sponsor: 'Google AdMob',
        format: u.format,
        reward: Math.round((u.rewardCash / 0.7) * 100) / 100,
        duration: u.duration || 10,
        views: 0,
        active: true,
        unitId: u.id
      }));
    }
    try {
      const snap = await getDocs(collection(db, 'ads'));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (_) {}
    return Object.values(ADMOB_UNITS).map((u) => ({
      id: `ad_${u.key}`,
      title: `${u.format} Ad`,
      sponsor: 'Google AdMob',
      format: u.format,
      reward: Math.round((u.rewardCash / 0.7) * 100) / 100,
      duration: u.duration || 10,
      views: 0,
      active: true,
      unitId: u.id
    }));
  },

  async addAd(ad) {
    const docRef = await addDoc(collection(db, 'ads'), {
      title: ad.title,
      sponsor: ad.sponsor || 'Google AdMob',
      format: ad.format || 'Rewarded Ads',
      reward: parseFloat(ad.reward) || 5.0,
      duration: parseInt(ad.duration || 15, 10),
      views: 0,
      active: true,
      unitId: ad.unitId || 'ca-app-pub-3286584236618316/1855684636',
      createdAt: serverTimestamp()
    });
    return docRef.id;
  },

  async toggleAdStatus(adId, currentActive) {
    await updateDoc(doc(db, 'ads', adId), { active: !currentActive });
  },

  async removeAd(adId) {
    await deleteDoc(doc(db, 'ads', adId));
  },

  async getUserWithdrawals(uid) {
    const q = query(collection(db, 'withdrawals'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  },

  async getAllWithdrawals() {
    const q = query(collection(db, 'withdrawals'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getUserVouchers(uid) {
    const q = query(collection(db, 'vouchers'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getUserPaymentOrders(uid) {
    const q = query(collection(db, 'paymentOrders'), where('uid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getAllPaymentOrders() {
    const q = query(collection(db, 'paymentOrders'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getSubscription(uid) {
    const snap = await getDoc(doc(db, 'subscriptions', uid));
    return snap.exists() ? snap.data() : null;
  },

  async getMarketplaceListings() {
    const q = query(collection(db, 'marketplace'), where('status', '==', 'active'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async createMarketplaceListing({ sellerUid, sellerName, amountGB, pricePerGB }) {
    const gb = parseInt(amountGB, 10);
    const rate = parseFloat(pricePerGB);
    const totalCost = Math.round(gb * rate * 100) / 100;
    const safeSeller = (String(sellerName || '').trim() || 'VictorADS Trader').slice(0, 100);
    const docRef = await addDoc(collection(db, 'marketplace'), {
      sellerUid,
      seller: safeSeller,
      amountGB: gb,
      pricePerGB: rate,
      totalCost,
      rating: 5.0,
      status: 'active',
      date: new Date().toISOString().split('T')[0],
      createdAt: serverTimestamp()
    });
    return docRef.id;
  },

  async cancelMarketplaceListing(pkgId) {
    await updateDoc(doc(db, 'marketplace', pkgId), {
      status: 'cancelled',
      updatedAt: serverTimestamp()
    });
  },

  async adminCertifyMarketplaceListing(pkgId, certified = true) {
    await updateDoc(doc(db, 'marketplace', pkgId), {
      certified,
      certId: certified ? `VADS-PKG-${pkgId.slice(0, 8).toUpperCase()}` : '',
      updatedAt: serverTimestamp()
    });
  },

  async getUserDataOrders(uid) {
    if (!uid || !db) return [];
    const q = query(collection(db, 'dataOrders'), where('buyerUid', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getAllDataOrders() {
    if (!db) return [];
    const q = query(collection(db, 'dataOrders'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getUpcomingDataFeeds() {
    if (!db) return DEFAULT_UPCOMING_DATA_FEEDS;
    try {
      const snap = await getDocs(collection(db, 'upcomingDataFeeds'));
      if (!snap.empty) {
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      }
    } catch (_) {}
    return DEFAULT_UPCOMING_DATA_FEEDS;
  },

  async createUpcomingDataFeed(feed) {
    const docRef = await addDoc(collection(db, 'upcomingDataFeeds'), {
      title: feed.title,
      category: feed.category || 'Telemetry Dataset',
      priceInr: parseFloat(feed.priceInr) || 1499,
      launchDate: feed.launchDate,
      contributorShare: '70% Earner Split',
      status: feed.status || 'upcoming',
      certified: true,
      certId: `VADS-DATA-${Date.now().toString(36).toUpperCase()}`,
      sampleSchema: feed.sampleSchema || 'timestamp,region,isp_asn,latency_ms,throughput_mbps,ad_completion_rate',
      description: feed.description || '',
      createdAt: serverTimestamp()
    });
    return docRef.id;
  },

  async getUserNotifications(uid) {
    if (!uid) return [];
    const q = query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  subscribeToNotifications(uid, callback) {
    if (!uid || !db) return () => {};
    const q = query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc'), limit(30));
    return onSnapshot(q, (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
  },

  async markNotificationRead(uid, notifId) {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), {
      read: true,
      readAt: serverTimestamp()
    });
  },

  async getUserLogs(uid) {
    if (!uid) return [];
    const q = query(collection(db, 'users', uid, 'logs'), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async getAdminVault() {
    const snap = await getDoc(doc(db, 'adminVault', 'stats'));
    if (!snap.exists()) {
      return { adminCommissionPool: 0, totalAdImpressions: 0, totalBandwidthMB: 0 };
    }
    return snap.data();
  },

  async getCommunityReviews() {
    if (!db) return [];
    const q = query(collection(db, 'community'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async addCommunityReview({ uid, name, location, rating, story }) {
    const docRef = await addDoc(collection(db, 'community'), {
      uid,
      name,
      location,
      rating: parseInt(rating, 10),
      story,
      verified: false,
      date: new Date().toISOString().split('T')[0],
      createdAt: serverTimestamp()
    });
    return docRef.id;
  },

  // Full Admin Controls
  async getAllUsers() {
    if (!db) return [];
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  async adminUpdateUser(payload) {
    return callFn('adminUpdateUser', payload);
  },

  async adminSendNotification(payload) {
    return callFn('adminSendNotification', payload);
  },

  async adminVerifyReview(revId, verified = true) {
    await updateDoc(doc(db, 'community', revId), { verified, updatedAt: serverTimestamp() });
  },

  async adminDeleteReview(revId) {
    await deleteDoc(doc(db, 'community', revId));
  },

  async deleteUpcomingDataFeed(feedId) {
    await deleteDoc(doc(db, 'upcomingDataFeeds', feedId));
  },

  async updateUpcomingDataFeedStatus(feedId, status) {
    await updateDoc(doc(db, 'upcomingDataFeeds', feedId), { status });
  },

  async getPlatformConfig() {
    if (!db) return { minWithdrawalInr: 250, dailyCapMB: 10240, maintenanceMode: false };
    const snap = await getDoc(doc(db, 'platformConfig', 'public'));
    return snap.exists() ? snap.data() : { minWithdrawalInr: 250, dailyCapMB: 10240, maintenanceMode: false };
  },

  async updatePlatformConfig(config) {
    await setDoc(doc(db, 'platformConfig', 'public'), {
      ...config,
      updatedAt: serverTimestamp()
    }, { merge: true });
  }
};
