'use client';
import { useState } from 'react';
import { ShieldCheck, ShieldAlert, Search, Link2, CheckCircle2, Copy, Globe } from 'lucide-react';

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'dclid', 'msclkid', 'mc_cid', 'mc_eid', 'ref', 'igshid'
]);

const RISKY_TLDS = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.zip', '.mov'];
const PHISHING_KEYWORDS = ['login-', 'verify-', 'secure-update', 'signin-', 'wallet-connect', 'free-nitro', 'claim-airdrop'];

export default function LinkAnalyzerTool() {
  const [urlInput, setUrlInput] = useState('https://victorads.vercel.app');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleAuditLink = async (e) => {
    e.preventDefault();
    if (!urlInput) return;
    setAnalyzing(true);
    setResult(null);

    try {
      const parsed = new URL(urlInput.trim());
      const hostname = parsed.hostname.toLowerCase();
      const isHttps = parsed.protocol === 'https:';
      const isIpHost = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(':');
      const isPunycode = hostname.includes('xn--');
      const hasRiskyTld = RISKY_TLDS.some((tld) => hostname.endsWith(tld));
      const hasPhishKeyword = PHISHING_KEYWORDS.some((kw) => urlInput.toLowerCase().includes(kw));
      const hasUserInfo = Boolean(parsed.username || parsed.password);
      const subdomainDepth = hostname.split('.').length - 2;

      const flags = [];
      let score = 100;
      if (!isHttps) { score -= 45; flags.push('Unencrypted HTTP protocol'); }
      if (isIpHost) { score -= 25; flags.push('Direct IP address instead of domain name'); }
      if (isPunycode) { score -= 25; flags.push('Punycode/IDN homograph domain'); }
      if (hasRiskyTld) { score -= 15; flags.push('High-abuse TLD'); }
      if (hasPhishKeyword) { score -= 25; flags.push('Suspicious phishing keyword pattern'); }
      if (hasUserInfo) { score -= 30; flags.push('Embedded credentials (@) in URL'); }
      if (subdomainDepth > 2) { score -= 10; flags.push(`Deep subdomain chain (${subdomainDepth} levels)`); }

      // Strip tracking parameters to produce a clean sanitized URL
      const cleaned = new URL(parsed.toString());
      let removedTrackers = 0;
      for (const key of [...cleaned.searchParams.keys()]) {
        if (TRACKING_PARAMS.has(key.toLowerCase())) {
          cleaned.searchParams.delete(key);
          removedTrackers++;
        }
      }

      // Real public DNS-over-HTTPS resolution via Google Public DNS
      let dnsStatus = 'Not Checked';
      let resolvedIps = [];
      if (!isIpHost && hostname !== 'localhost') {
        try {
          const dnsRes = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`);
          const dnsJson = await dnsRes.json();
          if (dnsJson.Status === 0 && Array.isArray(dnsJson.Answer) && dnsJson.Answer.length > 0) {
            resolvedIps = dnsJson.Answer.filter((a) => a.type === 1).map((a) => a.data).slice(0, 3);
            dnsStatus = resolvedIps.length > 0 ? `Resolved (${resolvedIps.join(', ')})` : 'DNS Active (No A record)';
          } else if (dnsJson.Status === 3) {
            dnsStatus = 'NXDOMAIN (Domain does not exist)';
            score -= 30;
            flags.push('Domain does not resolve in public DNS');
          } else {
            dnsStatus = `DNS Status ${dnsJson.Status}`;
          }
        } catch (_) {
          dnsStatus = 'DNS lookup unavailable offline';
        }
      } else if (isIpHost) {
        dnsStatus = `Direct IP (${hostname})`;
      }

      const finalScore = Math.max(0, Math.min(100, score));
      setResult({
        domain: hostname,
        protocol: parsed.protocol.replace(':', '').toUpperCase(),
        isHttps,
        safetyScore: finalScore,
        riskLevel: finalScore >= 80 ? 'Low Risk' : finalScore >= 50 ? 'Medium Risk' : 'High Threat Risk',
        dnsStatus,
        flags,
        removedTrackers,
        cleanUrl: cleaned.toString()
      });
    } catch (_) {
      setResult({
        domain: urlInput,
        protocol: 'INVALID',
        isHttps: false,
        safetyScore: 0,
        riskLevel: 'Invalid URL',
        dnsStatus: 'Malformed URL syntax',
        flags: ['Enter a full URL including https:// or http://'],
        removedTrackers: 0,
        cleanUrl: urlInput
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const copyCleanUrl = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.cleanUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-card" style={{ padding: '28px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <div style={{
          width: '42px',
          height: '42px',
          borderRadius: '12px',
          background: 'rgba(240, 147, 251, 0.12)',
          border: '1px solid rgba(240, 147, 251, 0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--neon-pink)'
        }}>
          <ShieldCheck size={22} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.3rem', color: '#ffffff' }}>Smart Link Safe-Analyzer</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Real URL heuristic audit, live DNS-over-HTTPS resolution, and tracking parameter stripper.
          </p>
        </div>
      </div>

      <form onSubmit={handleAuditLink} style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <input
          type="url"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          className="form-input"
          placeholder="https://example.com"
          required
        />
        <button type="submit" className="btn-primary" disabled={analyzing} style={{ flexShrink: 0 }}>
          <Search size={18} /> {analyzing ? 'Auditing...' : 'Analyze URL'}
        </button>
      </form>

      {result && (
        <div style={{
          background: 'rgba(10, 15, 30, 0.8)',
          border: `1px solid ${result.safetyScore >= 80 ? 'rgba(0, 255, 135, 0.3)' : 'rgba(255, 77, 77, 0.3)'}`,
          borderRadius: '12px',
          padding: '20px',
          animation: 'fadeIn 0.3s ease'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {result.safetyScore >= 80 ? <ShieldCheck size={22} color="var(--emerald-primary)" /> : <ShieldAlert size={22} color="#ff4d4d" />}
              <span style={{ fontSize: '1.1rem', fontWeight: 700, color: '#ffffff' }}>{result.domain}</span>
            </div>
            <div className={`badge ${result.safetyScore >= 80 ? 'badge-green' : 'badge-gold'}`}>
              {result.riskLevel} ({result.safetyScore}/100)
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', fontSize: '0.82rem', marginBottom: '16px' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
              <span style={{ color: 'var(--text-muted)', display: 'block' }}>Transport Protocol</span>
              <strong style={{ color: result.isHttps ? 'var(--emerald-primary)' : '#ff4d4d' }}>
                {result.isHttps ? 'HTTPS Encrypted' : `${result.protocol} (Unencrypted)`}
              </strong>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
              <span style={{ color: 'var(--text-muted)', display: 'block' }}><Globe size={12} style={{ display: 'inline' }} /> Live DNS Resolution</span>
              <strong style={{ color: '#ffffff' }}>{result.dnsStatus}</strong>
            </div>
          </div>

          {result.flags.length > 0 && (
            <div style={{ background: 'rgba(255,77,77,0.08)', border: '1px solid rgba(255,77,77,0.25)', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px', fontSize: '0.8rem', color: '#fca5a5' }}>
              <strong>Security Findings:</strong> {result.flags.join(' • ')}
            </div>
          )}

          <div style={{
            background: 'rgba(0, 242, 254, 0.08)',
            border: '1px solid rgba(0, 242, 254, 0.25)',
            borderRadius: '8px',
            padding: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
              <Link2 size={16} color="var(--cyan-accent)" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: '0.82rem', color: 'var(--cyan-accent)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Tracker-Free URL ({result.removedTrackers} removed): {result.cleanUrl}
              </span>
            </div>
            <button
              onClick={copyCleanUrl}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                fontSize: '0.8rem',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                flexShrink: 0
              }}
            >
              {copied ? <CheckCircle2 size={16} color="var(--emerald-primary)" /> : <Copy size={16} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
