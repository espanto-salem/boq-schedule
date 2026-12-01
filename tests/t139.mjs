import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(1800);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1200);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1100); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
await nav('التكلفة');
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); if (d) d.open = true; }); await sleep(500);
const btns = await p.evaluate(() => [...document.querySelectorAll('#boq-bulk button')].map((b) => b.textContent.trim()));
console.log('BUTTONS', JSON.stringify(btns));
// wipe the DB first to simulate an existing user with an empty store
await p.evaluate(() => { localStorage.removeItem('boq-pricedb-v1'); });
await p.reload({ waitUntil: 'networkidle2' }); await sleep(4000);
await nav('التكلفة');
const before = await p.evaluate(() => { const s = document.querySelector('#boq-pricedb summary'); return s ? s.innerText.trim() : '(none)'; });
console.log('DB_BEFORE', before);
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); if (d) d.open = true; }); await sleep(400);
const clicked = await p.evaluate(() => { const d = document.getElementById('boq-bulk'); const x = d && [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'املأ القاعدة من المشروع الحالي'); if (!x) return 'missing'; x.click(); return 'clicked'; });
await sleep(1800);
const state = await p.evaluate(() => {
    const d = document.getElementById('boq-bulk');
    return { text: d ? d.innerText.replace(/\s+/g, ' ').slice(0, 500) : '(no bulk)', db: (document.querySelector('#boq-pricedb summary') || {}).innerText || '' };
});
console.log('CLICK', clicked);
console.log('AFTER', JSON.stringify(state).slice(0, 700));
await p.screenshot({ path: '/downloads/t139-seed.png' });
await b.close();
