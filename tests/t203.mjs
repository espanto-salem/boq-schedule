import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, compute, emptyProject } from '../src/boq.ts';
import { refineLinks } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const base = emptyProject('اختبار');
const seq = autoSequence({ ...base, items: parsed.items });
const targets = ['9', '11', '14'];
for (const code of targets) {
    const it = seq.items.find((i) => i.code === code && (i.sec || '').includes('إعتياد'));
    console.log(`seq [${code}] st=${it.stage} preds=${it.preds.map((p) => p.id + p.type + '+' + p.lag).join(',') || 'NONE'}`);
}
const sch = compute(seq);
for (const code of targets) {
    const it = sch.items.find((i) => i.code === code && (i.sec || '').includes('إعتياد'));
    console.log(`compute [${code}] preds=${it.preds.map((p) => p.id + p.type).join(',') || 'NONE'} es=${it.es}`);
}
// مراحل موجودة
console.log('stages:', Array.from(new Set(parsed.items.map((i) => i.stage))).sort((a, b) => a - b).join(','));
const it9 = parsed.items.find((i) => i.code === '9' && (i.sec || '').includes('إعتياد'));
console.log('parsed [9] stage:', it9.stage, '| st9 items:', parsed.items.filter((i) => i.stage === 9).map((i) => i.sec.slice(0, 6) + '/' + i.code).join(' '));
