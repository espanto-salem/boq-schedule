import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const w of [1280, 1440]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto('https://gadwal--ui-visual-6a72d7s7.web.app/?r=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await new Promise((r) => setTimeout(r, 3000));
  await p.evaluate(() => { const b2 = [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || '')); if (b2) b2.click(); });
  await new Promise((r) => setTimeout(r, 3500));
  const out = await p.evaluate(() => {
    const nav = [...document.querySelectorAll('.boq-rail button, .boq-side button, nav button, .boq-sidenav button')];
    const items = nav.filter((x) => (x.textContent || '').trim().length > 1);
    let ok = 0; const blocked = [];
    items.forEach((el) => { const r = el.getBoundingClientRect(); if (r.width < 5 || r.height < 5) return; const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (cy < 0 || cy > innerHeight) return; const hit = document.elementFromPoint(cx, cy); const reach = hit && (hit === el || el.contains(hit)); if (reach) ok += 1; else blocked.push({ t: (el.textContent || '').trim().slice(0, 14), hit: hit ? (hit.className || hit.tagName).toString().slice(0, 24) : null }); });
    return { total: items.length, reachable: ok, blocked: blocked.slice(0, 8) };
  });
  console.log(w, JSON.stringify(out).slice(0, 500));
  await p.close();
}
await b.close();
