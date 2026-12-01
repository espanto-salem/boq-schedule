import esbuild from 'esbuild'; import fs from 'fs';
const r=await esbuild.build({entryPoints:['src/xlsx.ts'],bundle:true,format:'esm',write:false,platform:'node'});
const m=await import('data:text/javascript,'+encodeURIComponent(r.outputFiles[0].text));
const buf=fs.readFileSync('/tmp/own.xlsx');
const t0=Date.now();
const rows=await Promise.race([m.readXlsxRows(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)), new Promise((_,j)=>setTimeout(()=>j(new Error('HANG >20s')),20000))]);
console.log('rows',rows.length,Date.now()-t0,'ms');
const txt=m.rowsToBOQText(rows); console.log(txt.split('\n').length,'lines'); console.log(txt.slice(0,300));
