import fs from 'node:fs';
import path from 'node:path';
import { importXer } from './src/interop.ts';
function walk(d, acc = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, acc); else if (p.endsWith('.xer')) acc.push(p); } return acc; }
const all = walk('/downloads/ref-xer');
const DAY = 86400000;
for (const name of ['Beyti plant baseline -b(fm-baseline).xer', 'cleopatra elmohandesen.xer', 'schedule of Medor.xer', 'V30.xer', 'badra oil.xer']) {
  const f = all.find(p => path.basename(p) === name); if (!f) continue;
  const text = fs.readFileSync(f, 'utf8'); const L = text.split(/\r?\n/);
  const i = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('task_code'));
  const h = L[i].split('\t'); const rows = [];
  for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); rows.push(o); }
  const proj = importXer(text).project;
  const calMap = new Map((proj.calendars || []).map(c => [String(c.id), c]));
  const isWork = (cal, n) => { const s = new Date(n * DAY).toISOString().slice(0, 10); const dow = new Date(n * DAY).getUTCDay() + 1; if (!cal.hrs) return false; const exc = cal.hrs.exc[s]; if (exc !== undefined) return exc.length > 0; return (cal.hrs.dow[String(dow)] || []).length > 0; };
  const hist = new Map(); let n = 0;
  for (const r of rows) {
    if ((r.task_type || '').includes('WBS')) continue;
    const es = (r.early_start_date || '').slice(0, 10), ef = (r.early_end_date || '').slice(0, 10);
    const durH = Number(r.target_drtn_hr_cnt || 0); if (!es || !ef || durH <= 0) continue;
    const cal = calMap.get(String(r.clndr_id)); if (!cal) continue;
    const a = Date.parse(es + 'T00:00:00Z') / DAY, b = Date.parse(ef + 'T00:00:00Z') / DAY;
    let wd = 0; for (let d = a; d <= b; d++) if (isWork(cal, d)) wd++;
    const k = wd - durH / 8; hist.set(k, (hist.get(k) || 0) + 1); n++;
  }
  console.log(name.slice(0, 26).padEnd(27) + ' n=' + String(n).padStart(5) + ' (file workdays in ES..EF) - (dur/8): ' + JSON.stringify([...hist.entries()].sort((x, y) => y[1] - x[1]).slice(0, 5)));
}
