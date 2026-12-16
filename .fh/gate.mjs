import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://127.0.0.1:8853/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2500);
await p.evaluate(() => {
  const host = document.createElement('div');
  host.innerHTML = `<div class="boq-verify-gate" role="dialog"><div class="boq-verify-card">
    <div class="boq-verify-ic">✉</div><h2>فعّل حسابك من إيميلك</h2>
    <p>بعتنا لينك التفعيل على <b dir="ltr">a@b.com</b>. افتح البريد الإلكتروني واضغط على اللينك عشان حسابك يتفعّل — ده بيأمّن حسابك ومشاريعك. لو مش لاقي البريد الإلكتروني بص في الرسايل المهملة (Spam).</p>
    <div class="boq-verify-actions"><button class="boq-btn is-primary">تحققت</button><button class="boq-btn">ابعت اللينك تاني</button><button class="boq-btn is-quiet" id="lg">تسجيل خروج</button></div>
  </div></div>`;
  document.body.appendChild(host);
});
await W(600);
const out = await p.evaluate(() => {
  const btn = document.getElementById('lg');
  const r = btn.getBoundingClientRect();
  const h2 = document.querySelector('.boq-verify-card h2');
  const hr = h2.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const cs = getComputedStyle(h2);
  return { btn: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, h2: { x: Math.round(hr.left), y: Math.round(hr.top), w: Math.round(hr.width), h: Math.round(hr.height), pos: cs.position, z: cs.zIndex }, hit: hit ? hit.tagName + '.' + (hit.className || '').toString().slice(0, 24) : null };
});
console.log(JSON.stringify(out));
await p.screenshot({ path: '/downloads/gate-repro.png' });
await b.close();
