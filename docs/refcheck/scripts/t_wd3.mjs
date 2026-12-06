import fs from 'node:fs';
import { importXer } from './src/interop.ts';
const text = fs.readFileSync('/downloads/ref-xer/RESIDENTIAL PROJECTS/DHBL-24FEB13_VER-7.0.xer', 'utf8');
const L = text.split(/\r?\n/);
const i = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('task_code'));
const h = L[i].split('\t'); const rows = [];
for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); }
const proj = importXer(text).project;
const calMap = new Map((proj.calendars || []).map(c => [String(c.id), c]));
const DAY = 86400000;
const isWork = (cal, n) => { const s = new Date(n * DAY).toISOString().slice(0, 10); const dow = new Date(n * DAY).getUTCDay() + 1; if (!cal.hrs) return false; const exc = cal.hrs.exc[s]; if (exc !== undefined) return exc.length > 0; return (cal.hrs.dow[String(dow)] || []).length > 0; };
const g = { z: { esT: new Map(), efT: new Map(), n: 0 }, p1: { esT: new Map(), efT: new Map(), n: 0 } };
for (const r of rows) {
  if ((r.task_type || '').includes('WBS')) continue;
  const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
  const durH = Number(r.target_drtn_hr_cnt || 0); if (!es || !ef || durH <= 0) continue;
  const cal = calMap.get(String(r.clndr_id)); if (!cal) continue;
  const a = Date.parse(es + 'T00:00:00Z') / DAY, b = Date.parse(ef + 'T00:00:00Z') / DAY;
  let wd = 0; for (let d = a; d <= b; d++) if (isWork(cal, d)) wd++;
  const k = wd - durH / 8; const grp = k === 0 ? g.z : k === 1 ? g.p1 : null; if (!grp) continue;
  grp.n++;
  const et = (r.early_start_date || '').slice(11, 16) || '00:00', ft = (r.early_end_date || '').slice(11, 16) || '00:00';
  grp.esT.set(et, (grp.esT.get(et) || 0) + 1); grp.efT.set(ft, (grp.efT.get(ft) || 0) + 1);
}
for (const k of ['z', 'p1']) { const x = g[k]; console.log(k + ' n=' + x.n + ' ES times ' + JSON.stringify([...x.esT.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)) + ' EF times ' + JSON.stringify([...x.efT.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4))); }
