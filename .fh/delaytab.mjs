import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const BASE=process.argv[2]||'http://127.0.0.1:8899/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const res={};
for(const vw of [390,1024,1280]){
  const p=await b.newPage(); await p.setViewport({width:vw,height:900,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto(BASE+'?r='+Date.now()+vw,{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='المتابعة'); el&&el.click();}); await W(2200);
  const rows=await p.evaluate(()=>{
    const f=document.querySelector('.boq-delay-add'); if(!f) return null;
    const nameOf=(el)=>el.getAttribute('aria-label')|| (el.parentElement&&el.parentElement.textContent||'').trim().slice(0,14) || el.textContent.trim().slice(0,14);
    const list=[];
    f.querySelectorAll('input,select,button,.boq-datef').forEach(el=>{
      const r=el.getBoundingClientRect(); const cs=getComputedStyle(el);
      list.push({name:(el.getAttribute('aria-label')||el.textContent||'').trim().slice(0,22)||el.tagName.toLowerCase(),
        tag:el.tagName.toLowerCase()+'.'+(typeof el.className==='string'?el.className.split(' ')[0]:''),
        h:Math.round(r.height), r:cs.borderTopLeftRadius, border:cs.borderTopWidth==='0px'?'(مفيش إطار)':cs.borderTopColor, w:Math.round(r.width)});
    });
    return list;
  });
  res[vw]=rows;
  await p.close();
}
console.log(JSON.stringify(res,null,1));
await b.close();
