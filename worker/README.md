# بوابة الذكاء (gadwal-ai) — مزوّدين مجانيين بترتيب وتحويل تلقائي

## ليه البوابة دي موجودة

كل خواص الذكاء في «جدول» كانت بتكلم مزوّد واحد بس (`text.pollinations.ai`) من المتصفح، من غير أي بديل.
المزوّد ده اتغيّر عنده حاجتين:

- موديل `openai` (اللي التطبيق بيبعته) بيرجع **400** — `Invalid model or alias: "openai/gpt-6-luna:classic"`،
  يعني الاسم القديم بقى بيحلّ لموديل متقاعد. اتقاس ٣ مرات في ١٦ ديسمبر ٢٠٢٦ بنفس النتيجة.
- الطبقة المجانية بقت **رد واحد كل ٤٥ ثانية لكل IP** (`402 FREE_LIMIT`)، فأي خاصية بتعمل أكتر من نداء ورا بعض بتقع.

البوابة دي بتحط طبقة واحدة قدام كل النداءات: المفاتيح على السيرفر، والتبديل بين المزوّدين تلقائي.

## الترتيب والحدود (من صفحات المزوّدين نفسها، ١٦ ديسمبر ٢٠٢٦)

| # | المزوّد | الحد المجاني | كارت؟ | متوافق OpenAI؟ | ليه في الترتيب ده |
|---|---------|---------------|-------|-----------------|--------------------|
| 1 | Google Gemini (AI Studio) | موديلات `gemini-3.8-flash` و`gemini-3.5-flash-lite` مجانية (Free of charge). الـRPM/RPD لكل موديل بتظهر في AI Studio | لأ | لأ (`generateContent`) — محوّل مكتوب هنا | أحسن عربي وأكبر سقف يومي |
| 2 | Groq | `openai/gpt-oss-120b`: 10 RPM / 100 RPD / 8K TPM / 200K TPD (على مستوى الحساب) | لأ | أيوه | سريع جدًا وJSON منتظم |
| 3 | Mistral (free tier) | الأرقام بتظهر في Console بتاعهم بعد التسجيل (مش منشورة على صفحة الـdocs) | لأ (تأكيد موبايل) | أيوه | احتياطي تالت بمفتاح تاني |
| 4 | OpenRouter `:free` | 20 RPM و **50 طلب/يوم** (لو مفيش رصيد)، 1000/يوم لو فيه ١٠$ رصيد | لأ | أيوه | الحساب موجود بالفعل، بس سقفه اليومي صغير فمش ينفع عمود فقري |
| 5 | Cloudflare Workers AI | 10,000 neurons/يوم (مثال: llama-3.1-8b ≈ 4.1k neurons لكل 1M إدخال و34.9k لكل 1M إخراج) | لأ | لأ (binding) | مجاني على نفس حساب الـWorker، من غير أي مفتاح |
| 6 | Pollinations (بدون مفتاح) | رد واحد كل ٤٥ ثانية لكل IP — **ومكسور حاليًا** | لأ | أيوه | آخر محاولة بس |

ملاحظة مهمة: موديلات OpenRouter المجانية اللي شغالة دلوقتي بتتقفل وتتفتح، والافتراضي هنا
`z-ai/glm-5.3:free` — لو اتقفل، غيّره من `OPENROUTER_MODEL` (القائمة: `GET https://openrouter.ai/api/v1/models` واختار اللي آخره `:free`).

## الحسابات (كلها مجانية، بدون كارت — بتتعمل من صاحب التطبيق)

1. **Cloudflare** (بتستضيف البوابة): https://dash.cloudflare.com/sign-up — إيميل + باسورد، مفيش كارت.
2. **Google AI Studio** (مفتاح Gemini): https://aistudio.google.com/apikey — «Create API key» على حساب جوجل.
3. **Groq**: https://console.groq.com — تسجيل بجوجل، بعدها API Keys → Create.
4. **Mistral**: https://console.mistral.ai — تسجيل، تأكيد موبايل، بعدها API Keys.
5. **OpenRouter**: الحساب موجود خلاص (`OpenRouter API key (Gadwal)` في الـvault) — مفيش خطوة جديدة.

المفاتيح **مش** بتتبعت في شات ولا بتتحفظ في الريبو. بتتحط أسرار على الـWorker:

```bash
cd worker
npx wrangler login                     # يفتح المتصفح، تسجيل دخول Cloudflare
npx wrangler secret put GEMINI_KEY     # الصق المفتاح لما يطلبه
npx wrangler secret put GROQ_KEY
npx wrangler secret put MISTRAL_KEY
npx wrangler secret put OPENROUTER_KEY
npx wrangler deploy                    # بيطبع اللينك: https://gadwal-ai.<subdomain>.workers.dev
```

## التفعيل في التطبيق (خطوتين بعد الـdeploy)

1. `src/aiGateway.ts`: حط اللينك في `AI_PROXY_URL` (من غير `/` في الآخر).
2. الـCSP: ضيف نفس الدومين في `connect-src` في `firebase.json` و`devops/firebase.json`، مثلًا:
   `... https://text.pollinations.ai https://gadwal-ai.<subdomain>.workers.dev ...`

قبل الخطوتين دول التطبيق بيفضل على المسار القديم زي ما هو — مفيش أي كسر.

## التحقق إنه شغال فعلًا

```bash
curl -s https://gadwal-ai.<subdomain>.workers.dev/health | python3 -m json.tool
```

كل مزوّد بيظهر بـ`ok: true/false` و`status` و`ms` و`error`. متقولش «شغال» على أي مزوّد قبل ما تشوف `ok: true` في الرد ده.

## شكل الـAPI

```
POST /v1/chat
{ "messages": [{"role":"user","content":"..."}], "json": true, "maxTokens": 2048 }

200 { "ok": true,  "text": "...", "provider": "gemini", "model": "...", "tried": [...] }
200 { "ok": false, "message": "خدمة الذكاء مش متاحة دلوقتي — ...", "tried": [...] }
```

`tried` بيوضح كل مزوّد جرّب، وليه اتخطى (مفيش مفتاح / في فترة تهدئة) أو فشل (الكود والرسالة) — ده اللي بيخلي التشخيص بعد كده دقيقة واحدة.

## ملاحظات

- المفاتيح كلها على السيرفر. الـbundle فيه لينك البوابة بس.
- الـCORS بيقبل `*.web.app` و`*.firebaseapp.com` و`localhost` بس.
- الـWorker المجاني: 100,000 طلب/يوم و10ms CPU لكل طلب — كفاية جدًا للاستخدام ده.
- فترة التهدئة في الذاكرة داخل الـWorker (بتتصفّر مع إعادة التشغيل) — كفاية، ولو عايز تهدئة مشتركة بين النسخ استخدم KV.
- لو الاستخدام كبر: ممكن نضيف حد طلبات لكل IP (KV/Durable Object) أو Turnstile على زرار الميزة.
