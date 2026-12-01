import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
for (const [tag,vp] of [['d',{width:1366,height:900}],['m',{width:390,height:844}]]) {
const p=await b.newPage(); await p.setViewport(vp);
p.on('pageerror',e=>console.log(tag,'pageerror',e.message)); p.on('console',m=>{if(m.type()==='error')console.log(tag,'console',m.text().slice(0,150))});
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x)x.click()},t);await sleep(500)};
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي');
for (const t of ['البنود','الإنتاجية','الجدول','التحليل','التكلفة','المتابعة','الإعدادات']) {
 await p.evaluate(t=>{const els=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim()===t);els.reverse()[0]&&els[0].click()},t); await sleep(500);
 const ov=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
 console.log(tag,t,'overflowX',ov);
}
await p.close();}
await b.close();
