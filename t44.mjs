import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1366,height:900});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t));if(x)x.click()},t);await sleep(900)};
const side=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[e.length-1].click()},t);await sleep(1000)};
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي'); await sleep(1200);
// caption before any rates date (demo has rates but no ratesDate)
await side('التكلفة');
console.log('caption before:',await p.evaluate(()=>document.body.innerText.match(/تاريخ الأسعار:[^\n]*/)?.[0]));
// inject full state: ratesDate + capacity + cash + delays
await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1'));const pr=l.list[0].project;pr.ratesDate='2026-11-30';pr.capacity=17;pr.cash={advance:10,retention:5,tax:14};pr.delays=[{id:'d1',date:'2026-11-20',text:'تأخير اختبار',party:'المقاول',cls:'non',days:3}];localStorage.setItem('boq.projects.v1',JSON.stringify(l));});
await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
const st=await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1'));const pr=l.list[0].project;return {ratesDate:pr.ratesDate,capacity:pr.capacity,cash:pr.cash,delays:pr.delays}});
console.log('persisted:',JSON.stringify(st));
await side('التكلفة');
console.log('caption after reload:',await p.evaluate(()=>document.body.innerText.match(/تاريخ الأسعار:[^\n]*/)?.[0]));
console.log('cash inputs visible:',await p.evaluate(()=>/دفعة مقدمة|مقدم/.test(document.body.innerText)&&/14/.test(document.body.innerText)));
await side('المتابعة');
console.log('delay row survives:',await p.evaluate(()=>document.body.innerText.includes('تأخير اختبار')));
await side('الإنتاجية');
console.log('capacity survives:',await p.evaluate(()=>document.body.innerText.includes('17')));
console.log('pageerrors',errs);
await b.close();
