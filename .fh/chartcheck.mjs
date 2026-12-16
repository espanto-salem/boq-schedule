import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const [w, h, mob] of [[1440, 900, false], [390, 844, true]]) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: h, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 90)));
  await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?r=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await W(1500);
  await p.evaluate((j) => { try { localStorage.setItem('boq.projects.v1', j); } catch (e) {} }, lib);
  await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?r=q' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await W(3000);
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || '')); if (b2) b2.click(); });
  await W(3500);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'الجدول'); if (t) t.click(); });
  // استنى البارات تظهر
  let bars = 0, waited = 0;
  for (let i = 0; i < 40; i += 1) {
    bars = await p.evaluate(() => document.querySelectorAll('.boq-bar, .gm-bar').length);
    if (bars > 0) break;
    await W(500); waited += 500;
  }
  const state = await p.evaluate(() => ({
    bars: document.querySelectorAll('.boq-bar, .gm-bar').length,
    rows: document.querySelectorAll('.boq-gbody .boq-glabel.is-item, .gm-row').length,
    drawing: /بيرسم الجدول الزمني|بترسم الجانت/.test(document.body.innerText),
    header: (document.querySelector('.boq-ghead, .gm-head') || {}).textContent ? document.querySelector('.boq-ghead, .gm-head').textContent.slice(0, 40) : null,
  }));
  console.log(w, JSON.stringify({ ...state, waitedMs: waited, errs: errs.slice(0, 2) }));
  await p.evaluate(() => { const g = document.querySelector('.boq-gchartrow, .gm-root'); if (g) g.scrollIntoView({ block: 'start' }); });
  await W(700);
  await p.screenshot({ path: `/downloads/simple-${w}.png` });
  await p.close();
}
await b.close();
