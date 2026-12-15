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
// اضغط «البنود» بحدث موس حقيقي
const el = await p.evaluateHandle(() => [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'البنود'));
if (el.asElement()) { await el.asElement().click(); }
await W(5000);
const dbg = await p.evaluate(() => {
  const chain = (el) => { const out = []; let n = el; for (let i = 0; i < 6 && n; i += 1) { out.push(`${n.tagName}${n.className ? '.' + String(n.className).split(' ').slice(0,2).join('.') : ''}`); n = n.parentElement; } return out.join(' < '); };
  const bolds = [...document.querySelectorAll('b')].filter((x) => /بداية المشروع|تسليم المشروع/.test(x.textContent || ''));
  return { sec3: !!document.querySelector('#boq-s3'), mainCls: (document.querySelector('.boq-main') || {}).className || null, mainText: (document.querySelector('.boq-main') || {}).innerText ? document.querySelector('.boq-main').innerText.slice(0, 220).replace(/\n/g, ' | ') : null, chains: bolds.slice(0, 3).map((x) => chain(x)), boldTexts: bolds.slice(0, 3).map((x) => (x.parentElement || x).textContent.trim().slice(0, 90)) };
});
console.log('DBG', JSON.stringify(dbg).slice(0, 900));
const out = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('table tbody tr')];
  const rowTexts = rows.map((r) => (r.textContent || '').trim());
  const divRows = [...document.querySelectorAll('.boq-rows > *, .boq-rowx')].length;
  const names = rowTexts.filter((t) => /بداية المشروع|تسليم المشروع/.test(t));
  const irows = [...document.querySelectorAll('.boq-itable .boq-irow')];
  const iname = (r) => ((r.querySelector('.boq-icell.is-name') || {}).textContent || '').trim();
  const marks = irows.filter((r) => /^(بداية المشروع|تسليم المشروع)/.test(iname(r))).map((r) => iname(r).slice(0, 20));
  return { irowCount: irows.length, markers: marks, lastTwo: irows.slice(-2).map((r) => iname(r).slice(0, 22)), bodyHasStart: document.body.innerText.includes('بداية المشروع') };
});
console.log(base, JSON.stringify(out).slice(0, 600));
await p.screenshot({ path: '/downloads/items-table.png', fullPage: false });
await b.close();
