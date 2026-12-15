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
// سيناريو المستخدم: صفح لآخر المخطط الداخلي والمخطط واقف فوق الناف بار
await p.evaluate(() => { const b2 = document.querySelector('.gm-box'); const nav = document.querySelector('.boq-tabbar'); if (!b2 || !nav) return; const navTop = nav.getBoundingClientRect().top; const r = b2.getBoundingClientRect(); window.scrollBy(0, r.bottom - navTop); });
await W(600);
await p.evaluate(() => { const b2 = document.querySelector('.gm-box'); if (b2) b2.scrollTop = b2.scrollHeight; });
await W(900);
const out = await p.evaluate(() => {
  const nav = document.querySelector('.boq-tabbar');
  const nb = nav ? nav.getBoundingClientRect() : null;
  const rows = [...document.querySelectorAll('.gm-row')];
  const last = rows[rows.length - 1];
  const ed = document.querySelector('.boq-enddriver');
  const main = document.querySelector('.boq-main') || document.querySelector('.boq-pg-schedule');
  const box = document.querySelector('.gm-box');
  return {
    navTop: nb ? Math.round(nb.top) : null, navH: nb ? Math.round(nb.height) : null,
    innerH: innerHeight, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight,
    lastRowBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null,
    enddriver: ed ? { top: Math.round(ed.getBoundingClientRect().top), bottom: Math.round(ed.getBoundingClientRect().bottom), h: Math.round(ed.getBoundingClientRect().height) } : null,
    mainPadBottom: main ? getComputedStyle(main).paddingBottom : null, mainCls: main ? main.className : null,
    box: box ? { maxH: getComputedStyle(box).maxHeight, scrollH: box.scrollHeight, clientH: box.clientHeight, padBottom: getComputedStyle(box).paddingBottom, bottomEdge: Math.round(box.getBoundingClientRect().bottom), atEnd: box.scrollTop + box.clientHeight >= box.scrollHeight - 2 } : null,
    lastRowBottom2: last ? Math.round(last.getBoundingClientRect().bottom) : null,
    todayLine: (() => { const t = document.querySelector('.gm-today'); return t ? getComputedStyle(t).backgroundImage.slice(0, 70) : null; })(),
    legend: (document.querySelector('.gm-legend') || {}).textContent,
  };
});
console.log(JSON.stringify(out));
await p.screenshot({ path: '/downloads/m390-navbottom.png' });
await b.close();
