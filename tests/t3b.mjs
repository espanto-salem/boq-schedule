import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.setViewport({ width: 1366, height: 900 });
await page.goto('http://localhost:8777/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { window.__dl = []; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { const name = this.download; fetch(this.href).then(r => r.arrayBuffer()).then(buf => { let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); window.__dl.push({ name, b64: btoa(bin) }); }); return; } return orig.call(this); }; });
await page.evaluate(() => {
  const items = []; const trades = ['civil','arch','plumbing','electrical'];
  for (let i = 0; i < 300; i++) items.push({ id: 'x' + i, code: 'T-' + (i + 1), trade: trades[i % 4], name: 'بند اختبار رقم ' + (i + 1) + ' أعمال متنوعة', unit: 'م2', qty: 50 + i, crew: 1 + (i % 3), prod: 10 + (i % 7) * 5, stage: 1 + (i % 14), manual: 0, pin: 0, rate: 100 + i, rateSrc: i % 3 === 0 ? 'ai' : 'file', preds: i > 3 ? [{ id: 'x' + (i - 4), type: 'FS', lag: 0 }] : [] });
  localStorage.setItem('boq.projects.v1', JSON.stringify({ current: 'p1', list: [{ id: 'p1', name: 'مشروع ٣٠٠ بند', project: { start: '2026-12-06', weekend: [5, 6], whatIf: null, holidays: [], statusDate: '', items } }] }));
});
await page.reload({ waitUntil: 'networkidle0' });
await page.evaluate(() => { window.__dl = []; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { const name = this.download; fetch(this.href).then(r => r.arrayBuffer()).then(buf => { let bin = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); window.__dl.push({ name, b64: btoa(bin) }); }); return; } return orig.call(this); }; });
console.log(await page.evaluate(() => document.querySelector('.boq-kpis').textContent));
await page.evaluate(() => document.querySelector('.boq-side-export').click());
await new Promise(r => setTimeout(r, 300));
const t0 = Date.now();
for (const k of ['PDF']) {
  await page.evaluate((t) => [...document.querySelectorAll('.boq-modal-acts button')].find(x => x.textContent.includes(t)).click(), k);
  await new Promise(r => setTimeout(r, 400));
  for (let q=0;q<8;q++){ await new Promise(r => setTimeout(r, 10000)); console.log((q+1)*10+'s', await page.evaluate(() => document.querySelector('.boq-export-msg')?.textContent)); }
  await page.waitForFunction(() => /تم التنزيل|حصلت/.test(document.querySelector('.boq-export-msg')?.textContent || '') && !document.querySelector('.boq-modal-acts button').disabled, { timeout: 400000 });
  console.log(k, await page.evaluate(() => document.querySelector('.boq-export-msg').textContent), Math.round((Date.now() - t0) / 1000) + 's');
  await page.evaluate(() => { document.querySelector('.boq-export-msg').textContent = 'x'; document.querySelector('.boq-export-msg').className='boq-export-msg'; });
}
await new Promise(r => setTimeout(r, 2000));
for (const f of await page.evaluate(() => window.__dl)) fs.writeFileSync('/tmp/dl/big.' + f.name.split('.').pop(), Buffer.from(f.b64, 'base64'));
await browser.close();
