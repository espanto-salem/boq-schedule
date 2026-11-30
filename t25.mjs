import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1366,height:900});
p.on('pageerror',e=>console.log('pageerror',e.message)); p.on('console',m=>{if(m.type()==='error')console.log('c',m.text().slice(0,200))});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x)x.click(); else console.log('nobtn',t)},t);await sleep(800)};
await clickT('ادخل كضيف');
console.log('ver',await p.evaluate(()=>document.querySelector('.boq-ver')?.textContent));
await clickT('مشروع تجريبي');
const sidebar=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[0]&&e[0].click()},t);await sleep(700)};
await sidebar('الإعدادات');
console.log('curing', await p.evaluate(()=>/فترة معالجة/.test(document.body.innerText)));
for(let i=1;i<=10;i++){
  await clickT('مشروع جديد').catch(()=>{});
  const inp=await p.$('input[type=file][accept*=xlsx]');
  if(!inp){console.log('noinput',i);break}
  const t0=Date.now(); await inp.uploadFile('/tmp/own.xlsx'); await sleep(2500);
  console.log(i, Date.now()-t0, 'ms', await p.evaluate(()=>(document.body.innerText.match(/\d+ (بند|نشاط)/g)||[]).slice(0,2).join(',')));
}
await p.screenshot({path:'/downloads/import10.png'});
await b.close();
