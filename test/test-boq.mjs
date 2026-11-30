import { compute, dateFor, fmtShort, SAMPLE, csvFor, durationOf, guessStage, autoSequence, weekendLabel } from '../src/boq.ts';
const s = compute(SAMPLE);
console.log('items', s.items.length, 'total', s.total, 'cycle', s.cycle, 'critical', s.criticalIds.length);
for (const it of s.items) {
  console.log(`${it.id.padEnd(3)} ${String(it.dur).padStart(3)}d es${String(it.es).padStart(4)} ef${String(it.ef).padStart(4)} tf${String(it.tf).padStart(3)} ${it.critical?'CRIT':'    '} ${fmtShort(dateFor(SAMPLE.start, it.es, SAMPLE.weekend))}→${fmtShort(dateFor(SAMPLE.start, Math.max(it.es,it.ef-1), SAMPLE.weekend))} ${it.name}`);
}
let bad=0;
for (const it of s.items) for (const p of it.preds) {
  const pred = s.items.find(x=>x.id===p.id);
  if (!pred) { console.log('missing pred', it.id, p.id); bad++; continue; }
  const need = p.type==='FS'? pred.ef+p.lag : p.type==='SS'? pred.es+p.lag : p.type==='FF'? pred.ef+p.lag-it.dur : pred.es+p.lag-it.dur;
  if (it.es < need - 1e-9) { console.log('VIOLATION', it.id, p, 'es', it.es, 'need', need); bad++; }
}
console.log('violations', bad);
const end = dateFor(SAMPLE.start, s.total-1, SAMPLE.weekend);
console.log('end', end.toISOString().slice(0,10), weekendLabel(SAMPLE.weekend));
console.log('csv lines', csvFor(s, SAMPLE).split('\n').length);
console.log('guessStage', guessStage('أعمال دهانات', 'arch'), guessStage('تمديدات صحية', 'plumbing'), guessStage('بند جديد','civil'));
console.log('json size', JSON.stringify(SAMPLE).length);
