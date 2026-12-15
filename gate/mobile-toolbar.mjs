// بوابة: تولبار الجدول على 390 — بتشغّل الفحص الحقيقي في scripts/check-mobile-toolbar.mjs
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['scripts/check-mobile-toolbar.mjs'], { encoding: 'utf8', timeout: 120000 });
const out = (r.stdout || '') + (r.stderr || '');
let defects = 1;
let details = [];
try { const j = JSON.parse(r.stdout); defects = j.defects; details = j.details || []; } catch { details = [out.slice(-400)]; }
console.log(JSON.stringify({ check: 'mobile-toolbar', viewport: 390, defects, details }, null, 1));
