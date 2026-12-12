import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2200);

// ===== 1) صفحة البنود: رأس الجدول ما يظهرش فوق الكروت =====
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'البنود')?.click(); });
await W(900);
const head = await p.evaluate(() => {
  const h = document.querySelector('.boq-irow.is-head');
  const rows = [...document.querySelectorAll('.boq-irow:not(.is-head)')];
  const first = rows[0];
  return {
    headFound: !!h, headDisplay: h ? getComputedStyle(h).display : null,
    headBox: h ? (() => { const r = h.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
    rows: rows.length, firstTop: first ? Math.round(first.getBoundingClientRect().top) : null,
  };
});
await p.evaluate(() => { const h = document.querySelector('.boq-itable'); h?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
await W(600);
await p.screenshot({ path: '/downloads/mobile/80-items-nohead.png' });

// ===== 2) الحذف: لمسة واحدة + «تراجع» =====
const before = await p.evaluate(() => document.querySelectorAll('.boq-irow:not(.is-head)').length);
const name = await p.evaluate(() => {
  const row = document.querySelector('.boq-irow:not(.is-head)');
  const nm = row?.querySelector('.boq-icell.is-name b')?.textContent?.trim();
  row?.querySelector('.boq-idel')?.click();
  return nm;
});
await W(600);
const afterDel = await p.evaluate(() => ({
  rows: document.querySelectorAll('.boq-irow:not(.is-head)').length,
  toast: document.querySelector('.boq-toast')?.textContent?.trim(),
  undoBtn: document.querySelector('.boq-toast .boq-linkbtn')?.textContent?.trim(),
  toastBox: (() => { const t = document.querySelector('.boq-toast'); if (!t) return null; const r = t.getBoundingClientRect(); const tb = document.querySelector('.boq-tabbar'); const tr = tb?.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), tabTop: tr ? Math.round(tr.top) : null, vh: window.innerHeight }; })(),
}));
await p.screenshot({ path: '/downloads/mobile/81-del-undo.png' });
await p.evaluate(() => { document.querySelector('.boq-toast .boq-linkbtn')?.click(); });
await W(700);
const afterUndo = await p.evaluate(() => ({
  rows: document.querySelectorAll('.boq-irow:not(.is-head)').length,
  toast: document.querySelector('.boq-toast')?.textContent?.trim(),
  backName: document.querySelector('.boq-irow:not(.is-head) .boq-icell.is-name b')?.textContent?.trim(),
}));
await p.screenshot({ path: '/downloads/mobile/82-del-restored.png' });

// ===== 3) شريط الربط: سطر العدد + بلوك المسح =====
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'الجدول')?.click(); });
await W(1000);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'تعديل العلاقات')?.click(); });
await W(800);
const zero = await p.evaluate(() => document.querySelector('.boq-lk-count')?.textContent?.trim());
await p.evaluate(() => { const r = [...document.querySelectorAll('.gm-row')]; r[0]?.click(); });
await W(300);
await p.evaluate(() => { const r = [...document.querySelectorAll('.gm-row')]; r[2]?.click(); });
await W(500);
const bar = await p.evaluate(() => {
  const c = document.querySelector('.boq-lk-count');
  const d = document.querySelector('.boq-lk-danger');
  const db = d?.getBoundingClientRect();
  const sel = document.querySelector('.boq-lk-sel')?.getBoundingClientRect();
  const pair = document.querySelector('.boq-lk-pair')?.getBoundingClientRect();
  const cs = d ? getComputedStyle(d) : null;
  return {
    count: c?.textContent?.trim(), hint: document.querySelector('.gm-linkhint')?.textContent?.trim(),
    countBox: (() => { const r = c?.getBoundingClientRect(); return r && { w: Math.round(r.width), h: Math.round(r.height), font: getComputedStyle(c).fontSize, weight: getComputedStyle(c).fontWeight }; })(),
    danger: db && { top: Math.round(db.top), h: Math.round(db.height), w: Math.round(db.width), borderTop: cs.borderTopWidth, marginTop: cs.marginTop, dir: cs.flexDirection },
    gapFromPair: db && pair ? Math.round(db.top - pair.bottom) : null,
    selBottom: sel ? Math.round(sel.bottom) : null,
  };
});
await p.evaluate(() => { const c = document.querySelector('.boq-lk-count'); c?.scrollIntoView({ block: 'center' }); window.scrollBy(0, -60); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/83-linkbar-count.png' });
// الحالة اللي بيسأل فيها: اضغط «افصل كل روابط المشروع» مرة واحدة
await p.evaluate(() => { const btn = [...document.querySelectorAll('.boq-lk-danger .boq-btn')].find((x) => /افصل كل روابط المشروع/.test(x.textContent || '')); btn?.click(); });
await W(600);
const ask = await p.evaluate(() => ({
  label: document.querySelector('.boq-lk-danger-t')?.textContent?.trim(),
  btn: document.querySelector('.boq-lk-danger .boq-btn')?.textContent?.trim(),
  msg: document.querySelector('.boq-export-msg')?.textContent?.trim(),
  linksStillThere: document.querySelectorAll('.boq-linkedit-row').length,
}));
await p.evaluate(() => { document.querySelector('.boq-lk-danger')?.scrollIntoView({ block: 'center' }); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/84-danger-ask.png' });
// الغاء عشان ما نغيّرش حاجة
await p.evaluate(() => { const c = [...document.querySelectorAll('.boq-lk-danger .boq-btn')].find((x) => (x.textContent || '').trim() === 'إلغاء'); c?.click(); });
await W(400);

// ===== 4) عناصر لاصقة شفافة فوق المحتوى =====
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'البنود')?.click(); });
await W(800);
await p.evaluate(() => { window.scrollTo(0, 400); });
await W(500);
const bleed = await p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const s = getComputedStyle(el);
    if (s.position !== 'sticky' && s.position !== 'fixed') continue;
    const r = el.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) continue;
    if (r.top > 4 || r.bottom < 2) continue;
    out.push({ cls: (el.className || '').toString().slice(0, 60), pos: s.position, top: Math.round(r.top), h: Math.round(r.height), bg: s.backgroundColor, bgImage: s.backgroundImage.slice(0, 70), z: s.zIndex });
  }
  return out;
});
await p.screenshot({ path: '/downloads/mobile/85-scroll-bleed.png' });
console.log(JSON.stringify({ head, before, name, afterDel, afterUndo, zero, bar, ask, bleed }, null, 1));
await b.close();
