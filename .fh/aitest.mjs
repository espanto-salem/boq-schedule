import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = 'https://gadwal--ui-visual-6a72d7s7.web.app/?cb=' + Date.now();
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
const logs = [], nets = [];
p.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 200)));
p.on('pageerror', (e) => logs.push('pageerror: ' + String(e).slice(0, 200)));
p.on('response', async (r) => {
  const u = r.url();
  if (u.includes('workers.dev') || u.includes('pollinations')) {
    let body = '';
    try { body = (await r.text()).slice(0, 400); } catch (e) { body = '<no body>'; }
    nets.push({ url: u.slice(0, 60), status: r.status(), body });
  }
});
await p.goto(URL, { waitUntil: 'networkidle2', timeout: 90000 });
await W(2500);
// CSP check from page context
const csp = await p.evaluate(async () => {
  try { const r = await fetch('https://gadwal-ai.rj00at.workers.dev/health'); return { status: r.status, ok: r.ok, body: (await r.text()).slice(0, 160) }; }
  catch (e) { return { error: String(e).slice(0, 200) }; }
});
// find AI entry points
const cands = await p.evaluate(() => {
  const out = [];
  document.querySelectorAll('button, a, [role=tab]').forEach((el) => {
    const t = (el.textContent || '').trim();
    if (t && /ذكاء|AI|رادار|تقرير|سلاح|مساعد|محاكاة|أمر نصي/.test(t) && el.offsetParent !== null) out.push(t.slice(0, 40));
  });
  return [...new Set(out)].slice(0, 25);
});
console.log('CSP_FETCH ' + JSON.stringify(csp));
console.log('CANDS ' + JSON.stringify(cands));
console.log('LOGS ' + JSON.stringify(logs.slice(0, 12)));
console.log('NETS ' + JSON.stringify(nets));
await p.screenshot({ path: '/downloads/ai-deployed-1280.png' });
await b.close();
