/** يولّد جداول الماركداون للتقرير من نفس الأرقام اللي المحرك بيطلعها */
import fs from 'node:fs';
import { optimise, planFromProject, peakCrews } from '../../src/optimiser/index.ts';
import { dateFor, fmtDate, setHolidays } from '../../src/boq.ts';

const RATES = { civil: 4500, arch: 1900, plumbing: 1850, electrical: 2100, mech: 2300 };
const SIZES = { civil: 4, arch: 2, plumbing: 2, electrical: 2, mech: 2 };
const raw = JSON.parse(fs.readFileSync(process.env.PLAN || '/tmp/plan-119.json', 'utf8'));
const project = raw.project;
setHolidays(project.holidays);
const plan = planFromProject(project);
const peak = peakCrews(project);
const LABELS = { civil: 'أعمال مدنية', arch: 'أعمال معمارية', plumbing: 'أعمال صحية', electrical: 'أعمال كهربائية', mech: 'ميكانيكا وغاز' };
const dateOf = (d) => fmtDate(dateFor(project.start, Math.max(0, d - 1), project.weekend));
const egp = (v) => `${Math.round(v).toLocaleString('en-EG')}`;

const md = (r, withMoney) => {
    const head = withMoney
        ? ['تاريخ النهاية', 'أيام عمل', 'أيام أطقم', 'علاوة التكسير (طقم-يوم)', 'التكلفة (ج.م)', 'الزيادة (ج.م)', 'البنود المتكسّرة', 'فرق عن الحد الأدنى']
        : ['تاريخ النهاية', 'أيام عمل', 'أيام أطقم', 'علاوة التكسير (طقم-يوم)', 'البنود المتكسّرة', 'فرق عن الحد الأدنى'];
    const out = [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`];
    r.frontier.forEach((p) => {
        const kinds = {};
        p.crashed.forEach((c) => { const k = c.extraCrews ? `+${c.extraCrews}` : `${Math.round(c.overtime * 100)}%`; kinds[k] = (kinds[k] || 0) + 1; });
        const summary = Object.keys(kinds).map((k) => `${k}×${kinds[k]}`).join(' ') || '-';
        const row = [dateOf(p.finish), p.finish, Math.round(p.crewDays), Math.round(p.extraWorkCost * 10) / 10];
        if (withMoney) row.push(egp(p.money === null ? 0 : p.money), egp(p.extraMoney === null ? 0 : p.extraMoney));
        row.push(summary, `${p.gapPct.toFixed(1)}%`);
        out.push(`| ${row.join(' | ')} |`);
    });
    return out.join('\n');
};

const A = optimise(plan, { crews: peak, labels: LABELS }, { searchSteps: 600, frontierSteps: 60 });
const B = optimise(plan, { crews: { civil: 4, arch: 4, plumbing: 4, electrical: 4, mech: 1 }, labels: LABELS }, { searchSteps: 600, frontierSteps: 60 });
const M = optimise(plan, { crews: peak, labels: LABELS, costPerCrewDay: RATES, workersPerCrew: SIZES }, { searchSteps: 600, frontierSteps: 60, poolFromPlan: true });

const parts = [
    '## TABLE_A', md(A, false), '',
    '## VERDICT_A', ...A.verdict.lines.map((l) => `- ${l}`), '',
    '## TABLE_B', md(B, false), '',
    '## VERDICT_B', ...B.verdict.lines.map((l) => `- ${l}`), '',
    '## TABLE_MONEY', md(M, true), '',
    '## VERDICT_MONEY', ...M.verdict.lines.map((l) => `- ${l}`), '',
];
fs.writeFileSync('/tmp/tables.md', parts.join('\n'));
console.log(`A: ${A.frontier.length} نقطة · ${A.stats.evaluations} جدول · ${A.stats.ms} مللي`);
console.log(`B: ${B.frontier.length} نقطة · ${B.stats.evaluations} جدول · ${B.stats.ms} مللي`);
console.log(`M: ${M.frontier.length} نقطة · ${M.stats.evaluations} جدول · ${M.stats.ms} مللي`);
console.log(parts.join('\n'));
