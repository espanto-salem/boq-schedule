import puppeteer from 'puppeteer-core';
import crypto from 'crypto';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;const ok=(n,c,x='')=>{c?(pass++,console.log('PASS',n,x)):(fail++,console.log('FAIL',n,x))};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();await p.setViewport({width:1440,height:900});
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,100)));
await p.goto('https://boq-schedule.web.app/',{waitUntil:'networkidle2',timeout:60000});
const em='qa-'+crypto.randomBytes(4).toString('hex')+'@example.com',pw=crypto.randomBytes(9).toString('base64url');
await p.type('input[type=email]',em);await p.type('input[type=password]',pw);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('حساب جديد'));x&&x.click()});await sleep(3500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('.boq-ob-choice')].find(b=>/مشروع جديد/.test(b.textContent));x&&x.click()});await sleep(900);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/ابدأ المشروع/.test(b.textContent));x&&x.click()});await sleep(1500);
const nav=async(t)=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].filter(e=>e.textContent.trim().endsWith(t));e.length&&e[e.length-1].click()},t);await sleep(900)};
await nav('البنود');

import fs from 'fs';
const TXT="مباني طوب الأدوار\t4000\tم2\nتمديدات صحي حمامات الأدوار\t600\tم.ط\nعزل حمامات\t400\tم2\nاختبار غمر عزل الحمامات\t1\tعدد\nسيراميك حمامات\t400\tم2\nمحارة الأدوار\t3000\tم2\nدهانات الأدوار\t3000\tم2\nعزل سطح\t400\tم2\nخزانات علوية\t2\tعدد";
await p.evaluate((TXT)=>{const t=document.querySelector('.boq-paste');const proto=Object.getPrototypeOf(t);Object.getOwnPropertyDescriptor(proto,'value').set.call(t,TXT);t.dispatchEvent(new Event('input',{bubbles:true}))},TXT);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('استورد المقايسة'));x&&x.click()});await sleep(1500);
await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>/قدّر بالقواعد الهندسية/.test(b.textContent));x&&x.click()});await sleep(2500);
const openItem=async(str)=>{await p.evaluate(str=>{const re=new RegExp(str);const r=[...document.querySelectorAll('.boq-item')].find(e=>re.test(e.textContent));r&&r.click()},str);await sleep(800)};
for(const [name,re] of [['عزل حمامات','تمديدات صحي'],['اختبار غمر','عزل حمامات.*يوم'],['سيراميك حمامات','اختبار غمر'],['خزانات علوية','عزل سطح'],['تمديدات صحي','مباني طوب']]) {
await openItem(name);
const text=await p.evaluate(()=>[...document.querySelectorAll('.boq-depsentence')].map(x=>x.innerText).join('|'));
ok(name,new RegExp(re).test(text),text);
}
await p.evaluate(()=>document.querySelector('.boq-deps')?.scrollIntoView({block:'start'}));
await p.screenshot({path:'/downloads/wet-v1832.png'});await p.setViewport({width:390,height:844});await p.evaluate(()=>document.querySelector('.boq-deps')?.scrollIntoView({block:'start'}));await p.screenshot({path:'/downloads/wet-mobile-v1832.png'});
console.log('PASS',pass,'FAIL',fail);
const modal=await p.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('تصدير تقرير'));x&&x.click();return !!x});await sleep(1200);ok('export modal opens',modal);
const dl=await p.evaluate(async()=>{const btn=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('PDF'));if(!btn)return 'nobtn';btn.click();return 'clicked'});await sleep(4500);ok('PDF click',dl==='clicked',dl);
await b.close();if(fail)process.exit(1);
