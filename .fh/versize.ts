import { readFileSync } from 'node:fs';
import { packProject } from '../src/pack';
import { pushVersion, versionPlan, versionBytes, loadVersions, restoreVersion } from '../src/versions';

const snap = JSON.parse(readFileSync('/tmp/snap.json', 'utf8'));
const project = Array.isArray(snap) ? snap[0].project : (snap.project || snap);
const items = (project.items || []).length;
const feedback = (project.feedback || []).length;
const raw = JSON.stringify(project).length;
const packedLen = JSON.stringify(packProject(project)).length;

const mem: Record<string, string> = {};
const store = { getItem: (k: string) => (k in mem ? mem[k] : null), setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
pushVersion('pid', project, { store });
const stored = mem['boq.versions.v1:pid'] || '';
const loaded = loadVersions('pid', store);
const back = restoreVersion('pid', loaded[0].at, store) as { project: { items: unknown[]; feedback: unknown[]; reasonTable?: unknown } } | null;
const sameItems = JSON.stringify(back?.project.items) === JSON.stringify(project.items);
const sameFeedback = JSON.stringify(back?.project.feedback) === JSON.stringify(project.feedback);
console.log(JSON.stringify({ items, feedback, rawSnapshotBytes: raw, packedSnapshotBytes: packedLen, storedBytes: stored.length, ratio: +(packedLen / raw).toFixed(3), roundTripItems: sameItems, roundTripFeedback: sameFeedback, hasTable: !!back?.project.reasonTable }));
const canon = (v: unknown): string => {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v as Record<string, unknown>).sort().map((k) => JSON.stringify(k) + ':' + canon((v as Record<string, unknown>)[k])).join(',') + '}';
    return JSON.stringify(v);
};
const diffs = (back?.project.items || []).map((it, i) => (canon(it) === canon(project.items[i]) ? null : i)).filter((x) => x !== null);
console.log(JSON.stringify({ canonEqual: canon(back?.project.items) === canon(project.items), diffCount: diffs.length, firstDiff: diffs[0] ?? null, sampleA: JSON.stringify(project.items[diffs[0] ?? 0]).slice(0, 220), sampleB: JSON.stringify(back?.project.items[diffs[0] ?? 0]).slice(0, 220) }));
