import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const W = Number(process.env.W || 1280), H = Number(process.env.H || 900), T = process.env.TAG || 'x', MOB = process.env.MOB === '1';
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
await nav('البنود');

// ---- 1) أقسام المقايسة
const chips = await p.evaluate(() => [...document.querySelectorAll('.boq-divbar button')].map(b => b.textContent.trim()));
console.log('CHIPS', JSON.stringify(chips));
ok('division bar visible', chips.length === 7, String(chips.length));
ok('fire division chip 6', chips.some(c => /مكافحة الحريق/.test(c) && /\(6\)/.test(c)));
const itemsAll = await p.evaluate(() => document.querySelectorAll('.boq-irow:not(.is-head)').length);
await p.evaluate(() => { const b = [...document.querySelectorAll('.boq-divbar button')].find(b => /مكافحة الحريق/.test(b.textContent)); b && b.click(); }); await sleep(1200);
const itemsFire = await p.evaluate(() => document.querySelectorAll('.boq-irow:not(.is-head)').length);
ok('items filtered to fire = 6', itemsFire === 6, `${itemsAll} -> ${itemsFire}`);
await p.screenshot({ path: `/downloads/${T}-div-items.png` });
await p.evaluate(() => { const b = [...document.querySelectorAll('.boq-divbar button')].find(b => /كل الأقسام/.test(b.textContent)); b && b.click(); }); await sleep(900);

// ---- 2) الجدول التفصيلي: القسم تحت اسم البند + الفلتر + سطر النهاية + سحب العمود
await nav('الجدول'); await sleep(1000);
await p.evaluate(() => { const d = document.getElementById('boq-detail-table'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } }); await sleep(1200);
const det = await p.evaluate(() => {
    const el = document.getElementById('boq-detail-table');
    const rows = [...el.querySelectorAll('.boq-tr:not(.boq-th)')];
    return { n: rows.length, sec: rows.filter(r => r.querySelector('.boq-dtsec')).length, end: el.querySelector('.boq-dtend') ? el.querySelector('.boq-dtend').innerText : '' };
});
console.log('DETAIL', JSON.stringify(det));
ok('detail rows 101 + division shown on each', det.n === 101 && det.sec === 101, `${det.n}/${det.sec}`);
ok('end line 101/101', /عرضنا كل 101 بند من 101/.test(det.end), det.end);
await p.evaluate(() => { const el = document.getElementById('boq-detail-table'); const b = [...el.querySelectorAll('.boq-divbar button')].find(b => /مكافحة الحريق/.test(b.textContent)); b && b.click(); }); await sleep(1000);
const detFire = await p.evaluate(() => { const el = document.getElementById('boq-detail-table'); return { n: el.querySelectorAll('.boq-tr:not(.boq-th)').length, end: el.querySelector('.boq-dtend').innerText }; });
ok('detail filtered fire = 6', detFire.n === 6 && /عرضنا كل 6 بند من 6/.test(detFire.end), JSON.stringify(detFire));
await p.screenshot({ path: `/downloads/${T}-div-detail.png` });
await p.evaluate(() => { const el = document.getElementById('boq-detail-table'); const b = [...el.querySelectorAll('.boq-divbar button')].find(b => /كل الأقسام/.test(b.textContent)); b && b.click(); }); await sleep(900);

// سحب عرض العمود
const nameW0 = await p.evaluate(() => Math.round(document.querySelector('.boq-tr.boq-th .is-name').getBoundingClientRect().width));
const handle = await p.$('#boq-detail-table .boq-coldrag');
const box = handle ? await handle.boundingBox() : null;
if (box) {
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down(); await sleep(120);
    for (let i = 1; i <= 6; i += 1) { await p.mouse.move(box.x + box.width / 2 - i * 40, box.y + box.height / 2); await sleep(60); }
    await p.mouse.up(); await sleep(900);
}
const nameW1 = await p.evaluate(() => Math.round(document.querySelector('.boq-tr.boq-th .is-name').getBoundingClientRect().width));
if (MOB) ok('column drag hidden on phone (cards layout)', nameW1 === nameW0, `${nameW0} -> ${nameW1}`);
else ok('drag widened item column', nameW1 > nameW0 + 100, `${nameW0} -> ${nameW1}`);
await p.screenshot({ path: `/downloads/${T}-coldrag.png` });

