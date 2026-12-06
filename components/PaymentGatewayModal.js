'use client';

import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  PAYMENT_GATEWAYS,
  OFFICIAL_MERCHANT_VPA,
  OFFICIAL_RAZORPAY_ME,
  OFFICIAL_PAYPAL_ME,
  executePaymentCheckout
} from '@/lib/paymentGateways';
import { nativePayments, isNativeAndroid } from '@/lib/nativeBridge';
import { triggerSystemNotification } from '@/lib/notificationService';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Smartphone,
  Globe,
  QrCode,
  CreditCard
} from 'lucide-react';

export default function PaymentGatewayModal({
  open,
  onClose,
  user,
  amountInr,
  title,
  purpose = 'subscription',
  planId = '',
  billingCycle = 'monthly',
  playProductId = '',
  onOrderCreated
}) {
  const [selectedGateway, setSelectedGateway] = useState(isNativeAndroid() ? 'google_play_billing' : 'google_pay');
  const [utrNumber, setUtrNumber] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [installedApps, setInstalledApps] = useState({});
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultInfo, setResultInfo] = useState(null);

  useEffect(() => {
    if (!open) return;
    nativePayments.getAvailablePaymentApps().then(setInstalledApps).catch(() => {});
    const upiUri = `upi://pay?pa=${OFFICIAL_MERCHANT_VPA}&pn=VictorADS%20Official&am=${amountInr}&cu=INR`;
    QRCode.toDataURL(upiUri, { width: 200, margin: 2 }).then(setQrUrl).catch(() => {});
  }, [open, amountInr]);

  if (!open) return null;

  const usdEstimate = Math.max(1.0, Math.round((amountInr / 84) * 100) / 100).toFixed(2);
  const visibleGateways = PAYMENT_GATEWAYS.filter((g) => !g.androidOnly || isNativeAndroid());

  const handleCheckout = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setResultInfo(null);
    setBusy(true);

    try {
      const res = await executePaymentCheckout({
        gateway: selectedGateway,
        user,
        amountInr,
        purpose,
        planId,
        billingCycle,
        playProductId,
        utrNumber
      });
      setResultInfo(res);
      await triggerSystemNotification('Payment Submitted', res.message);
      if (onOrderCreated) onOrderCreated(res);
    } catch (err) {
      setErrorMsg(err.message || 'Payment checkout failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content" style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <span className="badge badge-green" style={{ marginBottom: '6px' }}>
              <ShieldCheck size={12} /> Encrypted Payment Gateway
            </span>
            <h2 style={{ fontSize: '1.35rem', color: '#fff' }}>{title || 'Complete Checkout'}</h2>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total Payable</span>
          <strong style={{ color: 'var(--emerald-primary)', fontSize: '1.3rem' }}>
            ₹{Number(amountInr).toFixed(2)} <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>(~${usdEstimate} USD)</span>
          </strong>
        </div>

        {errorMsg && (
          <div style={{ background: 'rgba(255,77,77,0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '10px 12px', borderRadius: '8px', fontSize: '0.82rem', marginBottom: '14px', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} /> {errorMsg}
          </div>
        )}

        {resultInfo ? (
          <div style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid var(--emerald-primary)', borderRadius: '12px', padding: '20px', textAlign: 'center' }}>
            <CheckCircle2 size={42} color="var(--emerald-primary)" style={{ margin: '0 auto 10px auto' }} />
            <h3 style={{ color: '#fff', fontSize: '1.2rem' }}>Order Recorded ({resultInfo.orderId})</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '6px' }}>{resultInfo.message}</p>
            <button type="button" onClick={onClose} className="btn-primary" style={{ marginTop: '16px', width: '100%', justifyContent: 'center' }}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckout} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {visibleGateways.map((g) => (
                <label
                  key={g.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    background: selectedGateway === g.id ? 'rgba(16,185,129,0.12)' : 'rgba(255,255,255,0.03)',
                    border: selectedGateway === g.id ? '1px solid var(--emerald-primary)' : '1px solid var(--glass-border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="radio"
                      name="gateway"
                      value={g.id}
                      checked={selectedGateway === g.id}
                      onChange={() => setSelectedGateway(g.id)}
                    />
                    <div>
                      <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem' }}>{g.name}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{g.subtitle}</div>
                    </div>
                  </div>
                  <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>{g.badge}</span>
                </label>
              ))}
            </div>

            {selectedGateway === 'razorpay' && (
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Pay <strong>₹{Number(amountInr).toFixed(2)}</strong> securely via official Razorpay link (UPI, Cards, Netbanking) and enter your Razorpay Payment ID or UTR below:
                </div>
                <a href={OFFICIAL_RAZORPAY_ME} target="_blank" rel="noopener noreferrer" className="btn-green" style={{ fontSize: '0.8rem', padding: '8px 14px', marginBottom: '10px', display: 'inline-flex' }}>
                  <CreditCard size={14} /> Open razorpay.me/@victorezhil <ExternalLink size={12} />
                </a>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Enter Razorpay Payment ID (e.g. pay_...) or UTR"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                />
              </div>
            )}

            {selectedGateway === 'paypal' && (
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                  If PayPal Orders v2 backend secret is not set yet, you can pay <strong>${usdEstimate} USD</strong> via PayPal.me and paste your PayPal Transaction ID below:
                </div>
                <a href={`${OFFICIAL_PAYPAL_ME}/${usdEstimate}USD`} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px', marginBottom: '10px', display: 'inline-flex' }}>
                  <Globe size={14} /> Open PayPal Checkout (${usdEstimate} USD) <ExternalLink size={12} />
                </a>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Optional PayPal Transaction / Order ID (if manual)"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                />
              </div>
            )}

            {(selectedGateway === 'google_pay' || selectedGateway === 'phonepe' || selectedGateway === 'upi_qr') && (
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '14px', borderRadius: '10px', border: '1px solid var(--glass-border)' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {qrUrl && (
                    <div style={{ background: '#fff', padding: '8px', borderRadius: '8px' }}>
                      <img src={qrUrl} alt="UPI QR" style={{ width: '110px', height: '110px', display: 'block' }} />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <div style={{ fontSize: '0.8rem', color: '#fff', fontWeight: 600, marginBottom: '4px' }}>
                      <QrCode size={14} style={{ display: 'inline', marginRight: '4px' }} />
                      Official VPA: <code>{OFFICIAL_MERCHANT_VPA}</code>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                      {isNativeAndroid()
                        ? `Device apps detected — GPay: ${installedApps.googlePay ? 'Yes' : 'No'}, PhonePe: ${installedApps.phonePe ? 'Yes' : 'No'}`
                        : 'Scan with Google Pay, PhonePe, Paytm, or BHIM and enter your 12-digit UTR below.'}
                    </div>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="12-Digit UPI UTR Reference (required for manual QR)"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      maxLength={24}
                    />
                  </div>
                </div>
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '6px' }}>
              <CreditCard size={16} />
              {busy ? 'Processing Gateway...' : `Proceed with ${visibleGateways.find((g) => g.id === selectedGateway)?.name}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
