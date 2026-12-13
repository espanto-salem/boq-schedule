import puppeteer from 'puppeteer-core';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const FILE=process.argv[2]||'/downloads/his119.xlsx';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
p.on('dialog', async d=>{ console.log('DIALOG:', d.message().slice(0,150)); await d.accept(); });
await p.evaluateOnNewDocument(()=>{ try{ localStorage.clear(); localStorage.setItem('boq.theme.v1','light'); }catch(e){} });
await p.goto('https://gadwal.web.app/?r='+Date.now(),{waitUntil:'networkidle2'});await W(1000);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(2500);
await p.evaluate(()=>{const c=[...document.querySelectorAll('button,a')].filter(x=>{const q=x.getBoundingClientRect(); return q.width>20&&q.height>15;}); const el=c.find(x=>(x.textContent||'').trim()==='البنود'); el&&el.click();}); await W(1800);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});}); await W(600);
// اضغط الليبل نفسه وبعدها ارفع الملف
const inputs=await p.$$('input[type=file]');
await inputs[0].uploadFile(FILE);
for(let k=0;k<6;k++){
  await W(4000);
  const st=await p.evaluate(()=>{const st=JSON.parse(localStorage.getItem('boq.projects.v1')||'{}'); const prj=(st.list||[])[0]?.project||{};
    const modal=document.querySelector('.boq-modal'); const txt=(document.body.innerText||'');
    return {items:(prj.items||[]).length, modal:!!modal, modalTitle:(modal?.querySelector('h3,.boq-h3')?.textContent||'').slice(0,40),
      review:/مراجعة الاستيراد|اتقرأ من الملف|بنود مقروءة/.test(txt), tail:txt.slice(0,120).replace(/\n/g,' | ')};});
  console.log('t+'+(4*(k+1))+'s', JSON.stringify(st));
  if(st.modal||st.items!==23) break;
}
await p.screenshot({path:'/downloads/imp4.png'});
await b.close();
