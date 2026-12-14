const E = require('../src/engine.js');
const R = { profiles:E.defaultProfiles(), ri:E.defaultRI(), cons:E.defaultConsumables(), st:E.defaultStructure(),
  hw:Object.fromEntries(E.HW_DEF.map(h=>[h.id,h.rate])), glass:Object.fromEntries(E.GLASS_DEF.map(g=>[g.name,g.rate])), mesh:{'SS FLYMESH':247.48} };
for (const [w,h] of [[1215,1200],[880,1060],[1210,1235]]) { const a=E.cost({type:'SW3M',series:'O5',w,h,glass:'5mm Clear Toughened'},R).unit, b=E.cost({type:'SW3M',series:'O7',w,h,glass:'5mm Clear Toughened'},R).unit, c=E.cost({type:'SW3M',series:'O10',w,h,glass:'5mm Clear Toughened'},R).unit; console.log(w,h,a.toFixed(0),b.toFixed(0),(b/a).toFixed(3),c.toFixed(0),(c/a).toFixed(3)); }
for (const t of E.TYPE_IDS){ const T=E.TYPES[t]; const c=E.cost({type:t,series:T.cat==='Door'?'O7':'O5',w:T.w,h:T.h,glass:'5mm Clear Toughened',mesh:'SS FLYMESH'},R); console.log(t.padEnd(6),T.cat.padEnd(10),T.w+'x'+T.h, 'Rs/sqft', c.perSqft.toFixed(0), 'unit', c.unit.toFixed(0)); }
