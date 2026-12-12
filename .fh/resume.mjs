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
await W(2200);
const before = await p.evaluate(() => ({ lib: !!localStorage.getItem('boq.projects.v1'), chosen: localStorage.getItem('boq.chosen.v1'), hasApp: !!document.querySelector('.boq-main') }));
// نرجّع علامة «اختار» لأول مرة زي حالة ما بعد الدخول
await p.evaluate(() => { localStorage.setItem('boq.chosen.v1', 'false'); });
await p.reload({ waitUntil: 'networkidle2' });
await W(2600);
const after = await p.evaluate(() => ({
  picker: !!document.querySelector('.boq-ob-h'),
  pickerTitle: document.querySelector('.boq-ob-h')?.textContent?.trim(),
  app: !!document.querySelector('.boq-main'),
  kpi: [...document.querySelectorAll('.boq-kpis, .boq-kpi')].length,
  toast: document.querySelector('.boq-toast')?.textContent?.trim(),
  chosen: localStorage.getItem('boq.chosen.v1'),
}));
await p.screenshot({ path: '/downloads/mobile/resume-after-reload.png' });
// الحالة السلبية: مكتبة فاضية → الشاشة تظهر ومعاها سطر بيشرح
await p.evaluate(() => { localStorage.removeItem('boq.projects.v1'); localStorage.setItem('boq.chosen.v1', 'false'); });
await p.reload({ waitUntil: 'networkidle2' });
await W(2200);
const empty = await p.evaluate(() => ({
  picker: !!document.querySelector('.boq-ob-h'),
  caption: [...document.querySelectorAll('.boq-caption')].map((x) => x.textContent.trim()).filter((t) => /مفيش مشروع مفتوح|مربوط بحساب|مش قادرين نقراه/.test(t)),
}));
await p.screenshot({ path: '/downloads/mobile/resume-picker-line.png' });
console.log(JSON.stringify({ before, after, empty }, null, 1));
await b.close();
