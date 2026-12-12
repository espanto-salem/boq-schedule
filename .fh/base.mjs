import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1500);
const grab = async (label) => p.evaluate((label) => {
  const t = document.body.innerText;
  const nums = [...t.matchAll(/(\d{2,4})\s*يوم/g)].map(m => m[1]);
  return { label, days: nums.slice(0, 6), kpi: (t.match(/(\d+)\s*بند/)||[])[1]||null, head: t.slice(0, 0) };
}, label);
const out = [];
out.push(await grab('header'));
for (const [label, rx] of [['analysis', /^التحليل$/], ['alternatives', /البدائل/], ['optimiser', /سلاحك السري/]]) {
  const ok = await p.evaluate((src) => { const re = new RegExp(src); const b = [...document.querySelectorAll('button')].find(x => re.test((x.textContent||'').trim())); b?.click(); return !!b; }, rx.source);
  await W(1600);
  out.push({ ...(await grab(label)), clicked: ok });
}
await p.screenshot({ path: '/downloads/mobile/base-optimiser.png', fullPage: false });
console.log(JSON.stringify(out, null, 1));
await b.close();
