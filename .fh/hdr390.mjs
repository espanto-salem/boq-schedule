import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await (await b.createBrowserContext()).newPage();
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(900);
await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(3200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
await W(3800);
// افتح قائمة المشروع
await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => /خيارات المشروع|تغيير اسم المشروع|الخصوص/.test(x.textContent || '')); t && t.click(); });
await W(1200);
const out = await p.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === '+ مشروع جديد');
  const save = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'حفظ الخطة');
  const g = (el) => { if (!el) return null; const cs = getComputedStyle(el); return { bg: cs.backgroundColor, color: cs.color, border: cs.borderColor, h: Math.round(el.getBoundingClientRect().height) }; };
  return { newProj: g(btn), save: g(save), page: document.querySelector('.boq-main')?.className };
});
console.log(JSON.stringify(out));
await p.screenshot({ path: '/downloads/m390-header.png' });
await b.close();
