import { sessionLostWhy } from '../src/authmsg.ts';
const cases = [
  ['1 مفيش نت', { online:false, hasAuthRecord:true, authWhy:'restore-failed', skewMin:0 }],
  ['2 مفيش سجل + no-store', { online:true, hasAuthRecord:false, authWhy:'no-store', skewMin:0 }],
  ['3 مفيش سجل + سبب مش معروف', { online:true, hasAuthRecord:false, authWhy:null, skewMin:0 }],
  ['4 توكن موجود والطلب فشل', { online:true, hasAuthRecord:true, authWhy:'restore-failed', skewMin:0 }],
  ['5 ساعة متأخرة 12 دقيقة', { online:true, hasAuthRecord:true, authWhy:'restore-failed', skewMin:12, skewDir:'behind' }],
  ['6 ساعة متقدمة 6 دقايق', { online:true, hasAuthRecord:true, authWhy:null, skewMin:6, skewDir:'ahead' }],
];
for (const [n,a] of cases) console.log(n, '=>', sessionLostWhy(a));
