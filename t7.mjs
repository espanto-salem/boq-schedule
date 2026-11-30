import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
for (const [tag, vp, mob] of [['d', { width: 1366, height: 860 }, false], ['m', { width: 390, height: 800 }, true]]) {
  const p = await browser.newPage(); p.on('pageerror', e => console.log(tag, 'pageerror', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(tag, 'cons.err', m.text().slice(0, 120)); });
  await p.setViewport({ ...vp, isMobile: mob, hasTouch: mob }); await p.goto('http://localhost:8777/', { waitUntil: 'networkidle0' });
  for (const n of ['الجدول', 'البنود', 'الإنتاجية', 'التحليل', 'التكلفة', 'المتابعة', 'الإعدادات']) {
    await p.evaluate((n) => [...document.querySelectorAll('.boq-side button, .boq-tabbar button')].find(b => b.textContent.includes(n) && b.offsetParent).click(), n); await sleep(400);
    // detect horizontal overflow
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(tag, n, 'overflowX', ov);
    await p.screenshot({ path: `/downloads/t7-${tag}-${n}.png`, fullPage: true });
  }
  if (tag === 'd') {
    // file save/open roundtrip
    await p.evaluate(() => { window.__t = []; const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { fetch(this.href).then(r => r.text()).then(t => window.__t.push({ n: this.download, t })); return; } return o.call(this); }; });
    await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('احفظ المشروع الحالي كملف')).click()); await sleep(600);
    const f = await p.evaluate(() => window.__t[0]); fs.writeFileSync('/tmp/proj.boq.json', f.t); console.log('saved', f.n, f.t.length);
    const inp = await p.$('input[accept=".json,application/json"]'); await inp.uploadFile('/tmp/proj.boq.json'); await sleep(600);
    console.log('open msg', await p.evaluate(() => document.querySelector('#boq-s-cloud .boq-export-msg')?.textContent));
  }
  await p.close();
}
await browser.close();
