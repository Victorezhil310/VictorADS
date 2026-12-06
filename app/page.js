'use client';
import Link from 'next/link';
import EarningsCalculator from '@/components/EarningsCalculator';
import TutorialVideos from '@/components/TutorialVideos';
import { AdSenseLiveSlot } from '@/components/AdMobComponents';
import {
  Zap,
  ArrowRight,
  ShieldCheck,
  Gift,
  CheckCircle2,
  Tv,
  Coins,
  Sparkles
} from 'lucide-react';

export default function HomePage() {
  return (
    <div>
      {/* Hero Banner Section */}
      <section style={{
        position: 'relative',
        paddingTop: '65px',
        paddingBottom: '85px',
        overflow: 'hidden',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
      }}>
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '40px', alignItems: 'center' }}>
            <div>
              <div className="badge badge-green" style={{ marginBottom: '18px' }}>
                <Zap size={14} /> VictorADS Live Earning &amp; Utility Platform
              </div>

              <h1 style={{
                fontSize: 'clamp(2.4rem, 5vw, 3.8rem)',
                fontWeight: 900,
                lineHeight: '1.1',
                marginBottom: '20px',
                color: '#ffffff'
              }}>
                Watch Verified Ads &amp; Monetize Bandwidth on <span className="gradient-text-emerald">VictorADS</span>
              </h1>

              <p style={{
                fontSize: '1.05rem',
                color: 'var(--text-muted)',
                lineHeight: '1.6',
                marginBottom: '32px'
              }}>
                New accounts start at ₹0.00. Sign in with Google or Email, watch Google AdMob &amp; sponsor video ads, share bandwidth safely, and withdraw to Google Pay, PhonePe, PayPal, UPI, or Bank NEFT!
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                <Link href="/dashboard" className="btn-primary" style={{ padding: '14px 28px', fontSize: '1rem' }}>
                  <Tv size={18} /> Start Watching Ads &amp; Earning <ArrowRight size={18} />
                </Link>
                <Link href="/vouchers" className="btn-green" style={{ padding: '14px 28px', fontSize: '1rem' }}>
                  <Gift size={18} /> Redeem Gift Cards
                </Link>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', marginTop: '36px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={16} color="var(--emerald-primary)" /> Firebase Auth &amp; Atomic Ledger
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Coins size={16} color="var(--gold-accent)" /> Google AdMob &amp; AdSense Live
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <CheckCircle2 size={16} color="var(--cyan-accent)" /> GPay, PhonePe, PayPal &amp; UPI
                </span>
              </div>
            </div>

            <div className="glass-card" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="badge badge-gold"><Sparkles size={14} /> Daily Earning Hub</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--emerald-primary)', fontWeight: 700 }}>v1.2.0 Live</span>
              </div>

              <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', padding: '20px', borderRadius: '14px' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Rewarded Ad Earnings</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
                  ₹3.50 <span style={{ fontSize: '0.9rem', color: '#ffffff', fontWeight: 400 }}>+ 35 Coins / View</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Credited directly to your verified wallet after ad completion.
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Minimum Payout</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ffffff', marginTop: '2px' }}>₹250.00</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Payout Channels</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--emerald-primary)', marginTop: '2px' }}>6 Gateways</div>
                </div>
              </div>

              <Link href="/dashboard" className="btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.9rem' }}>
                Open Watch &amp; Earn Console
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Google AdSense / AdMob Slot */}
      <section style={{ padding: '28px 0 0 0' }}>
        <div className="container">
          <AdSenseLiveSlot slot="9375082005" label="Sponsored AdSense Display" />
        </div>
      </section>

      {/* Real Feature Walkthrough Hub */}
      <section style={{ padding: '50px 0', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <div className="container">
          <TutorialVideos />
        </div>
      </section>

      {/* Earnings Calculator Section */}
      <section style={{ padding: '80px 0' }}>
        <div className="container">
          <EarningsCalculator />
        </div>
      </section>
    </div>
  );
}
