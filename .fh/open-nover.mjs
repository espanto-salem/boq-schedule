import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/musong.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((proj)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'a1',list:[{id:'a1',name:'مشروع أ',project:proj},{id:'b1',name:'مشروع ب',project:{...proj,name:'ب'}}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(3500);
// 1) فتح «مشروع ب» من المكتبة
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='مكتبة المشاريع'); b&&b.click()});await W(1200);
const before=await p.evaluate(()=>({vA:(localStorage.getItem('boq.versions.v1:a1')||'').length, vB:localStorage.getItem('boq.versions.v1:b1')}));
await p.evaluate(()=>{const rows=[...document.querySelectorAll('button')].filter(x=>(x.textContent||'').trim()==='افتح'); rows[rows.length-1]?.click()});await W(1800);
const after=await p.evaluate(()=>({vB:localStorage.getItem('boq.versions.v1:b1'), cur:JSON.parse(localStorage.getItem('boq.projects.v1')).current}));
// 2) قياس صف الجانتش على 390
await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(1800);
await p.evaluate(()=>{const ch=document.querySelector('.gm-row .gm-chev'); ch&&ch.click()});await W(600);
const g=await p.evaluate(()=>{const row=document.querySelector('.gm-row.is-open')||document.querySelector('.gm-row'); const t=row&&row.querySelector('.gm-name-t'); const ch=document.querySelector('.gm-row .gm-chev'); return {chevW:ch?Math.round(ch.getBoundingClientRect().width):0, chevH:ch?Math.round(ch.getBoundingClientRect().height):0, clientH:t?t.clientHeight:0, scrollH:t?t.scrollHeight:0, clipped:t?(t.scrollHeight-t.clientHeight):null}});
console.log(JSON.stringify({before,after,g},null,1));
await b.close();
