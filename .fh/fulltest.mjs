import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); p.on('dialog', async d=>{ await d.accept(); }); p.on('pageerror',e=>console.log('PAGEERROR '+e.message));
await p.evaluateOnNewDocument(()=>{
  try{
    if(!sessionStorage.getItem('seeded')){
      localStorage.clear(); localStorage.setItem('boq.theme.v1','light');
      // 12 مشروع بحجم إجمالي ~4.9 مليون حرف (فراغ ~330 ألف) — حالة الجهاز المشغول
      const filler='بند خرسانة مسلحة للقواعد والسملات والأسقف '.repeat(10000);
      const list=[]; for(let i=1;i<=12;i++){ list.push({id:'p'+i,name:'مشروع '+i,project:{name:'مشروع '+i,start:'2026-12-20',weekend:[5,6],items:[{id:'x'+i,name:filler,qty:1,unit:'م3',dur:1,preds:[]}],feedback:[]}}); }
      localStorage.setItem('boq.projects.v1',JSON.stringify({current:'p1',list}));
      sessionStorage.setItem('seeded','1');
    }
    window.__probes=[]; const orig=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){ if(String(k)==='__boq_write_probe__'){ try{ window.__probes.push(String(v).length); }catch(e){} } return orig.call(this,k,v); };
  }catch(e){}
});
await p.setViewport({width:1280,height:950});
await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000}); await W(3000);
const free=await p.evaluate(()=>{try{let lo=0,hi=8*1024*1024;for(let i=0;i<10;i++){const mid=Math.floor((lo+hi)/2);try{localStorage.setItem('__p','x'.repeat(mid));lo=mid;}catch{hi=mid;}}localStorage.removeItem('__p');return lo;}catch(e){return -1;}});
const len0=await p.evaluate(()=>(localStorage.getItem('boq.projects.v1')||'').length);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(4500);
const goItems=async()=>{await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);};
await goItems();
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(400);
const addItem=async(name)=>{
  await p.evaluate(()=>{window.__probes=[];});
  const r=await p.evaluate((nm)=>{
    const inp=[...document.querySelectorAll('input')].find(x=>/اسم بند جديد/.test(x.getAttribute('placeholder')||''));
    if(!inp) return 'no-input';
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    setter.call(inp,nm); inp.dispatchEvent(new Event('input',{bubbles:true}));
    const cands=[...document.querySelectorAll('button')].filter(x=>/إضافة/.test(x.textContent||'') && !/إجازة|مشروع/.test(x.textContent||''));
    const btn=cands.find(x=>!x.disabled);
    if(!btn) return 'no-btn:'+cands.map(x=>(x.textContent||'').trim().slice(0,14)+(x.disabled?'(d)':'')).join('/');
    btn.click(); return 'clicked:'+(btn.textContent||'').trim().slice(0,14);
  }, name);
  await W(2500);
  return r;
};
const first=await addItem('بند اختبار واحد');
const after1=await p.evaluate(()=>({len:(localStorage.getItem('boq.projects.v1')||'').length, probes:window.__probes.slice(0,3)}));
let lastProbe=0, lastLen=0, addedCount=0, blockedAny=false;
for(let i=0;i<12;i++){
  const r=await addItem('بند دفعة '+i);
  const st=await p.evaluate(()=>({len:(localStorage.getItem('boq.projects.v1')||'').length, probes:window.__probes.slice(0,2), modal:[...document.querySelectorAll('.boq-modal')].some(x=>/مساحة التخزين مش كفاية/.test(x.textContent||''))}));
  if(st.modal){ blockedAny=true; break; }
  if(st.len>lastLen){ addedCount+=1; lastProbe=st.probes[0]||0; lastLen=st.len; }
}
const after2={added:addedCount, lastProbe, lastLen, blockedAny};
// استيراد 1190
await p.evaluate(()=>{window.__probes=[];});
const inp=await p.$('input[accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]');
await inp.uploadFile('/downloads/big1000.xlsx');
await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /استيراد الملف/.test(m.textContent||'');},{timeout:60000});
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/مشروع جديد باسم الملف/.test(x.textContent||'')); b&&b.click();});
await p.waitForFunction(()=>{const m=document.querySelector('.boq-modal'); return m && /راجع قبل الاستيراد/.test(m.textContent||'');},{timeout:60000});
await p.evaluate(()=>{const m=document.querySelector('.boq-modal'); const b=m&&[...m.querySelectorAll('button')].find(x=>/البنود دي/.test(x.textContent||'')); b&&b.click();});
let blocked=false; try{ await p.waitForFunction(()=>[...document.querySelectorAll('.boq-modal')].some(x=>/مساحة التخزين مش كفاية/.test(x.textContent||'')),{timeout:25000,polling:300}); blocked=true; }catch(e){}
const after3=await p.evaluate(()=>({len:(localStorage.getItem('boq.projects.v1')||'').length, probes:window.__probes.slice(0,3)}));
console.log(JSON.stringify({free, len0, first, after1, many, after2, blocked, after3},null,1));
await b.close();
