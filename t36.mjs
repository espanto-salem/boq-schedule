import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1366,height:900});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle0'});
const clickT=async t=>{const r=await p.evaluate(t=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(t)); if(x){x.click();return 1}return 0},t);if(!r)console.log('nobtn',t);await sleep(800)};
const side=async t=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e[e.length-1].click()},t);await sleep(800)};
const typeSet=async(sel,val)=>{await p.click(sel,{clickCount:3});await p.keyboard.press('Backspace');await p.keyboard.type(val)};
// login button
console.log('login btn disabled?',await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='دخول')?.disabled));
await clickT('دخول'); console.log('empty login msg:',await p.evaluate(()=>document.querySelector('.boq-export-msg')?.innerText));
await clickT('ادخل كضيف'); await clickT('مشروع تجريبي');
await side('البنود');
// critical scenario
await p.type('input[aria-label="اسم البند"]','x');
await p.type('input[aria-label="الكمية"]','99999999999');
await clickT('+ إضافة بند');
console.log('huge qty note:',await p.evaluate(()=>document.body.innerText.match(/الكمية كبيرة[^\n]*/)?.[0]), 'blank?',await p.evaluate(()=>document.body.innerText.length<50));
await p.click('input[aria-label="الكمية"]',{clickCount:3});await p.keyboard.type('-5');await clickT('+ إضافة بند');
console.log('neg note:',await p.evaluate(()=>document.body.innerText.match(/الكمية لازم[^\n]*/)?.[0]));
await p.click('input[aria-label="الكمية"]');await p.keyboard.down('Control');await p.keyboard.press('a');await p.keyboard.up('Control');await p.keyboard.type('٩٢٠');await sleep(400);await clickT('+ إضافة بند');
console.log('arabic digits toast:',await p.evaluate(()=>document.querySelector('.boq-toast')?.innerText||document.body.innerText.match(/اتضاف[^\n]*/)?.[0]||'NONE'));
await sleep(1000);
console.log('stored qty of x:',await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1'));for(const e of l.list){const it=e.project.items.find(i=>i.name==='x');if(it)return it.qty}return 'NOT-FOUND'}));
// editor huge value
await p.evaluate(()=>{const r=[...document.querySelectorAll('button')].find(b=>/^x|x$/.test(b.textContent.trim())||b.textContent.includes('x'));});
// corrupt storage injection
await p.evaluate(()=>{const l=JSON.parse(localStorage.getItem('boq.projects.v1'));l.list[0].project.items[0].qty=99999999999;l.list[0].project.items[0].manual=1e12;l.list[0].project.items[1].prod=0;localStorage.setItem('boq.projects.v1',JSON.stringify(l));});
await p.reload({waitUntil:'networkidle0'});await sleep(1000);
console.log('after corrupt reload shows login:',await p.evaluate(()=>/ادخل كضيف/.test(document.body.innerText)));
await clickT('ادخل كضيف'); await sleep(1000);
console.log('app alive after corrupt:',await p.evaluate(()=>/البنود/.test(document.body.innerText)&&document.body.innerText.length>300));
// AI buttons per tab
for(const t of ['البنود','الإنتاجية','الجدول','التحليل','التكلفة','المتابعة','الإعدادات']){await side(t);console.log('AI btns',t,await p.evaluate(()=>document.querySelectorAll('.boq-ai').length))}
console.log('pageerrors',errs);
// tap-targets mobile
await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await sleep(500);
for(const t of ['البنود','الجدول','التحليل','التكلفة','المتابعة','الإعدادات']){await side(t);
 const r=await p.evaluate(()=>{const bad=[];document.querySelectorAll('button,a,select,summary,input:not([type=file]):not([type=hidden])').forEach(e=>{if(e.closest('.is-off'))return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;if(getComputedStyle(e).visibility==='hidden')return;if(e.type==='checkbox'){const l=e.closest('label');const lr=l?l.getBoundingClientRect():r;if(lr.height>=40)return}if(r.height<39.5)bad.push((e.getAttribute('aria-label')||e.textContent||e.className).trim().slice(0,18)+':'+Math.round(r.height))});return bad.slice(0,6)});
 console.log('tap<40',t,r.length,r.join(' | '))}
const h=await p.evaluate(()=>document.querySelector('.boq-side-proj')?.getBoundingClientRect().height);console.log('project box height mobile',Math.round(h));
await b.close();
