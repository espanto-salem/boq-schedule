import fs from 'node:fs';
import path from 'node:path';
function walk(d, acc = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, acc); else if (p.endsWith('.xer')) acc.push(p); } return acc; }
const seen = new Set(); const out = [];
for (const f of walk('/downloads/ref-xer')) {
  if (seen.has(path.basename(f))) continue; seen.add(path.basename(f));
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  const i = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('task_code'));
  if (i < 0) continue;
  const h = L[i].split('\t'); const ci = (k) => h.indexOf(k);
  const j = L.findIndex(l => l.startsWith('%F\t') && l.split('\t').includes('last_recalc_date'));
  let dataDate = '', projStart = '';
  if (j >= 0) { const ph = L[j].split('\t'); const r = L[j + 1].split('\t'); dataDate = (r[ph.indexOf('last_recalc_date')] || '').slice(0, 10); projStart = (r[ph.indexOf('plan_start_date')] || '').slice(0, 10); }
  let acts = 0, prog = 0, comp = 0, wbs = 0, minES = '';
  for (let k = i + 1; k < L.length; k++) { const l = L[k]; if (!l.startsWith('%R\t')) break; const c = l.split('\t'); const ty = c[ci('task_type')] || ''; if (ty.includes('WBS')) { wbs++; continue; } acts++; const st = c[ci('status_code')] || ''; if (st !== 'TK_NotStart') prog++; if (st === 'TK_Complete') comp++; const es = (c[ci('early_start_date')] || '').slice(0, 10); if (es && (!minES || es < minES)) minES = es; }
  out.push({ f: path.basename(f), acts, prog, comp, wbs, dataDate, projStart, minES, anchored: !!(minES && dataDate && minES >= dataDate) });
}
const withProg = out.filter(o => o.prog > 0);
const noProg = out.filter(o => o.prog === 0);
console.log('FILES=' + out.length + ' withProgress=' + withProg.length + ' purePlans=' + noProg.length + ' totalActs=' + out.reduce((a, o) => a + o.acts, 0) + ' progActs=' + out.reduce((a, o) => a + o.prog, 0));
console.log('--- progress files (acts / withProgress / dataDate / projStart / earliestES):');
withProg.sort((a, b) => b.prog - a.prog).forEach(o => console.log('  ' + o.f.slice(0, 34).padEnd(35) + String(o.acts).padStart(6) + ' prog=' + String(o.prog).padStart(5) + ' comp=' + String(o.comp).padStart(5) + ' DD=' + (o.dataDate || '?') + ' start=' + (o.projStart || '?') + ' minES=' + (o.minES || '?') + (o.anchored ? ' [ES>=DD]' : '')));
console.log('--- pure plans: ' + noProg.length + ' files, ' + noProg.reduce((a, o) => a + o.acts, 0) + ' activities');
