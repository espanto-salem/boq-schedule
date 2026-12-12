import { SAMPLE, compute, setHolidays } from '../src/boq';
import { scheduleQuality, approvalState } from '../src/quality';
import { effectiveHolidays } from '../src/egHolidays';
setHolidays(effectiveHolidays(SAMPLE));
const base = () => JSON.parse(JSON.stringify(SAMPLE));
const run = (p: any) => { const c: any = compute(p); const q: any = scheduleQuality(c, p); const a: any = approvalState(q, 90); return {score: q.score, label: a.label, kinds: (q.issues||[]).map((i:any)=>`${i.kind} x${i.count}`), reasons: a.reasons}; };

// (أ) الديمو زي ما هو
console.log('demo', JSON.stringify(run(base())));

// (ب) بندين في المرحلة الأولى من غير سابق
const two = base();
two.items.find((i: any) => i.code === 'C05').stage = 1;
two.items.find((i: any) => i.code === 'C05').preds = [];
console.log('two-day-one', JSON.stringify(run(two)));

// (ج) إنتاجية مستحيلة
const bad = base();
bad.items.find((i: any) => i.code === 'C01').prod = 0.03;
console.log('absurd-prod', JSON.stringify(run(bad)));
