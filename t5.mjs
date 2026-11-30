import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true });
await page.goto('http://localhost:8777/', { waitUntil: 'networkidle0' });
await page.evaluate(() => [...document.querySelectorAll('.boq-tabbar button')].find(b => b.textContent.includes('البنود')).click());
await sleep(300);
for (const f of ['/tmp/real/task-links.xml', '/tmp/rt.xer', '/tmp/real/pred.xer']) {
  const inp = await page.$('input[accept=".xml,.xer"]'); await inp.uploadFile(f); await sleep(800);
  console.log(f, '->', await page.evaluate(() => document.querySelector('.boq-note, [role=status]')?.textContent?.slice(0, 160) || document.body.innerText.match(/اتفتح[^\n]*/)?.[0]));
}
await page.screenshot({ path: '/downloads/t5-mob-import.png' });
// export MSPDI/XER
await page.evaluate(() => { window.__dl = []; const o = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dl.push(this.download); return; } return o.call(this); }; });
await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.includes('تصدير')).click()); await sleep(300);
await page.evaluate(() => [...document.querySelectorAll('.boq-modal-acts button')].filter(b => /MS Project|Primavera/.test(b.textContent)).forEach(b => b.click())); await sleep(500);
console.log('downloads', await page.evaluate(() => window.__dl));
await page.screenshot({ path: '/downloads/t5-mob-export.png' });
await browser.close();
