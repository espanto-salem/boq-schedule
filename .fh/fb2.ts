import { readFileSync } from 'node:fs';
import { unpackLib } from '../src/pack';
import { utf8Bytes, payloadOf } from '../src/cloud';
const lib: any = unpackLib(JSON.parse(readFileSync('/tmp/bigproj.json', 'utf8')));
const big = lib.list.find((e: any) => e.project.items.length > 100);
const before = JSON.stringify(big.project);
const after = payloadOf(big.project);
console.log(JSON.stringify({ items: big.project.items.length, feedbackEntries: big.project.feedback.length, beforeChars: before.length, beforeBytes: utf8Bytes(before), afterChars: after.length, afterBytes: utf8Bytes(after), savedChars: before.length - after.length, savedBytes: utf8Bytes(before) - utf8Bytes(after), beforePct: +((before.length / 5000000) * 100).toFixed(1), afterPct: +((after.length / 5000000) * 100).toFixed(1) }));
