'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import PaymentGatewayModal from '@/components/PaymentGatewayModal';
import jsPDF from 'jspdf';
import {
  ShoppingBag,
  Plus,
  ShieldCheck,
  Coins,
  AlertCircle,
  CheckCircle2,
  Database,
  Sparkles,
  Download,
  Award,
  XCircle,
  Wallet
} from 'lucide-react';

function MarketplaceContent() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [listings, setListings] = useState([]);
  const [upcomingFeeds, setUpcomingFeeds] = useState([]);
  const [myDataOrders, setMyDataOrders] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedFeed, setSelectedFeed] = useState(null);

  const [amountGB, setAmountGB] = useState('50');
  const [pricePerGB, setPricePerGB] = useState('25');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const refreshData = useCallback(async () => {
    try {
      const [pkgs, feeds, orders] = await Promise.all([
        dbService.getMarketplaceListings(),
        dbService.getUpcomingDataFeeds(),
        firebaseUser?.uid ? dbService.getUserDataOrders(firebaseUser.uid) : Promise.resolve([])
      ]);
      setListings(pkgs);
      setUpcomingFeeds(feeds);
      setMyDataOrders(orders);
    } catch (_) {}
  }, [firebaseUser?.uid]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleToggleMining = async () => {
    setMessage('');
    setErrorMsg('');
    try {
      const next = !profile?.dataSharingOptIn;
      await dbService.updateSafeProfile(firebaseUser.uid, { dataSharingOptIn: next });
      await refreshProfile();
      setMessage(next ? 'Data Mining active! You now receive 70% contributor split from dataset sales.' : 'Data Mining paused.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not update data mining status.');
    }
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    setMessage('');
    setErrorMsg('');
    try {
      await dbService.createMarketplaceListing({
        sellerUid: firebaseUser.uid,
        sellerName: profile?.name || firebaseUser.email,
        amountGB,
        pricePerGB
      });
      setMessage('Data package published to P2P Marketplace!');
      setShowCreateModal(false);
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to publish listing');
    }
  };

  const handleCancelListing = async (pkgId) => {
    setMessage('');
    setErrorMsg('');
    try {
      await dbService.cancelMarketplaceListing(pkgId);
      setMessage('Listing cancelled.');
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Could not cancel listing');
    }
  };

  const handleBuyPackage = async (pkgId) => {
    setMessage('');
    setErrorMsg('');
    setBusyId(pkgId);
    try {
      const res = await dbService.buyMarketplacePackage(pkgId);
      setMessage(`Purchased ${res.amountGB} GB package for ₹${Number(res.cost).toFixed(2)}!`);
      await refreshProfile();
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Purchase failed');
    } finally {
      setBusyId('');
    }
  };

  const handleBuyFeedWallet = async (feed) => {
    setMessage('');
    setErrorMsg('');
    setBusyId(feed.id);
    try {
      const res = await dbService.buyDataFeedWithWallet(feed.id);
      setMessage(`Dataset "${res.feedTitle}" unlocked (${res.certId})!`);
      await refreshProfile();
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Wallet purchase failed. Ensure this feed is published in Admin Data Feeds and wallet has balance.');
    } finally {
      setBusyId('');
    }
  };

  const downloadDatasetJson = (order) => {
    const payload = {
      certificationId: order.certId || `VADS-CERT-${order.id}`,
      dataset: order.feedTitle || `${order.amountGB} GB Package`,
      category: order.category || 'Verified Data',
      buyerUid: order.buyerUid,
      issuedAt: order.date || new Date().toISOString().split('T')[0],
      status: order.status,
      schema: ['timestamp', 'region', 'isp_asn', 'latency_ms', 'throughput_mbps'],
      verifiedBy: 'VictorADS Platform Authority'
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VictorADS_Certified_${order.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCertificatePdf = (order) => {
    const pdf = new jsPDF();
    pdf.setFillColor(3, 7, 18);
    pdf.rect(0, 0, 210, 48, 'F');
    pdf.setTextColor(16, 185, 129);
    pdf.setFontSize(22);
    pdf.setFont('helvetica', 'bold');
    pdf.text('VictorADS Certified Data Certificate', 14, 24);
    pdf.setTextColor(156, 163, 175);
    pdf.setFontSize(10);
    pdf.text('Official Verified Data Asset & Ownership Record', 14, 34);

    pdf.setTextColor(31, 41, 55);
    pdf.setFontSize(12);
    pdf.text(`Certificate ID: ${order.certId || `VADS-CERT-${order.id}`}`, 14, 65);
    pdf.text(`Asset / Package: ${order.feedTitle || `${order.amountGB} GB Bandwidth Package`}`, 14, 75);
    pdf.text(`Order ID: ${order.id}`, 14, 85);
    pdf.text(`Holder: ${profile?.name || firebaseUser.email}`, 14, 95);
    pdf.text(`Amount Paid: Rs. ${Number(order.amount || order.totalCost || 0).toFixed(2)}`, 14, 105);
    pdf.text(`Status: ${order.status || 'verified'}`, 14, 115);
    pdf.text(`Issued Date: ${order.date || new Date().toISOString().split('T')[0]}`, 14, 125);
    pdf.save(`VictorADS_Certificate_${order.id}.pdf`);
  };

  if (!profile) return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Data Marketplace...</div>;

  const isProTrader = profile.subscriptionTier === 'Data Trader Pro';

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '28px' }}>
        <div>
          <div className="badge badge-cyan" style={{ marginBottom: '8px' }}>
            <ShoppingBag size={14} /> Certified Data Mining &amp; Exchange
          </div>
          <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Data Marketplace &amp; Datasets</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
            Mine telemetry rewards, trade certified bandwidth packages, and unlock upcoming data feeds.
          </p>
        </div>

        <button onClick={() => setShowCreateModal(true)} className="btn-primary">
          <Plus size={18} /> List Data Package for Sale
        </button>
      </div>

      {message && (
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--emerald-primary)', padding: '14px', borderRadius: '10px', color: 'var(--emerald-primary)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      {errorMsg && (
        <div style={{ background: 'rgba(255, 77, 77, 0.12)', border: '1px solid #ff4d4d', padding: '14px', borderRadius: '10px', color: '#ff4d4d', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* Data Mining & Contributor Split Status */}
      <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)', marginBottom: '32px', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
        <div>
          <div className="badge badge-green" style={{ marginBottom: '6px' }}>
            <Award size={13} /> Data Miner Status
          </div>
          <h3 style={{ color: '#fff', fontSize: '1.25rem' }}>
            {profile.dataSharingOptIn ? 'Active Certified Miner (70% Revenue Pool)' : 'Join Telemetry Data Mining'}
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '4px' }}>
            Mined Volume: <strong style={{ color: 'var(--cyan-accent)' }}>{Number(profile.dataSharedMB || 0).toFixed(2)} MB</strong> |
            Purchased Quota: <strong style={{ color: 'var(--emerald-primary)' }}>{Number(profile.purchasedDataGB || 0)} GB</strong> |
            Wallet: <strong style={{ color: '#fff' }}>₹{Number(profile.balance || 0).toFixed(2)}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleMining}
          className={profile.dataSharingOptIn ? 'btn-green' : 'btn-primary'}
        >
          {profile.dataSharingOptIn ? 'Mining Opted-In (Active)' : 'Enable Data Mining (70% Split)'}
        </button>
      </div>

      {/* Upcoming & Live Certified Data Feeds */}
      <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--gold-accent)', marginBottom: '36px' }}>
        <div className="badge badge-gold" style={{ marginBottom: '8px' }}>
          <Sparkles size={14} /> Certified Data Products (70% Miner Split)
        </div>
        <h2 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '6px' }}>Upcoming &amp; Live Sellable Data Feeds</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '20px' }}>
          Purchase datasets directly with your wallet balance or via Google Pay, PhonePe, Razorpay, PayPal, and UPI.
        </p>

        <div className="grid-3">
          {upcomingFeeds.map((feed) => (
            <div key={feed.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
                  <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}><Database size={12} /> {feed.category || 'Data Feed'}</span>
                  <span className="badge badge-green" style={{ fontSize: '0.64rem' }}>
                    <ShieldCheck size={11} /> {feed.status === 'live' ? 'Live Certified' : feed.launchDate || 'Upcoming'}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.08rem', color: '#fff', marginBottom: '6px' }}>{feed.title}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '12px' }}>{feed.description}</p>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--emerald-primary)' }}>{feed.contributorShare || '70% Share'}</span>
                  <strong style={{ fontSize: '1.2rem', color: '#fff' }}>₹{Number(feed.priceInr || 1499).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={busyId === feed.id}
                    onClick={() => handleBuyFeedWallet(feed)}
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem', padding: '9px 12px' }}
                  >
                    <Wallet size={14} /> {busyId === feed.id ? 'Processing...' : 'Buy with Wallet Balance'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedFeed(feed)}
                    className="btn-secondary"
                    style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem', padding: '8px 12px' }}
                  >
                    Pay via GPay / PhonePe / Razorpay
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Purchased Certified Datasets & Certificates */}
      {myDataOrders.length > 0 && (
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--cyan-accent)', marginBottom: '32px' }}>
          <h3 style={{ fontSize: '1.25rem', color: '#fff', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={18} color="var(--cyan-accent)" /> My Certified Datasets &amp; Certificates
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {myDataOrders.map((ord) => (
              <div key={ord.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <strong style={{ color: '#fff' }}>{ord.feedTitle || `${ord.amountGB || 0} GB Bandwidth Package`}</strong>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {ord.certId || ord.id} | Status: {ord.status} | ₹{Number(ord.amount || ord.totalCost || 0).toFixed(2)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" onClick={() => downloadDatasetJson(ord)} className="btn-secondary" style={{ fontSize: '0.76rem', padding: '6px 12px' }}>
                    <Download size={14} /> JSON Data
                  </button>
                  <button type="button" onClick={() => downloadCertificatePdf(ord)} className="btn-green" style={{ fontSize: '0.76rem', padding: '6px 12px' }}>
                    <Award size={14} /> PDF Certificate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Platform Fee Card */}
      <div className="glass-card" style={{ padding: '16px 24px', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <ShieldCheck size={24} color="var(--emerald-primary)" />
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <strong style={{ color: '#ffffff' }}>{isProTrader ? '0% Pro Trading Fee Active:' : '10% Platform Fee (0% for Data Trader Pro):'}</strong> Atomic peer-to-peer settlement on every bandwidth trade.
        </div>
      </div>

      {/* Active P2P Listings */}
      {listings.length === 0 ? (
        <div className="glass-card" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No active P2P bandwidth listings yet. Click &ldquo;List Data Package for Sale&rdquo; to publish one.
        </div>
      ) : (
        <div className="grid-3">
          {listings.map((pkg) => {
            const isTb = pkg.amountGB >= 1000;
            const displayVolume = isTb ? `${(pkg.amountGB / 1000).toFixed(1)} TB` : `${pkg.amountGB} GB`;
            const isMine = pkg.sellerUid === firebaseUser?.uid;
            return (
              <div key={pkg.id} className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="badge badge-green">Seller: {pkg.seller}</span>
                    {pkg.certified ? (
                      <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}><ShieldCheck size={12} /> Certified</span>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 600 }}>★ {pkg.rating || 5.0}</span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '1.8rem', fontWeight: 900, color: isTb ? 'var(--pink-accent)' : 'var(--cyan-accent)', fontFamily: 'var(--font-heading)', marginBottom: '4px' }}>
                    {displayVolume} Data
                  </h3>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '16px' }}>Rate: ₹{pkg.pricePerGB}/GB</div>
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px 16px', borderRadius: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total Cost</span>
                    <span style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--emerald-primary)' }}>
                      ₹{Number(pkg.totalCost).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
                {isMine ? (
                  <button
                    onClick={() => handleCancelListing(pkg.id)}
                    className="btn-danger"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <XCircle size={16} /> Cancel My Listing
                  </button>
                ) : (
                  <button
                    onClick={() => handleBuyPackage(pkg.id)}
                    disabled={busyId === pkg.id}
                    className="btn-primary"
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <Coins size={16} /> {busyId === pkg.id ? 'Purchasing...' : 'Buy Package'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '16px' }}>List Bandwidth Package</h3>
            <form onSubmit={handleCreateListing} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px' }}>Data Volume (GB)</label>
                <input type="number" value={amountGB} onChange={(e) => setAmountGB(e.target.value)} className="form-input" min="1" required />
              </div>
              <div>
                <label style={{ display: 'block', color: '#ffffff', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px' }}>Price per GB (₹)</label>
                <input type="number" step="1" value={pricePerGB} onChange={(e) => setPricePerGB(e.target.value)} className="form-input" min="1" required />
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button type="submit" className="btn-green" style={{ flex: 1, justifyContent: 'center' }}>Publish Package</button>
                <button type="button" onClick={() => setShowCreateModal(false)} className="btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PaymentGatewayModal
        open={Boolean(selectedFeed)}
        onClose={() => setSelectedFeed(null)}
        user={firebaseUser}
        amountInr={Number(selectedFeed?.priceInr || 1499)}
        title={selectedFeed ? `Pre-Order: ${selectedFeed.title}` : ''}
        purpose="upcoming_data_feed"
        planId={selectedFeed?.id || ''}
        onOrderCreated={() => setMessage('Dataset reservation submitted for verification!')}
      />
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <AuthGate>
      <MarketplaceContent />
    </AuthGate>
  );
}
