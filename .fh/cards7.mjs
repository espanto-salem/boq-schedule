import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const width of [1440, 1280, 768]) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height: 1000 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(1000);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2500);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3500);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(4500);
    await p.evaluate(() => { const g = document.querySelector('.boq-gcards'); if (g) g.scrollIntoView({ block: 'center' }); });
    await W(700);
    await p.screenshot({ path: `/downloads/cards-${width}.png` });
    const chips = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('.boq-gcards .boq-gcard')];
        const net = cards[0];
        const line = net ? [...net.querySelectorAll('div')].find((d) => d.textContent.startsWith('المسار:')) : null;
        return { netText: net ? net.textContent.replace(/\s+/g, ' ').trim().slice(0, 160) : '', chipsClipped: line ? line.scrollWidth > line.clientWidth + 1 : null, chipsSW: line ? line.scrollWidth : 0, chipsCW: line ? line.clientWidth : 0, cardW: cards.map((c) => Math.round(c.getBoundingClientRect().width)) };
    });
    console.log(width, JSON.stringify(chips));
    if (width === 1440) {
        // تجربة زر «اعمل خط أساس»: بيحفظ خط أساس على النسخة المحلية بس
        const clicked = await p.evaluate(() => { const b2 = [...document.querySelectorAll('.boq-gcards button')].find((x) => /اعمل خط أساس/.test(x.textContent || '')); if (!b2) return false; b2.click(); return true; });
        await W(2500);
        await p.evaluate(() => { const g = document.querySelector('.boq-gcards'); if (g) g.scrollIntoView({ block: 'center' }); });
        await W(600);
        await p.screenshot({ path: '/downloads/cards-1440-baseline.png' });
        const after = await p.evaluate(() => { const cards = [...document.querySelectorAll('.boq-gcards .boq-gcard')]; const c = cards[2]; return { clicked: true, text: c ? c.textContent.replace(/\s+/g, ' ').trim() : '', stored: (() => { try { const j = JSON.parse(localStorage.getItem('boq.projects.v1')); const pr = j.list[0].project; return !!pr.baselinePlan; } catch (e) { return String(e); } })() }; });
        console.log('baseline-click', clicked, JSON.stringify(after));
    }
    await p.close();
}
await b.close();
