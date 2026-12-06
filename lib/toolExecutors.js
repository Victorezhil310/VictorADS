import { jsPDF } from 'jspdf';

const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  ' ': '/'
};

export const TOOL_PLACEHOLDERS = {
  'word-count': 'Paste your article or essay here...',
  'pdf-page-count': 'Paste document text to estimate A4 pages and size...',
  'line-count': 'Paste multi-line text...',
  'readability-score': 'Paste a paragraph to compute Flesch-Kincaid Grade Level...',
  'text-pdf': 'Type or paste notes to download as a formatted A4 PDF...',
  'color-picker': '#10b981 (or rgb(16, 185, 129))',
  'glassmorphism-gen': 'blur=16, opacity=0.12 (optional CSS params)',
  'gradient-gen': '#10b981, #06b6d4, 135deg',
  'aspect-ratio': '1920 x 1080',
  'box-shadow-gen': '0 10 30 rgba(16,185,129,0.35)',
  'image-resizer': '1920 x 1080 -> 1280',
  'svg-path': '<svg viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg>',
  'wifi-qr-gen': 'MyWiFiName | MyPassword | WPA',
  'vcard-qr-gen': 'Full Name | +919876543210 | you@example.com',
  'barcode-gen': 'VICTORADS-120',
  'pass-gen': '16 (desired length 8-64)',
  'base64-tool': 'Enter plain text to encode, or prefix decode:SGVsbG8= to decode',
  'url-encoder': 'https://example.com/search?q=hello world&ref=victorads',
  'hash-gen': 'Enter text to compute real WebCrypto SHA-1, SHA-256, SHA-512 hashes...',
  'html-entity': '<script>alert("xss")</script>',
  'ssl-checker': 'https://victorads.vercel.app',
  'jwt-decoder': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IlZpY3RvckFEUyJ9.signature',
  'json-format': '{"platform":"VictorADS","version":"1.2.0","live":true}',
  'markdown-live': '# VictorADS\n- **Privacy-first** browser tools\n- `Server-verified` ledger',
  'css-minify': 'body {\n  color: #fff;\n  /* comment */\n  margin: 0px;\n}',
  'js-beautify': 'function earn(a,b){if(a>0){return a+b;}return 0;}',
  'regex-tester': 'pattern: ^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$\ntext: user@victorads.com',
  'sip-calc': 'monthly=5000, rate=12, years=10',
  'simple-interest': 'principal=100000, rate=8, years=5',
  'discount-calc': 'price=1999, discount=20, gst=18',
  'profit-margin': 'cost=450, revenue=750',
  'currency-converter': '100 USD to INR',
  'tip-calculator': 'bill=2400, tip=10, people=4',
  'bmi-calc': 'weight=70, heightCm=175',
  'percentage-calc': 'from=250, to=350',
  'random-number': '1 - 1000',
  'prime-check': '997',
  'calorie-calc': 'weight=70, heightCm=175, age=26, sex=male, activity=1.55',
  'case-converter': 'hello world from victorAds platform',
  'lorem-gen': '3 (number of paragraphs)',
  'reverse-text': 'VictorADS Browser Utilities',
  'remove-duplicates': 'apple\nbanana\napple\norange',
  'binary-text': 'VictorADS',
  'morse-code': 'SOS VICTORADS',
  'slug-gen': 'VictorADS v1.2.0 Watch & Earn Guide!',
  'find-replace': 'find: old | replace: new\ntext: This old platform replaces old tools.',
  'length-conv': '5 km',
  'weight-conv': '75 kg',
  'temp-conv': '37 C',
  'speed-conv': '100 kmh',
  'data-conv': '10 GB',
  'rate-conv': '50 Mbps',
  'time-conv': '3600 s'
};

