/**
 * أرقام الفلوس على خطة حقيقية — بأسعار يوم الطقم لكل تخصص
 * Money numbers for a real plan: per-team day rates, per-trade team sizes.
 */
import fs from 'node:fs';
import { optimise, planFromProject, poolFromProject, dailyDemand, RATE_DEFAULT } from '../../src/optimiser/index.ts';
import { dateFor, fmtDate, setHolidays } from '../../src/boq.ts';

const file = process.env.PLAN || '/tmp/plan-119.json';
if (!fs.existsSync(file)) { console.log('SKIP: no plan file'); process.exit(0); }
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const project = raw.project;
setHolidays(project.holidays);
const plan = planFromProject(project);
const pool = poolFromProject(project);
const LABELS = { civil: 'أعمال مدنية', arch: 'أعمال معمارية', plumbing: 'أعمال صحية', electrical: 'أعمال كهربائية', mech: 'ميكانيكا وغاز' };
const dateOf = (d) => fmtDate(dateFor(project.start, Math.max(0, d - 1), project.weekend));
const egp = (v) => Math.round(v).toLocaleString('en-EG');

const t0 = process.hrtime.bigint();
const r = optimise(plan, { ...pool, labels: LABELS }, { searchSteps: 600, frontierSteps: 60, poolFromPlan: true });
const ms = Number(process.hrtime.bigint() - t0) / 1e6;

console.log(`الخطة: ${plan.items.length} بند · ${r.baseFinish} يوم عمل · نهاية ${dateOf(r.baseFinish)}`);
console.log(`أطقم الخطة (أقصى عدد في يوم واحد): ${Math.max(...dailyDemand(r.constrained).map((d) => Object.values(d.byTrade).reduce((a, b) => a + b, 0)))}`);
console.log(`أعلى عمالة في يوم واحد: ${Math.max(...dailyDemand(r.constrained).map((d) => d.workers))} عامل`);
console.log(`\nتكلفة العمالة للخطة كما هي (${r.baseFinish} يوم): ${egp(r.baseMoney)} ج.م · ${Math.round(r.baseCrewDays)} طقم-يوم`);
Object.keys(RATE_DEFAULT).forEach((k) => {
    const d = RATE_DEFAULT[k];
    console.log(`  ${LABELS[k]}: ${d.rate.toLocaleString('en-EG')} ج.م/طقم-يوم — ${d.team} (${d.size} أفراد)`);
});
console.log(`\n${r.stats.evaluations} جدول محسوب في ${ms.toFixed(0)} مللي ثانية`);
console.log('\nالحكم:');
r.verdict.lines.forEach((l) => console.log(`  - ${l}`));

console.log('\n| التاريخ | أيام عمل | طقم-يوم | التكلفة (ج.م) | الزيادة (ج.م) | البنود المتكسّرة | فرق عن الحد الأدنى |');
console.log('|---|---|---|---|---|---|---|');
r.frontier.forEach((p) => {
    const kinds = {};
    p.crashed.forEach((c) => { const k = c.extraCrews ? `+${c.extraCrews}` : `${Math.round(c.overtime * 100)}%`; kinds[k] = (kinds[k] || 0) + 1; });
    const summary = Object.keys(kinds).map((k) => `${k}×${kinds[k]}`).join(' ') || '-';
    console.log(`| ${dateOf(p.finish)} | ${p.finish} | ${Math.round(p.crewDays)} | ${egp(p.money)} | ${p.extraMoney === 0 ? '0' : '+' + egp(p.extraMoney)} | ${summary} | ${p.gapPct.toFixed(1)}% |`);
});

const last = r.frontier[r.frontier.length - 1];
console.log(`\nمن ${r.baseFinish} يوم إلى ${last.finish} يوم: ${r.baseFinish - last.finish} يوم عمل أقل (${Math.round((1 - last.finish / r.baseFinish) * 100)}٪)، بتكلفة ${egp(r.baseMoney)} ← ${egp(last.money)} ج.م، يعني +${egp(last.extraMoney)} ج.م (${((last.extraMoney / r.baseMoney) * 100).toFixed(1)}٪ من تكلفة العمالة).`);
console.log(`تكلفة اليوم الواحد الموفَّر في المتوسط: ${egp(last.extraMoney / (r.baseFinish - last.finish))} ج.م.`);
