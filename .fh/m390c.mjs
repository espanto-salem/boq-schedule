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
    const rows = [...document.querySelectorAll('.boq-tr')];
    const inRow = (re) => rows.filter((r) => r.querySelector(re)).length;
    const bars = inRow('[class*="bar"], [class*="pill"], [class*="day"]');
    const scrollers = [...document.querySelectorAll('*')].filter((el) => el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 100).map((el) => String(el.className).slice(0, 30)).slice(0, 5);
    return {
        rows: rows.length,
        rowsWithBar: bars,
        axisDayCells: document.querySelectorAll('.boq-dayn').length,
        svgLinks: document.querySelectorAll('.boq-links polyline, .boq-links path, svg polyline').length,
        zoomButtons: [...document.querySelectorAll('button')].filter((x) => /تكبير|تصغير/.test(x.getAttribute('aria-label') || '')).length,
        horizontalScrollers: scrollers,
        relationPanel: [...document.querySelectorAll('button')].some((x) => /كل الأسهم/.test(x.textContent || '')),
        hint: (document.body.innerText.match(/اسحب الجدول[^\n]{0,40}/) || [null])[0],
    };
});
console.log(JSON.stringify(out));
await b.close();
