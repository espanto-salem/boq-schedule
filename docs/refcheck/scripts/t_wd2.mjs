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
const byCal = new Map();
for (const r of rows) {
  if ((r.task_type || '').includes('WBS')) continue;
  const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
  const durH = Number(r.target_drtn_hr_cnt || 0); if (!es || !ef || durH <= 0) continue;
  const cal = calMap.get(String(r.clndr_id)); if (!cal) continue;
  const a = Date.parse(es + 'T00:00:00Z') / DAY, b = Date.parse(ef + 'T00:00:00Z') / DAY;
  let wd = 0; for (let d = a; d <= b; d++) if (isWork(cal, d)) wd++;
  const k = wd - durH / 8;
  const e = byCal.get(String(r.clndr_id)) || { n: 0, z: 0, p1: 0, other: 0, name: (cal.name || '').slice(0, 14), dow: Object.keys(cal.hrs.dow).filter(x => (cal.hrs.dow[x] || []).length).join(''), exc: Object.keys(cal.hrs.exc).length };
  e.n++; if (k === 0) e.z++; else if (k === 1) e.p1++; else e.other++; byCal.set(String(r.clndr_id), e);
}
const list = [...byCal.entries()].sort((x, y) => y[1].n - x[1].n).slice(0, 8);
list.forEach(([id, e]) => console.log('cal ' + id + ' ' + e.name.padEnd(15) + ' n=' + String(e.n).padStart(5) + ' exact=' + String(e.z).padStart(5) + ' plus1=' + String(e.p1).padStart(4) + ' other=' + e.other + ' workDow=' + e.dow + ' exc=' + e.exc));
