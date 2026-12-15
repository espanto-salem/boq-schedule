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
await W(3800);
const m = await p.evaluate(() => {
  const head = document.querySelector('.gm-head-inner');
  const box = document.querySelector('.gm-box');
  const ticks = [...document.querySelectorAll('.gm-tick')].map((t) => ({ label: (t.textContent || '').trim(), left: Math.round(parseFloat(t.style.left) || 0) }));
  const lines = [...document.querySelectorAll('.gm-head-inner .gm-mline')].map((l) => Math.round(parseFloat(l.style.left) || 0));
  const rows = [...document.querySelectorAll('.gm-row')].slice(0, 4).map((r) => {
    const bar = r.querySelector('.gm-bar'); const dt = r.querySelector('.gm-name-t');
    const br = bar && bar.getBoundingClientRect();
    return { barLeft: bar ? Math.round(parseFloat(bar.style.left) || 0) : null, barW: bar ? Math.round(parseFloat(bar.style.width) || 0) : null, cls: bar ? bar.className : null };
  });
  return {
    headW: head ? Math.round(head.getBoundingClientRect().width) : null,
    boxW: box ? Math.round(box.clientWidth) : null,
    scrollLeft: box ? Math.round(box.scrollLeft) : null,
    ticks, lines: lines.slice(0, 8),
    rows,
    range: (document.querySelector('.gm-legend-hint') || {}).textContent || null,
  };
});
console.log(JSON.stringify(m));
await b.close();
