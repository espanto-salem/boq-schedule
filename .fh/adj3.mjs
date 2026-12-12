import { SAMPLE, compute, dateFor, isAdjustmentName } from '../src/boq.ts';
const p = JSON.parse(JSON.stringify(SAMPLE));
const anchor = p.items.find(x => x.code === 'C01') || p.items[0];
const adj = { ...JSON.parse(JSON.stringify(anchor)), id: 'adj-1', code: '3.1', name: 'علاوة على البند السابق — اختبار', preds: [], manual: 0, manualSet: true };
const i = p.items.indexOf(anchor);
p.items.splice(i + 1, 0, adj);
const s = compute(p);
const fmt = (n) => { const d = dateFor(p.start, n, p.weekend); return d ? d.toISOString().slice(0,10) : '—'; };
for (const code of ['C01', '3.1']) {
  const it = s.items.find(x => x.code === code);
  if (!it) continue;
  console.log(code, '| dur', it.dur, '| es', it.es, 'ef', it.ef, '| start', fmt(it.es), '| end', fmt(Math.max(it.es, it.ef - 1)), '| tf', it.tf);
}
console.log('isAdj(3.1):', isAdjustmentName('علاوة على البند السابق — اختبار'));
