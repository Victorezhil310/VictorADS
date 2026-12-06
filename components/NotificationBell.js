'use client';

import { useEffect, useState } from 'react';
import { Bell, BellRing, Check, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthContext';
import { dbService } from '@/lib/dbService';
import {
  getNotificationPermissionStatus,
  allowNotificationsPermission
} from '@/lib/notificationService';

export default function NotificationBell() {
  const { firebaseUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [permStatus, setPermStatus] = useState('prompt');
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    getNotificationPermissionStatus().then(setPermStatus).catch(() => {});
  }, []);

  useEffect(() => {
    if (!firebaseUser?.uid) {
      setNotifications([]);
      return;
    }
    const unsub = dbService.subscribeToNotifications(firebaseUser.uid, (list) => {
      setNotifications(list);
    });
    return () => unsub();
  }, [firebaseUser?.uid]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleAllowNotifications = async () => {
    const status = await allowNotificationsPermission();
    setPermStatus(status);
    if (firebaseUser?.uid && status === 'granted') {
      try {
        await dbService.updateSafeProfile(firebaseUser.uid, { notificationsEnabled: true });
      } catch (_) {}
    }
  };

  const handleMarkRead = async (notifId) => {
    if (!firebaseUser?.uid) return;
    try {
      await dbService.markNotificationRead(firebaseUser.uid, notifId);
    } catch (_) {}
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Notifications"
        style={{
          position: 'relative',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid var(--glass-border)',
          borderRadius: '9999px',
          width: '36px',
          height: '36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: permStatus === 'granted' ? 'var(--emerald-primary)' : 'var(--text-muted)',
          cursor: 'pointer'
        }}
      >
        {permStatus === 'granted' ? <BellRing size={16} /> : <Bell size={16} />}
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute',
            top: '-4px',
            right: '-4px',
            background: '#ef4444',
            color: '#fff',
            fontSize: '0.65rem',
            fontWeight: 800,
            borderRadius: '9999px',
            padding: '1px 5px'
          }}>
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="glass-card" style={{
          position: 'absolute',
          right: 0,
          top: '46px',
          width: '320px',
          maxHeight: '400px',
          overflowY: 'auto',
          padding: '16px',
          zIndex: 999,
          border: '1px solid var(--glass-border-glow)',
          background: 'rgba(6, 10, 22, 0.98)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <strong style={{ color: '#fff', fontSize: '0.92rem' }}>Notifications</strong>
            <span style={{ fontSize: '0.7rem', color: permStatus === 'granted' ? 'var(--emerald-primary)' : 'var(--gold-accent)' }}>
              {permStatus === 'granted' ? 'Allowed' : permStatus === 'denied' ? 'Blocked' : 'Permission Needed'}
            </span>
          </div>

          {permStatus !== 'granted' && (
            <button
              type="button"
              onClick={handleAllowNotifications}
              className="btn-primary"
              style={{ width: '100%', justifyContent: 'center', fontSize: '0.78rem', padding: '8px', marginBottom: '12px' }}
            >
              <ShieldCheck size={14} /> Allow Push & Payout Alerts
            </button>
          )}

          {!firebaseUser ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Sign in to view account reward, payout, and subscription alerts.
            </div>
          ) : notifications.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              No notifications yet. Watch ads or request payouts to receive real alerts.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    background: n.read ? 'rgba(255,255,255,0.02)' : 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '8px',
                    padding: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>{n.title}</span>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--emerald-primary)', cursor: 'pointer', fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: '2px' }}
                      >
                        <Check size={12} /> Read
                      </button>
                    )}
                  </div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}>{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
