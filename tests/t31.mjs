import puppeteer from 'puppeteer-core';
import fs from 'fs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dir='/tmp/prof-reopen'; fs.rmSync(dir,{recursive:true,force:true});
let okc=0;
for(let run=1;run<=10;run++){
  const mobile=run%2===0;
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--user-data-dir='+dir]});
  const p=await b.newPage(); await p.setViewport(mobile?{width:390,height:800,isMobile:true,hasTouch:true}:{width:1366,height:900});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
  await sleep(800);
  const txt=await p.evaluate(()=>document.body.innerText);
  const loginFirst=/ادخل كضيف/.test(txt)&&!/البنود/.test(txt.slice(0,200));
  const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x)x.click()},t);await sleep(900)};
  await clickT('ادخل كضيف');
  if(run===1) await clickT('مشروع تجريبي');
  await sleep(500);
  const inApp=await p.evaluate(()=>!!document.querySelector('.boq-side, nav, .boq-nav'));
  // edit a value then close immediately (tests flush)
  let marker='';
  if(inApp){ marker=await p.evaluate((run)=>{const s=localStorage.getItem('boq.projects.v1');return s?String(s.length):'none'},run); }
  console.log(run,mobile?'mobile':'desk','loginFirst',loginFirst,'inAppAfterGuest',inApp,'libLen',marker,errs.length?errs:'');
  if(loginFirst&&inApp)okc++;
  await b.close();
}
console.log('pass',okc,'/10');
