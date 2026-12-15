import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const w of [390, 320]) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(900);
  await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
  await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(2200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
  await W(4000);
  const m = await p.evaluate(() => {
    const kp = [...document.querySelectorAll('.boq-pg-schedule .boq-kpi')].map((x) => { const v = x.querySelector('.boq-kpi-value'); const r = x.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), fits: v ? v.scrollWidth <= v.clientWidth + 1 : null, txt: v ? (v.textContent || '').trim().slice(0, 14) : null }; });
    const chips = [...document.querySelectorAll('.boq-pg-schedule .boq-tools .boq-pills .boq-pill')].map((x) => { const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return { t: (x.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height), r: cs.borderRadius }; });
    const kpOver = [...document.querySelectorAll('.boq-pg-schedule .boq-kpi')].map((x) => ({ over: x.scrollHeight > x.clientHeight + 1, h: Math.round(x.getBoundingClientRect().height) }));
    const lg = document.querySelector('.gm-legend'); const lr = lg && lg.getBoundingClientRect();
    const keys = [...document.querySelectorAll('.gm-legend .gm-key')].length;
    const head = document.querySelector('.gm-head');
    return { kpOver, kp, chips, legend: lr ? { h: Math.round(lr.height), keys, q: !!document.querySelector('.gm-legendq') } : null, headTop: head ? Math.round(head.getBoundingClientRect().top) : null, innerW: innerWidth };
  });
  console.log(w, JSON.stringify(m).slice(0, 1200));
  await p.evaluate(() => { const l = document.querySelector('.gm-legend'); if (l) l.scrollIntoView({ block: 'center' }); });
  await W(500);
  await p.screenshot({ path: `/downloads/m${w}-chipline.png` });
  await p.close();
}
await b.close();
