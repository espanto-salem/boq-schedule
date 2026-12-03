// مصادر معيارية موثقة لقواعد الربط والبلاننج (وثيقة المستخدم 2026-12-03 + بحث مستقل).
// كل مصدر بحالته: general = مرجع منشور لم نتحقق من نصه بندًا بندًا بعد؛ expert-reviewed = راجعه المستخدم/خبير.
// لا نعتبر مخرجات الذكاء الاصطناعي مصدرًا هندسيًا معتمدًا — أي قاعدة مصدرها AI تبقى «مراجعة مطلوبة».
import type { KBSource } from './types';

/** AACE RP 24R-03 — Developing Activity Logic: بناء منطق الأنشطة والـ Predecessors/Successors قبل حساب المدد */
export const SRC_AACE: KBSource = {
    kind: 'literature',
    ref: 'AACE International Recommended Practice 24R-03 — Developing Activity Logic',
    url: 'https://web.aacei.org/docs/default-source/toc/toc_24r-03.pdf',
    status: 'general',
    date: '2026-12-03',
};

/** PMI Practice Standard for Scheduling — قواعد شبكة الجدول، منع الأنشطة المفتوحة، تفضيل FS */
export const SRC_PMI: KBSource = {
    kind: 'literature',
    ref: 'PMI Practice Standard for Scheduling (2nd ed.) — قواعد الشبكة، منع الأنشطة المفتوحة، تفضيل Finish-to-Start',
    url: 'https://www.pmi.org/-/media/pmi/documents/public/pdf/certifications/practice-standard-scheduling.pdf',
    status: 'general',
    date: '2026-12-03',
};

/** Oracle Primavera P6 — التعريف الرسمي للعلاقات والـ Lag/Lead */
export const SRC_P6: KBSource = {
    kind: 'literature',
    ref: 'Oracle Primavera P6 EPPM User Guide — Relationship types (FS/SS/FF/SF), Lag & Lead',
    url: 'https://docs.oracle.com/cd/F88966_01/English/User_Guides/p6_eppm_user/6616.htm',
    status: 'general',
    date: '2026-12-03',
};

/** CMU Project Management for Construction — فصل التخطيط الإنشائي (أمثلة حفر/خرسانة/فك شدات/معالجة) */
export const SRC_CMU9: KBSource = {
    kind: 'literature',
    ref: 'Carnegie Mellon — Project Management for Construction, Ch.9 Construction Planning',
    url: 'https://www.cmu.edu/cee/projects/PMbook/09_Construction_Planning.html',
    status: 'general',
    date: '2026-12-03',
};

/** CMU — فصل إجراءات الجدولة (العلاقات والـ Leads/Lags تطبيقيًا) */
export const SRC_CMU10: KBSource = {
    kind: 'literature',
    ref: 'Carnegie Mellon — Project Management for Construction, Ch.10 Fundamental Scheduling Procedures',
    url: 'https://www.cmu.edu/cee/projects/PMbook/10_Fundamental_Scheduling_Procedures.html',
    status: 'general',
    date: '2026-12-03',
};

/** buildingSMART IFC — IfcRelSequence: تمثيل العلاقة بين عمليتي بناء في نموذج BIM */
export const SRC_IFC: KBSource = {
    kind: 'literature',
    ref: 'buildingSMART IFC 4.3 — IfcRelSequence (Predecessor/Successor + IfcLagTime)',
    url: 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcRelSequence.html',
    status: 'general',
    date: '2026-12-03',
};

/** RICS — إرشادات استخدام Logic Links في تحليل البرامج والمسار الحرج */
export const SRC_RICS: KBSource = {
    kind: 'literature',
    ref: 'RICS — Construction guidance: use of logic links in programme analysis',
    url: 'https://consultations.rics.org/constructionguidance/viewCompoundDoc?docid=17310164',
    status: 'general',
    date: '2026-12-03',
};

/** ECP 203 — مدد فك الشدات والمعالجة (مرجع عام؛ الأرقام لسه محتاجة تحقق نصي) */
export const SRC_ECP_LINK: KBSource = {
    kind: 'ecp',
    ref: 'ECP 203 — مدد فك الشدات وفترات المعالجة (مرجع عام)',
    status: 'general',
    date: '2026-12-03',
};

/** وثيقة المستخدم (مصطفى) لقواعد الربط والبلاننج — المصدر الحاكم عند التعارض */
export const SRC_USER: KBSource = {
    kind: 'expert',
    ref: 'وثيقة المستخدم لقواعد الربط والبلاننج (مصطفى، 2026-12-03): الطبقات الأربع + أمثلة القواعد المدنية + شكل القاعدة + قواعد منع الأخطاء',
    status: 'expert-reviewed',
    date: '2026-12-03',
};
