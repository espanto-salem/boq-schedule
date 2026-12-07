#!/bin/bash
# حاجز: أي معرّف مش معرّف (الغلطة اللي كسرت الصفحة 3 مرات) يوقف الدفع
out=$(./node_modules/.bin/tsc --noEmit --jsx react-jsx --target es2020 --module esnext --moduleResolution bundler --skipLibCheck --lib es2020,dom,dom.iterable src/*.tsx src/*.ts 2>&1)
bad=$(echo "$out" | grep -cE "error TS(2304|2448|2454|2552)")
echo "UNDEF bad=$bad"
echo "$out" | grep -E "error TS(2304|2448|2454|2552)" | head -10
[ "$bad" -eq 0 ]
