import { SAMPLE, DEMO_SEED, compute } from '/tmp/wt9/src/boq.ts';
import { scheduleQuality, approvalState, BLOCKED_SCORE_CAP } from '/tmp/wt9/src/quality.ts';
for (const [n,p] of [['SAMPLE',SAMPLE],['DEMO_SEED',DEMO_SEED]]) {
  const sch=compute(p); const q=scheduleQuality(sch,p); const ap=approvalState(q, BLOCKED_SCORE_CAP);
  console.log(n, 'items', sch.itemCount, 'score', q.score, '→', ap.key, ap.label, '|', (ap.reasons||[]).join(' · ').slice(0,160));
}
