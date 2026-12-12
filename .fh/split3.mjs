import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName } from '../src/boq';
import { scheduleQuality } from '../src/quality';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const rep = scheduleQuality(s, proj);
console.log(JSON.stringify({adjMilestone: isAdjustmentName('تسليم المشروع'), repTotal: rep.total, sItems: s.items.length}));
