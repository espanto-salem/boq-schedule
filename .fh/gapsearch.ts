import { emptyProject, SAMPLE, compute, emptyWorkdays, type Project, type Item } from '../src/boq';
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
let hits = 0; let gapProjects = 0; let tried = 0;
const examples: unknown[] = [];
for (let t = 0; t < 3000; t += 1) {
    const n = ri(3, 7);
    const items: Item[] = [];
    for (let i = 0; i < n; i += 1) {
        items.push({ ...SAMPLE.items[0], id: `i${i}`, code: `C${i + 1}`, name: `بند ${i + 1}`, manual: ri(1, 5), manualSet: true, pin: rnd() < 0.12 ? ri(0, 14) : 0, preds: [] } as Item);
    }
    for (let i = 1; i < n; i += 1) {
        if (rnd() < 0.75) items[i].preds = [{ id: `i${ri(0, i - 1)}`, type: 'FS', lag: rnd() < 0.35 ? ri(1, 8) : 0, src: 'user' }];
    }
    const p: Project = { ...emptyProject(), items };
    const base = compute(p);
    if (base.cycle) continue;
    const days = emptyWorkdays(base);
    if (!days.length) continue;
    gapProjects += 1;
    for (const d of days) {
        for (const u of base.items) {
            for (const v of base.items) {
                if (u.id === v.id || u.ef > d || v.es <= d) continue;
                const vp = p.items.find((x) => x.id === v.id)!;
                if (vp.preds.some((x) => x.id === u.id)) continue;
                const cand: Project = { ...p, items: p.items.map((it) => (it.id === v.id ? { ...it, preds: it.preds.concat([{ id: u.id, type: 'FS' as const, lag: 0, src: 'user' as const }]) } : it)) };
                tried += 1;
                const nx = compute(cand);
                if (nx.cycle || nx.total > base.total) continue;
                const rem = emptyWorkdays(nx);
                if (!rem.includes(d) && rem.length < days.length && rem.every((x) => days.includes(x))) {
                    hits += 1;
                    if (examples.length < 3) examples.push({ d, u: u.code, v: v.code, before: days, after: rem, total: [base.total, nx.total] });
                }
            }
        }
    }
}
console.log(JSON.stringify({ projects: 3000, gapProjects, tried, hits, examples }));
