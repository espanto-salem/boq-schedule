import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p.goto('https://gadwal.web.app/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(3500);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(4500);
await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(4000);
const out = await p.evaluate(() => {
    const counts = {};
    document.querySelectorAll('*').forEach((el) => {
        const cls = typeof el.className === 'string' ? el.className : '';
        cls.split(/\s+/).filter(Boolean).forEach((c) => { if (/^(boq-|gd-)/.test(c)) counts[c] = (counts[c] || 0) + 1; });
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 22);
    const body = document.body.innerText.slice(0, 400).replace(/\s+/g, ' ');
    return { top, body };
});
console.log(JSON.stringify(out));
await p.screenshot({ path: '/downloads/m390-live2.png' });
await b.close();
