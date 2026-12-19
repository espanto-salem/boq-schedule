import { build } from 'esbuild';
import fs from 'node:fs';
const BUILD = 'v' + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
import path from 'node:path';
fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
const res = await build({
  entryPoints: ['src/main.tsx'], metafile: true, bundle: true, splitting: true, format: 'esm', outdir: 'dist', minify: true, platform: 'browser', target: 'es2020', charset: 'utf8', chunkNames: 'chunks/[name]-[hash]',
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file', '.png': 'file', '.webp': 'file', '.svg': 'file' }, assetNames: 'assets/[name]-[hash]', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', global: 'window', __BUILD__: JSON.stringify(BUILD) },
  logLevel: 'info',
});
fs.writeFileSync('dist/index.html', `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="boq-build" content="${BUILD}"><meta name="boq-sha" content="${process.env.GITHUB_SHA || process.env.GIT_SHA || ''}"><title>جدول | من المقايسة للجدول الزمني</title><meta name="description" content="جدول: حوّل مقايستك لجدول زمني بالمسار الحرج (CPM) — بنود، علاقات، تكلفة، ومتابعة تنفيذ. بالعربي وببلاش."><link rel="icon" type="image/svg+xml" href="favicon.svg"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" type="image/png" sizes="32x32" href="icon-32.png"><link rel="icon" type="image/png" sizes="192x192" href="icon-192.png"><link rel="apple-touch-icon" href="icon-180.png"><link rel="mask-icon" href="icon-192.png" color="#0a2140"><link rel="stylesheet" href="main.css?v=${BUILD}"><style>@keyframes boqspin{to{transform:rotate(360deg)}}.boq-sp{display:inline-block;width:18px;height:18px;border:3px solid #e6eaf2;border-top-color:#1d2a4a;border-radius:50%;animation:boqspin .9s linear infinite}</style></head><body><div id="root"><div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#1d2a4a,#7a4a52);font-family:sans-serif"><div style="background:#fff;border-radius:18px;padding:24px;width:min(360px,90vw);box-sizing:border-box"><div style="width:56px;height:56px;border-radius:14px;background:#0a2140;display:flex;align-items:center;justify-content:center;overflow:hidden"><img src="icon-192.png" width="56" height="56" alt="" style="display:block;object-fit:contain"></div><div style="display:flex;align-items:center;gap:10px;margin:18px 0 6px"><span class="boq-sp"></span><b id="boq-boot-msg" style="font-size:15px;color:#1d2a4a">بنفتح المشروع…</b></div><div style="height:14px;background:#eceff4;border-radius:7px;margin:14px 0 10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px;margin-bottom:10px"></div><div style="height:44px;background:#f3f5f9;border-radius:10px"></div><button id="boq-boot-retry" type="button" style="display:none;width:100%;min-height:42px;margin-top:12px;border-radius:10px;border:1px solid #e6eaf2;background:#fff;color:#1d2a4a;font-weight:600;font-size:14px;cursor:pointer">أعد المحاولة</button></div></div></div><script src="boot.js?v=${BUILD}"></script><script type="module" src="main.js?v=${BUILD}"></script></body></html>`);

