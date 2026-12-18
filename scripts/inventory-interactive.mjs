// جرد العناصر التفاعلية لكل شاشة — للمقارنة بين بيلدين (BOQ_DIST)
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
const SCREENS = [['الرئيسية', 'home'], ['البنود', 'items'], ['الجدول', 'schedule'], ['التحليل', 'analysis'], ['المتابعة', 'progress'], ['التكلفة', 'cost'], ['إعدادات المشروع', 'settings']];

const browser = await puppeteer.launch({ executablePath: resolveChrome('inventory-interactive'), headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
const inv = {};
try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`http://127.0.0.1:${port}/?cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.evaluate(() => { localStorage.setItem('boq.theme.v2', '1'); localStorage.setItem('boq.theme.v1', 'midnight'); });
    await page.reload({ waitUntil: 'networkidle2' });
    await wait(1200);
    if (await page.$('.boq-ob-guest')) { await page.click('.boq-ob-guest'); await wait(3500); }
    await skipIfAuthWall(page, 'inventory-interactive');
    for (let i = 0; i < 12; i++) { if (await page.evaluate(() => !!document.querySelector('.gd-kpi'))) break; await wait(1000); }
    await wait(2500);
    for (const [label, key] of SCREENS) {
        if (key !== 'home') {
            await page.evaluate((l) => { const bs = [...document.querySelectorAll('button,a')].filter((n) => (n.textContent || '').trim() === l); if (bs.length) bs[bs.length - 1].click(); }, label);
            await wait(2600);
        }
        await page.evaluate(() => {
            document.querySelectorAll('details').forEach((d) => { d.open = true; });
            const verbs = /^(عرض|المزيد|تفاصيل|فتح|شوف|إظهار|اعرض)/;
            for (let pass = 0; pass < 3; pass += 1) {
                [...document.querySelectorAll('button[aria-expanded="false"]')].forEach((b) => { if (verbs.test((b.textContent || '').trim())) { try { b.click(); } catch (e) { void e; } } });
            }
        });
        await wait(800);
        if (key === 'schedule') { for (let i = 0; i < 20; i++) { if (await page.evaluate(() => document.querySelectorAll('.boq-gbody .boq-glabel.is-item').length > 0)) break; await wait(1000); } await wait(1500); }
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        for (let y = 0; y < Math.min(H, 12000); y += 800) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await wait(100); }
        const sigs = await page.evaluate(() => {
            const seen = new Set();
            for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="tab"], summary')) {
                const r = el.getBoundingClientRect();
                if (r.width < 2 || r.height < 2) continue;
                const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
                const name = (el.getAttribute('aria-label') || el.getAttribute('title') || (el.textContent || '').trim() || el.getAttribute('placeholder') || el.tagName).slice(0, 40).replace(/\s+/g, ' ');
                const cls = (el.className || '').toString().split(/\s+/).filter((c) => c && !/^is-|^boq-g[lnc]/.test(c)).slice(0, 2).join('.');
                seen.add(`${el.tagName.toLowerCase()}${cls ? '.' + cls : ''} | ${name}`);
            }
            return [...seen].sort();
        });
        inv[key] = sigs;
    }
} finally {
    await browser.close();
    server.close();
}
console.log(JSON.stringify(inv, null, 1));
