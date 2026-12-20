/* GrihaTech pricing engine — follows the evaERP (EvA) costing method:
   bill of materials from the opening's geometry → profile, reinforcement, hardware, glass and mesh cost
   → wastage → fabrication + installation labour per sq ft → profit → basic value.
   Default rates are taken from GrihaTech's EvA rate master (Dec 2026); see DEFAULT_* below. */
(function (root) {
'use strict';

const SQFT_PER_SQM = 10.7639;

// ---------- systems (Okotech series) ----------
const SERIES = {
  O5: { name: 'Ö5', wall: '2.0 ± 0.2 mm', body: 'Casement profile width 45 mm', maxWin: 1500, maxDoor: 1800,
        use: 'Standard sliding and casement windows; doors up to 1800 mm high.' },
  O7: { name: 'Ö7', wall: '2.2–2.5 mm', body: '60 × 52 mm, multi-chamber', maxWin: 1600, maxDoor: 2400,
        use: 'Larger windows; sliding and casement doors up to 2400 mm high.' },
  O10: { name: 'Ö10', wall: '2.8 ± 0.2 mm', body: 'Multi-chamber heavy section', maxWin: 1700, maxDoor: 3000,
        use: 'Large openings and heavy doors up to 3000 mm high; lift & slide.' }
};
const SER_IDS = ['O5', 'O7', 'O10'];

// ---------- typologies ----------
// p: panels [x, y, w, h (fractions), symbol, mesh?]
// symbols: sr/sl/sb sliding arrows · cl/cr casement hinged left/right · th top hung · bh bottom hung · tt tilt & turn
//          fx fixed glass · lv louvers · fan exhaust-fan opening · pn solid PVC panel
// k: 'sl' = sliding system (nG glass shutters, nM mesh shutters, tr tracks, top/side = fixed part in casement frame)
//    'cm' = casement system (BOM worked out from the panels)
const TYPES = {
  // ---- windows
  FX:   { cat: 'Window', k: 'cm', name: 'Fixed glass window', short: 'Fixed', w: 1200, h: 1200, p: [[0, 0, 1, 1, 'fx']] },
  CW1:  { cat: 'Window', k: 'cm', name: 'Casement window · 1 shutter', short: 'Casement 1 shutter', w: 600, h: 1200, open: true, p: [[0, 0, 1, 1, 'cl']] },
  CW2:  { cat: 'Window', k: 'cm', name: 'Casement window · 2 shutter (French window)', short: 'Casement 2 shutter', w: 1200, h: 1200, open: true, p: [[0, 0, .5, 1, 'cl'], [.5, 0, .5, 1, 'cr']] },
  CW1F: { cat: 'Window', k: 'cm', name: 'Casement 1 shutter + fixed', short: 'Casement + fixed', w: 1200, h: 1200, open: true, p: [[0, 0, .5, 1, 'cl'], [.5, 0, .5, 1, 'fx']] },
  CMB:  { cat: 'Window', k: 'cm', name: 'Combination · casement sides, fixed centre', short: 'Casement-fixed-casement', w: 1800, h: 1200, open: true, p: [[0, 0, .25, 1, 'cl'], [.25, 0, .5, 1, 'fx'], [.75, 0, .25, 1, 'cr']] },
  CWT:  { cat: 'Window', k: 'cm', name: 'Casement 2 shutter with fixed top', short: 'Casement + fixed top', w: 1200, h: 1800, open: true, p: [[0, 0, 1, .3, 'fx'], [0, .3, .5, .7, 'cl'], [.5, .3, .5, .7, 'cr']] },
  CWTH: { cat: 'Window', k: 'cm', name: 'Fixed window with top-hung vent on top', short: 'Fixed + top hung', w: 1200, h: 1500, p: [[0, 0, 1, .3, 'th'], [0, .3, 1, .7, 'fx']] },
  TT:   { cat: 'Window', k: 'cm', name: 'Tilt and turn window', short: 'Tilt & turn', w: 700, h: 1200, open: true, p: [[0, 0, 1, 1, 'tt']] },
  TH:   { cat: 'Window', k: 'cm', name: 'Top hung (awning) window', short: 'Top hung', w: 900, h: 900, p: [[0, 0, 1, 1, 'th']] },
  BH:   { cat: 'Window', k: 'cm', name: 'Bottom hung (hopper) window', short: 'Bottom hung', w: 900, h: 600, p: [[0, 0, 1, 1, 'bh']] },
  SW2:  { cat: 'Window', k: 'sl', nG: 2, nM: 0, tr: 2, name: 'Sliding window · 2 track, 2 shutter', short: 'Sliding 2-track', w: 1200, h: 1200, p: [[0, 0, .5, 1, 'sr'], [.5, 0, .5, 1, 'sl']] },
  SW25M:{ cat: 'Window', k: 'sl', nG: 2, nM: 1, tr: 2.5, name: 'Sliding window · 2.5 track, 2 glass + 1 mesh', short: 'Sliding 2.5-track + mesh', w: 1200, h: 1200, p: [[0, 0, .5, 1, 'sr', 1], [.5, 0, .5, 1, 'sl']] },
  SW3M: { cat: 'Window', k: 'sl', nG: 2, nM: 1, tr: 3, name: 'Sliding window · 3 track, 2 glass + 1 mesh', short: '3 Track with mesh', w: 1200, h: 1200, p: [[0, 0, .5, 1, 'sr', 1], [.5, 0, .5, 1, 'sl']] },
  SW3:  { cat: 'Window', k: 'sl', nG: 3, nM: 0, tr: 3, name: 'Sliding window · 3 track, 3 shutter', short: 'Sliding 3-track', w: 1800, h: 1200, p: [[0, 0, 1 / 3, 1, 'sr'], [1 / 3, 0, 1 / 3, 1, 'sb'], [2 / 3, 0, 1 / 3, 1, 'sl']] },
  SW24: { cat: 'Window', k: 'sl', nG: 4, nM: 0, tr: 2, name: 'Sliding window · 2 track, 4 shutter', short: '2-track 4 shutter', w: 2400, h: 1200, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sl'], [.5, 0, .25, 1, 'sr'], [.75, 0, .25, 1, 'sl']] },
  SW4:  { cat: 'Window', k: 'sl', nG: 4, nM: 0, tr: 4, name: 'Sliding window · 4 track, 4 shutter', short: 'Sliding 4-track', w: 2400, h: 1200, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sb'], [.5, 0, .25, 1, 'sb'], [.75, 0, .25, 1, 'sl']] },
  SWF:  { cat: 'Window', k: 'sl', nG: 2, nM: 0, tr: 2, top: .3, name: 'Sliding 2 track with fixed top', short: 'Sliding + fixed top', w: 1500, h: 1800, p: [[0, 0, 1, .3, 'fx'], [0, .3, .5, .7, 'sr'], [.5, .3, .5, .7, 'sl']] },
  SWMF: { cat: 'Window', k: 'sl', nG: 2, nM: 1, tr: 3, top: .3, name: '3 track with mesh + fixed top', short: '3T mesh + fixed top', w: 1500, h: 1800, p: [[0, 0, 1, .3, 'fx'], [0, .3, .5, .7, 'sr', 1], [.5, .3, .5, .7, 'sl']] },
  SWFX: { cat: 'Window', k: 'sl', nG: 2, nM: 0, tr: 2, side: 1 / 3, name: '2 track with fixed side panel', short: '2-track + fixed side', w: 1800, h: 1200, p: [[0, 0, 1 / 3, 1, 'fx'], [1 / 3, 0, 1 / 3, 1, 'sr'], [2 / 3, 0, 1 / 3, 1, 'sl']] },
  // ---- ventilators
  VLE:  { cat: 'Ventilator', k: 'cm', name: 'Louver ventilator with exhaust fan', short: 'Louver + exhaust', w: 600, h: 650, louver: true, p: [[0, 0, .5, .33, 'fx'], [.5, 0, .5, .33, 'fan'], [0, .33, 1, .67, 'lv']] },
  VL:   { cat: 'Ventilator', k: 'cm', name: 'Louver ventilator (glass louvers)', short: 'Louver ventilator', w: 600, h: 600, louver: true, p: [[0, 0, 1, 1, 'lv']] },
  VBO:  { cat: 'Ventilator', k: 'cm', name: 'Bathroom ventilator · fan + fixed top, openable bottom', short: 'Bathroom openable', w: 600, h: 900, p: [[0, 0, .5, .33, 'fx'], [.5, 0, .5, .33, 'fan'], [0, .33, 1, .67, 'th']] },
  VFAN: { cat: 'Ventilator', k: 'cm', name: 'Fixed ventilator with exhaust fan opening', short: 'Fixed + exhaust', w: 600, h: 600, p: [[0, 0, .5, 1, 'fx'], [.5, 0, .5, 1, 'fan']] },
  VNT:  { cat: 'Ventilator', k: 'cm', name: 'Top hung ventilator', short: 'Top hung vent', w: 600, h: 450, p: [[0, 0, 1, 1, 'th']] },
  VFX:  { cat: 'Ventilator', k: 'cm', name: 'Fixed glass ventilator', short: 'Fixed vent', w: 600, h: 450, p: [[0, 0, 1, 1, 'fx']] },
  // ---- doors
  CD1:  { cat: 'Door', k: 'cm', name: 'Casement door · single', short: 'Casement door', w: 900, h: 2100, open: true, p: [[0, 0, 1, 1, 'cl']] },
  CD2:  { cat: 'Door', k: 'cm', name: 'French door · double casement', short: 'French door', w: 1500, h: 2100, open: true, p: [[0, 0, .5, 1, 'cl'], [.5, 0, .5, 1, 'cr']] },
  CD1F: { cat: 'Door', k: 'cm', name: 'Casement door with fixed side panel', short: 'Door + fixed side', w: 1500, h: 2100, open: true, p: [[0, 0, .6, 1, 'cl'], [.6, 0, .4, 1, 'fx']] },
  CDT:  { cat: 'Door', k: 'cm', name: 'Casement door with fixed top', short: 'Door + fixed top', w: 900, h: 2400, open: true, p: [[0, 0, 1, .15, 'fx'], [0, .15, 1, .85, 'cl']] },
  CDB:  { cat: 'Door', k: 'cm', name: 'Bathroom door · glass top, PVC panel bottom', short: 'Bathroom door', w: 750, h: 2100, open: true, p: [[0, 0, 1, .45, 'cl'], [0, .45, 1, .55, 'pn']] },
  SD2:  { cat: 'Door', k: 'sl', nG: 2, nM: 0, tr: 2, name: 'Sliding door · 2 track, 2 shutter', short: 'Sliding door 2-track', w: 1800, h: 2100, p: [[0, 0, .5, 1, 'sr'], [.5, 0, .5, 1, 'sl']] },
  SD3M: { cat: 'Door', k: 'sl', nG: 2, nM: 1, tr: 3, name: 'Sliding door · 3 track, 2 glass + 1 mesh', short: 'Sliding door + mesh', w: 2000, h: 2100, p: [[0, 0, .5, 1, 'sr', 1], [.5, 0, .5, 1, 'sl']] },
  SD3:  { cat: 'Door', k: 'sl', nG: 3, nM: 0, tr: 3, name: 'Sliding door · 3 track, 3 shutter', short: 'Sliding door 3-track', w: 2700, h: 2100, p: [[0, 0, 1 / 3, 1, 'sr'], [1 / 3, 0, 1 / 3, 1, 'sb'], [2 / 3, 0, 1 / 3, 1, 'sl']] },
  SD24: { cat: 'Door', k: 'sl', nG: 4, nM: 0, tr: 2, name: 'Sliding door · 2 track, 4 shutter', short: 'Door 2-track 4 shutter', w: 3000, h: 2100, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sl'], [.5, 0, .25, 1, 'sr'], [.75, 0, .25, 1, 'sl']] },
  SD4:  { cat: 'Door', k: 'sl', nG: 4, nM: 0, tr: 4, name: 'Sliding door · 4 track, 4 shutter', short: 'Sliding door 4-track', w: 3600, h: 2100, p: [[0, 0, .25, 1, 'sr'], [.25, 0, .25, 1, 'sb'], [.5, 0, .25, 1, 'sb'], [.75, 0, .25, 1, 'sl']] },
  SDF:  { cat: 'Door', k: 'sl', nG: 2, nM: 1, tr: 3, top: .15, name: 'Sliding door 3 track with mesh + fixed top', short: 'Sliding door + top', w: 2000, h: 2400, p: [[0, 0, 1, .15, 'fx'], [0, .15, .5, .85, 'sr', 1], [.5, .15, .5, .85, 'sl']] },
  SFD:  { cat: 'Door', k: 'cm', fold: true, name: 'Slide and fold door · 4 panel', short: 'Slide & fold', w: 3200, h: 2100, p: [[0, 0, .25, 1, 'cl'], [.25, 0, .25, 1, 'cr'], [.5, 0, .25, 1, 'cl'], [.75, 0, .25, 1, 'cr']] },
  LSD:  { cat: 'Door', k: 'sl', nG: 2, nM: 0, tr: 2, lift: true, name: 'Lift and slide door · 2 shutter', short: 'Lift & slide', w: 3000, h: 2400, p: [[0, 0, .5, 1, 'fx'], [.5, 0, .5, 1, 'sl']] }
};
const TYPE_IDS = Object.keys(TYPES);
const CATS = ['Window', 'Ventilator', 'Door'];

// ---------- default rates ----------
// Profile ₹ per metre and steel (RI) kg per metre for each system.
// Ö5 rates are GrihaTech's EvA profile rate master (Dec 2026); items marked est: true were not in that list.
// Ö7 and Ö10 are estimates scaled from Ö5 (EvA's Ö7 quotes came out about 11% above Ö5).
const PROFILE_ROLES = {
  slFrame2: 'Sliding frame · 2 track', slFrame3: 'Sliding frame · 3 track', slSash: 'Sliding sash', slInter: 'Interlock',
  slBead: 'Sash beading (sliding)', slMesh: 'Mesh sash', cmFrame: 'Casement outer frame', cmSash: 'Casement sash (window)',
  cmDoor: 'Door sash', cmMull: 'T mullion / transom', cmBeadS: 'Beading · sash glass', cmBeadF: 'Beading · fixed glass'
};
const ROLE_IDS = Object.keys(PROFILE_ROLES);
function defaultProfiles() {
  const o5 = { slFrame2: 255, slFrame3: 364, slSash: 217, slInter: 77, slBead: 92, slMesh: 150, cmFrame: 202, cmSash: 261, cmDoor: 330, cmMull: 247, cmBeadS: 77, cmBeadF: 92 };
  const scale = (f) => Object.fromEntries(ROLE_IDS.map(r => [r, Math.round(o5[r] * f)]));
  return { O5: o5, O7: scale(1.17), O10: scale(1.45) };
}
const PROFILE_EST = { O5: { slFrame2: true, slMesh: true, cmDoor: true }, O7: 'all', O10: 'all' };
// Reinforcement kg per metre: frame, sash, mullion
const RI_ROLES = { slFrame: 'Sliding frame', slSash: 'Sliding sash', cmFrame: 'Casement frame', cmSash: 'Casement / door sash', mull: 'Mullion / transom' };
function defaultRI() { return { O5: { slFrame: 0.9, slSash: 0.75, cmFrame: 0.45, cmSash: 0.5, mull: 0.6 }, O7: { slFrame: 1.1, slSash: 0.9, cmFrame: 0.6, cmSash: 0.65, mull: 0.8 }, O10: { slFrame: 1.4, slSash: 1.15, cmFrame: 0.8, cmSash: 0.85, mull: 1.0 } }; }
// Gaskets, wool pile, screws, packers, silicone — ₹ per metre of frame / sash and per sq m of glass.
// Calibrated so the app reproduces EvA's basic value for the Mukesh Ji quote (GRI-QT-00000137) to within ₹5 per window.
function defaultConsumables() {
  return { sl: { frame: 110, sash: 5, glass: 0 }, cm: { frame: 30, sash: 5, glass: 0 } };
}
// Hardware sets, ₹ per shutter / unit
const HW_DEF = [
  { id: 'slSash', name: 'Sliding glass shutter (2 wheels, touch lock, striker, stoppers)', rate: 113 },
  { id: 'slMesh', name: 'Sliding mesh shutter (2 wheels, C handle)', rate: 100 },
  { id: 'cmWin', name: 'Casement window shutter (2D hinges ×2, cockspur handle, wedge, striker)', rate: 455 },
  { id: 'cmDoor', name: 'Casement door shutter (3 hinges, multipoint lock, handle set)', rate: 2400, est: true },
  { id: 'tt', name: 'Tilt & turn hardware set', rate: 2600, est: true },
  { id: 'hung', name: 'Top / bottom hung set (friction stays, handle)', rate: 450, est: true },
  { id: 'fold', name: 'Slide & fold set, per panel', rate: 1600, est: true },
  { id: 'lift', name: 'Lift & slide hardware set, per sliding shutter', rate: 14000, est: true },
  { id: 'louver', name: 'Louver clips & carriers, per sq m of louvers', rate: 776 },
  { id: 'louverSet', name: 'Louver ventilator fixing set', rate: 80 },
  { id: 'fan', name: 'Exhaust fan opening (fan glass cut-out, fixing)', rate: 50 },
  { id: 'meshAdd', name: 'Add-on mesh shutter for casement (hinges, magnet catch)', rate: 220, est: true }
];
const GLASS_DEF = [
  { name: '5mm Clear Toughened', rate: 800 }, { name: '5MM PINHEAD GLASS', rate: 677.88 },
  { name: '5 MM CLEAR GLASS', rate: 450, est: true }, { name: '5 MM FROSTED GLASS', rate: 520, est: true },
  { name: '5 MM FROSTED TOUGHENED GLASS', rate: 950, est: true }, { name: '5 MM REFLECTIVE GLASS', rate: 650, est: true },
  { name: '5 MM REFLECTIVE TOUGHENED GLASS', rate: 980, est: true }, { name: '5 MM BROWN / BRONZE TOUGHENED', rate: 980, est: true },
  { name: '5 MM BLACK GLASS', rate: 700, est: true }, { name: '6 MM CLEAR TOUGHENED GLASS', rate: 950, est: true },
  { name: '8 MM CLEAR TOUGHENED GLASS', rate: 1250, est: true }, { name: '10 MM CLEAR TOUGHENED GLASS', rate: 1600, est: true },
  { name: '12 MM TOUGHENED GLASS', rate: 1950, est: true }, { name: '(5+1.52+5) 11.52mm LAMINATED', rate: 2300, est: true },
  { name: 'DGU 5+12+5 (double glazed)', rate: 2700, est: true }
];
const MESH_DEF = [{ name: 'SS FLYMESH', rate: 247.48 }, { name: 'Fibreglass mesh', rate: 150, est: true }, { name: 'Pet-resistant mesh', rate: 650, est: true }];
function defaultStructure() {
  // EvA "Project price structure" (Retail Projects)
  return { profWaste: 5, riWaste: 3, glassWaste: 3, riRate: 75, fabLabour: 30, instLabour: 30, profit: 10,
           transport: 1000, loading: 1000, gst: 18, lamOne: 30, lamBoth: 55, panelRate: 1100 };
}

// ---------- fixed portion added to any type ----------
// item.fxT / fxB / fxL / fxR = height of a fixed glass part on top / bottom, width on left / right, in mm (0 = none).
// Width and height of the item stay the overall size; the chosen type fills what is left (the "core").
// Top and bottom parts run the full width; left and right parts sit between them.
const MIN_CORE = 200; // mm
function fixedParts(item) {
  const W = +item.w || 0, H = +item.h || 0;
  const v = k => Math.max(0, Math.round(+item[k] || 0));
  let t = v('fxT'), b = v('fxB'), l = v('fxL'), r = v('fxR');
  // never let the fixed parts leave less than MIN_CORE for the openable part
  const fitPair = (a, c, total) => { const room = Math.max(0, total - MIN_CORE); if (a + c > room) { const k = room / ((a + c) || 1); a = Math.floor(a * k); c = Math.floor(c * k); } return [a, c]; };
  [t, b] = fitPair(t, b, H); [l, r] = fitPair(l, r, W);
  const rects = [];   // [x, y, w, h, side] in mm from the top-left corner
  if (t) rects.push([0, 0, W, t, 'top']);
  if (b) rects.push([0, H - b, W, b, 'bottom']);
  if (l) rects.push([0, t, l, H - t - b, 'left']);
  if (r) rects.push([W - r, t, r, H - t - b, 'right']);
  return { t, b, l, r, any: rects.length > 0, rects, core: { x: l, y: t, w: W - l - r, h: H - t - b } };
}

// ---------- bill of materials ----------
// Returns metres of each profile role, glass / louver / mesh / panel areas (sq m) and hardware counts.
// opt.fx: result of fixedParts() (sizes in mm).
function bom(typeId, W, H, opt) {
  const T = TYPES[typeId]; opt = opt || {};
  W = W / 1000; H = H / 1000;
  const q = { prof: {}, riM: { slFrame: 0, slSash: 0, cmFrame: 0, cmSash: 0, mull: 0 }, frameM: 0, sashM: 0, glassA: 0, fxGlassA: 0, louverA: 0, meshA: 0, panelA: 0, hw: {}, sys: T.k };
  const addP = (r, m) => { if (m > 0) q.prof[r] = (q.prof[r] || 0) + m; };
  const addH = (id, n) => { if (n > 0) q.hw[id] = (q.hw[id] || 0) + n; };
  const glassOf = (w, h) => Math.max(0, w) * Math.max(0, h);
  const fx = opt.fx && opt.fx.any ? opt.fx : null;
  let fullW = W, fullH = H;
  if (fx) {
    for (const [, , rw, rh, side] of fx.rects) {
      const pw = rw / 1000, ph = rh / 1000;
      if (T.k === 'sl') {
        // sliding: the fixed part is its own casement frame, coupled to the sliding frame
        const per = 2 * (pw + ph); addP('cmFrame', per); q.riM.cmFrame += per; q.frameM += per;
        q.fxGlassA += glassOf(pw - .07, ph - .07);
      } else {
        // casement: same outer frame, divided by a transom (top / bottom) or mullion (left / right)
        const span = side === 'top' || side === 'bottom' ? pw : ph;
        addP('cmMull', span); q.riM.mull += span;
        q.fxGlassA += glassOf(pw - .07, ph - .07);
      }
      addP('cmBeadF', 2 * (pw - .09 + ph - .09));
    }
    W = fx.core.w / 1000; H = fx.core.h / 1000;   // the chosen type is built in the space that is left
  }
  if (T.k === 'sl') {
    // fixed part on top or side in a casement frame, coupled to the sliding frame
    let sw = W, sh = H;
    if (T.top) {
      const ht = H * T.top; sh = H - ht;
      const per = 2 * (W + ht); addP('cmFrame', per); q.riM.cmFrame += per; q.frameM += per;
      addP('cmBeadF', 2 * (W - .09 + ht - .09)); q.glassA += glassOf(W - .07, ht - .07);
    }
    if (T.side) {
      const ws = W * T.side; sw = W - ws;
      const per = 2 * (ws + H); addP('cmFrame', per); q.riM.cmFrame += per; q.frameM += per;
      addP('cmBeadF', 2 * (ws - .09 + H - .09)); q.glassA += glassOf(ws - .07, H - .07);
    }
    const fr = 2 * (sw + sh);
    addP(T.tr > 2.5 ? 'slFrame3' : 'slFrame2', fr * (T.tr === 2.5 ? 1.12 : T.tr === 4 ? 1.3 : 1));
    q.riM.slFrame += fr; q.frameM += fr;
    const nG = T.nG, nM = T.nM;
    const panels = T.lift ? 1 : nG;
    const shH = sh - .06, shW = sw / nG + .025;
    const sashPer = 2 * (shW + shH);
    addP('slSash', sashPer * panels); q.riM.slSash += sashPer * panels; q.sashM += sashPer * panels;
    if (T.lift) { addP('cmFrame', 0); addP('cmBeadF', 2 * (shW - .1 + shH - .1)); q.glassA += glassOf(shW - .07, shH - .07); }
    const meetings = (nG - 1) * 2 + nM;
    addP('slInter', meetings * shH);
    addP('slBead', panels * 2 * (shW - .1 + shH - .1));
    q.glassA += panels * glassOf(shW - .09, shH - .09);
    if (nM) { addP('slSash', sashPer * nM); q.riM.slSash += sashPer * nM; q.sashM += sashPer * nM; q.meshA += nM * glassOf(shW - .06, shH - .06); }
    addH(T.lift ? 'lift' : 'slSash', panels); addH('slMesh', nM);
  } else {
    const fr = 2 * (fullW + fullH);   // one outer frame round the whole opening, fixed parts included
    addP('cmFrame', fr); q.riM.cmFrame += fr; q.frameM += fr;
    const door = T.cat === 'Door';
    for (const [px, py, pw, ph, s] of T.p) {
      const cw = pw * W, ch = ph * H;
      if (px + pw < .999) { addP('cmMull', ch); q.riM.mull += ch; }
      if (py + ph < .999) { addP('cmMull', cw); q.riM.mull += cw; }
      if (s === 'fx') { addP('cmBeadF', 2 * (cw - .09 + ch - .09)); q.glassA += glassOf(cw - .07, ch - .07); }
      else if (s === 'lv') {
        const la = glassOf(cw - .07, ch - .05);
        q.louverA += la; addH('louver', la); addH('louverSet', 1);
      } else if (s === 'fan') { q.glassA += glassOf(cw - .07, ch - .07); addP('cmBeadF', 2 * (cw - .09 + ch - .09)); addH('fan', 1); }
      else if (s === 'pn') { q.panelA += glassOf(cw - .07, ch - .07); addP('cmBeadF', 2 * (cw - .09 + ch - .09)); }
      else { // opening shutter
        const sp = 2 * (cw + ch) - .12;
        addP(door && !T.fold ? 'cmDoor' : 'cmSash', sp); q.riM.cmSash += sp; q.sashM += sp;
        addP('cmBeadS', 2 * (cw - .15 + ch - .15));
        q.glassA += glassOf(cw - .15, ch - .15);
        if (T.fold) addH('fold', 1);
        else if (s === 'tt') addH('tt', 1);
        else if (s === 'th' || s === 'bh') addH('hung', 1);
        else addH(door ? 'cmDoor' : 'cmWin', 1);
        if (opt.addMesh && !door) { addP('slMesh', sp); q.meshA += glassOf(cw - .1, ch - .1); addH('meshAdd', 1); }
      }
    }
  }
  return q;
}

// ---------- costing (EvA project price structure) ----------
// R = { profiles, ri, cons, hw (id→rate), glass (name→rate), mesh (name→rate), st (structure) }
function cost(item, R) {
  const T = TYPES[item.type]; if (!T) return null;
  const ser = item.series in R.profiles ? item.series : 'O5';
  const W = +item.w || 0, H = +item.h || 0;
  const fx = fixedParts(item);
  const q = bom(item.type, W, H, { addMesh: !!item.addMesh, fx });
  const pr = R.profiles[ser], ri = R.ri[ser], st = R.st;
  let profile = 0; for (const r in q.prof) profile += q.prof[r] * (pr[r] || 0);
  const lamPct = item.colour && item.colour !== 'White' ? (item.lam === 'both' ? st.lamBoth : st.lamOne) : 0;
  const lamination = profile * lamPct / 100;
  profile += lamination;
  let riKg = 0; for (const r in q.riM) riKg += q.riM[r] * (ri[r] || 0);
  const riCost = riKg * st.riRate;
  const c = R.cons[q.sys];
  let hardware = q.frameM * c.frame + q.sashM * c.sash + (q.glassA + q.fxGlassA + q.louverA) * c.glass;
  for (const id in q.hw) hardware += q.hw[id] * (R.hw[id] || 0);
  const gRate = R.glass[item.glass] ?? 0;
  const fxRate = item.fxGlass ? (R.glass[item.fxGlass] ?? gRate) : gRate;
  const lvRate = R.glass[item.louverGlass || '5MM PINHEAD GLASS'] ?? gRate;
  const glass = q.glassA * gRate + q.fxGlassA * fxRate + q.louverA * lvRate + q.panelA * st.panelRate;
  const mesh = q.meshA * (R.mesh[item.mesh] ?? R.mesh['SS FLYMESH'] ?? 0);
  const profWaste = profile * st.profWaste / 100, riWaste = riCost * st.riWaste / 100, glassWaste = glass * st.glassWaste / 100;
  const rawMat = profile + profWaste + riCost + riWaste + hardware + glass + glassWaste + mesh;
  const areaSqm = W * H / 1e6, areaSqft = areaSqm * SQFT_PER_SQM;
  const fab = areaSqft * st.fabLabour, inst = areaSqft * st.instLabour;
  const subLab = rawMat + fab + inst;
  const profit = subLab * st.profit / 100;
  const extra = +item.extra || 0;
  let basic = subLab + profit + extra;
  const special = +item.rate || 0;            // special selling rate ₹/sq ft overrides the costing
  if (special > 0) basic = special * areaSqft;
  const r2 = n => Math.round(n * 100) / 100;
  return {
    v: 2, areaSqm, areaSqft,
    heads: { profile: r2(profile), lamination: r2(lamination), profWaste: r2(profWaste), ri: r2(riCost), riWaste: r2(riWaste), hardware: r2(hardware),
             glass: r2(glass), glassWaste: r2(glassWaste), mesh: r2(mesh), rawMat: r2(rawMat), fab: r2(fab), inst: r2(inst), subLab: r2(subLab), profit: r2(profit), extra: r2(extra) },
    riKg, bom: q, fx, unit: r2(basic), perSqft: areaSqft ? basic / areaSqft : 0, perSqm: areaSqm ? basic / areaSqm : 0, special: special > 0
  };
}

const api = { RI_ROLES, SERIES, SER_IDS, TYPES, TYPE_IDS, CATS, PROFILE_ROLES, ROLE_IDS, PROFILE_EST, HW_DEF, GLASS_DEF, MESH_DEF,
  defaultProfiles, defaultRI, defaultConsumables, defaultStructure, bom, cost, fixedParts, MIN_CORE, SQFT_PER_SQM };
root.GTEngine = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
