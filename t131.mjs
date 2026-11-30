import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (n, c, x = '') => { c ? (pass++, console.log('PASS', n, x)) : (fail++, console.log('FAIL', n, x)); };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 900 });
p.on('pageerror', e => console.log('ERR', e.message.slice(0, 140)));
await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle2', timeout: 60000 });
const ver = await p.evaluate(async () => (await fetch('/version.json')).json().then(j => j.v).catch(() => ''));
console.log('VERSION', ver);
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); }); await sleep(3200);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-ob-choice')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(2200);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /ابدأ المشروع/.test(b.textContent)); x && x.click(); }); await sleep(1400);
const nav = async (t) => { await p.evaluate(t => { const e = [...document.querySelectorAll('button,a')].filter(e => e.textContent.trim().endsWith(t)); e.length && e[e.length - 1].click(); }, t); await sleep(1300); };
await nav('البنود');
const inp = await p.$('input[type=file][accept*=xlsx]'); await inp.uploadFile('/downloads/cng_test-92198497.xlsx'); await sleep(4200);
if (await p.$('.boq-imp')) { await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-imp button')].find(b => /مشروع جديد/.test(b.textContent)); x && x.click(); }); await sleep(4500); }
const dur = async () => p.evaluate(() => { const k = [...document.querySelectorAll('.boq-kpi')].find(x => /مدة المشروع/.test(x.innerText)); return k ? k.innerText.replace(/\D/g, '') : ''; });
const d0 = await dur();
const note0 = await p.evaluate(() => { const n = document.querySelector('.boq-note'); return n ? n.innerText : ''; });
console.log('D0', d0); console.log('NOTE', note0);
ok('import note says preliminary estimate', /تقدير مبدئي/.test(note0), note0.slice(0, 70));
await sleep(15000);
const d1 = await dur();
ok('no automatic AI mutation after import (15s)', d1 === d0, `${d0} -> ${d1}`);
const btn = await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /قدّر بالذكاء الاصطناعي/.test(b.textContent)); if (x) { x.click(); return true; } return false; });
ok('explicit AI button exists', btn);
let prev = null;
for (let i = 0; i < 9; i += 1) {
    await sleep(7000);
    prev = await p.evaluate(() => { const el = document.querySelector('.boq-adv-impact.is-pend'); return el ? el.innerText.slice(0, 240) : null; });
    if (prev) break;
}
console.log('PREVIEW', prev ? prev.replace(/\n/g, ' | ') : 'none');
const dPrev = await dur();
ok('preview shown before applying', !!prev);
ok('duration unchanged while preview pending', dPrev === d0, `${d0} -> ${dPrev}`);
await p.screenshot({ path: '/downloads/ai-preview.png' });
if (prev) {
    const applied = await p.evaluate(() => { const el = document.querySelector('.boq-adv-impact.is-pend'); if (!el) return false; const x = [...el.querySelectorAll('button')].find(b => /طبّق/.test(b.textContent)); if (x) { x.click(); return true; } return false; });
    await sleep(2500);
    const d2 = await dur();
    ok('apply button worked', applied, `${d0} -> ${d2}`);
    const undo = await p.evaluate(() => !!document.querySelector('.boq-adv-impact.is-bad'));
    ok('undo (back to rules) offered after apply', undo);
    await p.screenshot({ path: '/downloads/ai-applied.png' });
    await p.reload({ waitUntil: 'networkidle2' }); await sleep(4000);
    const d3 = await dur();
    ok('applied estimate persists after reload', d3 === d2, `${d2} -> ${d3}`);
}
console.log('version', ver, 'pass', pass, 'fail', fail);
await b.close();
