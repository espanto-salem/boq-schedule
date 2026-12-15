import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(900);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(3000);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(4000);
await p.evaluate(() => { const g = document.querySelector('.boq-gchartrow'); if (g) g.scrollIntoView({ block: 'start' }); const sc = document.querySelector('.boq-gscroll'); if (sc) sc.scrollTop = 0; window.scrollBy(0, -60); });
await W(900);
const on = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); if (!b2) return 'no-button'; b2.click(); return 'clicked'; });
await W(800);
const bars = await p.evaluate(() => [...document.querySelectorAll('.boq-gbody .boq-gtrack .boq-bar')].map((el) => { const r = el.getBoundingClientRect(); return { row: el.parentElement.getAttribute('data-row-id'), x: Math.round(r.x), y: Math.round(r.y + r.height / 2), w: Math.round(r.width), vis: r.y > 120 && r.y < 900 }; }).filter((b) => b.vis).slice(0, 6));
console.log('on:', on, 'bars:', JSON.stringify(bars.slice(0, 4)));
// هوفر على أول شريط → تظهر النقطتين
await p.mouse.move(bars[0].x + bars[0].w - 3, bars[0].y);
await W(500);
const handles = await p.evaluate(() => [...document.querySelectorAll('.boq-lnk-h')].map((el) => { const r = el.getBoundingClientRect(); return { cls: el.className, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) }; }));
console.log('handles:', JSON.stringify(handles));
await p.screenshot({ path: '/downloads/draw-hover.png' });
const arrows0 = await p.evaluate(() => document.querySelectorAll('.boq-links polyline').length);
// اسحب من نهاية الشريط الأول لبداية الشريط الرابع (FS)
const src = handles.find((h) => /is-e/.test(h.cls));
const dstBar = bars[3];
if (src) {
    await p.mouse.move(src.x + 6, src.y + 6);
    await p.mouse.down();
    await W(200);
    await p.mouse.move(dstBar.x + 2, dstBar.y, { steps: 12 });
    await W(300);
    await p.screenshot({ path: '/downloads/draw-drag.png' });
    await p.mouse.up();
    await W(1200);
}
const after = await p.evaluate(() => ({ hint: (document.querySelector('.boq-hint') || {}).textContent || '', arrows: document.querySelectorAll('.boq-links polyline').length, note: (document.querySelector('.boq-hint.is-err') || {}).textContent || '' }));
console.log('arrows0:', arrows0, 'after:', JSON.stringify(after));
await p.screenshot({ path: '/downloads/draw-after.png' });
await b.close();
