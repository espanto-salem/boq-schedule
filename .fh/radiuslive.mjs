import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const TABS=['البنود','التكلفة','الإنتاجية','الجدول','المتابعة','الأطقم والتكلفة','التحليل'];
const p=await b.newPage(); await p.setViewport({width:1280,height:950,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
console.log('META',JSON.stringify(await p.evaluate(()=>({sha:document.querySelector('meta[name=boq-sha]')?.content||'',build:document.querySelector('meta[name=boq-build]')?.content||''}))));
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
const all={};
for(const t of TABS){
  await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a,div[role=button]')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t);
  await W(1500);
  const bad=await p.evaluate(()=>{
    const out=[];
    document.querySelectorAll('input,select,textarea').forEach(el=>{
      const r=el.getBoundingClientRect(); if(r.width<20||r.height<14) return;
      const cs=getComputedStyle(el); if(cs.display==='none') return;
      const rad=cs.borderTopLeftRadius;
      if(rad==='16px'||rad==='999px') return;
      const cls=(typeof el.className==='string'?el.className:'');
      const par=el.parentElement; const pcls=(typeof par?.className==='string'?par.className:'').split(' ').slice(0,2).join('.');
      out.push(el.tagName.toLowerCase()+'.'+cls.split(' ').slice(0,2).join('.')+'@'+pcls+' r='+rad+' h='+Math.round(r.height)+' w='+Math.round(r.width)+' '+(el.getAttribute('aria-label')||el.getAttribute('placeholder')||'').slice(0,14));
    });
    const cnt={};
    document.querySelectorAll('input,select,textarea').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width<20||r.height<14) return; const rad=getComputedStyle(el).borderTopLeftRadius; cnt[rad]=(cnt[rad]||0)+1;});
    return {bad: out, cnt};
  });
  console.log(`== ${t}  radii=${JSON.stringify(bad.cnt)}`);
  const uniq=[...new Set(bad.bad)];
  uniq.slice(0,8).forEach(x=>console.log('   ! '+x));
  if(uniq.length>8) console.log('   ... +'+(uniq.length-8));

}
await b.close();
