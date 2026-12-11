/** تصدير المنحنى كملف JSON للواجهة/المراجعة */
import fs from 'node:fs';
import { optimise, planFromProject, peakCrews, defaultRates, defaultCrewSizes } from '../../src/optimiser/index.ts';
import { dateFor, fmtISO, setHolidays } from '../../src/boq.ts';

const raw = JSON.parse(fs.readFileSync(process.env.PLAN || '/tmp/plan-119.json', 'utf8'));
const project = raw.project;
setHolidays(project.holidays);
const plan = planFromProject(project);
const peak = peakCrews(project);
const LABELS = { civil: 'أعمال مدنية', arch: 'أعمال معمارية', plumbing: 'أعمال صحية', electrical: 'أعمال كهربائية', mech: 'ميكانيكا وغاز' };
const iso = (day) => fmtISO(dateFor(project.start, Math.max(0, day - 1), project.weekend));

const dump = (crews, label, rates) => {
    const r = optimise(plan, { crews, labels: LABELS, costPerCrewDay: rates, workersPerCrew: defaultCrewSizes() }, { searchSteps: 600, frontierSteps: 60, poolFromPlan: !rates });
    return {
        label, crews, feasible: r.feasible, baseFinish: r.baseFinish, baseCost: r.baseCost,
        floor: r.floor, resourceFloor: r.resourceFloor, minRatio: r.minRatio,
        verdict: r.verdict, evaluations: r.stats.evaluations, ms: r.stats.ms,
        points: r.frontier.map((p) => ({
            finish: p.finish, endDate: iso(p.finish), crewDays: p.crewDays, workCost: p.workCost, money: p.money, extraCrewDays: p.extraCrewDays, extraWorkCost: p.extraWorkCost, extraMoney: p.extraMoney,
            lowerBoundCost: p.lowerBoundCost, gapPct: Math.round(p.gapPct * 10) / 10,
            crashed: p.crashed.map((c) => ({ id: c.id, extraCrews: c.extraCrews, overtime: c.overtime, daysSaved: c.daysSaved })),
        })),
    };
};

const out = {
    plan: { items: plan.items.length, name: raw.name },
    scenarios: [
        dump(peak, 'أطقم الخطة (ذروة)'),
        dump({ civil: 4, arch: 4, plumbing: 4, electrical: 4, mech: 1 }, '٤ أطقم لكل مجموعة'),
        dump(peak, 'بالفلوس (أسعار يوم الطقم)', defaultRates()),
    ],
};
fs.writeFileSync('/downloads/frontier-119.json', JSON.stringify(out, null, 1));
console.log('written', JSON.stringify(out.scenarios.map((s) => ({ label: s.label, points: s.points.length, first: s.points[0].finish, last: s.points[s.points.length - 1].finish }))));
