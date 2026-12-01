import puppeteer from 'puppeteer-core'; import crypto from 'node:crypto'; import fs from 'node:fs';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const pw = crypto.randomBytes(9).toString('base64url'); const em = `qa-p-${crypto.randomBytes(3).toString('hex')}@example.com`;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const set = (p, sel, v) => p.evaluate((sel, v) => { const i = document.querySelector(sel); const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, sel, v);
const go = (p) => p.evaluate(() => [...document.querySelectorAll('.boq-side button')].find(b => b.textContent.includes('الإعدادات')).click());
async function open() { const c = await browser.createBrowserContext(); const p = await c.newPage(); await p.setViewport({ width: 1366, height: 900 }); await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle0' }); await go(p); await sleep(1500); return p; }
let p = await open();
await set(p, '#boq-s-cloud input[type=email]', em); await set(p, '#boq-s-cloud input[type=password]', pw);
await p.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'حساب جديد').click()); await sleep(3500);
await set(p, 'input[placeholder="الاسم"]', 'م. اختبار'); await set(p, 'input[placeholder="الشركة"]', 'شركة الاختبار'); await sleep(4500);
console.log('sidebar:', await p.evaluate(() => document.querySelector('.boq-logo small').textContent));
// second device: fresh context, sign in
const p2 = await open();
await set(p2, '#boq-s-cloud input[type=email]', em); await set(p2, '#boq-s-cloud input[type=password]', pw);
await p2.evaluate(() => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'دخول').click()); await sleep(6000);
console.log('device2 sidebar:', await p2.evaluate(() => document.querySelector('.boq-logo small').textContent));
console.log('device2 fields:', await p2.evaluate(() => [...document.querySelectorAll('input[placeholder="الاسم"],input[placeholder="الشركة"]')].map(i => i.value)));
fs.writeFileSync('/tmp/qa-p.txt', em);
await browser.close();
