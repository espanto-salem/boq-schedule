import { emptyProject, compute } from '../src/boq';
import { scheduleQuality } from '../src/quality';
const mk = (id: string, dur: number, preds: any[] = [], extra: any = {}) => ({ id, code: id, trade: 'general', name: id, unit: 'م3', qty: dur * 10, crew: 1, prod: 10, stage: 1, manual: 0, pin: 0, preds, ...extra });
const run = (items: any[]) => { const p: any = { ...emptyProject(), start: '2027-01-03', items }; return scheduleQuality(compute(p), p); };
const a = mk('A', 5, [], { entry: true });
const b = mk('B', 4, [], { entry: true, trade: 'electrical' });
const r = run([a, b]);
console.log(JSON.stringify({score: r.score, issues: (r.issues||[]).map((i:any)=>`${i.kind} x${i.count}`)}, null, 1));
