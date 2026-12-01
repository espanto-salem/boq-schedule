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
// dismiss callout so only real item rows can match
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-callout button')].find((x) => x.textContent.trim() === 'فهمت'); c && c.click(); });
await sleep(400);
// search the items list for the tail of the Z item name (only present in a full item row)
const res = await p.evaluate(() => {
    const search = document.querySelector('input[placeholder*=بحث], input[type=search]');
    return { hasSearch: !!search, bodyHasTail: /مما جميعه بالمتر الطولي/.test(document.body.innerText) };
});
console.log('PRE', JSON.stringify(res));
if (res.hasSearch) {
    await p.type('input[placeholder*=بحث], input[type=search]', 'حرف Z');
    await sleep(900);
    const hit = await p.evaluate(() => {
        const txt = document.body.innerText;
        return { tail: /مما جميعه بالمتر الطولي/.test(txt), rateShown: /150/.test(txt), rowCount: (txt.match(/بند/g) || []).length };
    });
    console.log('SEARCH-HIT', JSON.stringify(hit));
    await p.screenshot({ path: '/downloads/ui-noqty-item.png' });
}
await b.close();
console.log('DONE');
