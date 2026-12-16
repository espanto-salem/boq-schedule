import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3200);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'المتابعة'); if (el) el.click(); });
await W(1400);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'اضبط الفعلي = المخطط'); if (el) el.click(); });
await W(600);
const out = await p.evaluate(() => {
  const m = document.querySelector('.boq-modal'); const res = [];
  for (const btn of m.querySelectorAll('.boq-modal-acts button')) {
    const cs = getComputedStyle(btn); const r = btn.getBoundingClientRect();
    res.push({ t: (btn.textContent || '').trim(), bg: cs.backgroundColor, bd: cs.borderColor, bw: cs.borderWidth, col: cs.color, w: Math.round(r.width), h: Math.round(r.height), vars: { red: getComputedStyle(document.documentElement).getPropertyValue('--ds-red'), hair: getComputedStyle(document.documentElement).getPropertyValue('--vs-hair') } });
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await b.close();
