import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com';
await p.type('input[type=email]', em);
await p.type('input[type=password]', crypto.randomBytes(9).toString('base64url'));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3800);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find((x) => /مشروع تجريبي/.test(x.textContent)); x && x.click(); });
await sleep(1600);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find((x) => /ابدأ المشروع/.test(x.textContent)); x && x.click(); });
await sleep(1500);
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('البنود')); if (es.length) es[es.length - 1].click(); });
await sleep(1200);
const inp = await p.$('input[type=file][accept*=xlsx]');
await inp.uploadFile('/downloads/file-99ce2ee3.xlsx');
await sleep(5500);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find((x) => /مشروع جديد/.test(x.textContent)); x && x.click(); }); await sleep(2500); }
// go to الجدول page
await p.evaluate(() => { const es = [...document.querySelectorAll('button,a')].filter((e) => e.textContent.trim().endsWith('الجدول')); if (es.length) es[es.length - 1].click(); });
await sleep(2000);
const g = await p.evaluate(() => {
    const sc = document.querySelector('.boq-gscroll');
    const inner = document.querySelector('.boq-ginner');
    const bars = [...document.querySelectorAll('.boq-bar')];
    const lastBar = bars.map((x) => x.getBoundingClientRect()).sort((a, c) => c.right - a.right)[0];
    const innerRect = inner.getBoundingClientRect();
    const track = document.querySelector('.boq-gtrack');
    const zoomLabel = document.querySelector('.boq-gzoom')?.textContent;
    return {
        scrollW: sc.scrollWidth, clientW: sc.clientWidth, innerW: Math.round(innerRect.width),
        lastBarRightVsInner: Math.round(lastBar.right - innerRect.left), innerRight: Math.round(innerRect.right - innerRect.left),
        trackW: Math.round(track.getBoundingClientRect().width), zoomLabel,
        barW: Math.round(bars[0].getBoundingClientRect().width),
    };
});
console.log('BEFORE', JSON.stringify(g));
// zoom in x4
for (let i = 0; i < 4; i++) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-gtool')].find((x) => /تكبير/.test(x.textContent)); x && x.click(); }); await sleep(300); }
const g2 = await p.evaluate(() => {
    const sc = document.querySelector('.boq-gscroll');
    const inner = document.querySelector('.boq-ginner');
    const bars = [...document.querySelectorAll('.boq-bar')];
    return { scrollW: sc.scrollWidth, clientW: sc.clientWidth, innerW: Math.round(inner.getBoundingClientRect().width), zoomLabel: document.querySelector('.boq-gzoom')?.textContent, barW: Math.round(bars[0].getBoundingClientRect().width) };
});
console.log('AFTER-ZOOMx4', JSON.stringify(g2));
// scroll to far right, check last bar reachability
const g3 = await p.evaluate(() => {
    const sc = document.querySelector('.boq-gscroll');
    sc.scrollLeft = 1e6;
    const inner = document.querySelector('.boq-ginner');
    const innerRect = inner.getBoundingClientRect();
    const bars = [...document.querySelectorAll('.boq-bar')];
    const lastBar = bars.map((x) => x.getBoundingClientRect()).sort((a, c) => c.right - a.right)[0];
    return { scrollLeft: Math.round(sc.scrollLeft), maxScroll: sc.scrollWidth - sc.clientWidth, lastBarRight: Math.round(lastBar.right), viewportRight: Math.round(sc.getBoundingClientRect().right), innerRight: Math.round(innerRect.right) };
});
console.log('AT-MAX-SCROLL', JSON.stringify(g3));
await p.screenshot({ path: '/downloads/g-right-desk.png' });
// coldrag handle size
const cd = await p.evaluate(() => { const h = document.querySelector('.boq-ghead .boq-coldrag'); if (!h) return null; const r = h.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
console.log('COLDRAG', JSON.stringify(cd));
// mobile
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await sleep(900);
const m = await p.evaluate(() => {
    const sc = document.querySelector('.boq-gscroll');
    if (!sc) return { gantt: false };
    sc.scrollLeft = 1e6;
    const inner = document.querySelector('.boq-ginner');
    const bars = [...document.querySelectorAll('.boq-bar')];
    const lastBar = bars.map((x) => x.getBoundingClientRect()).sort((a, c) => c.right - a.right)[0] || { right: 0 };
    return { gantt: true, scrollW: sc.scrollWidth, clientW: sc.clientWidth, scrollLeft: Math.round(sc.scrollLeft), lastBarRight: Math.round(lastBar.right), viewportRight: Math.round(sc.getBoundingClientRect().right) };
});
console.log('MOBILE', JSON.stringify(m));
await p.screenshot({ path: '/downloads/g-right-mob.png' });
await b.close();
console.log('DONE');
