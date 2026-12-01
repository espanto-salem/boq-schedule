import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('PAGEERR', String(e).slice(0, 200)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
const pw = crypto.randomBytes(9).toString('base64url');
console.log('ACCOUNT', em);
await p.type('input[type=email]', em);
await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3600);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); });
await sleep(1700);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1100);
const nav = async (t) => { await p.evaluate((t) => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); if (es.length) es[es.length - 1].click(); }, t); await sleep(1300); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]');
await inp.uploadFile('/downloads/file-0e2ac117.xlsx');
await sleep(5000);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
const note0 = await p.evaluate(() => { const n = document.querySelector('.boq-note'); return n ? n.textContent.trim().slice(0, 300) : ''; });
console.log('IMPORTNOTE', note0);
// stay on items page, click AI estimate
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /قدّر بالذكاء الاصطناعي/.test(x.textContent)); if (x) { x.scrollIntoView({ block: 'center' }); x.click(); } });
let hdr = '', note = '', fail = '';
for (let k = 0; k < 96; k++) {
    await sleep(5000);
    const st = await p.evaluate(() => {
        const a = document.querySelector('#boq-aipend .boq-adv-h');
        const n = document.querySelector('.boq-note');
        return { h: a ? a.textContent.trim() : '', n: n ? n.textContent.trim() : '' };
    });
    if (st.n !== note) { note = st.n; console.log('NOTE@' + (k * 5) + 's', note.slice(0, 300)); }
    if (st.h) { hdr = st.h; break; }
    if (/ما ردّش|مكتبة الإنتاجية الاحتياطية/.test(st.n)) { fail = st.n; break; }
}
console.log('HEADER', hdr);
console.log('FAIL', fail);
if (hdr) {
    await p.evaluate(() => { const a = document.querySelector('#boq-aipend'); a && a.scrollIntoView({ block: 'start' }); });
    await sleep(700);
    await p.screenshot({ path: '/downloads/live-ai-preview.png' });
    await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /طبّق تقدير الذكاء الاصطناعي/.test(x.textContent)); x && x.click(); });
    await sleep(2500);
    const after = await p.evaluate(() => { const n = document.querySelector('.boq-note'); const c = document.querySelector('.boq-adv-impact.is-bad .boq-adv-h'); const cap = document.querySelector('.boq-adv-impact.is-bad caption, .boq-adv-impact.is-bad .boq-cap'); return { n: n ? n.textContent.trim() : '', cmp: c ? c.textContent.trim() : '', cap: cap ? cap.textContent.trim() : '' }; });
    console.log('AFTER', JSON.stringify(after).slice(0, 600));
    await p.evaluate(() => { const a = document.querySelector('.boq-adv-impact.is-bad'); a && a.scrollIntoView({ block: 'start' }); });
    await sleep(500);
    await p.screenshot({ path: '/downloads/live-ai-applied.png' });
}
await b.close();
console.log('DONE');
