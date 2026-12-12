import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2400);
const seed = await p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('boq.projects.v1'));
  const src = lib.list[0];
  const proj = JSON.parse(JSON.stringify(src.project));
  const stages = proj.items.map((i) => i.stage ?? 0);
  const min = Math.min(...stages);
  const victim = proj.items.find((i) => (i.stage ?? 0) > min && (i.preds || []).length);
  if (!victim) return { ok: false };
  const before = victim.preds.length;
  victim.preds = [];
  const id = 'gate-test-1';
  const list = lib.list.filter((e) => e.id !== id).concat([{ id, name: 'اختبار بوابة الاعتماد', project: proj }]);
  localStorage.setItem('boq.projects.v1', JSON.stringify({ current: id, list }));
  return { ok: true, victim: victim.code + ' ' + victim.name, removed: before, stage: victim.stage, min };
});
await p.reload({ waitUntil: 'networkidle2' });
await W(2600);
const ui = await p.evaluate(() => {
  const t = document.body.innerText;
  return {
    proj: document.querySelector('.boq-top h1')?.textContent?.trim(),
    blockline: (t.match(/وده بيمنع اعتماد الجدول[^\n]{0,90}/) || [])[0] || null,
    cardTitle: (t.match(/الربط ناقص في[^\n]{0,40}/) || [])[0] || null,
  };
});
await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => /وده بيمنع اعتماد الجدول/.test(e.textContent || '') && e.children.length === 0); el?.scrollIntoView({ block: 'center' }); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/gate-1-items.png' });
// شاشة الجودة/الاعتماد
await p.evaluate(() => { const a = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'التحليل'); a?.click(); });
await W(2200);
const qual = await p.evaluate(() => {
  const t = document.body.innerText;
  return { score: (t.match(/الدرجة\s*[\d.]+\/100[^\n]{0,30}/) || [])[0] || null, verdict: (t.match(/غير صالح للاعتماد[^\n]{0,80}/) || [])[0] || null, unplaced: (t.match(/بند[^\n]{0,30}من مرحلة لاحقة[^\n]{0,60}/) || [])[0] || null };
});
await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => /غير صالح للاعتماد/.test(e.textContent || '') && e.children.length === 0); el?.scrollIntoView({ block: 'center' }); });
await W(500);
await p.screenshot({ path: '/downloads/mobile/gate-2-quality.png' });
console.log(JSON.stringify({ seed, ui, qual }, null, 1));
await b.close();
