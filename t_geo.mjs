import { SAMPLE, compute, setHolidays, dateFor } from './src/boq.ts';
import { effectiveHolidays } from './src/egHolidays.ts';

setHolidays(effectiveHolidays(SAMPLE));
const sch = compute(SAMPLE);
const iso = (d) => d.toISOString().slice(0, 10);
const code = new Map(SAMPLE.items.map((i) => [i.id, i.code]));
console.log(`الإجمالي ${sch.total} يوم عمل، النهاية ${iso(dateFor(SAMPLE.start, Math.max(0, sch.total - 1), SAMPLE.weekend))}`);
for (const it of sch.items) {
  const p = (it.preds || []).map((x) => `${code.get(x.id) || '?'}${x.lag ? '+' + x.lag : ''}`).join(' ') || '—';
  console.log(`${it.code} ${it.name} | سوابق: ${p} | ${iso(dateFor(SAMPLE.start, it.es, SAMPLE.weekend))} ← ${iso(dateFor(SAMPLE.start, Math.max(it.es, it.ef - 1), SAMPLE.weekend))}`);
}
