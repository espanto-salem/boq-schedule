import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, guessStage, enTerms } from '../src/boq.ts';
import { strictStage } from '../src/logic.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const imp = autoImport(sheets);
const parsed = parseBOQ(imp.lines.join('\n'));
for (const it of parsed.items) {
    const st = it.stage;
    if (st <= 2 || (st === 3 && it.trade === 'electrical') || st >= 12) {
        console.log(`st${st} ${it.trade} [${it.code}]`, JSON.stringify(it.name.slice(0, 160)));
    }
}
