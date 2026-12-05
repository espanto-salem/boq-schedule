#!/bin/sh
# يشغّل كل بوابات gate/*.mjs ويطبع PASS/FAIL لكل واحدة. أي FAIL = ممنوع الدفع.
mkdir -p /tmp/gates
bad=0
for f in gate/*.mjs; do
  n=$(basename "$f" .mjs)
  case "$n" in diag*) continue;; esac
  npx esbuild "$f" --bundle --platform=node --format=esm --outfile="/tmp/gates/$n.mjs" --log-level=error || { echo "FAIL $n (build)"; bad=$((bad+1)); continue; }
  if node "/tmp/gates/$n.mjs" > "/tmp/gates/$n.log" 2>&1; then
    if grep -qE "defects: [1-9]" "/tmp/gates/$n.log"; then echo "FAIL $n"; tail -4 "/tmp/gates/$n.log"; bad=$((bad+1)); else echo "PASS $n"; fi
  else
    echo "FAIL $n (exit)"; tail -4 "/tmp/gates/$n.log"; bad=$((bad+1))
  fi
done
echo "GATES bad=$bad"
