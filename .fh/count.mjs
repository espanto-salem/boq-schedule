import { readFileSync } from 'node:fs';
import { compute, setHolidays } from '../src/boq';
import { effectiveHolidays } from '../src/egHolidays';
import { scheduleQuality } from '../src/quality';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
setHolidays(effectiveHolidays(proj));
const s = compute(proj);
const rep = scheduleQuality(s, proj);
console.log(JSON.stringify({storedItems: proj.items.length, scheduleRows: s.items.length, itemCount: s.itemCount, qualityTotal: rep.total}));
