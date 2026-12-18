// بوابة: كل زر في قايمة السايدبار لازم يكون هو اللي بيتضغط (elementFromPoint على مركزه)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, join as joinPath } from 'node:path';
import puppeteer from '../node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { resolveChrome, skipIfAuthWall } from './chrome.mjs';

const ROOT = process.env.BOQ_DIST ? process.env.BOQ_DIST.replace(/\/?$/, '/') : joinPath(process.cwd(), 'dist') + '/';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    const path = normalize(join(ROOT, url === '/' ? 'index.html' : url));
    try { const body = await readFile(path); res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' }); res.end(body); }
    catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEWPORTS = [[1280, 900], [1440, 900], [1920, 1080]];
const defects = [];
const measured = {};

const browser = await puppeteer.launch({ executablePath: resolveChrome('nav-reach'), headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
try {
    for (const [w, h] of VIEWPORTS) {
        const page = await browser.newPage();
        await page.setViewport({ width: w, height: h });
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await page.goto(`http://127.0.0.1:${port}/?cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await page.evaluate(() => { localStorage.setItem('boq.theme.v2', '1'); localStorage.setItem('boq.theme.v1', 'midnight'); });
        await page.reload({ waitUntil: 'networkidle2' });
        await wait(1200);
        if (await page.$('.boq-ob-guest')) { await page.click('.boq-ob-guest'); await wait(3500); }
    await skipIfAuthWall(page, 'nav-reach');
        for (let i = 0; i < 12; i++) { if (await page.evaluate(() => !!document.querySelector('.gd-kpi'))) break; await wait(1000); }
        await wait(2500);
        const res = await page.evaluate(() => {
            const nav = document.querySelector('aside nav.boq-menu') || document.querySelector('nav.boq-menu');
            if (!nav) return { error: 'مفيش nav.boq-menu' };
            const btns = [...nav.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 4 && r.height > 4; });
            return {
                total: btns.length,
                blocked: btns.map((b) => {
                    const r = b.getBoundingClientRect();
                    const x = Math.round(r.left + r.width / 2);
                    const y = Math.round(r.top + r.height / 2);
                    const hit = document.elementFromPoint(x, y);
                    const ok = hit === b || b.contains(hit);
                    return ok ? null : { label: (b.textContent || '').trim().slice(0, 24), x, y, hit: hit ? `${hit.tagName.toLowerCase()}.${(hit.className || '').toString().split(/\s+/)[0]}` : 'null' };
                }).filter(Boolean),
            };
        });
        if (res.error) { defects.push(`${w}x${h}: ${res.error}`); continue; }
        measured[`${w}x${h}`] = { buttons: res.total, blocked: res.blocked.length };
        for (const b of res.blocked) defects.push(`${w}x${h}: «${b.label}» مغطّى بـ${b.hit} عند (${b.x},${b.y})`);
        await page.close();
    }
} finally {
    await browser.close();
    server.close();
}
console.log(JSON.stringify({ check: 'nav-reach', defects: defects.length, measured, details: defects }, null, 1));
if (defects.length) process.exit(1);
