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
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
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


await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /قدّر بالذكاء الاصطناعي/.test(x.textContent)); b && b.click(); });
let hdr = '';
for (let k = 0; k < 50; k++) {
  await sleep(3000);
  hdr = await p.evaluate(() => { const a = document.querySelector('.boq-adv-h'); return a ? a.textContent.trim() : ''; });
  if (hdr) break;
}
console.log('HEADER', hdr);
const note = await p.evaluate(() => [...document.querySelectorAll('div,p')].map((d) => d.textContent.trim()).filter((t) => /تقدير الذكاء الاصطناعي جاهز للمعاينة/.test(t) && t.length < 500).slice(-1)[0] || '');
console.log('NOTE', note);
await p.evaluate(() => { const a = document.querySelector('.boq-adv-h'); a && a.scrollIntoView({ block: 'center' }); });
await sleep(500);
await p.screenshot({ path: '/downloads/live-ai-preview.png' });
// apply
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /طبّق تقدير الذكاء الاصطناعي/.test(x.textContent)); b && b.click(); });
await sleep(2500);
const after = await p.evaluate(() => [...document.querySelectorAll('div,p')].map((d) => d.textContent.trim()).filter((t) => /اتطبّق تقدير الذكاء الاصطناعي/.test(t) && t.length < 400).slice(-1)[0] || '');
console.log('AFTER', after);
await p.screenshot({ path: '/downloads/live-ai-applied.png' });
await b.close(); srv.close();
