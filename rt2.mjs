import { DOMParser } from '@xmldom/xmldom'; globalThis.DOMParser = DOMParser;
const I = await import('/tmp/interop.mjs'); const B = await import('/tmp/boqmod.mjs'); const fs = await import('node:fs');
for (const f of ['task-links.xml','task-starts.xml','pred.xer']) {
  try {
    const t = fs.readFileSync('/tmp/real/' + f, 'utf8'); const r = I.importProjectFile(f, t);
    B.setHolidays(r.project.holidays); const s = B.compute(r.project);
    const links = r.project.items.reduce((a, i) => a + i.preds.length, 0);
    console.log(f, 'OK tasks', r.project.items.length, 'links', links, 'total', s.total, 'weekend', r.project.weekend, 'hol', r.project.holidays.length, 'start', r.project.start, 'cycle', s.cycle);
    const ex = I.exportMspdi(r.project, r.name), x2 = I.exportXer(r.project, r.name);
    const b1 = I.importMspdi(ex), b2 = I.importXer(x2); B.setHolidays(b1.project.holidays);
    console.log('   re-export MSPDI/XER total:', B.compute(b1.project).total, (B.setHolidays(b2.project.holidays), B.compute(b2.project).total));
  } catch (e) { console.log(f, 'ERR', e.message); }
}
