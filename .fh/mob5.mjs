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
const cls = await p.evaluate(() => [...new Set([...document.querySelectorAll('[class]')].map((e) => e.className.toString()).filter((c) => /g(antt|scroll|row|track|head)|gscroll/.test(c)))].slice(0, 20));
const rel = await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'تعديل العلاقات')?.click(); return true; });
await W(1800);
const overlay = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach((el) => {
        const s = getComputedStyle(el);
        if (s.position === 'fixed' && s.display !== 'none' && el.getBoundingClientRect().height > 100) out.push({ cls: el.className.toString().slice(0, 60), z: s.zIndex, h: Math.round(el.getBoundingClientRect().height), txt: (el.innerText || '').slice(0, 120).replace(/\n/g, ' | ') });
    });
    return out.slice(0, 6);
});
await p.screenshot({ path: '/downloads/mobile/23-rel-click.png' });
console.log(JSON.stringify({ cls, rel, overlay }, null, 1));
await b.close();
