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
await new Promise((r) => srv.listen(8124, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const DL = '/downloads/t135-out';
fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 200)));
const client = await p.createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true });
await p.goto('http://localhost:8124/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log('VERSION', await p.evaluate(async () => (await fetch('/version.json')).json().then((j) => j.v).catch(() => '')));
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(1800);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1200);
const nav = async (t) => { await p.evaluate((t) => { const e = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1100); };
const noteText = async () => p.evaluate(() => [...document.querySelectorAll('.boq-note')].map((n) => n.innerText.replace(/\s+/g, ' ')).join(' || '));
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((b) => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
const note1 = await noteText();
console.log('IMPORT_NOTE', note1.slice(0, 500));
ok('import note says prices went to the DB', /قاعدة بيانات الأسعار/.test(note1) && /101/.test(note1), '');

await nav('التكلفة');
const dbSum = await p.evaluate(() => { const s = document.querySelector('#boq-pricedb summary'); return s ? s.innerText.trim() : '(none)'; });
console.log('DB_SUMMARY', dbSum);
ok('DB seeded 101 from workbook', /101 بند/.test(dbSum), dbSum);
await p.evaluate(() => { const d = document.getElementById('boq-pricedb'); if (d) d.open = true; }); await sleep(500);
const provs = await p.evaluate(() => [...document.querySelectorAll('#boq-pricedb .boq-pdbname small')].slice(0, 3).map((x) => x.innerText.replace(/\s+/g, ' ')));
console.log('DB_PROVENANCE', JSON.stringify(provs));
ok('DB rows carry file provenance', provs.length > 0 && provs.every((t) => /من ملف/.test(t)), JSON.stringify(provs));
await p.screenshot({ path: '/downloads/t135-db.png' });

await p.evaluate(() => { const d = document.getElementById('boq-bulk'); if (d) d.open = true; }); await sleep(600);
await p.evaluate(() => { const d = document.getElementById('boq-bulk'); const x = d && [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'من قاعدة بيانات الأسعار'); x && x.click(); }); await sleep(1600);
const bulk1 = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#boq-bulk .boq-bulkrow')].map((r) => r.innerText.replace(/\s+/g, ' ')), msgs: [...document.querySelectorAll('#boq-bulk .boq-note')].map((n) => n.innerText.replace(/\s+/g, ' ')) }));
console.log('BULK_SAME_SOURCE', JSON.stringify(bulk1).slice(0, 400));
ok('same-source DB apply is a no-op with clear message', bulk1.rows.length === 0 && bulk1.msgs.some((m) => /مفيش تغيير|مفيش أي بند/.test(m)), JSON.stringify(bulk1.msgs));
await p.screenshot({ path: '/downloads/t135-bulk-noop.png' });

// different project: no matching names -> explicit "no match" wording
await nav('البنود');
await p.evaluate(() => {
    const t = document.querySelector('textarea.boq-paste');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
    setter.call(t, 'أعمال دهانات إضافية\tم2\t500\nتوريد وتركيب أبواب\tعدد\t12\nيجب مراجعة الكميات مع الاستشاري قبل الاعتماد');
    t.dispatchEvent(new Event('input', { bubbles: true }));
});
await sleep(500);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'استورد المقايسة'); x && x.click(); }); await sleep(2200);
const pasteRes = await p.evaluate(() => {
    const notes = [...document.querySelectorAll('.boq-note')].map((n) => n.innerText.replace(/\s+/g, ' '));
    const t = document.querySelector('textarea.boq-paste');
    const rows = [...document.querySelectorAll('.boq-irow:not(.is-head)')].map((r) => r.innerText.replace(/\s+/g, ' '));
    return { notes, left: t ? t.value : '', n: rows.length, names: rows.slice(-3).map((r) => r.slice(0, 50)) };
});
console.log('PASTE', JSON.stringify(pasteRes).slice(0, 600));
ok('paste: 2 valid lines imported', pasteRes.n >= 103, String(pasteRes.n));
ok('paste: garbage line not imported', !pasteRes.names.some((x) => /يجب مراجعة/.test(x)), JSON.stringify(pasteRes.names));
ok('paste: warning lists the skipped line', pasteRes.notes.some((n) => /مش بند واضح/.test(n) && /يجب مراجعة/.test(n)), '');
ok('paste: leftover left in the box', /يجب مراجعة/.test(pasteRes.left), pasteRes.left.slice(0, 30));
await p.screenshot({ path: '/downloads/t135-paste.png' });

// XER currency on this build
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /تصدير تقرير/.test(b.textContent)); x && x.click(); }); await sleep(1200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((b) => /Primavera/.test(b.textContent)); x && x.click(); });
let xerFile = '';
for (let i = 0; i < 8; i += 1) { await sleep(2000); xerFile = fs.readdirSync(DL).find((f) => /\.xer$/i.test(f)) || ''; if (xerFile) break; }
if (!xerFile) { const cand = fs.readdirSync(DL).filter((f) => !/\.crdownload$/.test(f)); console.log('DL_FILES', cand.join(',')); for (const f of cand) { const t = fs.readFileSync(path.join(DL, f), 'utf8').slice(0, 200); if (t.startsWith('ERMHDR')) { xerFile = f; break; } } }
if (xerFile) {
    const txt = fs.readFileSync(path.join(DL, xerFile), 'utf8');
    ok('XER header currency EGP', /\tEGP$/.test(txt.split('\n')[0]), txt.split('\n')[0]);
    ok('XER no USD anywhere', !/USD|US Dollar/.test(txt), '');
} else { fail += 1; console.log('FAIL xer download missing', fs.readdirSync(DL).join(',')); }

// reload: persistence of DB + recovery button for an existing project
await p.reload({ waitUntil: 'networkidle2' }); await sleep(3500);
await nav('التكلفة');
const dbAfter = await p.evaluate(() => { const s = document.querySelector('#boq-pricedb summary'); return s ? s.innerText.trim() : '(none)'; });
ok('DB survives reload', /103 بند|102 بند|101 بند/.test(dbAfter), dbAfter);
const seedClick = await p.evaluate(() => { const d = document.getElementById('boq-bulk'); const x = d && [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'املأ القاعدة من المشروع الحالي'); if (x) { x.click(); return true; } return false; });
await sleep(1600);
const seedMsg = await p.evaluate(() => [...document.querySelectorAll('#boq-bulk .boq-note, #boq-bulk .boq-export-msg')].map((n) => n.innerText.replace(/\s+/g, ' ')).join(' || '));
console.log('SEED', seedClick, seedMsg.slice(0, 260));
ok('recovery button exists and reports', seedClick && /قاعدة بيانات الأسعار/.test(seedMsg), seedMsg.slice(0, 160));
await p.screenshot({ path: '/downloads/t135-seed.png' });
console.log('pass', pass, 'fail', fail);
await b.close();
srv.close();
