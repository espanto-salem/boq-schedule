import { readFileSync } from 'node:fs';
import { compute, isAdjustmentName, dateFor } from '../src/boq';
import { findEntry } from '../src/prodlib';
import { GLOBAL_PROD } from '../src/globalseed';
import { scheduleQuality } from '../src/quality';
const proj = JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const drift = [];
for (const it of proj.items) {
  if (it.prodSrc !== 'lib') continue;
  const e = findEntry(GLOBAL_PROD, it.name, it.unit);
  if (!e) continue;
  if (Math.abs((e.prod||0)-(it.prod||0)) > 1e-9 || Math.abs((e.crew||0)-(it.crew||0)) > 1e-9) drift.push({code: it.code, prod: it.prod, dbProd: e.prod, crew: it.crew, dbCrew: e.crew});
}
const base = compute(proj);
const next = compute({ ...proj, items: proj.items.map(it => { const d = drift.find(x=>x.code===it.code); return d ? {...it, prod: d.dbProd, crew: d.dbCrew} : it; }) });
const qb = scheduleQuality(base, proj).score;
const qn = scheduleQuality(next, { ...proj, items: proj.items.map(it => { const d = drift.find(x=>x.code===it.code); return d ? {...it, prod: d.dbProd, crew: d.dbCrew} : it; }) }).score;
const fmt = t => dateFor(proj.start, Math.max(0,t-1), proj.weekend).toISOString().slice(0,10);
console.log(JSON.stringify({driftCount: drift.length, drift: drift.slice(0,8), before:{total:base.total, end:fmt(base.total), score:qb}, after:{total:next.total, end:fmt(next.total), score:qn}}, null, 1));
