import esbuild from 'esbuild';
const r=await esbuild.build({entryPoints:['src/Extras.tsx'],bundle:true,format:'esm',write:false,jsx:'automatic',external:['react','react/jsx-runtime'],loader:{'.woff2':'file'}});
let code=r.outputFiles[0].text.replace(/from "react[^"]*"/g,'from "data:text/javascript,export const useState=()=>[];export const jsx=0,jsxs=0,Fragment=0"');
const m=await import('data:text/javascript,'+encodeURIComponent(code));
const b=await esbuild.build({entryPoints:['src/boq.ts'],bundle:true,format:'esm',write:false});
const B=await import('data:text/javascript,'+encodeURIComponent(b.outputFiles[0].text));
const proj=B.makeSample?B.makeSample():null;console.log(Object.keys(B).slice(0,30).join());
