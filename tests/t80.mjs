import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FILE=process.env.FILE, W=Number(process.env.W||1440), H=Number(process.env.H||900), SHOT=process.env.SHOT||'/downloads/imp.png', MAP=process.env.MAP==='1';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:W<600,hasTouch:W<600});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(900);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};
await nav('البنود');
const inp=await p.$('input[type=file][accept*=xlsx]');
await inp.uploadFile(FILE);await sleep(4000);
if(MAP){
  const dlg=await p.$('.boq-map');console.log('mapDialog',!!dlg);
  await p.screenshot({path:SHOT.replace('.png','-map.png')});
  if(dlg&&process.env.SEL){await p.evaluate(()=>{const l=[...document.querySelectorAll('.boq-map-f')].find(x=>x.textContent.startsWith('الكمية'));const sel=l.querySelector('select');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(sel,'2');sel.dispatchEvent(new Event('change',{bubbles:true}))});await sleep(500);console.log('afterSel',await p.evaluate(()=>[...document.querySelectorAll('.boq-map-sum,.boq-map-pv')].map(x=>x.textContent).join(' / ')));await p.screenshot({path:SHOT.replace('.png','-map2.png')});}
  if(dlg){await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-map button')].find(b=>/استورد البنود/.test(b.textContent));x&&x.click()});await sleep(4000);}
}
const info=await p.evaluate(()=>({note:(document.querySelector('.boq-note')||{}).textContent,rows:document.querySelectorAll('tbody tr').length,dlg:!!document.querySelector('.boq-map')}));
console.log(JSON.stringify(info));
const dump=await p.evaluate(()=>[...document.querySelectorAll('tbody tr')].slice(0,3).map(r=>r.innerText.replace(/\s+/g,' ').slice(0,160)));console.log(dump.join('\n'));
await p.screenshot({path:SHOT});
await nav('التكلفة');await sleep(800);
const cost=await p.evaluate(()=>document.body.innerText.replace(/\s+/g,' ').match(/إجمالي[^.]{0,80}/g)?.slice(0,6));console.log(JSON.stringify(cost));
await p.screenshot({path:SHOT.replace('.png','-cost.png')});
await b.close();
