import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2000);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'البنود')?.click(); });
await W(1600);
const probe = await p.evaluate(() => {
    const el = [...document.querySelectorAll('*')].find((e) => !e.children.length && (e.textContent || '').trim() === 'C01');
    const chain = [];
    let n = el;
    for (let i = 0; i < 6 && n; i += 1) { chain.push({ tag: n.tagName.toLowerCase(), cls: n.className?.toString().slice(0, 50) }); n = n.parentElement; }
    const row = el?.closest('[class*=row], tr, li');
    const r = row?.getBoundingClientRect();
    return { chain, rowBox: r && { w: Math.round(r.width), h: Math.round(r.height) }, rowCls: row?.className?.toString().slice(0, 60) };
});
if (await p.$('.boq-items, .boq-itemrow, [class*=irow]')) {
    await p.evaluate(() => document.querySelector('.boq-items, .boq-itemrow, [class*=irow]')?.scrollIntoView({ block: 'start' }));
    await W(600);
}
await p.screenshot({ path: '/downloads/mobile/52-items-rows.png' });
console.log(JSON.stringify(probe, null, 1));
await b.close();
