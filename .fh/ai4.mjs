import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 1000 });
const nets = [], logs = [];
p.on('console', (m) => { const t = m.text(); if (/csp|content security|refused|blocked/i.test(t)) logs.push(t.slice(0, 200)); });
p.on('response', async (r) => {
  if (r.url().includes('workers.dev') || r.url().includes('pollinations')) {
    let body = ''; try { body = (await r.text()).slice(0, 600); } catch (e) { body = '<none>'; }
    nets.push({ url: r.url().slice(0, 50), status: r.status(), body });
  }
});
await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
await W(3500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button, [role=tab], a')].find((e) => (e.textContent || '').trim() === 'سلاحك السري'); if (el) el.click(); });
await W(3000);
const inner = await p.evaluate(() => [...document.querySelectorAll('button, a')].filter((e) => e.offsetParent !== null).map((e) => (e.textContent || '').trim().slice(0, 40)).filter(Boolean).slice(0, 45));
console.log('INNER ' + JSON.stringify(inner));
await p.screenshot({ path: '/downloads/ai-tab-1280.png' });
await b.close();
