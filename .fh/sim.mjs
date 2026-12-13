import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const W=(ms)=>new Promise(r=>setTimeout(r,ms));
const proj=JSON.parse(readFileSync('/tmp/live_proj.json','utf8'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--lang=ar']});
const p=await b.newPage();
await p.setViewport({width:1280,height:1000});
await p.goto('http://127.0.0.1:8897/?r='+Date.now(),{waitUntil:'networkidle2'});await W(800);
await p.evaluate(()=>{[...document.querySelectorAll('button,a')].find(x=>/جرّب بدون حساب/.test(x.textContent||''))?.click();});await W(900);
await p.evaluate((x)=>{localStorage.setItem('boq.projects.v1',JSON.stringify({current:'l1',list:[{id:'l1',name:'الخصوص',project:x}]}))},proj);
await p.reload({waitUntil:'networkidle2'});await W(5000);
async function readAll(tag){
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>(x.textContent||'').trim()==='الجدول'); b&&b.click()});await W(2600);
  const kpis=await p.evaluate(()=>{const out={}; [...document.querySelectorAll('.boq-kpi')].forEach(c=>{const l=c.querySelector('.boq-kpi-l')?.textContent||c.textContent.slice(0,20); const v=c.querySelector('.boq-kpi-value')?.textContent; out[(c.querySelector('.boq-kpi-l')||{}).textContent||'?']=v;}); return out;});
  const rows=await p.evaluate(()=>{const rs=[...document.querySelectorAll('.gm-row')]; return rs.map(r=>({n:(r.querySelector('.gm-name-t')||{}).textContent?.trim().slice(0,28), d:(r.querySelector('.gm-meta')||{}).textContent?.trim()}));});
  const more=await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/المزيد/.test(x.textContent||'')); b&&b.click(); return true});await W(700);
  await p.evaluate(()=>{const s=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()==='التحليل'); s&&s.click()});await W(2600);
  const score=await p.evaluate(()=>{const t=document.body.innerText; return (t.match(/الدرجة [\d.]+[^\n]{0,50}/)||[])[0];});
  await p.evaluate(()=>{const s=[...document.querySelectorAll('button,a,li')].find(x=>(x.textContent||'').trim()==='الجدول'); s&&s.click()});await W(2200);
  return {tag, kpis, score, rows};
}
const before=await readAll('before');
// صحّح إنتاجية البند محليًا فقط (نسخة محلية مش مشروعه)
await p.evaluate(()=>{
  const raw=JSON.parse(localStorage.getItem('boq.projects.v1'));
  const pr=raw.list[0].project;
  const it=pr.items.find(x=>x.code==='16-1');
  it.prod=1; it.crew=2;
  localStorage.setItem('boq.projects.v1',JSON.stringify(raw));
  return {prod:it.prod, crew:it.crew, qty:it.qty};
});
await p.reload({waitUntil:'networkidle2'});await W(5000);
const after=await readAll('after');
const mapA=new Map(after.rows.map(r=>[r.n,r.d])), mapB=new Map(before.rows.map(r=>[r.n,r.d]));
const changed=before.rows.filter(r=>mapA.get(r.n)!==r.d).map(r=>({name:r.n, before:r.d, after:mapA.get(r.n)}));
console.log(JSON.stringify({before:{kpis:before.kpis,score:before.score,rows:before.rows.length}, after:{kpis:after.kpis,score:after.score,rows:after.rows.length}, changedCount:changed.length, changed:changed.slice(0,8)},null,1));
await b.close();
