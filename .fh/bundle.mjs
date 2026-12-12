import { build } from 'esbuild';
const res = await build({
  entryPoints: ['src/main.tsx'], metafile: true, bundle: true, splitting: true, format: 'esm', outdir: '/tmp/bundleref', minify: true, platform: 'browser', target: 'es2020', charset: 'utf8', chunkNames: 'chunks/[name]-[hash]',
  loader: { '.woff2': 'file', '.woff': 'file', '.ttf': 'file', '.png': 'file', '.webp': 'file', '.svg': 'file' }, assetNames: 'assets/[name]-[hash]', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', global: 'window', __BUILD__: '"x"' }, logLevel: 'silent', write: false,
});
const outs = res.metafile.outputs;
const main = Object.entries(outs).find(([k]) => /\/main\.js$/.test(k));
const bytes = main[1].bytes;
const rows = Object.entries(main[1].inputs).map(([f, v]) => ({ f: f.replace(/^.*node_modules\//, 'nm:').slice(0, 46), b: v.bytesInOutput })).sort((a, b) => b.b - a.b).slice(0, 12);
console.log('main.js bytes', bytes, '=', (bytes / 1024).toFixed(0) + 'KB gz?', '(raw)');
const totalChunks = Object.entries(outs).filter(([k]) => k.endsWith('.js')).map(([k, v]) => ({ k: k.replace(/^.*\//, ''), b: v.bytes })).sort((a, b) => b.b - a.b).slice(0, 6);
console.log('top outputs', JSON.stringify(totalChunks));
console.log(JSON.stringify(rows, null, 1));
