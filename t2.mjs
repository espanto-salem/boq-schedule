import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const mode = process.argv[2]; // priced | noprice
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type()==='error') console.log('console error', m.text().slice(0,200)); });
await page.setViewport({ width: 1366, height: 900 });
await page.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle0' });
const nav = (t) => page.evaluate((t) => [...document.querySelectorAll('.boq-menu button')].find(b => b.textContent.includes(t)).click(), t);
await nav('البنود');
// clear sample first
await nav('الإعدادات');
await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('امسح كل البنود')).click(); });
await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('أيوه، امسح الكل')).click(); });
await nav('البنود');
const input = await page.$('input[type=file]');
await input.uploadFile(`/downloads/test-${mode}.xlsx`);
const t0 = Date.now();
await page.waitForFunction(() => /الذكاء الاصطناعي قدّر|النموذج المجاني ما ردّش/.test(document.querySelector('.boq-note')?.textContent || ''), { timeout: 300000 });
console.log('import note:', await page.evaluate(() => document.querySelector('.boq-note').textContent), Math.round((Date.now()-t0)/1000)+'s');
await page.screenshot({ path: `/downloads/t2-${mode}-items.png` });
if (mode === 'noprice') {
  console.log('offer banner:', await page.evaluate(() => document.querySelector('.boq-callout')?.textContent.slice(0,120)));
  await page.screenshot({ path: '/downloads/t2-noprice-offer.png' });
  await page.evaluate(() => [...document.querySelectorAll('.boq-callout button')].find(b => b.textContent.includes('أيوه قدّر')).click());
  await page.waitForFunction(() => /اتقدّرت أسعار|ما ردّش دلوقتي/.test(document.querySelector('.boq-pricebox .boq-note')?.textContent || document.body.textContent), { timeout: 300000 }).catch(()=>{});
}
await nav('التكلفة');
await new Promise(r => setTimeout(r, 500));
console.log('price note:', await page.evaluate(() => document.querySelector('.boq-pricebox .boq-note')?.textContent));
console.log(await page.evaluate(() => [...document.querySelectorAll('.boq-row:not(.is-head)')].slice(0,12).map(r => r.querySelector('.boq-rn').textContent + ' | ' + r.querySelector('input').value + ' | ' + r.querySelectorAll('span')[r.querySelectorAll('span').length-1].textContent).join('\n')));
await page.screenshot({ path: `/downloads/t2-${mode}-cost.png`, fullPage: false });
console.log('KPI:', await page.evaluate(() => document.querySelector('.boq-kpis').textContent));
await browser.close();
