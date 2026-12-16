import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
for (const w of [390, 1280]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto('http://127.0.0.1:8857/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 90000 });
  await W(1200);
  await p.evaluate(() => { const el = [...document.querySelectorAll('button, a')].find((e) => (e.textContent || '').includes('افتح مشروع تجريبي')); if (el) el.click(); });
  await W(3500);
  const out = await p.evaluate(() => {
    const top = document.querySelector('header.boq-top');
    const bar = document.createElement('div');
    bar.className = 'boq-verify-bar'; bar.id = 'vbar'; bar.setAttribute('role', 'status');
    bar.innerHTML = `<span class="boq-verify-bar-txt"><b>فعّل إيميلك</b> — التفعيل مش شرط للاستخدام، بس بيأمّن حسابك.</span>
      <div class="boq-verify-bar-acts"><button type="button" class="boq-btn is-quiet" id="b1">ابعت اللينك تاني</button><button type="button" class="boq-linkbtn" id="b2">تحققت؟ حدّث</button></div>
      <span class="boq-verify-bar-msg">بعتنا لينك التفعيل تاني — بص في البريد والمهمل.</span>`;
    top.parentElement.insertBefore(bar, top.nextSibling);
    const r = bar.getBoundingClientRect();
    const hit = (id) => { const e = document.getElementById(id); const bb = e.getBoundingClientRect(); const h = document.elementFromPoint(bb.left + bb.width / 2, bb.top + bb.height / 2); return h && h.id === id ? 'ok' : (h ? h.tagName + '.' + (h.className || '').toString().slice(0, 20) : 'none'); };
    const cs = getComputedStyle(bar);
    return { box: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, display: cs.display, bg: cs.backgroundColor, color: cs.color, hitResend: hit('b1'), hitRefresh: hit('b2') };
  });
  console.log(`w=${w} ` + JSON.stringify(out));
  await p.screenshot({ path: `/downloads/verify-bar-${w}.png` });
  await p.close();
}
await b.close();
