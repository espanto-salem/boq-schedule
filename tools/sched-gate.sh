#!/usr/bin/env bash
# بوابة مرجع الجدولة: بتفشل لو أي ملف من الثلاثة اتحرك عن الأرقام المعتمدة.
# الاستخدام: ./tools/sched-gate.sh
set -u
cd "$(dirname "$0")/.." || exit 1
fail=0
say() { printf '%s\n' "$1"; }

build_dump() {
    npx esbuild tools/sched-dump.mjs --bundle --platform=node --format=esm --outfile=/tmp/dump.mjs --log-level=error || return 1
    for f in MDL4D Project_Schedule Expressway-Project; do
        node /tmp/dump.mjs "gate/samples/$f.xer" > "/tmp/$f.2.txt" || return 1
    done
}

check() { # ملف، رقم البنود، رقم العلاقات، حرج متوقع، فروق مرجع التقويم المتوقعة، فروق حرج متوقعة
    local f=$1 items=$2 rels=$3 crit=$4 dref=$5 dcrit=$6
    local head; head=$(head -2 "/tmp/$f.2.txt" | tr '\n' ' ')
    local got_items got_rels got_crit
    got_items=$(printf '%s' "$head" | grep -o 'بنود [0-9]*' | head -1 | grep -o '[0-9]*')
    got_rels=$(printf '%s' "$head" | grep -o 'علاقات [0-9]*' | head -1 | grep -o '[0-9]*')
    got_crit=$(printf '%s' "$head" | grep -o 'حرجة [0-9]*' | head -1 | grep -o '[0-9]*')
    if [ "$got_items" != "$items" ] || [ "$got_rels" != "$rels" ] || [ "$got_crit" != "$crit" ]; then
        say "FAIL $f: بنود $got_items/$items · علاقات $got_rels/$rels · حرج $got_crit/$crit"; fail=1; return
    fi
    local out; out=$(python3 tools/xer_cpm2.py "gate/samples/$f.xer" --app "/tmp/$f.2.txt" 2>&1)
    local gd gc
    gd=$(printf '%s' "$out" | grep -o 'فروق مدة [0-9]*' | head -1 | grep -o '[0-9]*$')
    gc=$(printf '%s' "$out" | grep -o 'فروق حرج [0-9]*' | head -1 | grep -o '[0-9]*$')
    if [ "${gd:-x}" != "$dref" ] || [ "${gc:-x}" != "$dcrit" ]; then
        say "FAIL $f: فروق المدة $gd (متوقع $dref) · فروق الحرجة $gc (متوقع $dcrit)"; fail=1; return
    fi
    say "PASS $f: بنود $got_items · علاقات $got_rels · حرجة $got_crit · فروق المدة $gd · فروق الحرجة $gc"
}

build_dump || { say "FAIL: بناء/تشغيل sched-dump"; exit 1; }
# الحرجة والفروق دي أرقام معتمدة: أي حركة فيها معناها إن المحرك اتغير، والمرجع لازم يتظبط قبل الشحن
check MDL4D 62 87 7 0 0
check Project_Schedule 281 261 35 0 0
check Expressway-Project 823 1094 33 0 0

# عوم التطبيق مقابل عوم بريمافيرا المخزّن في الملف: Project_Schedule لازم يفضل 281/281
ps=$(python3 tools/xer_float_ref.py 2>&1 | grep '^Project_Schedule')
say "$ps"
printf '%s' "$ps" | grep -q '281 من 281' || { say 'FAIL: Project_Schedule فقد مطابقة العوم مع بريمافيرا'; fail=1; }

[ "$fail" -eq 0 ] && say 'GATE OK' || say 'GATE FAILED'
exit "$fail"
