import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, emptyProject } from '../src/boq.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const seq = autoSequence({ ...emptyProject('x'), items: parsed.items });
for (const code of ['55', '56', '11']) {
    const it = seq.items.find((i) => i.code === code && (i.sec || '').includes(code === '11' ? 'الكهرب' : 'إعتياد'));
    console.log(code, JSON.stringify(it.preds));
}
