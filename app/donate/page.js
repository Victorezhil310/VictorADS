'use client';
import UpiQrCode from '@/components/UpiQrCode';
import { OFFICIAL_RAZORPAY_ME } from '@/lib/paymentGateways';
import { Heart, ExternalLink, CreditCard } from 'lucide-react';

export default function DonatePage() {
  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 36px auto' }}>
        <div className="badge badge-pink" style={{ marginBottom: '8px' }}>
          <Heart size={14} /> Community Patron Program
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Support VictorADS Development</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          VictorADS keeps digital tools, bandwidth sharing, and instant rewards open to everyone. Contributions directly maintain server uptime and security infrastructure.
        </p>

        <div style={{ marginTop: '20px' }}>
          <a
            href={OFFICIAL_RAZORPAY_ME}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
            style={{ display: 'inline-flex', padding: '12px 24px', fontSize: '0.95rem' }}
          >
            <CreditCard size={18} /> Donate via Razorpay (razorpay.me/@victorezhil) <ExternalLink size={15} />
          </a>
        </div>
      </div>

      <UpiQrCode />
    </div>
  );
}