function parseKeyValues(raw, defaults) {
  const out = { ...defaults };
  const matches = raw.matchAll(/([a-zA-Z]+)\s*[:=]\s*([^\s,;]+)/g);
  for (const m of matches) {
    const k = m[1].toLowerCase();
    const num = Number(m[2]);
    out[k] = Number.isFinite(num) ? num : m[2];
  }
  const nums = raw.match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
  return { map: out, nums };
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

async function shaHex(alg, text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest(alg, data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function executeTool(type, rawInput = '') {
  const input = String(rawInput || '');
  const trimmed = input.trim();

  switch (type) {
    case 'word-count': {
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      const chars = input.length;
      const noSpace = input.replace(/\s/g, '').length;
      const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim()).length : 0;
      return `Words: ${words}\nCharacters (with spaces): ${chars}\nCharacters (no spaces): ${noSpace}\nSentences: ${sentences}\nEstimated Read Time: ${Math.max(1, Math.ceil(words / 200))} min`;
    }

    case 'pdf-page-count': {
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      const pages = Math.max(1, Math.ceil(words / 450));
      const estKb = Math.max(4, Math.round(pages * 3.2 + input.length / 1024));
      return `Words: ${words}\nEstimated A4 Pages (~450 words/page): ${pages}\nEstimated PDF Size: ~${estKb} KB`;
    }

    case 'line-count': {
      const lines = input ? input.split(/\r?\n/) : [];
      const nonEmpty = lines.filter((l) => l.trim().length > 0).length;
      const paragraphs = trimmed ? trimmed.split(/\r?\n\s*\r?\n/).length : 0;
      return `Total Lines: ${lines.length}\nNon-Empty Lines: ${nonEmpty}\nEmpty Lines: ${lines.length - nonEmpty}\nParagraph Blocks: ${paragraphs}`;
    }

    case 'readability-score': {
      const words = trimmed ? trimmed.split(/\s+/) : [];
      const sentences = Math.max(1, trimmed.split(/[.!?]+/).filter((s) => s.trim()).length);
      const syllables = words.reduce((acc, w) => {
        const clean = w.toLowerCase().replace(/[^a-z]/g, '');
        const matches = clean.match(/[aeiouy]{1,2}/g);
        return acc + Math.max(1, matches ? matches.length : 1);
      }, 0);
      const wCount = Math.max(1, words.length);
      const fleschEase = 206.835 - 1.015 * (wCount / sentences) - 84.6 * (syllables / wCount);
      const grade = 0.39 * (wCount / sentences) + 11.8 * (syllables / wCount) - 15.59;
      return `Words: ${words.length} | Sentences: ${sentences} | Syllables: ${syllables}\nFlesch Reading Ease: ${fleschEase.toFixed(1)} / 100\nFlesch-Kincaid Grade Level: ${Math.max(1, grade).toFixed(1)}`;
    }

    case 'text-pdf': {
      const content = trimmed || 'VictorADS Note Document';
      const pdf = new jsPDF('p', 'mm', 'a4');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(12);
      const lines = pdf.splitTextToSize(content, 180);
      pdf.text(lines, 15, 20);
      pdf.save(`VictorADS_Notes_${Date.now()}.pdf`);
      return `Generated and downloaded A4 PDF (${lines.length} wrapped lines).`;
    }

    case 'color-picker': {
      let hex = trimmed.startsWith('#') ? trimmed : '#10b981';
      if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        const max = Math.max(r, g, b) / 255;
        const min = Math.min(r, g, b) / 255;
        const l = (max + min) / 2;
        const d = max - min;
        const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
        let h = 0;
        if (d !== 0) {
          if (max === r / 255) h = ((g / 255 - b / 255) / d) % 6;
          else if (max === g / 255) h = (b / 255 - r / 255) / d + 2;
          else h = (r / 255 - g / 255) / d + 4;
          h = Math.round(h * 60);
          if (h < 0) h += 360;
        }
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        return `HEX: ${hex.toUpperCase()}\nRGB: rgb(${r}, ${g}, ${b})\nHSL: hsl(${h}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)\nBest Text Contrast: ${lum > 0.5 ? '#000000 (Dark Text)' : '#FFFFFF (White Text)'}`;
      }
      return 'Enter a 6-digit HEX color like #10b981.';
    }

    case 'glassmorphism-gen': {
      const { map } = parseKeyValues(trimmed, { blur: 16, opacity: 0.12 });
      return `background: rgba(255, 255, 255, ${map.opacity});\nbackdrop-filter: blur(${map.blur}px);\n-webkit-backdrop-filter: blur(${map.blur}px);\nborder: 1px solid rgba(255, 255, 255, 0.18);\nborder-radius: 16px;`;
    }

    case 'gradient-gen': {
      const parts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      const c1 = parts[0] || '#10b981';
      const c2 = parts[1] || '#06b6d4';
      const deg = parts[2] || '135deg';
      return `background: linear-gradient(${deg}, ${c1} 0%, ${c2} 100%);`;
    }

    case 'aspect-ratio': {
      const nums = trimmed.match(/\d+/g)?.map(Number) || [];
      if (nums.length < 2 || nums[1] === 0) return 'Enter dimensions like: 1920 x 1080';
      const d = gcd(nums[0], nums[1]);
      return `Dimensions: ${nums[0]} x ${nums[1]}\nAspect Ratio: ${nums[0] / d}:${nums[1] / d}\nDecimal Ratio: ${(nums[0] / nums[1]).toFixed(4)}`;
    }

    case 'box-shadow-gen': {
      const nums = trimmed.match(/-?\d+/g)?.map(Number) || [0, 12, 30, 0];
      return `box-shadow: ${nums[0] ?? 0}px ${nums[1] ?? 12}px ${nums[2] ?? 30}px ${nums[3] ?? 0}px rgba(16, 185, 129, 0.35);`;
    }

    case 'image-resizer': {
      const nums = trimmed.match(/\d+/g)?.map(Number) || [];
      if (nums.length < 3) return 'Enter: originalWidth x originalHeight -> targetWidth (e.g. 1920 x 1080 -> 1280)';
      const targetH = Math.round((nums[1] * nums[2]) / nums[0]);
      return `Original: ${nums[0]} x ${nums[1]}\nTarget Scaled: ${nums[2]} x ${targetH}`;
    }

    case 'svg-path': {
      const paths = (trimmed.match(/<path[^>]*>/gi) || []).length;
      const viewBox = trimmed.match(/viewBox=["']([^"']+)["']/i)?.[1] || 'none';
      return `SVG Validation: ${trimmed.includes('<svg') ? 'Valid <svg> tag found' : 'Missing <svg> root'}\nviewBox: ${viewBox}\n<path> elements: ${paths}`;
    }

    case 'barcode-gen': {
      const val = trimmed || 'VICTORADS-120';
      const codes = val.split('').map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
      return `Encoded Code Data (${val}):\nBinary Bars: ${codes}`;
    }

    case 'pass-gen': {
      const len = Math.min(64, Math.max(8, parseInt(trimmed, 10) || 16));
      const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+';
      const arr = new Uint32Array(len);
      crypto.getRandomValues(arr);
      return Array.from(arr, (x) => charset[x % charset.length]).join('');
    }

    case 'base64-tool': {
      try {
        if (trimmed.toLowerCase().startsWith('decode:')) {
          const payload = trimmed.slice(7).trim();
          return decodeURIComponent(escape(atob(payload)));
        }
        return btoa(unescape(encodeURIComponent(input)));
      } catch (_) {
        return 'Error: Invalid Base64 input.';
      }
    }

    case 'url-encoder': {
      try {
        if (trimmed.toLowerCase().startsWith('decode:')) {
          return decodeURIComponent(trimmed.slice(7).trim());
        }
        return `Encoded:\n${encodeURIComponent(input)}\n\nDecoded:\n${decodeURIComponent(input)}`;
      } catch (_) {
        return `Encoded:\n${encodeURIComponent(input)}`;
      }
    }

    case 'hash-gen': {
      const [sha1, sha256, sha384, sha512] = await Promise.all([
        shaHex('SHA-1', input),
        shaHex('SHA-256', input),
        shaHex('SHA-384', input),
        shaHex('SHA-512', input)
      ]);
      return `SHA-256:\n${sha256}\n\nSHA-512:\n${sha512}\n\nSHA-384:\n${sha384}\n\nSHA-1:\n${sha1}`;
    }

    case 'html-entity': {
      return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    case 'ssl-checker': {
      try {
        const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
        const dnsRes = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(u.hostname)}&type=A`);
        const dnsJson = await dnsRes.json();
        const ips = (dnsJson.Answer || []).filter((a) => a.type === 1).map((a) => a.data).join(', ');
        return `Host: ${u.hostname}\nScheme: ${u.protocol.toUpperCase()}\nHTTPS Enabled: ${u.protocol === 'https:' ? 'Yes' : 'No'}\nDNS Status: ${dnsJson.Status === 0 ? 'Active' : `Code ${dnsJson.Status}`}\nResolved IPs: ${ips || 'None'}`;
      } catch (_) {
        return 'Enter a valid domain or URL (e.g. https://victorads.vercel.app).';
      }
    }

    case 'jwt-decoder': {
      const parts = trimmed.split('.');
      if (parts.length < 2) return 'Invalid JWT format. Expected header.payload.signature';
      try {
        const dec = (s) => JSON.stringify(JSON.parse(atob(s.replace(/-/g, '+').replace(/_/g, '/'))), null, 2);
        return `HEADER:\n${dec(parts[0])}\n\nPAYLOAD:\n${dec(parts[1])}\n\nSIGNATURE PRESENT: ${Boolean(parts[2])}`;
      } catch (_) {
        return 'Error decoding Base64URL JWT segments.';
      }
    }

    case 'json-format': {
      try {
        return JSON.stringify(JSON.parse(input), null, 2);
      } catch (e) {
        return `JSON Syntax Error: ${e.message}`;
      }
    }

    case 'markdown-live': {
      return input
        .replace(/^### (.*$)/gim, '<h3>$1</h3>')
        .replace(/^## (.*$)/gim, '<h2>$1</h2>')
        .replace(/^# (.*$)/gim, '<h1>$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/`(.*?)`/g, '<code>$1</code>')
        .replace(/^- (.*$)/gim, '<li>$1</li>');
    }

    case 'css-minify': {
      return input
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*([{}:;,])\s*/g, '$1')
        .replace(/;}/g, '}')
        .trim();
    }

    case 'js-beautify': {
      let indent = 0;
      return input
        .replace(/\s+/g, ' ')
        .replace(/([{};])/g, '$1\n')
        .split('\n')
        .map((line) => {
          const l = line.trim();
          if (!l) return '';
          if (l.startsWith('}')) indent = Math.max(0, indent - 1);
          const formatted = '  '.repeat(indent) + l;
          if (l.endsWith('{')) indent++;
          return formatted;
        })
        .filter(Boolean)
        .join('\n');
    }

    case 'regex-tester': {
      const patternLine = trimmed.match(/pattern\s*:\s*(.+)/i)?.[1] || trimmed.split('\n')[0] || '';
      const textLine = trimmed.match(/text\s*:\s*([\s\S]+)/i)?.[1] || trimmed.split('\n').slice(1).join('\n');
      try {
        const re = new RegExp(patternLine.trim(), 'g');
        const matches = [...textLine.matchAll(re)].map((m) => m[0]);
        return `Pattern: /${patternLine.trim()}/g\nMatches Found: ${matches.length}\nValues: ${matches.length ? matches.join(', ') : 'No matches'}`;
      } catch (e) {
        return `Invalid RegExp: ${e.message}`;
      }
    }

    case 'sip-calc': {
      const { map, nums } = parseKeyValues(trimmed, { monthly: numsFallback(trimmed, 0, 5000), rate: numsFallback(trimmed, 1, 12), years: numsFallback(trimmed, 2, 10) });
      const p = Number(map.monthly || nums[0] || 5000);
      const r = Number(map.rate || nums[1] || 12) / 12 / 100;
      const n = Number(map.years || nums[2] || 10) * 12;
      const fv = p * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
      const invested = p * n;
      return `Monthly SIP: ₹${p.toLocaleString('en-IN')}\nTotal Invested: ₹${invested.toLocaleString('en-IN')}\nEstimated Returns: ₹${Math.round(fv - invested).toLocaleString('en-IN')}\nTotal Maturity Value: ₹${Math.round(fv).toLocaleString('en-IN')}`;
    }

    case 'simple-interest': {
      const { map, nums } = parseKeyValues(trimmed, { principal: 100000, rate: 8, years: 5 });
      const p = Number(map.principal ?? nums[0] ?? 100000);
      const r = Number(map.rate ?? nums[1] ?? 8);
      const t = Number(map.years ?? nums[2] ?? 5);
      const si = (p * r * t) / 100;
      const ci = p * Math.pow(1 + r / 100, t) - p;
      return `Principal: ₹${p.toLocaleString('en-IN')} | Rate: ${r}% | Years: ${t}\nSimple Interest: ₹${si.toFixed(2)} (Total: ₹${(p + si).toFixed(2)})\nCompound Interest (Annual): ₹${ci.toFixed(2)} (Total: ₹${(p + ci).toFixed(2)})`;
    }

    case 'discount-calc': {
      const { map, nums } = parseKeyValues(trimmed, { price: 1000, discount: 10, gst: 18 });
      const price = Number(map.price ?? nums[0] ?? 1000);
      const disc = Number(map.discount ?? nums[1] ?? 10);
      const gst = Number(map.gst ?? nums[2] ?? 18);
      const afterDisc = price * (1 - disc / 100);
      const taxAmt = afterDisc * (gst / 100);
      return `Original Price: ₹${price.toFixed(2)}\nDiscount (${disc}%): -₹${(price - afterDisc).toFixed(2)}\nGST (${gst}%): +₹${taxAmt.toFixed(2)}\nFinal Payable: ₹${(afterDisc + taxAmt).toFixed(2)}`;
    }

    case 'profit-margin': {
      const { map, nums } = parseKeyValues(trimmed, { cost: 450, revenue: 750 });
      const cost = Number(map.cost ?? nums[0] ?? 450);
      const rev = Number(map.revenue ?? nums[1] ?? 750);
      const profit = rev - cost;
      const margin = rev > 0 ? (profit / rev) * 100 : 0;
      const markup = cost > 0 ? (profit / cost) * 100 : 0;
      return `Gross Profit: ₹${profit.toFixed(2)}\nGross Margin: ${margin.toFixed(2)}%\nMarkup: ${markup.toFixed(2)}%`;
    }

    case 'currency-converter': {
      const rates = { USD: 1, INR: 84.5, EUR: 0.92, GBP: 0.79, AED: 3.67 };
      const m = trimmed.match(/([\d.]+)\s*([a-zA-Z]{3})\s*(?:to|in)?\s*([a-zA-Z]{3})?/i);
      const amt = Number(m?.[1] || 100);
      const from = (m?.[2] || 'USD').toUpperCase();
      const to = (m?.[3] || 'INR').toUpperCase();
      if (!rates[from] || !rates[to]) return 'Supported currencies: USD, INR, EUR, GBP, AED (e.g. 100 USD to INR)';
      const converted = (amt / rates[from]) * rates[to];
      return `${amt} ${from} ≈ ${converted.toFixed(2)} ${to} (Indicative Reference Rates)`;
    }

    case 'tip-calculator': {
      const { map, nums } = parseKeyValues(trimmed, { bill: 2000, tip: 10, people: 2 });
      const bill = Number(map.bill ?? nums[0] ?? 2000);
      const tip = Number(map.tip ?? nums[1] ?? 10);
      const people = Math.max(1, Number(map.people ?? nums[2] ?? 2));
      const tipAmt = bill * (tip / 100);
      const total = bill + tipAmt;
      return `Tip (${tip}%): ₹${tipAmt.toFixed(2)}\nTotal Bill: ₹${total.toFixed(2)}\nPer Person (${people}): ₹${(total / people).toFixed(2)}`;
    }

    case 'age-calc': {
      const birth = new Date(trimmed);
      if (isNaN(birth.getTime())) return 'Select a valid birth date.';
      const now = new Date();
      let years = now.getFullYear() - birth.getFullYear();
      let months = now.getMonth() - birth.getMonth();
      let days = now.getDate() - birth.getDate();
      if (days < 0) { months--; days += 30; }
      if (months < 0) { years--; months += 12; }
      const totalDays = Math.floor((now - birth) / 86400000);
      return `Exact Age: ${years} Years, ${months} Months, ${days} Days\nTotal Days Lived: ${totalDays.toLocaleString()}`;
    }

    case 'bmi-calc': {
      const { map, nums } = parseKeyValues(trimmed, { weight: 70, heightcm: 175 });
      const w = Number(map.weight ?? nums[0] ?? 70);
      const hCm = Number(map.heightcm ?? map.height ?? nums[1] ?? 175);
      const hM = hCm / 100;
      const bmi = w / (hM * hM);
      const cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal Weight' : bmi < 30 ? 'Overweight' : 'Obese';
      return `BMI: ${bmi.toFixed(2)} (${cat})\nHealthy Weight Range for ${hCm} cm: ${(18.5 * hM * hM).toFixed(1)} kg - ${(24.9 * hM * hM).toFixed(1)} kg`;
    }

    case 'percentage-calc': {
      const { map, nums } = parseKeyValues(trimmed, { from: 100, to: 150 });
      const from = Number(map.from ?? nums[0] ?? 100);
      const to = Number(map.to ?? nums[1] ?? 150);
      const pct = from !== 0 ? ((to - from) / from) * 100 : 0;
      return `Change: ${(to - from).toFixed(2)}\nPercentage Change: ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
    }

    case 'random-number': {
      const nums = trimmed.match(/-?\d+/g)?.map(Number) || [1, 1000];
      const min = Math.min(nums[0] ?? 1, nums[1] ?? 1000);
      const max = Math.max(nums[0] ?? 1, nums[1] ?? 1000);
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      const val = min + (arr[0] % (max - min + 1));
      return `Cryptographic Random Integer [${min}..${max}]: ${val}`;
    }

    case 'prime-check': {
      const n = parseInt(trimmed, 10);
      if (!Number.isFinite(n) || n < 2) return `${trimmed || 'Input'} is NOT a prime number.`;
      for (let i = 2; i * i <= n; i++) {
        if (n % i === 0) return `${n} is COMPOSITE (divisible by ${i}).`;
      }
      return `${n} is a PRIME number.`;
    }

    case 'calorie-calc': {
      const { map, nums } = parseKeyValues(trimmed, { weight: 70, heightcm: 175, age: 26, sex: 'male', activity: 1.55 });
      const w = Number(map.weight ?? nums[0] ?? 70);
      const h = Number(map.heightcm ?? nums[1] ?? 175);
      const a = Number(map.age ?? nums[2] ?? 26);
      const isFemale = String(map.sex || '').toLowerCase().startsWith('f');
      const act = Number(map.activity ?? 1.55);
      const bmr = 10 * w + 6.25 * h - 5 * a + (isFemale ? -161 : 5);
      return `BMR (Basal Metabolic Rate): ${Math.round(bmr)} kcal/day\nMaintenance TDEE (x${act}): ${Math.round(bmr * act)} kcal/day`;
    }

    case 'case-converter': {
      const title = input.replace(/\w\S*/g, (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
      const camel = trimmed.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase());
      const snake = trimmed.toLowerCase().replace(/\s+/g, '_');
      return `UPPERCASE:\n${input.toUpperCase()}\n\nlowercase:\n${input.toLowerCase()}\n\nTitle Case:\n${title}\n\ncamelCase: ${camel}\nsnake_case: ${snake}`;
    }

    case 'lorem-gen': {
      const count = Math.min(10, Math.max(1, parseInt(trimmed, 10) || 2));
      const para = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.';
      return Array.from({ length: count }, () => para).join('\n\n');
    }

    case 'reverse-text':
      return `Reversed Characters:\n${input.split('').reverse().join('')}\n\nReversed Words:\n${trimmed.split(/\s+/).reverse().join(' ')}`;

    case 'remove-duplicates': {
      const lines = input.split(/\r?\n/);
      const unique = [...new Set(lines)];
      return `Original Lines: ${lines.length} | Unique Lines: ${unique.length}\n\n${unique.join('\n')}`;
    }

    case 'binary-text': {
      if (/^[01\s]+$/.test(trimmed) && trimmed.replace(/\s/g, '').length % 8 === 0) {
        return trimmed.split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join('');
      }
      return input.split('').map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ');
    }

    case 'morse-code': {
      return trimmed.toUpperCase().split('').map((c) => MORSE_MAP[c] || c).join(' ');
    }

    case 'slug-gen': {
      return trimmed
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
    }

    case 'find-replace': {
      const findMatch = input.match(/find\s*:\s*([^|\n]+)/i)?.[1]?.trim();
      const repMatch = input.match(/replace\s*:\s*([^\n]+)/i)?.[1]?.trim() ?? '';
      const body = input.replace(/^.*find\s*:[^\n]+\n?/i, '').replace(/^text\s*:\s*/i, '');
      if (!findMatch) return 'Format:\nfind: old | replace: new\ntext: Your paragraph here';
      return body.split(findMatch).join(repMatch);
    }

    case 'length-conv': {
      const val = parseFloat(trimmed) || 1;
      const u = trimmed.toLowerCase();
      const meters = u.includes('km') ? val * 1000 : u.includes('mi') ? val * 1609.34 : u.includes('ft') ? val * 0.3048 : u.includes('cm') ? val / 100 : val;
      return `Meters: ${meters.toFixed(4)} m\nKilometers: ${(meters / 1000).toFixed(4)} km\nMiles: ${(meters / 1609.34).toFixed(4)} mi\nFeet: ${(meters / 0.3048).toFixed(2)} ft\nInches: ${(meters / 0.0254).toFixed(2)} in`;
    }

    case 'weight-conv': {
      const val = parseFloat(trimmed) || 1;
      const u = trimmed.toLowerCase();
      const kg = u.includes('lb') ? val * 0.453592 : u.includes('g') && !u.includes('kg') ? val / 1000 : val;
      return `Kilograms: ${kg.toFixed(4)} kg\nGrams: ${(kg * 1000).toFixed(2)} g\nPounds: ${(kg / 0.453592).toFixed(4)} lbs\nOunces: ${(kg * 35.274).toFixed(2)} oz`;
    }

    case 'temp-conv': {
      const val = parseFloat(trimmed) || 0;
      const u = trimmed.toUpperCase();
      const c = u.includes('F') ? (val - 32) * (5 / 9) : u.includes('K') ? val - 273.15 : val;
      return `Celsius: ${c.toFixed(2)} °C\nFahrenheit: ${(c * 9 / 5 + 32).toFixed(2)} °F\nKelvin: ${(c + 273.15).toFixed(2)} K`;
    }

    case 'speed-conv': {
      const val = parseFloat(trimmed) || 100;
      const u = trimmed.toLowerCase();
      const kmh = u.includes('mph') ? val * 1.60934 : u.includes('m/s') ? val * 3.6 : val;
      return `km/h: ${kmh.toFixed(2)}\nmph: ${(kmh / 1.60934).toFixed(2)}\nm/s: ${(kmh / 3.6).toFixed(2)}\nKnots: ${(kmh / 1.852).toFixed(2)}`;
    }

    case 'data-conv': {
      const val = parseFloat(trimmed) || 1;
      const u = trimmed.toLowerCase();
      const gb = u.includes('tb') ? val * 1024 : u.includes('mb') ? val / 1024 : u.includes('kb') ? val / (1024 * 1024) : val;
      return `Bytes: ${Math.round(gb * 1024 ** 3).toLocaleString()}\nKB: ${(gb * 1024 ** 2).toLocaleString()}\nMB: ${(gb * 1024).toFixed(2)}\nGB: ${gb.toFixed(4)}\nTB: ${(gb / 1024).toFixed(6)}`;
    }

    case 'rate-conv': {
      const val = parseFloat(trimmed) || 50;
      const u = trimmed.toLowerCase();
      const mbps = u.includes('gbps') ? val * 1000 : u.includes('kbps') ? val / 1000 : u.includes('mb/s') ? val * 8 : val;
      return `Kbps: ${(mbps * 1000).toFixed(1)}\nMbps: ${mbps.toFixed(3)}\nGbps: ${(mbps / 1000).toFixed(4)}\nMB/sec: ${(mbps / 8).toFixed(3)}`;
    }

    case 'time-conv': {
      const val = parseFloat(trimmed) || 3600;
      const u = trimmed.toLowerCase();
      const sec = u.includes('d') ? val * 86400 : u.includes('h') ? val * 3600 : u.includes('m') ? val * 60 : val;
      return `Seconds: ${sec.toLocaleString()} s\nMinutes: ${(sec / 60).toFixed(2)} min\nHours: ${(sec / 3600).toFixed(3)} hr\nDays: ${(sec / 86400).toFixed(4)} d`;
    }

    default:
      return input;
  }
}

function numsFallback(raw, idx, fallback) {
  const nums = raw.match(/-?\d+(\.\d+)?/g);
  return nums && nums[idx] !== undefined ? Number(nums[idx]) : fallback;
}
