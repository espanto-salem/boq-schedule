import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1400);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1400);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(1000);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2200);
const shot = async (sel, name) => {
    const el = await p.$(sel);
    if (!el) return { name, found: false };
    await p.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
    await W(500);
    await p.screenshot({ path: `/downloads/mobile/${name}.png` });
    const box = await el.boundingBox();
    return { name, found: true, box: box && { w: Math.round(box.width), h: Math.round(box.height) } };
};
const out = [];
// الجدول: الجانت
out.push(await shot('.boq-gscroll', '20-gantt'));
// تعديل العلاقات
const rel = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'تعديل العلاقات'); b?.click(); return !!b; });
await W(1600);
out.push({ relClicked: rel });
out.push(await shot('.boq-modal-back', '21-rel-editor'));
out.push({ relText: await p.evaluate(() => (document.querySelector('.boq-modal-back')?.innerText || '').slice(0, 500)) });
await p.keyboard.press('Escape'); await W(600);
// مراجعة العلاقات
const rev = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'مراجعة العلاقات'); b?.click(); return !!b; });
await W(1500);
out.push({ revClicked: rev });
out.push(await shot('.boq-modal-back', '22-rel-review'));
out.push({ revText: await p.evaluate(() => (document.querySelector('.boq-modal-back')?.innerText || '').slice(0, 400)) });
console.log(JSON.stringify(out, null, 1));
await b.close();
