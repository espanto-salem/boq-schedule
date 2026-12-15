import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
for (const a of process.argv.slice(2)) {
  const lib: any = unpackLib(JSON.parse(readFileSync(a, 'utf8')));
  for (const e of lib.list) {
    const s = JSON.stringify(e.project);
    const links = e.project.items.reduce((c: number, it: any) => c + (it.preds || []).length, 0);
    console.log(JSON.stringify({ name: e.name, items: e.project.items.length, links, chars: s.length, bytesUTF8: Buffer.byteLength(s, 'utf8'), kb: +(Buffer.byteLength(s, 'utf8') / 1024).toFixed(1), over1MiB: Buffer.byteLength(s, 'utf8') > 1048576 }));
  }
}
