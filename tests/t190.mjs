import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';

const load = async (p) => {
    const buf = fs.readFileSync(p);
    return readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
};

// 1) Ferdows: 3 priced zero-qty rows must import as qty-0 items with rates; total unchanged
const sheets = await load('/downloads/file-99ce2ee3.xlsx');
const imp = autoImport(sheets);
let appTotal = 0;
let count = 0;
for (const s of imp.sheets) { appTotal += s.total; count += s.count; }
console.log('FERDOWS total', appTotal, 'count', count);
const zeroLines = imp.lines.filter((l) => l.split('\t')[1] === '0');
console.log('ZERO-QTY LINES', zeroLines.length);
for (const l of zeroLines) console.log('  ', l.slice(0, 90), '| rate:', /#rate=(\d+)/.exec(l)?.[1], '| code:', /#code=([^\t]+)/.exec(l)?.[1]);
// through parseBOQ: kept, qty 0, name must NOT end with stray " 0"
const parsed = parseBOQ(imp.lines.join('\n'));
const zeros = parsed.items.filter((it) => !(it.qty > 0));
console.log('PARSED items', parsed.items.length, 'zero-qty kept', zeros.length, 'unresolved', parsed.unresolved.length);
for (const it of zeros) console.log('  name-tail:', JSON.stringify(it.name.slice(-40)), 'qty', it.qty, 'rate', it.rate, 'unit', it.unit, 'code', it.code, 'nameHasStrayZero:', / 0$/.test(it.name));
// regression: file 1 unchanged
const s1 = await load('/downloads/file-1fc24d6c.xlsx');
const imp1 = autoImport(s1);
let t1 = 0, c1 = 0;
for (const s of imp1.sheets) { t1 += s.total; c1 += s.count; }
const z1 = imp1.lines.filter((l) => l.split('\t')[1] === '0');
console.log('FILE1 total', t1, 'count', c1, 'zero-qty lines', z1.length);
