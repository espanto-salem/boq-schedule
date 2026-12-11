/** هل إعادة ترتيب الأولويات بعد كل تكسير بتفرق؟ وبتكلّف قد إيه؟ */
import fs from 'node:fs';
import { optimise, planFromProject } from '../../src/optimiser/index.ts';
import { setHolidays } from '../../src/boq.ts';

const raw = JSON.parse(fs.readFileSync(process.env.PLAN || '/tmp/plan-119.json', 'utf8'));
setHolidays(raw.project.holidays);
const plan = planFromProject(raw.project);
const pools = {
    peak: { civil: 9, arch: 24, plumbing: 18, electrical: 29, mech: 2 },
    four: { civil: 4, arch: 4, plumbing: 4, electrical: 4, mech: 1 },
};
for (const [name, crews] of Object.entries(pools)) {
    for (const reorder of [0, 30, 80]) {
        const t0 = process.hrtime.bigint();
        const r = optimise(plan, { crews }, { searchSteps: 600, frontierSteps: 60, reorderSteps: reorder });
        const ms = Number(process.hrtime.bigint() - t0) / 1e6;
        const last = r.frontier[r.frontier.length - 1];
        console.log(`${name} reorder=${reorder}: مقيَّد ${r.constrained.finish} · أسرع ${last.finish} يوم بتكلفة ${last.workCost.toFixed(1)} · ${r.frontier.length} نقطة · ${ms.toFixed(0)}ms · ${r.stats.evaluations} جدول`);
    }
}
