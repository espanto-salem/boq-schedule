import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const lib = readFileSync('/tmp/khosous-lib.json', 'utf8');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
async function run(theme) {
  const p = await (await b.createBrowserContext()).newPage();
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:8852/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(800);
  await p.evaluate((j, th) => { localStorage.setItem('boq.projects.v1', j); localStorage.setItem('boq.theme.v1', th); }, lib, theme);
  await p.goto('http://127.0.0.1:8852/?r=q' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await W(2200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
  await W(3200);
  await p.evaluate(() => { [...document.querySelectorAll('button,a')].filter((x) => (x.textContent || '').trim() === 'الجدول')[0]?.click(); });
  await W(3500);
  await p.evaluate(() => { const d = document.querySelector('#boq-prop details, section#boq-prop details, details.boq-mobacc'); if (d) d.open = true; });
  await W(800);
  const out = await p.evaluate(() => {
    const parse = (c) => { const m = c.match(/[\d.]+/g) || []; return m.slice(0, 3).map(Number); };
    const lum = (rgb) => { const f = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
    const ratio = (a, b2) => { const l1 = lum(a), l2 = lum(b2); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; };
    const bgOf = (el) => { let n = el; while (n && n !== document.documentElement) { const c = getComputedStyle(n).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || Number(m[3]) > 0.9) && !(m[0] === '0' && m[1] === '0' && m[2] === '0' && m.length < 4)) return parse(c); n = n.parentElement; } return parse(getComputedStyle(document.body).backgroundColor); };
    const nodes = [...document.querySelectorAll('.boq-good')].slice(0, 8).map((el) => { const fg = parse(getComputedStyle(el).color); const bg = bgOf(el); return { t: (el.textContent || '').trim().slice(0, 34), fg, bg, ratio: ratio(fg, bg), fs: getComputedStyle(el).fontSize }; });
    const bell = [...document.querySelectorAll('.gd-top-ico')].find((x) => /تنبيهات/.test(x.getAttribute('aria-label') || ''));
    const br = bell && bell.getBoundingClientRect(); const dot = bell && bell.querySelector('.gd-top-dot'); const dr = dot && dot.getBoundingClientRect();
    return { theme: document.documentElement.getAttribute('data-boq-theme'), nodes, bell: br ? { w: Math.round(br.width), h: Math.round(br.height), hasSvg: !!bell.querySelector('svg'), dot: dr ? { top: Math.round(dr.top - br.top), right: Math.round(br.right - dr.right), size: Math.round(dr.width) } : null } : null };
  });
  console.log(theme, JSON.stringify(out));
  await p.close();
}
for (const t of ['midnight', 'light']) await run(t);
await b.close();
