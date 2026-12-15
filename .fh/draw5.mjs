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
await W(800);
// كليك يمين على أول سهم
const opened = await p.evaluate(() => {
    const pl = [...document.querySelectorAll('.boq-links polyline')].find((el) => { const r = el.getBoundingClientRect(); return r.y > 100 && r.y < 800; });
    if (!pl) return 'no-arrow';
    const r = pl.getBoundingClientRect();
    pl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + Math.max(1, r.width / 2), clientY: r.y + 1 }));
    return 'ok';
});
await W(500);
const menu = await p.evaluate(() => { const m = document.querySelector('.boq-linkmenu'); return m ? { text: m.textContent.replace(/\s+/g, ' ').trim(), btns: [...m.querySelectorAll('button')].map((x) => x.textContent) } : null; });
console.log('opened:', opened, 'menu:', JSON.stringify(menu));
await p.screenshot({ path: '/downloads/draw-menu.png' });
// غيّر النوع لـ SS من القائمة
const changed = await p.evaluate(() => { const m = document.querySelector('.boq-linkmenu'); if (!m) return 'no-menu'; const b2 = [...m.querySelectorAll('button')].find((x) => x.textContent.trim() === 'SS'); if (!b2) return 'no-ss'; b2.click(); return 'clicked'; });
await W(1200);
const hint = await p.evaluate(() => (document.querySelector('.boq-hint') || {}).textContent || '');
console.log('changed:', changed, 'hint:', hint);
const types = await p.evaluate(() => { try { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; const out = {}; pr.items.forEach((i) => (i.preds || []).forEach((q) => { out[`${q.type}`] = (out[`${q.type}`] || 0) + 1; })); return out; } catch (e) { return String(e); } });
console.log('type-counts:', JSON.stringify(types));
await b.close();
