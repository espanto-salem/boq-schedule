import fs from 'node:fs';
import { importProjectFile } from './src/interop.ts';
import { compute } from './src/boq.ts';
import { applyCalDates, calView, applyView } from './src/calplan.ts';
const out = {};
for (const f of ['Project_Schedule.xer','MDL4D.xer']) {
  const imp = importProjectFile(f, fs.readFileSync('/downloads/audit/real/'+f,'utf8'));
  const sch = applyCalDates(imp.project, compute(imp.project));
  const view = calView(imp.project, sch);
  const vs = view ? applyView(sch, view) : sch;
  out[f] = { total: vs.total, rows: vs.items.slice(0, 8).map(i => ({ code: i.code, es: i.es, span: i.ef - i.es, dur: i.dur })) };
}
fs.writeFileSync('/downloads/boq-web/expected.json', JSON.stringify(out));
console.log('written', Object.keys(out));
