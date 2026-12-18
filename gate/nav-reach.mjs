// بوابة: كل زر في قايمة السايدبار قابل للضغط على 1280/1440/1920
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['scripts/check-nav-reach.mjs'], { encoding: 'utf8', timeout: 180000 });
let defects = 1; let details = []; let measured = {};
try { const j = JSON.parse(r.stdout); defects = j.defects; details = j.details || []; measured = j.measured || {}; } catch { details = ((r.stdout || '') + (r.stderr || '')).slice(-400); }
console.log(JSON.stringify({ check: 'nav-reach', defects, measured, details }, null, 1));
// عقد الخروج: SKIP صريح من السكربت (77) يعدّي زي ما هو، وأي عيب = exit 1 — ممنوع PASS وهمي
if (r.status === 77) { console.log(((r.stdout || '') + (r.stderr || '')).trim().split('\n').find((l) => l.startsWith('SKIP')) || 'SKIP'); process.exit(77); }
if (defects > 0 || r.status !== 0) process.exit(1);
