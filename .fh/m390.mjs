import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:390,height:844});
await p.goto('http://localhost:8899/?r='+Date.now(),{waitUntil:'domcontentloaded',timeout:60000}); await W(3000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();}); await W(5000);
const measure=()=>p.evaluate(()=>{
  const vw=window.innerWidth;
  const over=document.documentElement.scrollWidth-vw;
  const small=[...document.querySelectorAll('button,a,input,select,[role=button]')].filter(e=>{const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden'||r.width===0) return false; return r.height<44 && r.width<44;}).length;
  const light=[...document.querySelectorAll('*')].filter(e=>{const bg=getComputedStyle(e).backgroundColor; const m=bg.match(/rgba?\((\d+), (\d+), (\d+)/); if(!m) return false; const [r,g,bb]=[+m[1],+m[2],+m[3]]; return r>230&&g>230&&bb>230 && e.getBoundingClientRect().height>40;}).length;
  return {over, small, light};
});
const tabs=['الرئيسية','البنود','التكلفة','الإنتاجية','الجدول','المتابعة','التحليل','الإعدادات'];
const out={};
for(const t of tabs){
  const clicked=await p.evaluate((name)=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>15&&q.height>10;}); const el=c.find(x=>(x.textContent||'').trim()===name); if(el){el.click(); return 1;} return 0;},t);
  await W(2200);
  out[t]=clicked?await measure():'not-found';
}
await p.screenshot({path:'/downloads/m390-settings.png'});
console.log(JSON.stringify({errs:errs.slice(0,3), out}));
await b.close();
