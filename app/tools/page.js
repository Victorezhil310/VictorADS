'use client';
import { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { TOOLS, TOOL_CATEGORIES } from '@/lib/toolsData';
import { executeTool, TOOL_PLACEHOLDERS } from '@/lib/toolExecutors';
import ImageToPdfTool from '@/components/ImageToPdfTool';
import QrGeneratorTool from '@/components/QrGeneratorTool';
import LinkAnalyzerTool from '@/components/LinkAnalyzerTool';
import {
  Search,
  ArrowRight,
  Copy,
  X,
  Sparkles,
  Play,
  Square,
  RotateCcw
} from 'lucide-react';

export default function ToolsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Utilities');
  const [activeTool, setActiveTool] = useState(null);

  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [copied, setCopied] = useState(false);

  // EMI State
  const [loanAmount, setLoanAmount] = useState(500000);
  const [interestRate, setInterestRate] = useState(8.5);
  const [tenureYears, setTenureYears] = useState(5);

  // Stopwatch / Countdown State
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [cdSeconds, setCdSeconds] = useState(60);
  const [cdRunning, setCdRunning] = useState(false);

  // KeyCode Finder State
  const [lastKey, setLastKey] = useState(null);

  // Base64 Image State
  const [imageB64, setImageB64] = useState('');

  // WiFi / vCard QR Data URL
  const [specialQrUrl, setSpecialQrUrl] = useState('');

  const filteredTools = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return TOOLS.filter((t) => {
      const matchesCat = selectedCategory === 'All Utilities' || t.category === selectedCategory;
      const matchesSearch =
        !q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [searchQuery, selectedCategory]);

  const handleOpenTool = (tool) => {
    setActiveTool(tool);
    setInputText(TOOL_PLACEHOLDERS[tool.id] || '');
    setOutputText('');
    setCopied(false);
    setSwRunning(false);
    setSwMs(0);
    setCdRunning(false);
    setCdSeconds(60);
    setLastKey(null);
    setImageB64('');
    setSpecialQrUrl('');
  };

  useEffect(() => {
    if (!swRunning) return;
    const id = setInterval(() => setSwMs((m) => m + 50), 50);
    return () => clearInterval(id);
  }, [swRunning]);

  useEffect(() => {
    if (!cdRunning || cdSeconds <= 0) {
      if (cdSeconds <= 0) setCdRunning(false);
      return;
    }
    const id = setInterval(() => setCdSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [cdRunning, cdSeconds]);

  useEffect(() => {
    if (activeTool?.id !== 'keycode-finder') return;
    const onKeyDown = (e) => {
      e.preventDefault();
      setLastKey({ key: e.key, code: e.code, keyCode: e.keyCode });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTool?.id]);

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const runSelectedTool = async () => {
    if (!activeTool) return;

    if (activeTool.id === 'wifi-qr-gen') {
      const [ssid = 'MyWiFi', pass = '', enc = 'WPA'] = inputText.split('|').map((s) => s.trim());
      const payload = `WIFI:T:${enc};S:${ssid};P:${pass};;`;
      const url = await QRCode.toDataURL(payload, { width: 260, margin: 2 });
      setSpecialQrUrl(url);
      setOutputText(`Generated WiFi QR Payload:\n${payload}`);
      return;
    }

    if (activeTool.id === 'vcard-qr-gen') {
      const [name = 'VictorADS User', phone = '', email = ''] = inputText.split('|').map((s) => s.trim());
      const payload = `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL:${phone}\nEMAIL:${email}\nEND:VCARD`;
      const url = await QRCode.toDataURL(payload, { width: 260, margin: 2 });
      setSpecialQrUrl(url);
      setOutputText(payload);
      return;
    }

    const res = await executeTool(activeTool.id, inputText);
    setOutputText(res);
  };

  const handleFileToBase64 = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImageB64(String(ev.target?.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const monthlyRate = interestRate / 12 / 100;
  const totalMonths = tenureYears * 12;
  const emi =
    (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, totalMonths)) /
    (Math.pow(1 + monthlyRate, totalMonths) - 1);

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '80px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div className="badge badge-cyan" style={{ marginBottom: '8px' }}>
          <Sparkles size={14} /> {TOOLS.length} Free Browser Utilities
        </div>
        <h1 style={{ fontSize: '2.2rem', color: '#ffffff' }}>Digital &amp; Life Utilities Hub</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '4px' }}>
          Privacy-first browser tools that execute locally on your device without server uploads.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '32px' }}>
        <div style={{ position: 'relative', maxWidth: '600px' }}>
          <Search size={18} color="var(--text-muted)" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            placeholder={`Search ${TOOLS.length} tools by name, description, or keyword...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input"
            style={{ paddingLeft: '44px' }}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                padding: '6px 14px',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                border: selectedCategory === cat ? '1px solid var(--cyan-accent)' : '1px solid var(--glass-border)',
                background: selectedCategory === cat ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255, 255, 255, 0.04)',
                color: selectedCategory === cat ? 'var(--cyan-accent)' : 'var(--text-muted)',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div style={{ fontSize: '0.85rem', color: 'var(--text-dim)', marginBottom: '20px' }}>
        Showing {filteredTools.length} of {TOOLS.length} Free Utilities
      </div>

      <div className="grid-3">
        {filteredTools.map((tool) => (
          <div
            key={tool.id}
            className="glass-card glass-card-interactive"
            onClick={() => handleOpenTool(tool)}
            style={{ padding: '24px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span className="badge badge-green" style={{ fontSize: '0.68rem' }}>{tool.category}</span>
                <Sparkles size={14} color="var(--cyan-accent)" />
              </div>
              <h3 style={{ fontSize: '1.1rem', color: '#ffffff', marginBottom: '8px', lineHeight: '1.3' }}>
                {tool.name}
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '16px' }}>
                {tool.desc}
              </p>
            </div>

            <div style={{ color: 'var(--cyan-accent)', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
              Launch Tool <ArrowRight size={14} />
            </div>
          </div>
        ))}
      </div>

      {activeTool && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}>
            <button
              onClick={() => setActiveTool(null)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer'
              }}
            >
              <X size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <span className="badge badge-cyan">{activeTool.category}</span>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>100% Client-Side</span>
            </div>

            <h2 style={{ fontSize: '1.4rem', color: '#ffffff', marginBottom: '8px' }}>{activeTool.name}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '20px' }}>
              {activeTool.desc}
            </p>

            {activeTool.id === 'img-pdf' ? (
              <ImageToPdfTool />
            ) : activeTool.id === 'qr-gen' || activeTool.id === 'upi-qr-gen' ? (
              <QrGeneratorTool />
            ) : activeTool.id === 'link-analyzer' ? (
              <LinkAnalyzerTool />
            ) : activeTool.id === 'emi-calc' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ fontSize: '0.82rem', color: '#fff' }}>Loan Amount: ₹{loanAmount.toLocaleString()}</label>
                  <input type="range" min="10000" max="5000000" step="10000" value={loanAmount} onChange={(e) => setLoanAmount(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--emerald-primary)' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: '#fff' }}>Interest Rate: {interestRate}%</label>
                  <input type="range" min="1" max="25" step="0.5" value={interestRate} onChange={(e) => setInterestRate(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--cyan-accent)' }} />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', color: '#fff' }}>Tenure: {tenureYears} Years</label>
                  <input type="range" min="1" max="30" value={tenureYears} onChange={(e) => setTenureYears(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--pink-accent)' }} />
                </div>

                <div style={{ background: 'rgba(0, 255, 135, 0.1)', padding: '16px', borderRadius: '10px', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Monthly EMI Payment</div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--emerald-primary)', fontFamily: 'var(--font-heading)' }}>
                    ₹{isNaN(emi) ? '0' : Math.round(emi).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
            ) : activeTool.id === 'stopwatch' ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ fontSize: '2.6rem', fontWeight: 900, fontFamily: 'monospace', color: 'var(--emerald-primary)' }}>
                  {(swMs / 1000).toFixed(2)}s
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  <button type="button" onClick={() => setSwRunning(!swRunning)} className="btn-primary">
                    {swRunning ? <><Square size={16} /> Pause</> : <><Play size={16} /> Start</>}
                  </button>
                  <button type="button" onClick={() => { setSwRunning(false); setSwMs(0); }} className="btn-secondary">
                    <RotateCcw size={16} /> Reset
                  </button>
                </div>
              </div>
            ) : activeTool.id === 'countdown' ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div style={{ fontSize: '2.6rem', fontWeight: 900, fontFamily: 'monospace', color: 'var(--cyan-accent)' }}>
                  {Math.floor(cdSeconds / 60).toString().padStart(2, '0')}:{(cdSeconds % 60).toString().padStart(2, '0')}
                </div>
                <input type="number" min="5" max="3600" value={cdSeconds} onChange={(e) => setCdSeconds(Math.max(0, Number(e.target.value)))} className="form-input" />
                <div style={{ display: 'flex', justifyContent: 'center', gap: '10px' }}>
                  <button type="button" onClick={() => setCdRunning(!cdRunning)} className="btn-primary">
                    {cdRunning ? 'Pause' : 'Start Countdown'}
                  </button>
                  <button type="button" onClick={() => { setCdRunning(false); setCdSeconds(60); }} className="btn-secondary">
                    Reset 60s
                  </button>
                </div>
              </div>
            ) : activeTool.id === 'keycode-finder' ? (
              <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '24px', textAlign: 'center' }}>
                <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>Press any key on your keyboard...</p>
                {lastKey && (
                  <div style={{ fontSize: '1.2rem', color: 'var(--emerald-primary)', fontFamily: 'monospace' }}>
                    key: &quot;{lastKey.key}&quot; | code: {lastKey.code} | keyCode: {lastKey.keyCode}
                  </div>
                )}
              </div>
            ) : activeTool.id === 'base64-image' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <input type="file" accept="image/*" onChange={handleFileToBase64} className="form-input" />
                {imageB64 && (
                  <>
                    <textarea readOnly value={imageB64} rows={5} className="form-textarea" style={{ fontFamily: 'monospace', color: 'var(--cyan-accent)' }} />
                    <button type="button" onClick={() => copyToClipboard(imageB64)} className="btn-primary" style={{ justifyContent: 'center' }}>
                      <Copy size={16} /> {copied ? 'Copied Base64 URI' : 'Copy Base64 Data URI'}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {activeTool.id === 'age-calc' ? (
                  <input
                    type="date"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="form-input"
                  />
                ) : (
                  <textarea
                    placeholder="Enter input text, JSON, or parameters..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    className="form-textarea"
                    rows={4}
                  />
                )}

                <button onClick={runSelectedTool} className="btn-primary" style={{ justifyContent: 'center' }}>
                  Execute {activeTool.name}
                </button>

                {specialQrUrl && (
                  <div style={{ textAlign: 'center', background: '#fff', padding: '12px', borderRadius: '10px', width: 'fit-content', margin: '0 auto' }}>
                    <img src={specialQrUrl} alt="Generated QR" style={{ width: '180px', height: '180px', display: 'block' }} />
                  </div>
                )}

                {outputText && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <span style={{ fontSize: '0.82rem', color: '#fff', fontWeight: 600 }}>Result Output</span>
                      <button onClick={() => copyToClipboard(outputText)} style={{ background: 'transparent', border: 'none', color: 'var(--emerald-primary)', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Copy size={14} /> {copied ? 'Copied' : 'Copy Result'}
                      </button>
                    </div>
                    <textarea
                      readOnly
                      value={outputText}
                      className="form-textarea"
                      rows={6}
                      style={{ background: 'rgba(5, 8, 18, 0.9)', color: 'var(--cyan-accent)', fontFamily: 'monospace' }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
