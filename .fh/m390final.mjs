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
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); b2 && b2.click(); });
await W(500);
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /كل الأسهم/.test(x.textContent || '')); if (b2 && b2.getAttribute('aria-pressed') !== 'true') b2.click(); });
await W(800);
const rows = await p.evaluate(() => [...document.querySelectorAll('.gm-row')].map((r) => { const tr = r.querySelector('.gm-track'); const bar = r.querySelector('.gm-bar'); if (!tr || !bar) return null; const q = tr.getBoundingClientRect(); const br = bar.getBoundingClientRect(); return { row: r.getAttribute('data-row-id'), x: Math.round(br.x + Math.max(2, br.width / 2)), y: Math.round(q.y + q.height / 2), vis: q.y > 130 && q.y < 760 }; }).filter((x) => x && x.vis));
const userPreds = () => p.evaluate(() => { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; const out = []; pr.items.forEach((i) => (i.preds || []).forEach((q) => { if (q.src === 'user') out.push(`${i.code || i.id}<-${q.id}:${q.type}`); })); return out; });
let done = null;
for (let i = 0; i < rows.length && !done; i += 1) {
    for (let j = 0; j < rows.length && !done; j += 1) {
        if (i === j) continue;
        await p.touchscreen.touchStart(rows[i].x, rows[i].y);
        await W(480);
        await p.touchscreen.touchMove(rows[j].x, rows[j].y);
        await W(220);
        const st = await p.evaluate(() => { const l = document.querySelector('.gm-draw line'); return l ? { stroke: l.getAttribute('stroke'), bad: document.querySelector('.gm-draw') ? document.querySelectorAll('.gm-draw circle').length : 0 } : null; });
        if (st && st.stroke === '#2DD4BF') {
            await p.screenshot({ path: '/downloads/m390-drag.png' });
        }
        await p.touchscreen.touchEnd();
        await W(900);
        const preds = await userPreds();
        if (preds.length) done = { pair: [rows[i].row, rows[j].row], preds };
        if (preds.length || (i * rows.length + j) > 40) { if (preds.length) break; }
    }
}
console.log('added', JSON.stringify(done), 'preds', JSON.stringify(await userPreds()));
await p.screenshot({ path: '/downloads/m390-after.png' });
// ضغطة مطوّلة على سهم: نقطة على الخط نفسه
const hit = await p.evaluate(() => {
    const pls = [...document.querySelectorAll('.gm-arrow polyline')].filter((el) => el.getAttribute('stroke') === 'transparent');
    for (const pl of pls) {
        const pts = (pl.getAttribute('points') || '').split(' ').map((q) => q.split(',').map(Number));
        for (let k = 1; k < pts.length; k += 1) {
            const mx = (pts[k - 1][0] + pts[k][0]) / 2; const my = (pts[k - 1][1] + pts[k][1]) / 2;
            const svg = pl.ownerSVGElement; const r = svg.getBoundingClientRect();
            const x = Math.round(r.x + mx); const y = Math.round(r.y + my);
            if (y > 140 && y < 750 && x > 0 && x < 390) return { x, y };
        }
    }
    return null;
});
console.log('hit', JSON.stringify(hit));
if (hit) { await p.touchscreen.touchStart(hit.x, hit.y); await W(650); await p.touchscreen.touchEnd(); await W(700); }
const menu = await p.evaluate(() => { const m = document.querySelector('.gm-linkmenu'); if (!m) return null; const r = m.getBoundingClientRect(); return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, vw: window.innerWidth, vh: window.innerHeight, btns: [...m.querySelectorAll('button')].map((x) => ({ t: x.textContent.trim(), h: Math.round(x.getBoundingClientRect().height) })), inputH: (() => { const i = m.querySelector('input'); return i ? Math.round(i.getBoundingClientRect().height) : null; })() }; });
console.log('menu', JSON.stringify(menu));
await p.screenshot({ path: '/downloads/m390-menu.png' });
await b.close();
