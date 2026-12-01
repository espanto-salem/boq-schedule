import fs from 'node:fs';
import { readXlsxSheets, autoImport, detectPlan, extractItems } from '../src/xlsx.ts';

const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const fileTotals = { 'الأعمال الإعتيادية': 8690250, 'الأعمال الصحى': 438750, 'أعــمال الغــــاز': 744250, 'اعمال الكهرباء': 2591050, 'اعمال الحريق ': 197100, 'اعمال كاميرات المراقبة ': 36000 };
const imp = autoImport(sheets);
let appTotal = 0;
for (const s of imp.sheets) {
    appTotal += s.total;
    const ft = fileTotals[s.name];
    console.log('SHEET', JSON.stringify(s.name), 'app=', s.total, 'file=', ft === undefined ? '(no section in summary)' : ft, ft !== undefined && s.total !== ft ? 'DIFF=' + (s.total - ft) : 'OK');
}
console.log('APP TOTAL', appTotal, 'FILE TOTAL', 12697400, 'DIFF', appTotal - 12697400);
// detail: per sheet, list item rows with totals to spot extras
for (const sheet of sheets) {
    const plan = detectPlan(sheet.rows);
    if (!plan) { console.log('NO PLAN', JSON.stringify(sheet.name)); continue; }
    const ex = extractItems(sheet, plan);
    console.log('=== ITEMS', JSON.stringify(sheet.name), 'count', ex.count);
    for (const line of ex.lines) console.log('  ', line.slice(0, 150));
}
