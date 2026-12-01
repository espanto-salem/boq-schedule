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
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('مشروع تجريبي'));x&&x.click()});await sleep(1200);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};
await nav('البنود');
ok('O1 demo starts with no orphan warning',await p.evaluate(()=>!/مش مربوطة كويس/.test(document.body.innerText)));
// open بلاط الأرضيات editor and remove all its pred chips
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/بلاط الأرضيات/.test(e.textContent));r&&r.click()});await sleep(700);
const chipsRemoved=await p.evaluate(()=>{const btns=[...document.querySelectorAll('.boq-depcard .boq-depdel')];btns.forEach(c=>c.click());return btns.length});
await sleep(700);
console.log('removed chips:',chipsRemoved);
ok('O2 orphan warning appears on items tab',await p.evaluate(()=>/مش مربوطة كويس/.test(document.body.innerText)&&/من غير سابق/.test(document.body.innerText)));
ok('O3 warning names the item',await p.evaluate(()=>/بلاط الأرضيات/.test(document.body.innerText)));
await p.screenshot({path:'/downloads/t54-orphan.png'});
await nav('الجدول');
ok('O4 warning also on schedule tab',await p.evaluate(()=>/مش مربوطة كويس/.test(document.body.innerText)));
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/اربطهم تلقائي/.test(b.textContent));x&&x.click()});await sleep(1000);
const after=await p.evaluate(()=>({warn:/مش مربوطة كويس/.test(document.body.innerText),toast:document.querySelector('.boq-toast')?.innerText||''}));
ok('O5 one-tap auto-link clears warning',!after.warn,after.toast.slice(0,80));
ok('O6 toast reports new links',/رابط جديد/.test(after.toast),after.toast.slice(0,80));
await nav('البنود');
ok('O7 items tab clean too',await p.evaluate(()=>!/مش مربوطة كويس/.test(document.body.innerText)));
// A02 linked again?
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/بلاط الأرضيات/.test(e.textContent));r&&r.click()});await sleep(700);

if(await p.evaluate(()=>!document.querySelector('.boq-deps'))){await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/بلاط الأرضيات/.test(e.textContent));r&&r.click()});await sleep(700)}
ok('O8 item has preds again',await p.evaluate(()=>document.querySelectorAll('.boq-depcard').length>0));
console.log(`\n== t54: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