// الشعار والأيقونات من لوحة الشعار الرسمية، مضمّنة كنص base64 في src/logoAssets.ts
// (دفع GitHub نصّي بس) وبتتكتب ملفات PNG/SVG هنا وقت البناء.
const logoSrc = fs.readFileSync('src/logoAssets.ts', 'utf8');
const logoB64 = (name) => {
  const m = logoSrc.match(new RegExp('export const ' + name + "_B64 =\\s*'([A-Za-z0-9+/=]+)'"));
  if (!m) throw new Error('logo asset missing: ' + name);
  return m[1];
};
for (const [name, dst] of [['ICON_32', 'icon-32.png'], ['ICON_180', 'icon-180.png'], ['ICON_192', 'icon-192.png'], ['ICON_512', 'icon-512.png'], ['ICON_1024', 'icon-1024.png'], ['ICON_MASKABLE_1024', 'icon-maskable-1024.png'], ['ICON_LIGHT_192', 'icon-light-192.png']]) {
  fs.writeFileSync('dist/' + dst, Buffer.from(logoB64(name), 'base64'));
}
fs.writeFileSync('dist/favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192" role="img" aria-label="Gadwal"><title>Gadwal</title><rect width="192" height="192" rx="40" fill="#0a2140"/><image width="192" height="192" href="data:image/png;base64,' + logoB64('ICON_192') + '"/></svg>');
fs.writeFileSync('dist/manifest.webmanifest', JSON.stringify({name:'جدول | من المقاييسة للجدول الزمني',short_name:'جدول',lang:'ar',dir:'rtl',start_url:'/',display:'standalone',background_color:'#0a2140',theme_color:'#0a2140',icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'},{src:'icon-maskable-1024.png',sizes:'1024x1024',type:'image/png',purpose:'maskable'}]}));
// بصمة النشر: وقت البناء + الـcommit اللي اتبنى منه. الوقت لوحده مش بيعرّف إيه اللي منشور،
// فأي حد عايز يطابق اللي على الموقع بالكود لازم يلاقي الـsha هنا.
const SHA = (process.env.GITHUB_SHA || process.env.GIT_SHA || '').slice(0, 12);
fs.writeFileSync('dist/version.json', JSON.stringify(SHA ? { v: BUILD, sha: SHA } : { v: BUILD }));
// service worker: التطبيق يفتح من غير نت (الملفات بتتخزن على الجهاز)، والنسخة الجديدة بتوصل أول ما النت يرجع
const assetList = Object.keys(res.metafile.outputs).map((f) => f.replace(/^dist/, '')).filter((f) => !/\/main\.(js|css)$/.test(f));
fs.writeFileSync('dist/sw.js', `const C='boq-${(process.env.GITHUB_SHA || process.env.GIT_SHA || BUILD).slice(0,12)}';
const SHELL=['/','/index.html','/main.js?v=${BUILD}','/main.css?v=${BUILD}','/boot.js?v=${BUILD}','/icon-192.png','/icon-180.png','/icon-32.png','/icon-512.png','/favicon.svg','/manifest.webmanifest','/icon-maskable-1024.png'${assetList.map((f) => `,'${f}'`).join('')}];
self.addEventListener('install',(e)=>{self.skipWaiting();e.waitUntil((async()=>{const c=await caches.open(C);await Promise.all(SHELL.map((u)=>c.add(new Request(u,{cache:'reload'})).catch(()=>null)));})());});
self.addEventListener('activate',(e)=>{e.waitUntil((async()=>{const ks=await caches.keys();await Promise.all(ks.filter((k)=>(k.indexOf('boq-')===0||k.indexOf('gadwal2-')===0||k.indexOf('gadwal-')===0)&&k!==C).map((k)=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener('fetch',(e)=>{const req=e.request;if(req.method!=='GET')return;let url;try{url=new URL(req.url);}catch(x){return;}if(url.origin!==self.location.origin)return;if(url.pathname==='/version.json')return;
 if(req.mode==='navigate'){e.respondWith((async()=>{try{const r=await fetch(req);const c=await caches.open(C);try{await c.put('/index.html',r.clone());}catch(x){}return r;}catch(x){const c=await caches.open(C);const hit=(await c.match('/index.html'))||(await c.match('/'));if(hit)return hit;return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:sans-serif;padding:24px"><h2>مفيش نت</h2><p>افتح التطبيق مرة واحدة والنت شغال، وبعدها بيفتح من غير نت.</p></body></html>',{headers:{'content-type':'text/html; charset=utf-8'}});}})());return;}
 e.respondWith((async()=>{const c=await caches.open(C);const hit=await c.match(req);if(hit){fetch(req).then((r)=>{if(r&&r.ok)c.put(req,r.clone()).catch(()=>null);}).catch(()=>null);return hit;}try{const r=await fetch(req);if(r&&r.ok&&r.type==='basic'){c.put(req,r.clone()).catch(()=>null);}return r;}catch(x){return new Response('',{status:504,statusText:'offline'});}})());});
`);

fs.writeFileSync('dist/boot.js', "(function(){var t0=Date.now(),el=document.getElementById('boq-boot-msg'),btn=document.getElementById('boq-boot-retry');function bust(){var u=location.pathname+'?r='+Date.now();location.replace(u);}if(btn)btn.addEventListener('click',bust);var iv=setInterval(function(){var s=(Date.now()-t0)/1000;if(!el||!document.body.contains(el)){clearInterval(iv);return;}if(s>=10){el.textContent='الصفحة بتاخد وقت أكتر من المعتاد.';if(btn)btn.style.display='block';}else if(s>=6){el.textContent='بنفتح المشروع… ('+Math.round(s)+' ث)';}},300);})();");
