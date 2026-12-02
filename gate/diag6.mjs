import fs from 'node:fs';
import { parseBOQ, autoSequence, emptyProject } from '../src/boq.ts';
import { enforceLogic, strictStage } from '../src/logic.ts';
const text = fs.readFileSync('gate/samples/backfill.txt', 'utf8');
const p = enforceLogic(autoSequence({ ...emptyProject('x'), whatIf: null, items: parseBOQ(text).items })).project;
p.items.forEach((it, i) => {
    console.log(`#${i + 1} stage=${strictStage(it.name)} preds=[${it.preds.map((q) => p.items.findIndex((x) => x.id === q.id) + 1 + (q.lag ? `+${q.lag}` : '')).join(', ')}] «${it.name.slice(0, 45)}»`);
});
