import puppeteer from 'puppeteer-core';
import fs from 'node:fs'; import crypto from 'node:crypto';
const AT = fs.readFileSync('/tmp/fb/at.txt', 'utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const rnd = crypto.randomBytes(4).toString('hex');
const pw = crypto.randomBytes(9).toString('base64url');
const ea = `qa-a-${rnd}@example.com`, eb = `qa-b-${rnd}@example.com`;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
async function mk(vp, mobile) { const ctx = await browser.createBrowserContext(); const p = await ctx.newPage(); p.on('pageerror', e => console.log('pageerror', e.message)); p.on('console', m => { if (/boq-/.test(m.text())) console.log('console', m.text()); }); await p.setViewport({ ...vp, isMobile: mobile, hasTouch: mobile }); await p.goto('https://boq-schedule.web.app/', { waitUntil: 'networkidle0' }); return { p, ctx }; }
const goSettings = async (p) => { await p.evaluate(() => [...document.querySelectorAll('.boq-side button, .boq-tabbar button, nav button')].find(b => b.textContent.includes('الإعدادات') && b.offsetParent).click()); await sleep(500); };
const typeIn = async (p, sel, v) => { await p.evaluate((sel, v) => { const i = document.querySelector(sel); i.scrollIntoView(); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); }, sel, v); };
const clickTxt = (p, t) => p.evaluate((t) => { const b = [...document.querySelectorAll('button')].find(x => (x.textContent.trim() === t || (t.length > 6 && x.textContent.includes(t))) && x.offsetParent && !x.disabled); if (!b) throw new Error('no btn ' + t); b.click(); }, t);
const msg = (p) => p.evaluate(() => document.querySelector('#boq-s-cloud .boq-export-msg')?.textContent);
async function signup(p, email) { await goSettings(p); await p.waitForFunction(() => document.querySelector('#boq-s-cloud input[type=email]'), { timeout: 15000 }).catch(async () => { await p.screenshot({ path: '/downloads/t6-dbg.png' }); console.log('dbg', await p.evaluate(() => document.querySelector('#boq-s-cloud')?.innerText.slice(0, 200))); }); await typeIn(p, '#boq-s-cloud input[type=email]', email); await typeIn(p, '#boq-s-cloud input[type=password]', pw); console.log('auth ui', await p.evaluate(() => document.querySelector('#boq-s-cloud')?.innerText.slice(0,120))); await clickTxt(p, 'حساب جديد'); await sleep(3500); console.log('signup:', await msg(p)); }
const A = await mk({ width: 1366, height: 860 }, false);
await signup(A.p, ea);
await clickTxt(A.p, 'احفظ المشروع ده في السحابة'); await sleep(3000); console.log('A enable:', await msg(A.p));
await A.p.screenshot({ path: '/downloads/t6-A-cloud.png' });
// get cloud id & set link access via UI
await A.p.evaluate(() => { const s = document.querySelector('#boq-s-cloud select'); s.value = 'view'; s.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(1500);
const cid = await A.p.evaluate(() => { const l = JSON.parse(localStorage.getItem('boq.projects.v1')); return l.list.find(x => x.cloudId).cloudId; });
// share by email to B as editor
await typeIn(A.p, '#boq-s-cloud input[placeholder="إيميل الشخص"]', eb);
await A.p.evaluate(() => { const sels = document.querySelectorAll('#boq-s-cloud .boq-share select'); const s = sels[sels.length - 1]; s.value = 'editor'; s.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(500); console.log('share btn state', await A.p.evaluate(() => [...document.querySelectorAll('#boq-s-cloud button')].map(b => b.textContent + (b.disabled ? '(d)' : '')).join('|'))); await clickTxt(A.p, 'شارك'); await sleep(2500); console.log('A share:', await msg(A.p));
// B on mobile
const B = await mk({ width: 390, height: 800 }, true);
await signup(B.p, eb);
// verify B's email via admin API (test only; real users verify by email)
const look = await (await fetch('https://identitytoolkit.googleapis.com/v1/projects/mira-39d2d/accounts:lookup', { method: 'POST', headers: { Authorization: 'Bearer ' + AT, 'Content-Type': 'application/json', 'X-Goog-User-Project': 'mira-39d2d' }, body: JSON.stringify({ email: [eb, ea] }) })).json();
const users = look.users || [];
for (const u of users) await fetch('https://identitytoolkit.googleapis.com/v1/projects/mira-39d2d/accounts:update', { method: 'POST', headers: { Authorization: 'Bearer ' + AT, 'Content-Type': 'application/json', 'X-Goog-User-Project': 'mira-39d2d' }, body: JSON.stringify({ localId: u.localId, emailVerified: true }) });
await B.p.reload({ waitUntil: 'networkidle0' }); await sleep(3000);
await goSettings(B.p); await sleep(6000);
await B.p.screenshot({ path: '/downloads/t6-B-list.png' });
console.log('B list text:', await B.p.evaluate(() => document.querySelector('#boq-s-cloud')?.innerText.slice(0, 400)));
await clickTxt(B.p, 'افتح'); await sleep(2500); console.log('B open:', await msg(B.p));
// B edits project name via rename (project select input) -> change start date in settings
await B.p.evaluate(() => { const i = document.querySelector('input[type=date]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, '2027-03-01'); i.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(3000); console.log('B sync note:', await B.p.evaluate(() => document.querySelector('#boq-s-cloud .boq-caption')?.textContent));
await B.p.screenshot({ path: '/downloads/t6-B-edit.png' });
// A should receive
await sleep(2500);
const aStart = await A.p.evaluate(() => document.querySelector('input[type=date]').value);
console.log('A start date after B edit:', aStart);
// non-member C via link only (view): should read but writes denied
const C = await mk({ width: 1000, height: 800 }, false);
await signup(C.p, `qa-c-${rnd}@example.com`);
await C.p.evaluate((cid) => { location.hash = '#/p/' + cid; }, cid); await C.p.reload({ waitUntil: 'networkidle0' }); await sleep(4000);
console.log('C link open:', await msg(C.p));
// direct rules check: C tries to write to project via SDK-less REST with its token
const tok = await C.p.evaluate(async () => { const dbs = await indexedDB.databases(); return dbs.map(d => d.name); });
console.log('C idb', tok.join(',').slice(0, 80));
// cleanup: delete test users
const all = await (await fetch('https://identitytoolkit.googleapis.com/v1/projects/mira-39d2d/accounts:lookup', { method: 'POST', headers: { Authorization: 'Bearer ' + AT, 'Content-Type': 'application/json', 'X-Goog-User-Project': 'mira-39d2d' }, body: JSON.stringify({ email: [ea, eb, `qa-c-${rnd}@example.com`] }) })).json();
console.log('cid', cid, 'test users', (all.users || []).length);
fs.writeFileSync('/tmp/t6-cleanup.json', JSON.stringify({ cid, users: (all.users || []).map(u => u.localId) }));
await browser.close();
