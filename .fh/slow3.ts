import { createServer } from 'node:http';
import { fetchRemoteEx } from '../src/cloud';
const PORT = 8795;
let delayMs = 0;
const srv = createServer((req, res) => {
    const t = setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ owner: 'TESTUID', data: '{"items":[]}' })); }, delayMs);
    req.on('close', () => clearTimeout(t));
});
await new Promise<void>((r) => srv.listen(PORT, '127.0.0.1', () => r()));
const realFetch = globalThis.fetch;
(globalThis as any).fetch = (url: string, init?: RequestInit) => realFetch(String(url).replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${PORT}`), init);
for (const d of (process.argv[2] || '20000,60000').split(',').map(Number)) {
    delayMs = d;
    const t0 = Date.now(); const marks: number[] = [];
    const r = await fetchRemoteEx('P1', { onProgress: (p) => marks.push(Date.now() - t0) });
    console.log(JSON.stringify({ serverDelayMs: d, totalMs: Date.now() - t0, attempts: marks, ok: r.ok, reason: r.ok ? '-' : r.reason, detail: r.ok ? '-' : String(r.detail).slice(0, 40) }));
}
srv.close();
