import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
import { strictStage } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
for (const code of ['16', '7', '36', '38', '22']) {
    const it = parsed.items.find((i) => i.code === code && i.sec && i.sec.includes('إعتياد'));
    if (!it) continue;
    console.log(`[${code}] strict=${strictStage(it.name)} stage=${it.stage}`, it.name.slice(0, 260).replace(/\n/g, ' '));
}
