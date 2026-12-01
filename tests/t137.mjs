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
await new Promise((r) => srv.listen(8126, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 160)));
await p.goto('http://localhost:8126/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VERSION', await p.evaluate(async () => (await fetch('/version.json')).json().then((j) => j.v).catch(() => '')));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(1800);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1200);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1100); };
const fileMsg = async () => p.evaluate(() => { const el = document.querySelector('.boq-export-msg'); return el ? el.innerText.replace(/\s+/g, ' ').slice(0, 400) : ''; });

// --- corrupt .boq.json import (twice, to check duplicate naming) ---
await nav('الإعدادات');
let jsonInp = await p.$('input[type=file][accept*=json]');
await jsonInp.uploadFile('/downloads/corrupt.boq.json'); await sleep(3000);
const msg1 = await fileMsg();
console.log('JSON_MSG1', msg1);
ok('corrupt import reports repaired values', /اتصلح \d+ قيمة/.test(msg1), '');
ok('corrupt import reports ignored links', /اتجاهل \d+ رابط/.test(msg1), '');
jsonInp = await p.$('input[type=file][accept*=json]');
await jsonInp.uploadFile('/downloads/corrupt.boq.json'); await sleep(3000);
const msg2 = await fileMsg();
console.log('JSON_MSG2', msg2.slice(0, 120));
const names = await p.evaluate(() => [...document.querySelectorAll('.boq-lpname, .boq-lpopt, option')].map((x) => (x.innerText || x.textContent || '').trim()).filter((t) => /مشروع تالف/.test(t)).slice(0, 4));
console.log('NAMES', JSON.stringify(names));
ok('second import gets a (2) suffix', names.some((n) => /\(2\)/.test(n)) || /\(2\)/.test(msg2), JSON.stringify(names));

// --- mobile long-name picker in the recovery advisor ---
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
await nav('التحليل'); await sleep(1400);
const opened = await p.evaluate(() => {
    const adv = document.querySelector('#boq-s-adv');
    const cur = adv ? adv.querySelector('.boq-pick-cur') : null;
    if (cur) { cur.click(); cur.scrollIntoView({ block: 'center' }); return 'advisor'; }
    const any = document.querySelector('.boq-pick-cur');
    if (any) { any.click(); any.scrollIntoView({ block: 'center' }); return 'other'; }
    return 'none';
});
await sleep(900);
await p.evaluate(() => {
    const panel = document.querySelector('.boq-pick-panel');
    if (!panel) return;
    const i = panel.querySelector('input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(i, 'تكسير');
    i.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(1200);
const metrics = await p.evaluate(() => {
    const opts = [...document.querySelectorAll('.boq-pick-opt')].slice(0, 2);
    return opts.map((o) => {
        const bEl = o.querySelector('b'); const cb = bEl ? getComputedStyle(bEl) : null;
        return { text: (bEl ? bEl.innerText : '').slice(0, 40), h: Math.round(o.getBoundingClientRect().height), fs: cb ? parseFloat(cb.fontSize) : 0, lh: cb ? parseFloat(cb.lineHeight) : 0, lines: cb ? Math.round(bEl.getBoundingClientRect().height / parseFloat(cb.lineHeight)) : 0 };
    });
});
console.log('PICK_METRICS', opened, JSON.stringify(metrics));
ok('option line-height >= 1.3x font', metrics.every((m) => m.lh >= m.fs * 1.3), JSON.stringify(metrics));
ok('option box grows with wrapped lines', metrics.every((m) => m.h >= 40), JSON.stringify(metrics.map((m) => m.h)));
await p.evaluate(() => { const el = document.querySelector('.boq-pick-panel'); if (el) el.scrollIntoView({ block: 'center' }); });
await sleep(500);
await p.screenshot({ path: '/downloads/m390-pick.png' });
await p.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await sleep(800);
await p.screenshot({ path: '/downloads/m412-pick.png' });
console.log('pass', pass, 'fail', fail);
await b.close();
srv.close();
