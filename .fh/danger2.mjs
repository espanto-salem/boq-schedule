import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.BASE || 'https://gadwal--ui-visual-6a72d7s7.web.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(BASE + '/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
const probe = () => p.evaluate(() => {
  const host = document.createElement('div'); host.className = 'boq-main'; document.body.appendChild(host);
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'boq-btn is-danger'; btn.textContent = 'امسح'; host.appendChild(btn);
  const cs = getComputedStyle(btn);
  const r = { theme: document.documentElement.dataset.boqTheme, bg: cs.backgroundColor, col: cs.color, bd: cs.borderColor };
  host.remove(); return r;
});
const mid = await probe();
for (let i = 0; i < 6; i++) { const th = await p.evaluate(() => document.documentElement.dataset.boqTheme); if (th === 'light') break; await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === '☀'); if (el) el.click(); }); await W(500); }
const lig = await probe();
console.log('GLOBAL_DANGER ' + JSON.stringify({ mid, lig }));
await b.close();
