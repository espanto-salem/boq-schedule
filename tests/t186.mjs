import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const errs = [];
const p2 = await b.newPage();
p2.on('pageerror', (e) => errs.push('D ' + String(e).slice(0, 160)));
p2.on('dialog', (d) => { void d.accept(); });
await p2.setViewport({ width: 1280, height: 860 });
await p2.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
await p2.type('input[type=email]', em);
await p2.type('input[type=password]', crypto.randomBytes(9).toString('base64url'));
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3800);
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1600);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1500);
// demo project is enough for the drag + export-modal mechanics
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes('البنود')); if (es.length) es[0].click(); });
await sleep(1400);
const syn = await p2.evaluate(() => {
    const d = document.querySelector('.boq-irow.is-head .boq-coldrag');
    if (!d) return 'NO-HANDLE';
    const r = d.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const opts = (cx) => ({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, clientX: cx, clientY: y, button: 0, buttons: 1 });
    d.dispatchEvent(new PointerEvent('pointerdown', opts(x)));
    for (let i = 1; i <= 10; i++) d.dispatchEvent(new PointerEvent('pointermove', opts(x - i * 18)));
    d.dispatchEvent(new PointerEvent('pointerup', opts(x - 180)));
    return { rect: { x: Math.round(r.x), w: Math.round(r.width) } };
});
await sleep(500);
console.log('SYN-DRAG', JSON.stringify(syn));
console.log('ITEMS-DRAG2', await p2.evaluate(() => {
    const row = document.querySelector('.boq-irow');
    return JSON.stringify({ cols: row ? row.style.gridTemplateColumns : 'NONE', stored: localStorage.getItem('boq.itname.v1') });
}));
// export modal instrumentation
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تصدير تقرير/.test(x.textContent) && x.offsetParent); x && x.click(); });
await sleep(1800);
const modal = await p2.evaluate(() => {
    const back = document.querySelector('.boq-modal-back');
    if (!back) return 'NO-MODAL-BACK';
    return [...back.querySelectorAll('button')].map((x) => x.textContent.trim()).join(' | ');
});
console.log('EXPORT-MODAL-BTNS', modal);
await p2.screenshot({ path: '/downloads/ui-export-modal.png' });
fs.rmSync('/downloads/dl', { recursive: true, force: true }); fs.mkdirSync('/downloads/dl', { recursive: true });
const cdp = await p2.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads/dl' });
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تنزيل Excel/.test(x.textContent)); x && x.click(); });
let got = '';
for (let i = 0; i < 20; i++) { await sleep(2500); const f = fs.readdirSync('/downloads/dl').filter((x) => x.endsWith('.xlsx')); if (f.length) { got = '/downloads/dl/' + f[0]; break; } }
if (!got) console.log('EXPORT-MSG2', await p2.evaluate(() => { const m = document.querySelector('.boq-modal-back'); return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 260) : 'modal-gone'; }));
console.log('EXPORT-FILE', got || 'NONE');
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 4)));
await b.close();
console.log('DONE');
