#!/bin/sh
# اختبارات محرّك الحل الأمثل: حالات محسوبة بالإيد + الثبات، وبعدها الخطة الحقيقية لو ملفها موجود
set -e
mkdir -p /tmp/opt
npx esbuild tests/optimiser/cases.mjs --bundle --platform=node --format=esm --outfile=/tmp/opt/cases.mjs --log-level=error
node /tmp/opt/cases.mjs
if [ -f "${PLAN:-/tmp/plan-119.json}" ]; then
  npx esbuild tests/optimiser/bench.mjs --bundle --platform=node --format=esm --outfile=/tmp/opt/bench.mjs --log-level=error
  node /tmp/opt/bench.mjs
else
  echo "SKIP bench: مفيش ملف خطة حقيقية (PLAN=...)"
fi
