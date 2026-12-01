import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = 1280, H = 900, T = process.env.TAG || 'stab';
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H });
p.on('pageerror', e => console.log('ERR', e.message.slice(0, 140)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const ver = await p.evaluate(async () => (await fetch('/version.json')).json().then(j => j.v).catch(() => ''));
console.log('VERSION', ver);
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3500);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2500);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1500);
const nav = async (t) => { await p.evaluate(t => { const e = [...document.querySelectorAll('button,a')].filter(e => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1400); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/file-0e2ac117.xlsx'); await sleep(4500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(5000); }
await nav('الجدول'); await sleep(1200);

const readState = async () => p.evaluate(() => {
    const cards = [...document.querySelectorAll('.boq-propcard')].map(c => {
        const t = ((c.querySelector('b') || {}).textContent || '').replace(/(المقترح|مطبَّق دلوقتي|مطبَّق)/g, '').trim();
        const num = ((c.querySelector('.boq-propnum') || {}).textContent || '').replace(/\D/g, '');
        const endM = c.innerText.match(/النهاية:\s*([\d/]+)/);
        return { t, days: num, end: endM ? endM[1] : '' };
    });
    const kpiDur = [...document.querySelectorAll('.boq-kpi')].find(k => /مدة المشروع/.test(k.innerText));
    let stored = null;
    try {
        const lib = JSON.parse(localStorage.getItem('boq.projects.v1') || 'null');
        const cur = lib && lib.list ? (lib.list.find(e => e.id === lib.current) || lib.list[0]) : null;
        if (cur && cur.project && cur.project.items && cur.project.items[0]) {
            const it = cur.project.items[0];
            stored = { keys: Object.keys(it).sort(), sec: it.sec || '', sub: it.sub || '', n: cur.project.items.length, secs: Array.from(new Set(cur.project.items.map(x => x.sec).filter(Boolean))) };
        }
    } catch (e) { stored = { error: String(e) }; }
    const note = document.querySelector('.boq-note');
    return { cards, kpiDur: kpiDur ? kpiDur.innerText.replace(/\D/g, '') : '', chips: [...document.querySelectorAll('.boq-divbar button')].map(b => b.textContent.trim()), stored, note: note ? note.innerText.slice(0, 200) : '' };
});

const s0 = await readState();
console.log('AFTER_IMPORT', JSON.stringify(s0.cards), '| KPI', s0.kpiDur, '| chips', s0.chips.length);
console.log('STORED', JSON.stringify(s0.stored));
ok('6 division chips right after import', s0.chips.length === 7, String(s0.chips.length));
ok('stored item keeps section field', !!s0.stored && !!s0.stored.sec, s0.stored ? s0.stored.sec : 'none');
ok('stored project keeps 6 sections', !!s0.stored && s0.stored.secs.length === 6, s0.stored ? String(s0.stored.secs.length) : '');
console.log('NOTE', s0.note);

await p.reload({ waitUntil: 'networkidle2' }); await sleep(4000);
await nav('الجدول'); await sleep(1500);
const s1 = await readState();
console.log('AFTER_RELOAD', JSON.stringify(s1.cards), '| KPI', s1.kpiDur, '| chips', s1.chips.length);
ok('durations identical after reload', JSON.stringify(s1.cards.map(c => c.days)) === JSON.stringify(s0.cards.map(c => c.days)), `${JSON.stringify(s0.cards.map(c => c.days))} -> ${JSON.stringify(s1.cards.map(c => c.days))}`);
ok('sections survive reload', s1.chips.length === 7 && !!s1.stored && s1.stored.secs.length === 6, `${s1.chips.length}/${s1.stored ? s1.stored.secs.length : 0}`);

// تصدير ثم رجوع
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); x && x.click(); }); await sleep(1500);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-x')][0]; x && x.click(); }); await sleep(1000);
const s2 = await readState();
ok('durations identical after opening/closing export', JSON.stringify(s2.cards.map(c => c.days)) === JSON.stringify(s1.cards.map(c => c.days)), JSON.stringify(s2.cards.map(c => c.days)));
await p.screenshot({ path: `/downloads/${T}.png` });
console.log('version', ver, 'pass', pass, 'fail', fail);
await b.close();
