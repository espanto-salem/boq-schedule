import { createServer } from 'node:http';
import { fetchRemoteEx } from '../src/cloud';

const PORT = 8793;
let mode = { kind: 'fast' as 'fast' | 'delay' | 'status' | 'corrupt' | 'kill', delayMs: 0, status: 200 };
const srv = createServer((req, res) => {
    if (mode.kind === 'delay') {
        const t = setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ owner: 'TESTUID', data: '{"items":[]}' })); }, mode.delayMs);
        req.on('close', () => clearTimeout(t));
        return;
    }
    if (mode.kind === 'kill') { req.socket.destroy(); return; }
    if (mode.kind === 'status') { res.writeHead(mode.status); res.end('x'); return; }
    if (mode.kind === 'corrupt') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ owner: 'TESTUID' })); return; }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ owner: 'TESTUID', data: '{"items":[]}' }));
});
await new Promise<void>((r) => srv.listen(PORT, '127.0.0.1', () => r()));

const realFetch = globalThis.fetch;
(globalThis as any).fetch = (url: string, init?: RequestInit) => realFetch(String(url).replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${PORT}`), init);

async function run(name: string, m: typeof mode) {
    mode = m;
    const marks: number[] = []; const t0 = Date.now();
    const r = await fetchRemoteEx('P1', (p) => marks.push(Date.now() - t0));
    const ms = Date.now() - t0;
    console.log(JSON.stringify({ case: name, ms, attemptsStartedAt: marks, ok: r.ok, reason: r.ok ? '-' : r.reason, detail: r.ok ? '-' : String(r.detail).slice(0, 60), isNull: (r as unknown) === null }));
}

await run('403', { kind: 'status', status: 403, delayMs: 0 });
await run('404', { kind: 'status', status: 404, delayMs: 0 });
await run('corrupt', { kind: 'corrupt', delayMs: 0, status: 200 });
await run('http500', { kind: 'status', status: 500, delayMs: 0 });
await run('network', { kind: 'kill', delayMs: 0, status: 200 });
srv.close();
