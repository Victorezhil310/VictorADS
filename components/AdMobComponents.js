'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { ADMOB_UNITS, ADSENSE_CONFIG } from '@/lib/admobConfig';
import { dbService } from '@/lib/dbService';
import { nativeAdMob, isNativeAndroid } from '@/lib/nativeBridge';
import { triggerSystemNotification } from '@/lib/notificationService';
import {
  Tv,
  X,
  Play,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Sparkles,
  ShieldCheck,
  Zap,
  Layout,
  Bug,
  ArrowRight,
  Clock
} from 'lucide-react';

/**
 * Google AdSense Display Unit (Web) with graceful unfilled fallback.
 * Never exposes raw publisher or slot IDs in the public UI.
 */
export function AdSenseLiveSlot({ slot = '', format = 'auto', label = 'Sponsored Display' }) {
  const resolvedClient = ADSENSE_CONFIG.client;
  const resolvedSlot = slot || ADSENSE_CONFIG.displaySlot;
  const insRef = useRef(null);
  const [adState, setAdState] = useState(
    resolvedClient && resolvedSlot ? 'loading' : 'fallback'
  );

  useEffect(() => {
    if (isNativeAndroid() || !resolvedClient || !resolvedSlot) {
      setAdState('fallback');
      return;
    }

    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    if (isLocalhost) {
      setAdState('fallback');
      return;
    }

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (_) {
      setAdState('fallback');
      return;
    }

    const el = insRef.current;
    if (!el) return;

    const checkStatus = () => {
      const status = el.getAttribute('data-ad-status');
      if (status === 'filled') {
        setAdState('filled');
      } else if (status === 'unfilled') {
        setAdState('fallback');
      }
    };

    const observer = new MutationObserver(checkStatus);
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] });

    const timeout = setTimeout(() => {
      const status = el.getAttribute('data-ad-status');
      const hasHeight = el.offsetHeight > 20 && el.querySelector('iframe');
      if (status === 'filled' || hasHeight) {
        setAdState('filled');
      } else {
        setAdState('fallback');
      }
    }, 3000);

    return () => {
      observer.disconnect();
      clearTimeout(timeout);
    };
  }, [resolvedClient, resolvedSlot]);

  if (isNativeAndroid()) {
    return null;
  }

  return (
    <div className="glass-card" style={{ padding: '16px 20px', border: '1px solid var(--glass-border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>{label}</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
          {adState === 'filled' ? 'Verified Partner Ad' : 'VictorADS Partner Spotlight'}
        </span>
      </div>

      {resolvedClient && resolvedSlot && adState !== 'fallback' && (
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: 'block', minHeight: adState === 'filled' ? '90px' : '1px' }}
          data-ad-client={resolvedClient}
          data-ad-slot={resolvedSlot}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      )}

      {adState === 'fallback' && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          padding: '12px 16px',
          borderRadius: '10px',
          background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.08) 0%, rgba(6, 182, 212, 0.08) 100%)',
          border: '1px solid rgba(16, 185, 129, 0.2)'
        }}>
          <div>
            <div style={{ color: '#ffffff', fontWeight: 700, fontSize: '0.92rem' }}>
              Upgrade to VIP Ad-Free (+20% Bandwidth Yield)
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem', marginTop: '2px' }}>
              Zero banners, priority 24/7 Cashier payouts, and 0% P2P marketplace fee options.
            </div>
          </div>
          <Link href="/subscriptions" className="btn-green" style={{ padding: '8px 16px', fontSize: '0.8rem' }}>
            Explore VIP Plans <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}

async function creditAdFormatReward(unitConfig, mediationAdapter = 'WebPreview', isTestAd = false) {
  const res = await dbService.claimAdReward({
    adId: `ad_${unitConfig.key}`,
    unitKey: unitConfig.key,
    format: unitConfig.format,
    mediationAdapter,
    isTestAd
  });
  await triggerSystemNotification(
    `${unitConfig.format} Reward`,
    `+₹${Number(res.customerShare).toFixed(2)} & ${res.coinsEarned} Coins credited.`
  );
  return res;
}

