/* GrihaTech — quotation app for a uPVC door & window factory using Okotech profiles.
   Runs as: Android app (Capacitor, data on the phone), claude.ai artifact (data in the artifact's store), or plain browser. */
(function () {
'use strict';

// ---------------- helpers ----------------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
const inr = n => Math.round(Number(n) || 0).toLocaleString('en-IN');
const short = n => { n = Math.round(Number(n) || 0); return n >= 1e7 ? (n / 1e7).toFixed(2) + ' Cr' : n >= 1e5 ? (n / 1e5).toFixed(2) + ' L' : n.toLocaleString('en-IN'); };
const inr2 = n => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f1 = n => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const sqft = (w, h) => (num(w) * num(h)) / 92903.04;
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date((s || today()) + 'T00:00:00'); d.setDate(d.getDate() + Math.round(num(n))); return ymd(d); };
const dmy = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}-${m}-${y}`; };
const fy = s => { const d = new Date((s || today()) + 'T00:00:00'); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${String(y % 100).padStart(2, '0')}-${String((y + 1) % 100).padStart(2, '0')}`; };
const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg>'
};

// ---------------- Okotech reference data (okotech.in/upvc-profiles) ----------------
const SERIES = {
  O5: { name: 'Ö5', wall: '2.0 ± 0.2 mm', body: 'Casement profile width 45 mm', reinf: 'Standard GI reinforcement', maxWin: 1500, maxDoor: 1800,
        use: 'Standard sliding and casement windows; doors up to 1800 mm high.' },
  O7: { name: 'Ö7', wall: '2.2–2.5 mm (sliding), 2.2 ± 0.2 mm (casement)', body: '60 × 52 mm, multi-chamber', reinf: 'Galvanised steel reinforcement', maxWin: 1600, maxDoor: 2400,
        use: 'Larger windows; sliding and casement doors up to 2400 mm high.' },
  O10: { name: 'Ö10', wall: '2.8 ± 0.2 mm', body: 'Multi-chamber heavy section', reinf: 'Galvanised steel reinforcement', maxWin: 1700, maxDoor: 3000,
        use: 'Large openings: up to 4-track 8-panel (about 18 ft × 10 ft); doors up to 3000 mm high.' }
};
const SER_IDS = ['O5', 'O7', 'O10'];
const COLOURS = ['White', 'Golden Oak', 'Walnut', 'Rustic Oak', 'Dark Oak', 'Mahogany', 'Grey', 'Black'];
const STATUSES = ['Draft', 'Sent', 'Approved', 'Lost'];

