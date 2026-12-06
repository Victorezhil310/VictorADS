'use client';
import { useState, useEffect, useCallback } from 'react';
import { dbService } from '@/lib/dbService';
import { ADMOB_UNITS } from '@/lib/admobConfig';
import { nativeAdMob } from '@/lib/nativeBridge';
import {
  Tv,
  CheckCircle2,
  PlusCircle,
  Trash2,
  Coins,
  Copy,
  Database,
  ShieldCheck,
  XCircle,
  Wallet
} from 'lucide-react';

export default function AdminDashboard() {
  const [vault, setVault] = useState({ adminCommissionPool: 0, totalAdImpressions: 0, totalBandwidthMB: 0 });
  const [ads, setAds] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [paymentOrders, setPaymentOrders] = useState([]);
  const [upcomingFeeds, setUpcomingFeeds] = useState([]);
  const [adMobDiag, setAdMobDiag] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  // New Ad Form
  const [adTitle, setAdTitle] = useState('');
  const [adSponsor, setAdSponsor] = useState('');
  const [adReward, setAdReward] = useState('5.00');
  const [adUnitId, setAdUnitId] = useState('ca-app-pub-3286584236618316/1855684636');

  // New Upcoming Data Feed Form
  const [feedTitle, setFeedTitle] = useState('');
  const [feedCategory, setFeedCategory] = useState('Network Telemetry');
  const [feedPrice, setFeedPrice] = useState('1999');
  const [feedLaunchDate, setFeedLaunchDate] = useState('2027-03-01');
  const [feedDesc, setFeedDesc] = useState('');

  const refreshAdminData = useCallback(async () => {
    try {
      const [v, a, w, p, f, d] = await Promise.all([
        dbService.getAdminVault(),
        dbService.getAds(),
        dbService.getAllWithdrawals(),
        dbService.getAllPaymentOrders(),
        dbService.getUpcomingDataFeeds(),
        nativeAdMob.getDiagnostics()
      ]);
      setVault(v);
      setAds(a);
      setWithdrawals(w);
      setPaymentOrders(p);
      setUpcomingFeeds(f);
      setAdMobDiag(d);
    } catch (_) {}
  }, []);

  useEffect(() => {
    refreshAdminData();
  }, [refreshAdminData]);

  const handleAddAd = async (e) => {
    e.preventDefault();
    if (!adTitle.trim()) return;
    await dbService.addAd({ title: adTitle, sponsor: adSponsor, reward: adReward, unitId: adUnitId });
    setAdTitle('');
    setAdSponsor('');
    setStatusMsg('New ad unit added to Firestore.');
    refreshAdminData();
  };

  const handleAddFeed = async (e) => {
    e.preventDefault();
    if (!feedTitle.trim()) return;
    await dbService.createUpcomingDataFeed({
      title: feedTitle,
      category: feedCategory,
      priceInr: feedPrice,
      launchDate: feedLaunchDate,
      description: feedDesc
    });
    setFeedTitle('');
    setFeedDesc('');
    setStatusMsg('Upcoming sellable data feed published.');
    refreshAdminData();
  };

  const handleReviewWithdrawal = async (txId, decision) => {
    setStatusMsg('');
    const payoutReference = decision === 'approved' ? `PAID-${Date.now().toString().slice(-8)}` : '';
    try {
      await dbService.adminReviewWithdrawal({ txId, decision, payoutReference });
      setStatusMsg(`Withdrawal ${txId} ${decision}.`);
      refreshAdminData();
    } catch (err) {
      setStatusMsg(err.message || 'Withdrawal review failed.');
    }
  };

  const handleVerifyOrder = async (orderId, verified) => {
    setStatusMsg('');
    try {
      await dbService.adminVerifyPaymentOrder({ orderId, verified });
      setStatusMsg(`Payment order ${orderId} marked ${verified ? 'verified' : 'rejected'}.`);
      refreshAdminData();
    } catch (err) {
      setStatusMsg(err.message || 'Order verification failed.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      {statusMsg && (
        <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid var(--emerald-primary)', color: 'var(--emerald-primary)', padding: '12px 16px', borderRadius: '10px', fontSize: '0.86rem' }}>
          {statusMsg}
        </div>
      )}

      {/* Admin Vault Summary */}
      <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--emerald-primary)' }}>
        <div className="badge badge-gold" style={{ marginBottom: '6px' }}>
          <Coins size={14} /> Server-Verified Admin Control Panel
        </div>
        <h2 style={{ fontSize: '1.8rem', color: '#ffffff' }}>30% Admin Commission &amp; Operations Vault</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '20px' }}>
          Accessible exclusively to Firebase Admin UIDs (`admins/{'{uid}'}` or `admin: true` claim).
        </p>

        <div className="grid-3">
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '16px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Admin Commission Pool</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)' }}>
              ₹{Number(vault.adminCommissionPool || 0).toFixed(2)}
            </div>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '16px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Ad Impressions</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--gold-accent)', fontFamily: 'var(--font-heading)' }}>
              {Number(vault.totalAdImpressions || 0)}
            </div>
          </div>
          <div style={{ background: 'rgba(6, 186, 212, 0.1)', padding: '16px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>AdMob SDK / Test Mode</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--cyan-accent)', marginTop: '6px' }}>
              {adMobDiag?.sdkVersion || 'Web'} ({adMobDiag?.isDebugBuild ? 'DEBUG' : 'RELEASE'})
            </div>
          </div>
        </div>
      </div>

      {/* Pending Payment Orders (Google Pay, PhonePe, PayPal, Play Billing, UPI) */}
      <div className="glass-card" style={{ padding: '28px' }}>
        <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={18} color="var(--cyan-accent)" /> Payment Gateway Orders Verification Queue
        </h3>
        {paymentOrders.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No payment gateway orders yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {paymentOrders.map((o) => (
              <div key={o.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <strong style={{ color: '#fff' }}>{o.gateway} — {o.currency} {o.amount}</strong>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    User: {o.userEmail || o.uid} | Purpose: {o.purpose} {o.planId ? `(${o.planId})` : ''} | UTR/Ref: <code>{o.utr || o.referenceId || o.id}</code>
                  </div>
                </div>
                {o.status === 'pending_verification' || o.status === 'created' ? (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => handleVerifyOrder(o.id, true)} className="btn-green" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>
                      <CheckCircle2 size={14} /> Verify &amp; Unlock
                    </button>
                    <button onClick={() => handleVerifyOrder(o.id, false)} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                ) : (
                  <span className="badge badge-cyan" style={{ fontSize: '0.7rem' }}>{o.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending Withdrawals Review */}
      <div className="glass-card" style={{ padding: '28px' }}>
        <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Wallet size={18} color="var(--emerald-primary)" /> User Withdrawals Review Queue
        </h3>
        {withdrawals.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No withdrawal requests yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {withdrawals.map((w) => (
              <div key={w.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '14px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <strong style={{ color: 'var(--emerald-primary)' }}>₹{Number(w.amount).toFixed(2)}</strong>
                  <span style={{ color: '#fff', marginLeft: '8px', fontSize: '0.86rem' }}>{w.method} &rarr; {w.address}</span>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>User: {w.userEmail || w.uid} | Date: {w.date}</div>
                </div>
                {w.status === 'pending_review' ? (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => handleReviewWithdrawal(w.id, 'approved')} className="btn-green" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>
                      Approve Payout
                    </button>
                    <button onClick={() => handleReviewWithdrawal(w.id, 'rejected')} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>
                      Reject &amp; Refund
                    </button>
                  </div>
                ) : (
                  <span className="badge badge-green" style={{ fontSize: '0.7rem' }}>{w.status}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Sellable Data Feeds Publisher */}
      <div className="glass-card" style={{ padding: '28px' }}>
        <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Database size={18} color="var(--gold-accent)" /> Publish Upcoming Sellable Data Feeds
        </h3>
        <form onSubmit={handleAddFeed} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <input type="text" placeholder="Dataset Title" value={feedTitle} onChange={(e) => setFeedTitle(e.target.value)} className="form-input" required />
          <input type="text" placeholder="Category" value={feedCategory} onChange={(e) => setFeedCategory(e.target.value)} className="form-input" />
          <input type="number" placeholder="Price INR" value={feedPrice} onChange={(e) => setFeedPrice(e.target.value)} className="form-input" required />
          <input type="date" value={feedLaunchDate} onChange={(e) => setFeedLaunchDate(e.target.value)} className="form-input" required />
          <input type="text" placeholder="Short description" value={feedDesc} onChange={(e) => setFeedDesc(e.target.value)} className="form-input" />
          <button type="submit" className="btn-primary"><PlusCircle size={16} /> Publish Upcoming Feed</button>
        </form>
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
          Active/Upcoming Feeds in catalog: <strong>{upcomingFeeds.length}</strong>
        </div>
      </div>

      {/* Sponsor Ads Manager */}
      <div className="glass-card" style={{ padding: '28px' }}>
        <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px' }}>Manage Sponsor &amp; AdMob Units</h3>
        <form onSubmit={handleAddAd} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <input type="text" placeholder="Ad Title" value={adTitle} onChange={(e) => setAdTitle(e.target.value)} className="form-input" required />
          <input type="text" placeholder="Sponsor Name" value={adSponsor} onChange={(e) => setAdSponsor(e.target.value)} className="form-input" />
          <input type="number" step="0.5" placeholder="Reward (₹)" value={adReward} onChange={(e) => setAdReward(e.target.value)} className="form-input" required />
          <input type="text" placeholder="AdMob Unit ID" value={adUnitId} onChange={(e) => setAdUnitId(e.target.value)} className="form-input" />
          <button type="submit" className="btn-primary"><PlusCircle size={16} /> Add Ad Unit</button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {ads.map((ad) => (
            <div key={ad.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
              <div>
                <span style={{ fontWeight: 700, color: '#ffffff' }}>{ad.title}</span>
                <span className="badge badge-green" style={{ marginLeft: '8px', fontSize: '0.7rem' }}>₹{Number(ad.reward).toFixed(2)}</span>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Unit: <code>{ad.unitId}</code></div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={() => dbService.toggleAdStatus(ad.id, ad.active !== false).then(refreshAdminData)} className="btn-secondary" style={{ fontSize: '0.76rem' }}>
                  {ad.active !== false ? 'Disable' : 'Enable'}
                </button>
                <button onClick={() => dbService.removeAd(ad.id).then(refreshAdminData)} className="btn-danger" style={{ padding: '6px 10px' }}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AdMob Unit Reference Table */}
      <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--cyan-accent)' }}>
        <div className="badge badge-cyan" style={{ marginBottom: '6px' }}>
          <Tv size={14} /> Google AdMob Registry (10 Formats)
        </div>
        <div style={{ overflowX: 'auto', marginTop: '12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '10px' }}>Format</th>
                <th style={{ padding: '10px' }}>Unit ID</th>
                <th style={{ padding: '10px' }}>Est. Yield</th>
                <th style={{ padding: '10px' }}>Copy</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(ADMOB_UNITS).map((unit) => (
                <tr key={unit.key} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '10px', color: '#fff', fontWeight: 600 }}>{unit.format}</td>
                  <td style={{ padding: '10px', fontFamily: 'monospace', color: 'var(--cyan-accent)' }}>{unit.id}</td>
                  <td style={{ padding: '10px', color: 'var(--emerald-primary)', fontWeight: 700 }}>₹{unit.rewardCash.toFixed(2)}</td>
                  <td style={{ padding: '10px' }}>
                    <button onClick={() => navigator.clipboard.writeText(unit.id)} className="btn-secondary" style={{ fontSize: '0.72rem', padding: '4px 10px' }}>
                      <Copy size={12} /> Copy
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
