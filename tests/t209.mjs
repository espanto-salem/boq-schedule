import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
import { kindOf, elementOf } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
for (const code of ['2', '16', '17', '18']) {
    const it = parsed.items.find((i) => i.code === code && (i.sec || '').includes('إعتياد'));
    const n = it.name || '';
    const isConcrete = /خرسانة|صب/.test(n);
    const isCols = /أعمدة|اعمدة|عمود/.test(n);
    const isSlab = /أسقف|اسقف|سقف|بلاطات|بلاطة|كمرات|كمره|سلالم|سلم/.test(n) && !/معلق|جبس/.test(n);
    console.log(`[${code}] kind=${kindOf(n)} el=${elementOf(n)} concrete=${isConcrete} cols=${isCols} slab=${isSlab}`);
    console.log('   name:', JSON.stringify(n.slice(0, 160)));
}