// Panel layout: [x, y, w, h (fractions of the opening), symbol, mesh?]
// Symbols: sr/sl/sb sliding arrows, cl/cr casement hinged left/right, th top hung, tt tilt & turn, fx fixed
const TYPES = {
  SW2: { cat: 'Window', name: 'Sliding window · 2 track, 2 panel', short: 'Sliding 2-track', w: 1200, h: 1200, p: [[0, 0, .5, 1, 'sr'], [.5, 0, .5, 1, 'sl']] },
  SW3: { cat: 'Window', name: 'Sliding window · 3 track, 3 panel', short: 'Sliding 3-track', w: 1800, h: 1200, p: [[0, 0, 1 / 3, 1, 'sr'], [1 / 3, 0, 1 / 3, 1, 'sb'], [2 / 3, 0, 1 / 3, 1, 'sl']] },
  SW3M: { cat: 'Window', name: 'Sliding window · 3 track, 2 glass + 1 mesh', short: 'Sliding + mesh', w: 1500, h: 1200, mesh: true, p: [[0, 0, .5, 1, 'sr', 1], [.5, 0, .5, 1, 'sl']] },
  SW4: { cat: 'Window', name: 'Sliding window · 4 track, 4 panel', short: 'Sliding 4-track', w: 2400, h: 1200, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sb'], [.5, 0, .25, 1, 'sb'], [.75, 0, .25, 1, 'sl']] },
  SWF: { cat: 'Window', name: 'Sliding window · 2 track with fixed top', short: 'Sliding + fixed top', w: 1500, h: 1800, p: [[0, 0, 1, .3, 'fx'], [0, .3, .5, .7, 'sr'], [.5, .3, .5, .7, 'sl']] },
  CW1: { cat: 'Window', name: 'Casement window · single shutter', short: 'Casement 1 shutter', w: 600, h: 1200, p: [[0, 0, 1, 1, 'cl']] },
  CW2: { cat: 'Window', name: 'Casement window · double shutter', short: 'Casement 2 shutter', w: 1200, h: 1200, p: [[0, 0, .5, 1, 'cl'], [.5, 0, .5, 1, 'cr']] },
  CMB: { cat: 'Window', name: 'Combination · casement sides, fixed centre', short: 'Combination', w: 1800, h: 1200, p: [[0, 0, .25, 1, 'cl'], [.25, 0, .5, 1, 'fx'], [.75, 0, .25, 1, 'cr']] },
  FX: { cat: 'Window', name: 'Fixed glass window', short: 'Fixed', w: 1200, h: 1200, p: [[0, 0, 1, 1, 'fx']] },
  TT: { cat: 'Window', name: 'Tilt and turn window', short: 'Tilt & turn', w: 700, h: 1200, p: [[0, 0, 1, 1, 'tt']] },
  VNT: { cat: 'Window', name: 'Ventilator · top hung', short: 'Ventilator', w: 600, h: 450, p: [[0, 0, 1, 1, 'th']] },
  SD2: { cat: 'Door', name: 'Sliding door · 2 track, 2 panel', short: 'Sliding door 2-track', w: 1800, h: 2100, p: [[0, 0, .5, 1, 'sr'], [.5, 0, .5, 1, 'sl']] },
  SD3: { cat: 'Door', name: 'Sliding door · 3 track, 3 panel', short: 'Sliding door 3-track', w: 2700, h: 2100, p: [[0, 0, 1 / 3, 1, 'sr'], [1 / 3, 0, 1 / 3, 1, 'sb'], [2 / 3, 0, 1 / 3, 1, 'sl']] },
  SD3M: { cat: 'Door', name: 'Sliding door · 3 track, 2 glass + 1 mesh', short: 'Sliding door + mesh', w: 2000, h: 2100, mesh: true, p: [[0, 0, .5, 1, 'sr', 1], [.5, 0, .5, 1, 'sl']] },
  SD4: { cat: 'Door', name: 'Sliding door · 4 track, 4 panel', short: 'Sliding door 4-track', w: 3600, h: 2100, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sb'], [.5, 0, .25, 1, 'sb'], [.75, 0, .25, 1, 'sl']] },
  CD1: { cat: 'Door', name: 'Casement door · single', short: 'Casement door', w: 900, h: 2100, p: [[0, 0, 1, 1, 'cl']] },
  CD2: { cat: 'Door', name: 'French door · double casement', short: 'French door', w: 1500, h: 2100, p: [[0, 0, .5, 1, 'cl'], [.5, 0, .5, 1, 'cr']] },
  SFD: { cat: 'Door', name: 'Slide and fold door · 4 panel', short: 'Slide & fold', w: 3200, h: 2100, p: [[0, 0, .25, 1, 'cl'], [.25, 0, .25, 1, 'cr'], [.5, 0, .25, 1, 'cl'], [.75, 0, .25, 1, 'cr']] }
};
const TYPE_IDS = Object.keys(TYPES);

// Sample rates in ₹ per sq ft for Ö5 / Ö7 / Ö10 — placeholders for the factory to replace.
const RATE_DEF = { SW2: [450, 550, 700], SW3: [480, 580, 730], SW3M: [520, 620, 770], SW4: [500, 600, 750], SWF: [470, 570, 720], CW1: [620, 720, 870], CW2: [600, 700, 850],
  CMB: [560, 660, 810], FX: [380, 450, 560], TT: [950, 1100, 1250], VNT: [560, 660, 800], SD2: [500, 600, 760], SD3: [530, 630, 790], SD3M: [570, 670, 830], SD4: [550, 650, 810],
  CD1: [780, 880, 1030], CD2: [760, 860, 1010], SFD: [1350, 1550, 1750] };
const DEFAULT_TERMS = [
  'Rates are per sq ft for the sizes listed. Final billing on actual sizes measured at site.',
  'Payment: 50% advance with order, 40% before dispatch, 10% after installation.',
  'Delivery within 15–20 working days from order confirmation and final site measurement.',
  'Civil work, scaffolding, finishing around frames and electrical work are in the client\'s scope.',
  'Profiles: Okotech lead-free uPVC with galvanised steel reinforcement. Warranty as per Okotech terms.',
  'Any change in size, glass or design after confirmation will be charged extra.'
].map((t, i) => `${i + 1}. ${t}`).join('\n');

function defaultSettings() {
  const rates = {};
  for (const k of TYPE_IDS) rates[k] = { O5: RATE_DEF[k][0], O7: RATE_DEF[k][1], O10: RATE_DEF[k][2] };
  return {
    v: 1, sample: true,
    company: { name: 'GrihaTech', address: '', phone: '', email: '', gstin: '', logo: '' },
    prefix: 'QT', nextSeq: 1, gstPct: 18, validDays: 15, installRate: 40,
    terms: DEFAULT_TERMS, bank: '',
    minArea: 8, lamOne: 120, lamBoth: 220, hwPrem: 1500,
    glass: [{ name: '5 mm clear', rate: 0 }, { name: '6 mm clear', rate: 15 }, { name: '5 mm frosted', rate: 25 }, { name: '5 mm tinted', rate: 30 },
            { name: '6 mm toughened', rate: 90 }, { name: '8 mm toughened', rate: 140 }, { name: '6.38 mm laminated', rate: 160 }, { name: 'DGU 5-12-5', rate: 280 }],
    mesh: [{ name: 'No mesh', rate: 0 }, { name: 'SS mesh', rate: 90 }, { name: 'Fibre mesh', rate: 60 }, { name: 'Pet-resistant mesh', rate: 140 }],
    grill: [{ name: 'No grill', rate: 0 }, { name: 'MS grill', rate: 120 }, { name: 'SS grill', rate: 220 }],
    rates
  };
}
function normalizeSettings(s) {
  const d = defaultSettings();
  if (!s || typeof s !== 'object') return d;
  const o = Object.assign({}, d, s);
  o.company = Object.assign({}, d.company, s.company || {});
  o.rates = Object.assign({}, d.rates);
  for (const k of TYPE_IDS) o.rates[k] = Object.assign({}, d.rates[k], (s.rates || {})[k] || {});
  for (const k of ['glass', 'mesh', 'grill']) if (!Array.isArray(o[k]) || !o[k].length) o[k] = d[k];
  return o;
}

// ---------------- storage: claude.ai artifact store, else this device ----------------
let downloads = null;
const Store = (() => {
  let db = null, mode = 'local';
  const KQ = 'upvcq.quotes', KS = 'upvcq.settings';
  const lget = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const chains = {};
  function serial(key, fn) { const p = (chains[key] || Promise.resolve()).then(fn, fn); chains[key] = p.catch(() => {}); return p; }
  return {
    get mode() { return mode; },
    async init(onQuotes, onSettings) {
      const c = window.claude;
      if (c && typeof c.use === 'function') {
        try { [db, downloads] = await Promise.all([c.use('db'), c.use('downloads')]); } catch (e) { db = null; }
      }
      if (db) {
        mode = 'cloud';
        let gotS = false, gotQ = false;
        await new Promise(res => {
          db.doc('config/settings').onSnapshot(s => { onSettings(s.exists ? s.data() : null); if (!gotS) { gotS = true; if (gotQ) res(); } },
            () => { if (!gotS) { gotS = true; if (gotQ) res(); } });
          db.collection('quotes').onSnapshot(s => { onQuotes(s.docs.map(d => d.data())); if (!gotQ) { gotQ = true; if (gotS) res(); } },
            () => { toast('Saved quotes stopped updating. Reopen the app to reconnect.'); if (!gotQ) { gotQ = true; if (gotS) res(); } });
          setTimeout(res, 8000);
        });
      } else {
        mode = 'local';
        onSettings(lget(KS));
        const m = lget(KQ) || {};
        onQuotes(Object.values(m));
      }
    },
    saveQuote(q) {
      const body = clone(q);
      if (db) return serial('q' + q.id, () => db.collection('quotes').doc(q.id).set(body));
      const m = lget(KQ) || {}; m[q.id] = body;
      if (!lset(KQ, m)) return Promise.reject(new Error('Phone storage is full'));
      return Promise.resolve();
    },
    deleteQuote(id) {
      if (db) return serial('q' + id, () => db.collection('quotes').doc(id).delete());
      const m = lget(KQ) || {}; delete m[id]; lset(KQ, m); return Promise.resolve();
    },
    saveSettings(s) {
      const body = clone(s);
      if (db) return serial('settings', () => db.doc('config/settings').set(body));
      if (!lset(KS, body)) return Promise.reject(new Error('Phone storage is full'));
      return Promise.resolve();
    }
  };
})();

// ---------------- file output (PDF / backup) ----------------
function b64ToBlob(b64, mime) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
async function outputFile(filename, mime, b64, title) {
  if (window.NativeBridge) { await window.NativeBridge.shareFile(filename, b64, mime, title); return; }
  const blob = b64ToBlob(b64, mime);
  if (downloads) {
    try { await downloads.save({ filename, data: blob }); }
    catch (e) { if (e && e.code !== 'declined') toast('Could not save the file: ' + (e.message || e.code)); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const strToB64 = s => btoa(unescape(encodeURIComponent(s)));

// ---------------- state ----------------
let S = defaultSettings();
let quotes = [];
const st = { view: 'list', q: '', status: 'All', cur: null, item: null, itemIdx: -1, confirm: null, importData: null };
let saveTimer = null, settingsTimer = null;

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }

// ---------------- pricing ----------------
const rateOf = (list, name) => { const r = (list || []).find(x => x.name === name); return r ? num(r.rate) : 0; };
function liveSnap(it) {
  const base = num(it.rate) > 0 ? num(it.rate) : num((S.rates[it.type] || {})[it.series]);
  const lam = it.colour && it.colour !== 'White' ? (it.lam === 'both' ? num(S.lamBoth) : num(S.lamOne)) : 0;
  return { base, lam, gl: rateOf(S.glass, it.glass), me: rateOf(S.mesh, it.mesh), gr: rateOf(S.grill, it.grill), hw: it.hw === 'prem' ? num(S.hwPrem) : 0, min: num(S.minArea) };
}
function priceItem(it, live) {
  const s = (!live && it.snap) ? it.snap : liveSnap(it);
  const area = sqft(it.w, it.h), charge = Math.max(area, s.min);
  const per = s.base + s.lam + s.gl + s.me + s.gr;
  const unit = Math.round(charge * per + s.hw);
  const qty = Math.max(1, Math.round(num(it.qty) || 1));
  return { ...s, area, charge, per, unit, qty, total: unit * qty };
}
function totals(q) {
  let sub = 0, sq = 0, units = 0;
  for (const it of q.items || []) { const p = priceItem(it); sub += p.total; sq += p.charge * p.qty; units += p.qty; }
  const disc = Math.round(sub * num(q.discPct) / 100);
  const inst = q.installOn ? Math.round(sq * num(q.installRate)) : 0;
  const tr = Math.round(num(q.transport));
  const taxable = sub - disc + inst + tr;
  const gst = Math.round(taxable * num(q.gstPct)) / 100;
  const raw = taxable + gst, grand = Math.round(raw);
  return { sub, sq, units, disc, inst, tr, taxable, gst, round: grand - raw, grand };
}
function warnings(it) {
  const out = [], s = SERIES[it.series], t = TYPES[it.type]; if (!s || !t) return out;
  const isDoor = t.cat === 'Door', max = isDoor ? s.maxDoor : s.maxWin;
  if (num(it.h) > max) {
    const better = SER_IDS.find(k => (isDoor ? SERIES[k].maxDoor : SERIES[k].maxWin) >= num(it.h));
    out.push(`Okotech lists ${s.name} ${isDoor ? 'doors' : 'windows'} up to ${max} mm high. This is ${inr(it.h)} mm.` + (better ? ` Use ${SERIES[better].name}.` : ' This is above every series limit; check with Okotech.'));
  }
  if (num(it.w) < 300 || num(it.h) < 300) out.push('Size looks small. Check width and height are in millimetres.');
  if (num(it.w) > 5500 || num(it.h) > 3200) out.push('Size is above about 18 ft × 10 ft, the largest Ö10 configuration Okotech lists.');
  return out;
}
function words(n) {
  n = Math.round(Math.abs(n));
  if (n === 0) return 'Zero';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  const parts = [];
  const cr = Math.floor(n / 1e7); n %= 1e7;
  const lk = Math.floor(n / 1e5); n %= 1e5;
  const th = Math.floor(n / 1000); n %= 1000;
  if (cr) parts.push(words(cr) + ' Crore');
  if (lk) parts.push(two(lk) + ' Lakh');
  if (th) parts.push(two(th) + ' Thousand');
  if (n) parts.push(three(n));
  return parts.join(' ');
}
const quoteNo = (seq, date) => `${S.prefix || 'QT'}/${fy(date)}/${String(seq).padStart(3, '0')}`;

// ---------------- elevation drawing (shared by screen SVG and PDF) ----------------
function drawElev(G, typeId, x, y, W, H) {
  const T = TYPES[typeId]; if (!T) return;
  const ft = Math.min(W, H) * 0.07;
  G.rect(x, y, W, H, 'frame');
  const ix = x + ft, iy = y + ft, iw = W - 2 * ft, ih = H - 2 * ft;
  G.rect(ix, iy, iw, ih, 'inner');
  for (const [px, py, pw, ph, k, mesh] of T.p) {
    const g = ft * 0.35;
    const sx = ix + px * iw + g, sy = iy + py * ih + g, sw = pw * iw - 2 * g, sh = ph * ih - 2 * g;
    if (k === 'fx') { G.rect(sx - g * .6, sy - g * .6, sw + g * 1.2, sh + g * 1.2, 'glass'); }
    else { G.rect(sx, sy, sw, sh, 'sash'); const sf = Math.min(sw, sh) * 0.09; G.rect(sx + sf, sy + sf, sw - 2 * sf, sh - 2 * sf, 'glass'); }
    const cx = sx + sw / 2, cy = sy + sh / 2, m = Math.min(sw, sh);
    if (mesh) {
      for (let i = 1; i < 4; i++) { G.line(sx + sw * i / 4, sy + m * .12, sx + sw * i / 4, sy + sh - m * .12, 'mesh'); G.line(sx + m * .12, sy + sh * i / 4, sx + sw - m * .12, sy + sh * i / 4, 'mesh'); }
    }
    const a = m * 0.1, half = Math.min(sw * 0.24, m * 0.42);
    const arrow = (dir) => {
      G.line(cx - half, cy, cx + half, cy, 'sym');
      if (dir >= 0) { G.line(cx + half, cy, cx + half - a, cy - a * .7, 'sym'); G.line(cx + half, cy, cx + half - a, cy + a * .7, 'sym'); }
      if (dir <= 0) { G.line(cx - half, cy, cx - half + a, cy - a * .7, 'sym'); G.line(cx - half, cy, cx - half + a, cy + a * .7, 'sym'); }
    };
    switch (k) {
      case 'sr': arrow(1); break;
      case 'sl': arrow(-1); break;
      case 'sb': arrow(0); break;
      case 'cl': G.line(sx + sw, sy, sx, cy, 'symd'); G.line(sx + sw, sy + sh, sx, cy, 'symd'); break;
      case 'cr': G.line(sx, sy, sx + sw, cy, 'symd'); G.line(sx, sy + sh, sx + sw, cy, 'symd'); break;
      case 'th': G.line(sx, sy + sh, cx, sy, 'symd'); G.line(sx + sw, sy + sh, cx, sy, 'symd'); break;
      case 'tt': G.line(sx + sw, sy, sx, cy, 'symd'); G.line(sx + sw, sy + sh, sx, cy, 'symd'); G.line(sx, sy, cx, sy + sh, 'symd'); G.line(sx + sw, sy, cx, sy + sh, 'symd'); break;
      case 'fx': G.text(cx, cy, 'F', Math.max(4, m * 0.26), 'label'); break;
    }
  }
}
function fitBox(w, h, maxW, maxH) {
  let ar = num(w) > 0 && num(h) > 0 ? num(w) / num(h) : 1; ar = Math.min(4, Math.max(0.25, ar));
  let W = maxW, H = W / ar; if (H > maxH) { H = maxH; W = H * ar; } return { W, H };
}
function svgElev(typeId, w, h, opt = {}) {
  const box = opt.box || 100, dims = !!opt.dims;
  const { W, H } = fitBox(w, h, box, box * 0.82);
  const padL = dims ? 22 : 1, padB = dims ? 20 : 1, padT = 1, padR = 1;
  const out = [];
  const G = {
    rect: (x, y, ww, hh, r) => out.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0, ww).toFixed(2)}" height="${Math.max(0, hh).toFixed(2)}" class="e-${r}"/>`),
    line: (x1, y1, x2, y2, r) => out.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="e-${r}"/>`),
    text: (x, y, s, sz, r) => out.push(`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${sz.toFixed(1)}" text-anchor="middle" dominant-baseline="central" class="e-${r}">${esc(s)}</text>`)
  };
  drawElev(G, typeId, padL, padT, W, H);
  if (dims) {
    const yb = padT + H + 8;
    G.line(padL, yb, padL + W, yb, 'dim'); G.line(padL, yb - 3, padL, yb + 3, 'dim'); G.line(padL + W, yb - 3, padL + W, yb + 3, 'dim');
    out.push(`<text x="${(padL + W / 2).toFixed(1)}" y="${(yb + 8).toFixed(1)}" font-size="7" text-anchor="middle" class="e-dimt">${inr(w)}</text>`);
    const xl = padL - 8;
    G.line(xl, padT, xl, padT + H, 'dim'); G.line(xl - 3, padT, xl + 3, padT, 'dim'); G.line(xl - 3, padT + H, xl + 3, padT + H, 'dim');
    out.push(`<text x="${(xl - 5).toFixed(1)}" y="${(padT + H / 2).toFixed(1)}" font-size="7" text-anchor="middle" transform="rotate(-90 ${(xl - 5).toFixed(1)} ${(padT + H / 2).toFixed(1)})" class="e-dimt">${inr(h)}</text>`);
  }
  return `<svg class="elev" viewBox="0 0 ${(W + padL + padR).toFixed(1)} ${(H + padT + padB).toFixed(1)}" role="img" aria-label="${esc(TYPES[typeId]?.name || '')}">${out.join('')}</svg>`;
}

// ---------------- PDF quotation ----------------
function buildPdf(q) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const PW = 210, PH = 297, M = 12, CW = PW - 2 * M;
  const INK = [19, 32, 42], MUTED = [91, 107, 116], LINE = [190, 200, 203], ACC = [10, 106, 110], GLASS = [207, 231, 234], FRAME = [251, 252, 252], SOFT = [236, 243, 243];
  const t = totals(q), c = S.company;
  const font = (sz, style = 'normal', col = INK) => { doc.setFont('helvetica', style); doc.setFontSize(sz); doc.setTextColor(...col); };
  const PG = {
    rect: (x, y, w, h, r) => {
      doc.setLineDashPattern([], 0);
      if (r === 'frame' || r === 'sash') { doc.setLineWidth(r === 'frame' ? .35 : .25); doc.setDrawColor(...INK); doc.setFillColor(...FRAME); doc.rect(x, y, w, h, 'FD'); }
      else if (r === 'glass') { doc.setLineWidth(.15); doc.setDrawColor(...INK); doc.setFillColor(...GLASS); doc.rect(x, y, w, h, 'FD'); }
      else { doc.setLineWidth(.15); doc.setDrawColor(...INK); doc.rect(x, y, w, h, 'S'); }
    },
    line: (x1, y1, x2, y2, r) => {
      if (r === 'symd') { doc.setLineDashPattern([.9, .6], 0); doc.setDrawColor(...ACC); doc.setLineWidth(.25); }
      else if (r === 'mesh') { doc.setLineDashPattern([.4, .4], 0); doc.setDrawColor(...MUTED); doc.setLineWidth(.1); }
      else { doc.setLineDashPattern([], 0); doc.setDrawColor(...ACC); doc.setLineWidth(.3); }
      doc.line(x1, y1, x2, y2); doc.setLineDashPattern([], 0);
    },
    text: (x, y, s, sz) => { font(Math.min(12, sz * 2.83), 'bold', ACC); doc.text(s, x, y, { align: 'center', baseline: 'middle' }); }
  };

  // ---- header
  let y = M, lx = M;
  if (c.logo) { try { doc.addImage(c.logo, 'JPEG', M, y, 26, 18, undefined, 'FAST'); lx = M + 30; } catch (e) { /* ignore bad logo */ } }
  font(15, 'bold'); doc.text(c.name || 'Your factory name', lx, y + 5);
  font(8.5, 'normal', MUTED);
  const hdr = [c.address, [c.phone && 'Ph: ' + c.phone, c.email].filter(Boolean).join('  ·  '), c.gstin && 'GSTIN: ' + c.gstin].filter(Boolean);
  let hy = y + 10; for (const line of hdr) { for (const l of doc.splitTextToSize(line, 110)) { doc.text(l, lx, hy); hy += 3.8; } }
  font(17, 'bold', ACC); doc.text('QUOTATION', PW - M, y + 5, { align: 'right' });
  font(9, 'normal', INK);
  doc.text(`No: ${q.no}`, PW - M, y + 11, { align: 'right' });
  doc.text(`Date: ${dmy(q.date)}`, PW - M, y + 15.5, { align: 'right' });
  doc.text(`Valid till: ${dmy(addDays(q.date, q.validDays))}`, PW - M, y + 20, { align: 'right' });
  y = Math.max(hy, y + 22) + 2;
  doc.setDrawColor(...INK); doc.setLineWidth(.5); doc.line(M, y, PW - M, y); y += 5;

  // ---- customer
  font(8, 'bold', MUTED); doc.text('TO', M, y); doc.text('SITE / PROJECT', M + CW / 2 + 4, y); y += 4.5;
  font(10.5, 'bold'); doc.text(q.customer.name || '—', M, y);
  font(10.5, 'bold'); doc.text(doc.splitTextToSize(q.site || '—', CW / 2 - 4)[0], M + CW / 2 + 4, y); y += 4.5;
  font(9, 'normal', INK);
  const cl = [...doc.splitTextToSize(q.customer.address || '', CW / 2 - 6), [q.customer.phone && 'Ph: ' + q.customer.phone, q.customer.email].filter(Boolean).join('  ·  '), q.customer.gstin && 'GSTIN: ' + q.customer.gstin].filter(Boolean);
  let cy = y; for (const l of cl) { doc.text(l, M, cy); cy += 4; }
  const usedSeries = [...new Set((q.items || []).map(i => i.series))].filter(k => SERIES[k]);
  let sy = y; font(8.5, 'normal', MUTED);
  for (const k of usedSeries) { const s = SERIES[k]; for (const l of doc.splitTextToSize(`Okotech ${s.name}: wall ${s.wall}; ${s.reinf.toLowerCase()}`, CW / 2 - 4)) { doc.text(l, M + CW / 2 + 4, sy); sy += 3.8; } }
  y = Math.max(cy, sy) + 4;

  // ---- items table
  const col = { no: M, el: M + 7, desc: M + 37, size: M + 104, area: M + 126, qty: M + 140, rate: M + 145, amt: PW - M };
  const head = () => {
    doc.setFillColor(...SOFT); doc.rect(M, y, CW, 7, 'F');
    font(7.5, 'bold', MUTED);
    doc.text('#', col.no + 1, y + 4.6); doc.text('ELEVATION', col.el, y + 4.6); doc.text('DESCRIPTION', col.desc, y + 4.6);
    doc.text('W × H (mm)', col.size, y + 4.6); doc.text('SQ FT', col.area + 12, y + 4.6, { align: 'right' }); doc.text('QTY', col.qty + 7, y + 4.6, { align: 'right' });
    doc.text('RATE', col.rate + 17, y + 4.6, { align: 'right' }); doc.text('AMOUNT', col.amt, y + 4.6, { align: 'right' });
    y += 9;
  };
  const footerSpace = 14;
  const newPage = () => { doc.addPage(); y = M; head(); };
  head();
  (q.items || []).forEach((it, i) => {
    const T = TYPES[it.type] || { name: it.type }, p = priceItem(it);
    const lines = [
      [`${T.name}`, 'bold'],
      [`Okotech ${SERIES[it.series]?.name || ''} series · ${it.colour}${it.colour !== 'White' ? (it.lam === 'both' ? ' (both sides)' : ' (one side)') : ''}`, 'normal'],
      [`Glass: ${it.glass}${it.mesh && it.mesh !== 'No mesh' ? ' · ' + it.mesh : ''}${it.grill && it.grill !== 'No grill' ? ' · ' + it.grill : ''}`, 'normal'],
      [`Hardware: ${it.hw === 'prem' ? 'Premium' : 'Standard'}`, 'normal']
    ];
    if (it.loc) lines.unshift([`${it.loc}`, 'bolditalic']);
    if (it.note) lines.push([it.note, 'italic']);
    font(8.5);
    const wrapped = lines.map(([s, f]) => [doc.splitTextToSize(s, 64), f]);
    const textH = wrapped.reduce((n, [ls]) => n + ls.length * 3.7, 0);
    const rowH = Math.max(26, textH + 4);
    if (y + rowH > PH - M - footerSpace) newPage();
    font(9, 'normal', MUTED); doc.text(String(i + 1), col.no + 1, y + 4);
    const fb = fitBox(it.w, it.h, 26, 22);
    drawElev(PG, it.type, col.el + (26 - fb.W) / 2, y + 1 + (22 - fb.H) / 2, fb.W, fb.H);
    let ty = y + 3.5;
    for (const [ls, f] of wrapped) { font(8.5, f, f === 'normal' ? MUTED : INK); for (const l of ls) { doc.text(l, col.desc, ty); ty += 3.7; } }
    font(9.5, 'bold'); doc.text(`${inr(it.w)} × ${inr(it.h)}`, col.size, y + 4);
    font(9, 'normal');
    doc.text(f1(p.charge), col.area + 12, y + 4, { align: 'right' });
    if (p.charge > p.area + 0.05) { font(7, 'normal', MUTED); doc.text(`(${f1(p.area)} actual)`, col.area + 12, y + 7.5, { align: 'right' }); font(9, 'normal'); }
    doc.text(String(p.qty), col.qty + 7, y + 4, { align: 'right' });
    doc.text(inr(p.per), col.rate + 17, y + 4, { align: 'right' });
    if (p.hw) { font(7, 'normal', MUTED); doc.text(`+${inr(p.hw)} hw`, col.rate + 17, y + 7.5, { align: 'right' }); }
    font(9.5, 'bold'); doc.text(inr(p.total), col.amt, y + 4, { align: 'right' });
    y += rowH;
    doc.setDrawColor(...LINE); doc.setLineWidth(.2); doc.line(M, y - 1.5, PW - M, y - 1.5);
  });
  if (!(q.items || []).length) { font(9, 'italic', MUTED); doc.text('No items added.', col.desc, y + 4); y += 10; }

  // ---- totals
  const rows = [['Subtotal', inr2(t.sub)]];
  if (t.disc) rows.push([`Discount (${num(q.discPct)}%)`, '- ' + inr2(t.disc)]);
  if (t.inst) rows.push([`Installation (${f1(t.sq)} sq ft × ${inr(q.installRate)})`, inr2(t.inst)]);
  if (t.tr) rows.push(['Transport', inr2(t.tr)]);
  rows.push(['Taxable value', inr2(t.taxable)]);
  if (num(q.gstPct)) {
    if (q.igst) rows.push([`IGST @ ${num(q.gstPct)}%`, inr2(t.gst)]);
    else { rows.push([`CGST @ ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); rows.push([`SGST @ ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); }
  }
  if (Math.abs(t.round) >= 0.005) rows.push(['Round off', (t.round > 0 ? '+ ' : '- ') + inr2(Math.abs(t.round))]);
  const totH = rows.length * 5 + 16;
  if (y + totH > PH - M - footerSpace) { doc.addPage(); y = M; }
  const tx = M + CW * 0.48, tw = PW - M - tx;
  y += 2;
  font(8.5, 'normal', MUTED); doc.text(`${t.units} unit${t.units === 1 ? '' : 's'} · ${f1(t.sq)} sq ft chargeable`, M, y + 3);
  for (const [k, v] of rows) { font(9, 'normal', MUTED); doc.text(k, tx, y + 3); font(9, 'normal'); doc.text(v, PW - M, y + 3, { align: 'right' }); y += 5; }
  doc.setFillColor(...ACC); doc.rect(tx - 3, y, tw + 3, 9, 'F');
  font(10.5, 'bold', [255, 255, 255]); doc.text('GRAND TOTAL (Rs.)', tx, y + 6); doc.text(inr2(t.grand), PW - M - 2, y + 6, { align: 'right' });
  y += 13;
  font(9, 'bolditalic'); for (const l of doc.splitTextToSize(`Rupees ${words(t.grand)} only`, CW)) { doc.text(l, M, y); y += 4.2; }
  y += 3;

  // ---- notes, terms, bank, signature
  const block = (title, text) => {
    if (!text || !text.trim()) return;
    font(8.5);
    const ls = doc.splitTextToSize(text.trim(), CW);
    if (y + 6 + ls.length * 3.8 > PH - M - footerSpace) { doc.addPage(); y = M; }
    font(8, 'bold', MUTED); doc.text(title, M, y); y += 4.2;
    font(8.5, 'normal', INK); for (const l of ls) { doc.text(l, M, y); y += 3.8; }
    y += 3;
  };
  block('NOTES', q.notes);
  block('TERMS & CONDITIONS', (S.terms || '').replace(/\{validDays\}/g, q.validDays));
  block('BANK DETAILS', S.bank);
  if (y + 24 > PH - M - footerSpace) { doc.addPage(); y = M; }
  y += 6;
  font(9, 'normal', MUTED); doc.text('Customer acceptance', M, y);
  font(9, 'bold'); doc.text(`For ${c.name || 'the company'}`, PW - M, y, { align: 'right' });
  y += 14;
  doc.setDrawColor(...LINE); doc.line(M, y, M + 55, y); doc.line(PW - M - 55, y, PW - M, y);
  font(8, 'normal', MUTED); doc.text('Signature & date', M, y + 4); doc.text('Authorised signatory', PW - M, y + 4, { align: 'right' });

  // ---- page footer
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); font(7.5, 'normal', MUTED);
    doc.text(`${q.no}  ·  ${q.customer.name || ''}`, M, PH - 7);
    doc.text(`Page ${i} of ${n}`, PW - M, PH - 7, { align: 'right' });
  }
  return doc;
}
async function sharePdf(q) {
  if (!window.jspdf) { toast('The PDF tool did not load. Check your internet connection and reopen the app.'); return; }
  if (!(q.items || []).length) { toast('Add at least one window or door first.'); return; }
  try {
    const doc = buildPdf(q);
    const b64 = doc.output('datauristring').split(',')[1];
    const name = `Quotation ${q.no.replace(/\//g, '-')} ${(q.customer.name || '').replace(/[^\w\- ]+/g, '').trim()}`.trim() + '.pdf';
    await outputFile(name, 'application/pdf', b64, `Quotation ${q.no}`);
    if (q.status === 'Draft') { q.status = 'Sent'; persistQuote(q); if (st.view === 'quote') render(); }
  } catch (e) { toast('Could not create the PDF: ' + (e.message || e)); }
}

