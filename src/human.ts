// أكواد الأخطاء الخام مش للمستخدم: بنحوّلها لكلام مفهوم، والكود الأصلي بيتسجل في الكونسول لو احتجناه
export const humanCode = (code: string): string => {
    const raw = String(code || '');
    if (/[\u0600-\u06FF]/.test(raw)) return raw;
    if (/PERMISSION|DENIED|unauthor|forbidden/i.test(raw)) return 'السحابة رفضت العملية (صلاحيات الحساب)';
    if (/timeout|deadline/i.test(raw)) return 'السحابة ماردّتش في الوقت';
    if (/404|not.?found/i.test(raw)) return 'المشروع مش موجود';
    if (/HTTP_5|\b50\d\b/.test(raw)) return 'السحابة وقعت مؤقتًا';
    if (/HTTP_/.test(raw)) return 'مشكلة اتصال بالسحابة';
    if (/network|fetch|Failed|offline/i.test(raw)) return 'مشكلة في الاتصال بالإنترنت';
    return 'حصل خطأ غير متوقع. جرّب تحدّث الصفحة، ولو اتكرر ابعتلنا صورة الشاشة.';
};
export const logCode = (tag: string, code: string) => { try { console.warn(tag, code); } catch (e) { void e; } };
