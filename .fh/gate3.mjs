import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://127.0.0.1:8855/_gate.html', { waitUntil: 'load', timeout: 60000 });
await W(800);
const out = await p.evaluate(() => {
  const btn = document.getElementById('lg');
  const r = btn.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const side = document.querySelector('.boq-side'); const scs = getComputedStyle(side);
  const gate = document.querySelector('.boq-verify-gate'); const gcs = getComputedStyle(gate);
  return { btn: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, hit: hit ? hit.tagName + '.' + (hit.className||'').toString().slice(0,30) : null,
    side: { pos: scs.position, ov: scs.overflowY, z: scs.zIndex }, gate: { pos: gcs.position, z: gcs.zIndex, rect: { w: Math.round(gate.getBoundingClientRect().width), h: Math.round(gate.getBoundingClientRect().height) } } };
});
console.log(JSON.stringify(out));
await p.screenshot({ path: '/downloads/gate-repro-side.png' });
await b.close();
