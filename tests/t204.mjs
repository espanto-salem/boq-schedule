import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, linkTargets } from '../src/boq.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const items = parsed.items;
const stages = Array.from(new Set(items.map((i) => i.stage))).sort((a, b) => a - b);
const it9 = items.find((i) => i.code === '9' && (i.sec || '').includes('إعتياد'));
const position = stages.indexOf(it9.stage);
console.log('position', position, 'stage', it9.stage);
for (let pi = position - 1; pi >= 0; pi--) {
    const t = linkTargets(items, it9, stages[pi]);
    console.log('pi', pi, 'stage', stages[pi], 'targets', t.map((x) => x.code).join(',') || '-');
    if (t.length) break;
}
