import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/p266.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.evaluateOnNewDocument((s)=>{try{ localStorage.setItem('boq.projects.v1',s);}catch(e){}},JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('http://127.0.0.1:8899/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2400);
await p.evaluate(()=>{const t=[...document.querySelectorAll('.boq-tabbar button')].find(b=>(b.textContent||'').trim()==='الجدول'); t&&t.click();});await W(2400);
await p.evaluate(()=>{const bt=[...document.querySelectorAll('button,a')].find(b=>(b.textContent||'').trim()==='مراجعة العلاقات'); bt&&bt.click();});await W(2500);
const head=await p.evaluate(()=>{const h=document.querySelector('.boq-queue-head'); return h?(h.innerText||'').replace(/\s+/g,' '):null;});
const local=await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('فحص محلي'); return i>=0?t.slice(i,i+180):null;});
// صوّر منطقة الأزرار (ارفض كل الاقتراحات)
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/ارفض كل الاقتراحات/.test(x.textContent||'')); if(b){b.scrollIntoView({block:'center'});}});await W(700);
await p.screenshot({path:'/downloads/v390-35-bulkreject-ui.png'});
const hasBtn=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/ارفض كل الاقتراحات/.test(x.textContent||'')); if(!b) return null; const q=b.getBoundingClientRect(); return {txt:(b.textContent||'').trim(), w:Math.round(q.width), h:Math.round(q.height)};});
console.log(JSON.stringify({head,local,hasBtn},null,1));
await b.close();
