import { createServer } from 'node:http';
import { fetchRemoteEx } from '../src/cloud';
const PORT = 8796;
let mode = { kind: 'status' as 'status' | 'corrupt' | 'kill' | 'delay', delayMs: 0, status: 200 };
const srv = createServer((req, res) => {
    if (mode.kind === 'kill') { req.socket.destroy(); return; }
    if (mode.kind === 'delay') { const t = setTimeout(() => { res.writeHead(200); res.end(JSON.stringify({ owner: 'U', data: '{}' })); }, mode.delayMs); req.on('close', () => clearTimeout(t)); return; }
    if (mode.kind === 'corrupt') { res.writeHead(200); res.end(JSON.stringify({ owner: 'U' })); return; }
    res.writeHead(mode.status); res.end('x');
});
await new Promise<void>((r) => srv.listen(PORT, '127.0.0.1', () => r()));
const realFetch = globalThis.fetch;
(globalThis as any).fetch = (url: string, init?: RequestInit) => realFetch(String(url).replace(/^https:\/\/[^/]+/, `http://127.0.0.1:${PORT}`), init);
const run = async (name: string, m: typeof mode, cancelAfter?: number) => {
    mode = m; const t0 = Date.now(); const marks: number[] = [];
    const ctl = new AbortController();
    if (cancelAfter) setTimeout(() => ctl.abort(), cancelAfter);
    const r = await fetchRemoteEx('P1', { signal: ctl.signal, onProgress: () => marks.push(Date.now() - t0) });
    console.log(JSON.stringify({ case: name, ms: Date.now() - t0, attempts: marks.length, ok: r.ok, reason: r.ok ? '-' : r.reason }));
};
await run('403', { kind: 'status', status: 403, delayMs: 0 });
await run('404', { kind: 'status', status: 404, delayMs: 0 });
await run('corrupt', { kind: 'corrupt', delayMs: 0, status: 200 });
await run('http500', { kind: 'status', status: 500, delayMs: 0 });
await run('network', { kind: 'kill', delayMs: 0, status: 200 });
await run('cancel@2s', { kind: 'delay', delayMs: 30000, status: 200 }, 2000);
srv.close();