// ---- 3) بدائل الجدول: ثبات الأرقام والرجوع للرئيسي
const readProp = async () => p.evaluate(() => {
    const cards = [...document.querySelectorAll('.boq-propcard')];
    const kpi = [...document.querySelectorAll('.boq-kpi')].find(k => /مدة المشروع/.test(k.textContent));
    const kv = kpi ? (kpi.querySelector('.boq-kpi-value') || kpi).textContent.replace(/\D/g, '') : '';
    const live = document.querySelector('.boq-proplive') ? document.querySelector('.boq-proplive').innerText : '';
    return {
        kpi: kv, live,
        cards: cards.map(c => { const t = c.querySelector('b') ? c.querySelector('b').textContent.replace(/(المقترح|مطبَّق دلوقتي|مطبَّق)/g, '').trim() : ''; const num = c.querySelector('.boq-propnum') ? c.querySelector('.boq-propnum').textContent.replace(/\D/g, '') : ''; return { t, num }; }),
    };
});
const base0 = await readProp();
console.log('BASE', JSON.stringify(base0));
ok('3 alternative cards', base0.cards.length === 4, String(base0.cards.length));
const fastNum = base0.cards.find(c => /الأسرع/.test(c.t)).num;
const balNum = base0.cards.find(c => /المتوازن/.test(c.t)).num;
const safeNum = base0.cards.find(c => /أمان/.test(c.t)).num;
ok('alternatives have numbers', !!fastNum && !!balNum && !!safeNum, `${fastNum}/${balNum}/${safeNum}`);
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => /الأسرع/.test(c.textContent)); const b = [...c.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); b && b.click(); }); await sleep(2200);
const afterFast = await readProp();
ok('applied fast: KPI = fast duration', afterFast.kpi === fastNum, `${afterFast.kpi} vs ${fastNum}`);
ok('applied fast: live line says fast', /الأسرع/.test(afterFast.live), afterFast.live.slice(0, 60));
const fastNum2 = afterFast.cards.find(c => /الأسرع/.test(c.t)).num;
ok('fast card still shows same number', fastNum2 === fastNum, `${fastNum2} vs ${fastNum}`);
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => /المتوازن/.test(c.textContent)); const b = [...c.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); b && b.click(); }); await sleep(2200);
const afterBal = await readProp();
ok('switched to balanced freely: KPI = balanced duration', afterBal.kpi === balNum, `${afterBal.kpi} vs ${balNum}`);
ok('balanced card number unchanged after switching', afterBal.cards.find(c => /المتوازن/.test(c.t)).num === balNum);
ok('fast card number unchanged after switching', afterBal.cards.find(c => /الأسرع/.test(c.t)).num === fastNum);
await p.screenshot({ path: `/downloads/${T}-prop-balanced.png` });
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => /الأسرع/.test(c.textContent)); const b = [...c.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); b && b.click(); }); await sleep(2200);
const afterFast2 = await readProp();
ok('back to fast gives identical duration', afterFast2.kpi === fastNum, `${afterFast2.kpi} vs ${fastNum}`);
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-propcard')].find(c => /الجدول الرئيسي/.test(c.textContent)); const b = [...c.querySelectorAll('button')].find(b => /ارجع/.test(b.textContent)); b && b.click(); }); await sleep(2200);
const afterReset = await readProp();
ok('reset returns to original duration', afterReset.kpi === base0.cards[0].num, `${afterReset.kpi} vs ${base0.cards[0].num}`);
ok('live line says main schedule', /الرئيسي/.test(afterReset.live), afterReset.live.slice(0, 60));
await p.screenshot({ path: `/downloads/${T}-prop-reset.png` });

// ---- 4) اختيار بند بالبحث في سيناريو التأخير
const pickOpen = await p.evaluate(() => { const el = document.querySelector('.boq-pick'); if (!el) return false; const b = el.querySelector('.boq-pick-cur'); b && b.click(); return true; });
await sleep(700);
const search = await p.$('.boq-pick-panel input');
let opts = 0, optsAfter = 0;
if (search) {
    opts = await p.evaluate(() => document.querySelectorAll('.boq-pick-opt').length);
    await search.type('حريق');
    await sleep(800);
    optsAfter = await p.evaluate(() => document.querySelectorAll('.boq-pick-opt').length);
}
ok('item picker opens with list', pickOpen && opts > 3, `${opts}`);
ok('search narrows the item list', optsAfter > 0 && optsAfter < opts, `${opts} -> ${optsAfter}`);
await p.screenshot({ path: `/downloads/${T}-pick.png` });
if (search) {
    await p.evaluate(() => { const o = document.querySelector('.boq-pick-opt'); o && o.click(); }); await sleep(900);
}
const picked = await p.evaluate(() => { const el = document.querySelector('.boq-pick-cur b'); return el ? el.textContent.trim() : ''; });
ok('picked item shows in the control', /حريق|الكشف|لوحة|جرس|فلاشر|وحدة/.test(picked), picked);

const ov = await p.evaluate(() => ({ vw: window.innerWidth, sw: document.documentElement.scrollWidth }));
ok('no page overflow', ov.sw <= ov.vw + 1, JSON.stringify(ov));
console.log('pass', pass, 'fail', fail);
await b.close();
