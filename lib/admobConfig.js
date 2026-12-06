// Official Google AdMob Configuration for VictorADS
// App ID: ca-app-pub-3286584236618316~4754896558

export const ADMOB_APP_ID = 'ca-app-pub-3286584236618316~4754896558';

// Official Google sample test unit IDs (used when testing in DEBUG mode if needed)
export const ADMOB_TEST_UNITS = {
  BANNER: 'ca-app-pub-3940256099942544/6300978111',
  INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
  NATIVE: 'ca-app-pub-3940256099942544/2247696110',
  REWARDED: 'ca-app-pub-3940256099942544/5224354917',
  REWARDED_INTERSTITIAL: 'ca-app-pub-3940256099942544/5354046379',
  APP_OPEN: 'ca-app-pub-3940256099942544/9257395921'
};

export const ADMOB_UNITS = {
  APP_OPEN: {
    id: 'ca-app-pub-3940256099942544/9257395921',
    format: 'App Open',
    key: 'app_open',
    description: 'Displays when users launch or switch back to the application.',
    rewardCash: 1.00,
    rewardCoins: 10,
    badge: 'App Launch Stream'
  },
  ANCHORED_ADAPTIVE_BANNER: {
    id: 'ca-app-pub-3286584236618316/9375082005',
    format: 'Banner (bann)',
    key: 'anchored_adaptive_banner',
    description: 'Live production Banner unit fixed at the screen edge adapting to device width.',
    width: '100%',
    height: '50px',
    rewardCash: 0.50,
    rewardCoins: 5,
    badge: 'Live Banner'
  },
  INLINE_ADAPTIVE_BANNER: {
    id: 'ca-app-pub-3286584236618316/9375082005',
    format: 'Inline Adaptive Banner (bann)',
    key: 'inline_adaptive_banner',
    description: 'Embedded responsive Banner unit placed within scrollable content feeds.',
    width: '100%',
    height: '90px',
    rewardCash: 0.75,
    rewardCoins: 8,
    badge: 'Live Inline Banner'
  },
  FIXED_SIZE_BANNER: {
    id: 'ca-app-pub-3286584236618316/9375082005',
    format: 'Fixed Size Banner (bann)',
    key: 'fixed_size_banner',
    description: 'Standard 320x50 fixed rectangular Banner unit.',
    width: '320px',
    height: '50px',
    rewardCash: 0.50,
    rewardCoins: 5,
    badge: 'Live 320x50'
  },
  INTERSTITIAL: {
    id: 'ca-app-pub-3286584236618316/1855684636',
    format: 'Interstitial (vvc)',
    key: 'interstitial',
    description: 'Live full-screen Interstitial transition ad (No cap).',
    duration: 5,
    rewardCash: 2.50,
    rewardCoins: 25,
    badge: 'Live Interstitial'
  },
  REWARDED: {
    id: 'ca-app-pub-3940256099942544/5224354917',
    format: 'Rewarded Ads',
    key: 'rewarded',
    description: 'Full video ad experience where users opt-in to earn ₹3.50 + 35 Coins per view.',
    duration: 15,
    rewardCash: 3.50,
    rewardCoins: 35,
    badge: 'High Yield Stream'
  },
  REWARDED_INTERSTITIAL: {
    id: 'ca-app-pub-3940256099942544/5354046379',
    format: 'Rewarded Interstitial',
    key: 'rewarded_interstitial',
    description: 'Full screen interstitial giving users cash rewards upon completion.',
    duration: 10,
    rewardCash: 3.00,
    rewardCoins: 30,
    badge: 'Instant Reward'
  },
  NATIVE: {
    id: 'ca-app-pub-3286584236618316/5614307103',
    format: 'Native Advanced (csas)',
    key: 'native',
    description: 'Live Native Advanced ad unit matched seamlessly to app look & feel.',
    rewardCash: 1.50,
    rewardCoins: 15,
    badge: 'Live Native Advanced'
  },
  NATIVE_VIDEO: {
    id: 'ca-app-pub-3286584236618316/5614307103',
    format: 'Native Advanced Video (csas)',
    key: 'native_video',
    description: 'Live Native Advanced rich media card featuring video assets and CTAs.',
    rewardCash: 2.00,
    rewardCoins: 20,
    badge: 'Live Native Media'
  },
  PICTURE_IN_PICTURE: {
    id: 'ca-app-pub-3286584236618316/9375082005',
    format: 'Picture-in-picture',
    key: 'picture_in_picture',
    description: 'Floating PiP widget staying pinned at corner while user browses tools.',
    rewardCash: 1.25,
    rewardCoins: 12,
    badge: 'Floating PiP'
  }
};

export function getAdMobList() {
  return Object.values(ADMOB_UNITS);
}
