'use client';
import { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { dbService } from '@/lib/dbService';
import { Radio, Zap, ShieldCheck, AlertCircle, Signal, Cpu } from 'lucide-react';

export default function BandwidthSimulator({ onBalanceUpdated }) {
  const { profile } = useAuth();
  const [active, setActive] = useState(false);

  const [effectiveType, setEffectiveType] = useState('4g');
  const [downlinkMbps, setDownlinkMbps] = useState(10);
  const [rttMs, setRttMs] = useState(25);
  const [realKbps, setRealKbps] = useState(0);

  const [sessionKB, setSessionKB] = useState(0);
  const [sessionEarned, setSessionEarned] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'connection' in navigator) {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn) {
        setEffectiveType(conn.effectiveType || '4g');
        setDownlinkMbps(conn.downlink || 10);
        setRttMs(conn.rtt || 25);
        const updateConnectionInfo = () => {
          setEffectiveType(conn.effectiveType || '4g');
          setDownlinkMbps(conn.downlink || 10);
          setRttMs(conn.rtt || 25);
        };
        conn.addEventListener('change', updateConnectionInfo);
        return () => conn.removeEventListener('change', updateConnectionInfo);
      }
    }
  }, []);

  useEffect(() => {
    let interval;
    let isCancelled = false;

    const runHeartbeat = async () => {
      const startTime = performance.now();
      let measuredKbps = 0;
      let bytesTransferred = 0;
      try {
        const res = await fetch('/manifest.json?probe=' + Date.now(), { cache: 'no-store' });
        const blob = await res.blob();
        const endTime = performance.now();
        const durationSec = Math.max(0.05, (endTime - startTime) / 1000);
        bytesTransferred = blob.size || 1024;
        const rawKbps = Math.round((bytesTransferred / 1024) / durationSec);
        measuredKbps = Math.min(2000, Math.max(32, rawKbps));
      } catch (_) {
        measuredKbps = 48;
      }

      if (isCancelled) return;
      setRealKbps(measuredKbps);

      // 10-second heartbeat slice capped below server 25 MB/tick safety guard
      const kbTransferred = Math.round(measuredKbps * 2.5);
      const mbTransferred = Math.min(20, Math.round((kbTransferred / 1024) * 10000) / 10000);

      try {
        if (mbTransferred > 0) {
          const res = await dbService.recordBandwidthYield(mbTransferred);
          if (!isCancelled) {
            setSessionKB((prev) => prev + kbTransferred);
            setSessionEarned((prev) => prev + Number(res.customerShare || 0));
            if (onBalanceUpdated) onBalanceUpdated();
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setActive(false);
          setErrorMsg(err.message || 'Server verification required or daily 10 GB cap reached.');
        }
      }
    };

    if (active) {
      interval = setInterval(runHeartbeat, 10000);
    } else {
      setRealKbps(0);
    }

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [active, onBalanceUpdated]);

  const sessionMB = (sessionKB / 1024).toFixed(3);
  const todayGB = profile ? (Number(profile.todaySharedMB || 0) / 1024).toFixed(3) : '0.000';
  const dailyCapGB = profile ? (Number(profile.dailyCapMB || 10240) / 1024).toFixed(0) : '10';
  const percentUsed = profile ? Math.min(100, (Number(profile.todaySharedMB || 0) / (profile.dailyCapMB || 10240)) * 100) : 0;

  return (
    <div className="glass-card" style={{ padding: '28px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '46px',
            height: '46px',
            borderRadius: '14px',
            background: active ? 'rgba(0, 255, 135, 0.15)' : 'rgba(255, 255, 255, 0.05)',
            border: active ? '1px solid var(--emerald-primary)' : '1px solid var(--glass-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: active ? 'var(--emerald-primary)' : 'var(--text-muted)'
          }}>
            <Signal size={24} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '1.3rem', color: '#ffffff' }}>Device Bandwidth Node</h3>
              <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>
                {effectiveType.toUpperCase()} ({downlinkMbps} Mbps | {rttMs}ms)
              </span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '2px' }}>
              Server-verified throughput share: ₹0.035/MB net (₹35.84/GB, 70% Earner Split, 10 GB/day cap)
            </p>
          </div>
        </div>

        <button
          onClick={() => { setErrorMsg(''); setActive(!active); }}
          className={active ? 'btn-green' : 'btn-primary'}
          style={{ padding: '12px 24px', fontSize: '0.92rem' }}
        >
          <Radio size={18} />
          {active ? 'Stop Sharing (Node Active)' : 'Start Sharing'}
        </button>
      </div>

      {errorMsg && (
        <div style={{
          background: 'rgba(255, 77, 77, 0.12)',
          border: '1px solid rgba(255, 77, 77, 0.3)',
          padding: '12px',
          borderRadius: '10px',
          color: '#ff4d4d',
          fontSize: '0.82rem',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <AlertCircle size={16} /> {errorMsg}
        </div>
      )}

      <div style={{
        background: 'rgba(5, 8, 18, 0.8)',
        border: '1px solid var(--glass-border-glow)',
        borderRadius: '16px',
        padding: '20px',
        marginBottom: '20px',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '16px',
        alignItems: 'center'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Measured Rate</div>
          <div style={{ fontSize: '2.4rem', fontWeight: 900, color: active ? 'var(--emerald-primary)' : 'var(--text-muted)', fontFamily: 'var(--font-heading)' }}>
            {realKbps} <span style={{ fontSize: '1rem', fontWeight: 400 }}>KB/s</span>
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Cpu size={14} color="var(--cyan-accent)" /> Session Volume
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--cyan-accent)' }}>
            {sessionKB.toLocaleString()} KB <span style={{ fontSize: '0.8rem', fontWeight: 400 }}>({sessionMB} MB)</span>
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '14px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Zap size={14} color="var(--pink-accent)" /> Session Credit (70%)
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--pink-accent)' }}>
            +₹{sessionEarned.toFixed(4)}
          </div>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
          <span>Today&apos;s Shared Volume: <strong>{todayGB} GB</strong></span>
          <span>Daily Max Cap: <strong>{dailyCapGB} GB Max</strong></span>
        </div>
        <div style={{ height: '8px', width: '100%', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${percentUsed}%`, background: 'linear-gradient(90deg, #06b6d4 0%, #10b981 100%)', transition: 'width 0.5s ease' }} />
        </div>
      </div>

      <div style={{ marginTop: '14px', fontSize: '0.76rem', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '6px' }}>
        <ShieldCheck size={14} color="var(--emerald-primary)" />
        Server-enforced 10 GB daily cap, 10s heartbeat cadence &amp; atomic Firestore ledger active.
      </div>
    </div>
  );
}
