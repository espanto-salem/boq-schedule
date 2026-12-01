import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, autoSequence, compute, emptyProject, RULES_VERSION } from '../src/boq.ts';
import { enforceLogic, auditLinks } from '../src/logic.ts';

for (const [file, label] of [['/downloads/file-99ce2ee3.xlsx', 'FERDOWS'], ['/downloads/file-1fc24d6c.xlsx', 'FILE1']]) {
    const buf = fs.readFileSync(file);
    const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    const imp = autoImport(sheets);
    const parsed = parseBOQ(imp.lines.join('\n'));
    const base = emptyProject('اختبار');
    const next = { ...enforceLogic(autoSequence({ ...base, whatIf: null, items: parsed.items })).project, rulesV: RULES_VERSION };
    const sch = compute(next);
    const issues = auditLinks(next);
    console.log(`=== ${label}: items=${next.items.length} total=${sch.total} cycle=${!!sch.cycle} issues=${issues.length}`);
    const byKind = {};
    issues.forEach((i) => { byKind[i.kind] = (byKind[i.kind] || 0) + 1; });
    console.log('byKind', JSON.stringify(byKind));
    issues.slice(0, 8).forEach((i) => console.log(' -', i.kind, i.text.slice(0, 120)));
}