export function AdMobAppOpenModal({ onClose, onReward }) {
  const config = ADMOB_UNITS.APP_OPEN;
  const [timeLeft, setTimeLeft] = useState(config.duration || 5);
  const [completed, setCompleted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState({ adapter: 'WebPreview', isTest: Boolean(config.isTestUnit) });

  useEffect(() => {
    if (!isNativeAndroid()) return;
    nativeAdMob.showAppOpenAd(config.id)
      .then((res) => {
        if (res?.completed) {
          setMeta({ adapter: res.mediationAdapterClassName || 'GoogleAdMob', isTest: Boolean(res.isTestDevice) });
          setTimeLeft(0);
          setCompleted(true);
        }
      })
      .catch(() => {});
  }, [config.id]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
      return () => clearInterval(timer);
    }
    setCompleted(true);
  }, [timeLeft]);

  const handleClaim = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, meta.adapter, meta.isTest);
      if (onReward) onReward();
      onClose();
    } catch (e) {
      setErrorMsg(e.message || 'Server verification required to credit reward.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 9999 }}>
      <div className="modal-content" style={{ maxWidth: '480px', border: '2px solid var(--emerald-primary)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <span className="badge badge-green">
            <Sparkles size={12} /> App Open Sponsor Stream
          </span>
          {completed && (
            <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px', borderRadius: '8px', fontSize: '0.8rem', marginBottom: '12px' }}>
            {errorMsg}
          </div>
        )}

        <div style={{ background: '#0b0f19', padding: '20px', borderRadius: '12px', textAlign: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '10px' }}>Welcome back to VictorADS!</h3>
          <div style={{ padding: '16px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '10px', border: '1px dashed var(--emerald-primary)' }}>
            {completed ? (
              <div style={{ color: 'var(--emerald-primary)', fontWeight: 700 }}>
                <CheckCircle2 size={36} style={{ margin: '0 auto 8px auto' }} />
                Sponsor Check-In Verified (+₹{config.rewardCash.toFixed(2)})
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#ffffff', fontFamily: 'var(--font-heading)' }}>
                  00:0{timeLeft}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
                  Verifying Sponsor Impression...
                </div>
              </div>
            )}
          </div>
        </div>

        {completed ? (
          <button onClick={handleClaim} disabled={busy} className="btn-primary" style={{ padding: '10px 20px', width: '100%', justifyContent: 'center' }}>
            {busy ? 'Crediting...' : `Continue & Claim ₹${config.rewardCash.toFixed(2)}`}
          </button>
        ) : (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textAlign: 'center' }}>
            Skip available in {timeLeft}s
          </div>
        )}
      </div>
    </div>
  );
}

export function AdMobBanner({ type = 'ANCHORED_ADAPTIVE_BANNER', onReward }) {
  const config = ADMOB_UNITS[type] || ADMOB_UNITS.ANCHORED_ADAPTIVE_BANNER;
  const [countdown, setCountdown] = useState(config.duration || 5);
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (type === 'ANCHORED_ADAPTIVE_BANNER' && isNativeAndroid()) {
      nativeAdMob.showBannerAd(config.id).catch(() => {});
      return () => {
        nativeAdMob.hideBannerAd().catch(() => {});
      };
    }
  }, [type, config.id]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleInteract = async () => {
    if (claimed || countdown > 0 || busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, isNativeAndroid() ? 'GoogleAdMobBanner' : 'WebBanner', Boolean(config.isTestUnit));
      setClaimed(true);
      if (onReward) onReward();
    } catch (e) {
      setErrorMsg(e.message || 'Claim failed');
    } finally {
      setBusy(false);
    }
  };

  if (type === 'ANCHORED_ADAPTIVE_BANNER') {
    return (
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 990,
        background: 'rgba(10, 15, 26, 0.95)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid var(--emerald-primary)',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        boxShadow: '0 -4px 20px rgba(0,0,0,0.5)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="badge badge-green" style={{ fontSize: '0.65rem' }}>Sponsored Banner</span>
          <span style={{ fontSize: '0.8rem', color: '#ffffff', fontWeight: 600 }}>
            {errorMsg || 'Monetize your daily internet connection on VictorADS'}
          </span>
        </div>
        <button onClick={handleInteract} disabled={claimed || countdown > 0 || busy} className="btn-green" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
          {claimed ? `Claimed +₹${config.rewardCash.toFixed(2)}` : countdown > 0 ? `View (${countdown}s)` : busy ? 'Crediting...' : `Claim +₹${config.rewardCash.toFixed(2)}`}
        </button>
      </div>
    );
  }

  return (
    <div style={{
      background: 'rgba(255, 255, 255, 0.02)',
      border: '1px solid var(--glass-border-glow)',
      borderRadius: '12px',
      padding: '16px',
      margin: '12px 0',
      textAlign: 'center'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
        <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>{config.format}</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{config.badge}</span>
      </div>
      <div style={{
        width: '100%',
        minHeight: config.height,
        background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.1) 0%, rgba(6, 186, 212, 0.1) 100%)',
        border: '1px dashed var(--cyan-accent)',
        borderRadius: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 14px',
        gap: '10px'
      }}>
        <div style={{ textAlign: 'left', fontSize: '0.8rem', color: '#fff' }}>
          {errorMsg || 'Verified Partner Banner Slot'}
        </div>
        <button onClick={handleInteract} disabled={claimed || countdown > 0 || busy} className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.75rem' }}>
          {claimed ? 'Credited' : countdown > 0 ? `Wait ${countdown}s` : busy ? 'Crediting...' : `Claim (+₹${config.rewardCash.toFixed(2)})`}
        </button>
      </div>
    </div>
  );
}

