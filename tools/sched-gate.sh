#!/usr/bin/env bash
# بوابة مرجع الجدولة: بتفشل لو أي ملف من الثلاثة اتحرك عن الأرقام المعتمدة.
# الاستخدام: ./tools/sched-gate.sh            (على gate/samples)
#            SAMPLES=/tmp/broken ./tools/sched-gate.sh   (لإثبات إن البوابة بتحمر فعلًا)
#
# ملاحظة معتمدة (2026-12-09): MDL4D حرجتها 6 مش 7. السبعة كانت تقريب يومي في المحرك القديم،
# وبريمافيرا نفسها بتعلّم 6 (driving_path_flag). ممنوع أي حد «يصلّح» الرقم لـ7 تاني.
#
# قاعدة صارمة: أي مقارنة ما بترجعش أرقام = فشل باسم السبب، مش نجاح.
set -u
cd "$(dirname "$0")/.." || exit 1
SAMPLES="${SAMPLES:-gate/samples}"
fail=0
say() { printf '%s\n' "$1"; }

REF="${REF:-tools/xer_cpm3.py}"

build_dump() {
    if ! npx esbuild tools/sched-dump.mjs --bundle --platform=node --format=esm --outfile=/tmp/dump.mjs --log-level=error; then
        say 'FAIL: esbuild للدامب فشل'; return 1
    fi
    local f
    for f in MDL4D Project_Schedule Expressway-Project; do
        if ! node /tmp/dump.mjs "$SAMPLES/$f.xer" > "/tmp/$f.2.txt" 2>"/tmp/$f.err"; then
            say "FAIL $f: تشغيل الدامب فشل — $(head -1 "/tmp/$f.err" 2>/dev/null)"; return 1
        fi
    done
}

# رقم من نص: "بنود 62" -> 62
field() { printf '%s' "$1" | grep -o "$2 [0-9]*" | head -1 | grep -o '[0-9]*$'; }

die_named() { say "FAIL $1: $2"; fail=1; return 1; }

check() { # ملف، بنود، علاقات، حرج متوقع
    local f=$1 items=$2 rels=$3 crit=$4
    local dump="/tmp/$f.2.txt"
    if [ ! -s "$dump" ]; then die_named "$f" "الدامب فاضي — الأب رجع من غير جدول (شوف /tmp/$f.err)"; return; fi
    local head; head=$(head -2 "$dump" | tr '\n' ' ')
    local got_items got_rels got_crit
    got_items=$(field "$head" 'بنود'); got_rels=$(field "$head" 'علاقات'); got_crit=$(field "$head" 'حرجة')
    if [ -z "$got_items" ] || [ -z "$got_rels" ] || [ -z "$got_crit" ]; then
        die_named "$f" "مش لاقي (بنود/علاقات/حرجة) في سطر الدامب — الصيغة اتغيرت"; return
    fi
    if [ "$got_items" != "$items" ] || [ "$got_rels" != "$rels" ] || [ "$got_crit" != "$crit" ]; then
        die_named "$f" "بنود $got_items/$items · علاقات $got_rels/$rels · حرج $got_crit/$crit"; return
    fi

    local out; out=$(python3 "$REF" "$SAMPLES/$f.xer" --app "$dump" --p6float 2>&1)
    local compared gd gf gc pf
    compared=$(field "$out" 'مقارنة')
    gd=$(field "$out" 'فروق مدة'); gf=$(field "$out" 'فروق عوم'); gc=$(field "$out" 'فروق حرج')
    # تواريخ البداية والنهاية للبنود اللي مدتها > 0: صفر إجباري.
    # (اتفاقية العرض: النهاية على اليوم اللي بتحصل فيه، والمعالم بتتحسب لوحدها لأن تمثيل لحظتها عند حد اليوم مسألة تانية)
    gs=$(printf '%s' "$out" | grep -o 'فروق بداية مبكرة [0-9]*' | grep -o '[0-9]*$')
    ge=$(printf '%s' "$out" | grep -o 'فروق نهاية مبكرة [0-9]*' | grep -o '[0-9]*$')
    # اللحظة اللي المحرك ماسكها بالدقيقة، والمعالم (صفرية المدة) بتواريخها.
    # المعلم بياخد لحظة نهاية سابقه زي ما هي وبينطبع على اليوم اللي بيحصل فيه — زي بريمافيرا.
    gi=$(printf '%s' "$out" | grep -o 'فروق لحظة البداية [0-9]*' | grep -o '[0-9]*$')
    gm1=$(printf '%s' "$out" | grep -o 'معالم: فروق بداية [0-9]*' | grep -o '[0-9]*$')
    gm2=$(printf '%s' "$out" | grep -o 'فروق نهاية [0-9]*' | tail -1 | grep -o '[0-9]*$')
    pf=$(field "$out" 'عوم مقابل بريمافيرا: فروق')
    if [ -z "$compared" ] || [ -z "$gd" ] || [ -z "$gf" ] || [ -z "$gc" ] || [ -z "$pf" ]; then
        die_named "$f" "المرجع ما رجّعش أرقام المقارنة (مدة/عوم/حرج/عوم بريمافيرا) — المقارنة نفسها فشلت"; return
    fi
    if [ "$compared" -lt "$items" ]; then
        die_named "$f" "المرجع قارن $compared بند بس من $items — صفوف ناقصة في الدامب"; return
    fi
    if [ "$gd" != "0" ] || [ "$gf" != "0" ] || [ "$gc" != "0" ] || [ "$pf" != "0" ]; then
        die_named "$f" "فروق مدة $gd · فروق عوم $gf · فروق حرج $gc · عوم مقابل بريمافيرا $pf (كلها لازم 0)"; return
    fi
    if [ "${gs:-x}" != 0 ] || [ "${ge:-x}" != 0 ]; then
        die_named "$f" "فروق تاريخ بداية $gs · فروق تاريخ نهاية $ge (لازم 0)"; return
    fi
    if [ "${gi:-x}" != 0 ] || [ "${gm1:-x}" != 0 ] || [ "${gm2:-x}" != 0 ]; then
        die_named "$f" "فروق لحظة بداية $gi · معالم بداية $gm1 · معالم نهاية $gm2 (لازم 0)"; return
    fi
    say "PASS $f: بنود $got_items · علاقات $got_rels · حرجة $got_crit · مدة $gd · عوم $gf · حرج $gc · عوم P6 $pf"
}

build_dump || exit 1
check MDL4D 62 87 6
check Project_Schedule 281 261 35
check Expressway-Project 823 1094 33

if [ "$fail" != "0" ]; then say 'GATE FAILED'; exit 1; fi
say 'GATE PASSED'
