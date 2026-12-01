import fs from 'node:fs';
import { readXlsxSheets, autoImport } from '../src/xlsx.ts';
import { parseBOQ, enTerms } from '../src/boq.ts';
import { strictStage } from '../src/logic.ts';
const STAGE_WORDS = [
    { stage: 1, words: ['حفر', 'ردم', 'تربة', 'تربه', 'إحلال', 'احلال', 'أحلال', 'تسوية', 'تمهيد'] },
    { stage: 2, words: ['عادية', 'نظافة'] },
    { stage: 3, words: ['حديد', 'تسليح'] },
    { stage: 4, words: ['قواعد', 'لبشة'] },
    { stage: 5, words: ['أعمدة', 'سلالم'] },
    { stage: 6, words: ['أسقف', 'بلاطات', 'سقف'] },
    { stage: 7, words: ['مباني', 'طوب', 'تمديد', 'مواسير', 'علب', 'تأريض'] },
    { stage: 8, words: ['عزل', 'عازل', 'عازلة'] },
    { stage: 9, words: ['محارة', 'بياض'] },
    { stage: 10, words: ['بلاط', 'سيراميك', 'رخام', 'جبس', 'أسلاك', 'كابلات', 'دقشوم', 'أسفلت', 'اسفلت', 'طبقة أساس', 'موزايكو', 'أرضيات', 'ارضيات'] },
    { stage: 11, words: ['دهان', 'أبواب', 'نجارة', 'ألومنيوم', 'شبابيك', 'لوحات'] },
    { stage: 12, words: ['خزانات', 'سخانات'] },
    { stage: 13, words: ['أطقم', 'خلاطات', 'نقاط', 'إنارة', 'مفاتيح', 'مفتاح', 'مرحاض', 'حوض', 'سيفون', 'كشاف', 'مقبس', 'صندوق توصيل', 'لوحة توزيع', 'شفاط', 'جاليتراب', 'مزراب', 'برداية'] },
    { stage: 14, words: ['اختبار', 'تسليم'] },
];
const buf = fs.readFileSync('/downloads/file-99ce2ee3.xlsx');
const sheets = await readXlsxSheets(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const parsed = parseBOQ(autoImport(sheets).lines.join('\n'));
const wanted = ['17', '23', '3', '4', '108', '10'];
for (const it of parsed.items) {
    if (!wanted.includes(it.code)) continue;
    const hits = [];
    for (const e of STAGE_WORDS) for (const w of e.words) if (it.name.includes(w)) hits.push(`${e.stage}:${w}`);
    console.log(`[${it.code}] strict=${strictStage(it.name)} hits=${hits.join(' ')}`);
    console.log('   name:', it.name.slice(0, 220).replace(/\n/g, ' '));
}
