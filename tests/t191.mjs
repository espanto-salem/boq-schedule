import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
const errs = [];
p.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));
await p.setViewport({ width: 1280, height: 900 });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VER', await p.evaluate(() => fetch('/version.json?x=' + Math.random()).then((r) => r.json()).then((j) => j.v)));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
await p.type('input[type=email]', em);
await p.type('input[type=password]', crypto.randomBytes(9).toString('base64url'));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1600);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1500);
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1200);
const inp = await p.$('input[type=file][accept*=xlsx]');
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
const check = await p.evaluate(() => {
    const txt = document.body.innerText;
    return {
        gapsShown: /بنود ناقصها بيانات/.test(txt),
        noQtyListed: /من غير كمية \(3\)/.test(txt),
        noQtyNames: /حديد 37/.test(txt) && /صاج مجلفن/.test(txt) && /حرف Z|حرف Z/.test(txt.replace(/\s+/g, ' ')),
        itemsCount: (txt.match(/(\d+)\s*بند/) || [])[1] || '',
        total: (txt.match(/إجمالي التكلفة[^\d]*([\d,]+)/) || [])[1] || '',
    };
});
console.log('CHECKS', JSON.stringify(check));
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout')].find((x) => /بنود ناقصها بيانات/.test(x.textContent)); c && c.scrollIntoView({ block: 'center' }); });
await sleep(600);
await p.screenshot({ path: '/downloads/ui-noqty-desk.png' });
// items list: find zero-qty rows visible
const rows = await p.evaluate(() => {
    const trs = [...document.querySelectorAll('tr, .boq-row, li')].map((x) => x.textContent.replace(/\s+/g, ' ')).filter((t) => /حديد 37|صاج مجلفن|حرف Z/.test(t)).slice(0, 4);
    return trs.map((t) => t.slice(0, 120));
});
console.log('ITEMROWS', JSON.stringify(rows));
// mobile card shot
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await sleep(800);
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout')].find((x) => /بنود ناقصها بيانات/.test(x.textContent)); c && c.scrollIntoView({ block: 'center' }); });
await sleep(500);
await p.screenshot({ path: '/downloads/ui-noqty-mob.png' });
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 4)));
await b.close();
console.log('DONE');
