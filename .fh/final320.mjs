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
  const m = await p.evaluate(() => {
    const sel = document.querySelector('.gm-zoomsel');
    const fits = [...document.querySelectorAll('.gm-zooms .boq-pill, .gm-zooms .gm-count')].map((x) => { const r = x.getBoundingClientRect(); return { t: (x.textContent || '').trim().slice(0, 12), w: Math.round(r.width), h: Math.round(r.height) }; });
    const keys = [...document.querySelectorAll('.gm-legend .gm-key')].map((k) => { const r = k.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    const arrow = (() => { const k = document.querySelector('.boq-pg-schedule .boq-kpi'); if (!k) return null; return getComputedStyle(k, '::after').content; })();
    const chips = [...document.querySelectorAll('.gm-planbar .boq-pill')].map((x) => (x.textContent || '').trim());
    return { zoomSelectPresent: !!sel, zoomsRow: fits, keys, kpiArrowContent: arrow, planChips: chips };
  });
  console.log(w, JSON.stringify(m));
  await p.screenshot({ path: `/downloads/final-${w}.png` });
  // المكتبة
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'مكتبة المشاريع'); b2 && b2.click(); });
  await W(1200);
  const libm = await p.evaluate(() => { const row = document.querySelector('.boq-librow .boq-tools'); if (!row) return null; const kids = [...row.children].map((x) => { const r = x.getBoundingClientRect(); return { t: (x.textContent || '').trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; }); return kids; });
  console.log(w, 'LIB', JSON.stringify(libm));
  await p.evaluate(() => { const r = document.querySelector('.boq-librow'); if (r) r.scrollIntoView({ block: 'center' }); });
  await W(500);
  await p.screenshot({ path: `/downloads/lib-${w}.png` });
  await p.close();
}
await b.close();
