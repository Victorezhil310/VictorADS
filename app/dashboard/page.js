'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import BandwidthSimulator from '@/components/BandwidthSimulator';
import AdWatchModal from '@/components/AdWatchModal';
import AdMobIntegrationHub, { AdMobBanner } from '@/components/AdMobComponents';
import UserProfileSection from '@/components/UserProfileSection';
import Link from 'next/link';
import {
  Tv,
  Wallet,
  Coins,
  Zap,
  Gift,
  Play
} from 'lucide-react';

function DashboardContent() {
  const { profile, refreshProfile } = useAuth();
  const [ads, setAds] = useState([]);
  const [activeAd, setActiveAd] = useState(null);

  const loadAds = useCallback(async () => {
    const list = await dbService.getAds();
    setAds(list);
  }, []);

  useEffect(() => {
    loadAds();
  }, [loadAds]);

  if (!profile) {
    return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Earning Station...</div>;
  }

  const balance = Number(profile.balance || 0);
  const coins = Number(profile.coins || 0);
  const adsWatched = Number(profile.adsWatched || 0);

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '100px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div className="badge badge-green" style={{ marginBottom: '8px' }}>
          <Zap size={14} /> VictorADS Real Earning Console
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>User Earning Station</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          New accounts start at ₹0.00. Watch live Google AdMob &amp; sponsor ads or share bandwidth to earn rewards directly to your wallet.
        </p>
      </div>

      {/* Wallet Balance Summary Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>Wallet Cash Balance</span>
            <Wallet size={16} color="var(--emerald-primary)" />
          </div>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            ₹{balance.toFixed(2)}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
            Available for 24/7 Cashier Payout (Min ₹250)
          </div>
        </div>

        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--gold-accent)' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>VictorCoins Inventory</span>
            <Coins size={16} color="var(--gold-accent)" />
          </div>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--gold-accent)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            {coins} <span style={{ fontSize: '1rem', fontWeight: 400 }}>Coins</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
            Value: ₹{(coins / 10).toFixed(2)} (Redeem Vouchers)
          </div>
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>Verified Ads Watched</span>
            <Tv size={16} color="var(--cyan-accent)" />
          </div>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#ffffff', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            {adsWatched} <span style={{ fontSize: '1rem', fontWeight: 400 }}>Ads</span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
            Tier: {profile.subscriptionTier || 'Free Tier'}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '40px' }}>
        <BandwidthSimulator onBalanceUpdated={refreshProfile} />
      </div>

      <div style={{ marginBottom: '40px' }}>
        <AdMobIntegrationHub onBalanceUpdated={refreshProfile} />
      </div>

      <div className="glass-card" style={{ padding: '32px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '24px' }}>
          <div>
            <div className="badge badge-gold" style={{ marginBottom: '6px' }}>Sponsor Video Stream</div>
            <h2 style={{ fontSize: '1.5rem', color: '#ffffff' }}>Watch Rewarded Sponsor Ads</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Earn verified cash &amp; VictorCoins per completed ad view.
            </p>
          </div>
          <Link href="/vouchers" className="btn-green" style={{ fontSize: '0.88rem' }}>
            <Gift size={16} /> Redeem Vouchers
          </Link>
        </div>

        <div className="grid-2">
          {ads.filter((a) => a.active !== false).map((ad) => {
            const reward = Number(ad.reward || 5);
            const userShare = Math.round(reward * 0.7 * 100) / 100;
            const coinsEarned = Math.round(userShare * 10);
            return (
              <div key={ad.id} className="glass-card glass-card-interactive" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>₹{reward.toFixed(2)} Gross</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{ad.duration || 15}s</span>
                  </div>
                  <h3 style={{ fontSize: '1.1rem', color: '#ffffff', marginBottom: '6px' }}>{ad.title}</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                    Sponsor: {ad.sponsor} | Format: {ad.format || 'Rewarded'} | Unit: <code>{ad.unitId}</code>
                  </p>
                </div>

                <button onClick={() => setActiveAd(ad)} className="btn-primary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.86rem' }}>
                  <Play size={16} /> Watch &amp; Earn ₹{userShare.toFixed(2)} + {coinsEarned} Coins
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ marginTop: '40px' }}>
        <UserProfileSection onProfileUpdated={refreshProfile} />
      </div>

      {profile.subscriptionTier !== 'VIP Ad-Free Member' && (
        <AdMobBanner type="ANCHORED_ADAPTIVE_BANNER" onReward={refreshProfile} />
      )}

      {activeAd && (
        <AdWatchModal
          ad={activeAd}
          onClose={() => setActiveAd(null)}
          onRewardClaimed={refreshProfile}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGate>
      <DashboardContent />
    </AuthGate>
  );
}
