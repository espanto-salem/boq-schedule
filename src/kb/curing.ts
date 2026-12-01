// قيم المعالجة وفك الشدات (أيام) بين الصبات المتتالية — بيانات (كانت مبعثرة في logic.ts).
// lagFor في logic.ts: كابولي 21، بلاطات max(الأساس,7)، أعمدة min(الأساس,3)، غيرها = الأساس (7 افتراضيًا).
import { SRC_ECP, SRC_ENGMAH, SRC_NOOR, type KBMeta } from './types';

export interface CuringRule extends KBMeta {
    /** المفتاح المستخدم في lagFor */
    key: 'cantilever' | 'slab' | 'cols' | 'default';
    days: number;
    /** min/max مع قيمة الإعداد الأساسية */
    clamp?: 'min' | 'max';
}

export const DEFAULT_CURING_DAYS = 7;

export const CURING_RULES: CuringRule[] = [
    { id: 'CUR-01', v: 1, name: 'معالجة افتراضية', type: 'soft', src: SRC_NOOR, status: 'active', key: 'default', days: 7, reason: 'مدة المعالجة 7 أيام افتراض شائع، والكود يربطها ببلوغ ~70% من المقاومة', note: 'القيمة قابلة للتعديل من إعداد المشروع' },
    { id: 'CUR-02', v: 1, name: 'الأعمدة بعد القواعد', type: 'soft', src: SRC_ECP, status: 'active', key: 'cols', days: 3, clamp: 'min', reason: 'فك شدة الأعمدة بعد يومين و3 أيام قبل تحميلها', note: 'مراجعة مهندس التخطيط: الأعمدة بعد القواعد 3 أيام' },
    { id: 'CUR-03', v: 1, name: 'البلاطات بعد الأعمدة', type: 'soft', src: SRC_ECP, status: 'active', key: 'slab', days: 7, clamp: 'max', reason: 'بلاطات البحور الصغيرة تُفك شداتها بعد ~7 أيام (ECP 203 للتفاصيل)' },
    { id: 'CUR-04', v: 1, name: 'الكابولي والبلكونات', type: 'hard', src: SRC_ENGMAH, status: 'active', key: 'cantilever', days: 21, reason: 'الكوابيل تحتاج 21 يوم قبل فك الشدة والتحميل' },
];

/** عزل الأساسات بعد صب القواعد + معالجة */
export const CUR_INSULATION_LAG: KBMeta & { days: number } = {
    id: 'CUR-05', v: 1, name: 'العزل بعد الصب والمعالجة', type: 'soft', src: SRC_NOOR, status: 'active', days: 3,
    reason: 'عزل الأساسات بعد خرسانة القواعد + 3 أيام معالجة على الأقل',
};

/** الردم بعد العزل/القواعد */
export const CUR_BACKFILL_LAG: KBMeta & { days: number } = {
    id: 'CUR-06', v: 1, name: 'الردم بعد العزل', type: 'soft', src: SRC_NOOR, status: 'active', days: 1,
    reason: 'الردم حول الأساسات بعد العزل (أو صب القواعد) بيوم — طبقات 25-30 سم',
};
