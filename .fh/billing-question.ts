import { strict as assert } from 'node:assert';
import { APP_BILLING_REPLY, isAppBillingQuestion } from '../src/billingQuestion';
const billing = ['سعر التطبيق كام؟', 'أسعار الاشتراك إيه؟', 'أدفع إزاي؟', 'عايز فاتورة ضريبية', 'ممكن أسترد فلوسي؟', 'فيه خصم على الباقة السنوية؟', 'How much is the app?', 'Are there any plans?', 'Can I pay by card?', 'Where is my invoice?', 'How do I get a refund?', 'الاشتراك للمشروع ده سعره كام؟', 'فين الدفع جوه التطبيق؟', 'التطبيق بكم؟', 'بكام؟', 'هل فيه فاتورة للتطبيق؟'];
const project = ['تكلفة المشروع كام؟', 'أغلى بند؟', 'حالة التكلفة', 'ميزانية المشروع', 'التدفق النقدي', 'بكام البند؟', 'صرف شهر يناير', 'جدول سداد مستخلص المقاول', 'فاتورة المورد للمشروع', 'What is the project budget?', 'cash flow forecast', 'how much does this item cost?', 'المسار الحرج', 'هنخلص امتى؟'];
for (const q of billing) assert.equal(isAppBillingQuestion(q), true, q);
for (const q of project) assert.equal(isAppBillingQuestion(q), false, q);
assert(!/\p{N}/u.test(APP_BILLING_REPLY));
console.log(`PASS: ${billing.length} billing, ${project.length} unchanged project/nonbilling examples; no numbers in the reply`);
