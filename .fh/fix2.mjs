import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
async function open(width, height, mobile) {
    const p = await (await b.createBrowserContext()).newPage();
    await p.setViewport({ width, height, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(900);
    await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
    await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(2200);
    await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
    await W(3200);
    await p.evaluate(() => { const c = [...document.querySelectorAll('button,a')].filter((x) => { const q = x.getBoundingClientRect(); return q.width > 15 && q.height > 10; }); c.find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
    await W(3800);
    return p;
}
// ديسكتوب: الحقل جوه اللوحة؟
{
    const p = await open(1440, 1000, false);
    await p.evaluate(() => { const g = document.querySelector('.boq-gchartrow'); if (g) g.scrollIntoView({ block: 'start' }); const sc = document.querySelector('.boq-gscroll'); if (sc) sc.scrollTop = 0; window.scrollBy(0, -60); });
    await W(700);
    const opened = await p.evaluate(() => {
        const pl = [...document.querySelectorAll('.boq-links polyline')].find((el) => { const r = el.getBoundingClientRect(); return r.y > 100 && r.y < 800; });
        if (!pl) return 'no-arrow';
        const r = pl.getBoundingClientRect();
        pl.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.x + Math.max(1, r.width / 2), clientY: r.y + 1 }));
        return 'ok';
    });
    await W(500);
    const geo = await p.evaluate(() => {
        const m = document.querySelector('.boq-linkmenu'); if (!m) return null;
        const mr = m.getBoundingClientRect(); const cs = getComputedStyle(m);
        const inp = m.querySelector('input'); const ir = inp.getBoundingClientRect();
        const pill = m.querySelector('button'); const pr = pill.getBoundingClientRect();
        return { panel: { left: Math.round(mr.left), right: Math.round(mr.right), pad: cs.paddingLeft }, input: { left: Math.round(ir.left), right: Math.round(ir.right), w: Math.round(ir.width) }, pill: { left: Math.round(pr.left), right: Math.round(pr.right) }, inside: ir.left >= mr.left && ir.right <= mr.right };
    });
    console.log('desktop-menu', opened, JSON.stringify(geo));
    await p.screenshot({ path: '/downloads/draw-menu.png' });
    await p.close();
}
// 390 دارك: البانر
{
    const p = await open(390, 844, true);
    await p.evaluate(() => { try { localStorage.setItem('boq.theme', 'dark'); } catch (e) { void e; } });
    await p.goto('http://127.0.0.1:8852/?r=t' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await W(3000);
    await p.evaluate(() => { const ed = document.querySelector('.boq-enddriver'); if (ed) ed.scrollIntoView({ block: 'center' }); });
    await W(700);
    const theme = await p.evaluate(() => ({ theme: document.documentElement.getAttribute('data-boq-theme'), ed: (() => { const el = document.querySelector('.boq-enddriver'); if (!el) return null; const cs = getComputedStyle(el); const risk = el.querySelector('.boq-enddriver-risk'); return { bg: cs.backgroundColor, color: cs.color, riskColor: risk ? getComputedStyle(risk).color : null }; })() }));
    console.log('390-dark', JSON.stringify(theme));
    await p.screenshot({ path: '/downloads/m390-dark.png' });
    await p.close();
}
await b.close();
