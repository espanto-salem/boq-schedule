import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const probe = async (w, which, tag) => {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 844 });
  await p.goto('http://127.0.0.1:8856/_proof.html', { waitUntil: 'load' });
  await W(400);
  const out = await p.evaluate((which) => {
    const a = document.getElementById('gateA'), bb = document.getElementById('gateB');
    if (which === 'A') { bb.style.display = 'none'; } else { a.style.display = 'none'; bb.style.display = 'flex'; }
    const gate = which === 'A' ? a : bb;
    const btn = document.getElementById(which === 'A' ? 'lgA' : 'lgB');
    const gr = gate.getBoundingClientRect();
    const cs = getComputedStyle(gate);
    const visible = cs.display !== 'none' && gr.width > 1 && gr.height > 1;
    let hit = null, box = null, bcs = null;
    if (visible) {
      const r = btn.getBoundingClientRect();
      box = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
      const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      hit = h ? h.tagName + '.' + (h.className || '').toString().trim().slice(0, 26) : null;
      const s = getComputedStyle(btn);
      bcs = { bg: s.backgroundColor, color: s.color, fs: s.fontSize, pad: s.padding };
    }
    return { display: cs.display, gate: { w: Math.round(gr.width), h: Math.round(gr.height) }, visible, box, hit, btnStyle: bcs, parent: gate.parentElement.tagName + '.' + (gate.parentElement.className || '') };
  }, which);
  await p.screenshot({ path: `/downloads/gate-${tag}-${w}.png` });
  await p.close();
  return out;
};
for (const w of [390, 1280]) {
  console.log(`BEFORE(w=${w}) ` + JSON.stringify(await probe(w, 'A', 'before')));
  console.log(`AFTER (w=${w}) ` + JSON.stringify(await probe(w, 'B', 'after')));
}
await b.close();
