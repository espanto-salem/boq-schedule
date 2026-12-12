import { readFileSync } from 'node:fs';
import { compute } from '../src/boq';
import { scheduleQuality } from '../src/quality';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const s = compute(proj);
const rep = scheduleQuality(s, proj);
const get = k => rep.issues.find(i=>i.kind===k);
console.log(JSON.stringify({
  rows: s.items.length,
  openFinish: get('open-finish')?.count || 0,
  milestoneOnly: get('milestone-only')?.count || 0,
  noLogic: get('no-logic')?.count || 0,
  score: rep.score,
  kinds: rep.issues.map(i=>i.kind)
}, null, 1));
