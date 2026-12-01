import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, emptyProject } from '../src/boq.ts';
import { __lastPreBreak } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
autoSequence({ ...emptyProject('x'), items: parsed.items });
const b = __lastPreBreak;
const names = new Map(b.items.map((i) => [i.id, (i.sec || '').slice(0, 6) + '/' + i.code + ':st' + i.stage]));
// Kahn: مين في الحلقات
const ids = new Set(b.items.map((it) => it.id));
const indeg = new Map(); const succ = new Map();
b.items.forEach((it) => { indeg.set(it.id, 0); succ.set(it.id, []); });
b.items.forEach((it) => it.preds.forEach((p) => { if (ids.has(p.id) && p.id !== it.id) { indeg.set(it.id, indeg.get(it.id) + 1); succ.get(p.id).push(it.id); } }));
const queue = b.items.filter((it) => !indeg.get(it.id)).map((it) => it.id);
const done = new Set();
while (queue.length) { const id = queue.pop(); done.add(id); succ.get(id).forEach((n) => { indeg.set(n, indeg.get(n) - 1); if (!indeg.get(n)) queue.push(n); }); }
const rest = b.items.filter((it) => !done.has(it.id));
console.log('cycle members:', rest.length);
for (const it of rest.slice(0, 25)) {
    const ps = it.preds.filter((p) => !done.has(p.id)).map((p) => names.get(p.id) + p.type + (p.lag ? '+' + p.lag : ''));
    console.log(' ', names.get(it.id), '<-', ps.join(', '));
}
