import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const base = process.argv[2] || 'http://127.0.0.1:8852';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto(base + '/?r=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(1500);
await p.evaluate((j) => { try { localStorage.setItem('boq.projects.v1', j); } catch (e) {} }, lib);
await p.goto(base + '/?r=q' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
await W(3500);
await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || '')); if (b2) b2.click(); });
await W(4000);
const click = async (label) => { const h = await p.evaluateHandle((l) => [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === l), label); if (h.asElement()) await h.asElement().click(); await W(4000); };
const count = () => p.evaluate(() => {
  const irows = [...document.querySelectorAll('.boq-itable .boq-irow')].filter((r) => !r.classList.contains('is-head'));
  const nm = (r) => ((r.querySelector('.boq-icell.is-name') || {}).textContent || '').trim();
  return { itemsListRows: irows.length, markers: irows.filter((r) => /^(بداية المشروع|تسليم المشروع)/.test(nm(r))).map((r) => nm(r).slice(0, 16)) };
});
await click('البنود');
const items = await count();
// جدول البنود التفصيلي في تبويب الجدول
await click('الجدول');
const dt = await p.evaluate(() => { const rows = [...document.querySelectorAll('.boq-gbody .boq-glabel.is-item')]; const t = [...document.querySelectorAll('table tbody tr')]; return { ganttLabels: rows.length, tableRows: t.length, hasMarkerInTable: t.some((r) => /بداية المشروع|تسليم المشروع/.test(r.textContent || '')) }; });
console.log(base, JSON.stringify({ items, dt }).slice(0, 500));
await p.screenshot({ path: '/downloads/rows-check.png' });
await b.close();
