'use client';
import { useState, useEffect, useCallback } from 'react';
import { dbService, SUBSCRIPTION_PLANS } from '@/lib/dbService';
import { ADMOB_UNITS, ADMOB_APP_ID } from '@/lib/admobConfig';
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
  Wallet,
  Bot,
  Users,
  Bell,
  Settings,
  Send,
  MessageSquare
} from 'lucide-react';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview'); // overview | users | finance | ads | feeds | community | settings
  const [vault, setVault] = useState({ adminCommissionPool: 0, totalAdImpressions: 0, totalBandwidthMB: 0 });
  const [usersList, setUsersList] = useState([]);
  const [ads, setAds] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [paymentOrders, setPaymentOrders] = useState([]);
  const [upcomingFeeds, setUpcomingFeeds] = useState([]);
  const [marketplacePkgs, setMarketplacePkgs] = useState([]);
  const [dataOrders, setDataOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [platformCfg, setPlatformCfg] = useState({ minWithdrawalInr: 250, dailyCapMB: 10240, maintenanceMode: false });
  const [adMobDiag, setAdMobDiag] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Admin AI Assistant State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiHistory, setAiHistory] = useState([
    {
      role: 'assistant',
      text: 'Admin AI Assistant online. I monitor your live Firestore vault, pending payouts, payment orders, AdMob units, and user accounts. Ask me for an audit or click a quick action below.'
    }
  ]);

  // Notification Broadcast Form
  const [notifTarget, setNotifTarget] = useState('all');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');

  // User Adjustment Form
  const [selectedUserUid, setSelectedUserUid] = useState('');
  const [balanceDelta, setBalanceDelta] = useState('0');
  const [coinsDelta, setCoinsDelta] = useState('0');
  const [targetTier, setTargetTier] = useState('');
  const [targetRole, setTargetRole] = useState('user');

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
  const [feedStatus, setFeedStatus] = useState('upcoming');
  const [feedDesc, setFeedDesc] = useState('');
  const [distFeedId, setDistFeedId] = useState('');
  const [distRevenue, setDistRevenue] = useState('1000');

  const refreshAdminData = useCallback(async () => {
    try {
      const [v, u, a, w, p, f, m, dOrd, r, cfg, d] = await Promise.all([
        dbService.getAdminVault(),
        dbService.getAllUsers(),
        dbService.getAds(),
        dbService.getAllWithdrawals(),
        dbService.getAllPaymentOrders(),
        dbService.getUpcomingDataFeeds(),
        dbService.getMarketplaceListings(),
        dbService.getAllDataOrders(),
        dbService.getCommunityReviews(),
        dbService.getPlatformConfig(),
        nativeAdMob.getDiagnostics()
      ]);
      setVault(v);
      setUsersList(u);
      setAds(a);
      setWithdrawals(w);
      setPaymentOrders(p);
      setUpcomingFeeds(f);
      setMarketplacePkgs(m);
      setDataOrders(dOrd);
      setReviews(r);
      setPlatformCfg(cfg);
      setAdMobDiag(d);
    } catch (_) {}
  }, []);

  useEffect(() => {
    refreshAdminData();
  }, [refreshAdminData]);

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending_review');
  const pendingOrders = paymentOrders.filter((o) => o.status === 'pending_verification' || o.status === 'created');

  const runAdminAI = (promptText) => {
    const q = (promptText || aiPrompt).trim();
    if (!q) return;
    const lower = q.toLowerCase();
    let reply = '';

    const totalPendingPayoutInr = pendingWithdrawals.reduce((acc, w) => acc + Number(w.amount || 0), 0);
    const highValueWithdrawals = pendingWithdrawals.filter((w) => Number(w.amount || 0) >= 2000);
    const totalUserBalances = usersList.reduce((acc, u) => acc + Number(u.balance || 0), 0);

    if (lower.includes('payout') || lower.includes('withdraw') || lower.includes('risk') || lower.includes('audit')) {
      reply = `Audit Summary: ${pendingWithdrawals.length} pending withdrawal(s) totaling ₹${totalPendingPayoutInr.toFixed(2)}. ${
        highValueWithdrawals.length > 0
          ? `⚠️ ${highValueWithdrawals.length} high-value request(s) >= ₹2,000 require manual bank/UPI check.`
          : 'No high-value anomaly flags detected.'
      } Total user wallet liability: ₹${totalUserBalances.toFixed(2)} vs Admin Vault ₹${Number(vault.adminCommissionPool || 0).toFixed(2)}.`;
    } else if (lower.includes('order') || lower.includes('payment') || lower.includes('razorpay') || lower.includes('gpay')) {
      reply = `Payment Orders: ${pendingOrders.length} order(s) awaiting verification (${paymentOrders.length} total). Check UTR/Razorpay Pay IDs under Finance Queue before clicking Verify & Unlock.`;
    } else if (lower.includes('ad') || lower.includes('admob') || lower.includes('revenue')) {
      reply = `AdMob Status: App ID ${ADMOB_APP_ID}. Live units configured — Banner (9375082005), Native Advanced (5614307103), Interstitial (1855684636). Impressions logged: ${vault.totalAdImpressions || 0}. Tip: Keep Interstitial frequency balanced on Dashboard transitions to maximize eCPM.`;
    } else if (lower.includes('user') || lower.includes('growth') || lower.includes('data')) {
      const optedIn = usersList.filter((u) => u.dataSharingOptIn).length;
      reply = `Users Overview: ${usersList.length} registered account(s), ${optedIn} opted into upcoming sellable data feeds, ${upcomingFeeds.length} datasets listed, and ${reviews.length} community reviews.`;
    } else {
      reply = `Live Snapshot — Users: ${usersList.length} | Pending Payouts: ${pendingWithdrawals.length} (₹${totalPendingPayoutInr.toFixed(2)}) | Pending Orders: ${pendingOrders.length} | Admin Vault: ₹${Number(vault.adminCommissionPool || 0).toFixed(2)}. Ask about "payout risk", "payment orders", "admob", or "users".`;
    }

    setAiHistory((prev) => [...prev, { role: 'user', text: q }, { role: 'assistant', text: reply }]);
    if (!promptText) setAiPrompt('');
  };

  const handleBroadcastNotification = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const res = await dbService.adminSendNotification({
        targetUid: notifTarget,
        title: notifTitle,
        body: notifBody
      });
      setStatusMsg(`Notification delivered to ${res.count} user(s).`);
      setNotifTitle('');
      setNotifBody('');
    } catch (err) {
      setStatusMsg(err.message || 'Notification send failed (deploy Cloud Functions).');
    }
  };

  const handleUpdateUserAccount = async (e) => {
    e.preventDefault();
    if (!selectedUserUid) return;
    setStatusMsg('');
    try {
      await dbService.adminUpdateUser({
        targetUid: selectedUserUid,
        balanceDelta: Number(balanceDelta || 0),
        coinsDelta: Number(coinsDelta || 0),
        subscriptionTier: targetTier || undefined,
        role: targetRole || undefined
      });
      setStatusMsg(`Updated user ${selectedUserUid} successfully.`);
      setBalanceDelta('0');
      setCoinsDelta('0');
      refreshAdminData();
    } catch (err) {
      setStatusMsg(err.message || 'User update failed.');
    }
  };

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
      status: feedStatus,
      description: feedDesc
    });
    setFeedTitle('');
    setFeedDesc('');
    setStatusMsg('Certified data feed published to Marketplace.');
    refreshAdminData();
  };

  const handleDistributeRevenue = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const feedObj = upcomingFeeds.find((f) => f.id === distFeedId);
      const res = await dbService.adminDistributeDataRevenue({
        feedId: distFeedId,
        feedTitle: feedObj?.title || 'Certified Telemetry Feed',
        totalRevenueInr: Number(distRevenue)
      });
      setStatusMsg(`Distributed ₹${res.minerPool.toFixed(2)} across ${res.minersPaid} active data miner(s) (Vault +₹${res.adminShare.toFixed(2)}).`);
      refreshAdminData();
    } catch (err) {
      setStatusMsg(err.message || 'Revenue distribution failed.');
    }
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

  const handleSavePlatformConfig = async (e) => {
    e.preventDefault();
    await dbService.updatePlatformConfig({
      minWithdrawalInr: Number(platformCfg.minWithdrawalInr || 250),
      dailyCapMB: Number(platformCfg.dailyCapMB || 10240),
      maintenanceMode: Boolean(platformCfg.maintenanceMode)
    });
    setStatusMsg('Platform configuration saved to Firestore.');
  };

  const tabs = [
    { id: 'overview', label: 'AI & Overview', icon: Bot },
    { id: 'users', label: `Users (${usersList.length})`, icon: Users },
    { id: 'finance', label: `Finance (${pendingWithdrawals.length + pendingOrders.length})`, icon: Wallet },
    { id: 'ads', label: `Ads (${ads.length})`, icon: Tv },
    { id: 'feeds', label: `Data Feeds (${upcomingFeeds.length})`, icon: Database },
    { id: 'community', label: `Reviews (${reviews.length})`, icon: MessageSquare },
    { id: 'settings', label: 'Notifications & Config', icon: Settings }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {statusMsg && (
        <div style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid var(--emerald-primary)', color: 'var(--emerald-primary)', padding: '12px 16px', borderRadius: '10px', fontSize: '0.86rem' }}>
          {statusMsg}
        </div>
      )}

      {/* Admin Header & Stats */}
      <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)' }}>
        <div className="badge badge-gold" style={{ marginBottom: '6px' }}>
          <Coins size={14} /> VictorADS v1.2.0 Admin Master Console
        </div>
        <h2 style={{ fontSize: '1.7rem', color: '#ffffff', marginBottom: '16px' }}>Admin Operations, AI &amp; Vault</h2>

        <div className="grid-4" style={{ marginBottom: '18px' }}>
          <div style={{ background: 'rgba(16, 185, 129, 0.1)', padding: '14px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Admin Commission Vault</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)' }}>
              ₹{Number(vault.adminCommissionPool || 0).toFixed(2)}
            </div>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', padding: '14px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Registered Users</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--gold-accent)', fontFamily: 'var(--font-heading)' }}>
              {usersList.length}
            </div>
          </div>
          <div style={{ background: 'rgba(6, 186, 212, 0.1)', padding: '14px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Actions</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--cyan-accent)', fontFamily: 'var(--font-heading)' }}>
              {pendingWithdrawals.length + pendingOrders.length}
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.04)', padding: '14px', borderRadius: '12px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>AdMob SDK</div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', marginTop: '4px' }}>
              {adMobDiag?.sdkVersion || 'Web'} ({adMobDiag?.isDebugBuild ? 'DEBUG' : 'RELEASE'})
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={activeTab === t.id ? 'btn-primary' : 'btn-secondary'}
                style={{ fontSize: '0.78rem', padding: '8px 14px' }}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ADMIN AI ASSISTANT */}
      {activeTab === 'overview' && (
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--cyan-accent)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span className="badge badge-cyan" style={{ marginBottom: '6px' }}><Bot size={13} /> Admin AI Assistant</span>
              <h3 style={{ color: '#fff', fontSize: '1.25rem' }}>Live Operations &amp; Risk Copilot</h3>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['Audit payouts & risk', 'Check payment orders', 'Analyze AdMob units', 'Users & data summary'].map((q) => (
                <button key={q} type="button" onClick={() => runAdminAI(q)} className="btn-secondary" style={{ fontSize: '0.72rem', padding: '5px 10px' }}>
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div style={{ background: '#050914', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '14px', maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
            {aiHistory.map((m, idx) => (
              <div key={idx} style={{
                alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                background: m.role === 'user' ? 'rgba(6,182,212,0.18)' : 'rgba(16,185,129,0.1)',
                border: '1px solid var(--glass-border)',
                padding: '10px 14px',
                borderRadius: '10px',
                fontSize: '0.84rem',
                color: '#fff'
              }}>
                {m.text}
              </div>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); runAdminAI(); }} style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              className="form-input"
              placeholder="Ask Admin AI about payouts, payment orders, AdMob eCPM, or users..."
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            <button type="submit" className="btn-primary"><Send size={15} /> Ask AI</button>
          </form>
        </div>
      )}

      {/* TAB 2: FULL USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ color: '#fff', fontSize: '1.25rem', marginBottom: '16px' }}>User Accounts &amp; Wallet Controls</h3>

          <form onSubmit={handleUpdateUserAccount} style={{ background: 'rgba(255,255,255,0.03)', padding: '16px', borderRadius: '12px', marginBottom: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <select className="form-select" value={selectedUserUid} onChange={(e) => setSelectedUserUid(e.target.value)} required>
              <option value="">Select User UID...</option>
              {usersList.map((u) => (
                <option key={u.id} value={u.id}>{u.email || u.name} (₹{Number(u.balance || 0).toFixed(2)})</option>
              ))}
            </select>
            <input type="number" step="0.5" className="form-input" placeholder="Balance +/- (INR)" value={balanceDelta} onChange={(e) => setBalanceDelta(e.target.value)} />
            <input type="number" step="1" className="form-input" placeholder="Coins +/-" value={coinsDelta} onChange={(e) => setCoinsDelta(e.target.value)} />
            <select className="form-select" value={targetTier} onChange={(e) => setTargetTier(e.target.value)}>
              <option value="">Keep Current Tier</option>
              <option value="Free Tier">Free Tier</option>
              {SUBSCRIPTION_PLANS.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
            </select>
            <select className="form-select" value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
              <option value="user">Role: user</option>
              <option value="suspended">Role: suspended</option>
            </select>
            <button type="submit" className="btn-green">Apply User Update</button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '8px' }}>User</th>
                  <th style={{ padding: '8px' }}>Balance</th>
                  <th style={{ padding: '8px' }}>Coins</th>
                  <th style={{ padding: '8px' }}>Tier</th>
                  <th style={{ padding: '8px' }}>Role</th>
                </tr>
              </thead>
              <tbody>
                {usersList.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <td style={{ padding: '8px', color: '#fff' }}>
                      <div>{u.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{u.email} | <code>{u.id}</code></div>
                    </td>
                    <td style={{ padding: '8px', color: 'var(--emerald-primary)', fontWeight: 700 }}>₹{Number(u.balance || 0).toFixed(2)}</td>
                    <td style={{ padding: '8px', color: 'var(--gold-accent)' }}>{u.coins || 0}</td>
                    <td style={{ padding: '8px', color: 'var(--cyan-accent)' }}>{u.subscriptionTier || 'Free Tier'}</td>
                    <td style={{ padding: '8px', color: u.role === 'suspended' ? '#ff4d4d' : '#fff' }}>{u.role || 'user'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FINANCE QUEUES */}
      {activeTab === 'finance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="var(--cyan-accent)" /> Payment Gateway Orders Verification
            </h3>
            {paymentOrders.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No payment orders yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {paymentOrders.map((o) => (
                  <div key={o.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <strong style={{ color: '#fff' }}>{o.gateway} — {o.currency} {o.amount}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        User: {o.userEmail || o.uid} | Purpose: {o.purpose} | Ref: <code>{o.utr || o.referenceId || o.id}</code>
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

          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wallet size={18} color="var(--emerald-primary)" /> User Withdrawals Review
            </h3>
            {withdrawals.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No withdrawal requests yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {withdrawals.map((w) => (
                  <div key={w.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <strong style={{ color: 'var(--emerald-primary)' }}>₹{Number(w.amount).toFixed(2)}</strong>
                      <span style={{ color: '#fff', marginLeft: '8px', fontSize: '0.84rem' }}>{w.method} &rarr; {w.address}</span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>User: {w.userEmail || w.uid} | Date: {w.date}</div>
                    </div>
                    {w.status === 'pending_review' ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button onClick={() => handleReviewWithdrawal(w.id, 'approved')} className="btn-green" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>Approve</button>
                        <button onClick={() => handleReviewWithdrawal(w.id, 'rejected')} className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.76rem' }}>Reject &amp; Refund</button>
                      </div>
                    ) : (
                      <span className="badge badge-green" style={{ fontSize: '0.7rem' }}>{w.status}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ADS & ADMOB */}
      {activeTab === 'ads' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px' }}>Manage Sponsor &amp; AdMob Units</h3>
            <form onSubmit={handleAddAd} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '18px' }}>
              <input type="text" placeholder="Ad Title" value={adTitle} onChange={(e) => setAdTitle(e.target.value)} className="form-input" required />
              <input type="text" placeholder="Sponsor Name" value={adSponsor} onChange={(e) => setAdSponsor(e.target.value)} className="form-input" />
              <input type="number" step="0.5" placeholder="Reward (₹)" value={adReward} onChange={(e) => setAdReward(e.target.value)} className="form-input" required />
              <input type="text" placeholder="AdMob Unit ID" value={adUnitId} onChange={(e) => setAdUnitId(e.target.value)} className="form-input" />
              <button type="submit" className="btn-primary"><PlusCircle size={16} /> Add Ad Unit</button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ads.map((ad) => (
                <div key={ad.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <span style={{ fontWeight: 700, color: '#ffffff' }}>{ad.title}</span>
                    <span className="badge badge-green" style={{ marginLeft: '8px', fontSize: '0.68rem' }}>₹{Number(ad.reward).toFixed(2)}</span>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>Unit: <code>{ad.unitId}</code></div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => dbService.toggleAdStatus(ad.id, ad.active !== false).then(refreshAdminData)} className="btn-secondary" style={{ fontSize: '0.75rem' }}>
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

          <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--cyan-accent)' }}>
            <div className="badge badge-cyan" style={{ marginBottom: '8px' }}>
              <Tv size={14} /> AdMob Registry (App ID: {ADMOB_APP_ID})
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--glass-border)', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '8px' }}>Format</th>
                    <th style={{ padding: '8px' }}>Unit ID</th>
                    <th style={{ padding: '8px' }}>Copy</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(ADMOB_UNITS).map((unit) => (
                    <tr key={unit.key} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '8px', color: '#fff', fontWeight: 600 }}>{unit.format}</td>
                      <td style={{ padding: '8px', fontFamily: 'monospace', color: 'var(--cyan-accent)' }}>{unit.id}</td>
                      <td style={{ padding: '8px' }}>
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
      )}

      {/* TAB 5: CERTIFIED DATA FEEDS, MINING DIVIDENDS & MARKETPLACE */}
      {activeTab === 'feeds' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '10px' }}>Distribute Data Mining Revenue (70% Miners / 30% Vault)</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              Opted-in Miners: <strong style={{ color: 'var(--emerald-primary)' }}>{usersList.filter((u) => u.dataSharingOptIn).length}</strong> | Total Network Bandwidth Mined: <strong style={{ color: 'var(--cyan-accent)' }}>{(Number(vault.totalBandwidthMB || 0) / 1024).toFixed(2)} GB</strong>
            </p>
            <form onSubmit={handleDistributeRevenue} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <select className="form-select" value={distFeedId} onChange={(e) => setDistFeedId(e.target.value)}>
                <option value="">General Telemetry Pool</option>
                {upcomingFeeds.map((f) => (
                  <option key={f.id} value={f.id}>{f.title}</option>
                ))}
              </select>
              <input type="number" min="10" step="10" placeholder="Dataset Sale Revenue (₹)" value={distRevenue} onChange={(e) => setDistRevenue(e.target.value)} className="form-input" required />
              <button type="submit" className="btn-green"><Coins size={16} /> Pay 70% to Active Miners</button>
            </form>
          </div>

          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px' }}>Publish Certified Upcoming / Live Data Feeds</h3>
            <form onSubmit={handleAddFeed} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '18px' }}>
              <input type="text" placeholder="Dataset Title" value={feedTitle} onChange={(e) => setFeedTitle(e.target.value)} className="form-input" required />
              <input type="text" placeholder="Category" value={feedCategory} onChange={(e) => setFeedCategory(e.target.value)} className="form-input" />
              <input type="number" placeholder="Price INR" value={feedPrice} onChange={(e) => setFeedPrice(e.target.value)} className="form-input" required />
              <input type="date" value={feedLaunchDate} onChange={(e) => setFeedLaunchDate(e.target.value)} className="form-input" required />
              <select value={feedStatus} onChange={(e) => setFeedStatus(e.target.value)} className="form-select">
                <option value="upcoming">Upcoming</option>
                <option value="live">Live Certified</option>
              </select>
              <input type="text" placeholder="Description" value={feedDesc} onChange={(e) => setFeedDesc(e.target.value)} className="form-input" />
              <button type="submit" className="btn-primary"><PlusCircle size={16} /> Publish Certified Feed</button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {upcomingFeeds.map((f) => (
                <div key={f.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <strong style={{ color: '#fff' }}>{f.title}</strong>
                    {f.certId && <span className="badge badge-cyan" style={{ marginLeft: '8px', fontSize: '0.65rem' }}>{f.certId}</span>}
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>₹{f.priceInr} | Status: {f.status} | Launch: {f.launchDate}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => dbService.updateUpcomingDataFeedStatus(f.id, f.status === 'live' ? 'upcoming' : 'live').then(refreshAdminData)} className="btn-secondary" style={{ fontSize: '0.74rem' }}>
                      {f.status === 'live' ? 'Set Upcoming' : 'Set Live'}
                    </button>
                    <button onClick={() => dbService.deleteUpcomingDataFeed(f.id).then(refreshAdminData)} className="btn-danger" style={{ padding: '6px 10px' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px' }}>P2P Marketplace Certification &amp; Data Orders ({dataOrders.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {marketplacePkgs.map((pkg) => (
                <div key={pkg.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <strong style={{ color: '#fff' }}>{pkg.amountGB} GB @ ₹{pkg.pricePerGB}/GB</strong>
                    <span style={{ color: 'var(--text-muted)', marginLeft: '8px', fontSize: '0.78rem' }}>Seller: {pkg.seller}</span>
                    {pkg.certified && <span className="badge badge-green" style={{ marginLeft: '8px', fontSize: '0.65rem' }}>Certified</span>}
                  </div>
                  <button onClick={() => dbService.adminCertifyMarketplaceListing(pkg.id, !pkg.certified).then(refreshAdminData)} className="btn-secondary" style={{ fontSize: '0.74rem' }}>
                    {pkg.certified ? 'Revoke Cert' : 'Certify Package'}
                  </button>
                </div>
              ))}
              {marketplacePkgs.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No active P2P listings.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: COMMUNITY REVIEWS MODERATION */}
      {activeTab === 'community' && (
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ fontSize: '1.25rem', color: '#ffffff', marginBottom: '14px' }}>Community Reviews Moderation</h3>
          {reviews.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>No community reviews yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {reviews.map((r) => (
                <div key={r.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', padding: '12px', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <strong style={{ color: '#fff' }}>{r.name}</strong> ({r.rating}★)
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>{r.story}</p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => dbService.adminVerifyReview(r.id, !r.verified).then(refreshAdminData)} className="btn-green" style={{ fontSize: '0.74rem', padding: '6px 12px' }}>
                      {r.verified ? 'Unverify' : 'Verify'}
                    </button>
                    <button onClick={() => dbService.adminDeleteReview(r.id).then(refreshAdminData)} className="btn-danger" style={{ padding: '6px 10px' }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: NOTIFICATIONS BROADCAST & PLATFORM CONFIG */}
      {activeTab === 'settings' && (
        <div className="grid-2">
          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#fff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bell size={18} color="var(--emerald-primary)" /> Broadcast Notification
            </h3>
            <form onSubmit={handleBroadcastNotification} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <select className="form-select" value={notifTarget} onChange={(e) => setNotifTarget(e.target.value)}>
                <option value="all">All Users (Broadcast)</option>
                {usersList.map((u) => (
                  <option key={u.id} value={u.id}>User: {u.email || u.id}</option>
                ))}
              </select>
              <input type="text" className="form-input" placeholder="Notification Title" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} required />
              <textarea className="form-textarea" rows={3} placeholder="Message body..." value={notifBody} onChange={(e) => setNotifBody(e.target.value)} required />
              <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }}><Send size={15} /> Send Real Notification</button>
            </form>
          </div>

          <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '1.2rem', color: '#fff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Settings size={18} color="var(--cyan-accent)" /> Platform Global Settings
            </h3>
            <form onSubmit={handleSavePlatformConfig} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Minimum Withdrawal (INR)</label>
                <input type="number" className="form-input" value={platformCfg.minWithdrawalInr || 250} onChange={(e) => setPlatformCfg({ ...platformCfg, minWithdrawalInr: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>Daily Bandwidth Cap (MB)</label>
                <input type="number" className="form-input" value={platformCfg.dailyCapMB || 10240} onChange={(e) => setPlatformCfg({ ...platformCfg, dailyCapMB: e.target.value })} />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', color: '#fff' }}>
                <input type="checkbox" checked={Boolean(platformCfg.maintenanceMode)} onChange={(e) => setPlatformCfg({ ...platformCfg, maintenanceMode: e.target.checked })} />
                Enable Maintenance Mode
              </label>
              <button type="submit" className="btn-green" style={{ justifyContent: 'center' }}>Save Platform Config</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
