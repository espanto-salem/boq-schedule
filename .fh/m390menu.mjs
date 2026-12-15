import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(1000);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2500);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(3500);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(4000);
await p.evaluate(() => { const bx = document.querySelector('.gm-box'); if (bx) bx.scrollIntoView({ block: 'center' }); });
await W(700);
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /كل الأسهم/.test(x.textContent || '')); if (b2 && b2.getAttribute('aria-pressed') !== 'true') b2.click(); });
await W(900);
const hit = await p.evaluate(() => {
    const pls = [...document.querySelectorAll('.gm-arrow polyline')].filter((el) => el.getAttribute('stroke') === 'transparent');
    for (const pl of pls) {
        const pts = (pl.getAttribute('points') || '').split(' ').map((q) => q.split(',').map(Number));
        for (let k = 1; k < pts.length; k += 1) {
            const mx = (pts[k - 1][0] + pts[k][0]) / 2; const my = (pts[k - 1][1] + pts[k][1]) / 2;
            const r = pl.ownerSVGElement.getBoundingClientRect();
            const x = Math.round(r.x + mx); const y = Math.round(r.y + my);
            if (y > 140 && y < 740 && x > 10 && x < 380) return { x, y, on: document.elementFromPoint(x, y) ? document.elementFromPoint(x, y).tagName : null };
        }
    }
    return null;
});
console.log('hit', JSON.stringify(hit));
if (hit) {
    await p.evaluate((c) => { const el = document.elementFromPoint(c.x, c.y); window.__ev = []; ['pointerdown','pointerup','pointercancel','touchstart','touchend','click'].forEach((k) => el.addEventListener(k, (e) => window.__ev.push(k + ':' + (e.pointerType || '')))); }, hit);
    await p.touchscreen.touchStart(hit.x, hit.y);
    await W(650);
    console.log('ev', JSON.stringify(await p.evaluate(() => window.__ev)));
    await p.touchscreen.touchEnd(); await W(700);
}
const menu = await p.evaluate(() => { const m = document.querySelector('.gm-linkmenu'); if (!m) return null; const r = m.getBoundingClientRect(); return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, right: Math.round(r.right), bottom: Math.round(r.bottom), vw: window.innerWidth, vh: window.innerHeight, btns: [...m.querySelectorAll('button')].map((x) => ({ t: x.textContent.trim(), h: Math.round(x.getBoundingClientRect().height) })), inputH: (() => { const i = m.querySelector('input'); return i ? Math.round(i.getBoundingClientRect().height) : null; })() }; });
console.log('menu', JSON.stringify(menu));
await p.screenshot({ path: '/downloads/m390-menu.png' });
await b.close();
