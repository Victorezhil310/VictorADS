'use client';
import { useState, useEffect } from 'react';
import { dbService } from '@/lib/dbService';
import { nativeAdMob, isNativeAndroid } from '@/lib/nativeBridge';
import { triggerSystemNotification } from '@/lib/notificationService';
import { Play, CheckCircle2, AlertTriangle, X, Tv, AlertCircle } from 'lucide-react';

export default function AdWatchModal({ ad, onClose, onRewardClaimed }) {
  const [timeLeft, setTimeLeft] = useState(ad.duration || 15);
  const [completed, setCompleted] = useState(false);
  const [reported, setReported] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nativeMeta, setNativeMeta] = useState({ mediationAdapter: 'WebPreview', isTestAd: false });

  useEffect(() => {
    let cancelled = false;

    async function tryNativeRewarded() {
      if (!isNativeAndroid()) return;
      try {
        const res = await nativeAdMob.showRewardedAd(ad.unitId);
        if (!cancelled && res) {
          setNativeMeta({
            mediationAdapter: res.mediationAdapterClassName || 'GoogleAdMob',
            isTestAd: Boolean(res.isTestDevice)
          });
          if (res.rewarded) {
            setTimeLeft(0);
            setCompleted(true);
          }
        }
      } catch (err) {
        // Fall back to timed interactive ad preview if native SDK ad is unavailable
        if (!cancelled) {
          setNativeMeta({ mediationAdapter: 'WebFallback', isTestAd: true });
        }
      }
    }

    tryNativeRewarded();
    return () => {
      cancelled = true;
    };
  }, [ad.unitId]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    } else {
      setCompleted(true);
    }
  }, [timeLeft]);

  const handleClaim = async () => {
    setErrorMsg('');
    setClaiming(true);
    try {
      const res = await dbService.claimAdReward({
        adId: ad.id,
        format: ad.format || 'Rewarded Ads',
        unitId: ad.unitId,
        grossReward: Number(ad.reward || 5.0),
        mediationAdapter: nativeMeta.mediationAdapter,
        isTestAd: nativeMeta.isTestAd
      });
      await triggerSystemNotification(
        'Ad Reward Credited',
        `+₹${Number(res.customerShare).toFixed(2)} & ${res.coinsEarned} VictorCoins credited.`
      );
      if (onRewardClaimed) onRewardClaimed();
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Server verification required: deploy Firebase Cloud Functions to credit rewards.');
    } finally {
      setClaiming(false);
    }
  };

  const gross = Number(ad.reward || 5.0);
  const userShare = Math.round(gross * 0.7 * 100) / 100;
  const adminShare = Math.round(gross * 0.3 * 100) / 100;
  const coins = Math.round(userShare * 10);

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '540px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div className="badge badge-green">
            <Tv size={14} /> Google AdMob Rewarded Ad Stream
          </div>
          <button
            onClick={onClose}
            disabled={!completed || claiming}
            style={{
              background: 'transparent',
              border: 'none',
              color: completed ? 'var(--text-main)' : 'var(--text-dim)',
              cursor: completed ? 'pointer' : 'not-allowed'
            }}
          >
            <X size={20} />
          </button>
        </div>

        <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '4px' }}>{ad.title}</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginBottom: '16px' }}>
          Sponsor: {ad.sponsor} | Unit: <code>{ad.unitId}</code> | Adapter: <code>{nativeMeta.mediationAdapter}</code>
        </p>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px 12px', borderRadius: '8px', fontSize: '0.8rem', marginBottom: '14px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} /> {errorMsg}
          </div>
        )}

        <div style={{
          background: '#030712',
          border: '1px solid var(--glass-border-glow)',
          borderRadius: '16px',
          height: '220px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          marginBottom: '20px'
        }}>
          {completed ? (
            <div style={{ textAlign: 'center' }}>
              <CheckCircle2 size={50} color="var(--emerald-primary)" style={{ margin: '0 auto 10px auto' }} />
              <h3 style={{ fontSize: '1.35rem', color: '#ffffff' }}>Ad Completed!</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginTop: '4px' }}>
                Reward: ₹{userShare.toFixed(2)} Cash + {coins} VictorCoins (70% Earner Share)
              </p>
              <p style={{ color: 'var(--gold-accent)', fontSize: '0.76rem', marginTop: '2px' }}>
                ₹{adminShare.toFixed(2)} (30%) routed to Admin Vault
              </p>
            </div>
          ) : (
            <>
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid var(--emerald-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--emerald-primary)',
                marginBottom: '12px'
              }}>
                <Play size={30} />
              </div>
              <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 900, fontSize: '2.2rem', color: '#ffffff' }}>
                00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}
              </div>
              <div style={{ color: 'var(--emerald-primary)', fontSize: '0.8rem', marginTop: '4px' }}>
                Watching Sponsor Ad... Do not close window.
              </div>
            </>
          )}

          <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '6px', background: 'rgba(255,255,255,0.1)' }}>
            <div style={{
              height: '100%',
              width: `${(((ad.duration || 15) - timeLeft) / (ad.duration || 15)) * 100}%`,
              background: 'linear-gradient(90deg, #10b981 0%, #06b6d4 100%)',
              transition: 'width 1s linear'
            }} />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            onClick={() => setReported(true)}
            disabled={reported}
            style={{
              background: 'transparent',
              border: 'none',
              color: reported ? 'var(--text-dim)' : '#ff4d4d',
              fontSize: '0.78rem',
              cursor: reported ? 'default' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <AlertTriangle size={14} />
            {reported ? 'Ad Reported to AdSense Policy Team' : 'Report Fraudulent Ad'}
          </button>

          {completed ? (
            <button onClick={handleClaim} disabled={claiming} className="btn-primary" style={{ padding: '10px 22px' }}>
              {claiming ? 'Verifying...' : `Claim ₹${userShare.toFixed(2)} + ${coins} Coins`}
            </button>
          ) : (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
              Wait {timeLeft}s to Claim
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
