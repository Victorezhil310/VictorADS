'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import { WITHDRAWAL_METHODS } from '@/lib/paymentGateways';
import { triggerSystemNotification } from '@/lib/notificationService';
import jsPDF from 'jspdf';
import {
  ShieldCheck,
  CheckCircle2,
  Download,
  AlertCircle,
  ArrowRight,
  Clock
} from 'lucide-react';

function WithdrawContent() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [withdrawals, setWithdrawals] = useState([]);
  const [payoutMethod, setPayoutMethod] = useState('GOOGLE_PAY');
  const [amount, setAmount] = useState('');
  const [destination, setDestination] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [holderName, setHolderName] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [latestTx, setLatestTx] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadWithdrawals = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    try {
      const list = await dbService.getUserWithdrawals(firebaseUser.uid);
      setWithdrawals(list);
    } catch (_) {}
  }, [firebaseUser?.uid]);

  useEffect(() => {
    loadWithdrawals();
  }, [loadWithdrawals]);

  useEffect(() => {
    if (!profile) return;
    if (payoutMethod === 'PAYPAL') {
      setDestination(profile.paypalEmail || profile.email || '');
    } else if (payoutMethod === 'AMAZON_PAY') {
      setDestination(profile.email || profile.phone || '');
    } else if (payoutMethod === 'BANK_NEFT') {
      setAccountNo(profile.bankDetails?.accountNo || '');
      setIfsc(profile.bankDetails?.ifsc || '');
      setHolderName(profile.bankDetails?.holderName || profile.name || '');
    } else {
      setDestination(profile.upiId || '');
    }
  }, [payoutMethod, profile]);

  if (!profile) {
    return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Cashier...</div>;
  }

  const activeMethodMeta = WITHDRAWAL_METHODS.find((m) => m.id === payoutMethod) || WITHDRAWAL_METHODS[0];
  const balance = Number(profile.balance || 0);

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLatestTx(null);

    const destValue = payoutMethod === 'BANK_NEFT'
      ? `A/C: ${accountNo.trim()} (${ifsc.trim().toUpperCase()})`
      : destination.trim();

    if (payoutMethod !== 'BANK_NEFT' && payoutMethod !== 'PAYPAL' && payoutMethod !== 'AMAZON_PAY' && !destValue.includes('@')) {
      setErrorMsg('Please enter a valid UPI ID (e.g. yourname@okhdfcbank or mobile@ybl).');
      return;
    }

    setBusy(true);
    try {
      const tx = await dbService.requestWithdrawal({
        amount: Number(amount),
        method: payoutMethod,
        destination: destValue,
        holderName: holderName || profile.name
      });
      setLatestTx(tx);
      setSuccessMsg(`Withdrawal request of ₹${Number(amount).toFixed(2)} via ${activeMethodMeta.label} submitted for verification!`);
      setAmount('');
      await triggerSystemNotification(
        'Withdrawal Submitted',
        `₹${Number(tx.amount).toFixed(2)} via ${activeMethodMeta.label} is queued for payout.`
      );
      await refreshProfile();
      await loadWithdrawals();
    } catch (err) {
      setErrorMsg(err.message || 'Payout request failed.');
    } finally {
      setBusy(false);
    }
  };

  const generatePDFReceipt = (tx) => {
    const doc = new jsPDF();
    doc.setFillColor(3, 7, 18);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(16, 185, 129);
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('VictorADS Cashier Payout Receipt', 14, 25);

    doc.setTextColor(156, 163, 175);
    doc.setFontSize(10);
    doc.text('Official Firestore Verified Payout Ledger', 14, 34);

    doc.setTextColor(31, 41, 55);
    doc.setFontSize(12);
    doc.text(`Transaction Reference: ${tx.reference || tx.id}`, 14, 55);
    doc.text(`Payout ID: ${tx.id}`, 14, 65);
    doc.text(`Date: ${tx.date || 'Today'}`, 14, 75);
    doc.text(`Payout Method: ${tx.method}`, 14, 85);
    doc.text(`Recipient: ${tx.address}`, 14, 95);

    doc.setFontSize(16);
    doc.setTextColor(16, 185, 129);
    doc.text(`Amount Requested: Rs. ${Number(tx.amount).toFixed(2)}`, 14, 115);

    doc.setFontSize(11);
    doc.setTextColor(107, 114, 128);
    doc.text(`Status: ${tx.status}`, 14, 130);
    doc.text('App Package: com.victorezhil.victorads (v1.2.0)', 14, 140);

    doc.save(`VictorADS_Payout_${tx.id}.pdf`);
  };

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div className="badge badge-green" style={{ marginBottom: '8px' }}>
          <Clock size={14} /> 24/7 Multi-Gateway Payout Cashier
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Cashier &amp; Withdrawal Ledger</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          Withdraw earnings to Google Pay, PhonePe, PayPal, Paytm/BHIM UPI, Bank IMPS/NEFT, or Amazon Pay.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Available Cash Balance</div>
          <div style={{ fontSize: '2.2rem', fontWeight: 900, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            ₹{balance.toFixed(2)}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
            Minimum payout threshold: ₹250.00
          </div>
        </div>

        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Security &amp; Audit Status</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--emerald-primary)', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldCheck size={22} /> Server-Atomic Ledger
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '4px' }}>
            Protected by Cloud Firestore Rules &amp; Admin Payout Review
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: '40px' }}>
        <div className="glass-card" style={{ padding: '28px' }}>
          <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px' }}>Select Withdrawal Method</h3>

          {errorMsg && (
            <div style={{ background: 'rgba(255, 77, 77, 0.12)', border: '1px solid #ff4d4d', color: '#ff4d4d', padding: '12px', borderRadius: '10px', fontSize: '0.84rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={16} /> {errorMsg}
            </div>
          )}

          {successMsg && (
            <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--emerald-primary)', color: 'var(--emerald-primary)', padding: '12px', borderRadius: '10px', fontSize: '0.84rem', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} /> {successMsg}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', marginBottom: '20px' }}>
            {WITHDRAWAL_METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPayoutMethod(m.id)}
                className={payoutMethod === m.id ? 'btn-green' : 'btn-secondary'}
                style={{ justifyContent: 'center', fontSize: '0.76rem', padding: '10px 8px' }}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleWithdraw} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                Payout Amount (₹)
              </label>
              <input
                type="number"
                min="250"
                step="1"
                placeholder="Enter amount (min ₹250)..."
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="form-input"
                required
              />
            </div>

            {payoutMethod === 'BANK_NEFT' ? (
              <>
                <div>
                  <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Account Holder Name</label>
                  <input type="text" value={holderName} onChange={(e) => setHolderName(e.target.value)} className="form-input" required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Bank Account Number</label>
                  <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="form-input" required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>IFSC Code</label>
                  <input type="text" value={ifsc} onChange={(e) => setIfsc(e.target.value)} className="form-input" required />
                </div>
              </>
            ) : (
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>
                  {activeMethodMeta.label} Destination
                </label>
                <input
                  type="text"
                  placeholder={activeMethodMeta.placeholder}
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="form-input"
                  required
                />
                <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginTop: '4px' }}>{activeMethodMeta.hint}</div>
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary" style={{ justifyContent: 'center', marginTop: '6px', padding: '14px' }}>
              {busy ? 'Submitting...' : 'Submit Payout Request'} <ArrowRight size={18} />
            </button>
          </form>
        </div>

        {latestTx && (
          <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--emerald-primary)' }}>
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <CheckCircle2 size={44} color="var(--emerald-primary)" style={{ margin: '0 auto 10px auto' }} />
              <h3 style={{ fontSize: '1.35rem', color: '#ffffff' }}>Payout Request Queued</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Ref: {latestTx.reference}</p>
            </div>
            <div style={{ background: 'rgba(16, 185, 129, 0.08)', padding: '16px', borderRadius: '12px', marginBottom: '20px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Amount:</span>
                <strong style={{ color: 'var(--emerald-primary)' }}>₹{Number(latestTx.amount).toFixed(2)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Method:</span>
                <span style={{ color: '#fff' }}>{latestTx.method}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Status:</span>
                <span style={{ color: 'var(--gold-accent)' }}>{latestTx.status}</span>
              </div>
            </div>
            <button onClick={() => generatePDFReceipt(latestTx)} className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
              <Download size={16} /> Download PDF Receipt
            </button>
          </div>
        )}
      </div>

      {withdrawals.length > 0 && (
        <div className="glass-card" style={{ padding: '28px' }}>
          <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px' }}>Payout History Ledger</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {withdrawals.map((w) => (
              <div key={w.id} style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--glass-border)',
                padding: '16px',
                borderRadius: '12px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px'
              }}>
                <div>
                  <span style={{ fontWeight: 800, color: 'var(--emerald-primary)', fontSize: '1.05rem' }}>₹{Number(w.amount).toFixed(2)}</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '10px' }}>({w.method} - {w.address})</span>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                    {w.date} | Ref: {w.reference} | Status: <strong style={{ color: '#fff' }}>{w.status}</strong>
                  </div>
                </div>
                <button onClick={() => generatePDFReceipt(w)} className="btn-secondary" style={{ fontSize: '0.78rem' }}>
                  <Download size={14} /> PDF Receipt
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WithdrawPage() {
  return (
    <AuthGate>
      <WithdrawContent />
    </AuthGate>
  );
}
