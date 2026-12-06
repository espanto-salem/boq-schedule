import fs from 'node:fs';
import path from 'node:path';
import { importXer } from './src/interop.ts';
function walk(d, acc = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, acc); else if (p.endsWith('.xer')) acc.push(p); } return acc; }
const all = walk('/downloads/ref-xer');
const targets = [['badra oil.xer', '794'], ['Beyti plant baseline -b(fm-baseline).xer', '841'], ['cleopatra elmohandesen.xer', '866'], ['V30.xer', '1323'], ['schedule of Medor.xer', '841']];
for (const [name, calId] of targets) {
  const f = all.find(p => path.basename(p) === name); if (!f) continue;
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  const i = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('clndr_data'));
  const h = L[i].split('\t'); let raw = null;
  for (let j = i + 1; j < L.length; j++) { if (!L[j].startsWith('%R\t')) break; const c = L[j].split('\t'); const o = {}; h.forEach((k, n) => o[k] = c[n] || ''); if (o.clndr_id === calId) { raw = o; break; } }
  if (!raw) { console.log(name + ' cal ' + calId + ' NOT FOUND'); continue; }
  const nodes = [...raw.clndr_data.matchAll(/\(0\|\|(\d)\(\)\(/g)];
  const days = nodes.map((m, idx) => { const s = m.index, e = idx + 1 < nodes.length ? nodes[idx + 1].index : raw.clndr_data.length; const body = raw.clndr_data.slice(s, e); const sh = [...body.matchAll(/\(s\|([\d:]+)\|f\|([\d:]+)\)/g)].map(x => x[1] + '-' + x[2]); return m[1] + ':' + (sh.length ? sh.join('+') : 'OFF'); });
  const proj = importXer(fs.readFileSync(f, 'utf8')).project;
  const app = (proj.calendars || []).find(c => String(c.id) === calId);
  const appDow = app && app.hrs ? Object.keys(app.hrs.dow).map(k => k + ':' + ((app.hrs.dow[k] || []).map(x => x[0] / 60 + '-' + x[1] / 60).join('+') || 'OFF')).join(' ') : 'noHrs';
  console.log('== ' + name.slice(0, 26) + ' cal ' + calId + ' name="' + (raw.clndr_name || '').slice(0, 18) + '" day_hr_cnt=' + raw.day_hr_cnt);
  console.log('   RAW  ' + days.join(' '));
  console.log('   APP  ' + appDow + '  hpd=' + (app ? app.hoursPerDay : '-') + ' exc=' + (app && app.hrs ? Object.keys(app.hrs.exc).length : '-'));
}
