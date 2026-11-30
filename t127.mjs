import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = Number(process.env.W || 1280), H = Number(process.env.H || 900), T = process.env.TAG || 'dt', MOB = process.env.MOB === '1';
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H, isMobile: MOB, hasTouch: MOB, deviceScaleFactor: MOB ? 2 : 1 });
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
await nav('الجدول'); await sleep(1200);

const readAll = async () => p.evaluate(() => {
    const kpiTexts = [...document.querySelectorAll('.boq-kpi')].map(k => k.innerText.replace(/\s+/g, ' ').trim());
    const kpiEnd = [...document.querySelectorAll('.boq-kpi')].find(k => /النهاية|الانتهاء/.test(k.innerText));
    const kpiDur = [...document.querySelectorAll('.boq-kpi')].find(k => /مدة المشروع/.test(k.textContent));
    const live = document.querySelector('.boq-proplive');
    const liveEnd = live ? (live.innerText.match(/النهاية:\s*([\d/]+)/) || [, ''])[1] : '';
    const cards = [...document.querySelectorAll('.boq-propcard')].map(c => {
        const t = (c.querySelector('b') || {}).textContent || '';
        const num = (c.querySelector('.boq-propnum') || {}).textContent || '';
        const endM = c.innerText.match(/النهاية:\s*([\d/]+)/);
        return { t: t.replace(/(المقترح|مطبَّق دلوقتي|مطبَّق)/g, '').trim(), days: num.replace(/\D/g, ''), end: endM ? endM[1] : '' };
    });
    return {
        kpiTexts,
        kpiEnd: kpiEnd ? kpiEnd.innerText.replace(/\s+/g, ' ').trim() : '',
        kpiDur: kpiDur ? kpiDur.innerText.replace(/\D/g, '') : '',
        liveEnd, cards,
    };
});
const dateOf = (s) => (s.match(/\d{1,2}\/\d{1,2}/) || [''])[0];

const a0 = await readAll();
console.log('A0', JSON.stringify(a0));
ok('base card end == KPI end', dateOf(a0.cards[0].end) === dateOf(a0.kpiEnd), `${a0.cards[0].end} vs ${a0.kpiEnd}`);
ok('base card end == live end', a0.cards[0].end === a0.liveEnd, `${a0.cards[0].end} vs ${a0.liveEnd}`);

// تطبيق كل بديل والتأكد إن تاريخ نهايته = كارت = KPI = السطر
for (const name of ['الأسرع', 'المتوازن']) {
    await p.evaluate(n => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => new RegExp(n).test(c.textContent)); const bt = c && [...c.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); bt && bt.click(); }, name);
    await sleep(2200);
    const a = await readAll();
    const card = a.cards.find(c => new RegExp(name).test(c.t));
    ok(`${name}: card end == live end`, card.end === a.liveEnd, `${card.end} vs ${a.liveEnd}`);
    ok(`${name}: card end == KPI end`, dateOf(card.end) === dateOf(a.kpiEnd), `${card.end} vs ${a.kpiEnd}`);
    ok(`${name}: card days == KPI days`, card.days === a.kpiDur, `${card.days} vs ${a.kpiDur}`);
    console.log('  ', name, JSON.stringify(card), 'KPI', a.kpiEnd);
}
await p.screenshot({ path: `/downloads/${T}-prop.png` });

// الرجوع للأصلي
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => /الجدول الرئيسي/.test(c.textContent)); const bt = c && [...c.querySelectorAll('button')].find(b => /ارجع/.test(b.textContent)); bt && bt.click(); }); await sleep(2200);
const aR = await readAll();
ok('reset: live end == base card end', aR.liveEnd === aR.cards[0].end, `${aR.liveEnd} vs ${aR.cards[0].end}`);
ok('reset: KPI end == base card end', dateOf(aR.kpiEnd) === dateOf(aR.cards[0].end), `${aR.kpiEnd} vs ${aR.cards[0].end}`);

// الجانت: آخر يوم في الشريط الزمني
const gantt = await p.evaluate(() => {
    const ticks = [...document.querySelectorAll('.boq-gtick, .boq-ghead span, .boq-gdays span')].map(e => e.textContent.trim()).filter(t => /\d{1,2}\/\d{1,2}/.test(t));
    return ticks.slice(-3);
});
console.log('GANTT_TICKS', JSON.stringify(gantt));

// معاينة الطباعة (نفس محتوى PDF/Excel) — تاريخ الانتهاء
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); x && x.click(); }); await sleep(1500);
const opened = await p.evaluate(() => {
    const x = [...document.querySelectorAll('button')].find(b => /معاينة للطباعة/.test(b.textContent));
    if (!x) return false; x.click(); return true;
});
await sleep(2200);
const printEnd = await p.evaluate(() => {
    const el = document.querySelector('.boq-print') || document.body;
    const t = el.innerText || '';
    const m = t.match(/تاريخ الانتهاء[^\d]{0,20}(\d{1,2}\/\d{1,2}\/\d{2,4})/) || t.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
    return m ? m[1] : '';
});
console.log('PRINT_END', printEnd, 'opened', opened);
if (printEnd) ok('print/export end matches base card', printEnd.startsWith(aR.cards[0].end), `${printEnd} vs ${aR.cards[0].end}`);

// حجم خانة البحث في اختيار البند
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /اقفل|×/.test(b.textContent) && b.className.includes('boq-x')); x && x.click(); }); await sleep(800);
await p.evaluate(() => { const el = document.getElementById('boq-s2'); if (el) el.scrollIntoView({ block: 'start' }); }); await sleep(600);
await p.evaluate(() => { const el = document.querySelector('.boq-pick-cur'); el && el.click(); }); await sleep(900);
const box = await p.evaluate(() => { const i = document.querySelector('.boq-pick-panel input'); if (!i) return null; const r = i.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), lines: Math.round(r.height / parseFloat(getComputedStyle(i).fontSize)) }; });
console.log('PICK_INPUT', JSON.stringify(box));
ok('picker search is a compact single line', !!box && box.h <= 52, JSON.stringify(box));
await p.screenshot({ path: `/downloads/${T}-pick.png` });
const ov = await p.evaluate(() => ({ vw: window.innerWidth, sw: document.documentElement.scrollWidth }));
ok('no page overflow', ov.sw <= ov.vw + 1, JSON.stringify(ov));
console.log('pass', pass, 'fail', fail);
await b.close();
