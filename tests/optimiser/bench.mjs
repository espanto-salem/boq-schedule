/**
 * تشغيل المحرّك على خطة حقيقية (١١٩ بند) وقياس الوقت
 * Run the engine on a real plan and print the verdict, the frontier and timings.
 *
 * The plan file is NOT in this repo: it is the user's own project export.
 *   PLAN=/path/to/plan.json node bench
 * Shape: { name, project } where project is the app's Project.
 */
import fs from 'node:fs';
import { optimise, planFromProject, peakCrews, whoStartsOn } from '../../src/optimiser/index.ts';
import { compute, dateFor, fmtDate, setHolidays } from '../../src/boq.ts';

const file = process.env.PLAN || '/tmp/plan-119.json';
if (!fs.existsSync(file)) {
    console.log(`SKIP: مفيش ملف خطة على ${file} — ده مش جزء من الريبو`);
    process.exit(0);
}

const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const project = raw.project;
setHolidays(project.holidays);
const cpm = compute(project);
const plan = planFromProject(project);
const peak = peakCrews(project);

const LABELS = { civil: 'أعمال مدنية', arch: 'أعمال معمارية', plumbing: 'أعمال صحية', electrical: 'أعمال كهربائية', mech: 'ميكانيكا وغاز' };
const dateOf = (day) => fmtDate(dateFor(project.start, Math.max(0, day - 1), project.weekend));

console.log(`الخطة: ${plan.items.length} بند · CPM عادي ${cpm.total} يوم عمل · نهاية ${dateOf(cpm.total)}`);
console.log(`ذروة الأطقم في الخطة الحالية: ${JSON.stringify(peak)}`);

const table = (r) => {
    console.log('التاريخ | أيام عمل | أيام أطقم | شغل+علاوة | البنود المتكسّرة | فرق عن الحد الأدنى | فرق عن المرجع');
    r.frontier.forEach((p) => {
        const kinds = {};
        p.crashed.forEach((c) => { const k = c.extraCrews ? `+${c.extraCrews}` : `${Math.round(c.overtime * 100)}%`; kinds[k] = (kinds[k] || 0) + 1; });
        const summary = Object.keys(kinds).map((k) => `${k}×${kinds[k]}`).join(' ') || '-';
        console.log([
            dateOf(p.finish), p.finish, Math.round(p.crewDays),
            Math.round(p.workCost * 10) / 10, summary,
            `${p.gapPct.toFixed(1)}%`, `${p.refPct.toFixed(1)}%`,
        ].join(' | '));
    });
};

const run = (pool, opts, label) => {
    const t0 = process.hrtime.bigint();
    const r = optimise(plan, pool, opts);
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    console.log(`\n=== ${label} ===`);
    console.log(`أطقم: ${JSON.stringify(pool.crews)}`);
    console.log(`جدول مقيَّد ${r.constrained.finish} يوم (${dateOf(r.constrained.finish)}) · ${r.stats.evaluations} جدول محسوب · ${ms.toFixed(0)} مللي ثانية`);
    console.log(`أرضية نظرية: ${r.floor} يوم بدون قيد أطقم · ${r.resourceFloor} يوم بسقف الأطقم`);
    if (r.notes.length) r.notes.forEach((n) => console.log(`  ملاحظة: ${n}`));
    console.log('— الحكم:');
    r.verdict.lines.forEach((l) => console.log(`  ${l}`));
    table(r);
    return r;
};

const A = run({ crews: peak, labels: LABELS }, { searchSteps: 600, frontierSteps: 60 }, 'أ) أطقم الخطة نفسها (ذروتها)');
const B = run({ crews: { civil: 4, arch: 4, plumbing: 4, electrical: 4, mech: 1 }, labels: LABELS }, { searchSteps: 600, frontierSteps: 60 }, 'ب) ٤ أطقم لكل مجموعة — قيد الموارد بيشتغل');
const C = run({ crews: { civil: 4, arch: 6, plumbing: 5, electrical: 8, mech: 1 }, labels: LABELS }, { searchSteps: 600, frontierSteps: 40 }, 'ج) أطقم متوسطة');

// قياس الزمن والثبات
const times = [];
let sig = null;
for (let k = 0; k < 5; k += 1) {
    const t0 = process.hrtime.bigint();
    const r = optimise(plan, { crews: peak, labels: LABELS }, { searchSteps: 600, frontierSteps: 60 });
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
    const s = JSON.stringify(r.frontier.map((p) => [p.finish, Math.round(p.workCost * 1000), Math.round(p.crewDays), p.crashed.map((c) => c.id).join(',')]));
    if (sig === null) sig = s;
    else if (sig !== s) console.log('!! النتيجة اتغيرت بين تشغيلين');
}
times.sort((a, b) => a - b);
console.log(`\nزمن الحساب (٥ تشغيلات): وسيط ${times[2].toFixed(0)} مللي · أقل ${times[0].toFixed(0)} · أعلى ${times[4].toFixed(0)}`);

const fastest = B.frontier[B.frontier.length - 1] || B.constrained;
console.log(`\nسيناريو ب: أسرع نقطة ${fastest.finish} يوم، ${fastest.crashed.length} بند اتكسّر، واللي بيبدأ يوم 0: ${whoStartsOn(fastest, 0).map((r) => r.id).join(', ') || '-'}`);
console.log(`عدد بنود الخطة: ${plan.items.length} · أطقم ذروة: ${Object.values(peak).reduce((a, b) => a + b, 0)}`);
