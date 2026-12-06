'use client';

import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { dbService } from '@/lib/dbService';
import {
  getNotificationPermissionStatus,
  allowNotificationsPermission
} from '@/lib/notificationService';
import {
  CreditCard,
  Save,
  CheckCircle2,
  Activity,
  ShieldCheck,
  Clock,
  LogOut,
  BellRing,
  Database
} from 'lucide-react';

export default function UserProfileSection({ onProfileUpdated }) {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const [logs, setLogs] = useState([]);
  const [saved, setSaved] = useState(false);
  const [notifStatus, setNotifStatus] = useState('prompt');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');
  const [paypalEmail, setPaypalEmail] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [holderName, setHolderName] = useState('');
  const [dataSharingOptIn, setDataSharingOptIn] = useState(false);

  useEffect(() => {
    getNotificationPermissionStatus().then(setNotifStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setPhone(profile.phone || '');
    setUpiId(profile.upiId || '');
    setPaypalEmail(profile.paypalEmail || '');
    setAccountNo(profile.bankDetails?.accountNo || '');
    setIfsc(profile.bankDetails?.ifsc || '');
    setHolderName(profile.bankDetails?.holderName || '');
    setDataSharingOptIn(Boolean(profile.dataSharingOptIn));

    if (firebaseUser?.uid) {
      dbService.getUserLogs(firebaseUser.uid).then(setLogs).catch(() => {});
    }
  }, [profile, firebaseUser?.uid]);

  if (!firebaseUser || !profile) return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await dbService.updateSafeProfile(firebaseUser.uid, {
      name,
      phone,
      upiId,
      paypalEmail,
      dataSharingOptIn,
      bankDetails: { accountNo, ifsc, holderName }
    });
    setSaved(true);
    await refreshProfile();
    if (onProfileUpdated) onProfileUpdated();
    setTimeout(() => setSaved(false), 3000);
  };

  const handleEnableNotifications = async () => {
    const status = await allowNotificationsPermission();
    setNotifStatus(status);
    if (status === 'granted') {
      await dbService.updateSafeProfile(firebaseUser.uid, { notificationsEnabled: true });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <div className="glass-card" style={{ padding: '28px', border: '1px solid var(--emerald-primary)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px' }}>
          <div>
            <div className="badge badge-green" style={{ marginBottom: '6px' }}>
              <ShieldCheck size={14} /> Verified Profile &amp; Payout Settings
            </div>
            <h2 style={{ fontSize: '1.5rem', color: '#ffffff' }}>Earner Profile &amp; Permissions</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
              UID: <code>{firebaseUser.uid}</code> | Email: <strong>{profile.email}</strong>
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Active Subscription:</span>
            <div style={{ color: 'var(--emerald-primary)', fontWeight: 800, fontSize: '1rem' }}>
              {profile.subscriptionTier || 'Free Tier'}
            </div>
          </div>
        </div>

        {saved && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.15)',
            border: '1px solid var(--emerald-primary)',
            color: 'var(--emerald-primary)',
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '0.86rem',
            fontWeight: 600
          }}>
            <CheckCircle2 size={18} /> Profile &amp; payout destinations saved securely to Cloud Firestore!
          </div>
        )}

        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="grid-3" style={{ gap: '16px' }}>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>Full Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="form-input" required />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>Mobile Phone</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="form-input" placeholder="+91 98765 43210" />
            </div>
            <div>
              <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>PayPal Payout Email</label>
              <input type="email" value={paypalEmail} onChange={(e) => setPaypalEmail(e.target.value)} className="form-input" placeholder="you@paypal.com" />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '18px' }}>
            <h4 style={{ fontSize: '1rem', color: '#ffffff', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CreditCard size={16} color="var(--cyan-accent)" /> Saved Withdrawal Destinations
            </h4>
            <div className="grid-3" style={{ gap: '16px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>GPay / PhonePe / UPI VPA</label>
                <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} className="form-input" placeholder="name@okhdfcbank / name@ybl" />
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>Bank Account Number</label>
                <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} className="form-input" placeholder="Account Number" />
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px', display: 'block' }}>Bank IFSC Code</label>
                <input type="text" value={ifsc} onChange={(e) => setIfsc(e.target.value)} className="form-input" placeholder="e.g. HDFC0001234" />
              </div>
            </div>
          </div>

          {/* Real Permissions & Upcoming Data Opt-In */}
          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: '18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <strong style={{ color: '#fff', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <BellRing size={15} color="var(--emerald-primary)" /> Push &amp; Local Notifications
                </strong>
                <span style={{ fontSize: '0.72rem', color: notifStatus === 'granted' ? 'var(--emerald-primary)' : 'var(--gold-accent)' }}>
                  {notifStatus.toUpperCase()}
                </span>
              </div>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                Allow system notifications for instant payout updates, rewards, and security alerts.
              </p>
              <button type="button" onClick={handleEnableNotifications} className="btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                {notifStatus === 'granted' ? 'Notifications Allowed' : 'Allow Notification Permission'}
              </button>
            </div>

            <label style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '10px', padding: '14px', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <strong style={{ color: '#fff', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Database size={15} color="var(--cyan-accent)" /> Upcoming Data Feed Revenue Opt-In
                </strong>
                <input
                  type="checkbox"
                  checked={dataSharingOptIn}
                  onChange={(e) => setDataSharingOptIn(e.target.checked)}
                />
              </div>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', margin: 0 }}>
                Earn 70% revenue share when anonymized ISP latency &amp; throughput metrics are sold in upcoming enterprise datasets.
              </p>
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="button" onClick={() => dbService.signOutUser()} className="btn-secondary" style={{ padding: '10px 18px', fontSize: '0.86rem' }}>
              <LogOut size={16} /> Sign Out
            </button>
            <button type="submit" className="btn-primary" style={{ padding: '10px 24px' }}>
              <Save size={16} /> Save Profile to Cloud
            </button>
          </div>
        </form>
      </div>

      {/* Activity & Yield Audit Logs */}
      <div className="glass-card" style={{ padding: '28px' }}>
        <div className="badge badge-cyan" style={{ marginBottom: '6px' }}>
          <Activity size={14} /> Firestore Yield Audit Trail
        </div>
        <h3 style={{ fontSize: '1.3rem', color: '#ffffff', marginBottom: '16px' }}>Verified Activity &amp; Earnings Log</h3>

        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No activity recorded yet. Start at ₹0.00 and watch ads or share bandwidth to generate audit logs.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
            {logs.map((log) => (
              <div key={log.id} style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid var(--glass-border)',
                padding: '12px 16px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '0.82rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span className="badge badge-green" style={{ fontSize: '0.65rem' }}>{log.type}</span>
                  <span style={{ color: '#ffffff' }}>{log.message}</span>
                </div>
                <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Clock size={12} /> {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString() : 'Recent'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
