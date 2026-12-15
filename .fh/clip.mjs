import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || 'https://gadwal.web.app/';
const tag = process.argv[3] || 'live';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [390, 768, 1280]) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 100)));
    await p.setViewport({ width, height: 900 });
    await p.goto(base + '?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(5000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3500);
    const res = await p.evaluate(() => {
        const clipped = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        const names = [...document.querySelectorAll('.boq-gantt .boq-gname, .boq-gantt .boq-gcode, .boq-gantt .boq-gnum')];
        const bad = names.filter(clipped);
        const samples = bad.slice(0, 8).map((el) => ({ cls: el.className, t: (el.textContent || '').trim().slice(0, 40), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }));
        const all = [...document.querySelectorAll('.boq-gantt *')].filter((el) => el.children.length === 0 && (el.textContent || '').trim().length > 2 && clipped(el));
        return { rows: document.querySelectorAll('.boq-gantt .boq-grow').length, nameCells: names.length, clippedNames: bad.length, clippedAny: all.length, samples, allSamples: all.slice(0, 8).map((el) => ({ cls: el.className, t: (el.textContent || '').trim().slice(0, 40) })), theme: document.documentElement.getAttribute('data-boq-theme'), font: getComputedStyle(document.body).fontFamily.slice(0, 60) };
    });
    const box = await p.evaluate(() => { const g = document.querySelector('.boq-gantt'); if (!g) return null; const r = g.getBoundingClientRect(); return { x: Math.max(0, Math.round(r.x)), y: Math.max(0, Math.round(r.y + window.scrollY)), width: Math.min(window.innerWidth, Math.round(r.width)), height: Math.min(1200, Math.round(r.height)) }; });
    await p.evaluate(() => document.querySelector('.boq-gantt')?.scrollIntoView({ block: 'start' }));
    await W(400);
    await p.screenshot({ path: `/downloads/gantt-${tag}-${width}.png` });
    console.log(JSON.stringify({ width, ...res, errs }));
    await ctx.close();
}
await b.close();
