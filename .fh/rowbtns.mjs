import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 90)));
await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?r=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate((j) => { try { localStorage.setItem('boq.projects.v1', j); } catch (e) {} }, lib);
await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?r=q' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(3000);
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || '')); if (b2) b2.click(); });
await W(3500);
await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'الجدول'); if (t) t.click(); });
await W(3500);
const probe = async (hover) => {
  if (hover) { const row = await p.$('.boq-gbody .boq-glabel.is-item'); if (row) await row.hover(); await W(400); }
  return p.evaluate(() => {
    const row = document.querySelector('.boq-gbody .boq-glabel.is-item');
    if (!row) return { row: false };
    const btns = [...row.querySelectorAll('button')].filter((x) => /◆|×/.test(x.textContent || ''));
    return { row: true, count: btns.length, btns: btns.map((x) => { const cs = getComputedStyle(x); const r = x.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const hit = document.elementFromPoint(cx, cy); return { t: (x.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height), opacity: cs.opacity, pe: cs.pointerEvents, hitIsButton: hit ? (hit === x || x.contains(hit)) : null, aria: x.getAttribute('aria-label') }; }) };
  });
};
const before = await probe(false);
const after = await probe(true);
const bars = await p.evaluate(() => document.querySelectorAll('.boq-bar').length);
console.log(JSON.stringify({ bars, before, after, errs: errs.slice(0, 2) }).slice(0, 900));
await p.screenshot({ path: '/downloads/rowbtns-1440.png' });
await b.close();
