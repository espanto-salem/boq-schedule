import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const proj2=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
const errs=[];
p.on('pageerror',e=>errs.push('PAGEERROR: '+(e && e.stack ? e.stack.slice(0,600) : String(e).slice(0,400))));
p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE: '+m.text().slice(0,400))});
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
await p.evaluate((a,c)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'m1',list:[{id:'m1',name:'مصنع سونج',project:a,cloudId:'c1',role:'owner',savedAt:Date.now()},{id:'m2',name:'مقايسة الخصوص',project:c,savedAt:Date.now()-5000}]}))},proj,proj2);
await p.reload({waitUntil:'networkidle2'});await W(3000);
// افتح قائمة المزيد ثم المكتبة
const step1 = await p.evaluate(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()==='المزيد'); if(b){b.click(); return 'more'} const l=[...document.querySelectorAll('button,a')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); if(l){l.click(); return 'lib'} return 'none'});
await W(1500);
if (step1==='more') { await p.evaluate(()=>{const l=[...document.querySelectorAll('button,a')].find(x=>/مكتبة المشاريع/.test(x.textContent||'')); l&&l.click()}); await W(1500); }
const st = await p.evaluate(()=>{const m=document.querySelector('.boq-modal');return {crash:/حصلت مشكلة في عرض المشروع/.test(document.body.innerText), modal:!!m, rows:m?m.querySelectorAll('.boq-libtable tr, .boq-librow, [role=menuitem]').length:0, text:m?(m.innerText||'').replace(/\n+/g,' | ').slice(0,220):null}});
console.log(JSON.stringify({step1, ...st, errs:errs.slice(0,4)}, null, 1));
await b.close();
