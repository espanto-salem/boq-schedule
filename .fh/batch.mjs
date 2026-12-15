import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const w of [390, 320]) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(800);
  await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
  await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(2200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
  await W(3800);
  // J: شريط الأرقام
  const kp = await p.evaluate(() => [...document.querySelectorAll('.boq-pg-schedule .boq-kpi')].map((x) => { const r = x.getBoundingClientRect(); const lab = x.querySelector('.boq-kpi-lbl') || x.children[0]; const lr = lab && lab.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), lbl: lab ? (lab.textContent || '').trim().slice(0, 20) : null, lblClip: lab ? lab.scrollWidth > lab.clientWidth + 1 : null, lblRight: lr ? Math.round(lr.right) : null, cardRight: Math.round(r.right), lblLeft: lr ? Math.round(lr.left) : null, cardLeft: Math.round(r.left) }; }));
  console.log(w, 'KPI', JSON.stringify(kp));
  await p.evaluate(() => { const k = document.querySelector('.boq-pg-schedule .boq-kpis'); if (k) k.scrollIntoView({ block: 'start' }); });
  await W(500);
  await p.screenshot({ path: `/downloads/j-kpi-${w}.png` });
  // G: صف الخطة (ملاءمة)
  const plan = await p.evaluate(() => { const g = document.querySelector('.gm-planbar'); const r = g && g.getBoundingClientRect(); const chips = [...document.querySelectorAll('.gm-planbar .boq-pill')].map((x) => { const q = x.getBoundingClientRect(); return { t: (x.textContent || '').trim(), w: Math.round(q.width), h: Math.round(q.height) }; }); return { bar: r ? { h: Math.round(r.height), top: Math.round(r.top) } : null, chips }; });
  console.log(w, 'PLAN', JSON.stringify(plan));
  await p.evaluate(() => { const g = document.querySelector('.gm-planbar'); if (g) g.scrollIntoView({ block: 'center' }); });
  await W(500);
  await p.screenshot({ path: `/downloads/g-plan-${w}.png` });
  // سنة zoom: بارات عريضة
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('.gm-planbar .boq-pill')].find((x) => (x.textContent || '').trim() === 'سنة'); b2 && b2.click(); });
  await W(1500);
  const bars = await p.evaluate(() => [...document.querySelectorAll('.gm-bar')].slice(0, 5).map((x) => { const r = x.getBoundingClientRect(); return { w: Math.round(r.width), bg: getComputedStyle(x).backgroundColor }; }));
  console.log(w, 'BARS@year', JSON.stringify(bars));
  await p.evaluate(() => { const bx = document.querySelector('.gm-box'); if (bx) bx.scrollIntoView({ block: 'center' }); });
  await W(600);
  await p.screenshot({ path: `/downloads/year-${w}.png` });
  await p.close();
}
await b.close();
