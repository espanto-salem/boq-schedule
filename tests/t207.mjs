import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequenceBase, emptyProject } from '../src/boq.ts';
import { linkGasPlant, applyCuring } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const b = linkGasPlant(applyCuring(autoSequenceBase({ ...emptyProject('x'), items: parsed.items }), false));
const names = new Map(b.items.map((i) => [i.id, (i.sec || '').slice(0, 6) + '/' + i.code]));
const it9 = b.items.find((i) => i.code === '9' && (i.sec || '').includes('إعتياد'));
// من يشير إلى 9؟
const predsOf = new Map(b.items.map((i) => [i.id, i.preds.map((p) => p.id)]));
// DFS من 9 عبر اللواحق: هل نرجع لـ 9؟
const succ = new Map();
b.items.forEach((i) => i.preds.forEach((p) => { if (!succ.has(p.id)) succ.set(p.id, []); succ.get(p.id).push(i.id); }));
const path = [];
const seen = new Set();
function dfs(id) {
    if (id === it9.id && path.length) return true;
    if (seen.has(id)) return false;
    seen.add(id); path.push(id);
    for (const n of succ.get(id) || []) if (dfs(n)) return true;
    path.pop(); return false;
}
dfs(it9.id);
console.log('cycle path:', path.map((id) => names.get(id)).join(' -> '));
// ومن ناحية السوابق
const path2 = []; const seen2 = new Set();
function dfs2(id) {
    if (id === it9.id && path2.length) return true;
    if (seen2.has(id)) return false;
    seen2.add(id); path2.push(id);
    for (const n of predsOf.get(id) || []) if (dfs2(n)) return true;
    path2.pop(); return false;
}
dfs2(it9.id);
console.log('pred-chain back to 9:', path2.map((id) => names.get(id)).join(' <- '));
