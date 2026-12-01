import esbuild from 'esbuild';
const r=await esbuild.build({entryPoints:['src/logic.ts'],bundle:true,format:'esm',write:false});
const m=await import('data:text/javascript,'+encodeURIComponent(r.outputFiles[0].text));
const names=['خرسانة مسلحة للقواعد','خرسانة الأعمدة','خرسانة الأسقف','حديد تسليح الأعمدة'];
const items=names.map((n,i)=>({id:'x'+i,name:n,preds:[]}));
items[1].preds=[{id:'x0',type:'FS',lag:0}];
let p=m.applyCuring({items,curing:7},false);
console.log(JSON.stringify(p.items.map(i=>i.preds)));
p=m.applyCuring({...p,curing:3},true);console.log(JSON.stringify(p.items.map(i=>i.preds)));
