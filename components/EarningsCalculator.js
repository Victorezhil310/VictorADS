'use client';
import { useState } from 'react';
import { Calculator, TrendingUp, Zap, Wifi } from 'lucide-react';

export default function EarningsCalculator() {
  const [dailyAds, setDailyAds] = useState(15);
  const [dailyDataGB, setDailyDataGB] = useState(5);

  // User net credit rates
  const adRate = 3.50;
  const dataRatePerGB = 35.00; // ₹0.05/MB * 1024 * 70% ≈ ₹35.84/GB net user credit

  const dailyAdsIncome = dailyAds * adRate;
  const dailyDataIncome = dailyDataGB * dataRatePerGB;
  const totalDaily = dailyAdsIncome + dailyDataIncome;
  const totalMonthly = totalDaily * 30;

  return (
    <div className="glass-card" style={{ padding: '32px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{
          width: '44px',
          height: '44px',
          borderRadius: '12px',
          background: 'rgba(6, 182, 212, 0.12)',
          border: '1px solid rgba(6, 182, 212, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--cyan-accent)'
        }}>
          <Calculator size={24} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.4rem', color: '#ffffff' }}>Earner Yield Estimator</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Estimate your daily and monthly cash earnings (up to 10 GB daily bandwidth cap).
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '32px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ffffff', fontWeight: 600 }}>
                <Zap size={18} color="var(--cyan-accent)" /> Daily Rewarded Ads
              </label>
              <span style={{ color: 'var(--cyan-accent)', fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '1.05rem' }}>
                {dailyAds} Ads/day (₹{dailyAdsIncome.toFixed(2)})
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="40"
              value={dailyAds}
              onChange={(e) => setDailyAds(parseInt(e.target.value, 10))}
              style={{ width: '100%', accentColor: 'var(--cyan-accent)', cursor: 'pointer' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#ffffff', fontWeight: 600 }}>
                <Wifi size={18} color="var(--emerald-primary)" /> Daily Shared Bandwidth (Max 10 GB)
              </label>
              <span style={{ color: 'var(--emerald-primary)', fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '1.05rem' }}>
                {dailyDataGB} GB/day
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              value={dailyDataGB}
              onChange={(e) => setDailyDataGB(parseInt(e.target.value, 10))}
              style={{ width: '100%', accentColor: 'var(--emerald-primary)', cursor: 'pointer' }}
            />
          </div>
        </div>

        <div style={{
          background: 'rgba(10, 15, 30, 0.8)',
          border: '1px solid var(--glass-border-glow)',
          borderRadius: '16px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: '16px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--pink-accent)', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase' }}>
            <TrendingUp size={16} /> Estimated Earner Payout
          </div>
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>Daily Net Credit</div>
            <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)' }}>
              ₹{totalDaily.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>30-Day Estimate</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--cyan-accent)', fontFamily: 'var(--font-heading)' }}>
              ₹{totalMonthly.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
