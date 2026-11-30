import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{const r=await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x){x.click();return 1}return 0},t);if(!r)console.log('nobtn',t);await sleep(900)};
const side=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[e.length-1].click()},t);await sleep(800)};
// signup
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com', pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await clickT('حساب جديد');await sleep(2500);
console.log('signup msg/state:',await p.evaluate(()=>(document.querySelector('.boq-export-msg')?.innerText||'')+' | '+(/تحب تبدأ/.test(document.body.innerText)?'choose-step':'other')));
await clickT('مشروع تجريبي'); await sleep(800);
console.log('in app after signup:',await p.evaluate(()=>/البنود/.test(document.body.innerText)));
// gantt label
await side('الجدول');
console.log('gantt label widths',await p.evaluate(()=>[...document.querySelectorAll('.boq-glabel.is-item .boq-gname')].slice(0,4).map(e=>e.scrollWidth+'/'+e.clientWidth+'h'+e.scrollHeight+'/'+e.clientHeight).join(' ')));
await p.evaluate(()=>document.querySelector('.boq-gantt')?.scrollIntoView());await sleep(300);
await p.screenshot({path:'/downloads/m-gantt.png'});
// project box
await p.evaluate(()=>window.scrollTo(0,0));await sleep(300);await p.screenshot({path:'/downloads/m-top.png'});
// export flow xlsx
await clickT('تصدير تقرير');
const t0=Date.now();
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-modal button')].find(b=>/Excel/.test(b.textContent)&&!/تصدير تقرير/.test(b.textContent)); x&&x.click()});
await sleep(700);
console.log('busy indicator:',await p.evaluate(()=>!!document.querySelector('.boq-prog')),await p.evaluate(()=>document.querySelector('.boq-export-msg')?.innerText));
await p.screenshot({path:'/downloads/m-export-busy.png'});
await p.waitForFunction(()=>!document.querySelector('.boq-modal')&&document.querySelector('.boq-toast'),{timeout:60000}).catch(()=>console.log('modal/toast not as expected'));
console.log('export took',Date.now()-t0,'ms; toast:',await p.evaluate(()=>document.querySelector('.boq-toast')?.innerText),'modal open:',await p.evaluate(()=>!!document.querySelector('.boq-modal')));
await p.screenshot({path:'/downloads/m-toast.png'});
await sleep(4500);
console.log('toast gone after 4s:',await p.evaluate(()=>!document.querySelector('.boq-toast')));
console.log('errs',errs);
await b.close();
