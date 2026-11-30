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


await p.evaluate(() => { const s = document.querySelector('.boq-gscroll'); s.scrollIntoView({ block: 'center' }); });
await sleep(600);
await p.evaluate(() => { const s = document.querySelector('.boq-gscroll'); s.scrollLeft = 1e6; });
await sleep(500);
const el = await p.$('.boq-gscroll');
await el.screenshot({ path: '/downloads/m390-gantt-end.png' });
await p.evaluate(() => { const b = [...document.querySelectorAll('.boq-gtool')].find((x) => x.textContent.includes('تكبير')); b.click(); b.click(); });
await sleep(700);
await p.evaluate(() => { const s = document.querySelector('.boq-gscroll'); s.scrollLeft = 1e6; });
await sleep(400);
console.log('ZOOM', await p.evaluate(() => { const s = document.querySelector('.boq-gscroll'); const g = document.querySelector('.boq-gzoom'); return JSON.stringify({ sw: s.scrollWidth, max: Math.round(s.scrollLeft), label: g ? g.textContent.trim() : '' }); }));
await el.screenshot({ path: '/downloads/m390-gantt-zoom.png' });
await nav('الإعدادات'); await sleep(1200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button,label,div')].find((e) => e.textContent.trim() === 'غامق'); x && x.click(); });
await sleep(1200);
await p.evaluate(() => { const e = [...document.querySelectorAll('.boq-sub')].find((x) => /بياناتك/.test(x.textContent)); e && e.scrollIntoView({ block: 'center' }); });
await sleep(500);
console.log('SUB', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.boq-sub')].map((e) => ({ t: e.textContent.trim(), c: getComputedStyle(e).color })))));
await p.screenshot({ path: '/downloads/m390-dark-settings.png' });
await b.close(); srv.close();
