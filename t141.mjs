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
await new Promise((r) => srv.listen(8131, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('http://localhost:8131/', { waitUntil: 'networkidle2', timeout: 60000 });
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
await p.evaluate(() => { const adv = document.querySelector('#boq-s-adv'); const cur = adv ? adv.querySelector('.boq-pick-cur') : null; if (cur) { cur.click(); cur.scrollIntoView({ block: 'start' }); } });
await sleep(1200);
const m = await p.evaluate(() => {
    const list = document.querySelector('.boq-pick-list');
    const opts = [...document.querySelectorAll('.boq-pick-opt')];
    const info = opts.slice(0, 3).map((o) => { const bEl = o.querySelector('b'); const cb = getComputedStyle(bEl); const ro = o.getBoundingClientRect(); return { h: Math.round(ro.height), need: Math.round(bEl.getBoundingClientRect().height + (o.querySelector('small') ? 18 : 0) + 16), lh: cb.lineHeight, fs: cb.fontSize, shrink: getComputedStyle(o).flexShrink }; });
    return { n: opts.length, listH: list ? Math.round(list.getBoundingClientRect().height) : 0, info };
});
console.log('LIST', JSON.stringify(m));
const overlap = await p.evaluate(() => {
    const opts = [...document.querySelectorAll('.boq-pick-opt')];
    let bad = 0;
    opts.forEach((o) => { const bEl = o.querySelector('b'); if (!bEl) return; const lines = Math.round(bEl.getBoundingClientRect().height / parseFloat(getComputedStyle(bEl).lineHeight)); const need = bEl.getBoundingClientRect().height + 34; if (o.getBoundingClientRect().height + 1 < need) bad += 1; });
    return bad;
});
console.log('CLIPPED_ROWS', overlap, 'of', m.n);
await p.screenshot({ path: '/downloads/m390-list-full.png' });
await b.close();
srv.close();
