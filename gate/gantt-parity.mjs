// بوابة: جانت الديسكتوب مطابق لبنية ta3mir على 1440 — بتشغّل الفحص الحقيقي في scripts/check-gantt-parity.mjs
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['scripts/check-gantt-parity.mjs'], { encoding: 'utf8', timeout: 180000 });
const out = (r.stdout || '') + (r.stderr || '');
let defects = 1;
let details = [];
let measured = {};
try { const j = JSON.parse(r.stdout); defects = j.defects; details = j.details || []; measured = j.measured || {}; } catch { details = [out.slice(-400)]; }
console.log(JSON.stringify({ check: 'gantt-parity', viewport: 1440, defects, measured, details }, null, 1));
