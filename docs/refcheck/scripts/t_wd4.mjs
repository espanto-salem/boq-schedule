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
const zM = new Map(), pM = new Map(); const dayCount = new Map();
for (const r of rows) {
  if ((r.task_type || '').includes('WBS')) continue;
  const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
  const durH = Number(r.target_drtn_hr_cnt || 0); if (!es || !ef || durH <= 0) continue;
  const cal = calMap.get(String(r.clndr_id)); if (!cal) continue;
  const a = Date.parse(es + 'T00:00:00Z') / DAY, b = Date.parse(ef + 'T00:00:00Z') / DAY;
  let wd = 0; for (let d = a; d <= b; d++) if (isWork(cal, d)) wd++;
  const k = wd - durH / 8;
  if (k === 0) zM.set(es.slice(0, 7), (zM.get(es.slice(0, 7)) || 0) + 1);
  else if (k === 1) { pM.set(es.slice(0, 7), (pM.get(es.slice(0, 7)) || 0) + 1); for (let d = a; d <= b; d++) if (isWork(cal, d)) { const s = new Date(d * DAY).toISOString().slice(0, 10); dayCount.set(s, (dayCount.get(s) || 0) + 1); } }
}
const months = [...new Set([...zM.keys(), ...pM.keys()])].sort();
console.log('month   exact  plus1');
months.forEach(m => console.log('  ' + m + '  ' + String(zM.get(m) || 0).padStart(5) + '  ' + String(pM.get(m) || 0).padStart(5)));
const top = [...dayCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log('most common working days inside +1 spans: ' + JSON.stringify(top));
