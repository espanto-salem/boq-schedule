import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
import { execSync } from 'child_process';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL0 = 'https://boq-schedule.web.app/';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name, extra); } else { fail++; console.log('FAIL', name, extra); } };

const ver = () => JSON.parse(execSync('curl -s "https://boq-schedule.web.app/version.json?x=' + Date.now() + '"').toString()).v;
const v0 = ver();
console.log('live version at start:', v0);

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(URL0, { waitUntil: 'networkidle2', timeout: 60000 });
const em = 'qa-' + crypto.randomBytes(4).toString('hex') + '@example.com', pw = crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]', em); await p.type('input[type=password]', pw);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('حساب جديد')); x && x.click(); });
await sleep(3500);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => b.textContent.includes('مشروع تجريبي')); x && x.click(); });
await sleep(1200);
const appBuild = await p.evaluate(() => document.querySelector('script[src^="main.js"]')?.src || '');
console.log('tab running build:', appBuild);

// deploy a NEW build while the tab stays open
console.log('deploying new build...');
execSync('cd /downloads/boq-web && node build.mjs >/dev/null 2>&1 && cd /tmp/fb/app && rm -rf dist && cp -r /downloads/boq-web/dist dist && npx -y firebase-tools@latest --token "$(cat /tmp/fb/refresh.txt)" deploy --only hosting:boq-schedule --project mira-39d2d 2>&1 | grep -E "Deploy c|rror"', { stdio: ['ignore', 'pipe', 'pipe'], shell: '/bin/bash' });
let v1 = v0;
for (let i = 0; i < 20 && v1 === v0; i += 1) { await sleep(3000); v1 = ver(); }
console.log('live version now:', v1);
ok('T1 new version actually deployed', v1 !== v0, `${v0} -> ${v1}`);

// simulate the real failure: after a deploy the OLD chunk files are gone -> 404
let blockChunks = true;
await p.setRequestInterception(true);
p.on('request', req => {
    if (blockChunks && req.url().includes('/chunks/')) req.respond({ status: 404, body: 'gone' });
    else req.continue();
});
p.on('framenavigated', () => { blockChunks = false; }); // after reload the new build's chunks exist

// stale tab: open export dialog -> warning should appear
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); x && x.click(); });
await sleep(2500);
const warn = await p.evaluate(() => document.querySelector('.boq-modal .boq-export-msg.is-err')?.innerText || '');
ok('T2 stale warning in dialog', /نسخة جديدة/.test(warn) && /حدّث الصفحة/.test(warn), warn.slice(0, 80));
await p.screenshot({ path: '/downloads/t48-stale-warn.png' });

// click PDF export anyway -> old chunks 404 -> version check -> auto reload
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-modal button')].find(b => /تنزيل PDF/.test(b.textContent)); x && x.click(); });
const reloaded = await p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }).then(() => true).catch(() => false);
ok('T3 stale tab auto-reloads once', reloaded);
await sleep(3000);
const after = await p.evaluate(() => ({ loggedIn: /البنود/.test(document.body.innerText), build: document.querySelector('script[src^="main.js"]')?.src || '', modal: !!document.querySelector('.boq-modal') }));
ok('T4 after reload: app up, still logged in', after.loggedIn, after.build);
ok('T5 reload landed on new build', after.build.includes(v1), `${after.build} vs ${v1}`);
const projKept = await p.evaluate(() => /مشروع تجريبي|البنود/.test(document.body.innerText));
ok('T6 no data loss after forced reload', projKept);

// export now works on the fresh build
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => /تصدير تقرير/.test(b.textContent)); x && x.click(); });
await sleep(1500);
const warn2 = await p.evaluate(() => !!document.querySelector('.boq-modal .boq-export-msg.is-err'));
ok('T7 no stale warning on fresh build', !warn2);
await p.evaluate(() => { const x = [...document.querySelectorAll('.boq-modal button')].find(b => /تنزيل PDF/.test(b.textContent)); x && x.click(); });
const done = await p.waitForFunction(() => !document.querySelector('.boq-modal') && !!document.querySelector('.boq-toast'), { timeout: 120000 }).catch(() => null);
const msg = await p.evaluate(() => document.querySelector('.boq-toast')?.innerText || document.querySelector('.boq-modal .boq-export-msg')?.innerText || '');
ok('T8 PDF export works after reload', !!done && /تم التنزيل/.test(msg), msg.slice(0, 60));
ok('T9 no page errors through the whole flow', errs.length === 0, errs.join('|').slice(0, 150));

console.log(`\n== t48: ${pass} pass / ${fail} fail ==`);
await b.close();
process.exit(fail ? 1 : 0);
