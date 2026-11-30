import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DL = '/downloads/xl-out';
try { fs.rmSync(DL, { recursive: true, force: true }); } catch (e) { /* ignore */ }
fs.mkdirSync(DL, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
const client = await p.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
client.on('Browser.downloadWillBegin', e => console.log('DOWNLOAD_BEGIN', e.suggestedFilename));
client.on('Browser.downloadProgress', e => { if (e.state !== 'inProgress') console.log('DOWNLOAD', e.state, e.receivedBytes); });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const ver = await p.evaluate(async () => (await fetch('/version.json')).json().then(j => j.v).catch(() => ''));
console.log('VERSION', ver);
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3200);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1400);
const nav = async (t) => { await p.evaluate(t => { const e = [...document.querySelectorAll('button,a')].filter(e => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1300); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
const open = await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); if (x) { x.click(); return true; } return false; });
console.log('modal opened', open); await sleep(1500);
const t0 = Date.now();
const clicked = await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تنزيل Excel/.test(b.textContent)); if (x) { x.click(); return x.textContent.trim(); } return ''; });
console.log('clicked', clicked);
let last = '';
for (let i = 0; i < 12; i += 1) {
    await sleep(4000);
    const st = await p.evaluate(() => { const m = document.querySelector('.boq-export-msg'); return m ? m.innerText.trim() : '(no msg)'; });
    if (st !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', st); last = st; }
    const files = fs.readdirSync(DL);
    if (files.length) { console.log('FILE', files.join(','), fs.statSync(DL + '/' + files[0]).size); break; }
}
const files = fs.readdirSync(DL);
console.log('RESULT files', JSON.stringify(files), 'errors', errs.slice(0, 5));
await p.screenshot({ path: '/downloads/xl-state.png' });
await b.close();
