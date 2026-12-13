import { SAMPLE, compute } from '/tmp/wt9/src/boq.ts';
import { scheduleQuality, approvalState, BLOCKED_SCORE_CAP } from '/tmp/wt9/src/quality.ts';
const sch=compute(SAMPLE);
const q=scheduleQuality(sch, SAMPLE);
console.log('items', sch.itemCount, 'score', q.score, 'raw', q.rawScore, 'note', q.scoreNote||'');
q.issues.forEach(i=>console.log(' -', i.kind, '|', (i.text||'').slice(0,90), '| count', i.count));
const ap=approvalState(q, BLOCKED_SCORE_CAP);
console.log('approval', JSON.stringify(ap).slice(0,300));
