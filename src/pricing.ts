/** F08: السعر المعلن لبريميوم «سلاحك السري» — قرار المنتج: 299 ج.م شهريًا أو 2,400 ج.م سنويًا */
export const PRICE = { monthly: 299, yearly: 2400 };
export const PRICE_MONTHLY_TXT = `${PRICE.monthly} ج.م شهريًا`;
export const PRICE_YEARLY_TXT = `${PRICE.yearly.toLocaleString('en-US')} ج.م سنويًا`;
/** الوفر السنوي مقابل الدفع الشهري */
export const PRICE_SAVE = PRICE.monthly * 12 - PRICE.yearly;
/** محاولة مجانية واحدة لكل ميزة — ده اللي التطبيق بيعمله فعلاً */
export const TRIAL_TXT = 'محاولة مجانية واحدة لكل ميزة قبل الاشتراك';
export const waUrl = (msg = 'أهلاً، عايز أشترك في بريميوم في تطبيق جدول — ميزات «سلاحك السري»') => `https://wa.me/201022311617?text=${encodeURIComponent(msg)}`;
