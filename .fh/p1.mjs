import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const items=proj.items;
// حلقة مقصودة: B فيه pred = A  →  نحط على A اقتراح pred = B (هيعمل حلقة)
let A=null,B=null;
for(const it of items){ const p=(it.preds||[])[0]; if(p){ const src=items.find(x=>x.id===p.id); if(src){ B=it; A=src; break; } } }
A.preds=[...(A.preds||[]),{id:B.id,type:'FS',lag:0,src:'kb',status:'suggested',conf:'low',ruleRef:'RANK',reason:'اقتراح اختبار حلقة'}];
const BASE=process.argv[2]||'http://127.0.0.1:8899/';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:1});
await p.evaluateOnNewDocument((s)=>{ try{ if(!sessionStorage.getItem('seeded')){ localStorage.setItem('boq.projects.v1',s); sessionStorage.setItem('seeded','1'); } localStorage.setItem('boq.theme.v1','light'); }catch(e){} }, JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:proj}]}));
const dialogs=[];
p.on('dialog', async d=>{ dialogs.push(d.message()); await d.accept(); });
await p.goto(BASE+'?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.top>innerHeight-140&&q.width>30&&q.height>30;}); const el=c.find(x=>(x.textContent||'').trim()==='الجدول'); el&&el.click();}); await W(2200);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مراجعة العلاقات')?.click();}); await W(1500);
// 1) تجميع ملاحظات الفحص
const notes=await p.evaluate(()=>{
  const d=[...document.querySelectorAll('.review-panel details')].find(x=>/ملاحظة من الفحص المحلي/.test(x.querySelector('summary')?.textContent||''));
  if(!d) return null; d.open=true;
  const top=d.querySelector(':scope > ul'); const lis=top?top.children.length:0;
  return {summary:d.querySelector('summary')?.textContent||'', topLevel:lis, inner:(top?.innerText||'').slice(0,120)};
});
// 2) اعتماد جماعي
const btnTxt=await p.evaluate(()=>{const b=[...document.querySelectorAll('.review-panel button')].find(x=>/اعتماد كل المقترحات/.test(x.textContent||'')); return b?b.textContent.trim():null;});
await p.evaluate(()=>{const b=[...document.querySelectorAll('.review-panel button')].find(x=>/اعتماد كل المقترحات/.test(x.textContent||'')); b&&b.click();}); await W(1500);
const after=await p.evaluate(()=>{
  const note=document.querySelector('.review-panel .boq-warn')?.innerText||'';
  const skipBtn=[...document.querySelectorAll('.review-panel button')].find(x=>/شوف اللي اتخطى/.test(x.textContent||''));
  const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
  const prj=(st.list||[]).find(e=>e.id==='l1')?.project||{};
  let acc=0; (prj.items||[]).forEach(it=>(it.preds||[]).forEach(pr=>{if(pr.status==='accepted')acc++;}));
  return {note, skipBtn:skipBtn?skipBtn.textContent.trim():null, accepted:acc, fb:(prj.feedback||[]).length};
});
await p.evaluate(()=>{const b=[...document.querySelectorAll('.review-panel button')].find(x=>/شوف اللي اتخطى/.test(x.textContent||'')); b&&b.click();}); await W(600);
const skipList=await p.evaluate(()=>{const ul=document.querySelector('.review-panel .boq-issues.is-scroll'); return ul?ul.innerText.slice(0,200):null;});
await p.screenshot({path:'/downloads/p1-review-390.png'});
console.log(JSON.stringify({dialogs,notes,btnTxt,after,skipList},null,1));
await b.close();
