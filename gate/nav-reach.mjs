// بوابة: كل زر في قايمة السايدبار قابل للضغط على 1280/1440/1920
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['scripts/check-nav-reach.mjs'], { encoding: 'utf8', timeout: 180000 });
let defects = 1; let details = []; let measured = {};
try { const j = JSON.parse(r.stdout); defects = j.defects; details = j.details || []; measured = j.measured || {}; } catch { details = ((r.stdout || '') + (r.stderr || '')).slice(-400); }
console.log(JSON.stringify({ check: 'nav-reach', defects, measured, details }, null, 1));
