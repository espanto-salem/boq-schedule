import { EG_HOLIDAYS } from '../src/egHolidays.ts';
const win = { from: '2026-12-09', to: '2027-01-12' };
const want = /coptmas-2027|jan25-2027/;
for (const h of EG_HOLIDAYS.filter(h => want.test(h.id))) {
  const inside = h.dates.filter(d => d >= win.from && d <= win.to);
  console.log(h.id, '|', h.name, '| dates:', h.dates.join(','), '| inside project window:', inside.length ? inside.join(',') : 'NO');
}
