// بوابة: تولبار الجدول على 390 — «ملاءمة» ممنوعة، جروب شيبس واحد مفعّل بس، ومفيش إجراء أساسي جوه جروب مقياس
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import puppeteer from '../node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { resolveChrome, skipIfAuthWall } from './chrome.mjs';

import { join as joinPath } from 'node:path';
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
const defects = [];

const browser = await puppeteer.launch({ executablePath: resolveChrome('mobile-toolbar'), headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
try {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page.goto(`http://127.0.0.1:${port}/?cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.reload({ waitUntil: 'networkidle2' });
    await wait(1200);
    if (await page.$('.boq-ob-guest')) { await page.click('.boq-ob-guest'); await wait(3500); }
    await skipIfAuthWall(page, 'mobile-toolbar');
    await page.evaluate(() => {
        const b = [...document.querySelectorAll('button,a')].filter((n) => (n.textContent || '').trim() === 'الجدول');
        if (b.length) b[b.length - 1].click();
    });
    await wait(2500);

    const report = await page.evaluate(() => {
        const vis = (e) => e.getBoundingClientRect().height > 0;
        const fit = [...document.querySelectorAll('button,option,span,a')]
            .filter((e) => (e.textContent || '').trim() === 'ملاءمة' && vis(e))
            .map((e) => `${e.tagName}.${e.className}`);
        const groups = [...document.querySelectorAll('[role="group"]')].filter(vis).map((g) => ({
            label: g.getAttribute('aria-label') || g.className.toString().slice(0, 30),
            on: [...g.querySelectorAll('.is-on, [aria-pressed="true"]')].filter(vis).length,
            primary: [...g.querySelectorAll('.is-primary')].filter(vis).length,
            zoom: /مقياس|zoom/i.test(g.getAttribute('aria-label') || '') || /zoom/i.test(g.className.toString()),
        }));
        const planbar = !!document.querySelector('.gm-planbar');
        const adv = document.querySelector('.gm-adv');
        const advCollapsed = !!adv && !adv.open;
        const street = document.querySelectorAll('.boq-gstreet-btn').length;
        const planRows = [...document.querySelectorAll('.gm-planbar > *')].map((e) => ({ cls: e.className.toString(), y: Math.round(e.getBoundingClientRect().top), h: Math.round(e.getBoundingClientRect().height) }));
        return { fit, groups, planRows, planbar, advCollapsed, street };
    });

    for (const f of report.fit) defects.push(`«ملاءمة» ظاهرة على 390: ${f}`);
    for (const g of report.groups) {
        if (g.on === 0 && g.zoom) defects.push(`جروب المقياس «${g.label}» مفيش فيه شيب مفعّلة`);
        if (g.on > 1) defects.push(`جروب «${g.label}» فيه ${g.on} عناصر مفعّلة — لازم واحد`);
        if (g.primary > 0 && g.zoom) defects.push(`إجراء أساسي (is-primary) جوه جروب مقياس «${g.label}»`);
    }
    // العقد اتغيّر 16/12: التصميم البسيط بيطلب 4 أيقونات في الشارع وأدوات الخطة في بلوك مطوي
    if (!report.planbar) defects.push('تولبار الجدول (.gm-planbar) مش موجود على 390 — الفحص ما وصلش للشاشة');
    if (!report.advCollapsed) defects.push('بلوك «خيارات متقدمة» على الموبايل مش موجود أو مفتوح افتراضيًا');
    if (report.street !== 4) defects.push(`أزرار الشارع على 390 = ${report.street} — المطلوب 4`);
} catch (e) {
    defects.push(`تعذر تشغيل الفحص: ${e.message}`);
} finally {
    await browser.close();
    server.close();
}
console.log(JSON.stringify({ check: 'mobile-toolbar', viewport: 390, defects: defects.length, details: defects }, null, 1));
if (defects.length) process.exit(1);
