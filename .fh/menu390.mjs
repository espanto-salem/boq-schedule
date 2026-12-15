import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(800);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(3200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
await W(3500);
// افتح قائمة المشروع: زرار فيه اسم المشروع «الخصوص»
const clicked = await p.evaluate(() => {
  const b2 = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'مكتبة المشاريع');
  if (!b2) return null;
  b2.click();
  return 'مكتبة المشاريع';
});
await W(1200);
const out = await p.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === '+ مشروع جديد');
  const save = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'حفظ الخطة');
  const g = (el) => { if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { bg: cs.backgroundColor, color: cs.color, h: Math.round(r.height), w: Math.round(r.width), visible: r.height > 0 && cs.display !== 'none' }; };
  return { clicked: true, newProj: g(btn), save: g(save) };
});
console.log('clicked', clicked, JSON.stringify(out));
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === '+ مشروع جديد'); if (b2) b2.scrollIntoView({ block: 'center' }); });
await W(500);
await p.screenshot({ path: '/downloads/menu-390.png' });
await b.close();
