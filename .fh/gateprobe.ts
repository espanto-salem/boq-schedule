import { SAMPLE, compute, emptyProject, type Project, type Item } from '../src/boq';
import { scheduleQuality, approvalState } from '../src/quality';
const base = SAMPLE.items[0];
const mk = (id: string, code: string, name: string, stage: number, preds: { id: string; type: string; lag: number }[] = []): Item => ({ ...base, id, code, name, stage, preds, pin: 0, manual: 0, manualSet: false } as unknown as Item);
const items = [
    mk('a', '1', 'حفر وردم', 1),
    mk('b', '2', 'خرسانة مسلحة للقواعد', 4),
    mk('c', '3', 'مباني بالطرد', 7, [{ id: 'b', type: 'FS', lag: 0 }]),
];
const p = { ...emptyProject(), items } as Project;
const sch = compute(p);
const rep = scheduleQuality(sch, p);
const ast = approvalState(rep, 90);
const demoP = { ...SAMPLE } as Project;
const drep = scheduleQuality(compute(demoP), demoP);
const dast = approvalState(drep, 90);
console.log(JSON.stringify({
  floater: { score: rep.score, raw: rep.rawScore, note: rep.scoreNote, kinds: rep.issues.map((i) => i.kind + ':' + i.count), unplacedNames: rep.issues.find((i) => i.kind === 'unplaced')?.items, approval: ast.key, label: ast.label, hardBlock: ast.hardBlock, reasons: ast.reasons },
  demo: { score: drep.score, kinds: drep.issues.map((i) => i.kind + ':' + i.count), approval: dast.key, label: dast.label, hardBlock: dast.hardBlock },
}, null, 1));
