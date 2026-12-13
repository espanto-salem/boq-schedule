import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const BASE=process.argv[2]||'http://127.0.0.1:8899/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const TABS=['البنود','التكلفة','الإنتاجية','الجدول','المتابعة','الأطقم والتكلفة','التحليل'];
for(const vw of [390,1280]){
  const p=await b.newPage(); await p.setViewport({width:vw,height:900,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
  await p.goto(BASE+'?r='+Date.now()+vw,{waitUntil:'networkidle2'});await W(900);
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
  for(const t of TABS){
    await p.evaluate((t)=>{const c=[...document.querySelectorAll('button,a,div[role=button]')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()===t); el&&el.click();},t);
    await W(1500);
    const r=await p.evaluate(()=>{
      const small=[];
      document.querySelectorAll('button,a,select,input[type=checkbox],input[type=radio]').forEach(el=>{
        const q=el.getBoundingClientRect(); const cs=getComputedStyle(el);
        if(cs.display==='none'||cs.visibility==='hidden'||q.width===0) return;
        if(q.width<44||q.height<44) small.push({t:(el.textContent||'').trim().slice(0,16)||el.getAttribute('aria-label')||el.tagName.toLowerCase(), w:Math.round(q.width), h:Math.round(q.height), cls:(typeof el.className==='string'?el.className.split(' ').slice(0,2).join('.'):'')});
      });
      const clipped=[];
      document.querySelectorAll('.boq-legend *, .boq-lgd, span, td, li').forEach(el=>{
        if(el.children.length) return;
        const cs=getComputedStyle(el);
        if(cs.overflow==='visible' && el.scrollWidth<=el.clientWidth+2) return;
        if(el.scrollWidth>el.clientWidth+2 && cs.whiteSpace!=='normal') clipped.push({txt:(el.textContent||'').trim().slice(0,22), sw:el.scrollWidth, cw:el.clientWidth, cls:(typeof el.className==='string'?el.className.split(' ').slice(0,2).join('.'):'')});
      });
      return {small:small.slice(0,8), smallCount:small.length, clipped:clipped.slice(0,6), clippedCount:clipped.length};
    });
    console.log(`== ${vw} ${t} small=${r.smallCount} clipped=${r.clippedCount}`);
    r.small.forEach(x=>console.log('   s '+x.t+' '+x.w+'x'+x.h+' '+x.cls));
    r.clipped.forEach(x=>console.log('   c "'+x.txt+'" sw='+x.sw+' cw='+x.cw+' '+x.cls));
  }
  await p.close();
}
await b.close();
