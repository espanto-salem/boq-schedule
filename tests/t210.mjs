import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ } from '../src/boq.ts';
import { PRECEDENCE_RULES, illogicalLink } from '../src/sanity.ts';
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const items = parsed.items;
const ctx = items.map((i) => i.name).join(' ');
const it18 = items.find((i) => i.code === '18' && (i.sec || '').includes('إعتياد'));
const st2 = items.filter((i) => i.stage === 2);
console.log('st2 items:', st2.map((i) => i.code + '/' + i.name.slice(0, 30)).join(' | '));
for (const o of st2) {
    console.log('pred', o.code, 'illogical?', illogicalLink(o, it18, ctx));
    for (const rule of PRECEDENCE_RULES) {
        if (rule.onlyIf && !(ctx && rule.onlyIf.test(ctx))) continue;
        const pa = rule.after.test(o.name) && !(rule.afterNot && rule.afterNot.test(o.name)) && !rule.before.test(o.name);
        const sb = rule.before.test(it18.name) && !(rule.beforeNot && rule.beforeNot.test(it18.name));
        if (pa && sb) console.log('   HIT:', rule.reason);
    }
}
const lamp = items.filter((i) => /كشاف/.test(i.name || '')).slice(0, 3);
for (const l of lamp) console.log('lamp', l.code, 'stage', l.stage, 'name:', l.name.slice(0, 70));
