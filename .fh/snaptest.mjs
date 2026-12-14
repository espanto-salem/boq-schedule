import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});

const run=async(kind)=>{
  const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('PAGEERROR '+e.message));
  await p.evaluateOnNewDocument((kind)=>{
    try{
      if(!sessionStorage.getItem('seeded')){
        localStorage.clear(); localStorage.setItem('boq.theme.v1','light');
        if(kind==='tight'){
          const filler='بند خرسانة مسلحة للقواعد والسملات والأسقف '.repeat(10000);
          const list=[]; for(let i=1;i<=12;i++){ list.push({id:'p'+i,name:'مشروع '+i,project:{name:'مشروع '+i,start:'2026-12-20',weekend:[5,6],items:[{id:'x'+i,name:filler,qty:1,unit:'م3',dur:1,preds:[]}],feedback:[]}}); }
          localStorage.setItem('boq.projects.v1',JSON.stringify({current:'p1',list}));
        } else {
          const filler='بند خرسانة مسلحة للقواعد '.repeat(40);
          const items=[]; for(let i=0;i<200;i++) items.push({id:'i'+i,name:filler+i,qty:i+1,unit:'م3',dur:1,preds:[]});
          localStorage.setItem('boq.projects.v1',JSON.stringify({current:'p1',list:[{id:'p1',name:'مشروع واسع',project:{name:'مشروع واسع',start:'2026-12-20',weekend:[5,6],items,feedback:[]}}]}));
        }
        sessionStorage.setItem('seeded','1');
      }
      window.__probes=[]; const orig=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){ if(String(k)==='__boq_write_probe__'){ try{ window.__probes.push(String(v).length); }catch(e){} } return orig.call(this,k,v); };
    }catch(e){}
  }, kind);
  await p.setViewport({width:1280,height:950});
  await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000}); await W(3000);
  const free=await p.evaluate(()=>{try{let lo=0,hi=8*1024*1024;for(let i=0;i<10;i++){const mid=Math.floor((lo+hi)/2);try{localStorage.setItem('__p','x'.repeat(mid));lo=mid;}catch{hi=mid;}}localStorage.removeItem('__p');return lo;}catch(e){return -1;}});
  await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(4500);
  await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
  await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(400);
  const before=await p.evaluate(()=>{
    const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
    const id=lib.current; const vk='boq.versions.v1:'+id;
    return {id, libLen:(localStorage.getItem('boq.projects.v1')||'').length, verLen:(localStorage.getItem(vk)||'').length, keys:Object.keys(localStorage).filter(k=>k.startsWith('boq.versions'))};
  });
  await p.evaluate(()=>{window.__probes=[];});
  const clicked=await p.evaluate(()=>{
    const inp=[...document.querySelectorAll('input')].find(x=>/اسم بند جديد/.test(x.getAttribute('placeholder')||''));
    if(!inp) return 'no-input';
    const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
    setter.call(inp,'بند لقطة'); inp.dispatchEvent(new Event('input',{bubbles:true}));
    const cands=[...document.querySelectorAll('button')].filter(x=>/إضافة/.test(x.textContent||'') && !/إجازة|مشروع/.test(x.textContent||''));
    const btn=cands.find(x=>!x.disabled); if(!btn) return 'no-btn';
    btn.click(); return 'clicked';
  });
  await W(6000);
  const after=await p.evaluate(()=>{
    const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}');
    const id=lib.current; const vk='boq.versions.v1:'+id;
    const raw=localStorage.getItem(vk)||'';
    let snaps=0, items=0, packedFlag=null;
    try{ const arr=JSON.parse(raw); snaps=arr.length; const pr=arr[arr.length-1]&&arr[arr.length-1].project; items=pr&&pr.items?pr.items.length:0; packedFlag=!!(pr&&(pr.reasonTable||(pr.items||[]).some(i=>(i.preds||[]).some(x=>'ri' in x)))); }catch(e){}
    return {libLen:(localStorage.getItem('boq.projects.v1')||'').length, verLen:raw.length, snaps, items,
      text:document.body.innerText.replace(/\s+/g,' ').slice(0,0)+document.body.innerText,
      saidNoSpace:/ماتسجّلتش في سجل النسخ/.test(document.body.innerText),
      probes:window.__probes.slice(0,3)};
  });
  const itemCount=await p.evaluate(()=>{const lib=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const e=lib.list.find(x=>x.id===lib.current); return e.project.items.length;});
  console.log(JSON.stringify({kind, clicked, free, before, after:{libLen:after.libLen, verLen:after.verLen, snaps:after.snaps, items:after.items, saidNoSpace:after.saidNoSpace, probes:after.probes}, items:itemCount}));
  await ctx.close();
};

await run('tight');
await b.close();