export function AdMobInterstitialModal({ onClose, onReward }) {
  const config = ADMOB_UNITS.INTERSTITIAL;
  const [timeLeft, setTimeLeft] = useState(config.duration || 5);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [meta, setMeta] = useState({ adapter: 'WebPreview', isTest: Boolean(config.isTestUnit) });

  useEffect(() => {
    if (!isNativeAndroid()) return;
    nativeAdMob.showInterstitialAd(config.id)
      .then((res) => {
        if (res?.completed) {
          setMeta({ adapter: res.mediationAdapterClassName || 'GoogleAdMob', isTest: Boolean(res.isTestDevice) });
          setTimeLeft(0);
          setCompleted(true);
        }
      })
      .catch(() => {});
  }, [config.id]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
      return () => clearInterval(timer);
    }
    setCompleted(true);
  }, [timeLeft]);

  const handleClaim = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, meta.adapter, meta.isTest);
      if (onReward) onReward();
      onClose();
    } catch (e) {
      setErrorMsg(e.message || 'Server verification required.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content" style={{ maxWidth: '520px', border: '2px solid var(--gold-accent)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span className="badge badge-gold">
            <Maximize2 size={12} /> Sponsor Interstitial Ad
          </span>
          {completed && (
            <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px', borderRadius: '8px', fontSize: '0.8rem', marginBottom: '12px' }}>
            {errorMsg}
          </div>
        )}

        <div style={{ background: '#080d1a', padding: '24px', borderRadius: '16px', textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ height: '140px', background: 'rgba(245, 158, 11, 0.08)', borderRadius: '12px', border: '1px dashed var(--gold-accent)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {completed ? (
              <div>
                <CheckCircle2 size={44} color="var(--gold-accent)" style={{ margin: '0 auto 8px auto' }} />
                <div style={{ color: '#ffffff', fontWeight: 700 }}>Interstitial Completed</div>
                <div style={{ color: 'var(--gold-accent)', fontSize: '0.85rem' }}>₹{config.rewardCash.toFixed(2)} Cash + {config.rewardCoins} Coins</div>
              </div>
            ) : (
              <div style={{ fontSize: '2.4rem', fontWeight: 900, color: 'var(--gold-accent)', fontFamily: 'var(--font-heading)' }}>
                00:0{timeLeft}
              </div>
            )}
          </div>
        </div>

        {completed ? (
          <button onClick={handleClaim} disabled={busy} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            {busy ? 'Crediting...' : `Claim ₹${config.rewardCash.toFixed(2)} & Continue`}
          </button>
        ) : (
          <div style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-dim)' }}>
            Closing allowed in {timeLeft} seconds...
          </div>
        )}
      </div>
    </div>
  );
}

