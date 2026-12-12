import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1400);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1500);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2500);
const audit = async (label, file) => {
    const m = await p.evaluate(() => {
        const iw = innerWidth;
        const over = [];
        document.querySelectorAll('*').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) return;
            if (r.right > iw + 1.5 || r.left < -1.5) {
                const sc = getComputedStyle(el);
                if (sc.position === 'fixed' || sc.overflowX === 'auto' || sc.overflowX === 'scroll') return;
                over.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 60), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) });
            }
        });
        const small = [];
        document.querySelectorAll('button,a,input,select,textarea,[role=button]').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width < 2 || r.height < 2) return;
            if (r.height < 30 || r.width < 30) small.push({ t: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height) });
        });
        const clipped = [];
        document.querySelectorAll('*').forEach((el) => {
            if (el.children.length) return;
            const sc = getComputedStyle(el);
            if (sc.overflow === 'hidden' && el.scrollWidth > el.clientWidth + 2 && (el.textContent || '').trim()) clipped.push({ t: (el.textContent || '').trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
        });
        return { iw, sw: document.documentElement.scrollWidth, over: over.slice(0, 12), overCount: over.length, small: small.slice(0, 12), smallCount: small.length, clipped: clipped.slice(0, 8) };
    });
    await p.screenshot({ path: `/downloads/mobile/${file}.png`, fullPage: false });
    await p.screenshot({ path: `/downloads/mobile/${file}-full.png`, fullPage: true });
    return { label, ...m };
};
const out = [];
out.push(await audit('schedule', '10-schedule'));
// البنود
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'البنود')?.click(); });
await W(1600); out.push(await audit('items', '11-items'));
out.push({ label: 'items-labels', labels: await p.evaluate(() => [...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean).slice(0, 60)) });
// التحليل
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'التحليل')?.click(); });
await W(1800); out.push(await audit('analysis', '12-analysis'));
// المكتبة
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مكتبة المشاريع/.test(x.textContent || ''))?.click(); });
await W(1500); out.push(await audit('library', '13-library'));
console.log(JSON.stringify(out, null, 1));
await b.close();
