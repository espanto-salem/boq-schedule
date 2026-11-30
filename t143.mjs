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
await new Promise((r) => srv.listen(8141, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('http://localhost:8141/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3600);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(1700);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1100);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1100); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
await nav('الجدول'); await sleep(1500);
const before = await p.evaluate(() => {
    const s = document.querySelector('.boq-gscroll');
    if (!s) return null;
    s.scrollLeft = 1e6;
    return { sw: s.scrollWidth, cw: s.clientWidth, maxScroll: s.scrollLeft };
});
await sleep(400);

const m = await p.evaluate(() => {
    const s = document.querySelector('.boq-gscroll'); s.scrollLeft = 1e6;
    return null;
});
await sleep(500);
const meas = await p.evaluate(() => {
    const s = document.querySelector('.boq-gscroll'); const inner = document.querySelector('.boq-ginner');
    s.scrollLeft = 1e6;
    const sr = s.getBoundingClientRect();
    let maxRight = 0, n = 0;
    inner.querySelectorAll('*').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.right > maxRight) maxRight = r.right; n++; });
    return { sw: s.scrollWidth, cw: s.clientWidth, maxScroll: Math.round(s.scrollLeft), innerW: Math.round(inner.getBoundingClientRect().width), maxRightGap: Math.round(sr.right - maxRight), nodes: n };
});
console.log('END', JSON.stringify(meas));
await p.screenshot({ path: '/downloads/m390-gantt-end.png' });
await nav('الإعدادات'); await sleep(1200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button,label,div')].find((e) => e.textContent.trim() === 'غامق'); x && x.click(); });
await sleep(1200);
await p.evaluate(() => { const e = document.querySelector('.boq-sub'); e && e.scrollIntoView({ block: 'center' }); });
await sleep(500);
const col = await p.evaluate(() => [...document.querySelectorAll('.boq-sub')].map((e) => ({ t: e.textContent.trim(), c: getComputedStyle(e).color })));
console.log('SUB', JSON.stringify(col));
await p.screenshot({ path: '/downloads/m390-dark-settings.png' });
await b.close(); srv.close();
