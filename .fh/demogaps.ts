import { SAMPLE, compute, emptyWorkdays, proposeGapClosure, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { applyCalDates } from '../src/calplan';
setHolidays(effectiveHolidays(SAMPLE));
const sch = applyCalDates(SAMPLE, compute(SAMPLE));
const days = emptyWorkdays(sch);
const out = days.map((d) => { const r = proposeGapClosure(SAMPLE, d, (p) => applyCalDates(p, compute(p)), sch, days); return [d, r.explain.kind, r.explain.holdCode || '', r.explain.predCode || '', r.explain.lagDays ?? '', r.explain.pinDay ?? '', r.explain.succCode || '']; });
console.log(JSON.stringify({ total: sch.total, days, out }));
