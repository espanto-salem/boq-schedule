import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p2 = await b.newPage();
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
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes('البنود')); if (es.length) es[0].click(); });
await sleep(1200);
const inp = await p2.$('input[type=file][accept*=xlsx]');
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5000);
if (await p2.$('.boq-imp')) { await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
// hook blob creation to capture the exported file bytes
await p2.evaluate(() => {
    const orig = URL.createObjectURL.bind(URL);
    window.__cap = null;
    URL.createObjectURL = (blob) => { window.__cap = blob; return orig(blob); };
});
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تصدير تقرير/.test(x.textContent) && x.offsetParent); x && x.click(); });
await sleep(1500);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تنزيل Excel/.test(x.textContent)); x && x.click(); });
let b64 = '';
for (let i = 0; i < 20; i++) {
    await sleep(2500);
    b64 = await p2.evaluate(async () => {
        if (!window.__cap) return '';
        const buf = await window.__cap.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let s = '';
        const CH = 32768;
        for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
        return btoa(s);
    });
    if (b64) break;
}
if (b64) { fs.writeFileSync('/downloads/exported-live.xlsx', Buffer.from(b64, 'base64')); console.log('EXPORT-CAPTURED bytes', Buffer.from(b64, 'base64').length); }
else console.log('EXPORT-CAPTURE NONE');
await b.close();
console.log('DONE');
