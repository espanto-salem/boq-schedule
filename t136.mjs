import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';

const DIST = '/downloads/boq-web/dist';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const srv = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let file = path.join(DIST, url === '/' ? 'index.html' : url);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});
await new Promise((r) => srv.listen(8125, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 160)));
await p.goto('http://localhost:8125/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VERSION', await p.evaluate(async () => (await fetch('/version.json')).json().then((j) => j.v).catch(() => '')));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(1800);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1200);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1100); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
await nav('التحليل'); await sleep(1200);
// open the delay form section ("شكل التأخير")
const opened = await p.evaluate(() => {
    const d = [...document.querySelectorAll('details')].find((x) => /شكل التأخير/.test(x.querySelector('summary') ? x.querySelector('summary').innerText : ''));
    if (d) { d.open = true; d.scrollIntoView(); return d.id || 'opened'; }
    const btn = [...document.querySelectorAll('button,a')].find((b) => /شكل التأخير/.test(b.textContent));
    if (btn) { btn.click(); return 'button'; }
    return 'none';
});
console.log('DELAY_FORM', opened);
await sleep(1500);
// open the item picker inside the advisor
const pickOpened = await p.evaluate(() => {
    const cur = document.querySelector('#boq-adv .boq-pick-cur') || document.querySelector('.boq-pick-cur');
    if (cur) { cur.click(); return cur.innerText.slice(0, 40); }
    return 'none';
});
console.log('PICK', pickOpened);
await sleep(900);
const typed = await p.evaluate(() => {
    const panel = document.querySelector('.boq-pick-panel');
    if (!panel) return 'no-panel';
    const inp = panel.querySelector('input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(inp, 'تكسير');
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return 'ok';
});
console.log('TYPED', typed);
await sleep(1200);
const info = await p.evaluate(() => {
    const opts = [...document.querySelectorAll('.boq-pick-opt')].slice(0, 3);
    return opts.map((o) => {
        const bEl = o.querySelector('b');
        const cs = getComputedStyle(o), cb = bEl ? getComputedStyle(bEl) : null;
        return {
            text: (bEl ? bEl.innerText : '').slice(0, 60),
            btn: { h: Math.round(o.getBoundingClientRect().height), lh: cs.lineHeight, fs: cs.fontSize, disp: cs.display, pos: cs.position, hgt: cs.height, minH: cs.minHeight, ovf: cs.overflow, ws: cs.whiteSpace, clamp: cs.webkitLineClamp },
            b: cb ? { h: Math.round(bEl.getBoundingClientRect().height), lh: cb.lineHeight, fs: cb.fontSize, disp: cb.display, pos: cb.position, ws: cb.whiteSpace, clamp: cb.webkitLineClamp, ovf: cb.overflow, hgt: cb.height } : null,
            small: o.querySelector('small') ? { text: o.querySelector('small').innerText.slice(0, 40), h: Math.round(o.querySelector('small').getBoundingClientRect().height), lh: getComputedStyle(o.querySelector('small')).lineHeight } : null,
        };
    });
});
console.log('OPTS', JSON.stringify(info, null, 1).slice(0, 2400));
await p.evaluate(() => { const el = document.querySelector('.boq-pick-panel'); if (el) el.scrollIntoView({ block: 'center' }); });
await sleep(400);
await p.screenshot({ path: '/downloads/m-pick-long.png' });
await b.close();
srv.close();
