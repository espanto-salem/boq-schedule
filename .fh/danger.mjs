import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1400);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
for (const t of ['المتابعة', 'الجدول', 'التحليل']) {
  await p.evaluate((tab) => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === tab); if (el) el.click(); }, t);
  await W(1200);
}
const out = await p.evaluate(() => ({ theme: document.documentElement.dataset.boqTheme, danger: [...document.querySelectorAll('.boq-btn.is-danger')].map((e) => ({ t: (e.textContent || '').trim().slice(0, 18), bg: getComputedStyle(e).backgroundColor, col: getComputedStyle(e).color })) }));
console.log(JSON.stringify(out));
await b.close();
