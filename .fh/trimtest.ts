import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
import { createRemote, pushRemote, fetchRemoteEx, payloadForCloud, feedbackMetaOf, FEEDBACK_TAIL } from '../src/cloud';

// RTDB وهمي محلي: GET/PUT/PATCH/DELETE على شجرة JSON
const tree: Record<string, unknown> = {};
const PORT = 8797;
const srv = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    const path = decodeURIComponent(url.pathname).replace(/\.json$/, '').replace(/^\//, '');
    const send = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(body === undefined ? 'null' : JSON.stringify(body)); };
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
        const parts = path.split('/').filter(Boolean);
        const getAt = () => { let o: any = tree; for (const p of parts) { if (o == null || typeof o !== 'object') return null; o = o[p]; } return o === undefined ? null : o; };
        const setAt = (v: unknown) => {
            if (!parts.length) return;
            let o: any = tree;
            for (const p of parts.slice(0, -1)) { if (typeof o[p] !== 'object' || o[p] === null) o[p] = {}; o = o[p]; }
            const last = parts[parts.length - 1];
            if (v === null) delete o[last]; else o[last] = v;
        };
        if (req.method === 'GET') { const v = getAt(); if (v === null) return send(200, null); return send(200, v); }
        if (req.method === 'DELETE') { setAt(null); return send(200, null); }
        const body = raw ? JSON.parse(raw) : null;
        if (req.method === 'PUT') { setAt(body); return send(200, body); }
        if (req.method === 'PATCH') {
            const cur = (getAt() || {}) as Record<string, unknown>;
            const next = { ...cur };
            for (const [k, v] of Object.entries(body as Record<string, unknown>)) { if (v === null) delete next[k]; else next[k] = v; }
            setAt(next); return send(200, next);
        }
        send(405, { error: 'method' });
    });
});
await new Promise<void>((r) => srv.listen(PORT, '127.0.0.1', () => r()));
const realFetch = globalThis.fetch;
(globalThis as any).fetch = (url: string, init?: RequestInit) => realFetch(String(url).replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${PORT}`), init);

const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const A = structuredClone(big.project);
const U = { uid: 'TESTUID', email: 'test@example.com', emailVerified: true, getIdToken: async () => 'T' } as never;
const before = A.feedback.length;

await createRemote('PID1', U, 'big', A);
const doc1: any = (tree as any).boq.projects.PID1;
const p1 = JSON.parse(doc1.data);
console.log(JSON.stringify({ step: 'upload A', localFeedback: A.feedback.length, cloudFeedback: p1.feedback.length, meta: p1.feedbackMeta }));

const other: any = await fetchRemoteEx('PID1');
const seen = JSON.parse((other as any).remote.data);
console.log(JSON.stringify({ step: 'open on another profile', ok: (other as any).ok, cloudFeedback: seen.feedback.length, meta: seen.feedbackMeta, marker: `سجل المراجعة: ${seen.feedbackMeta.total} قرار · ${seen.feedbackMeta.saved} محفوظين سحابيًا` }));

// جهاز تاني بيحفظ بسجل قصير (5 قرارات)
const B = structuredClone(seen);
B.feedback = seen.feedback.slice(-5);
B.feedbackMeta = { total: 5, saved: 5, lastTs: '', trimmed: false };
const pre = await fetchRemoteEx('PID1');
console.log(JSON.stringify({ step: 'pre-read', ok: pre.ok, fb: pre.ok ? (pre.remote as any).feedback?.length : null, reason: pre.ok ? '-' : pre.reason }));
await pushRemote('PID1', 'big', B);
const doc2: any = (tree as any).boq.projects.PID1;
const p2 = JSON.parse(doc2.data);
const idsA = new Set(A.feedback.map((f: any) => `${f.ts}|${f.itemId}|${f.predId}|${f.action}`));
const lost = p2.feedback.filter((f: any) => !idsA.has(`${f.ts}|${f.itemId}|${f.predId}|${f.action}`)).length;
console.log(JSON.stringify({ step: 'shorter save from device B', cloudFeedback: p2.feedback.length, meta: p2.feedbackMeta, totalKeptAtLeast: p2.feedbackMeta.total >= before, entriesNotInA: lost }));

// التصدير JSON فيه السجل الكامل؟
const exportPayload = JSON.stringify({ format: 'boq-schedule', version: 1, kind: 'project', name: 'big', project: A });
console.log(JSON.stringify({ step: 'json export', exportFeedback: JSON.parse(exportPayload).project.feedback.length, full: JSON.parse(exportPayload).project.feedback.length === before }));
// النسخة المحلية ما اتغيرتش
console.log(JSON.stringify({ step: 'local untouched', localFeedback: A.feedback.length, same: A.feedback.length === before, tail: FEEDBACK_TAIL }));
console.log(JSON.stringify({ step: 'payload helper', fingerprintFeedback: JSON.parse(payloadOfSafe()).feedback.length, metaOfLocal: feedbackMetaOf(A) }));
function payloadOfSafe() { return payloadForCloud(A); }
srv.close();
