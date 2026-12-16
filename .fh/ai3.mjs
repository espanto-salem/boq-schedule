import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
const nets = [], logs = [];
p.on('console', (m) => { const t = m.text(); if (/csp|content security|refused/i.test(t)) logs.push(m.type() + ': ' + t.slice(0, 160)); });
p.on('response', async (r) => {
  if (r.url().includes('workers.dev') || r.url().includes('pollinations')) {
    let body = ''; try { body = (await r.text()).slice(0, 500); } catch (e) { body = '<none>'; }
    nets.push({ url: r.url().slice(0, 50), status: r.status(), body });
  }
});
await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي'));
  if (el) { el.click(); return true; } return false;
});
await W(4000);
const tabs = await p.evaluate(() => [...document.querySelectorAll('button, [role=tab], a')].filter((e) => e.offsetParent !== null).map((e) => (e.textContent || '').trim().slice(0, 30)).filter(Boolean).slice(0, 40));
console.log('DEMO_CLICKED ' + clicked);
console.log('TABS ' + JSON.stringify(tabs));
await p.screenshot({ path: '/downloads/ai-demo-1280.png' });
await b.close();
