import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'http://127.0.0.1:8857';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1800);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3500);
for (const t of ['البنود', 'الجدول', 'المتابعة', 'التحليل']) {
  await p.evaluate((tab) => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === tab); if (el) el.click(); }, t);
  await W(900);
}
const state = await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); const det = [...document.querySelectorAll('details')].map((d) => d.innerText).join(' | ').slice(0, 600); return { crash: [...document.querySelectorAll('button')].some((b) => (b.textContent || '').trim() === 'امسح الكاش وأعد التحميل'), build: (document.querySelector('meta[name=boq-build]') || {}).content, hasApp: /إجمالي التكلفة|البنود/.test(document.body.innerText), details: det.slice(0, 120) }; });
console.log(JSON.stringify({ ...state, errors: errs.slice(0, 8) }, null, 1));
await b.close();
