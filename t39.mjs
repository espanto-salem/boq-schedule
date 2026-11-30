import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t));if(x)x.click()},t);await sleep(900)};
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي');
for(const t of ['الإنتاجية','التكلفة','المتابعة']){
  await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[e.length-1].click()},t); await sleep(1000);
  const bad=await p.evaluate(()=>{const out=[];document.querySelectorAll('button,a,select,input:not([type=file]):not([type=hidden])').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return;if(getComputedStyle(e).visibility==='hidden')return;if(r.height<39.5||r.width<39.5)out.push(`${e.tagName}.${(e.className+'').split(' ').join('.')} "${(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,20)}" ${Math.round(r.width)}x${Math.round(r.height)}`)});
  return out});
  console.log(t,'under40:',bad.length); bad.slice(0,8).forEach(x=>console.log('  ',x));
}
await b.close();
