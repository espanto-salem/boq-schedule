import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const errs = [];
const p = await b.newPage();
p.on('pageerror', (e) => errs.push('M ' + String(e).slice(0, 160)));
p.on('console', (m) => { if (m.type() === 'error') errs.push('M CONSOLE ' + m.text().slice(0, 140)); });
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
const pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em);
await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1600);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1500);
// import his second station file
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1200);
const inp = await p.$('input[type=file][accept*=xlsx]');
if (!inp) { console.log('FILE-INPUT MISSING'); await b.close(); process.exit(1); }
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5000);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
// poll the total KPI until estimates settle
const readTotal = () => p.evaluate(() => { const m = document.body.innerText.replace(/[\u0660-\u0669]/g, (d) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]).match(/إجمالي التكلفة[^\d]*([\d,]+)/); return m ? m[1] : ''; });
let total = '';
for (let i = 0; i < 16; i++) { await sleep(10000); const t = await readTotal(); if (t && t !== total) { console.log('TOTAL-TICK', (i + 1) * 10 + 's', t); total = t; } if (total === '12,700,150') break; }
console.log('TOTAL-AFTER-IMPORT', total, '(expected 12,700,150 once the estimate lands)');
// cable item rate + badge
const cable = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('.boq-irow, .boq-row')];
    const r = rows.find((x) => /كابل تليفون/.test(x.textContent));
    return r ? r.textContent.replace(/\s+/g, ' ').slice(0, 220) : 'NOT-VISIBLE-HERE';
});
console.log('CABLE-ITEM', cable);
// items page: long name fully visible?
const longName = await p.evaluate(() => {
    const cells = [...document.querySelectorAll('.boq-icell.is-name b, .boq-rn')];
    let best = null;
    for (const c of cells) { const t = c.textContent; if (!best || t.length > best.t.length) best = { t, h: c.getBoundingClientRect().height, ws: getComputedStyle(c).whiteSpace }; }
    return best ? { len: best.t.length, height: Math.round(best.h), ws: best.ws, tail: best.t.slice(-12), hasEllipsis: best.t.includes('…') } : null;
});
console.log('LONGNAME-MOBILE', JSON.stringify(longName));
await p.screenshot({ path: '/downloads/ui-items-mobile.png' });
// mobile gantt: fullscreen button + coldrag visible?
await p.evaluate(() => { const es = [...document.querySelectorAll('.boq-tabbar button, .boq-tabs button')].filter((e) => e.textContent.trim() === 'الجدول'); if (es.length) es[es.length - 1].click(); });
await sleep(1400);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-pill')].find((e) => e.textContent.trim() === 'جانت'); x && x.click(); });
await sleep(1500);
const gMob = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('.boq-gtool')].find((x) => /ملء الشاشة/.test(x.textContent));
    const drag = document.querySelector('.boq-ghead .boq-coldrag');
    return { fullBtn: btn ? btn.textContent.trim() : 'MISSING', dragVisible: drag ? getComputedStyle(drag).display : 'MISSING' };
});
console.log('GANTT-MOBILE', JSON.stringify(gMob));
// mobile fullscreen toggle
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => x.textContent.trim() === 'ملء الشاشة'); x && x.click(); });
await sleep(900);
const fullMob = await p.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? { isFull: g.classList.contains('is-full'), exitBtn: [...document.querySelectorAll('.boq-gtool')].some((x) => /إغلاق ملء الشاشة/.test(x.textContent)) } : 'NO-GANTT'; });
console.log('FULLSCREEN-MOBILE', JSON.stringify(fullMob));
await p.screenshot({ path: '/downloads/ui-gantt-full-mobile.png' });
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => /إغلاق ملء الشاشة/.test(x.textContent)); x && x.click(); });
await sleep(600);

// ---- desktop 1280 ----
const p2 = await b.newPage();
p2.on('pageerror', (e) => errs.push('D ' + String(e).slice(0, 160)));
p2.on('console', (m) => { if (m.type() === 'error') errs.push('D CONSOLE ' + m.text().slice(0, 140)); });
await p2.setViewport({ width: 1280, height: 860 });
await p2.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await sleep(3000);
// items table drag (desktop)
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-side a, .boq-side button, .boq-tabbar button, .boq-tabs button')].filter((e) => /البنود/.test(e.textContent)); if (es.length) es[es.length - 1].click(); });
await sleep(1400);
const colsBefore = await p2.evaluate(() => (document.querySelector('.boq-irow') || {}).style?.gridTemplateColumns || '');
const dragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-irow.is-head .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (dragBox) {
    await p2.mouse.move(dragBox.x, dragBox.y);
    await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(dragBox.x - i * 18, dragBox.y);
    await p2.mouse.up();
    await sleep(400);
}
const colsAfter = await p2.evaluate(() => (document.querySelector('.boq-irow') || {}).style?.gridTemplateColumns || '');
console.log('ITEMS-DRAG', JSON.stringify({ before: colsBefore, after: colsAfter }));
// gantt desktop: fullscreen + name col drag
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-side a, .boq-side button, .boq-tabbar button, .boq-tabs button')].filter((e) => e.textContent.trim() === 'الجدول'); if (es.length) es[es.length - 1].click(); });
await sleep(1400);
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-pill')].find((e) => e.textContent.trim() === 'جانت'); x && x.click(); });
await sleep(1600);
const gDragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-ghead .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (gDragBox) {
    await p2.mouse.move(gDragBox.x, gDragBox.y);
    await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(gDragBox.x - i * 22, gDragBox.y);
    await p2.mouse.up();
    await sleep(400);
}
const gName = await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? g.style.getPropertyValue('--boq-name') : 'NO-GANTT'; });
console.log('GANTT-NAME-AFTER-DRAG', gName, '(expected ~370px)');
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => x.textContent.trim() === 'ملء الشاشة'); x && x.click(); });
await sleep(1000);
const fullDesk = await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? { isFull: g.classList.contains('is-full'), pos: getComputedStyle(g).position } : 'NO-GANTT'; });
console.log('FULLSCREEN-DESKTOP', JSON.stringify(fullDesk));
await p2.screenshot({ path: '/downloads/ui-gantt-full-desk.png' });
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => /إغلاق ملء الشاشة/.test(x.textContent)); x && x.click(); });
await sleep(700);
const afterExit = await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? !g.classList.contains('is-full') : 'NO-GANTT'; });
console.log('FULLSCREEN-EXIT-OK', afterExit);
// export xlsx and verify full names
fs.rmSync('/downloads/dl', { recursive: true, force: true }); fs.mkdirSync('/downloads/dl', { recursive: true });
const cdp = await p2.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads/dl' });
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تصدير تقرير/.test(x.textContent)); x && x.click(); });
await sleep(1200);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تنزيل Excel/.test(x.textContent)); x && x.click(); });
let got = '';
for (let i = 0; i < 24; i++) { await sleep(2500); const f = fs.readdirSync('/downloads/dl').filter((x) => x.endsWith('.xlsx')); if (f.length) { got = '/downloads/dl/' + f[0]; break; } }
console.log('EXPORT-FILE', got || 'NONE');
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
console.log('DONE');
