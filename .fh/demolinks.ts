import { SAMPLE, autoSequence, emptyWorkdays, compute, scheduleGaps, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
setHolidays(effectiveHolidays(SAMPLE));
const before = { gaps: scheduleGaps(SAMPLE), total: compute(SAMPLE).total, links: SAMPLE.items.reduce((n, it) => n + it.preds.length, 0) };
const seq = autoSequence(SAMPLE);
const after = {
    gaps: scheduleGaps(seq), total: compute(seq).total,
    links: seq.items.reduce((n, it) => n + it.preds.length, 0),
    continuity: seq.items.flatMap((it) => it.preds.filter((x) => x.ruleRef === 'CONTINUITY').map((p) => `${p.id}->${it.code}`)),
    emptyDays: emptyWorkdays(compute(seq)),
};
console.log(JSON.stringify({ before, after }));
