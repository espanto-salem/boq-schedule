import { SAMPLE, compute, type Project } from '../src/boq';
import { auditLinks, enforceLogic } from '../src/logic';
const p: Project = { ...SAMPLE } as Project;
const before = compute(p);
const issues = auditLinks(p);
const fixed = enforceLogic(p);
const after = compute(fixed.project);
console.log(JSON.stringify({
  items: p.items.length,
  issuesBefore: issues.length, issueText: issues.map((i) => `${i.kind}:${(i.text || '').slice(0, 60)}`),
  added: fixed.added, removed: fixed.removed,
  durBefore: before.total, durAfter: after.total,
  floatingBefore: p.items.filter((i) => !(i.preds || []).length).map((i) => i.code + ' ' + i.name),
  floatingAfter: fixed.project.items.filter((i) => !(i.preds || []).length).map((i) => i.code + ' ' + i.name),
}, null, 1));
