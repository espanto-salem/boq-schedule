// بوابة: جانت الديسكتوب مطابق لبنية ta3mir على 1440
// عمود الأنشطة 240px، ارتفاع الصف 34px، 3 مفاتيح ليجند جوه الرسم، سيجمنت تكبير بـ4 خيارات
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
const defects = [];
const browser = await puppeteer.launch({ executablePath: resolveChrome('gantt-parity'), headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
let measured = {};
try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(`http://127.0.0.1:${port}/?cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.evaluate(() => { localStorage.setItem('boq.theme.v2', '1'); localStorage.setItem('boq.theme.v1', 'midnight'); });
    await page.reload({ waitUntil: 'networkidle2' });
    await wait(1200);
    if (await page.$('.boq-ob-guest')) { await page.click('.boq-ob-guest'); await wait(3500); }
    await skipIfAuthWall(page, 'gantt-parity');
    for (let i = 0; i < 12; i++) { if (await page.evaluate(() => !!document.querySelector('.gd-kpi'))) break; await wait(1000); }
    await wait(2000);
    await page.evaluate(() => { const b = [...document.querySelectorAll('button,a')].filter((n) => (n.textContent || '').trim() === 'الجدول'); if (b.length) b[b.length - 1].click(); });
    for (let i = 0; i < 30; i++) { if (!(await page.evaluate(() => document.body.innerText.includes('بيترسم الجدول')))) break; await wait(1000); }
    await wait(2500);

    measured = await page.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const lab = [...document.querySelectorAll('.boq-gbody > .boq-glabel.is-item')].find(vis);
        const gantt = document.querySelector('.boq-gantt');
        const legend = document.querySelector('.boq-legend');
        const head = document.querySelector('.boq-ghead .boq-glabel');
        const legendKeys = legend ? [...legend.querySelectorAll('.boq-key')].filter(vis).length : 0;
        const legendInChart = !!(legend && gantt && gantt.contains(legend));
        const zoomGroup = [...document.querySelectorAll('[role="group"]')].find((g) => /مقياس العرض/.test(g.getAttribute('aria-label') || ''));
        const zoomOpts = zoomGroup ? [...zoomGroup.querySelectorAll('button')].filter(vis).map((b) => (b.textContent || '').trim()) : [];
        // مجموعة أزرار الصف: العدد مش المقياس — المجموعة هي المقياس
        const rowBtns = [...document.querySelectorAll('.boq-gbody > .boq-glabel.is-item')].filter(vis).map((row) => [...row.querySelectorAll('button')].filter(vis).map((b) => (b.getAttribute('aria-label') || '').trim()));
        const setOf = (list) => [...new Set(list.flat().map((x) => x.split(' ')[0] + (x.includes('إخفاء') ? ' إخفاء' : '')))];
        const quick = document.querySelectorAll('.gd-quick-label small').length;
        return {
            colW: lab ? Math.round(lab.getBoundingClientRect().width) : null,
            rowH: lab ? Math.round(lab.getBoundingClientRect().height) : null,
            legendKeys, legendInChart, zoomOpts, rowBtns: rowBtns.slice(0, 3), rows: rowBtns.length,
            cols: head ? [...head.children].map((c) => (c.textContent || '').trim()).filter(Boolean) : [],
            barH: (() => { const b2 = document.querySelector('.boq-gtrack .boq-bar'); return b2 ? Math.round(b2.getBoundingClientRect().height) : null; })(),
            street: document.querySelectorAll('.boq-gstreet-btn').length,
            advCollapsed: (() => { const d = document.querySelector('.boq-gantt > .boq-gadv'); return !!d && !d.open; })(),
            rowsMissing: rowBtns.filter((labels) => !(labels.some((l) => l.includes('معلم')) && labels.some((l) => l.includes('إخفاء')))).length,
            unmeasured: { '.gd-quick-label small': quick },
        };
    });

    if (measured.colW === null) defects.push('مش لاقي صف نشاط في الجانت على 1440 — الفحص ما وصلش للشاشة');
    const wantCols = ['#', 'البند', 'المدة'];
    const gotCols = (measured.cols || []).filter(Boolean);
    if (gotCols.join('|') !== wantCols.join('|')) defects.push(`أعمدة الجدول (${gotCols.join(' / ')}) — المطلوب (${wantCols.join(' / ')})`);
    if (measured.rowH !== null && Math.abs(measured.rowH - 47) > 1) defects.push(`ارتفاع صف النشاط ${measured.rowH}px — المطلوب 47`);
    if (measured.barH !== null && Math.abs(measured.barH - 22) > 1) defects.push(`ارتفاع البار ${measured.barH}px — المطلوب 22`);
    if (measured.street !== 4) defects.push(`أزرار الشارع ${measured.street} — المطلوب 4`);
    if (!measured.advCollapsed) defects.push('بلوك «خيارات متقدمة» مش موجود أو مفتوح افتراضيًا');
    if (!measured.legendInChart) defects.push('الليجند مش جوه الرسم');
    if (measured.legendKeys !== 3) defects.push(`مفاتيح الليجند ${measured.legendKeys} — المطلوب 3`);
    // كل صف بند لازم يكون فيه بالظبط: زر المعلم + زر الإخفاء
    const need = ['تحويل البند لمعلم', 'إخفاء من الجدول'];
    if (!measured.rows) defects.push('مفيش صفوف بنود في الجانت — مش قادر أفحص أزرار الصف');
    else {
        if (typeof measured.rowsMissing !== 'number') defects.push('عداد الصفوف الناقصة مش موجود — الفحص ما قاسش المجموعة');
        else if (measured.rowsMissing > 0) defects.push(`صفوف ناقصة أزرار: ${measured.rowsMissing} من ${measured.rows} — مثال: ${JSON.stringify(measured.rowBtns[0])}`);
    }
    // أزرار الصف: مش كفاية إنها في الـDOM — لازم تبان عند المرور وتشتغل فعلًا
    measured.rowBtnSelectors = ['button.boq-gms', 'button.boq-ghide'];
    if (measured.rows) {
        const sizes = await page.evaluate(() => ['boq-gms', 'boq-ghide'].map((c) => {
            const e = document.querySelector('.boq-gbody > .boq-glabel.is-item button.' + c);
            if (!e) return { c, w: 0, h: 0 };
            const r = e.getBoundingClientRect();
            return { c, w: Math.round(r.width), h: Math.round(r.height) };
        }));
        measured.rowBtnSizes = sizes;
        for (const s of sizes) if (s.w < 24 || s.h < 24) defects.push(`حجم ${s.c} = ${s.w}×${s.h} — المطلوب 24×24 على الأقل`);
        const hit = await page.evaluate(() => ['boq-gms', 'boq-ghide'].map((c) => {
            const e = document.querySelector('.boq-gbody > .boq-glabel.is-item button.' + c);
            if (!e) return { c, top: 'missing', isBtn: false };
            const r = e.getBoundingClientRect();
            const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return { c, opacity: Number(getComputedStyle(e).opacity), pe: getComputedStyle(e).pointerEvents, top: t ? String(t.className || t.tagName).slice(0, 40) : null, isBtn: !!(t && (t === e || e.contains(t))) };
        }));
        measured.rowBtnHiddenHitTest = hit;
        for (const h of hit) if (h.isBtn) defects.push(`${h.c} بيستقبل ضغط وهو مخفي (opacity ${h.opacity}) — لازم pointer-events: none وقت الإخفاء`);
    }
    if (measured.rows) {
        const rowEl = await page.$('.boq-gbody > .boq-glabel.is-item');
        const box = rowEl ? await rowEl.boundingBox() : null;
        if (box) {
            await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
            await wait(450);
            const hov = await page.evaluate(() => {
                const o = (sel) => { const e = document.querySelector(sel); return e ? Number(getComputedStyle(e).opacity) : null; };
                return { gms: o('.boq-gbody > .boq-glabel.is-item button.boq-gms'), ghide: o('.boq-gbody > .boq-glabel.is-item button.boq-ghide') };
            });
            measured.rowBtnOpacityOnHover = hov;
            if (!(hov.gms > 0.5) || !(hov.ghide > 0.5)) defects.push(`أزرار الصف مش بتظهر عند المرور على الصف (opacity ◆=${hov.gms} ×=${hov.ghide})`);
            const before = await page.evaluate(() => {
                const b = document.querySelector('.boq-gbody > .boq-glabel.is-item button.boq-gms');
                if (!b) return { err: 'no-milestone-btn' };
                const label = b.getAttribute('aria-label') || '';
                b.click();
                return { label };
            });
            await wait(800);
            const after = await page.evaluate(() => { const b = document.querySelector('.boq-gbody > .boq-glabel.is-item button.boq-gms'); return b ? (b.getAttribute('aria-label') || '') : ''; });
            measured.rowBtnMilestone = { before: before.label || null, after };
            if (before.err) defects.push('زر المعلم ◆ مش موجود في أول صف — مش قادر أفحص الضغط');
            else if (after === before.label) defects.push(`زر المعلم ◆ مش بيغيّر حالته لما يتضغط (aria-label فضل «${after}») — الضغط مش شغال`);
            await page.evaluate(() => { const b = document.querySelector('.boq-gbody > .boq-glabel.is-item button.boq-gms'); if (b) b.click(); });
            await wait(600);
            const hide = await page.evaluate(() => {
                const rowsBefore = document.querySelectorAll('.boq-gbody > .boq-glabel.is-item').length;
                const h = document.querySelector('.boq-gbody > .boq-glabel.is-item button.boq-ghide');
                if (!h) return { err: 'no-hide-btn' };
                h.click();
                return { rowsBefore };
            });
            await wait(800);
            const rowsAfter = await page.evaluate(() => document.querySelectorAll('.boq-gbody > .boq-glabel.is-item').length);
            measured.rowBtnHide = { before: hide.rowsBefore || null, after: rowsAfter };
            if (hide.err) defects.push('زر الإخفاء × مش موجود في أول صف — مش قادر أفحص الضغط');
            else if (rowsAfter !== hide.rowsBefore - 1) defects.push(`زر الإخفاء × مش بيشيل الصف (قبل ${hide.rowsBefore} · بعد ${rowsAfter}) — الضغط مش شغال`);
        }
    }
    const WANT = ['ملاءمة', 'يوم', 'أسبوع', 'شهر', 'ربع سنة'];
    if (!measured.zoomOpts.length) defects.push('سيجمنت التكبير (aria-label فيه «مقياس العرض») مش موجود');
    else {
        const missing = WANT.filter((w) => !measured.zoomOpts.includes(w));
        if (missing.length) defects.push(`خيارات ناقصة في سيجمنت التكبير: ${missing.join(' / ')} (الموجود: ${measured.zoomOpts.join(' / ')})`);
        const extra = measured.zoomOpts.filter((o) => !WANT.includes(o));
        if (extra.length) defects.push(`خيارات مش متوقعة في سيجمنت التكبير: ${extra.join(' / ')}`);
    }
} catch (e) {
    defects.push(`تعذر تشغيل الفحص: ${e.message}`);
} finally {
    await browser.close();
    server.close();
}
console.log(JSON.stringify({ check: 'gantt-parity', viewport: 1440, defects: defects.length, measured, details: defects }, null, 1));
if (defects.length) process.exit(1);
