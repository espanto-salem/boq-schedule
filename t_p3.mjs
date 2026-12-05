import puppeteer from 'puppeteer-core';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e && e.message ? e.message : e).slice(0, 300)));
await p.setViewport({ width: 1440, height: 900 });
const click = async (t) => p.evaluate((x) => { const g = [...document.querySelectorAll('button')].find((b) => (b.textContent || '').trim().includes(x)); if (g) { g.click(); return true; } return false; }, t);
await p.goto('http://localhost:8123/', { waitUntil: 'load', timeout: 60000 });
await click('جرّب بدون حساب'); await wait(1200);
await click('مشروع تجريبي (Demo)'); await wait(2500);
await click('الجدول'); await wait(1500);
const info = await p.evaluate(() => ({
  months: [...document.querySelectorAll('.boq-month')].map((m) => m.textContent),
  units: [...document.querySelectorAll('.boq-gunit')].slice(0, 4).map((u) => u.textContent),
  name: (document.querySelector('.boq-gname') || {}).textContent || '',
  datesHidden: (() => { const d = document.querySelector('.boq-gdates'); return d ? getComputedStyle(d).opacity : 'none'; })(),
}));
console.log(JSON.stringify(info));
await p.screenshot({ path: '/downloads/maudit/p3-gantt.png' });
console.log('errors', JSON.stringify(errs.slice(0, 3)));
await b.close();
