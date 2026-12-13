import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
// 5 مقترحات مقصودة على بنود مفتوحة
const items=proj.items.map((it,i)=> it);
const secs={}; items.forEach((it,i)=>{const k=it.sec||''; if(!secs[k]) secs[k]=[]; secs[k].push(i)});
const names=Object.keys(secs).filter(k=>k);
const linked=new Set(); items.forEach(it=>(it.preds||[]).forEach(q=>{linked.add(it.id+'|'+q.id); linked.add(q.id+'|'+it.id)}));
let added=0;
for(let k=0;k+1<names.length && added<4;k++){
  const a=items[secs[names[k]][secs[names[k]].length-1]];
  const bIdx=secs[names[k+1]][0]; const b2=items[bIdx];
  if(linked.has(a.id+'|'+b2.id)) continue;
  items[bIdx]={...b2, preds:[...(b2.preds||[]), {id:a.id,type:'FS',lag:0,src:'kb',status:'suggested',conf:'low',ruleRef:'XSEC',reason:'اختبار جسر'}]};
  added++;
}
const p2={...proj, items};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:1000});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(800);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'p1',list:[{id:'p1',name:'مقايسة الخصوص',project:proj}]}))},p2);
await p.reload({waitUntil:'networkidle2'});await W(4200);
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2500);
const bar=await p.evaluate(()=>{const e=document.querySelector('.boq-sugbar'); const lib=JSON.parse(localStorage.getItem('boq.projects.v1')); const n=lib.list[0].project.items.reduce((a,it)=>a+(it.preds||[]).filter(q=>q.status==='suggested').length,0); return {bar:e?e.innerText.replace(/\s+/g,' '):null, storedSug:n, page:(document.querySelector('.boq-top h1')||{}).textContent}});
await p.evaluate(()=>{const e=document.querySelector('.boq-sugbar button'); e&&e.click()});await W(2500);
const q=await p.evaluate(()=>{const e=document.querySelector('.boq-queue'); return e?e.innerText.replace(/\s+/g,' ').slice(0,300):null});
const rev=await p.evaluate(()=>{const imp=document.querySelector('.boq-impact'); const all=[...document.querySelectorAll('button')].map(x=>(x.textContent||'').trim()).filter(t=>/اعتماد الكل|اعتمد الكل/.test(t)); return {impact:imp?imp.innerText.replace(/\s+/g,' '):null, acceptAll:all, rows:(document.body.innerText.match(/مقترحة من قاعدة التسلسل/g)||[]).length}});
console.log(JSON.stringify({bar,q,rev},null,1));
await p.screenshot({path:'/downloads/mobile/sugbar.png'});
await b.close();
