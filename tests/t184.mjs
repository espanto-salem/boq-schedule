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
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1200);
const inp = await p.$('input[type=file][accept*=xlsx]');
if (!inp) { console.log('FILE-INPUT MISSING'); await b.close(); process.exit(1); }
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5000);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
const readTotal = () => p.evaluate(() => { const m = document.body.innerText.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/إجمالي التكلفة[^\d]*([\d,]+)/); return m ? m[1] : ''; });
console.log('TOTAL-BASE', await readTotal(), '(expected 12,697,400 = file)');
// mobile gantt
await p.evaluate(() => { const es = [...document.querySelectorAll('.boq-tabbar button')].filter((e) => e.textContent.trim().endsWith('الجدول')); if (es.length) es[es.length - 1].click(); });
await sleep(1500);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-pill')].find((e) => e.textContent.trim() === 'جانت'); x && x.click(); });
await sleep(1500);
const gMob = await p.evaluate(() => {
    const btn = [...document.querySelectorAll('.boq-gtool')].find((x) => /ملء الشاشة/.test(x.textContent));
    const drag = document.querySelector('.boq-ghead .boq-coldrag');
    return { hasGantt: !!document.querySelector('.boq-gantt'), fullBtn: btn ? btn.textContent.trim() : 'MISSING', dragDisplay: drag ? getComputedStyle(drag).display : 'MISSING' };
});
console.log('GANTT-MOBILE', JSON.stringify(gMob));
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => x.textContent.trim() === 'ملء الشاشة'); x && x.click(); });
await sleep(900);
const fullMob = await p.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? { isFull: g.classList.contains('is-full'), pos: getComputedStyle(g).position, exitBtn: [...document.querySelectorAll('.boq-gtool')].some((x) => /إغلاق ملء الشاشة/.test(x.textContent)) } : 'NO-GANTT'; });
console.log('FULLSCREEN-MOBILE', JSON.stringify(fullMob));
await p.screenshot({ path: '/downloads/ui-gantt-full-mobile.png' });
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => /إغلاق ملء الشاشة/.test(x.textContent)); x && x.click(); });
await sleep(600);
console.log('FULLSCREEN-MOBILE-EXIT', await p.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? !g.classList.contains('is-full') : 'NO-GANTT'; }));

// ---- desktop 1280 ----
const p2 = await b.newPage();
p2.on('pageerror', (e) => errs.push('D ' + String(e).slice(0, 160)));
p2.on('console', (m) => { if (m.type() === 'error') errs.push('D CONSOLE ' + m.text().slice(0, 140)); });
p2.on('dialog', (d) => { void d.accept(); });
await p2.setViewport({ width: 1280, height: 860 });
await p2.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
await sleep(3000);
const goMenu = (label) => p2.evaluate((lb) => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes(lb)); if (es.length) { es[0].click(); return true; } return false; }, label);
console.log('NAV-ITEMS', await goMenu('البنود'));
await sleep(1400);
const colsBefore = await p2.evaluate(() => (document.querySelector('.boq-irow') || { style: {} }).style.gridTemplateColumns || 'NONE');
const dragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-irow.is-head .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (dragBox) {
    await p2.mouse.move(dragBox.x, dragBox.y); await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(dragBox.x - i * 18, dragBox.y);
    await p2.mouse.up(); await sleep(400);
}
const colsAfter = await p2.evaluate(() => (document.querySelector('.boq-irow') || { style: {} }).style.gridTemplateColumns || 'NONE');
console.log('ITEMS-DRAG', JSON.stringify({ before: colsBefore, after: colsAfter }));
console.log('NAV-SCHED', await goMenu('الجدول'));
await sleep(1400);
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-pill')].find((e) => e.textContent.trim() === 'جانت'); x && x.click(); });
await sleep(1600);
const gDragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-ghead .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (gDragBox) {
    await p2.mouse.move(gDragBox.x, gDragBox.y); await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(gDragBox.x - i * 22, gDragBox.y);
    await p2.mouse.up(); await sleep(400);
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
console.log('FULLSCREEN-EXIT-OK', await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? !g.classList.contains('is-full') : 'NO-GANTT'; }));
// export xlsx
fs.rmSync('/downloads/dl', { recursive: true, force: true }); fs.mkdirSync('/downloads/dl', { recursive: true });
const cdp = await p2.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/downloads/dl' });
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تصدير تقرير/.test(x.textContent) && x.offsetParent); x && x.click(); });
await sleep(1500);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /تنزيل Excel/.test(x.textContent)); x && x.click(); });
let got = '';
for (let i = 0; i < 24; i++) { await sleep(2500); const f = fs.readdirSync('/downloads/dl').filter((x) => x.endsWith('.xlsx')); if (f.length) { got = '/downloads/dl/' + f[0]; break; } }
if (!got) console.log('EXPORT-MSG', await p2.evaluate(() => { const m = document.querySelector('.boq-export-msg, .boq-modal'); return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 220) : 'no-modal'; }));
console.log('EXPORT-FILE', got || 'NONE');
// AI price estimate for the missing-rate cable item
console.log('NAV-COST', await goMenu('التكلفة'));
await sleep(1500);
const clicked = await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /قدّر الأسعار الناقصة/.test(x.textContent) && !x.disabled); if (x) { x.click(); return true; } return false; });
console.log('AI-PRICE-CLICKED', clicked);
let total2 = '';
for (let i = 0; i < 13; i++) { await sleep(10000); const t = await p2.evaluate(() => { const m = document.body.innerText.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/إجمالي التكلفة[^\d]*([\d,]+)/); return m ? m[1] : ''; }); if (t && t !== total2) { console.log('COST-TICK', (i + 1) * 10 + 's', t); total2 = t; } if (total2 === '12,700,150') break; }
console.log('TOTAL-AFTER-AI', total2, '(his screenshot: 12,700,150)');
const cable = await p2.evaluate(() => {
    const rows = [...document.querySelectorAll('.boq-row')];
    const r = rows.find((x) => /كابل تليفون/.test(x.textContent));
    if (!r) return 'NOT-FOUND';
    const inp = r.querySelector('input');
    return { rate: inp ? inp.value : '?', badge: /تقديري/.test(r.textContent) ? 'تقديري' : 'none' };
});
console.log('CABLE-AFTER-AI', JSON.stringify(cable));
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
console.log('DONE');
