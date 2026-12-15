import puppeteer from 'puppeteer-core';
import { readFileSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const proj = readFileSync('/tmp/live_proj.json', 'utf8');
const seed = JSON.stringify({ current: 'l1', list: [{ id: 'l1', name: 'الخصوص', project: JSON.parse(proj) }] });
rmSync('/tmp/dl2', { recursive: true, force: true }); mkdirSync('/tmp/dl2', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
async function open(w, h, mob) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: w, height: h, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
  const cdp = await p.target().createCDPSession();
  await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/dl2' });
  await p.evaluateOnNewDocument((s) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('boq.projects.v1', s); localStorage.setItem('seeded', '1'); } } catch (e) {} }, seed);
  await p.goto('http://127.0.0.1:8855/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(1400);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3800);
  await p.evaluate(() => { const t = [...document.querySelectorAll('button,a')].find((x) => /Primavera \/ MSP/.test(x.textContent || '')); t && t.click(); });
  await W(3000);
  return p;
}
// XER at 1280
{
  const p = await open(1280, 900, false);
  const clicked = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /بريمافيرا \(XER\)/.test(x.textContent || '')); if (!b2) return false; b2.click(); return true; });
  await W(3000);
  const mid = await p.evaluate(() => ({ hasConfirm: [...document.querySelectorAll('button')].some((x) => (x.textContent || '').trim() === 'نزّل الملف دلوقتي'), note: [...document.querySelectorAll('p,.boq-note')].map((x) => (x.textContent || '').trim()).filter((t) => /قبل التنزيل/.test(t)).slice(0, 1) }));
  const before = readdirSync('/tmp/dl2');
  await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'نزّل الملف دلوقتي')?.click(); });
  await W(3500);
  console.log('XER1280', clicked, JSON.stringify(mid).slice(0, 300), 'before', JSON.stringify(before), 'after', JSON.stringify(readdirSync('/tmp/dl2')));
  await p.close();
}
// 390 panel
{
  const p = await open(390, 844, true);
  const clicked = await p.evaluate(() => { const b2 = [...document.querySelectorAll('button')].find((x) => /MS Project \(XML\)/.test(x.textContent || '')); if (!b2) return false; b2.click(); return true; });
  await W(3200);
  const g = await p.evaluate(() => { const out = [...document.querySelectorAll('button')].filter((x) => ['نزّل الملف دلوقتي', 'بلاش'].includes((x.textContent || '').trim())).map((x) => { const q = x.getBoundingClientRect(); return { t: x.textContent.trim(), h: Math.round(q.height), w: Math.round(q.width), inView: q.right <= innerWidth + 1 && q.left >= -1 }; }); const n = [...document.querySelectorAll('p,.boq-note')].find((x) => /قبل التنزيل/.test(x.textContent || '')); return { buttons: out, noteShown: !!n, noteLen: n ? n.textContent.trim().length : 0 }; });
  console.log('390', clicked, JSON.stringify(g));
  await p.evaluate(() => { const n = [...document.querySelectorAll('p,.boq-note')].find((x) => /قبل التنزيل/.test(x.textContent || '')); if (n) n.scrollIntoView({ block: 'center' }); });
  await W(500);
  await p.screenshot({ path: '/downloads/exp-confirm-390.png' });
  await p.close();
}
await b.close();
