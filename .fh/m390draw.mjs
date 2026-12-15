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
const btn = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); if (!b2) return null; const r = b2.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), h: Math.round(r.height), txt: b2.textContent }; });
console.log('drawBtn', JSON.stringify(btn));
if (btn) { await p.touchscreen.tap(btn.x, btn.y); await W(600); }
await p.evaluate(() => { const bx = document.querySelector('.gm-box'); if (bx) bx.scrollIntoView({ block: 'center' }); });
await W(900);
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /كل الأسهم/.test(x.textContent || '')); if (b2) b2.click(); });
await W(900);
const bars = await p.evaluate(() => [...document.querySelectorAll('.gm-row')].map((row) => { const bar = row.querySelector('.gm-bar'); const tr = row.querySelector('.gm-track'); if (!bar || !tr) return null; const r = bar.getBoundingClientRect(); const q = tr.getBoundingClientRect(); return { row: row.getAttribute('data-row-id'), x: Math.round(r.x + Math.max(2, r.width / 2)), y: Math.round(q.y + q.height / 2), w: Math.round(r.width), vis: q.y > 120 && q.y < 780 && r.x > 0 && r.x < 390 }; }).filter((x) => x && x.vis).slice(0, 6));
console.log('bars', JSON.stringify(bars));
if (bars.length >= 3) {
    const a = bars[0]; const t = bars[2];
    await p.touchscreen.touchStart(a.x + Math.round(a.w / 2), a.y);
    await W(550);
    await p.touchscreen.touchMove(a.x + Math.round(a.w / 2) + 8, a.y + 6);
    await W(150);
    await p.touchscreen.touchMove(t.x + 6, t.y);
    await W(250);
    await p.screenshot({ path: '/downloads/m390-drag.png' });
    await p.touchscreen.touchEnd();
    await W(1500);
}
const res = await p.evaluate(() => { try { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; const links = []; pr.items.forEach((i) => (i.preds || []).forEach((q) => { if (q.src === 'user') links.push(`${i.code || i.id}<-${q.id}:${q.type}`); })); return { userLinks: links, arrows: document.querySelectorAll('.gm-arrow').length }; } catch (e) { return String(e); } });
console.log('after-drag', JSON.stringify(res));
await p.screenshot({ path: '/downloads/m390-after.png' });
// ضغطة مطوّلة على سهم → القائمة
const arrowHit = await p.evaluate(() => { const pl = [...document.querySelectorAll('.gm-arrow polyline')].filter((el) => el.getAttribute('stroke') === 'transparent'); const first = pl.find((el) => { const r = el.getBoundingClientRect(); return r.y > 120 && r.y < 760; }); if (!first) return null; const r = first.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
console.log('arrowHit', JSON.stringify(arrowHit));
if (arrowHit) {
    await p.touchscreen.touchStart(arrowHit.x, arrowHit.y);
    await W(600);
    await p.touchscreen.touchEnd();
    await W(700);
}
const menu = await p.evaluate(() => { const m = document.querySelector('.gm-linkmenu'); if (!m) return null; const r = m.getBoundingClientRect(); const btns = [...m.querySelectorAll('button')].map((x) => { const q = x.getBoundingClientRect(); return { t: x.textContent.trim(), h: Math.round(q.height) }; }); const inp = m.querySelector('input'); const ir = inp ? inp.getBoundingClientRect() : null; return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, vw: window.innerWidth, vh: window.innerHeight, btns, inputH: ir ? Math.round(ir.height) : null }; });
console.log('menu', JSON.stringify(menu));
await p.screenshot({ path: '/downloads/m390-menu.png' });
await b.close();
