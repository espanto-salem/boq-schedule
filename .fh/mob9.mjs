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
// قياس تداخل شريط التبويبات مع آخر المحتوى
const pad = await p.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    const tb = document.querySelector('.boq-tabbar');
    const tbR = tb?.getBoundingClientRect();
    const main = document.querySelector('main') || document.body;
    return { tabbar: tbR && { h: Math.round(tbR.height), top: Math.round(tbR.top) }, scrollH: document.body.scrollHeight, innerH: innerHeight, mainPadBottom: getComputedStyle(main).paddingBottom, bodyPadBottom: getComputedStyle(document.body).paddingBottom, cls: tb?.className };
});
// افتح خيارات المشروع ثم مكتبة المشاريع
await p.evaluate(() => { window.scrollTo(0, 0); [...document.querySelectorAll('button')].find((x) => /خيارات المشروع/.test(x.textContent || ''))?.click(); });
await W(800);
const menu = await p.evaluate(() => ({ items: [...document.querySelectorAll('button,a,label')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 30) }));
await p.screenshot({ path: '/downloads/mobile/40-projectmenu.png' });
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'مكتبة المشاريع')?.click(); });
await W(1200);
await p.screenshot({ path: '/downloads/mobile/41-library.png' });
const lib = await p.evaluate(() => {
    const dlg = [...document.querySelectorAll('*')].find((el) => { const s = getComputedStyle(el); return (s.position === 'fixed') && el.getBoundingClientRect().height > 200; });
    const r = dlg?.getBoundingClientRect();
    return { dlgCls: dlg?.className?.toString().slice(0, 50) || null, box: r && { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), t: Math.round(r.top) }, text: (dlg?.innerText || '').slice(0, 300) };
});
console.log(JSON.stringify({ pad, menu, lib }, null, 1));
await b.close();
