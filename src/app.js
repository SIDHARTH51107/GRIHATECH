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

// ---------------- reference data & pricing engine (src/engine.js) ----------------
const E = window.GTEngine;
const { SERIES, SER_IDS, TYPES, TYPE_IDS, CATS } = E;
const COLOURS = ['White', 'Golden Oak', 'Walnut', 'Rustic Oak', 'Dark Oak', 'Mahogany', 'Grey', 'Black'];
const STATUSES = ['Draft', 'Sent', 'Approved', 'Lost'];
const CAT_LABEL = { Window: 'Windows', Ventilator: 'Ventilators', Door: 'Doors' };
const SYM_OPEN = new Set(['cl', 'cr', 'tt']);
const DEFAULT_TERMS = [
  'Prices are for the sizes listed. Final billing on actual sizes measured at site.',
  'Payment: 50% advance with order, 40% before dispatch, 10% after installation.',
  'Delivery within 15–20 working days from order confirmation and final site measurement.',
  'Civil work, scaffolding, finishing around frames and electrical work are in the client\'s scope.',
  'Profiles: Okotech lead-free uPVC with galvanised steel reinforcement. 25-year profile warranty, 1-year hardware warranty.',
  'Any change in size, glass or design after confirmation will be charged extra.'
].map((t, i) => `${i + 1}. ${t}`).join('\n');

