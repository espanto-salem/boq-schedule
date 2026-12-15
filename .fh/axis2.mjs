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
  const box = document.querySelector('.gm-box');
  const head = document.querySelector('.gm-head-inner');
  const nm = document.querySelector('.gm-row .gm-name');
  const headName = document.querySelector('.gm-head-name');
  const lines = [...document.querySelectorAll('.gm-head-inner .gm-mline')].map((l) => parseFloat(l.style.left) || 0);
  const dayWFromLines = lines.length > 1 ? (lines[lines.length - 1] - lines[0]) / (lines.length - 1) : null;
  return {
    boxClientW: box ? box.clientWidth : null,
    trackW_rendered: head ? Math.round(head.getBoundingClientRect().width) : null,
    nameColW_row: nm ? Math.round(nm.getBoundingClientRect().width) : null,
    nameColW_head: headName ? Math.round(headName.getBoundingClientRect().width) : null,
    lineCount: lines.length,
    avgMonthPx: dayWFromLines ? Math.round(dayWFromLines * 10) / 10 : null,
    ticks: [...document.querySelectorAll('.gm-tick')].map((t) => ({ l: (t.textContent || '').trim(), x: Math.round(parseFloat(t.style.left) || 0) })),
    boxScrollW: box ? box.scrollWidth : null,
  };
});
console.log(JSON.stringify(m));
await b.close();