// ---------------- persistence of the open quote ----------------
function persistQuote(q, immediate) {
  q.updatedAt = new Date().toISOString();
  const i = quotes.findIndex(x => x.id === q.id); if (i >= 0) quotes[i] = q; else quotes.push(q);
  clearTimeout(saveTimer);
  const go = () => Store.saveQuote(q).then(() => setSaved('Saved')).catch(e => { setSaved('Not saved'); toast('Could not save: ' + (e.message || e.code)); });
  setSaved('Saving…');
  if (immediate) return go();
  saveTimer = setTimeout(go, 600);
}
function setSaved(t) { const el = $('#saved'); if (el) el.textContent = t; }
function persistSettings(immediate) {
  clearTimeout(settingsTimer);
  const go = () => Store.saveSettings(S).catch(e => toast('Could not save settings: ' + (e.message || e.code)));
  if (immediate) return go();
  settingsTimer = setTimeout(go, 700);
}
const isEmptyQuote = q => !q.customer.name && !q.customer.phone && !q.site && !(q.items || []).length;

// ---------------- navigation ----------------
function go(view) { st.view = view; st.confirm = null; render(); window.scrollTo(0, 0); }
function leaveQuote() {
  const q = st.cur;
  if (q && isEmptyQuote(q)) {
    quotes = quotes.filter(x => x.id !== q.id); Store.deleteQuote(q.id).catch(() => {});
    if (S.nextSeq - 1 === q.seq) { S.nextSeq = q.seq; persistSettings(true); }
  } else if (q) { clearTimeout(saveTimer); persistQuote(q, true); }
  st.cur = null;
}
function back() {
  if (st.view === 'item') { st.item = null; go('quote'); return true; }
  if (st.view === 'quote') { leaveQuote(); go('list'); return true; }
  if (st.view === 'rates' || st.view === 'settings') { go('list'); return true; }
  return false;
}
window.__onBack = back;

