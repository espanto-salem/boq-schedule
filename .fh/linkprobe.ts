import { emptyProject, SAMPLE, compute, guessStage, type Project, type Item } from '../src/boq';
import { enforceLogic } from '../src/logic';
const base = SAMPLE.items[0];
const mk = (id: string, code: string, name: string, stage: number): Item => ({ ...base, id, code, name, stage, preds: [], pin: 0, manual: 0, manualSet: false } as Item);
const items = [
    mk('a', '1', 'حفر وردم', guessStage('حفر وردم', 'civil')),
    mk('b', '2', 'خرسانة عادية للقواعد', guessStage('خرسانة عادية للقواعد', 'civil')),
    mk('c', '3', 'خرسانة مسلحة للقواعد', guessStage('خرسانة مسلحة للقواعد', 'civil')),
    mk('d', '4', 'مباني بالطوب', guessStage('مباني بالطوب', 'arch')),
];
const p: Project = { ...emptyProject(), items };
const before = compute(p);
const r = enforceLogic(p);
const after = compute(r.project);
console.log(JSON.stringify({
    stages: items.map((i) => [i.code, i.name, i.stage]),
    added: r.added, removed: r.removed, links: r.links,
    predsAfter: r.project.items.map((i) => [i.code, (i.preds || []).map((x) => x.id)]),
    durBefore: before.total, durAfter: after.total,
    startsAfter: after.items.map((x) => [x.code, x.es, x.ef]),
}, null, 1));
