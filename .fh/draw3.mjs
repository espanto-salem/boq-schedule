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
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /ارسم علاقة/.test(x.textContent || '')); b2 && b2.click(); });
await W(500);
const bars = await p.evaluate(() => [...document.querySelectorAll('.boq-gbody .boq-gtrack .boq-bar')].map((el) => { const r = el.getBoundingClientRect(); return { row: el.parentElement.getAttribute('data-row-id'), x: Math.round(r.x), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) }; }).filter((b2) => b2.y > 120 && b2.y < 880));
async function readBars() { return p.evaluate(() => [...document.querySelectorAll('.boq-gbody .boq-gtrack .boq-bar')].map((el) => { const r = el.getBoundingClientRect(); return { row: el.parentElement.getAttribute('data-row-id'), x: Math.round(r.x), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) }; }).filter((b2) => b2.y > 120 && b2.y < 880)); }
async function hover(i) { const bs = await readBars(); await p.mouse.move(bs[i].x + Math.round(bs[i].w / 2), bs[i].y); await W(400); return p.evaluate(() => [...document.querySelectorAll('.boq-lnk-h')].map((el) => { const r = el.getBoundingClientRect(); return { cls: el.className, x: Math.round(r.x), y: Math.round(r.y) }; })); }
async function drag(h, to) { const bs = await readBars(); to = { x: bs[to].x + 2, y: bs[to].y }; await p.mouse.move(h.x + 7, h.y + 6); await p.mouse.down(); await W(150); await p.mouse.move(to.x, to.y, { steps: 10 }); await W(200); await p.mouse.up(); await W(1000); return p.evaluate(() => ({ hint: (document.querySelector('.boq-hint') || {}).textContent || '' })); }
let hs = await hover(1);
console.log('FS:', JSON.stringify(await drag(hs.find((x) => /is-e/.test(x.cls)), 4)));
const saved = await p.evaluate(() => { try { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; return pr.items.filter((i) => (i.preds || []).some((q) => q.src === 'user')).map((i) => ({ id: i.code, preds: i.preds.filter((q) => q.src === 'user').map((q) => `${q.id}:${q.type}`) })); } catch (e) { return String(e); } });
console.log('saved-user-preds:', JSON.stringify(saved));
// تكرار نفس العلاقة
hs = await hover(1);
console.log('dup:', JSON.stringify(await drag(hs.find((x) => /is-e/.test(x.cls)), 4)));
// SS
hs = await hover(2);
console.log('SS:', JSON.stringify(await drag(hs.find((x) => /is-s/.test(x.cls)), 5)));
console.log('FF:', JSON.stringify(await (async () => { const h2 = await hover(6); return drag(h2.find((x) => /is-e/.test(x.cls)), 7); })()));
await p.screenshot({ path: '/downloads/draw-after.png' });
await b.close();
