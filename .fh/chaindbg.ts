import { readFileSync } from 'node:fs';
import { compute, type Project, type Computed } from '../src/boq';
const lib = JSON.parse(readFileSync('/tmp/khosous-lib.json', 'utf8'));
const cur = lib.list[lib.current ? 0 : 0];
const project: Project = cur.project;
const s = compute(project);
console.log('total', s.total, 'items', s.items.length, 'cycle', s.cycle);
const real = s.items.filter((i) => !i.milestone);
const crit = s.items.filter((i) => i.critical && !i.milestone);
console.log('crit', crit.length, 'critIds', crit.map((i) => i.code || i.id).join(','));
const byId = new Map(s.items.map((i) => [i.id, i] as const));
let tail: Computed | null = null;
for (const it of crit) if (!tail || it.ef > tail.ef || (it.ef === tail.ef && it.dur > tail.dur)) tail = it;
console.log('tail', tail && { code: tail.code, es: tail.es, ef: tail.ef, dur: tail.dur });
const critMap = new Map(crit.map((i) => [i.id, i] as const));
const chain: Computed[] = [];
const seen = new Set<string>();
let walk: Computed | null = tail;
while (walk && !seen.has(walk.id)) {
    seen.add(walk.id); chain.unshift(walk);
    const at = walk.es;
    const cands = (walk.preds || []).map((p) => byId.get(p.id)).filter((x): x is Computed => !!x && x.ef <= at).sort((a, b) => b.ef - a.ef);
    const prev = cands.filter((x) => critMap.has(x.id))[0];
    if (!prev) {
        console.log('stop at', walk.code, 'es', walk.es, 'ef', walk.ef, 'allpreds', cands.map((x) => `${x.code || x.id}[es${x.es},ef${x.ef},ms${x.milestone ? 1 : 0},crit${x.critical ? 1 : 0}]`).join(' | '));
        break;
    }
    walk = prev;
}
console.log('chain', chain.map((i) => `${i.code || i.id}(${i.es}-${i.ef})`).join(' -> '));
console.log('chainDur', chain.reduce((c, i) => c + Math.max(1, i.dur), 0), 'span', chain.length ? `${chain[0].es}..${chain[chain.length - 1].ef}` : '-');
console.log('miles', s.items.filter((i) => i.milestone).map((i) => `${i.code || i.id}@${i.es}`).join(','));
