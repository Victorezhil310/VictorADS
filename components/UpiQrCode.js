'use client';
import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useAuth } from './AuthContext';
import { OFFICIAL_MERCHANT_VPA, OFFICIAL_RAZORPAY_ME } from '@/lib/paymentGateways';
import PaymentGatewayModal from './PaymentGatewayModal';
import { QrCode, Eye, EyeOff, CheckCircle2, Copy, Shield, CreditCard, ExternalLink } from 'lucide-react';

export default function UpiQrCode({ title = 'Support VictorADS via Official Payment Gateways' }) {
  const { firebaseUser } = useAuth();
  const vpa = OFFICIAL_MERCHANT_VPA;
  const [qrUrl, setQrUrl] = useState('');
  const [showRawVpa, setShowRawVpa] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState(299);
  const [customAmount, setCustomAmount] = useState('');
  const [copied, setCopied] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  const activeAmount = customAmount ? parseFloat(customAmount) || 299 : selectedAmount;

  useEffect(() => {
    const upiUri = `upi://pay?pa=${vpa}&pn=VictorADS%20Official&am=${activeAmount}&cu=INR`;
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#070913', light: '#ffffff' }
    })
      .then((url) => setQrUrl(url))
      .catch(() => {});
  }, [activeAmount, vpa]);

  const handleCopyVpa = () => {
    navigator.clipboard.writeText(vpa);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-card" style={{ padding: '32px', maxWidth: '650px', margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div className="badge badge-cyan" style={{ marginBottom: '8px' }}>
          <Shield size={14} /> Google Pay, PhonePe, PayPal &amp; NPCI UPI
        </div>
        <h2 style={{ fontSize: '1.6rem', color: '#ffffff' }}>{title}</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
          Choose your contribution amount and pay via Google Pay, PhonePe, PayPal, or UPI QR.
        </p>
      </div>

      <div style={{ marginBottom: '24px' }}>
        <label style={{ display: 'block', color: '#ffffff', fontWeight: 600, fontSize: '0.88rem', marginBottom: '10px' }}>
          Select Contribution Amount
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '12px' }}>
          {[299, 499, 999, 2500].map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => { setSelectedAmount(amt); setCustomAmount(''); }}
              style={{
                padding: '10px',
                borderRadius: '8px',
                border: selectedAmount === amt && !customAmount ? '1px solid var(--cyan-accent)' : '1px solid var(--glass-border)',
                background: selectedAmount === amt && !customAmount ? 'rgba(6, 186, 212, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                color: selectedAmount === amt && !customAmount ? 'var(--cyan-accent)' : 'var(--text-main)',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              ₹{amt}
            </button>
          ))}
        </div>
        <input
          type="number"
          placeholder="Or enter custom amount (e.g. ₹5000)"
          value={customAmount}
          onChange={(e) => setCustomAmount(e.target.value)}
          className="form-input"
        />
      </div>

      <div style={{
        background: '#ffffff',
        padding: '18px',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        margin: '0 auto 20px auto',
        width: 'fit-content'
      }}>
        {qrUrl ? (
          <img src={qrUrl} alt="Official UPI QR Code" style={{ width: '200px', height: '200px' }} />
        ) : (
          <div style={{ width: '200px', height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000' }}>
            Generating QR...
          </div>
        )}
        <div style={{ color: '#070913', fontWeight: 700, fontSize: '0.85rem', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <QrCode size={15} /> Scan with GPay, PhonePe, Paytm, or BHIM
        </div>
        <div style={{ color: '#4b5563', fontSize: '0.78rem', fontWeight: 600 }}>Amount: ₹{activeAmount}</div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <button type="button" onClick={() => setShowRawVpa(!showRawVpa)} className="btn-secondary" style={{ fontSize: '0.8rem', padding: '8px 14px' }}>
          {showRawVpa ? <EyeOff size={14} /> : <Eye size={14} />}
          {showRawVpa ? 'Hide Raw UPI Address' : 'Show Raw UPI Address'}
        </button>

        {showRawVpa && (
          <div style={{ marginTop: '10px', background: 'rgba(6, 186, 212, 0.08)', border: '1px solid rgba(6, 186, 212, 0.3)', borderRadius: '8px', padding: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            <code style={{ color: '#ffffff', fontSize: '0.9rem', fontWeight: 600 }}>{vpa}</code>
            <button type="button" onClick={handleCopyVpa} style={{ background: 'none', border: 'none', color: 'var(--cyan-accent)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem' }}>
              {copied ? <CheckCircle2 size={15} color="var(--emerald-primary)" /> : <Copy size={15} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        )}
      </div>

      {lastOrder && (
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--emerald-primary)', borderRadius: '10px', padding: '14px', marginBottom: '16px', textAlign: 'center', fontSize: '0.84rem', color: 'var(--emerald-primary)' }}>
          Payment order <code>{lastOrder.orderId}</code> recorded ({lastOrder.status}). Thank you!
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <a
          href={OFFICIAL_RAZORPAY_ME}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary"
          style={{ width: '100%', justifyContent: 'center' }}
        >
          <CreditCard size={18} /> Donate Directly via Razorpay (razorpay.me/@victorezhil) <ExternalLink size={14} />
        </a>

        <button type="button" onClick={() => setModalOpen(true)} className="btn-green" style={{ width: '100%', justifyContent: 'center' }}>
          <CreditCard size={18} /> Checkout ₹{activeAmount} (Razorpay / Google Pay / PhonePe / PayPal / UTR)
        </button>
      </div>

      <PaymentGatewayModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        user={firebaseUser}
        amountInr={activeAmount}
        title="Platform Donation Checkout"
        purpose="donation"
        onOrderCreated={(res) => setLastOrder(res)}
      />
    </div>
  );
}
