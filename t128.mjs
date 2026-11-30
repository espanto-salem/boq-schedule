import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = Number(process.env.W || 1280), H = Number(process.env.H || 900), T = process.env.TAG || 'cng', MOB = process.env.MOB === '1';
const FILE = process.env.FILE || '/downloads/cng_test-92198497.xlsx';
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H, isMobile: MOB, hasTouch: MOB, deviceScaleFactor: MOB ? 2 : 1 });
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
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile(FILE); await sleep(4500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(5000); }
await nav('الجدول'); await sleep(1200);

const readAll = async () => p.evaluate(() => {
    const kpiEnd = [...document.querySelectorAll('.boq-kpi')].find(k => /النهاية|الانتهاء/.test(k.innerText));
    const kpiDur = [...document.querySelectorAll('.boq-kpi')].find(k => /مدة المشروع/.test(k.innerText));
    const live = document.querySelector('.boq-proplive');
    const liveEnd = live ? (live.innerText.match(/النهاية:\s*([\d/]+)/) || [, ''])[1] : '';
    const cards = [...document.querySelectorAll('.boq-propcard')].map(c => {
        const t = (c.querySelector('b') || {}).textContent || '';
        const num = (c.querySelector('.boq-propnum') || {}).textContent || '';
        const endM = c.innerText.match(/النهاية:\s*([\d/]+)/);
        return { t: t.replace(/(المقترح|مطبَّق دلوقتي|مطبَّق)/g, '').trim(), days: num.replace(/\D/g, ''), end: endM ? endM[1] : '' };
    });
    const kpiEndTxt = kpiEnd ? kpiEnd.innerText.replace(/\s+/g, ' ') : '';
    const ym = kpiEndTxt.match(/(\d{1,2})\/(\d{1,2})\s+(\d{4})/);
    const dmy = ym ? { d: Number(ym[1]), m: Number(ym[2]), y: Number(ym[3]) } : null;
    const weekday = dmy ? new Date(dmy.y, dmy.m - 1, dmy.d).getDay() : null;
    return { kpiEndTxt, dmy, weekday, kpiDur: kpiDur ? kpiDur.innerText.replace(/\D/g, '') : '', liveEnd, cards };
});
const dateOf = (s) => (s.match(/\d{1,2}\/\d{1,2}/) || [''])[0];
const weekdayName = (n) => ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'][n] || '?';

const a0 = await readAll();
console.log('BASE', JSON.stringify(a0));
ok('base: card end == KPI end', dateOf(a0.cards[0].end) === dateOf(a0.kpiEndTxt), `${a0.cards[0].end} vs ${a0.kpiEndTxt}`);
ok('base: card days == KPI days', a0.cards[0].days === a0.kpiDur, `${a0.cards[0].days} vs ${a0.kpiDur}`);
ok('base: end date is a working day (not Fri/Sat)', a0.weekday !== null && a0.weekday !== 5 && a0.weekday !== 6, `${a0.kpiEndTxt} = ${weekdayName(a0.weekday)}`);

for (const name of ['الأسرع', 'المتوازن']) {
    await p.evaluate(n => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => new RegExp(n).test(c.textContent)); const bt = c && [...c.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); bt && bt.click(); }, name);
    await sleep(2300);
    const a = await readAll();
    const card = a.cards.find(c => new RegExp(name).test(c.t));
    ok(`${name}: card end == KPI end`, dateOf(card.end) === dateOf(a.kpiEndTxt), `${card.end} vs ${a.kpiEndTxt}`);
    ok(`${name}: card end == live end`, card.end === a.liveEnd, `${card.end} vs ${a.liveEnd}`);
    ok(`${name}: card days == KPI days`, card.days === a.kpiDur, `${card.days} vs ${a.kpiDur}`);
    ok(`${name}: end date is a working day (not Fri/Sat)`, a.weekday !== null && a.weekday !== 5 && a.weekday !== 6, `${a.kpiEndTxt} = ${weekdayName(a.weekday)}`);
    console.log('  ', name, JSON.stringify(card), '| KPI', a.kpiEndTxt, weekdayName(a.weekday));
}
await p.screenshot({ path: `/downloads/${T}-prop.png` });
await p.evaluate(() => { window.scrollTo(0, 0); }); await sleep(600);
await p.screenshot({ path: `/downloads/${T}-kpi.png` });
const ov = await p.evaluate(() => ({ vw: window.innerWidth, sw: document.documentElement.scrollWidth }));
ok('no page overflow', ov.sw <= ov.vw + 1, JSON.stringify(ov));
console.log('version', ver, 'pass', pass, 'fail', fail);
await b.close();
