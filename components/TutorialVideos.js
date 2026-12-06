'use client';
import Link from 'next/link';
import { ArrowRight, Coins, Wifi, Zap, Gift, ShieldCheck } from 'lucide-react';

export default function TutorialVideos() {
  const walkthroughs = [
    {
      id: 'walk_1',
      title: 'Monetize Bandwidth',
      category: 'Network Node',
      href: '/dashboard',
      cta: 'Open Earning Station',
      icon: Wifi,
      color: 'var(--cyan-accent)',
      desc: 'Turn on your bandwidth node in the Earning Station to earn INR and VictorCoins up to 10 GB per day.'
    },
    {
      id: 'walk_2',
      title: 'Watch Rewarded Sponsor Ads',
      category: 'Rewarded Ads',
      href: '/dashboard',
      cta: 'Watch Ads',
      icon: Zap,
      color: 'var(--emerald-primary)',
      desc: 'Watch video, native, and banner sponsor campaigns to earn up to ₹3.50 + 35 VictorCoins per completed view.'
    },
    {
      id: 'walk_3',
      title: 'Instant Cashier & Gift Cards',
      category: 'Cashier & Vouchers',
      href: '/withdraw',
      cta: 'Open 24/7 Cashier',
      icon: Gift,
      color: 'var(--pink-accent)',
      desc: 'Convert VictorCoins to cash or Amazon Pay, Flipkart, and Google Play vouchers, or withdraw ₹250+ via GPay, PhonePe, PayPal, UPI, or Bank NEFT.'
    },
    {
      id: 'walk_4',
      title: 'Certified Data Marketplace',
      category: 'Marketplace',
      href: '/marketplace',
      cta: 'Explore Marketplace',
      icon: Coins,
      color: '#fbbf24',
      desc: 'Mine telemetry dividends (70% earner split), trade bandwidth packages, and unlock certified datasets.'
    }
  ];

  return (
    <div className="glass-card" style={{ padding: '32px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <div style={{
          width: '44px',
          height: '44px',
          borderRadius: '12px',
          background: 'rgba(16, 185, 129, 0.12)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--emerald-primary)'
        }}>
          <ShieldCheck size={24} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.4rem', color: '#ffffff' }}>How VictorADS Works</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Earn cash, convert coins, trade certified datasets, and withdraw anytime.
          </p>
        </div>
      </div>

      <div className="grid-2">
        {walkthroughs.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id} className="glass-card glass-card-interactive" style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>{item.category}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--emerald-primary)', fontWeight: 700 }}>Active</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                  <Icon size={20} color={item.color} />
                  <h4 style={{ fontSize: '1.05rem', color: '#ffffff' }}>{item.title}</h4>
                </div>

                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '16px' }}>
                  {item.desc}
                </p>
              </div>

              <Link href={item.href} className="btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.85rem' }}>
                {item.cta} <ArrowRight size={15} />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
