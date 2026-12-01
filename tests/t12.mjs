import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const URL = process.argv[2] || 'http://localhost:8777/';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [tag, vp, mob] of [['d', { width: 1366, height: 860 }, false], ['m', { width: 390, height: 800, }, true]]) {
  const c = await browser.createBrowserContext(); const p = await c.newPage(); p.on('pageerror', e => console.log(tag, 'pageerror', e.message));
  await p.setViewport({ ...vp, isMobile: mob, hasTouch: mob }); await p.goto(URL, { waitUntil: 'networkidle0' }); await sleep(1500);
  await p.screenshot({ path: `/downloads/ob-${tag}-1auth.png` });
  const clickT = (t) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(t) && x.offsetParent); if (!b) throw new Error('no ' + t); b.click(); }, t);
  await clickT('ادخل كضيف'); await sleep(500); await p.screenshot({ path: `/downloads/ob-${tag}-2choose.png` });
  await clickT('مشروع جديد'); await sleep(400);
  const set = (sel, v) => p.evaluate((sel, v) => { const i = document.querySelector(sel); const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, sel, v);
  await set('input[placeholder^="مثال: عمارة"]', 'عمارة التجمع الخامس');
  await p.evaluate(() => { const d = document.querySelectorAll('.boq-ob input[type=date]'); const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(d[0], '2027-02-01'); d[0].dispatchEvent(new Event('input', { bubbles: true })); s.call(d[1], '2027-12-31'); d[1].dispatchEvent(new Event('input', { bubbles: true })); });
  await p.screenshot({ path: `/downloads/ob-${tag}-3setup.png` });
  await clickT('ابدأ المشروع'); await sleep(600);
  console.log(tag, 'after start:', await p.evaluate(() => document.querySelector('.boq-side-proj input, .boq-side-proj select')?.value + ' | page: ' + (document.querySelector('.boq-sec:not(.is-off) h2')?.textContent)));
  await p.screenshot({ path: `/downloads/ob-${tag}-4app.png` });
  // reload should go straight to app
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
  console.log(tag, 'reload shows app:', await p.evaluate(() => !!document.querySelector('.boq-app')));
  await c.close();
}
await browser.close();
