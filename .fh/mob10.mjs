import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
const openDemo = async () => {
    await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
    await W(1300);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(1300);
    await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
    await W(900);
    await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
    await W(2000);
};
await openDemo();
// مراجعة العلاقات
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'مراجعة العلاقات')?.click(); });
await W(1200);
await p.evaluate(() => { const el = [...document.querySelectorAll('.boq-callout, [class*=callout]')].find((e) => /مراجعة العلاقات المقترحة/.test(e.textContent || '')); el?.scrollIntoView({ block: 'start' }); });
await W(700);
await p.screenshot({ path: '/downloads/mobile/50-review.png' });
const rev = await p.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find((e) => /مراجعة العلاقات المقترحة/.test(e.textContent || '') && e.children.length < 30);
    const r = el?.getBoundingClientRect();
    const sw = document.documentElement.scrollWidth;
    return { box: r && { w: Math.round(r.width), h: Math.round(r.height) }, sw, iw: innerWidth, text: (el?.innerText || '').slice(0, 400) };
});
// جدول البنود
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'البنود')?.click(); });
await W(1500);
await p.evaluate(() => { const t = document.querySelector('.boq-table-wrap, table'); t?.scrollIntoView({ block: 'start' }); });
await W(700);
await p.screenshot({ path: '/downloads/mobile/51-items-table.png' });
const tbl = await p.evaluate(() => {
    const t = document.querySelector('table');
    const r = t?.getBoundingClientRect();
    const wrap = document.querySelector('.boq-table-wrap');
    const wr = wrap?.getBoundingClientRect();
    return { table: r && { w: Math.round(r.width), h: Math.round(r.height) }, wrap: wr && { w: Math.round(wr.width), h: Math.round(wr.height), ow: getComputedStyle(wrap).overflowX }, sw: document.documentElement.scrollWidth, iw: innerWidth };
});
console.log(JSON.stringify({ rev, tbl }, null, 1));
await b.close();