export function AdMobRewardedInterstitialModal({ onClose, onReward }) {
  const config = ADMOB_UNITS.REWARDED_INTERSTITIAL;
  const [timeLeft, setTimeLeft] = useState(config.duration || 10);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [meta, setMeta] = useState({ adapter: 'WebPreview', isTest: Boolean(config.isTestUnit) });

  useEffect(() => {
    if (!isNativeAndroid()) return;
    nativeAdMob.showRewardedInterstitialAd(config.id)
      .then((res) => {
        if (res?.rewarded) {
          setMeta({ adapter: res.mediationAdapterClassName || 'GoogleAdMob', isTest: Boolean(res.isTestDevice) });
          setTimeLeft(0);
          setCompleted(true);
        }
      })
      .catch(() => {});
  }, [config.id]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
      return () => clearInterval(timer);
    }
    setCompleted(true);
  }, [timeLeft]);

  const handleClaim = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, meta.adapter, meta.isTest);
      if (onReward) onReward();
      onClose();
    } catch (e) {
      setErrorMsg(e.message || 'Server verification required.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content" style={{ maxWidth: '520px', border: '2px solid var(--cyan-accent)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <span className="badge badge-cyan">
            <Zap size={12} /> Rewarded Interstitial Stream
          </span>
          {completed && (
            <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer' }}>
              <X size={20} />
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px', borderRadius: '8px', fontSize: '0.8rem', marginBottom: '12px' }}>
            {errorMsg}
          </div>
        )}

        <div style={{ background: '#080d1a', padding: '24px', borderRadius: '16px', textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ height: '140px', background: 'rgba(6, 186, 212, 0.08)', borderRadius: '12px', border: '1px dashed var(--cyan-accent)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            {completed ? (
              <div>
                <CheckCircle2 size={42} color="var(--cyan-accent)" style={{ margin: '0 auto 8px auto' }} />
                <div style={{ color: '#ffffff', fontWeight: 700 }}>Rewarded Interstitial Finished</div>
                <div style={{ color: 'var(--cyan-accent)', fontSize: '0.85rem' }}>₹{config.rewardCash.toFixed(2)} Cash + {config.rewardCoins} Coins</div>
              </div>
            ) : (
              <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--cyan-accent)', fontFamily: 'var(--font-heading)' }}>
                00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}
              </div>
            )}
          </div>
        </div>

        {completed ? (
          <button onClick={handleClaim} disabled={busy} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            {busy ? 'Crediting...' : `Claim ₹${config.rewardCash.toFixed(2)} & Close`}
          </button>
        ) : (
          <div style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-dim)' }}>
            Wait {timeLeft}s to collect reward...
          </div>
        )}
      </div>
    </div>
  );
}

