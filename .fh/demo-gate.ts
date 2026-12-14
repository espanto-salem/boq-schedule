import { strict as assert } from 'node:assert';
import { SAMPLE, compute, itemStart, itemFinish, setHolidays, type Project } from '../src/boq';
import { auditLinks, enforceLogic } from '../src/logic';
import { effectiveHolidays } from '../src/egHolidays';
import { scheduleQuality } from '../src/quality';
const date = (d: Date) => d.toISOString().slice(0, 10);
setHolidays(effectiveHolidays(SAMPLE));
const plan = compute(SAMPLE);
const c1 = plan.items.find(x => x.code === 'C01')!, c2 = plan.items.find(x => x.code === 'C02')!;
// البند الأول ملهوش سابق حقيقي — بقى مربوط بمعلم «بداية المشروع» (ربط أطراف المشروع)
assert.deepEqual(c1.preds.filter((p) => p.id !== '__start'), []);
assert.equal(c1.preds.filter((p) => p.id === '__start').length, 1);
assert.deepEqual(c2.preds.map(p => [p.id, p.type, p.lag]), [[c1.id, 'FS', 0]]);
assert.equal(c2.es, c1.ef);
assert.deepEqual(auditLinks(SAMPLE), []);
assert.equal(enforceLogic(SAMPLE).added + enforceLogic(SAMPLE).removed, 0);
const bad: Project = structuredClone(SAMPLE);
bad.items.find(x => x.code === 'C01')!.preds = [{ id: 'late', type: 'FS', lag: 0 }];
bad.items.find(x => x.code === 'C02')!.preds = [];
bad.items.push({...bad.items.find(x=>x.code==='C05')!, id:'late', code:'T1', name:'عزل الأسطح والأساسات', preds: []});
const issues = auditLinks(bad);
assert(issues.some(x => x.kind === 'reversed' && x.ids?.includes(c1.id)));
assert(issues.some(x => x.kind === 'dayzero' && x.ids?.includes(c2.id)));
const actual = [plan.total, plan.criticalIds.length, date(itemFinish(SAMPLE, plan.items.reduce((a,b)=>a.ef>b.ef?a:b)))];
// الديمو بقى يبدأ 2027-01-03 (كان 2026-12-06) عشان مايقراش كإنه متأخر — النهاية اتحركت مع البداية
assert.deepEqual(actual, [166, 13, '2027-09-07']);
assert(scheduleQuality(compute(bad), bad).score <= 89);
console.log({actual, first: [date(itemStart(SAMPLE,c1)), date(itemFinish(SAMPLE,c1))], second: [date(itemStart(SAMPLE,c2)), date(itemFinish(SAMPLE,c2))], quality: scheduleQuality(plan,SAMPLE).score, malformedFindings: issues.map(x=>[x.kind,x.ids])});
