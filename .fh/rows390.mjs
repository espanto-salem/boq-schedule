import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const proj = JSON.parse(lib);
const hisItems = (proj.list.find((x) => x.id === proj.current) || proj.list[0]).project.items.length;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
async function open(w, h, mob) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: h, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
  await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(900);
  await p.evaluate((j) => localStorage.setItem('boq.projects.v1', j), lib);
  await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(2200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
  await W(4000);
  return p;
}
{
  const p = await open(390, 844, true);
  const r = await p.evaluate(() => ({ boxScrollH: (document.querySelector('.gm-box') || {}).scrollHeight, legend: ((document.querySelector('.gm-legend') || {}).textContent || '').slice(0, 60), rows: document.querySelectorAll('.gm-row').length, names: [...document.querySelectorAll('.gm-name-t')].slice(-3).map((x) => (x.textContent || '').trim().slice(0, 20)), count: (document.querySelector('.gm-count') || {}).textContent }));
  console.log('390', JSON.stringify(r), 'hisItems', hisItems);
  await p.evaluate(() => { const b2 = document.querySelector('.gm-box'); if (b2) b2.scrollTop = b2.scrollHeight; });
  await W(900);
  const tail = await p.evaluate(() => ({ lastRows: [...document.querySelectorAll('.gm-name-t')].slice(-3).map((x) => (x.textContent || '').trim().slice(0, 26)), boxGap: (() => { const b2 = document.querySelector('.gm-box'); const rows = [...document.querySelectorAll('.gm-row')]; const last = rows[rows.length - 1]; if (!b2 || !last) return null; return Math.round(b2.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom); })() }));
  console.log('tail', JSON.stringify(tail));
  await p.screenshot({ path: '/downloads/m390-rows-after.png' });
  await p.evaluate(() => { const l = document.querySelector('.gm-legend'); if (l) l.scrollIntoView({ block: 'start' }); });
  await W(600);
  await p.screenshot({ path: '/downloads/m390-legend.png' });
  await p.close();
}
{
  const p = await open(1440, 1000, false);
  const r = await p.evaluate(() => ({ rows: document.querySelectorAll('.boq-gbody .boq-glabel.is-item').length }));
  console.log('1440', JSON.stringify(r), 'hisItems', hisItems);
  await p.close();
}
await b.close();
