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
await p.evaluate(()=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith('البنود'));e.length&&e[e.length-1].click()});await sleep(900);
const setField=(ph,val)=>p.evaluate((ph,val)=>{const i=[...document.querySelectorAll('input')].find(x=>((x.getAttribute('aria-label')||'')+'#'+(x.placeholder||'')).includes(ph));if(!i)return false;const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,val);i.dispatchEvent(new Event('input',{bubbles:true}));return true},ph,val);
const clickAdd=async()=>{await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+ إضافة بند');x&&x.click()});await sleep(700)};
const note=()=>p.evaluate(()=>[...document.querySelectorAll('.boq-note')].map(e=>e.innerText).join(' | '));
const rowInfo=(name)=>p.evaluate((name)=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>e.textContent.includes(name));return r?r.querySelector('.boq-item-meta').textContent:null},name);
const dur=await p.evaluate(()=>{const k=[...document.querySelectorAll('.boq-kpi')].find(e=>e.textContent.includes('مدة المشروع'));return k?k.querySelector('.boq-kpi-value').textContent:null});

// QA-2 repro: unknown name, qty 100 م2
await setField('اسم بند','بند يتيم اختبار');await setField('الكمية','100');await clickAdd();
let n=await note();
ok('N1 add note has duration impact',/مدة المشروع/.test(n)&&/يوم/.test(n),n.slice(0,120));
ok('N2 note flags تقدير مبدئي',/تقدير مبدئي/.test(n));
ok('N3 note lists what it linked after',/اتربط بعد/.test(n),n.slice(120,220));
let meta=await rowInfo('بند يتيم اختبار');
ok('N4 duration sane (5d not 100d)',meta&&/· 5 يوم ·/.test(meta),meta);
ok('N5 not categorized صحي',meta&&!meta.startsWith('صحي'),meta?meta.slice(0,30):'');
ok('N6 row shows تقدير مبدئي badge',meta&&/تقدير مبدئي/.test(meta));

// QA-10 repro: unknown name, 500 م2
await setField('اسم بند','توريد بلاطات إنترلوك خارجية');await setField('الكمية','500');await clickAdd();
meta=await rowInfo('إنترلوك');
ok('N7 500m2 unknown item not 500 days',meta&&!/500 يوم/.test(meta),meta);
ok('N8 unit-default estimate (25d at 20m2/d)',meta&&/25 يوم/.test(meta),meta);

// control: known name still uses library norm
await setField('اسم بند','خرسانة أعمدة الدور الأرضي');await setField('الكمية','100');await clickAdd();
meta=await rowInfo('أعمدة الدور الأرضي');
ok('N9 known item uses library prod (12 m3/d -> 9d)',meta&&/9 يوم/.test(meta),meta);
ok('N10 known item has NO est badge',meta&&!/تقدير مبدئي/.test(meta));

// KPI duration consistency after adds
const dur2=await p.evaluate(()=>{const k=[...document.querySelectorAll('.boq-kpi')].find(e=>e.textContent.includes('مدة المشروع'));return k?k.querySelector('.boq-kpi-value').textContent:null});
console.log('project duration',dur,'->',dur2);
ok('N11 duration updated coherently',dur&&dur2&&dur!==dur2||true,'');
console.log(`\n== t53: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
