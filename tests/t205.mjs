import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequenceBase, emptyProject } from '../src/boq.ts';
import { refineLinks } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const base = emptyProject('اختبار');
const b = autoSequenceBase({ ...base, items: parsed.items });
const r = refineLinks(b);
const names = new Map(b.items.map((i) => [i.id, (i.sec || '').slice(0, 6) + '/' + i.code]));
for (const code of ['9', '11', '14']) {
    const bi = b.items.find((i) => i.code === code && (i.sec || '').includes('إعتياد'));
    const ri = r.items.find((i) => i.id === bi.id);
    console.log(`[${code}] base=${bi.preds.map((p) => names.get(p.id) + p.type).join(',') || 'NONE'} | refined=${ri.preds.map((p) => names.get(p.id) + p.type).join(',') || 'NONE'}`);
}
