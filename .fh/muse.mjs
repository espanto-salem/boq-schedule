import puppeteer from 'puppeteer-core';
const W = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--lang=ar'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
await p.goto('http://127.0.0.1:8897/?r=' + Date.now(), { waitUntil: 'networkidle2' });
await W(1100);
await p.evaluate(() => { [...document.querySelectorAll('button,a')].find(x => /جرّب بدون حساب/.test(x.textContent||''))?.click(); });
await W(1100);
await p.evaluate(() => { [...document.querySelectorAll('button')].find(x => /مشروع تجريبي/.test(x.textContent||''))?.click(); });
await W(1700);

// 3) البادج الشارد جنب «مكتبة المشاريع» / «مكتبة البنود»
const badge = await p.evaluate(() => {
  const out=[];
  document.querySelectorAll('button').forEach(b=>{
    const t=(b.textContent||'').trim();
    if (/مكتبة/.test(t)) out.push({txt:t.slice(0,40), html:b.innerHTML.slice(0,120)});
  });
  return out;
});

// 4) تباين النصوص الصغيرة
const contrast = await p.evaluate(() => {
  const parse=(c)=>{const m=c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/);return m?[+m[1],+m[2],+m[3]]:null;};
  const lum=(rgb)=>{const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(rgb[0])+0.7152*f(rgb[1])+0.0722*f(rgb[2]);};
  const bgOf=(el)=>{let e=el;while(e){const c=parse(getComputedStyle(e).backgroundColor);if(c&&getComputedStyle(e).backgroundColor!=='rgba(0, 0, 0, 0)')return c;e=e.parentElement;}return [255,255,255];};
  const samples=[...document.querySelectorAll('.boq-caption, .boq-muted')].slice(0,6).map(el=>{
    const cs=getComputedStyle(el); const fg=parse(cs.color); const bg=bgOf(el);
    if(!fg) return null;
    const L1=lum(fg), L2=lum(bg); const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
    return {txt:(el.textContent||'').trim().slice(0,28), size:cs.fontSize, color:cs.color, ratio:Math.round(ratio*100)/100};
  }).filter(Boolean);
  return samples;
});

// 1) مودال المكتبة
await p.evaluate(() => { const b=[...document.querySelectorAll('button')].find(x => (x.textContent||'').trim()==='مكتبة المشاريع'); b?.click(); });
await W(1400);
const lib = await p.evaluate(() => {
  const m=document.querySelector('.boq-modal'); if(!m) return {open:false};
  const wrap=m.querySelector('.boq-table-wrap');
  const rows=[...m.querySelectorAll('tbody tr')];
  return {open:true, mh:Math.round(m.getBoundingClientRect().height), sh:m.scrollHeight, ch:m.clientHeight,
    wrap: wrap?{h:Math.round(wrap.getBoundingClientRect().height), sh:wrap.scrollHeight, ch:wrap.clientHeight}:null,
    rows: rows.length, first: rows[0]?rows[0].innerText.replace(/\n/g,' | ').slice(0,80):null};
});
await p.screenshot({ path: '/downloads/mobile/390-lib-before.png' });
console.log(JSON.stringify({badge, contrast, lib}, null, 1));
await b.close();
