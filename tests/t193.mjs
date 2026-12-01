import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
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
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout button')].find((x) => x.textContent.trim() === 'فهمت'); c && c.click(); });
await sleep(400);
// search Z item and scroll its row into view
const si = await p.$('input[placeholder*=بحث], input[type=search]');
await si.type('حرف Z');
await sleep(1000);
const info = await p.evaluate(() => {
    const els = [...document.querySelectorAll('*')].filter((e) => e.children.length < 12 && /مما جميعه بالمتر الطولي/.test(e.textContent || ''));
    const el = els[els.length - 1];
    if (el) el.scrollIntoView({ block: 'center' });
    const near = el ? (el.closest('tr, li, div[class*=row], div[class*=item]') || el).textContent.replace(/\s+/g, ' ') : '';
    return { found: !!el, row: near.slice(0, 260) };
});
console.log('ROW', JSON.stringify(info));
await sleep(500);
await p.screenshot({ path: '/downloads/ui-noqty-item.png' });
// mobile: back to البنود page, callout visible
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await sleep(700);
await p.evaluate(() => { const es = [...document.querySelectorAll('.boq-tabbar button')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1000);
const mob = await p.evaluate(() => {
    const c = [...document.querySelectorAll('.boq-callout')].find((x) => /بنود ناقصها بيانات/.test(x.textContent));
    if (c) c.scrollIntoView({ block: 'center' });
    return { callout: !!c, noQty: /من غير كمية \(3\)/.test(document.body.innerText) };
});
console.log('MOB', JSON.stringify(mob));
await sleep(500);
await p.screenshot({ path: '/downloads/ui-noqty-mob.png' });
await b.close();
console.log('DONE');
