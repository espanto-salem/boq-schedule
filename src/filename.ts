// اسم ملف التنزيل: لاتيني دايمًا — كروم بيرمي أي اسم فيه عربي ويحفظ الملف باسم «download»
// من غير امتداد (متجرّب)، فالاسم اللاتيني هو اللي بيوصل للعميل صح.
// العربي بيتحوّل ترانسليتريشن بسيط (مش «project») عشان العميل يعرف المشروع من اسم الملف.
const AR: Record<string, string> = {
    'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z',
    'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'o',
    'ي': 'i', 'ى': 'a', 'ة': 'a', 'ء': '', 'ؤ': 'o', 'ئ': 'e',
};
const CONSONANT = /[bcdfghjklmnpqrstvwxyz]/;

export function translit(name: string): string {
    const chars = Array.from(String(name || ''));
    let out = '';
    for (const ch of chars) {
        const mapped = AR[ch];
        if (mapped !== undefined) {
            if (mapped && CONSONANT.test(mapped[0]) && CONSONANT.test(out.slice(-1))) out += 'a';
            out += mapped;
        } else if (/[a-zA-Z0-9]/.test(ch)) {
            out += ch.toLowerCase();
        } else {
            out += '-';
        }
    }
    return out.replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

export function fileBase(name: string): string {
    const clean = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
    const latin = clean.replace(/[^\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim();
    const base = /[\p{L}\p{N}]/u.test(clean) ? (latin || translit(clean)) : '';
    const safe = base.replace(/[^A-Za-z0-9 -]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
    return safe || translit(clean) || 'gadwal';
}
