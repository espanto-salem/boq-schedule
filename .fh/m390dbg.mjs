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
await W(600);
const btn = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); return b2 ? { x: Math.round(b2.getBoundingClientRect().x + 20), y: Math.round(b2.getBoundingClientRect().y + 20), pressed0: b2.getAttribute('aria-pressed') } : null; });
await p.touchscreen.tap(btn.x, btn.y);
await W(700);
const pressed = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); return { pressed: b2.getAttribute('aria-pressed'), hint: (document.querySelector('.gm-linkhint') || {}).textContent || '' }; });
console.log('btn', JSON.stringify(btn), 'after', JSON.stringify(pressed));
const bar = await p.evaluate(() => { const row = [...document.querySelectorAll('.gm-row')].find((r) => { const b3 = r.querySelector('.gm-bar'); if (!b3) return false; const q = b3.getBoundingClientRect(); return q.y > 150 && q.y < 700 && q.width > 10; }); if (!row) return null; const b3 = row.querySelector('.gm-bar'); const q = b3.getBoundingClientRect(); return { row: row.getAttribute('data-row-id'), x: Math.round(q.x + q.width / 2), y: Math.round(q.y + q.height / 2) }; });
console.log('bar', JSON.stringify(bar));
if (bar) {
    console.log('at-point', JSON.stringify(await p.evaluate((c) => { const el = document.elementFromPoint(c.x, c.y); return el ? { cls: el.className, tag: el.tagName, parent: el.parentElement ? el.parentElement.className : '' } : null; }, bar)));
    await p.evaluate(() => { const el = document.querySelector('.gm-row .gm-track'); window.__ev = []; ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchend'].forEach((k) => el.addEventListener(k, (e) => { window.__ev.push(k + ':' + (e.pointerType || '')); })); });
    await p.touchscreen.touchStart(bar.x, bar.y);
    await W(600);
    console.log('events', JSON.stringify(await p.evaluate(() => window.__ev)));
    console.log('drawNow', JSON.stringify(await p.evaluate(() => ({ svg: !!document.querySelector('.gm-draw'), pressed: (document.querySelector('button[aria-pressed="true"]') || {}).textContent }))));
    const mid = await p.evaluate(() => ({ drawSvg: !!document.querySelector('.gm-draw'), hint: (document.querySelector('.gm-linkhint') || {}).textContent || '' }));
    console.log('after-hold', JSON.stringify(mid));
    await p.screenshot({ path: '/downloads/m390-hold.png' });
    const tgt = await p.evaluate((c) => { const rows = [...document.querySelectorAll('.gm-row')]; const mine = rows.find((r) => r.getAttribute('data-row-id') === c.row); const idx = rows.indexOf(mine); const other = rows[idx + 2]; if (!other) return null; const q = other.querySelector('.gm-track').getBoundingClientRect(); const b2 = other.querySelector('.gm-bar').getBoundingClientRect(); return { row: other.getAttribute('data-row-id'), x: Math.round(b2.x + Math.max(2, b2.width / 2)), y: Math.round(q.y + q.height / 2) }; }, bar);
    console.log('tgt', JSON.stringify(tgt));
    if (tgt) {
        await p.touchscreen.touchMove(tgt.x, tgt.y);
        await W(300);
        console.log('mid', JSON.stringify(await p.evaluate(() => ({ svg: !!document.querySelector('.gm-draw'), line: document.querySelector('.gm-draw line') ? { x2: document.querySelector('.gm-draw line').getAttribute('x2'), stroke: document.querySelector('.gm-draw line').getAttribute('stroke') } : null }))));
        await p.screenshot({ path: '/downloads/m390-mid.png' });
        await p.touchscreen.touchEnd();
        await W(1200);
        console.log('preds', JSON.stringify(await p.evaluate(() => { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; const out = []; pr.items.forEach((i) => (i.preds || []).forEach((q) => { if (q.src === 'user') out.push(`${i.code || i.id}<-${q.id}:${q.type}`); })); return out; })));
    }
}
await b.close();
