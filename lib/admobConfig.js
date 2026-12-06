// Official Google AdMob & AdSense Configuration for VictorADS
// Values are read from NEXT_PUBLIC_* environment variables with safe defaults for Android production units.

export const ADSENSE_CONFIG = {
  client: process.env.NEXT_PUBLIC_ADSENSE_CLIENT || 'ca-pub-6751037211810646',
  displaySlot: process.env.NEXT_PUBLIC_ADSENSE_DISPLAY_SLOT || ''
};

export const ADMOB_APP_ID =
  process.env.NEXT_PUBLIC_ADMOB_APP_ID || 'ca-app-pub-3286584236618316~4754896558';

// Official Google sample test unit IDs (used ONLY in DEBUG builds when a live unit ID is not configured yet)
export const ADMOB_TEST_UNITS = {
  BANNER: 'ca-app-pub-3940256099942544/6300978111',
  INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
  NATIVE: 'ca-app-pub-3940256099942544/2247696110',
  REWARDED: 'ca-app-pub-3940256099942544/5224354917',
  REWARDED_INTERSTITIAL: 'ca-app-pub-3940256099942544/5354046379',
  APP_OPEN: 'ca-app-pub-3940256099942544/9257395921'
};

const PROD_BANNER_ID =
  process.env.NEXT_PUBLIC_ADMOB_BANNER_ID || 'ca-app-pub-3286584236618316/9375082005';
const PROD_INTERSTITIAL_ID =
  process.env.NEXT_PUBLIC_ADMOB_INTERSTITIAL_ID || 'ca-app-pub-3286584236618316/1855684636';
const PROD_NATIVE_ID =
  process.env.NEXT_PUBLIC_ADMOB_NATIVE_ID || 'ca-app-pub-3286584236618316/5614307103';

const PROD_REWARDED_ID = process.env.NEXT_PUBLIC_ADMOB_REWARDED_ID || '';
const PROD_REWARDED_INTERSTITIAL_ID = process.env.NEXT_PUBLIC_ADMOB_REWARDED_INTERSTITIAL_ID || '';
const PROD_APP_OPEN_ID = process.env.NEXT_PUBLIC_ADMOB_APP_OPEN_ID || '';

export const ADMOB_UNITS = {
  APP_OPEN: {
    id: PROD_APP_OPEN_ID || ADMOB_TEST_UNITS.APP_OPEN,
    isTestUnit: !PROD_APP_OPEN_ID,
    format: 'App Open',
    key: 'app_open',
    description: 'Displays when users launch or switch back to the Android application.',
    duration: 5,
    rewardCash: 1.00,
    rewardCoins: 10,
    badge: 'App Launch'
  },
  ANCHORED_ADAPTIVE_BANNER: {
    id: PROD_BANNER_ID,
    isTestUnit: false,
    format: 'Banner',
    key: 'anchored_adaptive_banner',
    description: 'Anchored adaptive banner unit fixed at screen edge.',
    width: '100%',
    height: '50px',
    duration: 5,
    rewardCash: 0.50,
    rewardCoins: 5,
    badge: 'Banner'
  },
  INLINE_ADAPTIVE_BANNER: {
    id: PROD_BANNER_ID,
    isTestUnit: false,
    format: 'Inline Adaptive Banner',
    key: 'inline_adaptive_banner',
    description: 'Embedded responsive banner placed inside content feeds.',
    width: '100%',
    height: '90px',
    duration: 5,
    rewardCash: 0.75,
    rewardCoins: 8,
    badge: 'Inline Banner'
  },
  FIXED_SIZE_BANNER: {
    id: PROD_BANNER_ID,
    isTestUnit: false,
    format: 'Fixed Size Banner',
    key: 'fixed_size_banner',
    description: 'Standard 320x50 rectangular banner unit.',
    width: '320px',
    height: '50px',
    duration: 5,
    rewardCash: 0.50,
    rewardCoins: 5,
    badge: '320x50 Banner'
  },
  INTERSTITIAL: {
    id: PROD_INTERSTITIAL_ID,
    isTestUnit: false,
    format: 'Interstitial',
    key: 'interstitial',
    description: 'Full-screen transition ad unit.',
    duration: 5,
    rewardCash: 2.50,
    rewardCoins: 25,
    badge: 'Interstitial'
  },
  REWARDED: {
    id: PROD_REWARDED_ID || ADMOB_TEST_UNITS.REWARDED,
    isTestUnit: !PROD_REWARDED_ID,
    format: 'Rewarded Ads',
    key: 'rewarded',
    description: 'Full video ad experience awarding ₹3.50 + 35 Coins upon completion.',
    duration: 15,
    rewardCash: 3.50,
    rewardCoins: 35,
    badge: 'High Yield'
  },
  REWARDED_INTERSTITIAL: {
    id: PROD_REWARDED_INTERSTITIAL_ID || ADMOB_TEST_UNITS.REWARDED_INTERSTITIAL,
    isTestUnit: !PROD_REWARDED_INTERSTITIAL_ID,
    format: 'Rewarded Interstitial',
    key: 'rewarded_interstitial',
    description: 'Full screen rewarded interstitial giving instant cash upon completion.',
    duration: 10,
    rewardCash: 3.00,
    rewardCoins: 30,
    badge: 'Instant Reward'
  },
  NATIVE: {
    id: PROD_NATIVE_ID,
    isTestUnit: false,
    format: 'Native Advanced',
    key: 'native',
    description: 'Native Advanced ad unit matched to the VictorADS interface.',
    duration: 5,
    rewardCash: 1.50,
    rewardCoins: 15,
    badge: 'Native'
  },
  NATIVE_VIDEO: {
    id: PROD_NATIVE_ID,
    isTestUnit: false,
    format: 'Native Advanced Video',
    key: 'native_video',
    description: 'Native Advanced rich media card featuring video assets.',
    duration: 8,
    rewardCash: 2.00,
    rewardCoins: 20,
    badge: 'Native Video'
  },
  PICTURE_IN_PICTURE: {
    id: PROD_BANNER_ID,
    isTestUnit: false,
    format: 'Picture-in-picture',
    key: 'picture_in_picture',
    description: 'Floating PiP sponsor widget while browsing tools.',
    duration: 5,
    rewardCash: 1.25,
    rewardCoins: 12,
    badge: 'Floating PiP'
  }
};

export function getAdMobList() {
  return Object.values(ADMOB_UNITS);
}
