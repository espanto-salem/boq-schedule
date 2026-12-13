import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const musong=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const proj=JSON.parse(readFileSync('/tmp/proj.json','utf8'));
// مشروع الـ119 + 4 مقترحات
const items=proj.items.map(it=>it);
const secs={}; items.forEach((it,i)=>{const k=it.sec||''; if(!secs[k]) secs[k]=[]; secs[k].push(i)});
const names=Object.keys(secs).filter(k=>k); const linked=new Set();
items.forEach(it=>(it.preds||[]).forEach(q=>{linked.add(it.id+'|'+q.id); linked.add(q.id+'|'+it.id)}));
let added=0;
for(let k=0;k+1<names.length&&added<4;k++){const a=items[secs[names[k]].at(-1)];const bi=secs[names[k+1]][0];if(linked.has(a.id+'|'+items[bi].id))continue;items[bi]={...items[bi],preds:[...(items[bi].preds||[]),{id:a.id,type:'FS',lag:0,src:'kb',status:'suggested',conf:'low',ruleRef:'XSEC',reason:'تسلسل الأقسام: آخر بند في القسم الأول قبل أول بند في اللي بعده'}]};added++;}
const p119={...proj,items};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
const run=async(project,label)=>{
  await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(700);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(800);
  await p.evaluate((pj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'z1',list:[{id:'z1',name:'مشروع',project:pj}]}))},project);
  await p.reload({waitUntil:'networkidle2'});await W(3400);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2000);
  const m=await p.evaluate(()=>{const f=document.querySelector('.gm-row,.boq-grow'); const pill=document.querySelector('.boq-sugpill'); const bar=document.querySelector('.boq-sugbar'); return {firstRow:f?Math.round(f.getBoundingClientRect().top+scrollY):null, pill:pill?pill.innerText.replace(/\s+/g,' '):null, bar:bar?1:0, sw:document.documentElement.scrollWidth}});
  console.log(label, JSON.stringify(m));
};
await run(musong,'musong');
await run(p119,'p119+4');
// حالة نهاية الطابور
await p.evaluate(()=>{const e=document.querySelector('.boq-sugpill'); e&&e.click()});await W(2200);
for(let i=0;i<5;i++){ await p.evaluate(()=>{const b=[...document.querySelectorAll('.boq-queue button')].find(x=>/اللي بعده/.test(x.textContent||'')); b&&b.click()}); await W(400); }
const done=await p.evaluate(()=>{const q=document.querySelector('.boq-queue'); return q?q.innerText.replace(/\s+/g,' ').slice(0,140):null});
console.log('queueEnd', JSON.stringify(done));
await b.close();
