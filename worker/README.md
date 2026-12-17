# بوابة الذكاء (gadwal-ai)

## القرار اللي بتحكمها

التطبيق ده بيتباع، فبيانات مشاريعه (أسماء بنود، كميات، أسعار، إجمالي تكلفة) مش بتتبعت لمزوّد مجاني
بيستخدم المحتوى للتدريب. عشان كده:

- **مزوّد واحد بس: Cloudflare Workers AI.** مفيش تحويل صامت لأي مزوّد تاني. لو وقف، الخاصية بتقول
  للمستخدم «خدمة الذكاء مش متاحة دلوقتي» وبتقف — مش بتحاول عند حد تاني.
- **كل طلب لازم يكون معاه Firebase ID token صالح.** البوابة بتتحقق من التوقيع (RS256) بمفاتيح
  Google العامة وبتفحص `aud` و`iss` و`exp` و`iat`، وأي طلب من غير توكن صحيح بيترفض.
  فحص الـOrigin لوحده مش حماية (أي حد يزوّره بـcurl)، فمش معتمد عليه.
- **حد استخدام يومي لكل مستخدم (uid)** في KV — افتراضي ٦٠ طلب/يوم، والرد لما يتعدى الحد رسالة عربية واضحة.

> **النشر من هنا ممنوع — الوركر المنشور بيتدار من وكيل الحساب.**

### سلسلة موديلات Workers AI

البوابة بتجرّب 3 موديلات من Cloudflare بالترتيب: `@cf/meta/llama-3.1-8b-instruct-fp8-fast` ثم
`@cf/meta/llama-3.2-3b-instruct` ثم `@cf/mistralai/mistral-small-3.1-24b-instruct`. التحويل بيحصل
على 429/5xx/timeout أو رد فاضي، جوه نفس الطلب وبنفس الحد اليومي (الطلب بيتحسب مرة واحدة).
كلهم على نفس الحساب ونفس الـ`AI` binding — مفيش مفتاح ولا حساب جديد. الترتيب من الأرخص للأغلى،
وتقدر تغيّره من `CF_MODELS` في `[vars]`، أو تحط موديل واحد بـ`CF_MODEL`.

مزوّدي Gemini وGroq وMistral وOpenRouter كودهم موجود في `src/index.js` تحت `INACTIVE_PROVIDERS`
للمرجع بس، **ومش بيتنادى**. Pollinations اتشال من الكود ومن الـCSP بالكامل.

## إعداد Cloudflare (مرة واحدة)

```bash
cd worker
npx wrangler login                                  # تسجيل دخول Cloudflare (مجاني، بدون كارت)
npx wrangler kv namespace create AI_LIMIT           # بيطبع id — حطّه في wrangler.toml
npx wrangler deploy                                 # بيطبع اللينك: https://gadwal-ai.<subdomain>.workers.dev
```

المطلوب قبل الـdeploy:

1. `[[kv_namespaces]]` في `wrangler.toml` مفتوح ومكتوب فيه الـ`id` بتاع `AI_LIMIT`.
2. `FIREBASE_PROJECT_ID` في `[vars]` = `mira-39d2d` (نفس مشروع Firebase بتاع التطبيق).
3. `DAILY_LIMIT` = 60 (أو أي رقم تقرره).

من غير الـKV البوابة بترفض كل الطلبات برسالة إعداد (fail closed) — مقصود، عشان مفيش شغل من غير حد.

## التحقق

```bash
curl -s https://gadwal-ai.<subdomain>.workers.dev/health | python3 -m json.tool
```

بيرجّع الإعدادات بس (من غير أي نداء موديل ومن غير توكن):

- `providers[].configured` — هل الـbinding موجود
- `limit.store` — لازم تكون `kv`؛ لو `missing` يبقى الـKV مش متظبط
- `auth` — `firebase-id-token`
- `chain` — لازم تكون `["workers-ai"]` بس

ونداء حقيقي واحد (بيتطلب توكن مستخدم مسجّل):

```bash
curl -s -H "Authorization: Bearer <ID_TOKEN>" "https://gadwal-ai.<subdomain>.workers.dev/health?probe=1"
```

## شكل الـAPI

```
POST /v1/chat        Authorization: Bearer <Firebase ID token>
{ "messages": [{"role":"user","content":"..."}], "json": true, "maxTokens": 2048 }

200 { "ok": true,  "text": "...", "provider": "workers-ai", "model": "...", "used": 3, "limit": 60 }
200 { "ok": false, "code": "unavailable", "message": "خدمة الذكاء مش متاحة دلوقتي — ..." }
401 { "ok": false, "code": "auth", "message": "خصائص الذكاء محتاجة تسجيل دخول بحساب — ..." }
429 { "ok": false, "code": "quota", "message": "وصلت لحد استخدام الذكاء النهاردة..." }
500 { "ok": false, "code": "config", "message": "خدمة الذكاء مش متظبطة على السيرفر — كلّم المطور." }
```

## التفعيل في التطبيق

`src/aiGateway.ts` فيه `AI_PROXY_URL` مضبوط على لينك الـWorker، والـCSP في `firebase.json` و
`devops/firebase.json` بيسمح بيه. المتصفح مابيبعتش أي مفتاح — التوكن بس.

**ترتيب النشر مهم:** التطبيق الأول (اللي بيبعت التوكن)، وبعده الـWorker (اللي بقى بيتحقق منه).
العكس هيقفل الذكاء مؤقتًا على النسخة القديمة اللي لسه مش بتبعت توكن.

## ملاحظات

- حد KV مش ذرّي (get ثم put)، فالزيادة تقريبية — كفاية كحد استخدام، مش محاسبة.
- الـWorker المجاني: 100,000 طلب/يوم و10ms CPU لكل طلب، وWorkers AI: 10,000 neurons/يوم.
- لو الاستخدام كبر: Durable Object بدل KV لحد ذرّي، أو Turnstile على زرار الميزة.
