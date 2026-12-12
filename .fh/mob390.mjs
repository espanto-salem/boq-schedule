import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1200);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find((x) => /جرّب بدون حساب/.test(x.textContent || ''))?.click(); });
await W(1300);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /مشروع تجريبي/.test(x.textContent || ''))?.click(); });
await W(900);
await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === 'افتح')?.click(); });
await W(2400);
const ver = await p.evaluate(() => (document.body.innerText.match(/v\d{12}/) || [])[0] || null);
const shot = async (name) => { await W(500); await p.screenshot({ path: `/downloads/mobile/390-${name}.png`, fullPage: true }); };
const click = async (txt) => { await p.evaluate((t) => { const b2 = [...document.querySelectorAll('button,a')].find((x) => (x.textContent || '').trim() === t) || [...document.querySelectorAll('button,a')].find((x) => new RegExp(t).test(x.textContent || '')); b2?.click(); }, txt); await W(900); };
const out = {};

// 1) شاشة البنود + كارت الاستيراد
await click('البنود');
await p.evaluate(() => { const f = document.querySelector('input[type=file]'); f?.closest('.boq-card, .boq-group, section, div')?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); });
await shot('1-import');
out.items = await p.evaluate(() => ({ rows: document.querySelectorAll('.boq-irow:not(.is-head)').length, head: (() => { const h = document.querySelector('.boq-irow.is-head'); return h ? getComputedStyle(h).display : null; })() }));

// 2) الجدول: شريط الربط + محرر العلاقات
await click('الجدول');
await click('تعديل العلاقات');
await p.evaluate(() => { const r = [...document.querySelectorAll('.gm-row')]; r[0]?.click(); });
await W(300);
await p.evaluate(() => { const r = [...document.querySelectorAll('.gm-row')]; r[2]?.click(); });
await p.evaluate(() => { const c = document.querySelector('.boq-lk-count'); c?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -110); });
await shot('2-linkbar');
out.linkbar = await p.evaluate(() => ({ count: document.querySelector('.boq-lk-count')?.textContent?.trim(), pair: document.querySelector('.boq-lk-pair')?.innerText.replace(/\n+/g, ' ').slice(0, 60), danger: document.querySelector('.boq-lk-danger-t')?.textContent?.trim() }));
await p.evaluate(() => { document.querySelector('.boq-lk-danger')?.scrollIntoView({ block: 'end' }); });
await shot('3-linkbar-danger');

// 3) قائمة المراجعة
await click('مراجعة العلاقات');
await p.evaluate(() => { const el = [...document.querySelectorAll('div,section')].filter((e) => /الفحص المحلي/.test(e.textContent || '')).pop(); el?.scrollIntoView({ block: 'start' }); });
await shot('4-review');

// 4) المحاكاة + مطلوب النهارده
await click('سلاحك السري');
await W(1500);
await p.evaluate(() => { const t = document.querySelector('.boq-sim-track'); t?.scrollIntoView({ block: 'start' }); window.scrollBy(0, -80); });
await shot('5-sim');
out.sim = await p.evaluate(() => ({ day: document.querySelector('.boq-sim-daynum')?.textContent?.trim(), demand: document.querySelector('.boq-sim-demand')?.innerText.replace(/\n+/g, ' ').slice(0, 90) }));

// 5) التحليل
await click('التحليل');
await W(1200);
await shot('6-analysis');

// 5ب) التكلفة والمتابعة
await click('التكلفة');
await W(1000);
await shot('8-cost');
await click('المتابعة');
await W(1200);
await shot('9-followup');
await click('البنود');

// 6) المكتبة
await click('البنود');
await click('مكتبة المشاريع');
await shot('7-library');
out.lib = await p.evaluate(() => ({ open: !!document.querySelector('.boq-modal-back'), rows: document.querySelectorAll('.boq-libtable tr').length }));

// عرض الصفحة كله: مفيش فيض أفقي؟
out.overflow = await p.evaluate(() => ({ docW: document.documentElement.scrollWidth, winW: window.innerWidth }));
out.stamp = await p.evaluate(() => [...document.querySelectorAll('.boq-ver, .boq-verline')].map((x) => ({ t: x.textContent.trim(), top: Math.round(x.getBoundingClientRect().top + window.scrollY), pageH: document.documentElement.scrollHeight })));
console.log(JSON.stringify({ ver, ...out }, null, 1));
await b.close();
