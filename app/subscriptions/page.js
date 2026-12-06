'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/AuthContext';
import AuthGate from '@/components/AuthGate';
import { dbService, SUBSCRIPTION_PLANS } from '@/lib/dbService';
import PaymentGatewayModal from '@/components/PaymentGatewayModal';
import { Crown, Check, ShieldCheck, Calendar, RefreshCw, XCircle } from 'lucide-react';

function SubscriptionsContent() {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'annual'
  const [subscription, setSubscription] = useState(null);
  const [orders, setOrders] = useState([]);
  const [checkoutPlan, setCheckoutPlan] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  const loadSubData = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    try {
      const [sub, ord] = await Promise.all([
        dbService.getSubscription(firebaseUser.uid),
        dbService.getUserPaymentOrders(firebaseUser.uid)
      ]);
      setSubscription(sub);
      setOrders(ord);
    } catch (_) {}
  }, [firebaseUser?.uid]);

  useEffect(() => {
    loadSubData();
  }, [loadSubData]);

  useEffect(() => {
    if (typeof window === 'undefined' || !firebaseUser?.uid) return;
    const params = new URLSearchParams(window.location.search);
    const paypalToken = params.get('token');
    if (params.get('paypalCapture') === '1' && paypalToken) {
      dbService.capturePayPalOrder(paypalToken)
        .then((res) => {
          setStatusMsg(res.unlockedPlan ? `PayPal verified! ${res.unlockedPlan} is now active.` : 'PayPal payment captured!');
          loadSubData();
          refreshProfile();
        })
        .catch((err) => {
          setStatusMsg(err.message || 'PayPal capture pending.');
        });
    }
  }, [firebaseUser?.uid, loadSubData, refreshProfile]);

  const handleManageSubscription = async (action) => {
    setStatusMsg('');
    try {
      await dbService.manageSubscription(action);
      setStatusMsg(action === 'cancel' ? 'Auto-renewal turned off. Plan stays active until period end.' : 'Auto-renewal resumed!');
      await loadSubData();
    } catch (err) {
      setStatusMsg(err.message || 'Could not update subscription.');
    }
  };

  if (!profile) return <div style={{ padding: '60px', color: '#ffffff' }}>Loading Subscriptions...</div>;

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 32px auto' }}>
        <div className="badge badge-gold" style={{ marginBottom: '8px' }}>
          <Crown size={14} /> Google Play &amp; Gateway Subscriptions
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Manage &amp; Upgrade Your VictorADS Plan</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '6px' }}>
          Active Tier: <strong style={{ color: 'var(--cyan-accent)' }}>{profile.subscriptionTier || 'Free Tier'}</strong>
        </p>

        {/* Google-style Monthly / Annual Toggle */}
        <div style={{ display: 'inline-flex', background: 'rgba(255,255,255,0.04)', border: '1px solid var(--glass-border)', borderRadius: '9999px', padding: '4px', marginTop: '20px' }}>
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={billingCycle === 'monthly' ? 'btn-primary' : 'btn-secondary'}
            style={{ borderRadius: '9999px', padding: '8px 18px', fontSize: '0.82rem', border: 'none' }}
          >
            Monthly Billing
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('annual')}
            className={billingCycle === 'annual' ? 'btn-green' : 'btn-secondary'}
            style={{ borderRadius: '9999px', padding: '8px 18px', fontSize: '0.82rem', border: 'none' }}
          >
            Annual Billing (Save 20%)
          </button>
        </div>
      </div>

      {/* Google-style Active Subscription Center */}
      {subscription && (
        <div className="glass-card" style={{ padding: '24px', border: '1px solid var(--emerald-primary)', marginBottom: '32px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
            <div>
              <div className="badge badge-green" style={{ marginBottom: '6px' }}>
                <ShieldCheck size={12} /> Active Subscription Details
              </div>
              <h3 style={{ color: '#fff', fontSize: '1.25rem' }}>{subscription.planName}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '4px' }}>
                <Calendar size={13} style={{ display: 'inline', marginRight: '4px' }} />
                Renews / Ends: <strong>{subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString() : 'N/A'}</strong> | Method: <code>{subscription.gateway}</code> | Auto-Renew: <strong>{subscription.autoRenew ? 'ON' : 'OFF'}</strong>
              </p>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              {subscription.autoRenew ? (
                <button onClick={() => handleManageSubscription('cancel')} className="btn-secondary" style={{ fontSize: '0.82rem' }}>
                  <XCircle size={14} /> Cancel Auto-Renew
                </button>
              ) : (
                <button onClick={() => handleManageSubscription('resume')} className="btn-primary" style={{ fontSize: '0.82rem' }}>
                  <RefreshCw size={14} /> Resume Auto-Renew
                </button>
              )}
            </div>
          </div>
          {statusMsg && <div style={{ marginTop: '10px', fontSize: '0.82rem', color: 'var(--emerald-primary)' }}>{statusMsg}</div>}
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid-3" style={{ marginBottom: '40px' }}>
        {SUBSCRIPTION_PLANS.map((t) => {
          const price = billingCycle === 'annual' ? t.annualPrice : t.monthlyPrice;
          const periodLabel = billingCycle === 'annual' ? '/year' : '/month';
          const playId = billingCycle === 'annual' ? t.playProductIdAnnual : t.playProductIdMonthly;
          const isCurrent = profile.subscriptionTier === t.name;

          return (
            <div
              key={t.id}
              className="glass-card"
              style={{
                padding: '28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                position: 'relative',
                borderColor: t.popular ? 'var(--emerald-primary)' : 'var(--glass-border)'
              }}
            >
              <div>
                <span className="badge badge-cyan" style={{ fontSize: '0.68rem', marginBottom: '10px' }}>{t.badge}</span>
                <h3 style={{ fontSize: '1.35rem', color: '#ffffff', marginBottom: '8px' }}>{t.name}</h3>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '2.3rem', fontWeight: 900, color: t.color, fontFamily: 'var(--font-heading)' }}>
                    ₹{price}
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{periodLabel}</span>
                </div>

                <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '28px' }}>
                  {t.features.map((f, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', fontSize: '0.85rem', color: 'var(--text-main)' }}>
                      <Check size={16} color={t.color} style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                onClick={() => setCheckoutPlan({ ...t, price, playId })}
                disabled={isCurrent}
                className={t.popular ? 'btn-green' : 'btn-primary'}
                style={{ width: '100%', justifyContent: 'center', opacity: isCurrent ? 0.55 : 1 }}
              >
                {isCurrent ? 'Current Active Plan' : `Subscribe via Play / GPay / PhonePe / PayPal`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Subscription Payment Orders History */}
      {orders.length > 0 && (
        <div className="glass-card" style={{ padding: '24px' }}>
          <h3 style={{ color: '#fff', fontSize: '1.2rem', marginBottom: '14px' }}>Billing &amp; Payment Orders</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {orders.map((o) => (
              <div key={o.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '0.82rem' }}>
                <div>
                  <strong style={{ color: '#fff' }}>{o.purpose} {o.planId ? `(${o.planId})` : ''}</strong>
                  <div style={{ color: 'var(--text-muted)' }}>Gateway: {o.gateway} | Ref: {o.utr || o.referenceId || o.id}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: 'var(--emerald-primary)', fontWeight: 700 }}>{o.currency} {o.amount}</div>
                  <div style={{ color: o.status === 'verified' ? 'var(--emerald-primary)' : 'var(--gold-accent)', fontSize: '0.74rem' }}>{o.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <PaymentGatewayModal
        open={Boolean(checkoutPlan)}
        onClose={() => setCheckoutPlan(null)}
        user={firebaseUser}
        amountInr={checkoutPlan?.price || 299}
        title={checkoutPlan ? `Subscribe: ${checkoutPlan.name} (${billingCycle})` : ''}
        purpose="subscription"
        planId={checkoutPlan?.id || ''}
        billingCycle={billingCycle}
        playProductId={checkoutPlan?.playId || ''}
        onOrderCreated={() => {
          loadSubData();
          refreshProfile();
        }}
      />
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <AuthGate>
      <SubscriptionsContent />
    </AuthGate>
  );
}
