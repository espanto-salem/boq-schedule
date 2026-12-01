import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0, 160)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VERSION', await p.evaluate(async () => (await fetch('/version.json')).json().then(j => j.v).catch(() => '')));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3200);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1500);
const nav = async (t) => { await p.evaluate(t => { const e = [...document.querySelectorAll('button,a')].filter(e => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1300); };
await nav('البنود');

const before = await p.evaluate(() => document.querySelectorAll('.boq-irow:not(.is-head)').length);
const demoClicked = await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /افتح المشروع التجريبي/.test(b.textContent)); if (x) { x.click(); return true; } return false; });
await sleep(2500);
const afterDemo = await p.evaluate(() => ({ rows: document.querySelectorAll('.boq-irow:not(.is-head)').length, note: (document.querySelector('.boq-note') || {}).innerText || '' }));
console.log('DEMO', JSON.stringify({ before, demoClicked, afterDemo }));
ok('demo button loads the 23-item sample', afterDemo.rows >= 23, `${before} -> ${afterDemo.rows}`);

const pasteOk = await p.evaluate(() => {
    const t = document.querySelector('textarea');
    if (!t) return false;
    t.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(t, 'بند بدون كمية ولا وحدة\n');
    t.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
});
await sleep(800);
const imported = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter(b => /استورد|أضف البنود|ضيف البنود/i.test(b.textContent));
    if (btns.length) { btns[0].click(); return btns[0].textContent.trim(); }
    return '';
});
await sleep(2500);
const afterPaste = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.boq-irow:not(.is-head)')];
    const last = rows[rows.length - 1];
    return { n: rows.length, last: last ? last.innerText.replace(/\s+/g, ' ').slice(0, 120) : '', note: (document.querySelector('.boq-note') || {}).innerText || '' };
});
console.log('PASTE', JSON.stringify({ pasteOk, imported, afterPaste }));
ok('garbage line is rejected, not turned into an item', !/بدون كمية/.test(afterPaste.last), afterPaste.last.slice(0, 60));

await nav('الجدول'); await sleep(1200);
await p.evaluate(() => { const d = document.getElementById('boq-detail-table'); if (d) { d.open = true; } }); await sleep(1000);
const screen = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#boq-detail-table .boq-tr:not(.boq-th)')].slice(0, 6);
    return rows.map(r => ({ name: (r.querySelector('.is-name') || {}).innerText.split('\n')[0].slice(0, 22), es: r.children[2] ? r.children[2].innerText.split('\n')[0] : '' }));
});
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); x && x.click(); }); await sleep(1200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /معاينة للطباعة/.test(b.textContent)); x && x.click(); }); await sleep(2500);
const printed = await p.evaluate(() => {
    const el = document.querySelector('.boq-print');
    if (!el) return null;
    const rows = [...el.querySelectorAll('tr')].slice(0, 60).map(r => r.innerText.replace(/\s+/g, ' ').trim());
    return rows.filter(t => /\d{1,2}\/\d{1,2}/.test(t)).slice(0, 8);
});
console.log('SCREEN', JSON.stringify(screen));
console.log('PRINT', JSON.stringify(printed));
ok('print preview rendered', !!printed && printed.length > 0);
await p.screenshot({ path: '/downloads/print-check.png' });
console.log('pass', pass, 'fail', fail);
await b.close();
