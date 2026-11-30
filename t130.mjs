import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
p.on('pageerror', e => console.log('ERR', e.message.slice(0, 140)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3500);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2500);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1500);
const nav = async (t) => { await p.evaluate(t => { const e = [...document.querySelectorAll('button,a')].filter(e => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1400); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(5000); }
const snap = async () => p.evaluate(() => {
    const kpi = [...document.querySelectorAll('.boq-kpi')].find(k => /مدة المشروع/.test(k.innerText));
    let src = {};
    try {
        const lib = JSON.parse(localStorage.getItem('boq.projects.v1') || 'null');
        const cur = lib && lib.list ? (lib.list.find(e => e.id === lib.current) || lib.list[0]) : null;
        const items = cur && cur.project ? cur.project.items : [];
        src = items.reduce((a, i) => { const k = i.prodSrc || 'none'; a[k] = (a[k] || 0) + 1; return a; }, {});
    } catch (e) { src = { err: 1 }; }
    const note = document.querySelector('.boq-note');
    return { dur: kpi ? kpi.innerText.replace(/\D/g, '') : '', src, note: note ? note.innerText.slice(0, 90) : '' };
});
const s0 = await snap();
console.log('T0', JSON.stringify(s0));
const marks = [s0];
for (let i = 0; i < 8; i += 1) {
    await sleep(11000);
    const s = await snap();
    marks.push(s);
    console.log('T' + (i + 1), JSON.stringify(s));
    if (s.dur !== s0.dur && (s.src.ai || 0) > 0) break;
}
const last = marks[marks.length - 1];
console.log('SUMMARY', marks.map(m => `${m.dur}[ai=${m.src.ai || 0},lib=${m.src.lib || 0},est=${m.src.est || 0}]`).join(' -> '));
ok('estimation source recorded on items', !!last.src && ((last.src.lib || 0) + (last.src.ai || 0) > 0), JSON.stringify(last.src));
await p.screenshot({ path: '/downloads/ai-path.png' });
console.log('pass', pass, 'fail', fail);
await b.close();