export function AdMobNativeCard({ onReward }) {
  const config = ADMOB_UNITS.NATIVE;
  const [countdown, setCountdown] = useState(config.duration || 5);
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleClaim = async () => {
    if (claimed || countdown > 0 || busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, 'GoogleAdMobNative', Boolean(config.isTestUnit));
      setClaimed(true);
      if (onReward) onReward();
    } catch (e) {
      setErrorMsg(e.message || 'Claim failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '16px', border: '1px solid var(--emerald-primary)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>Native Sponsor Card</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{config.badge}</span>
      </div>
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <Layout size={24} color="var(--emerald-primary)" />
        <div style={{ flex: 1 }}>
          <h4 style={{ fontSize: '0.95rem', color: '#ffffff' }}>CyberShield Security</h4>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>{errorMsg || 'Encrypted proxy & firewall protection.'}</p>
        </div>
        <button onClick={handleClaim} disabled={claimed || countdown > 0 || busy} className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>
          {claimed ? 'Claimed' : countdown > 0 ? `${countdown}s` : busy ? '...' : `+₹${config.rewardCash.toFixed(2)}`}
        </button>
      </div>
    </div>
  );
}

export function AdMobNativeVideoCard({ onReward }) {
  const config = ADMOB_UNITS.NATIVE_VIDEO;
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let timer;
    if (playing && progress < 100) {
      timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            setPlaying(false);
            return 100;
          }
          return prev + 12.5;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [playing, progress]);

  const handleClaim = async () => {
    if (claimed || busy) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await creditAdFormatReward(config, 'GoogleAdMobNativeVideo', Boolean(config.isTestUnit));
      setClaimed(true);
      if (onReward) onReward();
    } catch (e) {
      setErrorMsg(e.message || 'Claim failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '20px', border: '1px solid var(--cyan-accent)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}><Tv size={12} /> Native Video Showcase</span>
        <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{config.duration}s Stream</span>
      </div>

      {errorMsg && (
        <div style={{ color: '#ff4d4d', fontSize: '0.78rem', marginBottom: '8px' }}>{errorMsg}</div>
      )}

      <div style={{ height: '140px', background: '#050914', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', marginBottom: '12px' }}>
        {progress >= 100 ? (
          <div style={{ textAlign: 'center', color: 'var(--cyan-accent)', fontWeight: 700 }}>
            <CheckCircle2 size={32} style={{ margin: '0 auto 4px auto' }} />
            Video Complete (+₹{config.rewardCash.toFixed(2)})
          </div>
        ) : playing ? (
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--cyan-accent)' }}>{Math.round(progress)}%</div>
        ) : (
          <button onClick={() => setPlaying(true)} className="btn-secondary" style={{ borderRadius: '50%', width: '48px', height: '48px', padding: 0, justifyContent: 'center' }}>
            <Play size={22} />
          </button>
        )}
        <div style={{ position: 'absolute', bottom: 0, left: 0, width: `${progress}%`, height: '4px', background: 'var(--cyan-accent)' }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.84rem', color: '#fff', fontWeight: 600 }}>Rich Media Sponsor Slot</span>
        {progress >= 100 ? (
          <button onClick={handleClaim} disabled={claimed || busy} className="btn-primary" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
            {claimed ? 'Claimed' : busy ? 'Crediting...' : `Claim ₹${config.rewardCash.toFixed(2)}`}
          </button>
        ) : (
          <button onClick={() => setPlaying(true)} disabled={playing} className="btn-secondary" style={{ padding: '6px 14px', fontSize: '0.78rem' }}>
            {playing ? 'Watching...' : 'Play Video'}
          </button>
        )}
      </div>
    </div>
  );
}

export function AdMobPiPWidget({ onReward }) {
  const config = ADMOB_UNITS.PICTURE_IN_PICTURE;
  const [minimized, setMinimized] = useState(false);
  const [countdown, setCountdown] = useState(config.duration || 5);
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((p) => Math.max(0, p - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleClaim = async () => {
    if (claimed || countdown > 0 || busy) return;
    setBusy(true);
    try {
      await creditAdFormatReward(config, 'GoogleAdMobPiP', Boolean(config.isTestUnit));
      setClaimed(true);
      if (onReward) onReward();
    } catch (_) {
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: '80px',
      right: '20px',
      zIndex: 990,
      width: minimized ? '170px' : '260px',
      background: 'rgba(15, 23, 42, 0.95)',
      backdropFilter: 'blur(16px)',
      border: '1px solid var(--emerald-primary)',
      borderRadius: '16px',
      padding: '12px',
      boxShadow: '0 8px 32px rgba(0,0,0,0.6)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
        <span className="badge badge-green" style={{ fontSize: '0.6rem' }}>PiP Ad</span>
        <button onClick={() => setMinimized(!minimized)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
          {minimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
        </button>
      </div>
      {!minimized && (
        <button onClick={handleClaim} disabled={claimed || countdown > 0 || busy} className="btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '6px', fontSize: '0.76rem' }}>
          {claimed ? `Claimed +₹${config.rewardCash.toFixed(2)}` : countdown > 0 ? `Wait ${countdown}s` : `Claim PiP (+₹${config.rewardCash.toFixed(2)})`}
        </button>
      )}
    </div>
  );
}

export default function AdMobIntegrationHub({ onBalanceUpdated }) {
  const [activeModal, setActiveModal] = useState(null);
  const [diagnostics, setDiagnostics] = useState(null);
  const [testDeviceInput, setTestDeviceInput] = useState('');
  const [diagMsg, setDiagMsg] = useState('');
  const [showDevDiag, setShowDevDiag] = useState(false);

  const loadDiagnostics = async () => {
    try {
      const d = await nativeAdMob.getDiagnostics();
      setDiagnostics(d);
    } catch (_) {}
  };

  useEffect(() => {
    loadDiagnostics();
  }, []);

  const handleApplyTestDevice = async (e) => {
    e.preventDefault();
    setDiagMsg('');
    const ids = testDeviceInput.split(',').map((s) => s.trim()).filter(Boolean);
    const res = await nativeAdMob.setTestDeviceIds(ids);
    setDiagMsg(
      res.applied
        ? `Applied test device IDs (${ids.length}).`
        : (res.reason || 'Could not apply test device IDs.')
    );
    loadDiagnostics();
  };

  return (
    <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--emerald-primary)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <div className="badge badge-green" style={{ marginBottom: '6px' }}>
            <ShieldCheck size={14} /> Sponsor &amp; Native Ad Formats
          </div>
          <h2 style={{ fontSize: '1.5rem', color: '#ffffff' }}>Interactive Ad Formats</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            Complete any sponsor ad stream below to earn verified cash rewards and VictorCoins.
          </p>
        </div>

        {isNativeAndroid() && (
          <button
            type="button"
            onClick={() => setShowDevDiag(!showDevDiag)}
            className="btn-secondary"
            style={{ fontSize: '0.75rem', padding: '6px 12px' }}
          >
            <Bug size={14} /> {showDevDiag ? 'Hide SDK Status' : 'Android SDK Status'}
          </button>
        )}
      </div>

      {showDevDiag && isNativeAndroid() && (
        <div style={{ background: 'rgba(6,186,212,0.06)', border: '1px solid rgba(6,186,212,0.3)', borderRadius: '12px', padding: '16px', marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <strong style={{ color: '#fff', fontSize: '0.9rem' }}>Android AdMob SDK Diagnostics</strong>
            <span style={{ fontSize: '0.75rem', color: 'var(--cyan-accent)' }}>
              SDK: {diagnostics?.sdkVersion || 'Loading...'} | {diagnostics?.isDebugBuild ? 'DEBUG' : 'RELEASE'}
            </span>
          </div>
          {diagnostics?.isDebugBuild && (
            <form onSubmit={handleApplyTestDevice} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="form-input"
                style={{ flex: 1, minWidth: '220px', fontSize: '0.8rem' }}
                placeholder="Paste Logcat Test Device ID"
                value={testDeviceInput}
                onChange={(e) => setTestDeviceInput(e.target.value)}
              />
              <button type="submit" className="btn-secondary" style={{ fontSize: '0.78rem', padding: '8px 14px' }}>
                Set Test Device IDs
              </button>
            </form>
          )}
          {diagMsg && <div style={{ fontSize: '0.76rem', color: 'var(--emerald-primary)', marginTop: '8px' }}>{diagMsg}</div>}
        </div>
      )}

      {/* Formats Grid */}
      <div className="grid-2" style={{ gap: '16px' }}>
        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span className="badge badge-green">App Open</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--emerald-primary)', fontWeight: 700 }}>+₹{ADMOB_UNITS.APP_OPEN.rewardCash.toFixed(2)}</span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
            <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} /> {ADMOB_UNITS.APP_OPEN.duration}s sponsor check-in stream
          </p>
          <button onClick={() => setActiveModal('APP_OPEN')} className="btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem' }}>
            Launch App Open Ad
          </button>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span className="badge badge-gold">Interstitial</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--gold-accent)', fontWeight: 700 }}>+₹{ADMOB_UNITS.INTERSTITIAL.rewardCash.toFixed(2)}</span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
            <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} /> {ADMOB_UNITS.INTERSTITIAL.duration}s full-screen transition ad
          </p>
          <button onClick={() => setActiveModal('INTERSTITIAL')} className="btn-primary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem' }}>
            Trigger Interstitial
          </button>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', border: '1px solid var(--glass-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span className="badge badge-cyan">Rewarded Interstitial</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--cyan-accent)', fontWeight: 700 }}>+₹{ADMOB_UNITS.REWARDED_INTERSTITIAL.rewardCash.toFixed(2)}</span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
            <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} /> {ADMOB_UNITS.REWARDED_INTERSTITIAL.duration}s instant cash interstitial
          </p>
          <button onClick={() => setActiveModal('REWARDED_INTERSTITIAL')} className="btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem' }}>
            Trigger Rewarded Interstitial
          </button>
        </div>

        <AdMobNativeCard onReward={onBalanceUpdated} />
        <AdMobBanner type="INLINE_ADAPTIVE_BANNER" onReward={onBalanceUpdated} />
        <AdMobBanner type="FIXED_SIZE_BANNER" onReward={onBalanceUpdated} />
        <div style={{ gridColumn: '1 / -1' }}>
          <AdMobNativeVideoCard onReward={onBalanceUpdated} />
        </div>
      </div>

      {activeModal === 'APP_OPEN' && <AdMobAppOpenModal onClose={() => setActiveModal(null)} onReward={onBalanceUpdated} />}
      {activeModal === 'INTERSTITIAL' && <AdMobInterstitialModal onClose={() => setActiveModal(null)} onReward={onBalanceUpdated} />}
      {activeModal === 'REWARDED_INTERSTITIAL' && <AdMobRewardedInterstitialModal onClose={() => setActiveModal(null)} onReward={onBalanceUpdated} />}
    </div>
  );
}
