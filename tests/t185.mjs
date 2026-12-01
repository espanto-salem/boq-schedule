import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import fs from 'node:fs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const errs = [];
const p2 = await b.newPage();
p2.on('pageerror', (e) => errs.push('D ' + String(e).slice(0, 160)));
p2.on('console', (m) => { if (m.type() === 'error') errs.push('D CONSOLE ' + m.text().slice(0, 140)); });
p2.on('dialog', (d) => { void d.accept(); });
await p2.setViewport({ width: 1280, height: 860 });
await p2.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
const pw = crypto.randomBytes(9).toString('base64url');
await p2.type('input[type=email]', em);
await p2.type('input[type=password]', pw);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3800);
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1600);
await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1500);
console.log('MENU', await p2.evaluate(() => [...document.querySelectorAll('.boq-menu button')].map((x) => x.textContent.trim()).join('|')));
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes('البنود')); if (es.length) es[0].click(); });
await sleep(1200);
const inp = await p2.$('input[type=file][accept*=xlsx]');
if (!inp) { console.log('FILE-INPUT MISSING'); await b.close(); process.exit(1); }
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5000);
if (await p2.$('.boq-imp')) { await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
const readTotal = () => p2.evaluate(() => { const m = document.body.innerText.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/إجمالي التكلفة[^\d]*([\d,]+)/); return m ? m[1] : ''; });
console.log('TOTAL-BASE', await readTotal(), '(expected 12,697,400)');
// items table drag
const colsBefore = await p2.evaluate(() => (document.querySelector('.boq-irow') || { style: {} }).style.gridTemplateColumns || 'NONE');
const dragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-irow.is-head .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (dragBox) {
    await p2.mouse.move(dragBox.x, dragBox.y); await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(dragBox.x - i * 18, dragBox.y);
    await p2.mouse.up(); await sleep(400);
}
const colsAfter = await p2.evaluate(() => (document.querySelector('.boq-irow') || { style: {} }).style.gridTemplateColumns || 'NONE');
console.log('ITEMS-DRAG', JSON.stringify({ before: colsBefore, after: colsAfter }));
// long name on desktop items table
const longName = await p2.evaluate(() => {
    const cells = [...document.querySelectorAll('.boq-icell.is-name b')];
    let best = null;
    for (const c of cells) { const t = c.textContent; if (!best || t.length > best.t.length) best = { t, h: c.getBoundingClientRect().height }; }
    return best ? { len: best.t.length, height: Math.round(best.h), hasEllipsis: best.t.includes('…') } : null;
});
console.log('LONGNAME-DESK', JSON.stringify(longName));
// gantt
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes('الجدول')); if (es.length) es[0].click(); });
await sleep(1400);
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-pill')].find((e) => e.textContent.trim() === 'جانت'); x && x.click(); });
await sleep(1600);
const gDragBox = await p2.evaluate(() => { const d = document.querySelector('.boq-ghead .boq-coldrag'); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
if (gDragBox) {
    await p2.mouse.move(gDragBox.x, gDragBox.y); await p2.mouse.down();
    for (let i = 1; i <= 10; i++) await p2.mouse.move(gDragBox.x - i * 22, gDragBox.y);
    await p2.mouse.up(); await sleep(400);
}
console.log('GANTT-NAME-AFTER-DRAG', await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? g.style.getPropertyValue('--boq-name') : 'NO-GANTT'; }), '(expected ~370px)');
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => x.textContent.trim() === 'ملء الشاشة'); x && x.click(); });
await sleep(1000);
console.log('FULLSCREEN-DESKTOP', await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? JSON.stringify({ isFull: g.classList.contains('is-full'), pos: getComputedStyle(g).position }) : 'NO-GANTT'; }));
await p2.screenshot({ path: '/downloads/ui-gantt-full-desk.png' });
await p2.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => /إغلاق ملء الشاشة/.test(x.textContent)); x && x.click(); });
await sleep(700);
console.log('FULLSCREEN-EXIT-OK', await p2.evaluate(() => { const g = document.querySelector('.boq-gantt'); return g ? !g.classList.contains('is-full') : 'NO-GANTT'; }));
// export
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
// AI price estimate
await p2.evaluate(() => { const es = [...document.querySelectorAll('.boq-menu button')].filter((e) => e.textContent.includes('التكلفة')); if (es.length) es[0].click(); });
await sleep(1500);
console.log('AI-PRICE-CLICKED', await p2.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /قدّر الأسعار الناقصة/.test(x.textContent) && !x.disabled); if (x) { x.click(); return true; } return false; }));
let total2 = '';
for (let i = 0; i < 13; i++) { await sleep(10000); const t = await readTotal(); if (t && t !== total2) { console.log('COST-TICK', (i + 1) * 10 + 's', t); total2 = t; } if (total2 === '12,700,150') break; }
console.log('TOTAL-AFTER-AI', total2, '(his screenshot: 12,700,150)');
console.log('CABLE-AFTER-AI', await p2.evaluate(() => {
    const r = [...document.querySelectorAll('.boq-row')].find((x) => /كابل تليفون/.test(x.textContent));
    if (!r) return 'NOT-FOUND';
    const inp = r.querySelector('input');
    return JSON.stringify({ rate: inp ? inp.value : '?', badge: /تقديري/.test(r.textContent) ? 'تقديري' : 'none' });
}));
console.log('PAGEERRS', JSON.stringify(errs.slice(0, 6)));
await b.close();
console.log('DONE');
