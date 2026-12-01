import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const sizes=[['360',{width:360,height:740}],['768',{width:768,height:1024}],['d',{width:1366,height:900}]];
for (const [tag,vp] of sizes) {
 const p=await b.newPage(); await p.setViewport(vp);
 p.on('pageerror',e=>console.log(tag,'pageerror',e.message)); p.on('dialog',d=>d.accept());
 await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
 await p.evaluate(()=>localStorage.clear()); await p.reload({waitUntil:'networkidle0'}); await sleep(1200);
 const clickT=async t=>{await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x)x.click()},t);await sleep(600)};
 await clickT('ادخل كضيف'); await clickT('مشروع جديد');
 // date field typing
 await p.evaluate(()=>{const i=document.querySelectorAll('.boq-datef input[type=text]')[0]; i.focus();});
 await p.click('.boq-datef input[type=text]'); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await p.keyboard.type('31/02/2027'); await p.keyboard.press('Tab'); await sleep(300);
 const bad=await p.evaluate(()=>!!document.querySelector('.boq-bad'));
 await p.click('.boq-datef input[type=text]'); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await p.keyboard.type('15/03/2027'); await p.keyboard.press('Tab'); await sleep(300);
 const ok=await p.evaluate(()=>!document.querySelector('.boq-bad')&&document.querySelector('.boq-datef input[type=date]').value);
 console.log(tag,'date invalid flagged',bad,'valid iso',ok);
 if(tag==='360') await p.screenshot({path:'/downloads/m360-setup.png'});
 // step click back
 await p.evaluate(()=>{const s=[...document.querySelectorAll('.boq-ob-steps span')][1]; s&&s.click()}); await sleep(500);
 console.log(tag,'step2 click ->', await p.evaluate(()=>/مشروع تجريبي \(Demo\)/.test(document.body.innerText)));
 await clickT('مشروع تجريبي'); await sleep(800);
 const nav=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[0]&&e[0].click()},t);await sleep(700)};
 for (const t of ['البنود','الجدول','التحليل','التكلفة','المتابعة','الإعدادات']) { await nav(t); const ov=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth); console.log(tag,t,'overflowX',ov); if (tag!=='d'&&['الجدول','التكلفة'].includes(t)) await p.screenshot({path:`/downloads/m${tag}-${t}.png`}); }
 if(tag==='d'){
  await nav('الإعدادات');
  await clickT('MS Project (XML)'); console.log('xml note:', await p.evaluate(()=>(document.body.innerText.match(/اتنزّل الملف بعد فحصه[^\n]*|ملف التصدير ما اتنزّلش[^\n]*/)||['NONE'])[0].slice(0,200)));
  await clickT('Primavera (XER)'); console.log('xer note:', await p.evaluate(()=>(document.body.innerText.match(/اتنزّل الملف بعد فحصه[^\n]*|ملف التصدير ما اتنزّلش[^\n]*/)||['NONE'])[0].slice(0,200)));
  await nav('التكلفة'); await p.screenshot({path:'/downloads/cost-final.png',fullPage:false});
  console.log('top3', await p.evaluate(()=>/أعلى 3 دفعات شهرية/.test(document.body.innerText)), 'date note', await p.evaluate(()=>/تاريخ الأسعار/.test(document.body.innerText)));
 }
 await p.close();
}
await b.close();