function newQuote() {
  const seq = Math.max(1, Math.round(num(S.nextSeq)) || 1), date = today();
  const q = {
    id: uid('q'), seq, no: quoteNo(seq, date), date, validDays: num(S.validDays) || 15, status: 'Draft',
    customer: { name: '', phone: '', email: '', address: '', gstin: '' }, site: '', items: [],
    discPct: 0, installOn: num(S.installRate) > 0, installRate: num(S.installRate), transport: 0, gstPct: num(S.gstPct), igst: false, notes: '',
    createdAt: new Date().toISOString()
  };
  S.nextSeq = seq + 1; persistSettings(true);
  quotes.push(q); st.cur = q; go('quote');
}
function openQuote(id) { const q = quotes.find(x => x.id === id); if (!q) return; st.cur = clone(q); go('quote'); }
function newItem() {
  const prev = (st.cur.items || [])[st.cur.items.length - 1];
  const t = prev ? prev.type : 'SW2';
  return { id: uid('i'), type: t, series: prev ? prev.series : 'O7', w: TYPES[t].w, h: TYPES[t].h, qty: 1, loc: '',
    colour: prev ? prev.colour : 'White', lam: prev ? prev.lam : 'one', glass: prev ? prev.glass : S.glass[0].name,
    mesh: TYPES[t].mesh ? (S.mesh[1] || S.mesh[0]).name : 'No mesh', grill: 'No grill', hw: 'std', rate: '', note: '' };
}

