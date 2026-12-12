import { compute, dateFor } from '../src/boq.ts';
import { EG_HOLIDAYS } from '../src/egHolidays.ts';
const copt = EG_HOLIDAYS.find(h=>h.id==='coptmas-2027');
const jan = EG_HOLIDAYS.find(h=>h.id==='jan25-2027');
const mk = (holidays) => ({
  id:'t', name:'اختبار', start:'2026-12-09', weekend:[5,6], holidays, holidayPack:false,
  items:[{ id:'a', name:'نشاط', qty:1, unit:'م3', prod:1, crew:1, manual:30, preds:[] }],
});
const run = (label, holidays) => {
  const s = compute(mk(holidays));
  const it = s.items[0];
  const end = dateFor('2026-12-09', Math.max(0, it.ef - 1), [5,6]);
  const fmt = (d)=> d? d.toISOString().slice(0,10):'-';
  console.log(label, '| أيام عمل:', s.total, '| تاريخ النهاية:', fmt(end));
};
run('بدون عطل      ', []);
run('+ coptmas 7/1 ', copt.dates);
run('+ jan25 25/1  ', jan.dates);
console.log('coptmas-2027 =', copt.dates.join(','), '| jan25-2027 =', jan.dates.join(','));
