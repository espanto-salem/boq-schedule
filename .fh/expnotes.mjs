import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const proj = readFileSync('/tmp/live_proj.json', 'utf8');
const seed = JSON.stringify({ current: 'l1', list: [{ id: 'l1', name: 'الخصوص', project: JSON.parse(proj) }] });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const [w, h, mob] of [[1280, 900, false], [390, 844, true]]) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: h, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
  await p.evaluateOnNewDocument((s) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('boq.projects.v1', s); localStorage.setItem('seeded', '1'); } } catch (e) {} }, seed);
  await p.goto('http://127.0.0.1:8855/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(1400);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3800);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => /Primavera \/ MSP/.test(x.textContent || '')); t && t.click(); });
  await W(3000);
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /MS Project \(XML\)/.test(x.textContent || '')); b2 && b2.click(); });
  await W(3000);
  const out = await p.evaluate(() => {
    const lis = [...document.querySelectorAll('.boq-exp-notes-list li')].map((x) => (x.textContent || '').trim());
    const lead = (document.querySelector('.boq-exp-notes-lead') || {}).textContent || '';
    const btns = [...document.querySelectorAll('button')].filter((x) => ['نزّل الملف دلوقتي', 'بلاش'].includes((x.textContent || '').trim())).map((x) => { const q = x.getBoundingClientRect(); return { t: x.textContent.trim(), h: Math.round(q.height), inView: q.right <= innerWidth + 1 && q.left >= -1 }; });
    return { lead, count: lis.length, first: lis.slice(0, 2), last: lis.slice(-1), btns };
  });
  console.log(w, JSON.stringify(out).slice(0, 900));
  await p.evaluate(() => { const n = document.querySelector('.boq-exp-notes'); if (n) n.scrollIntoView({ block: 'center' }); });
  await W(500);
  await p.screenshot({ path: `/downloads/exp-notes-${w}.png` });
  await p.close();
}
await b.close();