// ---------------- rendering ----------------
function setBar(html) { $('#bar').innerHTML = html; }
function setTabs(show) {
  $('#tabs').hidden = !show;
  document.querySelectorAll('#tabs [data-nav]').forEach(b => b.setAttribute('aria-current', b.dataset.nav === st.view ? 'page' : 'false'));
}
function render() {
  const v = st.view;
  if (v === 'list') renderList();
  else if (v === 'quote') renderQuote();
  else if (v === 'item') renderItem();
  else if (v === 'rates') renderRates();
  else if (v === 'settings') renderSettings();
}

// ----- quotes list
function renderList() {
  setTabs(true);
  setBar(`<h1>Quotations<span class="sub">${esc(S.company.name || 'GrihaTech')} · Okotech profiles</span></h1>`);
  const ym = today().slice(0, 7);
  const month = quotes.filter(q => (q.date || '').slice(0, 7) === ym);
  const mVal = month.reduce((n, q) => n + totals(q).grand, 0);
  const won = month.filter(q => q.status === 'Approved').reduce((n, q) => n + totals(q).grand, 0);
  const qs = st.q.trim().toLowerCase();
  const list = quotes.filter(q => (st.status === 'All' || q.status === st.status) &&
      (!qs || [q.no, q.customer.name, q.customer.phone, q.site].join(' ').toLowerCase().includes(qs)))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.seq || 0) - (a.seq || 0));
  const counts = {}; for (const q of quotes) counts[q.status] = (counts[q.status] || 0) + 1;
  const noCo = !S.company.address && !S.company.phone, setup = noCo || S.sample;
  $('#main').innerHTML = `
    ${setup ? `<div class="banner warn"><div><b>Finish setup.</b> ${noCo ? 'Add your factory address, phone and GSTIN in Settings. ' : ''}${S.sample ? 'Rates are sample figures; enter your own per-sq-ft rates.' : ''}</div>
      <button class="btn small" data-nav="${noCo ? 'settings' : 'rates'}">${noCo ? 'Open Settings' : 'Open Rates'}</button></div>` : ''}
    <div class="stats"><div><span>This month</span><b>${month.length}</b></div><div><span>Quoted ₹</span><b>${short(mVal)}</b></div><div><span>Approved ₹</span><b>${short(won)}</b></div></div>
    <div class="field"><input id="search" type="search" placeholder="Search customer, phone, site or quote no." value="${esc(st.q)}" aria-label="Search quotations"></div>
    <div class="chips" role="group" aria-label="Filter by status">${['All', ...STATUSES].map(s => `<button class="chip" data-status="${s}" aria-pressed="${st.status === s}">${s}${s !== 'All' && counts[s] ? ' · ' + counts[s] : ''}</button>`).join('')}</div>
    <div class="qlist">${list.length ? list.map(q => {
      const t = totals(q);
      return `<button class="qcard" data-open="${esc(q.id)}">
        <span class="no">${esc(q.no)}</span><span class="no" style="text-align:right">${dmy(q.date)}</span>
        <span class="cust">${esc(q.customer.name || 'Unnamed customer')}</span><span class="amt">₹${inr(t.grand)}</span>
        <span class="meta"><span class="pill ${q.status}">${q.status}</span>${(q.items || []).length} item${(q.items || []).length === 1 ? '' : 's'} · ${f1(t.sq)} sq ft${q.site ? ' · ' + esc(q.site) : ''}</span></button>`;
    }).join('') : (quotes.length ? `<div class="empty">No quotations match this search.</div>`
      : `<div class="empty"><b>No quotations yet</b>Tap <b style="display:inline;font-size:inherit">New quote</b> to price your first job.</div>`)}</div>
    <button class="fab" data-act="new">${ICON.plus}New quote</button>`;
  const s = $('#search');
  s.addEventListener('input', () => { st.q = s.value; const pos = s.selectionStart; renderList(); const n = $('#search'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
}

// ----- quote editor
function renderQuote() {
  setTabs(false);
  const q = st.cur; if (!q) { go('list'); return; }
  setBar(`<button class="iconbtn" data-act="back" aria-label="Back">${ICON.back}</button>
    <h1>${esc(q.no)}<span class="sub" id="saved">Saved</span></h1>
    <button class="iconbtn" data-act="dup" aria-label="Duplicate quotation" title="Duplicate">${ICON.copy}</button>
    <button class="iconbtn" data-act="delq" aria-label="Delete quotation" title="Delete">${ICON.trash}</button>`);
  const c = q.customer;
  $('#main').innerHTML = `
    ${st.confirm === 'delq' ? `<div class="banner warn"><div class="confirm">Delete quotation ${esc(q.no)}?</div><button class="btn small danger" data-act="delq-yes">Delete</button><button class="btn small" data-act="cancel">Keep</button></div>` : ''}
    <div class="seg" role="group" aria-label="Status">${STATUSES.map(s => `<button data-setstatus="${s}" aria-pressed="${q.status === s}">${s}</button>`).join('')}</div>
    <section class="card"><h2>Customer</h2>
      <div class="grid2 stack">
        <div class="field full"><label for="c-name">Name</label><input id="c-name" data-f="customer.name" value="${esc(c.name)}" autocomplete="off"></div>
        <div class="field"><label for="c-phone">Mobile</label><input id="c-phone" data-f="customer.phone" type="tel" inputmode="tel" value="${esc(c.phone)}"></div>
        <div class="field"><label for="c-email">Email</label><input id="c-email" data-f="customer.email" type="email" value="${esc(c.email)}"></div>
        <div class="field full"><label for="c-addr">Address</label><textarea id="c-addr" data-f="customer.address" rows="2" style="min-height:60px">${esc(c.address)}</textarea></div>
        <div class="field"><label for="c-site">Site / project</label><input id="c-site" data-f="site" value="${esc(q.site)}" placeholder="e.g. Kankarbagh residence"></div>
        <div class="field"><label for="c-gst">Customer GSTIN</label><input id="c-gst" data-f="customer.gstin" value="${esc(c.gstin)}" style="text-transform:uppercase"></div>
        <div class="field"><label for="q-date">Quote date</label><input id="q-date" data-f="date" type="date" value="${esc(q.date)}"></div>
        <div class="field"><label for="q-valid">Valid for (days)</label><input id="q-valid" class="num" data-f="validDays" data-num inputmode="numeric" value="${esc(q.validDays)}"></div>
      </div>
    </section>
    <section class="card"><div class="row" style="justify-content:space-between"><h2 class="sect">Windows & doors</h2>
      ${(q.items || []).length ? `<button class="btn small" data-act="reprice" title="Apply today's rates to every item">${ICON.refresh}Current rates</button>` : ''}</div>
      ${(q.items || []).length ? `<div>${q.items.map((it, i) => itemRow(it, i)).join('')}</div>` : `<p class="note">No items yet. Add each opening with its size; the elevation and price are worked out for you.</p>`}
      <button class="btn primary block" data-act="additem">${ICON.plus}Add window / door</button>
    </section>
    <section class="card"><h2>Charges & tax</h2>
      <div class="grid2">
        <div class="field"><label for="q-disc">Discount %</label><input id="q-disc" class="num" data-f="discPct" data-num inputmode="decimal" value="${esc(q.discPct)}"></div>
        <div class="field"><label for="q-tr">Transport ₹</label><input id="q-tr" class="num" data-f="transport" data-num inputmode="numeric" value="${esc(q.transport)}"></div>
        <label class="toggle full"><input type="checkbox" id="q-insto" data-f="installOn" data-bool ${q.installOn ? 'checked' : ''}>Include installation</label>
        <div class="field"><label for="q-inst">Installation ₹ / sq ft</label><input id="q-inst" class="num" data-f="installRate" data-num inputmode="decimal" value="${esc(q.installRate)}"></div>
        <div class="field"><label for="q-gst">GST %</label><input id="q-gst" class="num" data-f="gstPct" data-num inputmode="decimal" value="${esc(q.gstPct)}"></div>
        <label class="toggle full"><input type="checkbox" id="q-igst" data-f="igst" data-bool ${q.igst ? 'checked' : ''}>Customer is outside Bihar (charge IGST instead of CGST + SGST)</label>
      </div>
      <dl class="tot" id="tot">${totalsHtml(q)}</dl>
    </section>
    <section class="card"><h2>Notes on this quotation</h2>
      <div class="field"><label for="q-notes" class="lbl">Printed above the terms. Standard terms are in Settings.</label><textarea id="q-notes" data-f="notes" rows="3">${esc(q.notes)}</textarea></div>
    </section>
    <div class="stickyact"><div class="in"><div class="total"><span>Grand total</span><b id="gt">₹${inr(totals(q).grand)}</b></div>
      <button class="btn primary" data-act="pdf">${ICON.share}Share PDF</button></div></div>`;
}
function itemRow(it, i) {
  const T = TYPES[it.type] || { short: it.type }, p = priceItem(it);
  const del = st.confirm === 'deli' + i;
  return `<div class="item">
    <button class="thumb" data-edit="${i}" aria-label="Edit item ${i + 1}">${svgElev(it.type, it.w, it.h, { box: 100 })}</button>
    <button class="t" data-edit="${i}">${i + 1}. ${esc(T.short)} · ${esc(SERIES[it.series]?.name || '')}<small>${it.loc ? esc(it.loc) + ' · ' : ''}${esc(it.colour)} · ${esc(it.glass)}</small></button>
    <span class="a">₹${inr(p.total)}</span>
    <span class="d"><span class="tag">${inr(it.w)} × ${inr(it.h)}</span>${f1(p.charge)} sq ft × ${p.qty} @ ₹${inr(p.per)}${p.hw ? ' + hw' : ''}</span>
    <span class="acts">${del ? `<span class="confirm">Remove this item?</span><button class="btn small danger" data-deli-yes="${i}">Remove</button><button class="btn small" data-act="cancel">Keep</button>`
      : `<button class="btn small" data-edit="${i}">Edit</button><button class="btn small" data-dupi="${i}">Duplicate</button><button class="btn small" data-deli="${i}">Remove</button>`}</span>
  </div>`;
}
function totalsHtml(q) {
  const t = totals(q);
  const r = [[`Subtotal · ${f1(t.sq)} sq ft`, inr2(t.sub)]];
  if (t.disc) r.push([`Discount ${num(q.discPct)}%`, '− ' + inr2(t.disc)]);
  if (t.inst) r.push(['Installation', inr2(t.inst)]);
  if (t.tr) r.push(['Transport', inr2(t.tr)]);
  r.push(['Taxable value', inr2(t.taxable)]);
  if (num(q.gstPct)) { if (q.igst) r.push([`IGST ${num(q.gstPct)}%`, inr2(t.gst)]); else { r.push([`CGST ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); r.push([`SGST ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); } }
  if (Math.abs(t.round) >= 0.005) r.push(['Round off', (t.round > 0 ? '+ ' : '− ') + inr2(Math.abs(t.round))]);
  return r.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') +
    `<dt class="gl">Grand total</dt><dd class="gl grand">₹${inr(t.grand)}</dd><div class="words">Rupees ${words(t.grand)} only</div>`;
}
function refreshQuoteTotals() {
  const q = st.cur, t = $('#tot'), g = $('#gt');
  if (t) t.innerHTML = totalsHtml(q); if (g) g.textContent = '₹' + inr(totals(q).grand);
}

// ----- item configurator
function renderItem() {
  setTabs(false);
  const it = st.item, T = TYPES[it.type], s = SERIES[it.series];
  setBar(`<button class="iconbtn" data-act="back" aria-label="Back">${ICON.back}</button>
    <h1>${st.itemIdx >= 0 ? 'Edit item ' + (st.itemIdx + 1) : 'Add window / door'}<span class="sub">${esc(st.cur.no)}</span></h1>`);
  const opts = (list, val) => list.map(o => `<option ${o.name === val ? 'selected' : ''}>${esc(o.name)}</option>`).join('');
  const tiles = cat => TYPE_IDS.filter(k => TYPES[k].cat === cat).map(k =>
    `<button class="ttile" data-type="${k}" aria-pressed="${it.type === k}">${svgElev(k, TYPES[k].w, TYPES[k].h, { box: 100 })}${esc(TYPES[k].short)}</button>`).join('');
  $('#main').innerHTML = `
    <section class="card"><h2>Type</h2>
      <span class="lbl">Windows</span><div class="types">${tiles('Window')}</div>
      <span class="lbl">Doors</span><div class="types">${tiles('Door')}</div>
    </section>
    <section class="card"><h2>Okotech series</h2>
      <div class="seg series" role="group" aria-label="Profile series">${SER_IDS.map(k => `<button data-series="${k}" aria-pressed="${it.series === k}">${SERIES[k].name}</button>`).join('')}</div>
      <div class="spec"><span>Wall <b>${esc(s.wall)}</b></span><span>Section <b>${esc(s.body)}</b></span><span>Max height <b>${s.maxWin} mm</b> windows, <b>${s.maxDoor} mm</b> doors</span><span>${esc(s.reinf)}</span></div>
    </section>
    <section class="card"><h2>Size & details</h2>
      <div class="grid3">
        <div class="field"><label for="i-w">Width mm</label><input id="i-w" class="num" data-i="w" data-num inputmode="numeric" value="${esc(it.w)}"></div>
        <div class="field"><label for="i-h">Height mm</label><input id="i-h" class="num" data-i="h" data-num inputmode="numeric" value="${esc(it.h)}"></div>
        <div class="field"><label for="i-q">Qty</label><input id="i-q" class="num" data-i="qty" data-num inputmode="numeric" value="${esc(it.qty)}"></div>
      </div>
      <div class="field"><label for="i-loc">Mark / location</label><input id="i-loc" data-i="loc" value="${esc(it.loc)}" placeholder="e.g. W1 · Master bedroom"></div>
      <div class="grid2 stack">
        <div class="field"><label for="i-col">Colour / lamination</label><select id="i-col" data-i="colour">${COLOURS.map(c => `<option ${c === it.colour ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label for="i-lam">Laminated on</label><select id="i-lam" data-i="lam" ${it.colour === 'White' ? 'disabled' : ''}><option value="one" ${it.lam !== 'both' ? 'selected' : ''}>One side</option><option value="both" ${it.lam === 'both' ? 'selected' : ''}>Both sides</option></select></div>
        <div class="field"><label for="i-gl">Glass</label><select id="i-gl" data-i="glass">${opts(S.glass, it.glass)}</select></div>
        <div class="field"><label for="i-me">Mesh</label><select id="i-me" data-i="mesh">${opts(S.mesh, it.mesh)}</select></div>
        <div class="field"><label for="i-gr">Grill</label><select id="i-gr" data-i="grill">${opts(S.grill, it.grill)}</select></div>
        <div class="field"><label for="i-hw">Hardware</label><select id="i-hw" data-i="hw"><option value="std" ${it.hw !== 'prem' ? 'selected' : ''}>Standard</option><option value="prem" ${it.hw === 'prem' ? 'selected' : ''}>Premium (+₹${inr(S.hwPrem)} per unit)</option></select></div>
        <div class="field"><label for="i-rate">Special rate ₹/sq ft</label><input id="i-rate" class="num" data-i="rate" data-num inputmode="decimal" value="${esc(it.rate)}" placeholder="Rate list: ${inr((S.rates[it.type] || {})[it.series])}"><span class="hint">Leave empty to use the rate list.</span></div>
        <div class="field"><label for="i-note">Item note</label><input id="i-note" data-i="note" value="${esc(it.note)}" placeholder="Printed under the item"></div>
      </div>
    </section>
    <section class="card"><h2>Elevation & price</h2><div id="ipv">${itemPreview(it)}</div></section>
    <div class="stickyact"><div class="in"><div class="total"><span>Item total</span><b id="itot">₹${inr(priceItem(it, true).total)}</b></div>
      <button class="btn" data-act="back">Cancel</button><button class="btn primary" data-act="saveitem">${st.itemIdx >= 0 ? 'Update item' : 'Add to quote'}</button></div></div>`;
}
function itemPreview(it) {
  const p = priceItem(it, true), w = warnings(it);
  const r = [['Rate list' + (num(it.rate) > 0 ? ' (special)' : ''), p.base]];
  if (p.lam) r.push([`Lamination, ${it.lam === 'both' ? 'both sides' : 'one side'}`, p.lam]);
  if (p.gl) r.push([it.glass, p.gl]);
  if (p.me) r.push([it.mesh, p.me]);
  if (p.gr) r.push([it.grill, p.gr]);
  return `${w.length ? `<div class="warnlist">${w.map(x => `<div class="banner warn">${esc(x)}</div>`).join('')}</div>` : ''}
    <div class="preview">
      <div class="elev-box">${svgElev(it.type, it.w, it.h, { box: 160, dims: true })}</div>
      <dl class="brk">
        ${r.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${inr(v)}</dd>`).join('')}
        <dt class="sum">Rate per sq ft</dt><dd class="sum">₹${inr(p.per)}</dd>
        <dt>Actual area</dt><dd>${f1(p.area)} sq ft</dd>
        <dt>Chargeable${p.charge > p.area + .05 ? ` (min ${f1(p.min)})` : ''}</dt><dd>${f1(p.charge)} sq ft</dd>
        ${p.hw ? `<dt>Premium hardware</dt><dd>${inr(p.hw)}</dd>` : ''}
        <dt class="sum">Per unit</dt><dd class="sum">₹${inr(p.unit)}</dd>
        <dt>× ${p.qty}</dt><dd class="sum">₹${inr(p.total)}</dd>
      </dl>
    </div>`;
}
function refreshItemPreview() {
  const el = $('#ipv'); if (el) el.innerHTML = itemPreview(st.item);
  const t = $('#itot'); if (t) t.textContent = '₹' + inr(priceItem(st.item, true).total);
}

// ----- rates
function renderRates() {
  setTabs(true);
  setBar(`<h1>Rates<span class="sub">₹ per sq ft · saved automatically</span></h1>`);
  const lst = (key, title) => `<section class="card"><h2>${title} · ₹ per sq ft extra</h2><div class="lst">
      ${S[key].map((o, i) => `<div class="r"><input aria-label="${title} name" data-list="${key}" data-li="${i}" data-lk="name" value="${esc(o.name)}"><input class="num" aria-label="Rate" data-list="${key}" data-li="${i}" data-lk="rate" inputmode="decimal" value="${esc(o.rate)}"><button class="iconbtn" data-lrm="${key}" data-li="${i}" aria-label="Remove ${esc(o.name)}" ${S[key].length < 2 ? 'disabled' : ''}>${ICON.trash}</button></div>`).join('')}
      <button class="btn small" data-ladd="${key}" style="align-self:flex-start">${ICON.plus}Add option</button></div></section>`;
  const rows = cat => TYPE_IDS.filter(k => TYPES[k].cat === cat).map(k => `<tr><td>${esc(TYPES[k].name)}</td>${SER_IDS.map(s => `<td><input class="num" inputmode="decimal" aria-label="${esc(TYPES[k].short)} ${SERIES[s].name}" data-rate="${k}.${s}" value="${esc(S.rates[k][s])}"></td>`).join('')}</tr>`).join('');
  $('#main').innerHTML = `
    ${S.sample ? `<div class="banner warn"><div><b>These are sample rates.</b> Okotech does not publish prices. Replace them with your factory's selling rates; this notice goes away after your first change.</div></div>` : ''}
    <section class="card"><h2>Base rate · ₹ per sq ft · white, 5 mm clear glass, standard hardware</h2>
      <div class="rt"><table><thead><tr><th>Type</th>${SER_IDS.map(s => `<th class="s">${SERIES[s].name}</th>`).join('')}</tr></thead>
      <tbody><tr><td class="cat" colspan="4">Windows</td></tr>${rows('Window')}<tr><td class="cat" colspan="4">Doors</td></tr>${rows('Door')}</tbody></table></div>
    </section>
    <section class="card"><h2>Add-ons & rules</h2>
      <div class="grid2">
        <div class="field"><label for="r-l1">Lamination one side ₹/sq ft</label><input id="r-l1" class="num" data-set="lamOne" inputmode="decimal" value="${esc(S.lamOne)}"></div>
        <div class="field"><label for="r-l2">Lamination both sides ₹/sq ft</label><input id="r-l2" class="num" data-set="lamBoth" inputmode="decimal" value="${esc(S.lamBoth)}"></div>
        <div class="field"><label for="r-hw">Premium hardware ₹/unit</label><input id="r-hw" class="num" data-set="hwPrem" inputmode="decimal" value="${esc(S.hwPrem)}"></div>
        <div class="field"><label for="r-min">Minimum chargeable sq ft per unit</label><input id="r-min" class="num" data-set="minArea" inputmode="decimal" value="${esc(S.minArea)}"></div>
        <div class="field"><label for="r-inst">Installation ₹/sq ft (new quotes)</label><input id="r-inst" class="num" data-set="installRate" inputmode="decimal" value="${esc(S.installRate)}"></div>
      </div>
      <p class="note">Rates are copied into each item when you add it, so later rate changes don't alter quotes already sent. Use “Current rates” inside a quote to re-price it.</p>
    </section>
    ${lst('glass', 'Glass')}${lst('mesh', 'Mesh')}${lst('grill', 'Grill')}
    <section class="card"><h2>Okotech profile series</h2>
      ${SER_IDS.map(k => { const s = SERIES[k]; return `<div class="series-card"><span class="nm">${s.name}</span><dl>
        <dt>Wall</dt><dd>${esc(s.wall)}</dd><dt>Section</dt><dd>${esc(s.body)}</dd><dt>Max height</dt><dd>Windows ${s.maxWin} mm · Doors ${s.maxDoor} mm</dd><dt>Steel</dt><dd>${esc(s.reinf)}</dd></dl>
        <p class="note" style="grid-column:2">${esc(s.use)}</p></div>`; }).join('')}
      <p class="note">From okotech.in. All series are lead-free uPVC. Laminations: Golden Oak, Walnut, Rustic Oak, Dark Oak, Mahogany, Grey, Black. Sliding systems in 2, 3 and 4 track.</p>
    </section>`;
}

// ----- settings
function renderSettings() {
  setTabs(true);
  setBar(`<h1>Settings<span class="sub">Company, quotation format, backup</span></h1>`);
  const c = S.company, local = Store.mode === 'local';
  $('#main').innerHTML = `
    <section class="card"><h2>Company on the quotation</h2>
      <div class="grid2 stack">
        <div class="field full"><label for="s-name">Factory / company name</label><input id="s-name" data-co="name" value="${esc(c.name)}"></div>
        <div class="field full"><label for="s-addr">Address</label><textarea id="s-addr" data-co="address" rows="2" style="min-height:60px">${esc(c.address)}</textarea></div>
        <div class="field"><label for="s-ph">Phone</label><input id="s-ph" data-co="phone" type="tel" value="${esc(c.phone)}"></div>
        <div class="field"><label for="s-em">Email</label><input id="s-em" data-co="email" type="email" value="${esc(c.email)}"></div>
        <div class="field full"><label for="s-gst">GSTIN</label><input id="s-gst" data-co="gstin" value="${esc(c.gstin)}" style="text-transform:uppercase"></div>
        <div class="field full"><span class="lbl">Logo (optional)</span>
          <div class="row">${c.logo ? `<img class="logo" src="${c.logo}" alt="Company logo">` : ''}
            <label class="btn small" for="s-logo">${c.logo ? 'Change logo' : 'Add logo'}</label><input id="s-logo" type="file" accept="image/*" hidden>
            ${c.logo ? `<button class="btn small" data-act="rmlogo">Remove</button>` : ''}</div></div>
      </div>
    </section>
    <section class="card"><h2>Quotation format</h2>
      <div class="grid2">
        <div class="field"><label for="s-pre">Number prefix</label><input id="s-pre" data-set="prefix" data-str value="${esc(S.prefix)}"></div>
        <div class="field"><label for="s-seq">Next number</label><input id="s-seq" class="num" data-set="nextSeq" inputmode="numeric" value="${esc(S.nextSeq)}"></div>
        <div class="field"><label for="s-gstp">Default GST %</label><input id="s-gstp" class="num" data-set="gstPct" inputmode="decimal" value="${esc(S.gstPct)}"></div>
        <div class="field"><label for="s-val">Valid for (days)</label><input id="s-val" class="num" data-set="validDays" inputmode="numeric" value="${esc(S.validDays)}"></div>
        <p class="note full">Next quotation: <span class="mono">${esc(quoteNo(Math.round(num(S.nextSeq)) || 1, today()))}</span></p>
      </div>
      <div class="field"><label for="s-terms">Terms & conditions</label><textarea id="s-terms" data-set="terms" data-str rows="8">${esc(S.terms)}</textarea></div>
      <div class="field"><label for="s-bank">Bank details</label><textarea id="s-bank" data-set="bank" data-str rows="4" placeholder="Account name, bank, account no., IFSC, UPI ID">${esc(S.bank)}</textarea></div>
    </section>
    <section class="card"><h2>Backup</h2>
      <p class="note">${local ? 'Quotations are stored on this phone only. Uninstalling the app or clearing its data deletes them, so share a backup file to WhatsApp, email or Drive regularly.' : 'Quotations are saved to your claude.ai account and are available wherever you open this page.'} You have ${quotes.length} quotation${quotes.length === 1 ? '' : 's'}.</p>
      ${st.importData ? `<div class="banner info"><div>Restore ${st.importData.quotes.length} quotation${st.importData.quotes.length === 1 ? '' : 's'} and replace your settings and rates with the ones in this backup? Quotations with the same number are overwritten.</div>
        <button class="btn small primary" data-act="import-yes">Restore</button><button class="btn small" data-act="import-no">Cancel</button></div>` : ''}
      <div class="row"><button class="btn" data-act="export">${ICON.share}Share backup file</button>
        <label class="btn" for="s-imp">Restore from backup</label><input id="s-imp" type="file" accept=".json,application/json" hidden></div>
    </section>
    <section class="card"><h2>About</h2>
      <p class="note">GrihaTech v1.0 · Okotech profile data from okotech.in (Ö5, Ö7, Ö10 series). Profile specifications can change; confirm limits with Okotech for unusual sizes.</p>
    </section>`;
}

// ---------------- events ----------------
function setPath(o, path, v) { const k = path.split('.'); let t = o; for (let i = 0; i < k.length - 1; i++) t = t[k[i]] = t[k[i]] || {}; t[k[k.length - 1]] = v; }

document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-open]'); if (!b) return;
  const d = b.dataset;
  if (d.nav) { if (st.view === 'quote') leaveQuote(); go(d.nav); return; }
  if (d.open) { openQuote(d.open); return; }
  if (d.status) { st.status = d.status; renderList(); return; }
  if (d.setstatus) { st.cur.status = d.setstatus; persistQuote(st.cur); renderQuote(); return; }
  if (d.edit !== undefined) { st.itemIdx = +d.edit; st.item = clone(st.cur.items[+d.edit]); go('item'); return; }
  if (d.dupi !== undefined) { const c = clone(st.cur.items[+d.dupi]); c.id = uid('i'); st.cur.items.splice(+d.dupi + 1, 0, c); persistQuote(st.cur); renderQuote(); return; }
  if (d.deli !== undefined) { st.confirm = 'deli' + d.deli; renderQuote(); return; }
  if (d.deliYes !== undefined) { st.cur.items.splice(+d.deliYes, 1); st.confirm = null; persistQuote(st.cur); renderQuote(); return; }
  if (d.type) {
    const it = st.item, old = TYPES[it.type], nt = TYPES[d.type];
    if (old.cat !== nt.cat || (num(it.w) === old.w && num(it.h) === old.h)) { it.w = nt.w; it.h = nt.h; }
    if (nt.mesh && it.mesh === 'No mesh') it.mesh = (S.mesh[1] || S.mesh[0]).name;
    it.type = d.type; renderItem(); return;
  }
  if (d.series) { st.item.series = d.series; renderItem(); return; }
  if (d.ladd) { S[d.ladd].push({ name: 'New option', rate: 0 }); S.sample = false; persistSettings(); renderRates(); return; }
  if (d.lrm) { if (S[d.lrm].length > 1) { S[d.lrm].splice(+d.li, 1); S.sample = false; persistSettings(); renderRates(); } return; }
  switch (d.act) {
    case 'new': newQuote(); break;
    case 'back': back(); break;
    case 'cancel': st.confirm = null; render(); break;
    case 'additem': st.itemIdx = -1; st.item = newItem(); go('item'); break;
    case 'saveitem': {
      const it = st.item;
      it.w = Math.round(num(it.w)); it.h = Math.round(num(it.h)); it.qty = Math.max(1, Math.round(num(it.qty)) || 1);
      if (it.w <= 0 || it.h <= 0) { toast('Enter width and height in millimetres.'); break; }
      it.snap = liveSnap(it);
      if (st.itemIdx >= 0) st.cur.items[st.itemIdx] = it; else st.cur.items.push(it);
      st.item = null; persistQuote(st.cur); go('quote'); break;
    }
    case 'reprice': st.cur.items.forEach(it => { it.snap = liveSnap(it); }); persistQuote(st.cur); renderQuote(); toast("Re-priced with today's rates."); break;
    case 'pdf': sharePdf(st.cur); break;
    case 'dup': {
      const src = st.cur; leaveQuote();
      const seq = Math.max(1, Math.round(num(S.nextSeq)) || 1), date = today();
      const q = clone(src); Object.assign(q, { id: uid('q'), seq, no: quoteNo(seq, date), date, status: 'Draft', createdAt: new Date().toISOString() });
      q.items.forEach(i => i.id = uid('i'));
      S.nextSeq = seq + 1; persistSettings(true);
      st.cur = q; persistQuote(q, true); go('quote'); toast(`Copied to ${q.no}`); break;
    }
    case 'delq': st.confirm = 'delq'; renderQuote(); window.scrollTo(0, 0); break;
    case 'delq-yes': { const id = st.cur.id; quotes = quotes.filter(x => x.id !== id); Store.deleteQuote(id).catch(err => toast('Could not delete: ' + (err.message || err.code))); st.cur = null; go('list'); toast('Quotation deleted'); break; }
    case 'rmlogo': S.company.logo = ''; persistSettings(true); renderSettings(); break;
    case 'export': {
      const data = { app: 'upvc-quote', v: 1, exportedAt: new Date().toISOString(), settings: S, quotes };
      outputFile(`GrihaTech-backup-${today()}.json`, 'application/json', strToB64(JSON.stringify(data)), 'GrihaTech backup'); break;
    }
    case 'import-no': st.importData = null; renderSettings(); break;
    case 'import-yes': {
      const data = st.importData; st.importData = null;
      S = normalizeSettings(data.settings); persistSettings(true);
      const byId = new Map(quotes.map(q => [q.id, q]));
      (async () => { for (const q of data.quotes) { byId.set(q.id, q); await Store.saveQuote(q).catch(() => {}); } quotes = [...byId.values()]; toast(`Restored ${data.quotes.length} quotations`); renderSettings(); })();
      break;
    }
  }
});

document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  const val = d.bool !== undefined ? el.checked : (d.num !== undefined ? el.value : el.value);
  if (d.f && st.cur) {
    let v = val; if (d.num !== undefined) v = el.value === '' ? '' : num(el.value);
    if (d.f === 'customer.gstin') v = String(v).toUpperCase();
    setPath(st.cur, d.f, v); persistQuote(st.cur); refreshQuoteTotals(); return;
  }
  if (d.i && st.item) {
    st.item[d.i] = d.num !== undefined ? (el.value === '' ? '' : num(el.value)) : el.value;
    if (d.i === 'colour') { const lam = $('#i-lam'); if (lam) lam.disabled = el.value === 'White'; }
    if (d.i === 'series' || d.i === 'type') renderItem(); else refreshItemPreview();
    return;
  }
  if (d.rate) { const [k, s] = d.rate.split('.'); S.rates[k][s] = num(el.value); S.sample = false; persistSettings(); return; }
  if (d.set) { S[d.set] = d.str !== undefined ? el.value : num(el.value); if (['lamOne', 'lamBoth', 'hwPrem', 'minArea', 'installRate'].includes(d.set)) S.sample = false; persistSettings(); return; }
  if (d.co) { S.company[d.co] = d.co === 'gstin' ? el.value.toUpperCase() : el.value; persistSettings(); return; }
  if (d.list) { const o = S[d.list][+d.li]; if (o) { o[d.lk] = d.lk === 'rate' ? num(el.value) : el.value; S.sample = false; persistSettings(); } return; }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.bool !== undefined) el.dispatchEvent(new Event('input', { bubbles: true }));
  if (el.tagName === 'SELECT' && (el.dataset.i || el.dataset.f)) el.dispatchEvent(new Event('input', { bubbles: true }));
  if (el.id === 's-logo' && el.files[0]) {
    const f = el.files[0], img = new Image(), r = new FileReader();
    r.onload = () => { img.onload = () => {
      const sc = Math.min(1, 360 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
      S.company.logo = cv.toDataURL('image/jpeg', 0.85); persistSettings(true); renderSettings();
    }; img.onerror = () => toast('That file is not an image the app can read.'); img.src = r.result; };
    r.readAsDataURL(f);
  }
  if (el.id === 's-imp' && el.files[0]) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        if (data.app !== 'upvc-quote' || !Array.isArray(data.quotes)) throw new Error('bad');
        st.importData = data; renderSettings();
      } catch (err) { toast('This is not a GrihaTech backup file.'); }
    };
    r.readAsText(el.files[0]);
  }
});

// ---------------- boot ----------------
(async function boot() {
  let first = true;
  await Store.init(
    qs => {
      quotes = (qs || []).filter(q => q && q.id && q.customer);
      if (!first && st.view === 'list') renderList();
    },
    s => {
      const incoming = normalizeSettings(s);
      if (first || st.view !== 'settings' && st.view !== 'rates') S = incoming;
    }
  );
  first = false;
  if (Store.mode === 'local' && !window.NativeBridge && !localStorage.getItem('upvcq.settings')) {
    try { localStorage.setItem('upvcq.settings', JSON.stringify(S)); } catch (e) { /* storage blocked */ }
  }
  render();
})();
})();
