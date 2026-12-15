import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
const log = async (tag) => { try { const t = await p.evaluate(() => document.body.innerText.slice(0, 160).replace(/\n/g, ' | ')); console.log(tag, p.url().slice(0, 60), '::', t); } catch (e) { console.log(tag, 'ERR', String(e).slice(0, 80)); } };
try {
  await p.goto('https://gadwal.web.app/?r=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await W(2000);
  await log('T1');
  await p.evaluate((j) => { try { localStorage.setItem('boq.projects.v1', j); } catch (e) {} }, lib);
  await p.goto('https://gadwal.web.app/?r=q' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await W(4000);
  await log('T2');
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || '')); if (b2) b2.click(); });
  await W(5000);
  await log('T3');
  const tabs = await p.evaluate(() => [...new Set([...document.querySelectorAll('button,a')].map((x) => (x.textContent || '').trim()).filter(Boolean))].slice(0, 40));
  console.log('LABELS', JSON.stringify(tabs).slice(0, 700));
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === 'البنود'); if (t) t.click(); });
  await W(5000);
  const where = await p.evaluate(() => {
    const out = [];
    const walk = document.querySelectorAll('*');
    for (const el of walk) {
      if (el.children.length) continue;
      const t = (el.textContent || '').trim();
      if (/^(بداية المشروع|تسليم المشروع)$/.test(t)) {
        const tr = el.closest('tr');
        out.push({ t, tag: el.tagName, cls: (el.className || '').toString().slice(0, 30), inTableRow: !!tr, rowCls: tr ? (tr.className || '').toString().slice(0, 30) : null, cellCount: tr ? tr.children.length : 0 });
      }
      if (out.length > 6) break;
    }
    return out;
  });
  console.log('WHERE', JSON.stringify(where));
  const out = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('table tbody tr')];
    const texts = rows.map((r) => (r.textContent || '').trim());
    const hits = texts.map((t, i) => ({ i, t: t.slice(0, 50) })).filter((o) => /بداية المشروع|تسليم المشروع/.test(o.t));
    return { ver: (document.querySelector('meta[name="boq-version"]') || {}).content || null, rows: rows.length, hits, anyStart: document.body.innerText.includes('بداية المشروع'), anyFinish: document.body.innerText.includes('تسليم المشروع'), first: texts.slice(0, 2), last: texts.slice(-2) };
  });
  console.log('LIVE', JSON.stringify(out).slice(0, 1000));
  await p.screenshot({ path: '/downloads/live-items.png' });
} catch (e) { console.log('FATAL', String(e).slice(0, 200)); }
await b.close();
