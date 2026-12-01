// قواعد تسلسل عابرة للتخصصات (بين أدوار: مباني/تأسيس/محارة/أرضيات/دهان/فرش/اختبار) — بيانات (كانت RULES2 في logic.ts).
import { SRC_NOOR, type KBMeta } from './types';
import type { LinkType } from '../boq';

export interface CrossRule extends KBMeta {
    from: string;
    to: string;
    rel: LinkType;
    lag: number;
}

export const CROSS_RULES: CrossRule[] = [
    { id: 'X-01', v: 1, name: 'المباني ثم التأسيسات بالتداخل', type: 'soft', src: SRC_NOOR, status: 'active', from: 'mason', to: 'rough', rel: 'SS', lag: 5, reason: 'تأسيسات الصحي والكهرباء تبدأ بعد بدء المباني بأيام (تداخل مسموح — يُعلَّم للمراجعة)' },
    { id: 'X-02', v: 1, name: 'التأسيسات قبل المحارة', type: 'hard', src: SRC_NOOR, status: 'active', from: 'rough', to: 'plaster', rel: 'FS', lag: 0, reason: 'تأسيسات الصحي والكهرباء قبل المحارة' },
    { id: 'X-03', v: 1, name: 'المباني قبل المحارة', type: 'hard', src: SRC_NOOR, status: 'active', from: 'mason', to: 'plaster', rel: 'FS', lag: 0, reason: 'المباني قبل المحارة' },
    { id: 'X-04', v: 1, name: 'الأرضيات قبل الأطقم', type: 'hard', src: SRC_NOOR, status: 'active', from: 'floor', to: 'fixture', rel: 'FS', lag: 0, reason: 'الأرضيات قبل تركيب الأطقم الصحية' },
    { id: 'X-05', v: 1, name: 'الدهان قبل فرش الكهرباء', type: 'hard', src: SRC_NOOR, status: 'active', from: 'paint', to: 'efinal', rel: 'FS', lag: 0, reason: 'الدهان قبل فرش الكهرباء (مفاتيح ونقاط)' },
    { id: 'X-06', v: 1, name: 'الدهان قبل الأطقم', type: 'hard', src: SRC_NOOR, status: 'active', from: 'paint', to: 'fixture', rel: 'FS', lag: 0, reason: 'الدهان قبل تركيب الأطقم' },
    { id: 'X-07', v: 1, name: 'المحارة قبل الأرضيات', type: 'hard', src: SRC_NOOR, status: 'active', from: 'plaster', to: 'floor', rel: 'FS', lag: 0, reason: 'المحارة قبل الأرضيات' },
    { id: 'X-08', v: 1, name: 'المحارة قبل الدهان', type: 'hard', src: SRC_NOOR, status: 'active', from: 'plaster', to: 'paint', rel: 'FS', lag: 0, reason: 'المحارة قبل الدهانات' },
    { id: 'X-09', v: 1, name: 'الأرضيات قبل الدهان', type: 'hard', src: SRC_NOOR, status: 'active', from: 'floor', to: 'paint', rel: 'FS', lag: 0, reason: 'الأرضيات (الشغل المبلول) قبل الدهانات' },
    { id: 'X-10', v: 1, name: 'فرش الكهرباء قبل الاختبار', type: 'hard', src: SRC_NOOR, status: 'active', from: 'efinal', to: 'test', rel: 'FS', lag: 0, reason: 'فرش الكهرباء قبل الاختبار والتسليم' },
    { id: 'X-11', v: 1, name: 'الأطقم قبل الاختبار', type: 'hard', src: SRC_NOOR, status: 'active', from: 'fixture', to: 'test', rel: 'FS', lag: 0, reason: 'تركيب الأطقم قبل الاختبار والتسليم' },
    { id: 'X-12', v: 1, name: 'الدهان قبل الاختبار', type: 'hard', src: SRC_NOOR, status: 'active', from: 'paint', to: 'test', rel: 'FS', lag: 0, reason: 'الدهانات قبل الاختبار والتسليم' },
];
