// بوابة: أسماء مستخدمة من الوحدات المشتركة من غير import — الصنف اللي وقّع fmtShort
import fs from 'node:fs';
import path from 'node:path';
const dir = 'src';
const shared = ['boq.ts', 'analysis.ts', 'logic.ts', 'egHolidays.ts', 'quality.ts', 'sanity.ts'];
const exportsOf = {};
for (const f of shared) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  exportsOf[f] = names;
}
let defects = 0;
for (const f of fs.readdirSync(dir).filter((n) => /\.tsx?$/.test(n))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const imported = new Set();
  for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim();
      if (name) imported.add(name);
    }
  }
  for (const m of src.matchAll(/import\s+([A-Za-z_$][\w$]*)\s*(?:,|from)/g)) imported.add(m[1]);
  const declared = new Set();
  for (const m of src.matchAll(/(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g)) declared.add(m[1]);
  for (const m of src.matchAll(/(?:const|let|var)\s*\{([^}]*)\}\s*=/g)) for (const p of m[1].split(',')) declared.add(p.trim().split(':').pop().trim());
  for (const m of src.matchAll(/(?:const|let|var)\s*\[([^\]]*)\]\s*=/g)) for (const p of m[1].split(',')) declared.add(p.trim());
  for (const m of src.matchAll(/\(?\s*\{([^{}]*)\}\s*\)?\s*=>/g)) for (const p of m[1].split(',')) declared.add(p.trim().split(/[:=]/)[0].trim());
  for (const m of src.matchAll(/\(([^()]*)\)\s*=>/g)) for (const p of m[1].split(',')) declared.add(p.trim().split('=')[0].trim());
  for (const m of src.matchAll(/function\s*[A-Za-z_$\w]*\s*\(([^)]*)\)/g)) for (const p of m[1].split(',')) declared.add(p.trim().split(/[:=]/)[0].trim());
  const body = src.replace(/^import[\s\S]*?;$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');
  for (const [file, names] of Object.entries(exportsOf)) {
    if (file === f) continue;
    for (const name of names) {
      if (imported.has(name) || declared.has(name)) continue;
      const re = new RegExp('(^|[^\\w$.])' + name.replace(/\$/g, '\\$') + '(?![\\w$])');
      if (re.test(body)) { console.log(`defect: ${f} uses ${name} (from ${file}) with no import`); defects++; }
    }
  }
}
console.log(`defects: ${defects}`);
