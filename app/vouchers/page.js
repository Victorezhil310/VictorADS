'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import { Gift, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';

function VouchersContent() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [vouchers, setVouchers] = useState([]);
  const [redeemedCode, setRedeemedCode] = useState(null);
  const [coinsSwapInput, setCoinsSwapInput] = useState('100');
  const [swapMsg, setSwapMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshData = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    try {
      const list = await dbService.getUserVouchers(firebaseUser.uid);
      setVouchers(list);
    } catch (_) {}
  }, [firebaseUser?.uid]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleRedeem = async (brand, amt) => {
    setErrorMsg('');
    setSwapMsg('');
    setRedeemedCode(null);
    setBusy(true);
    try {
      const vouch = await dbService.redeemVoucher(brand, amt);
      setRedeemedCode(vouch);
      await refreshProfile();
      await refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Redemption failed');
    } finally {
      setBusy(false);
    }
  };

  const handleConvertCoins = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSwapMsg('');
    setBusy(true);
    try {
      const res = await dbService.convertCoinsToCash(Number(coinsSwapInput));
      setSwapMsg(`Converted ${res.coinsConverted} VictorCoins into +₹${Number(res.inrAdded).toFixed(2)} withdrawable balance!`);
      await refreshProfile();
    } catch (err) {
      setErrorMsg(err.message || 'Coin conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!profile) return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Voucher Hub...</div>;

  const balance = Number(profile.balance || 0);
  const coins = Number(profile.coins || 0);

  const catalog = [
    { brand: 'Amazon', name: 'Amazon Pay Gift Card', amounts: [250, 500, 1000], color: '#ff9900', desc: 'Use on Amazon.in for shopping, bill payments, and recharge.' },
    { brand: 'Flipkart', name: 'Flipkart Digital Gift Voucher', amounts: [250, 500, 1000], color: '#2874f0', desc: 'Redeem on Flipkart app for electronics and essentials.' },
    { brand: 'GooglePlay', name: 'Google Play Recharge Code', amounts: [100, 250, 500], color: 'var(--cyan-accent)', desc: 'Redeem on Google Play Store for apps and subscriptions.' },
    { brand: 'UPI', name: 'Direct UPI Cash Payout', amounts: [250, 500, 1000], color: 'var(--emerald-primary)', desc: 'Instant direct transfer request to your UPI ID.' }
  ];

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div className="badge badge-gold" style={{ marginBottom: '8px' }}>
          <Gift size={14} /> Instant Rewards Redemption Hub
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Redeem Gift Cards &amp; Vouchers</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          Convert your VictorCoins (10 Coins = ₹1.00) or cash balance into verified gift card requests.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Wallet Cash Balance</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            ₹{balance.toFixed(2)}
          </div>
        </div>
        <div className="glass-card" style={{ padding: '20px' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>VictorCoins Inventory</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--cyan-accent)', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>
            {coins} <span style={{ fontSize: '0.9rem', fontWeight: 400 }}>Coins</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: '2px' }}>
            Value: ₹{(coins / 10).toFixed(2)}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div style={{ background: 'rgba(255, 77, 77, 0.12)', border: '1px solid #ff4d4d', padding: '14px', borderRadius: '10px', color: '#ff4d4d', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {swapMsg && (
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--emerald-primary)', padding: '14px', borderRadius: '10px', color: 'var(--emerald-primary)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={18} /> {swapMsg}
        </div>
      )}

      {/* Convert Coins to Real Cash */}
      <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--cyan-accent)', marginBottom: '28px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', color: '#ffffff' }}>Convert VictorCoins to Real Cash (₹)</h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Instant atomic conversion at 10 VictorCoins = ₹1.00 (minimum 100 Coins = ₹10.00).
            </p>
          </div>
          <form onSubmit={handleConvertCoins} style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="number"
              min="100"
              step="10"
              value={coinsSwapInput}
              onChange={(e) => setCoinsSwapInput(e.target.value)}
              className="form-input"
              style={{ width: '150px' }}
              required
            />
            <button type="submit" disabled={busy} className="btn-primary">
              <RefreshCw size={15} /> Convert to ₹{(Math.floor(Number(coinsSwapInput || 0) / 10)).toFixed(2)}
            </button>
          </form>
        </div>
      </div>

      {redeemedCode && (
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)', marginBottom: '28px', textAlign: 'center' }}>
          <CheckCircle2 size={40} color="var(--emerald-primary)" style={{ margin: '0 auto 10px auto' }} />
          <h3 style={{ fontSize: '1.3rem', color: '#ffffff' }}>{redeemedCode.brand} ₹{redeemedCode.amount} Request Submitted!</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
            Voucher ID: <code>{redeemedCode.id}</code> | Status: <strong>{redeemedCode.status}</strong>
          </p>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: '40px' }}>
        {catalog.map((cat) => (
          <div key={cat.brand} className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                <Gift size={22} color={cat.color} />
                <h3 style={{ fontSize: '1.2rem', color: '#ffffff' }}>{cat.name}</h3>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '16px' }}>{cat.desc}</p>
              <div style={{ display: 'flex', gap: '10px' }}>
                {cat.amounts.map((amt) => (
                  <button
                    key={amt}
                    disabled={busy}
                    onClick={() => handleRedeem(cat.brand, amt)}
                    className="btn-secondary"
                    style={{ flex: 1, justifyContent: 'center', fontSize: '0.84rem' }}
                  >
                    Redeem ₹{amt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {vouchers.length > 0 && (
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px' }}>Your Voucher Requests</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {vouchers.map((v) => (
              <div key={v.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontWeight: 700, color: 'var(--cyan-accent)' }}>{v.brand} - ₹{v.amount}</span>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>ID: {v.id} | {v.date}</div>
                </div>
                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>{v.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function VouchersPage() {
  return (
    <AuthGate>
      <VouchersContent />
    </AuthGate>
  );
}
