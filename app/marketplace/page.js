'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService } from '@/lib/dbService';
import PaymentGatewayModal from '@/components/PaymentGatewayModal';
import { ShoppingBag, Plus, ShieldCheck, Coins, AlertCircle, CheckCircle2, Database, Sparkles } from 'lucide-react';

function MarketplaceContent() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [listings, setListings] = useState([]);
  const [upcomingFeeds, setUpcomingFeeds] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedFeed, setSelectedFeed] = useState(null);

  const [amountGB, setAmountGB] = useState('50');
  const [pricePerGB, setPricePerGB] = useState('25');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const refreshData = useCallback(async () => {
    try {
      const [pkgs, feeds] = await Promise.all([
        dbService.getMarketplaceListings(),
        dbService.getUpcomingDataFeeds()
      ]);
      setListings(pkgs);
      setUpcomingFeeds(feeds);
    } catch (_) {}
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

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
      setMessage('Data package published to Firestore P2P Marketplace!');
      setShowCreateModal(false);
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to publish listing');
    }
  };

  const handleBuyPackage = async (pkgId) => {
    setMessage('');
    setErrorMsg('');
    try {
      await dbService.buyMarketplacePackage(pkgId);
      setMessage('Data package purchased! GB credited to your account.');
      await refreshProfile();
      refreshData();
    } catch (err) {
      setErrorMsg(err.message || 'Purchase failed');
    }
  };

  if (!profile) return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Data Marketplace...</div>;

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '32px' }}>
        <div>
          <div className="badge badge-cyan" style={{ marginBottom: '8px' }}>
            <ShoppingBag size={14} /> P2P Bandwidth &amp; Upcoming Data Exchange
          </div>
          <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Data Marketplace &amp; Upcoming Datasets</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
            Trade bandwidth packages with verified users or pre-order upcoming telemetry &amp; ad benchmark datasets.
          </p>
        </div>

        <button onClick={() => setShowCreateModal(true)} className="btn-primary">
          <Plus size={18} /> List Data Package for Sale
        </button>
      </div>

      {message && (
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid var(--emerald-primary)', padding: '14px', borderRadius: '10px', color: 'var(--emerald-primary)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={18} /> {message}
        </div>
      )}

      {errorMsg && (
        <div style={{ background: 'rgba(255, 77, 77, 0.12)', border: '1px solid #ff4d4d', padding: '14px', borderRadius: '10px', color: '#ff4d4d', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {/* New & Upcoming Sellable Data Feeds Section */}
      <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--gold-accent)', marginBottom: '36px' }}>
        <div className="badge badge-gold" style={{ marginBottom: '8px' }}>
          <Sparkles size={14} /> New &amp; Upcoming Data Products (70% Contributor Split)
        </div>
        <h2 style={{ fontSize: '1.5rem', color: '#ffffff', marginBottom: '6px' }}>Upcoming Sellable Data Feeds</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '20px' }}>
          Reserve early enterprise access via Google Pay, PhonePe, PayPal, or UPI — or opt-in from your Profile to earn 70% share from telemetry sales.
        </p>

        <div className="grid-3">
          {upcomingFeeds.map((feed) => (
            <div key={feed.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}><Database size={12} /> {feed.category || 'Data Feed'}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--gold-accent)' }}>{feed.launchDate || 'Upcoming'}</span>
                </div>
                <h3 style={{ fontSize: '1.08rem', color: '#fff', marginBottom: '6px' }}>{feed.title}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px' }}>{feed.description}</p>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--emerald-primary)' }}>{feed.contributorShare || '70% Share'}</span>
                  <strong style={{ fontSize: '1.2rem', color: '#fff' }}>₹{Number(feed.priceInr || 1499).toLocaleString('en-IN')}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFeed(feed)}
                  className="btn-green"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.82rem' }}
                >
                  Pre-Order / Reserve Dataset
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 10% Survival Fee Card */}
      <div className="glass-card" style={{ padding: '16px 24px', marginBottom: '28px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <ShieldCheck size={24} color="var(--emerald-primary)" />
        <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          <strong style={{ color: '#ffffff' }}>10% Platform Survival Fee:</strong> Enforced atomically server-side on P2P bandwidth trades.
        </div>
      </div>

      {/* Active P2P Listings */}
      {listings.length === 0 ? (
        <div className="glass-card" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No active P2P bandwidth listings yet. Click &ldquo;List Data Package for Sale&rdquo; to create the first real listing!
        </div>
      ) : (
        <div className="grid-3">
          {listings.map((pkg) => {
            const isTb = pkg.amountGB >= 1000;
            const displayVolume = isTb ? `${(pkg.amountGB / 1000).toFixed(1)} TB` : `${pkg.amountGB} GB`;
            return (
              <div key={pkg.id} className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <span className="badge badge-green">Seller: {pkg.seller}</span>
                    <span style={{ fontSize: '0.8rem', color: '#fbbf24', fontWeight: 600 }}>★ {pkg.rating || 5.0}</span>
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
                <button
                  onClick={() => handleBuyPackage(pkg.id)}
                  disabled={pkg.sellerUid === firebaseUser?.uid}
                  className="btn-primary"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <Coins size={16} /> {pkg.sellerUid === firebaseUser?.uid ? 'Your Active Listing' : 'Buy Package'}
                </button>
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
        onOrderCreated={() => setMessage('Upcoming data feed reservation submitted for verification!')}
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
