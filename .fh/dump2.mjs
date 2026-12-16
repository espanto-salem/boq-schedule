import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3500);
for (const tab of ['الجدول', 'المتابعة', 'التحليل']) {
  await p.evaluate((t) => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === t); if (el) el.click(); }, tab);
  await W(1400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await W(600);
  const all = await p.evaluate(() => [...new Set([...document.querySelectorAll('button')].map((e) => (e.textContent || '').trim()).filter(Boolean))]);
  console.log(tab + ' => ' + JSON.stringify(all));
}
await b.close();
