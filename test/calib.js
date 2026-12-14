const E = require('../src/engine.js');
function rates(ser){ const st=E.defaultStructure(); return { profiles:E.defaultProfiles(), ri:E.defaultRI(), cons:E.defaultConsumables(), st,
  hw:Object.fromEntries(E.HW_DEF.map(h=>[h.id,h.rate])), glass:Object.fromEntries(E.GLASS_DEF.map(g=>[g.name,g.rate])), mesh:Object.fromEntries(E.MESH_DEF.map(g=>[g.name,g.rate])) }; }
const R = rates();
const cases = [
 ['SW3M',1165,1190,11635.12],['SW3M',1016,1015,9700.68],['SW3M',880,1060,9326.99],['SW3M',1210,1235,12185.36],['SW3M',1200,1200,11890.24],
 ['SW3M',1160,1195,11644.81],['SW3M',1020,1006,9661.96],['SW3M',1215,1200,11967.68],['SW3M',1190,1213,11925.08],
 ['CW1',478,1190,4324.08,'5mm Clear Toughened'],['CW1',490,1180,4346.31,'5mm Clear Toughened'],
 ['VLE',580,620,2252.59,'5MM PINHEAD GLASS'],['VLE',600,618,2303.61,'5MM PINHEAD GLASS'],['VLE',584,695,2436.31,'5MM PINHEAD GLASS'],['VLE',578,680,2393.41,'5MM PINHEAD GLASS']];
let tot=0, totE=0;
for (const [t,w,h,eva,g] of cases){ const c=E.cost({type:t,series:'O5',w,h,glass:g||'5mm Clear Toughened',mesh:'SS FLYMESH',colour:'White'},R);
  const e2=eva/1.202289; tot+=c.unit; totE+=e2; console.log(t,w,h,'app',c.unit.toFixed(2),'evaBasic',e2.toFixed(2),'diff',(c.unit-e2).toFixed(2), ((c.unit/e2-1)*100).toFixed(2)+'%'); }
console.log('total app',tot.toFixed(2),'eva',totE.toFixed(2));