function defaultSettings() {
  return {
    v: 2,
    company: { name: 'GrihaTech', address: 'Near Coca-Cola new godown, Polsion Road, Digha, Patna', phone: '9135182889', email: 'grihatechupvc@gmail.com', gstin: '', logo: '' },
    prefix: 'GT', nextSeq: 1, validDays: 15,
    terms: DEFAULT_TERMS, bank: '',
    st: E.defaultStructure(),
    profiles: E.defaultProfiles(), ri: E.defaultRI(), cons: E.defaultConsumables(),
    hw: clone(E.HW_DEF), glass: clone(E.GLASS_DEF), mesh: clone(E.MESH_DEF),
    profEst: { O5: { slFrame2: 1, slMesh: 1, cmDoor: 1 }, O7: 'all', O10: 'all' }
  };
}
function normalizeSettings(s) {
  const d = defaultSettings();
  if (!s || typeof s !== 'object') return d;
  const o = Object.assign({}, d);
  for (const k of ['prefix', 'nextSeq', 'validDays', 'terms', 'bank']) if (s[k] !== undefined) o[k] = s[k];
  o.company = Object.assign({}, d.company, s.company || {});
  if (s.v === 2) {
    o.st = Object.assign({}, d.st, s.st || {});
    o.profiles = {}; o.ri = {};
    for (const k of SER_IDS) { o.profiles[k] = Object.assign({}, d.profiles[k], (s.profiles || {})[k] || {}); o.ri[k] = Object.assign({}, d.ri[k], (s.ri || {})[k] || {}); }
    o.cons = { sl: Object.assign({}, d.cons.sl, (s.cons || {}).sl || {}), cm: Object.assign({}, d.cons.cm, (s.cons || {}).cm || {}) };
    o.hw = d.hw.map(h => { const x = (s.hw || []).find(y => y.id === h.id); return x ? Object.assign({}, h, { rate: x.rate, est: x.est }) : h; });
    for (const k of ['glass', 'mesh']) if (Array.isArray(s[k]) && s[k].length) o[k] = s[k];
    if (s.profEst) o.profEst = s.profEst;
  } else if (s.gstPct !== undefined) {
    o.st.gst = num(s.gstPct);   // v1 settings: keep GST, everything else moves to the new rate master
  }
  return o;
}
// Rates in the shape the engine wants
function rateSet() {
  return { profiles: S.profiles, ri: S.ri, cons: S.cons, st: S.st,
    hw: Object.fromEntries(S.hw.map(h => [h.id, num(h.rate)])),
    glass: Object.fromEntries(S.glass.map(g => [g.name, num(g.rate)])),
    mesh: Object.fromEntries(S.mesh.map(g => [g.name, num(g.rate)])) };
}
const isEst = (series, role) => S.profEst && (S.profEst[series] === 'all' || (S.profEst[series] && S.profEst[series][role]));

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
function fixItem(it) {
  const T = TYPES[it.type]; if (!T) return it;
  if (!S.glass.some(g => g.name === it.glass)) it.glass = S.glass[0].name;
  if (!S.mesh.some(g => g.name === it.mesh)) it.mesh = S.mesh[0].name;
  if (!SER_IDS.includes(it.series)) it.series = 'O5';
  return it;
}
// Each saved item keeps its costing (it.calc), so later rate changes don't alter quotes already sent.
function priceItem(it, live) {
  const c = (!live && it.calc && it.calc.v === 2) ? it.calc : E.cost(fixItem(it), rateSet());
  const qty = Math.max(1, Math.round(num(it.qty) || 1));
  return Object.assign({}, c, { qty, total: Math.round(c.unit * qty * 100) / 100, sqftTot: c.areaSqft * qty });
}
function totals(q) {
  let basic = 0, sq = 0, units = 0;
  for (const it of q.items || []) { const p = priceItem(it); basic += p.total; sq += p.sqftTot; units += p.qty; }
  const disc = basic * num(q.discPct) / 100;
  const sub = basic - disc;
  const tr = num(q.transport), ld = num(q.loading);
  const project = sub + tr + ld;
  const gst = project * num(q.gstPct) / 100;
  const raw = project + gst, grand = Math.round(raw);
  return { basic, sq, sqm: sq / E.SQFT_PER_SQM, units, disc, sub, tr, ld, project, gst, round: grand - raw, grand };
}
function warnings(it) {
  const out = [], s = SERIES[it.series], t = TYPES[it.type]; if (!s || !t) return out;
  const isDoor = t.cat === 'Door', max = isDoor ? s.maxDoor : s.maxWin;
  const fxp = E.fixedParts(it), hOpen = fxp.any ? fxp.core.h : num(it.h);   // the limit is for the openable part
  if (hOpen > max) {
    const better = SER_IDS.find(k => (isDoor ? SERIES[k].maxDoor : SERIES[k].maxWin) >= hOpen);
    out.push(`Okotech lists ${s.name} ${isDoor ? 'doors' : 'windows'} up to ${max} mm high. This is ${inr(hOpen)} mm${fxp.any ? ' (openable part)' : ''}.` + (better ? ` Use ${SERIES[better].name}.` : ' This is above every series limit; check with Okotech.'));
  }
  const f = E.fixedParts(it);
  if (f.t !== Math.round(num(it.fxT)) || f.b !== Math.round(num(it.fxB)) || f.l !== Math.round(num(it.fxL)) || f.r !== Math.round(num(it.fxR)))
    out.push(`The fixed parts are bigger than this size allows. The app has reduced them to ${fxText(it)} so the openable part is at least ${E.MIN_CORE} mm.`);
  else if (f.any && (f.core.w < 400 || f.core.h < 400)) out.push(`The openable part is only ${inr(f.core.w)} × ${inr(f.core.h)} mm. Check the fixed sizes.`);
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
// it (optional): the item, so fixed parts added with fxT/fxB/fxL/fxR are drawn round the chosen type
function drawElev(G, typeId, x, y, W, H, it, ftIn) {
  const T = TYPES[typeId]; if (!T) return;
  const fx = it ? E.fixedParts(it) : null;
  if (fx && fx.any && num(it.w) > 0 && num(it.h) > 0) {
    const kx = W / num(it.w), ky = H / num(it.h), ftF = Math.min(W, H) * 0.07;
    for (const [rx, ry, rw, rh] of fx.rects) drawFixed(G, x + rx * kx, y + ry * ky, rw * kx, rh * ky, ftF);
    drawElev(G, typeId, x + fx.core.x * kx, y + fx.core.y * ky, fx.core.w * kx, fx.core.h * ky, null, ftF);
    return;
  }
  const ft = ftIn ? Math.min(ftIn, Math.min(W, H) * 0.12) : Math.min(W, H) * 0.07;
  G.rect(x, y, W, H, 'frame');
  const ix = x + ft, iy = y + ft, iw = W - 2 * ft, ih = H - 2 * ft;
  G.rect(ix, iy, iw, ih, 'inner');
  for (const [px, py, pw, ph, k, mesh] of T.p) {
    const g = ft * 0.35;
    const sx = ix + px * iw + g, sy = iy + py * ih + g, sw = pw * iw - 2 * g, sh = ph * ih - 2 * g;
    if (k === 'fx' || k === 'fan' || k === 'lv') { G.rect(sx - g * .6, sy - g * .6, sw + g * 1.2, sh + g * 1.2, k === 'lv' ? 'sash' : 'glass'); }
    else if (k === 'pn') { G.rect(sx - g * .6, sy - g * .6, sw + g * 1.2, sh + g * 1.2, 'sash'); }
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
      case 'bh': G.line(sx, sy, cx, sy + sh, 'symd'); G.line(sx + sw, sy, cx, sy + sh, 'symd'); break;
      case 'lv': { const n = Math.max(3, Math.round(sh / (m * 0.18))); for (let i = 1; i < n; i++) { const yy = sy + sh * i / n; G.rect(sx + m * .05, yy - sh / n * .32, sw - m * .1, sh / n * .5, 'glass'); } break; }
      case 'fan': { const r = m * .36; G.circle ? G.circle(cx, cy, r, 'sym') : G.line(cx - r, cy, cx + r, cy, 'sym'); G.line(cx - r * .9, cy, cx + r * .9, cy, 'sym'); G.line(cx, cy - r * .9, cx, cy + r * .9, 'sym'); break; }
      case 'pn': G.line(sx + sw * .15, sy + sh * .15, sx + sw * .85, sy + sh * .85, 'mesh'); G.line(sx + sw * .85, sy + sh * .15, sx + sw * .15, sy + sh * .85, 'mesh'); break;
      case 'tt': G.line(sx + sw, sy, sx, cy, 'symd'); G.line(sx + sw, sy + sh, sx, cy, 'symd'); G.line(sx, sy, cx, sy + sh, 'symd'); G.line(sx + sw, sy, cx, sy + sh, 'symd'); break;
      case 'fx': G.text(cx, cy, 'F', Math.max(4, m * 0.26), 'label'); break;
    }
  }
}
function drawFixed(G, x, y, W, H, ftF) {
  const ft = Math.min(ftF, Math.min(W, H) * 0.2);
  G.rect(x, y, W, H, 'frame');
  G.rect(x + ft, y + ft, W - 2 * ft, H - 2 * ft, 'glass');
  G.text(x + W / 2, y + H / 2, 'F', Math.max(1.2, Math.min(W, H) * 0.42), 'label');
}
// "top 450 · right 600 mm" for the fixed parts of an item, '' if none
function fxText(it) {
  const f = E.fixedParts(it); if (!f.any) return '';
  return [['top', f.t], ['bottom', f.b], ['left', f.l], ['right', f.r]].filter(x => x[1]).map(([k, v]) => `${k} ${inr(v)}`).join(' · ') + ' mm';
}
function fxShort(it) {
  const f = E.fixedParts(it); if (!f.any) return '';
  const s = [['top', f.t], ['bottom', f.b], ['left', f.l], ['right', f.r]].filter(x => x[1]).map(x => x[0]);
  return ' + fixed ' + (s.length > 1 ? s.slice(0, -1).join(', ') + ' & ' + s[s.length - 1] : s[0]);
}
function fitBox(w, h, maxW, maxH) {
  let ar = num(w) > 0 && num(h) > 0 ? num(w) / num(h) : 1; ar = Math.min(4, Math.max(0.25, ar));
  let W = maxW, H = W / ar; if (H > maxH) { H = maxH; W = H * ar; } return { W, H };
}
function svgElev(typeId, w, h, opt = {}) {
  const box = opt.box || 100, dims = !!opt.dims, it = opt.it || null;
  const fx = it ? E.fixedParts(it) : null;
  const vChain = dims && fx && (fx.t || fx.b), hChain = dims && fx && (fx.l || fx.r);
  const { W, H } = fitBox(w, h, box, box * 0.82);
  const padL = dims ? 22 : 1, padB = dims ? 20 : 1, padT = hChain ? 19 : 1, padR = vChain ? 20 : 1;
  const out = [];
  const G = {
    rect: (x, y, ww, hh, r) => out.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0, ww).toFixed(2)}" height="${Math.max(0, hh).toFixed(2)}" class="e-${r}"/>`),
    line: (x1, y1, x2, y2, r) => out.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="e-${r}"/>`),
    text: (x, y, s, sz, r) => out.push(`<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${sz.toFixed(1)}" text-anchor="middle" dominant-baseline="central" class="e-${r}">${esc(s)}</text>`),
    circle: (x, y, rr, r) => out.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${rr.toFixed(2)}" class="e-${r}"/>`)
  };
  drawElev(G, typeId, padL, padT, W, H, it);
  if (vChain) {   // fixed top / bottom sizes on the right
    const xr = padL + W + 7, ky = H / num(h);
    const segs = [fx.t, fx.core.h, fx.b].filter(v => v > 0);
    let yy = padT; G.line(xr, padT, xr, padT + H, 'dim'); G.line(xr - 3, yy, xr + 3, yy, 'dim');
    for (const v of segs) {
      const y2 = yy + v * ky; G.line(xr - 3, y2, xr + 3, y2, 'dim');
      const ym = (yy + y2) / 2;
      out.push(`<text x="${(xr + 6).toFixed(1)}" y="${ym.toFixed(1)}" font-size="6" text-anchor="middle" transform="rotate(-90 ${(xr + 6).toFixed(1)} ${ym.toFixed(1)})" class="e-dimt">${inr(v)}</text>`);
      yy = y2;
    }
  }
  if (hChain) {   // fixed left / right sizes along the top
    const yt = padT - 8, kx = W / num(w);
    const segs = [fx.l, fx.core.w, fx.r].filter(v => v > 0);
    let xx = padL; G.line(padL, yt, padL + W, yt, 'dim'); G.line(xx, yt - 3, xx, yt + 3, 'dim');
    for (const v of segs) {
      const x2 = xx + v * kx; G.line(x2, yt - 3, x2, yt + 3, 'dim');
      out.push(`<text x="${((xx + x2) / 2).toFixed(1)}" y="${(yt - 4).toFixed(1)}" font-size="6" text-anchor="middle" class="e-dimt">${inr(v)}</text>`);
      xx = x2;
    }
  }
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
    text: (x, y, s, sz) => { font(Math.min(12, sz * 2.83), 'bold', ACC); doc.text(s, x, y, { align: 'center', baseline: 'middle' }); },
    circle: (x, y, r) => { doc.setLineDashPattern([], 0); doc.setDrawColor(...ACC); doc.setLineWidth(.3); doc.circle(x, y, r, 'S'); }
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
  for (const k of usedSeries) { const s = SERIES[k]; for (const l of doc.splitTextToSize(`Okotech ${s.name}: wall ${s.wall}; galvanised steel reinforcement`, CW / 2 - 4)) { doc.text(l, M + CW / 2 + 4, sy); sy += 3.8; } }
  y = Math.max(cy, sy) + 4;

  // ---- items table
  const col = { no: M, el: M + 7, desc: M + 37, size: M + 104, area: M + 126, qty: M + 140, rate: M + 145, amt: PW - M };
  const head = () => {
    doc.setFillColor(...SOFT); doc.rect(M, y, CW, 7, 'F');
    font(7.5, 'bold', MUTED);
    doc.text('#', col.no + 1, y + 4.6); doc.text('ELEVATION', col.el, y + 4.6); doc.text('DESCRIPTION', col.desc, y + 4.6);
    doc.text('W × H (mm)', col.size, y + 4.6); doc.text('SQ FT', col.area + 12, y + 4.6, { align: 'right' }); doc.text('QTY', col.qty + 7, y + 4.6, { align: 'right' });
    doc.text('UNIT PRICE', col.rate + 17, y + 4.6, { align: 'right' }); doc.text('AMOUNT', col.amt, y + 4.6, { align: 'right' });
    y += 9;
  };
  const footerSpace = 14;
  const newPage = () => { doc.addPage(); y = M; head(); };
  head();
  (q.items || []).forEach((it, i) => {
    const T = TYPES[it.type] || { name: it.type }, p = priceItem(it);
    const lines = [
      [`${T.name}`, 'bold'],
      [`Okotech ${SERIES[it.series]?.name || ''} ${T.k === 'sl' ? 'sliding' : 'casement'} series · ${it.colour}${it.colour !== 'White' ? (it.lam === 'both' ? ' (both sides)' : ' (one side)') : ''}`, 'normal'],
      [`Glass: ${it.glass}${hasMesh(it) ? ' · Mesh: ' + it.mesh : ''}${T.louver ? ' · Louvers: ' + (it.louverGlass || '5MM PINHEAD GLASS') : ''}`, 'normal']
    ];
    if (fxText(it)) lines.push([`Fixed glass: ${fxText(it)}${it.fxGlass && it.fxGlass !== it.glass ? ' · ' + it.fxGlass : ''}`, 'normal']);
    if (T.open) lines.push([`Opening: ${it.open === 'in' ? 'Inward' : 'Outward'}`, 'normal']);
    if (it.loc) lines.unshift([`${it.loc}`, 'bolditalic']);
    if (it.note) lines.push([it.note, 'italic']);
    font(8.5);
    const wrapped = lines.map(([s, f]) => [doc.splitTextToSize(s, 64), f]);
    const textH = wrapped.reduce((n, [ls]) => n + ls.length * 3.7, 0);
    const rowH = Math.max(26, textH + 4);
    if (y + rowH > PH - M - footerSpace) newPage();
    font(9, 'normal', MUTED); doc.text(String(i + 1), col.no + 1, y + 4);
    const fb = fitBox(it.w, it.h, 26, 22);
    drawElev(PG, it.type, col.el + (26 - fb.W) / 2, y + 1 + (22 - fb.H) / 2, fb.W, fb.H, it);
    let ty = y + 3.5;
    for (const [ls, f] of wrapped) { font(8.5, f, f === 'normal' ? MUTED : INK); for (const l of ls) { doc.text(l, col.desc, ty); ty += 3.7; } }
    font(9.5, 'bold'); doc.text(`${inr(it.w)} × ${inr(it.h)}`, col.size, y + 4);
    font(9, 'normal');
    doc.text(f1(p.areaSqft), col.area + 12, y + 4, { align: 'right' });
    doc.text(String(p.qty), col.qty + 7, y + 4, { align: 'right' });
    doc.text(inr(p.unit), col.rate + 17, y + 4, { align: 'right' });
    font(7, 'normal', MUTED); doc.text(`${inr(p.perSqft)}/sq ft`, col.rate + 17, y + 7.5, { align: 'right' }); font(9, 'normal');
    font(9.5, 'bold'); doc.text(inr(p.total), col.amt, y + 4, { align: 'right' });
    y += rowH;
    doc.setDrawColor(...LINE); doc.setLineWidth(.2); doc.line(M, y - 1.5, PW - M, y - 1.5);
  });
  if (!(q.items || []).length) { font(9, 'italic', MUTED); doc.text('No items added.', col.desc, y + 4); y += 10; }

  // ---- totals
  const rows = [['Basic value', inr2(t.basic)]];
  if (t.disc) { rows.push([`Discount (${num(q.discPct)}%)`, '- ' + inr2(t.disc)]); rows.push(['Sub total', inr2(t.sub)]); }
  if (t.tr) rows.push(['Transportation cost', inr2(t.tr)]);
  if (t.ld) rows.push(['Loading and unloading', inr2(t.ld)]);
  rows.push(['Total project cost', inr2(t.project)]);
  if (num(q.gstPct)) {
    if (q.igst) rows.push([`IGST @ ${num(q.gstPct)}%`, inr2(t.gst)]);
    else { rows.push([`CGST @ ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); rows.push([`SGST @ ${num(q.gstPct) / 2}%`, inr2(t.gst / 2)]); }
  }
  if (Math.abs(t.round) >= 0.005) rows.push(['Round off', (t.round > 0 ? '+ ' : '- ') + inr2(Math.abs(t.round))]);
  const totH = rows.length * 5 + 23;
  if (y + totH > PH - M - footerSpace) { doc.addPage(); y = M; }
  const tx = M + CW * 0.48, tw = PW - M - tx;
  y += 2;
  font(8.5, 'normal', MUTED); doc.text(`${t.units} unit${t.units === 1 ? '' : 's'} · ${f1(t.sq)} sq ft (${t.sqm.toFixed(2)} sq m) · prices include fabrication and installation`, M, y + 3); y += 7;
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
    discPct: 0, transport: num(S.st.transport), loading: num(S.st.loading), gstPct: num(S.st.gst), igst: false, notes: '',
    createdAt: new Date().toISOString()
  };
  S.nextSeq = seq + 1; persistSettings(true);
  quotes.push(q); st.cur = q; go('quote');
}
function openQuote(id) { const q = quotes.find(x => x.id === id); if (!q) return; st.cur = clone(q); go('quote'); }
function newItem(cat) {
  const prev = (st.cur.items || [])[st.cur.items.length - 1];
  const t = prev && (!cat || TYPES[prev.type].cat === cat) ? prev.type : (cat === 'Door' ? 'CD1' : cat === 'Ventilator' ? 'VLE' : 'SW3M');
  return { id: uid('i'), type: t, series: prev ? prev.series : (cat === 'Door' ? 'O7' : 'O5'), w: TYPES[t].w, h: TYPES[t].h, qty: 1, loc: '',
    colour: prev ? prev.colour : 'White', lam: prev ? prev.lam : 'one', glass: prev ? prev.glass : S.glass[0].name,
    louverGlass: '5MM PINHEAD GLASS', mesh: S.mesh[0].name, addMesh: false, open: 'out', extra: '', rate: '', note: '',
    fxT: '', fxB: '', fxL: '', fxR: '', fxGlass: '' };
}
const hasMesh = it => { const T = TYPES[it.type]; return T && ((T.k === 'sl' && T.nM > 0) || (it.addMesh && T.cat === 'Window' && T.k === 'cm' && T.p.some(x => SYM_OPEN.has(x[4])))); };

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
  setBar(`<h1>Quotations<span class="sub">${esc(S.company.name || 'GrihaTech')} · Okotech uPVC · EvA costing</span></h1>`);
  const ym = today().slice(0, 7);
  const month = quotes.filter(q => (q.date || '').slice(0, 7) === ym);
  const mVal = month.reduce((n, q) => n + totals(q).grand, 0);
  const won = month.filter(q => q.status === 'Approved').reduce((n, q) => n + totals(q).grand, 0);
  const qs = st.q.trim().toLowerCase();
  const list = quotes.filter(q => (st.status === 'All' || q.status === st.status) &&
      (!qs || [q.no, q.customer.name, q.customer.phone, q.site].join(' ').toLowerCase().includes(qs)))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.seq || 0) - (a.seq || 0));
  const counts = {}; for (const q of quotes) counts[q.status] = (counts[q.status] || 0) + 1;
  const noCo = !S.company.gstin, setup = noCo;
  $('#main').innerHTML = `
    ${setup ? `<div class="banner warn"><div><b>Finish setup.</b> Add your GSTIN and bank details in Settings so they print on quotations.</div>
      <button class="btn small" data-nav="settings">Open Settings</button></div>` : ''}
    <div class="stats"><div><span>This month</span><b>${month.length}</b></div><div><span>Quoted ₹</span><b>${short(mVal)}</b></div><div><span>Approved ₹</span><b>${short(won)}</b></div></div>
    <div class="field"><input id="search" type="search" placeholder="Search customer, phone, site or quote no." value="${esc(st.q)}" aria-label="Search quotations"></div>
    <div class="chips" role="group" aria-label="Filter by status">${['All', ...STATUSES].map(s => `<button class="chip" data-status="${s}" aria-pressed="${st.status === s}">${s}${s !== 'All' && counts[s] ? ' · ' + counts[s] : ''}</button>`).join('')}</div>
    <div class="qlist">${list.length ? list.map(q => {
      const t = totals(q);
      return `<button class="qcard" data-open="${esc(q.id)}">
        <span class="no">${esc(q.no)}</span><span class="no" style="text-align:right">${dmy(q.date)}</span>
        <span class="cust">${esc(q.customer.name || 'Unnamed customer')}</span><span class="amt">₹${inr(t.grand)}</span>
        <span class="meta"><span class="pill ${q.status}">${q.status}</span>${t.units} unit${t.units === 1 ? '' : 's'} · ${f1(t.sq)} sq ft${q.site ? ' · ' + esc(q.site) : ''}</span></button>`;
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
    <section class="card"><div class="row" style="justify-content:space-between"><h2 class="sect">Doors, windows & ventilators</h2>
      ${(q.items || []).length ? `<button class="btn small" data-act="reprice" title="Apply today's rates to every item">${ICON.refresh}Current rates</button>` : ''}</div>
      ${(q.items || []).length ? `<div>${q.items.map((it, i) => itemRow(it, i)).join('')}</div>` : `<p class="note">No items yet. Add each opening with its width and height; the elevation and price are worked out for you.</p>`}
      <div class="addrow"><button class="btn primary" data-additem="Window">${ICON.plus}Window</button><button class="btn primary" data-additem="Ventilator">${ICON.plus}Ventilator</button><button class="btn primary" data-additem="Door">${ICON.plus}Door</button></div>
    </section>
    <section class="card"><h2>Charges & tax</h2>
      <div class="grid2">
        <div class="field"><label for="q-disc">Discount %</label><input id="q-disc" class="num" data-f="discPct" data-num inputmode="decimal" value="${esc(q.discPct)}"></div>
        <div class="field"><label for="q-gst">GST %</label><input id="q-gst" class="num" data-f="gstPct" data-num inputmode="decimal" value="${esc(q.gstPct)}"></div>
        <div class="field"><label for="q-tr">Transportation ₹</label><input id="q-tr" class="num" data-f="transport" data-num inputmode="numeric" value="${esc(q.transport)}"></div>
        <div class="field"><label for="q-ld">Loading & unloading ₹</label><input id="q-ld" class="num" data-f="loading" data-num inputmode="numeric" value="${esc(q.loading ?? 0)}"></div>
        <p class="note full">Item prices already include fabrication and installation labour (₹${inr(S.st.fabLabour)} + ₹${inr(S.st.instLabour)} per sq ft) and ${num(S.st.profit)}% profit, as in EvA.</p>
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
    <button class="thumb" data-edit="${i}" aria-label="Edit item ${i + 1}">${svgElev(it.type, it.w, it.h, { box: 100, it })}</button>
    <button class="t" data-edit="${i}">${it.loc ? esc(it.loc) : i + 1 + '.'} ${esc(T.short)}${esc(fxShort(it))} ·${esc(SERIES[it.series]?.name || '')}<small>${esc(it.colour)} · ${esc(it.glass)}${hasMesh(it) ? ' · mesh' : ''}</small></button>
    <span class="a">₹${inr(p.total)}</span>
    <span class="d"><span class="tag">${inr(it.w)} × ${inr(it.h)}</span>${f1(p.areaSqft)} sq ft × ${p.qty} · ₹${inr(p.perSqft)}/sq ft${p.special ? ' (special)' : ''}</span>
    <span class="acts">${del ? `<span class="confirm">Remove this item?</span><button class="btn small danger" data-deli-yes="${i}">Remove</button><button class="btn small" data-act="cancel">Keep</button>`
      : `<button class="btn small" data-edit="${i}">Edit</button><button class="btn small" data-dupi="${i}">Duplicate</button><button class="btn small" data-deli="${i}">Remove</button>`}</span>
  </div>`;
}
function totalsHtml(q) {
  const t = totals(q);
  const r = [[`Basic value · ${f1(t.sq)} sq ft`, inr2(t.basic)]];
  if (t.disc) { r.push([`Discount ${num(q.discPct)}%`, '− ' + inr2(t.disc)]); r.push(['Sub total', inr2(t.sub)]); }
  if (t.tr) r.push(['Transportation cost', inr2(t.tr)]);
  if (t.ld) r.push(['Loading and unloading', inr2(t.ld)]);
  r.push(['Total project cost', inr2(t.project)]);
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
  const it = st.item, T = TYPES[it.type], s = SERIES[it.series], cat = T.cat;
  setBar(`<button class="iconbtn" data-act="back" aria-label="Back">${ICON.back}</button>
    <h1>${st.itemIdx >= 0 ? 'Edit item ' + (st.itemIdx + 1) : 'Add ' + cat.toLowerCase()}<span class="sub">${esc(st.cur.no)}</span></h1>`);
  const opts = (list, val) => list.map(o => `<option ${o.name === val ? 'selected' : ''}>${esc(o.name)}</option>`).join('');
  const tiles = TYPE_IDS.filter(k => TYPES[k].cat === cat).map(k =>
    `<button class="ttile" data-type="${k}" aria-pressed="${it.type === k}">${svgElev(k, TYPES[k].w, TYPES[k].h, { box: 100 })}${esc(TYPES[k].short)}</button>`).join('');
  const canMesh = cat === 'Window' && T.k === 'cm' && T.p.some(x => SYM_OPEN.has(x[4]));
  const meshSel = hasMesh(it);
  $('#main').innerHTML = `
    <div class="seg" role="group" aria-label="Category">${CATS.map(c => `<button data-cat="${c}" aria-pressed="${cat === c}">${CAT_LABEL[c]}</button>`).join('')}</div>
    <section class="card"><h2>Size</h2>
      <div class="grid3">
        <div class="field"><label for="i-w">Width mm</label><input id="i-w" class="num big" data-i="w" data-num inputmode="numeric" value="${esc(it.w)}"></div>
        <div class="field"><label for="i-h">Height mm</label><input id="i-h" class="num big" data-i="h" data-num inputmode="numeric" value="${esc(it.h)}"></div>
        <div class="field"><label for="i-q">Qty</label><input id="i-q" class="num big" data-i="qty" data-num inputmode="numeric" value="${esc(it.qty)}"></div>
      </div>
      <div class="field"><label for="i-loc">Ref / location</label><input id="i-loc" data-i="loc" value="${esc(it.loc)}" placeholder="e.g. W1 · Master bedroom"></div>
    </section>
    <section class="card"><h2>Type · ${esc(T.name)}</h2><div class="types">${tiles}</div></section>
    <section class="card"><h2>Fixed portion</h2>
      <p class="note" style="margin:0 0 8px">Fixed glass added round the ${esc(T.short.toLowerCase())}. Width and height above stay the full overall size. Leave empty for none.</p>
      <div class="grid2">
        <div class="field"><label for="i-fxt">Fixed top · height mm</label><input id="i-fxt" class="num" data-i="fxT" data-num inputmode="numeric" value="${esc(it.fxT ?? '')}" placeholder="0"></div>
        <div class="field"><label for="i-fxb">Fixed bottom · height mm</label><input id="i-fxb" class="num" data-i="fxB" data-num inputmode="numeric" value="${esc(it.fxB ?? '')}" placeholder="0"></div>
        <div class="field"><label for="i-fxl">Fixed left · width mm</label><input id="i-fxl" class="num" data-i="fxL" data-num inputmode="numeric" value="${esc(it.fxL ?? '')}" placeholder="0"></div>
        <div class="field"><label for="i-fxr">Fixed right · width mm</label><input id="i-fxr" class="num" data-i="fxR" data-num inputmode="numeric" value="${esc(it.fxR ?? '')}" placeholder="0"></div>
        <div class="field full"><label for="i-fxg">Glass in fixed part</label><select id="i-fxg" data-i="fxGlass"><option value="" ${!it.fxGlass ? 'selected' : ''}>Same as shutters</option>${S.glass.map(g => `<option ${g.name === it.fxGlass ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></div>
      </div>
    </section>
    <section class="card"><h2>Okotech system</h2>
      <div class="seg series" role="group" aria-label="Profile series">${SER_IDS.map(k => `<button data-series="${k}" aria-pressed="${it.series === k}">${SERIES[k].name}</button>`).join('')}</div>
      <div class="spec"><span>${T.k === 'sl' ? 'Sliding' : 'Casement'} series</span><span>Wall <b>${esc(s.wall)}</b></span><span>Max height <b>${s.maxWin} mm</b> windows, <b>${s.maxDoor} mm</b> doors</span></div>
    </section>
    <section class="card"><h2>Glass, mesh & finish</h2>
      <div class="grid2 stack">
        <div class="field"><label for="i-gl">Glass</label><select id="i-gl" data-i="glass">${opts(S.glass, it.glass)}</select></div>
        ${T.louver ? `<div class="field"><label for="i-lg">Louver blades</label><select id="i-lg" data-i="louverGlass">${opts(S.glass, it.louverGlass || '5MM PINHEAD GLASS')}</select></div>` : ''}
        ${canMesh ? `<label class="toggle full"><input type="checkbox" data-i="addMesh" data-bool ${it.addMesh ? 'checked' : ''}>Add mesh shutter</label>` : ''}
        ${meshSel ? `<div class="field"><label for="i-me">Mesh</label><select id="i-me" data-i="mesh">${opts(S.mesh, it.mesh)}</select></div>` : ''}
        ${T.open ? `<div class="field"><label for="i-op">Opening</label><select id="i-op" data-i="open"><option value="out" ${it.open !== 'in' ? 'selected' : ''}>Outward</option><option value="in" ${it.open === 'in' ? 'selected' : ''}>Inward</option></select></div>` : ''}
        <div class="field"><label for="i-col">Colour / lamination</label><select id="i-col" data-i="colour">${COLOURS.map(c => `<option ${c === it.colour ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label for="i-lam">Laminated on</label><select id="i-lam" data-i="lam" ${it.colour === 'White' ? 'disabled' : ''}><option value="one" ${it.lam !== 'both' ? 'selected' : ''}>One side (+${num(S.st.lamOne)}% profile)</option><option value="both" ${it.lam === 'both' ? 'selected' : ''}>Both sides (+${num(S.st.lamBoth)}% profile)</option></select></div>
      </div>
    </section>
    <section class="card"><h2>Price adjustments</h2>
      <div class="grid2 stack">
        <div class="field"><label for="i-ex">Extra cost ₹ per unit</label><input id="i-ex" class="num" data-i="extra" data-num inputmode="decimal" value="${esc(it.extra)}" placeholder="0"><span class="hint">Grill, coupling, special hardware…</span></div>
        <div class="field"><label for="i-rate">Special rate ₹/sq ft</label><input id="i-rate" class="num" data-i="rate" data-num inputmode="decimal" value="${esc(it.rate)}" placeholder="Costed"><span class="hint">Leave empty to use the costing.</span></div>
        <div class="field full"><label for="i-note">Item note</label><input id="i-note" data-i="note" value="${esc(it.note)}" placeholder="Printed under the item"></div>
      </div>
    </section>
    <section class="card"><h2>Elevation & costing</h2><div id="ipv">${itemPreview(it)}</div></section>
    <div class="stickyact"><div class="in"><div class="total"><span>Item total</span><b id="itot">₹${inr(priceItem(it, true).total)}</b></div>
      <button class="btn" data-act="back">Cancel</button><button class="btn primary" data-act="saveitem">${st.itemIdx >= 0 ? 'Update' : 'Add to quote'}</button></div></div>`;
}
function itemPreview(it) {
  const p = priceItem(it, true), w = warnings(it), h = p.heads;
  const r = [['Profile' + (h.lamination ? ' (incl. lamination)' : ''), h.profile], [`Profile wastage ${num(S.st.profWaste)}%`, h.profWaste],
    [`Reinforcement ${f1(p.riKg)} kg`, h.ri], [`RI wastage ${num(S.st.riWaste)}%`, h.riWaste], ['Hardware & accessories', h.hardware],
    ['Glass', h.glass], [`Glass wastage ${num(S.st.glassWaste)}%`, h.glassWaste]];
  if (h.mesh) r.push(['Mesh', h.mesh]);
  return `${w.length ? `<div class="warnlist">${w.map(x => `<div class="banner warn">${esc(x)}</div>`).join('')}</div>` : ''}
    <div class="preview">
      <div class="elev-box">${svgElev(it.type, it.w, it.h, { box: 160, dims: true, it })}</div>
      <dl class="brk">
        ${p.fx && p.fx.any ? `<dt>Fixed glass ${esc(fxText(it))}</dt><dd>${f1(p.bom.fxGlassA * E.SQFT_PER_SQM)} sq ft</dd>
        <dt>Openable part</dt><dd>${inr(p.fx.core.w)} × ${inr(p.fx.core.h)}</dd>` : ''}
        ${r.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${inr(v)}</dd>`).join('')}
        <dt class="sum">Total raw material</dt><dd class="sum">${inr(h.rawMat)}</dd>
        <dt>Fabrication labour</dt><dd>${inr(h.fab)}</dd>
        <dt>Installation labour</dt><dd>${inr(h.inst)}</dd>
        <dt>Profit ${num(S.st.profit)}%</dt><dd>${inr(h.profit)}</dd>
        ${h.extra ? `<dt>Extra cost</dt><dd>${inr(h.extra)}</dd>` : ''}
        <dt class="sum">Price per unit${p.special ? ' (special rate)' : ''}</dt><dd class="sum">₹${inr2(p.unit)}</dd>
        <dt>Area</dt><dd>${f1(p.areaSqft)} sq ft · ${p.areaSqm.toFixed(3)} sq m</dd>
        <dt>Rate</dt><dd>₹${inr(p.perSqft)}/sq ft · ₹${inr(p.perSqm)}/sq m</dd>
        <dt>× ${p.qty}</dt><dd class="sum">₹${inr2(p.total)}</dd>
      </dl>
    </div>`;
}
function refreshItemPreview() {
  const el = $('#ipv'); if (el) el.innerHTML = itemPreview(st.item);
  const t = $('#itot'); if (t) t.textContent = '₹' + inr(priceItem(st.item, true).total);
}

// ----- rates (same masters as EvA: price structure, profile, RI, hardware, glass, mesh)
function renderRates() {
  setTabs(true);
  setBar(`<h1>Rates<span class="sub">EvA rate master · saved automatically</span></h1>`);
  const fld = (key, label, unit) => `<div class="field"><label for="st-${key}">${label}</label><input id="st-${key}" class="num" data-st="${key}" inputmode="decimal" value="${esc(S.st[key])}"><span class="hint">${unit}</span></div>`;
  const est = '<span class="est" title="Not in your EvA rate list — check this rate">check</span>';
  const lst = (key, title, unit) => `<section class="card"><h2>${title} · ${unit}</h2><div class="lst">
      ${S[key].map((o, i) => `<div class="r"><input aria-label="${title} name" data-list="${key}" data-li="${i}" data-lk="name" value="${esc(o.name)}"><input class="num" aria-label="Rate" data-list="${key}" data-li="${i}" data-lk="rate" inputmode="decimal" value="${esc(o.rate)}"><span>${o.est ? est : ''}</span><button class="iconbtn" data-lrm="${key}" data-li="${i}" aria-label="Remove ${esc(o.name)}" ${S[key].length < 2 ? 'disabled' : ''}>${ICON.trash}</button></div>`).join('')}
      <button class="btn small" data-ladd="${key}" style="align-self:flex-start">${ICON.plus}Add</button></div></section>`;
  $('#main').innerHTML = `
    <div class="banner info"><div>Ö5 rates are from your EvA rate master, and the app matches EvA's prices for the Mukesh Ji quote to within ₹5 per window. Rates marked ${est} were not in that list and are estimates — set them to your figures.</div></div>
    <section class="card"><h2>Project price structure</h2>
      <div class="grid2">
        ${fld('profWaste', 'Profile wastage', '%')}${fld('riWaste', 'RI wastage', '%')}${fld('glassWaste', 'Glass wastage', '%')}${fld('riRate', 'Reinforcement rate', '₹ per kg')}
        ${fld('fabLabour', 'Fabrication labour', '₹ per sq ft')}${fld('instLabour', 'Installation labour', '₹ per sq ft')}${fld('profit', 'Profit', '%')}${fld('gst', 'GST (new quotes)', '%')}
        ${fld('transport', 'Transportation (new quotes)', '₹ lump sum')}${fld('loading', 'Loading & unloading (new quotes)', '₹ lump sum')}
        ${fld('lamOne', 'Lamination one side', '% on profile cost')}${fld('lamBoth', 'Lamination both sides', '% on profile cost')}${fld('panelRate', 'PVC door panel', '₹ per sq m')}
      </div>
    </section>
    <section class="card"><h2>Profile rate · ₹ per metre</h2>
      <div class="rt"><table><thead><tr><th>Profile</th>${SER_IDS.map(k => `<th class="s">${SERIES[k].name}</th>`).join('')}</tr></thead><tbody>
      ${E.ROLE_IDS.map(r => `<tr><td>${esc(E.PROFILE_ROLES[r])}</td>${SER_IDS.map(k => `<td><input class="num${isEst(k, r) ? ' est-in' : ''}" inputmode="decimal" aria-label="${esc(E.PROFILE_ROLES[r])} ${SERIES[k].name}" data-prof="${k}.${r}" value="${esc(S.profiles[k][r])}"></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
      <p class="note">Shaded cells are estimates (Ö7 and Ö10 are scaled from Ö5; EvA priced Ö7 about 11% above Ö5).</p>
    </section>
    <section class="card"><h2>Reinforcement · kg per metre</h2>
      <div class="rt"><table><thead><tr><th>Steel in</th>${SER_IDS.map(k => `<th class="s">${SERIES[k].name}</th>`).join('')}</tr></thead><tbody>
      ${Object.entries(E.RI_ROLES).map(([r, n]) => `<tr><td>${n}</td>${SER_IDS.map(k => `<td><input class="num" inputmode="decimal" data-ri="${k}.${r}" value="${esc(S.ri[k][r])}"></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
    </section>
    <section class="card"><h2>Hardware sets · ₹</h2><div class="lst">
      ${S.hw.map((h, i) => `<div class="r hw"><span>${esc(h.name)}</span><input class="num" aria-label="${esc(h.name)} rate" data-hw="${i}" inputmode="decimal" value="${esc(h.rate)}"><span>${h.est ? est : ''}</span></div>`).join('')}
    </div></section>
    <section class="card"><h2>Gaskets, wool pile, screws & packers</h2>
      <div class="rt"><table><thead><tr><th></th><th class="s">Sliding</th><th class="s">Casement</th></tr></thead><tbody>
      ${[['frame', '₹ per m of frame'], ['sash', '₹ per m of sash'], ['glass', '₹ per sq m of glass']].map(([r, n]) => `<tr><td>${n}</td>${['sl', 'cm'].map(k => `<td><input class="num" inputmode="decimal" data-cons="${k}.${r}" value="${esc(S.cons[k][r])}"></td>`).join('')}</tr>`).join('')}
      </tbody></table></div>
    </section>
    ${lst('glass', 'Glass', '₹ per sq m')}${lst('mesh', 'Mesh', '₹ per sq m')}
    <section class="card"><h2>Okotech profile series</h2>
      ${SER_IDS.map(k => { const s = SERIES[k]; return `<div class="series-card"><span class="nm">${s.name}</span><dl>
        <dt>Wall</dt><dd>${esc(s.wall)}</dd><dt>Section</dt><dd>${esc(s.body)}</dd><dt>Max height</dt><dd>Windows ${s.maxWin} mm · Doors ${s.maxDoor} mm</dd></dl>
        <p class="note" style="grid-column:2">${esc(s.use)}</p></div>`; }).join('')}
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
      <p class="note">GrihaTech v2.1 · costing follows evaERP's project price structure · Okotech profile data from okotech.in (Ö5, Ö7, Ö10 series). Profile specifications can change; confirm limits with Okotech for unusual sizes.</p>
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
    if (d.type === 'LSD' && it.series === 'O5') it.series = 'O10';
    it.type = d.type; renderItem(); return;
  }
  if (d.cat) {
    const it = st.item; if (TYPES[it.type].cat === d.cat) return;
    const t = d.cat === 'Door' ? 'CD1' : d.cat === 'Ventilator' ? 'VLE' : 'SW3M';
    it.type = t; it.w = TYPES[t].w; it.h = TYPES[t].h; if (d.cat === 'Door' && it.series === 'O5') it.series = 'O7';
    renderItem(); return;
  }
  if (d.additem) { st.itemIdx = -1; st.item = newItem(d.additem); go('item'); return; }
  if (d.series) { st.item.series = d.series; renderItem(); return; }
  if (d.ladd) { S[d.ladd].push({ name: 'New ' + d.ladd, rate: 0 }); persistSettings(); renderRates(); return; }
  if (d.lrm) { if (S[d.lrm].length > 1) { S[d.lrm].splice(+d.li, 1); persistSettings(); renderRates(); } return; }
  switch (d.act) {
    case 'new': newQuote(); break;
    case 'back': back(); break;
    case 'cancel': st.confirm = null; render(); break;
    case 'additem': st.itemIdx = -1; st.item = newItem('Window'); go('item'); break;
    case 'saveitem': {
      const it = st.item;
      it.w = Math.round(num(it.w)); it.h = Math.round(num(it.h)); it.qty = Math.max(1, Math.round(num(it.qty)) || 1);
      if (it.w <= 0 || it.h <= 0) { toast('Enter width and height in millimetres.'); break; }
      it.calc = E.cost(fixItem(it), rateSet());
      if (st.itemIdx >= 0) st.cur.items[st.itemIdx] = it; else st.cur.items.push(it);
      st.item = null; persistQuote(st.cur); go('quote'); break;
    }
    case 'reprice': st.cur.items.forEach(it => { it.calc = E.cost(fixItem(it), rateSet()); }); persistQuote(st.cur); renderQuote(); toast("Re-priced with today's rates."); break;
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
    st.item[d.i] = d.bool !== undefined ? el.checked : d.num !== undefined ? (el.value === '' ? '' : num(el.value)) : el.value;
    if (d.i === 'colour') { const lam = $('#i-lam'); if (lam) lam.disabled = el.value === 'White'; }
    if (d.i === 'addMesh') renderItem(); else refreshItemPreview();
    return;
  }
  if (d.prof) { const [k, r] = d.prof.split('.'); S.profiles[k][r] = num(el.value);
    if (S.profEst[k] === 'all') { S.profEst[k] = Object.fromEntries(E.ROLE_IDS.map(x => [x, 1])); }
    if (S.profEst[k]) delete S.profEst[k][r]; el.classList.remove('est-in'); persistSettings(); return; }
  if (d.ri) { const [k, r] = d.ri.split('.'); S.ri[k][r] = num(el.value); persistSettings(); return; }
  if (d.cons) { const [k, r] = d.cons.split('.'); S.cons[k][r] = num(el.value); persistSettings(); return; }
  if (d.hw) { const h = S.hw[+d.hw]; if (h) { h.rate = num(el.value); h.est = false; } persistSettings(); return; }
  if (d.st) { S.st[d.st] = num(el.value); persistSettings(); return; }
  if (d.set) { S[d.set] = d.str !== undefined ? el.value : num(el.value); persistSettings(); return; }
  if (d.co) { S.company[d.co] = d.co === 'gstin' ? el.value.toUpperCase() : el.value; persistSettings(); return; }
  if (d.list) { const o = S[d.list][+d.li]; if (o) { o[d.lk] = d.lk === 'rate' ? num(el.value) : el.value; if (d.lk === 'rate') o.est = false; persistSettings(); } return; }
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
