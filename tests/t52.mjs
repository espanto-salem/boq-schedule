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
console.log('on items page:',await p.evaluate(()=>!![...document.querySelectorAll('input')].find(x=>(x.placeholder||'').includes('اسم بند جديد'))));
// --- QA-9: qty 0 and -5 on the live add form
const clickAdd=async()=>{await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='+ إضافة بند');x&&x.click()});await sleep(400)};
const noteText=()=>p.evaluate(()=>{const n=[...document.querySelectorAll('.boq-note')].map(e=>e.innerText).join('|');return n});
const setField=(ph,val)=>p.evaluate((ph,val)=>{const i=[...document.querySelectorAll('input')].find(x=>((x.getAttribute('aria-label')||'')+'#'+(x.placeholder||'')).includes(ph));if(!i)return false;const s=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;s.call(i,val);i.dispatchEvent(new Event('input',{bubbles:true}));return true},ph,val);
ok('Q9 fields found',await setField('اسم بند','بند اختبار')&&await setField('الكمية','0'));
await clickAdd();
let n=await noteText();
ok('Q9a qty 0 shows Arabic message',/الكمية لازم تكون رقم أكبر من صفر/.test(n),n.slice(0,60));
await setField('الكمية','-5');
await clickAdd();
n=await noteText();
ok('Q9b qty -5 shows Arabic message',/الكمية لازم تكون رقم أكبر من صفر/.test(n),n.slice(0,60));

// --- QA-7: try to add P04 as predecessor of C01 via the item editor
// open C01's editor (first item row)
await p.evaluate(()=>{const r=[...document.querySelectorAll('.boq-item')].find(e=>/حفر وردم الأساسات/.test(e.textContent)); r&&r.click()});
await sleep(800);
let opened=await p.evaluate(()=>/بيبدأ بعد/.test(document.body.innerText));
if(!opened){ // try clicking a button/link containing the name
  await p.evaluate(()=>{const els=[...document.querySelectorAll('button,td,a,div')].filter(e=>e.children.length<6&&/حفر وردم الأساسات/.test(e.textContent)); els.length&&els[els.length-1].click()});
  await sleep(800);
  opened=await p.evaluate(()=>/بيبدأ بعد/.test(document.body.innerText));
}
ok('C1 item editor opens',opened);
if(opened){
  await p.evaluate(()=>{const s=[...document.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')==='بند سابق');const opt=[...s.options].find(o=>/P04|بلاط الأرضيات/.test(o.text));const st=Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set;st.call(s,opt.value);s.dispatchEvent(new Event('change',{bubbles:true}))});
  await sleep(200);
  await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='اربط');x&&x.click()});
  await sleep(500);
  const err=await p.evaluate(()=>{const w=[...document.querySelectorAll('.boq-warn')].map(e=>e.innerText).join('|');return w});
  ok('C2 cycle link rejected with named items',/مينفعش/.test(err)&&/حلقة مقفولة/.test(err)&&/حفر وردم/.test(err),err.slice(0,90));
  const noCycle=await p.evaluate(()=>!/اعتمادية دائرية/.test(document.body.innerText));
  ok('C3 no cycle created',noCycle);
  await p.screenshot({path:'/downloads/t52-cycle-reject.png'});
}
console.log(`\n== t52: ${pass} pass / ${fail} fail ==`);
await b.close();process.exit(fail?1:0);
