import { build } from 'esbuild';
import { DOMParser } from '@xmldom/xmldom';
globalThis.DOMParser = DOMParser;
await build({ entryPoints: ['src/interop.ts'], bundle: true, format: 'esm', outfile: '/tmp/interop.mjs', platform: 'node', logLevel: 'error' });
await build({ entryPoints: ['src/boq.ts'], bundle: true, format: 'esm', outfile: '/tmp/boqmod.mjs', platform: 'node', logLevel: 'error' });
const I = await import('/tmp/interop.mjs'); const B = await import('/tmp/boqmod.mjs');
const fs = await import('node:fs');
// sample project with varied link types/lags/holidays
let p = JSON.parse(JSON.stringify(B.SAMPLE)); p.holidays = ['2027-01-07', '2027-03-15'];
p.items[3].preds = [{ id: p.items[2].id, type: 'SS', lag: 2 }, { id: p.items[1].id, type: 'FS', lag: 0 }];
p.items[5].preds = [{ id: p.items[4].id, type: 'FF', lag: 1 }];
B.setHolidays(p.holidays);
const base = B.compute(p);
const sig = (proj) => { B.setHolidays(proj.holidays); const s = B.compute(proj); return { total: s.total, crit: s.criticalIds.length, n: s.items.length, durs: s.items.map(i => i.dur).join(','), links: s.items.reduce((a, i) => a + i.preds.length, 0), types: s.items.flatMap(i => i.preds.map(q => q.type + q.lag)).sort().join(',') }; };
const s0 = sig(p); console.log('orig', JSON.stringify(s0));
for (const [kind, ex, im, ext] of [['MSPDI', I.exportMspdi, I.importMspdi, 'xml'], ['XER', I.exportXer, I.importXer, 'xer']]) {
  const text = ex(p, 'مشروع اختبار'); fs.writeFileSync(`/tmp/rt.${ext}`, text);
  const back = im(text);
  const s1 = sig(back.project);
  console.log(kind, 'bytes', text.length, JSON.stringify(s1), 'weekend', back.project.weekend, 'hol', back.project.holidays, 'start', back.project.start, 'name', back.name);
  console.log(kind, 'MATCH total/crit/n/durs/links/types:', s1.total === s0.total, s1.crit === s0.crit, s1.n === s0.n, s1.durs === s0.durs, s1.links === s0.links, s1.types === s0.types);
  B.setHolidays(back.project.holidays); const sb = B.compute(back.project); B.setHolidays(p.holidays); const so = B.compute(p);
  let same = 0; so.items.forEach(o => { const b = sb.items.find(x => x.name.endsWith(o.name)); if (b && b.es === o.es && b.ef === o.ef && b.tf === o.tf) same++; });
  console.log(kind, 'per-task es/ef/tf identical:', same + '/' + so.items.length);
  // second generation
  const again = ex(back.project, back.name); const s2 = sig(im(again).project); console.log(kind, 'gen2 total', s2.total, s2.crit);
}
