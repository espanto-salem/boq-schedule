import { readFileSync } from 'node:fs';
import { compute, dateFor } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
const proj = JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const hol = effectiveHolidays(proj);
const s = compute(proj);
const on = compute({ ...proj, holidayPack: { on: true, off: [], opt: [] } });
const fmt = (sch) => dateFor(proj.start, Math.max(0, sch.total-1), proj.weekend).toISOString().slice(0,10);
console.log(JSON.stringify({holidaysUsed: hol, totalAsStored: s.total, calAsStored: s.calTotal, endAsStored: fmt(s), totalIfAllHolidaysOn: on.total, endIfAllOn: fmt(on)}, null, 1));
