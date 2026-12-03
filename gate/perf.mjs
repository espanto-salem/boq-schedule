import { emptyProject, compute } from '../src/boq.ts';
import { analyse } from '../src/analysis.ts';
const N = Number(process.argv[2] || 1000);
const items = Array.from({ length: N }, (_, i) => ({ id: 'I' + i, code: 'I' + i, trade: 'general', name: 'بند ' + i, unit: 'م3', qty: 100, crew: 1, prod: 10, stage: 1 + (i % 6), manual: 0, pin: 0, preds: i ? [{ id: 'I' + (i - 1 - (i % 3)), type: 'FS', lag: 0 }] .filter((p) => p.id !== 'I-1') : [] }));
const p = { ...emptyProject(), start: '2027-01-03', items };
let t = Date.now(); const s = compute(p); const t1 = Date.now() - t;
t = Date.now(); try { analyse(p, s); } catch (e) { console.log('analyse err', e.message); } const t2 = Date.now() - t;
console.log(`PERF ${N} items: compute ${t1}ms, analyse ${t2}ms, total ${s.total}d`);
