import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2];
const xml = process.argv[3];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const rows = [];
for (const width of [768, 1280]) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width, height: 950 });
    await p.goto(base + '?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(5000);
    // استيراد ملف الخصوص من غير أي حفظ
    const input = await p.$('input[type=file][accept=".xml,.xer"]');
    if (!input) { console.log(JSON.stringify({ width, error: 'no file input' })); await ctx.close(); continue; }
    await input.uploadFile(xml);
    await W(9000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4000);
    const res = await p.evaluate(() => {
        const g = document.querySelector('.boq-gantt');
        if (!g) return { gantt: false };
        const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        const cells = [...g.querySelectorAll('.boq-gbody .boq-glabel.is-item .boq-gname')];
        const withTitle = cells.filter((el) => (el.getAttribute('title') || '').trim().length > 0);
        const shortOnes = withTitle.filter((el) => (el.textContent || '').trim() !== (el.getAttribute('title') || '').trim());
        const clippedOnes = withTitle.filter(clipped);
        return { gantt: true, items: withTitle.length, short: shortOnes.length, full: withTitle.length - shortOnes.length, clipped: clippedOnes.length,
            sampleShort: shortOnes.slice(0, 4).map((el) => ({ shown: (el.textContent || '').trim().slice(0, 34), full: (el.getAttribute('title') || '').slice(0, 34) })) };
    });
    await p.evaluate(() => document.querySelector('.boq-gantt')?.scrollIntoView({ block: 'start' }));
    await W(400);
    await p.screenshot({ path: `/downloads/khosous-${width}.png` });
    rows.push({ width, ...res });
    await ctx.close();
}
console.log(JSON.stringify(rows));
await b.close();
