import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || 'http://127.0.0.1:8804/';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const out = [];
for (const width of [390, 768, 1280]) {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width, height: 900 });
    await p.goto(base + '?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(5000);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3000);
    const res = await p.evaluate(() => {
        const g = document.querySelector('.boq-gantt');
        if (!g) return { gantt: false, tables: document.querySelectorAll('.boq-table').length };
        const cells = [...g.querySelectorAll('.boq-gbody .boq-gname')];
        const shortOnes = cells.filter((el) => (el.textContent || '').trim() !== (el.getAttribute('title') || '').trim());
        const head = g.querySelector('.boq-glabel.is-head');
        const headKids = head ? [...head.children].map((el) => ({ cls: String(el.className).slice(0, 22), col: el.style.gridColumn, x: Math.round(el.getBoundingClientRect().x), w: Math.round(el.getBoundingClientRect().width) })) : [];
        const labelBox = head ? Math.round(head.getBoundingClientRect().x) : 0;
        return { gantt: true, namewAttr: g.getAttribute('data-namew'), shortList: shortOnes.map((el) => ({ shown: (el.textContent || '').trim().slice(0, 30), full: (el.getAttribute('title') || '').slice(0, 40), w: Math.round(el.getBoundingClientRect().width) })).slice(0, 10), total: cells.length, short: shortOnes.length, full: cells.length - shortOnes.length, labelBox, headKids: headKids.slice(0, 5), nameCellW: cells[0] ? Math.round(cells[0].getBoundingClientRect().width) : 0, mode: [...g.querySelectorAll('.boq-icobtn-lbl, .boq-gtool .boq-icobtn-lbl')].map((e) => (e.textContent || '').trim()).join('|') };
    });
    out.push({ width, ...res });
    await ctx.close();
}
console.log(JSON.stringify(out));
await b.close();
