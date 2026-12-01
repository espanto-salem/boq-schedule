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
await new Promise((r) => srv.listen(8123, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const DL = '/downloads/t134-out';
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
const client = await p.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VERSION', await p.evaluate(async () => (await fetch('/version.json')).json().then((j) => j.v).catch(() => '')));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(4000);
console.log('AFTER_SIGNUP', (await p.evaluate(() => document.body.innerText.slice(0, 160))).replace(/\s+/g, ' '));
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1500);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1300); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(5000); }
const note = await p.evaluate(() => { const n = document.querySelector('.boq-note'); return n ? n.innerText.replace(/\s+/g, ' ') : ''; });
console.log('IMPORT_NOTE', note.slice(0, 400));
ok('import note mentions price DB seeding', /قاعدة بيانات الأسعار/.test(note), '');
await nav('التكلفة');
const dbCount = await p.evaluate(() => { const s = document.querySelector('#boq-pricedb summary'); return s ? s.innerText.trim() : '(none)'; });
console.log('DB_NOTE', await p.evaluate(() => [...document.querySelectorAll('.boq-note')].map((n) => n.innerText.replace(/\s+/g, ' ')).join(' || ').slice(0, 500)));
console.log('DB_SUMMARY', dbCount);
ok('price DB seeded from workbook', !/\(0 بند\)/.test(dbCount) && /\d+ بند/.test(dbCount), dbCount);
await p.screenshot({ path: '/downloads/t134-import.png' });

// bulk pricing from database
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); if (d) d.open = true; }); await sleep(700);
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); const x = d && [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'من قاعدة بيانات الأسعار'); x && x.click(); }); await sleep(1800);
const bulk = await p.evaluate(() => {
    const d = document.getElementById('boq-bulk');
    const rows = [...d.querySelectorAll('.boq-bulkrow')].map((r) => r.innerText.replace(/\s+/g, ' ').trim());
    const msg = [...d.querySelectorAll('.boq-note')].map((n) => n.innerText.replace(/\s+/g, ' ').trim());
    return { rows, msg, apply: [...d.querySelectorAll('button')].map((b) => b.textContent.trim()).find((t) => t.startsWith('طبّق')) || '' };
});
console.log('BULK_DB', JSON.stringify(bulk));
ok('bulk from DB produces a plan', bulk.rows.some((r) => /المصدر/.test(r) && /قاعدة بيانات الأسعار/.test(r)), bulk.rows.join(' | ').slice(0, 160));
ok('bulk from DB covers items', /\d+ من 101/.test(bulk.rows.join(' ')), bulk.rows.join(' | ').slice(0, 120));
await p.screenshot({ path: '/downloads/t134-bulk.png' });

// file source still works
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); const x = d && [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'من الملف المرفوع'); x && x.click(); }); await sleep(1500);
const bulkFile = await p.evaluate(() => [...document.querySelectorAll('#boq-bulk .boq-bulkrow')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
console.log('BULK_FILE', bulkFile);
ok('bulk from file works', /أسعار الملف المرفوع/.test(bulkFile), '');

// invalid paste line
const paste = await p.evaluate(() => {
    const t = document.querySelector('textarea.boq-paste');
    if (!t) return false;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(t, 'أعمال دهانات إضافية\tم2\t500\nتوريد وتركيب أبواب\tعدد\t12\nيجب مراجعة الكميات مع الاستشاري قبل الاعتماد');
    t.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
});
await sleep(600);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'استورد المقايسة'); x && x.click(); });
await sleep(2500);
const after = await p.evaluate(() => {
    const notes = [...document.querySelectorAll('.boq-note')].map((n) => n.innerText.replace(/\s+/g, ' '));
    const t = document.querySelector('textarea.boq-paste');
    const rows = [...document.querySelectorAll('.boq-irow:not(.is-head)')].map((r) => r.innerText.replace(/\s+/g, ' '));
    return { notes, left: t ? t.value : '', n: rows.length, last3: rows.slice(-3).map((r) => r.slice(0, 60)) };
});
console.log('PASTE_RESULT', JSON.stringify(after).slice(0, 700));
ok('paste: unresolved line not imported', !after.last3.some((r) => /يجب مراجعة/.test(r)), JSON.stringify(after.last3));
ok('paste: warning names the skipped line', after.notes.some((n) => /مش بند واضح/.test(n) && /يجب مراجعة/.test(n)), '');
ok('paste: leftover stays in box for correction', /يجب مراجعة/.test(after.left), after.left.slice(0, 40));
ok('paste: two valid lines imported', after.n >= 103, String(after.n));
await p.screenshot({ path: '/downloads/t134-paste.png' });

// XER currency
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /تصدير تقرير/.test(b.textContent)); x && x.click(); }); await sleep(1200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /XER/.test(b.textContent)); x && x.click(); });
for (let i = 0; i < 8; i += 1) { await sleep(2500); if (fs.readdirSync(DL).some((f) => /\.xer$/i.test(f))) break; }
const xerFile = fs.readdirSync(DL).find((f) => /\.xer$/i.test(f));
if (xerFile) {
    const txt = fs.readFileSync(path.join(DL, xerFile), 'utf8');
    const head = txt.split('\n')[0];
    ok('XER header currency EGP', /\tEGP$/.test(head), head);
    ok('XER no USD', !/USD|US Dollar/.test(txt), '');
    ok('XER CURRTYPE EGP', /Egyptian Pound\tEGP/.test(txt), '');
} else { fail += 1; console.log('FAIL xer file not downloaded', fs.readdirSync(DL).join(',')); }
console.log('pass', pass, 'fail', fail);
await b.close();
srv.close();
