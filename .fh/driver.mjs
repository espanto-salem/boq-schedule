import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:1});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(900);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/مشروع تجريبي/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{
  const k='boq.projects.v1'; const o=JSON.parse(localStorage.getItem(k)||'{}'); const r=(o.list||[])[0];
  const items=r.project.items.filter(x=>!/علاوة/.test(x.name||''));
  const last=items[items.length-1];
  items.push({id:'FC1',code:'16-1',name:'تركيب فقط صناديق حريق',unit:'عدد',qty:4,prod:0.03,crew:2,prodSrc:'lib',trade:'fire',stage:last.stage,preds:[{id:last.id,type:'FS',lag:0}]});
  r.project.items=items; r.project.demoSeed=undefined; r.project.log=[{at:Date.now(),text:'x'}];
  localStorage.setItem(k,JSON.stringify(o));
});
await p.reload({waitUntil:'networkidle2'});await W(3500);
const m=await p.evaluate(()=>{
  const d=document.querySelector('.boq-enddriver');
  const txt=document.body.innerText;
  return {banner:d?(d.innerText||'').replace(/\n+/g,' | ').slice(0,320):null, risk:d?d.className:'', verdict:(txt.match(/(صالح للاعتماد|صالح مبدئيًا|يحتاج مراجعة|غير صالح للاعتماد)/)||[])[0]||'', score:(txt.match(/(\d+(?:\.\d+)?)\s*\/\s*100/)||[])[0]||''};
});
console.log(JSON.stringify(m,null,1));
await p.screenshot({path:'/downloads/mobile/enddriver-1440.png'});
await b.close();
