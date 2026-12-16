import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://127.0.0.1:8854/?r=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
await W(2500);
const has = await p.evaluate(() => !!document.querySelector('.boq-side-acts'));
const out = await p.evaluate((has) => {
  const acts = document.querySelector('.boq-side-acts');
  const host = document.createElement('div');
  host.innerHTML = `<div class="boq-verify-gate" role="dialog"><div class="boq-verify-card">
    <div class="boq-verify-ic">✉</div><h2>فعّل حسابك من إيميلك</h2>
    <p>بعتنا لينك التفعيل على <b dir="ltr">a@b.com</b>. افتح البريد الإلكتروني واضغط على اللينك عشان حسابك يتفعّل — ده بيأمّن حسابك ومشاريعك. لو مش لاقي البريد الإلكتروني بص في الرسايل المهملة (Spam).</p>
    <div class="boq-verify-actions"><button class="boq-btn is-primary">تحققت</button><button class="boq-btn">ابعت اللينك تاني</button><button class="boq-btn is-quiet" id="lg">تسجيل خروج</button></div>
  </div></div>`;
  (acts || document.body).appendChild(host);
  const btn = document.getElementById('lg');
  const r = btn.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  // walk ancestors of gate for stacking-context causes
  const gate = document.querySelector('.boq-verify-gate');
  const anc = [];
  let n = gate.parentElement;
  while (n && n !== document.documentElement) {
    const cs = getComputedStyle(n);
    anc.push({ el: n.tagName + '.' + (n.className || '').toString().split(' ').slice(0, 2).join('.'), pos: cs.position, z: cs.zIndex, tr: cs.transform !== 'none', filt: cs.filter !== 'none', bf: cs.backdropFilter !== 'none', ov: cs.overflowY, will: cs.willChange });
    n = n.parentElement;
  }
  return { hasActs: has, btn: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }, hit: hit ? hit.tagName + '.' + (hit.className || '').toString().slice(0, 30) : null, anc };
}, has);
console.log(JSON.stringify(out, null, 1));
await p.screenshot({ path: '/downloads/gate-repro-real.png' });
await b.close();
