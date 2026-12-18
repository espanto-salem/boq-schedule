// فحص تباين لعُقد محددة بالاسم — على الفرع الحالي، الوضعين، والشاشات اللي فيها العقدة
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

const TARGETS = [
    'b.boq-bad', '.boq-bad',
    'div.boq-gvzoom span', 'div.boq-gvzoom button',
    '.boq-sorttog button.is-on',
    '.boq-pills button.boq-pill.is-on',
    '.boq-gplanbar button.boq-gplanbtn',
    '.boq-checklist li.is-ok',
    '.boq-pick-cur em',
    '.boq-chips2 b.boq-holin',
    '.boq-glabel button.boq-gms',
    'span.boq-ver', 'span.boq-ver-set',
    'header.boq-top button.gd-searchbtn span',
    '.gd-quick-label small',
    '.gd-quick-label',
    '.boq-gsum-chip.is-ok',
];
const SCREENS = [['الجدول', 'schedule'], ['البنود', 'items'], ['الرئيسية', 'home'], ['التحليل', 'analysis'], ['المتابعة', 'progress'], ['التكلفة', 'cost'], ['إعدادات المشروع', 'settings']];

const browser = await puppeteer.launch({ executablePath: resolveChrome('contrast-nodes'), headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
const out = [];
try {
    for (const theme of ['midnight', 'light']) {
        const page = await browser.newPage();
        await page.setViewport({ width: 1440, height: 900 });
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await page.goto(`http://127.0.0.1:${port}/?cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await page.evaluate((t) => { localStorage.setItem('boq.theme.v2', '1'); localStorage.setItem('boq.theme.v1', t); }, theme);
        await page.reload({ waitUntil: 'networkidle2' });
        await wait(1200);
        if (await page.$('.boq-ob-guest')) { await page.click('.boq-ob-guest'); await wait(3500); }
    await skipIfAuthWall(page, 'contrast-nodes');
        for (let i = 0; i < 12; i++) { if (await page.evaluate(() => !!document.querySelector('.gd-kpi'))) break; await wait(1000); }
        await wait(2000);
        const attr = await page.evaluate(() => document.documentElement.getAttribute('data-boq-theme'));
        if (attr !== theme) { out.push({ theme, error: `theme mismatch: ${attr}` }); await page.close(); continue; }
        for (const [label, key] of SCREENS) {
            if (key !== 'home') {
                await page.evaluate((l) => { const bs = [...document.querySelectorAll('button,a')].filter((n) => (n.textContent || '').trim() === l); if (bs.length) bs[bs.length - 1].click(); }, label);
                await wait(2600);
            }
            // أي سكشن قابل للطي بيتفتح قبل القياس — مسح على نص مقفول مش مسح
            await page.evaluate(() => {
                document.querySelectorAll('details').forEach((d) => { d.open = true; });
                const verbs = /^(عرض|المزيد|تفاصيل|فتح|شوف|إظهار|البدائل|اعرض)/;
                for (let pass = 0; pass < 3; pass += 1) {
                    [...document.querySelectorAll('button[aria-expanded="false"], summary')].forEach((b) => {
                        const t = (b.textContent || '').trim();
                        if (b.tagName === 'SUMMARY' || verbs.test(t)) { try { b.click(); } catch (e) { void e; } }
                    });
                }
            });
            await wait(900);
            const H = await page.evaluate(() => document.documentElement.scrollHeight);
            for (let y = 0; y < Math.min(H, 12000); y += 700) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await wait(120); }
            await page.evaluate(() => window.scrollTo(0, 0)); await wait(150);
            const rows = await page.evaluate((targets) => {
                const parse = (x) => { const m = x.match(/rgba?\(([^)]+)\)/); if (!m) return null; const q = m[1].split(',').map(Number); return { r: q[0], g: q[1], b: q[2], a: q.length > 3 ? q[3] : 1 }; };
                const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
                const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
                const over = (t, bg) => ({ r: t.r * t.a + bg.r * (1 - t.a), g: t.g * t.a + bg.g * (1 - t.a), b: t.b * t.a + bg.b * (1 - t.a), a: 1 });
                const eff = (el) => {
                    let L = [], n = el;
                    while (n && n !== document.documentElement) {
                        const cs = getComputedStyle(n); const bg = parse(cs.backgroundColor); const bi = cs.backgroundImage;
                        if (bg && bg.a > 0) { L.push(bg); if (bg.a >= 1) break; }
                        if (bi && bi !== 'none' && /gradient/.test(bi)) { const cols = [...bi.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter(Boolean); if (cols.length) { L.push(cols[0]); break; } }
                        n = n.parentElement;
                    }
                    let base = (document.documentElement.getAttribute('data-boq-theme') === 'light') ? { r: 255, g: 255, b: 255, a: 1 } : { r: 10, g: 27, b: 49, a: 1 };
                    for (let i = L.length - 1; i >= 0; i--) base = over(L[i], base);
                    return base;
                };
                const res = [];
                for (const sel of targets) {
                    let els = [];
                    try { els = [...document.querySelectorAll(sel)]; } catch { continue; }
                    for (const el of els) {
                        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
                        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.opacity === '0') continue;
                        const txt = (el.textContent || '').trim().slice(0, 26); if (!txt) continue;
                        const f = parse(cs.color); if (!f) continue;
                        const bg = eff(el); const fg = f.a < 1 ? over(f, bg) : f;
                        const l1 = lum(fg), l2 = lum(bg);
                        const cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                        const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight, 10) >= 600;
                        const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
                        res.push({ sel, txt, cr: Math.round(cr * 100) / 100, need, size, fg: `${Math.round(fg.r)},${Math.round(fg.g)},${Math.round(fg.b)}`, bg: `${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}` });
                    }
                }
                return res;
            }, TARGETS);
            for (const r of rows) out.push({ theme, screen: key, ...r });
        }
        await page.close();
    }
} finally {
    await browser.close();
    server.close();
}
const fails = out.filter((r) => r.cr && r.cr < r.need);
const cov = {};
for (const r of out) {
    if (!r.sel) continue;
    const k = r.sel;
    cov[k] = cov[k] || { n: 0, min: 99, theme: '', screen: '' };
    cov[k].n += 1;
    if (r.cr < cov[k].min) { cov[k].min = r.cr; cov[k].theme = r.theme; cov[k].screen = r.screen; }
}
const zero = TARGETS.filter((t) => !cov[t]);
console.log(JSON.stringify({ total: out.length, fails: fails.length, neverMatched: zero, coverage: cov, rows: fails.slice(0, 20) }, null, 1));
if (fails.length) process.exit(1);
