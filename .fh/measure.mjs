import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || 'https://gadwal.web.app/';
const tag = process.argv[3] || 'live';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const rows = [];
for (const width of [390, 768, 1280]) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width, height: 900 });
    await p.goto(base + '?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(5000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3500);
    const res = await p.evaluate(() => {
        const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        const leaf = (root, sel) => [...root.querySelectorAll(sel)].filter((el) => el.children.length === 0 && (el.textContent || '').trim().length > 2);
        const g = document.querySelector('.boq-gantt');
        const ganttNames = g ? [...g.querySelectorAll('.boq-gname')].filter(clipped) : [];
        const ganttCells = g ? leaf(g, '*').filter(clipped) : [];
        const tables = [...document.querySelectorAll('.boq-table')];
        const cellTexts = tables.flatMap((t) => leaf(t, 'td, th, .boq-cell, span'));
        const tableClipped = cellTexts.filter(clipped);
        return {
            gantt: !!g, ganttNames: ganttNames.length, ganttCells: ganttCells.length,
            tables: tables.length, tableTexts: cellTexts.length, tableClipped: tableClipped.length,
            samples: tableClipped.slice(0, 6).map((el) => ({ t: (el.textContent || '').trim().slice(0, 34), sw: el.scrollWidth, cw: el.clientWidth, cls: String(el.className).slice(0, 24) })),
            theme: document.documentElement.getAttribute('data-boq-theme'),
        };
    });
    const target = res.gantt ? '.boq-gantt' : '.boq-table';
    await p.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: 'start' }), target);
    await W(400);
    await p.screenshot({ path: `/downloads/gf-${tag}-${width}.png` });
    rows.push({ width, ...res });
    await ctx.close();
}
console.log(JSON.stringify(rows));
await b.close();
