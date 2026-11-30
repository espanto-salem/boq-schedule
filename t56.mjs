import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1440,height:900});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/تجريبي/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};
await nav('البنود');
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/بلاط الأرضيات/.test(e.textContent));r&&r.click()});await sleep(900);
await p.screenshot({path:'/downloads/t56-before-add.png'});
ok('D1 sentence cards render',await p.evaluate(()=>document.querySelectorAll('.boq-depcard .boq-depsentence').length>0));
ok('D2 sentence is plain Arabic',await p.evaluate(()=>/بيبدأ بعد ما|يبدأ أول ما|بيخلص/.test(document.querySelector('.boq-depsentence')?.innerText||'')));
ok('D3 old pred dropdown gone',await p.evaluate(()=>!document.querySelector('select[aria-label="بند سابق"]')));
// search picker
await p.type('input[aria-label="ابحث عن البند السابق"]','جبس');await sleep(500);
ok('D4 search filters',await p.evaluate(()=>{const o=[...document.querySelectorAll('.boq-depoption')];return o.length>0&&o.every(e=>/جبس/.test(e.innerText))}),'');
await p.evaluate(()=>{const o=[...document.querySelectorAll('.boq-depoption')][0];o&&o.click()});await sleep(400);
ok('D5 chosen pred shown',await p.evaluate(()=>/السابق المختار/.test(document.body.innerText)));
ok('D6 type cards appear',await p.evaluate(()=>document.querySelectorAll('.boq-typecard').length===4));
// pick SS and lag +2
await p.evaluate(()=>{const c=[...document.querySelectorAll('.boq-typecard')].find(e=>/يبدأوا مع بعض/.test(e.textContent));c&&c.click()});await sleep(300);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-lagbtn')].find(b=>b.textContent.trim()==='+');x&&x.click();x&&x.click()});await sleep(400);
ok('D7 live preview appears',await p.evaluate(()=>/لو اتحط الرابط: البند هيبدأ يوم/.test(document.body.innerText)),'');
await p.screenshot({path:'/downloads/t56-preview.png'});
const before=await p.evaluate(()=>document.querySelectorAll('.boq-depcard').length);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/اربط البندين/.test(b.textContent));x&&x.click()});await sleep(900);
const after=await p.evaluate(()=>document.querySelectorAll('.boq-depcard').length);
ok('D8 link added',after===before+1,`before=${before} after=${after}`);
ok('D9 new sentence mentions SS wording',await p.evaluate(()=>/بعد بداية/.test(document.body.innerText)));
// delete it then undo
await p.evaluate(()=>{const cs=[...document.querySelectorAll('.boq-depcard')];const t=cs.find(c=>/بعد بداية/.test(c.innerText));t&&t.querySelector('.boq-depdel').click()});await sleep(700);
ok('D10 undo banner appears',await p.evaluate(()=>/تراجع عن المسح/.test(document.body.innerText)));
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/تراجع عن المسح/.test(b.textContent));x&&x.click()});await sleep(700);
ok('D11 undo restores the link',await p.evaluate(()=>/بعد بداية/.test(document.body.innerText)));
// mobile pass
await p.setViewport({width:390,height:844});await sleep(600);
ok('D12 mobile renders cards',await p.evaluate(()=>document.querySelectorAll('.boq-depcard').length>0&&!/undefined/.test(document.body.innerText)));
await p.screenshot({path:'/downloads/t56-mobile.png',fullPage:false});
console.log(`\n== t56: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
