import { UNITS, arBand } from './boq';
// قارئ xlsx بسيط يشتغل في المتصفح بدون مكتبات: zip + XML
function u16(b: Uint8Array, o: number) { return b[o] | (b[o + 1] << 8); }
function u32(b: Uint8Array, o: number) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
    const stream = new Blob([data as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) {
        if (u32(buf, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('not a zip');
    const count = u16(buf, eocd + 10);
    let p = u32(buf, eocd + 16);
    const out = new Map<string, Uint8Array>();
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
        if (u32(buf, p) !== 0x02014b50) break;
        const method = u16(buf, p + 10);
        const csize = u32(buf, p + 20);
        const nlen = u16(buf, p + 28);
        const elen = u16(buf, p + 30);
        const clen = u16(buf, p + 32);
        const lho = u32(buf, p + 42);
        const name = dec.decode(buf.subarray(p + 46, p + 46 + nlen));
        const dataStart = lho + 30 + u16(buf, lho + 26) + u16(buf, lho + 28);
        const raw = buf.subarray(dataStart, dataStart + csize);
        if (/^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml|workbook\.xml|_rels\/workbook\.xml\.rels)$/.test(name)) {
            out.set(name, method === 0 ? raw : await inflateRaw(raw));
        }
        p += 46 + nlen + elen + clen;
    }
    return out;
}

function decodeXml(text: string): string {
    return text
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&amp;/g, '&');
}

function textOf(xml: string): string {
    const parts: string[] = [];
    const re = /<t[^>]*>([\s\S]*?)<\/t>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) parts.push(m[1]);
    return decodeXml(parts.join(''));
}

function colIndex(ref: string): number {
    const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
}

export interface SheetData { name: string; rows: string[][]; }

// يقرا كل الشيتات (بالترتيب اللي في الملف) ويرجع صفوف كل شيت بنفس ترقيم إكسيل
export async function readXlsxSheets(file: ArrayBuffer): Promise<SheetData[]> {
    if (file.byteLength > 25 * 1024 * 1024) throw new Error('الملف كبير جداً');
    const files = await unzip(new Uint8Array(file));
    const dec = new TextDecoder();
    const shared: string[] = [];
    const ss = files.get('xl/sharedStrings.xml');
    if (ss) {
        const xml = dec.decode(ss);
        const re = /<si[^>]*>([\s\S]*?)<\/si>/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(xml))) shared.push(textOf(m[1]));
    }
    const paths = Array.from(files.keys()).filter((key) => /^xl\/worksheets\/[^/]+\.xml$/.test(key)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (!paths.length) throw new Error('no sheet');
    // أسماء الشيتات من workbook.xml
    const named: { name: string; path: string }[] = [];
    const wb = files.get('xl/workbook.xml');
    const rels = files.get('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
        const relMap = new Map<string, string>();
        const relXml = dec.decode(rels);
        const rr = /<Relationship\b([^>]*)\/?>/g;
        let m: RegExpExecArray | null;
        while ((m = rr.exec(relXml))) {
            const id = /\bId="([^"]*)"/.exec(m[1]);
            const target = /\bTarget="([^"]*)"/.exec(m[1]);
            if (id && target) relMap.set(id[1], target[1].replace(/^\/?(xl\/)?/, 'xl/'));
        }
        const wbXml = dec.decode(wb);
        const sr = /<sheet\b([^>]*)\/?>/g;
        while ((m = sr.exec(wbXml))) {
            const nm = /\bname="([^"]*)"/.exec(m[1]);
            const rid = /\br:id="([^"]*)"/.exec(m[1]);
            const path = rid ? relMap.get(rid[1]) : '';
            if (nm && path && files.has(path)) named.push({ name: decodeXml(nm[1]).trim(), path });
        }
    }
    const list = named.length ? named : paths.map((path, at) => ({ name: `شيت ${at + 1}`, path }));
    const parse = (path: string): string[][] => {
        const xml = dec.decode(files.get(path) as Uint8Array);
        const rows: string[][] = [];
        const rowRe = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
        let rm: RegExpExecArray | null;
        while ((rm = rowRe.exec(xml))) {
            const rAttr = /\br="(\d+)"/.exec(rm[1]);
            const at = rAttr ? Number(rAttr[1]) - 1 : rows.length;
            if (at >= 20000) break;
            while (rows.length < at) rows.push([]);
            const cells: string[] = [];
            const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
            let cm: RegExpExecArray | null;
            while ((cm = cellRe.exec(rm[2] || ''))) {
                const attrs = cm[1];
                const body = cm[2] || '';
                const ref = /\br="([A-Z]+\d+)"/.exec(attrs);
                const type = /\bt="(\w+)"/.exec(attrs);
                const v = /<v>([\s\S]*?)<\/v>/.exec(body);
                let value = '';
                if (type && type[1] === 's' && v) value = shared[Number(v[1])] || '';
                else if (type && type[1] === 'inlineStr') value = textOf(body);
                else if (type && type[1] === 'e') value = '';
                else if (type && type[1] === 'b') value = v && v[1] === '1' ? '1' : '0';
                else if (v) {
                    value = decodeXml(v[1]);
                    if (!type || type[1] === 'n') { const num = Number(value); if (Number.isFinite(num) && value.trim() !== '') value = String(Number(num.toPrecision(12))); }
                }
                const col = Math.min(200, ref ? colIndex(ref[1]) : cells.length);
                while (cells.length < col) cells.push('');
                cells[col] = value.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').trim();
            }
            rows[at] = cells;
        }
        return rows;
    };
    return list.map((entry) => ({ name: entry.name, rows: parse(entry.path) }));
}

// تحويل الأرقام العربية/الفارسية وفواصلها لأرقام عادية
export function normDigits(text: string): string {
    return String(text || '')
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/٫/g, '.').replace(/[٬،]/g, ',');
}

export function parseNum(raw: string): number {
    let s = normDigits(raw).replace(/[\s\u00a0]/g, '');
    if (!s || !/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
    if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, '');
    else if (s.includes(',')) s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
}

const squash = (s: string) => normDigits(s).toLowerCase().replace(/[\u064b-\u065f\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
const unitKey = (s: string) => squash(s).replace(/[\s./\\\-_()]+/g, '').replace(/²/g, '2').replace(/³/g, '3');

const UNIT_MAP: Record<string, string[]> = {
    'م3': ['م3', 'م³', 'm3', 'مكعب', 'مترمكعب', 'مترمكعبه', 'cum', 'cbm'],
    'م2': ['م2', 'm2', 'مسطح', 'مترمسطح', 'مترمربع', 'مربع', 'sqm', 'مم'],
    'م.ط': ['م', 'مط', 'مل', 'متر', 'طولي', 'مترطولي', 'ml', 'lm', 'm', 'rm', 'مطولي'],
    'طن': ['طن', 'ton', 'tons', 'tonne', 'mt'],
    'عدد': ['عدد', 'بالعدد', 'no', 'nr', 'pc', 'pcs', 'قطعه', 'وحده', 'وحدات', 'مقطوعيه', 'بالمقطوعيه', 'مقطوعه', 'مقطوع', 'ls', 'lumpsum', 'lump', 'set', 'طقم', 'مجموعه', 'لوحه', 'each', 'ea', 'bulk'],
};
const UNIT_LOOKUP = new Map<string, string>();
Object.keys(UNIT_MAP).forEach((unit) => UNIT_MAP[unit].forEach((w) => UNIT_LOOKUP.set(unitKey(w), unit)));
export function normUnit(raw: string): string {
    const key = unitKey(raw || '');
    if (!key || key.length > 18) return '';
    return UNIT_LOOKUP.get(key) || '';
}
function unitFromName(name: string): string {
    const n = squash(name);
    if (/^(ب)?(ال)?متر\s*(ال)?مسطح|^بالمتر المربع/.test(n)) return 'م2';
    if (/^(ب)?(ال)?متر\s*(ال)?مكعب/.test(n)) return 'م3';
    if (/^(ب)?(ال)?متر\s*(ال)?طولي|^بالمتر الطولي/.test(n)) return 'م.ط';
    if (/^بالطن/.test(n)) return 'طن';
    if (/^بالعدد|^بالمقطوعيه/.test(n)) return 'عدد';
    return '';
}

type Cls = 'code' | 'name' | 'qty' | 'unit' | 'rate' | 'total' | 'prod' | 'crew' | 'stage' | 'preds';
// أسماء الأعمدة المدعومة (بتتعرض للمستخدم في شاشة الاستيراد وفي النموذج الفاضي)
export const SUPPORTED_COLS: { label: string; hint: string }[] = [
    { label: 'البند', hint: 'البند / الوصف / Description / Item' },
    { label: 'الكود', hint: 'الكود / Code / Item No / رقم البند' },
    { label: 'الكمية', hint: 'الكمية / Qty / Quantity / العدد' },
    { label: 'الوحدة', hint: 'الوحدة / Unit / UOM' },
    { label: 'السعر', hint: 'السعر / سعر الوحدة / Unit Price / Price / Rate / التكلفة للوحدة' },
    { label: 'الإجمالي', hint: 'الإجمالي / Total / Amount' },
    { label: 'الإنتاجية', hint: 'الإنتاجية / Productivity / معدل الإنتاجية' },
    { label: 'الطاقم', hint: 'الطاقم / Crew / عدد الأفراد' },
    { label: 'المرحلة', hint: 'المرحلة / Phase / البند الرئيسي' },
    { label: 'السوابق', hint: 'السوابق / Predecessors — أكواد بنود مفصولة بفواصل، اختياريًا النوع والفارق زي C-1 FS+2' },
];
// مطابقة مستقلة لكل عمود بترتيب أولوية: عمود واحد ميتسجلش في خانتين، و«الفئة» مش سعر
const HEAD_RULES: [Cls, RegExp][] = [
    ['preds', /سوابق|سابق|predecessor|^pred\.?$|^preds$/],
    ['code', /^(م|م\.|م\/|مسلسل|مسلسله|رقم|كود|الكود|رقم البند|كود البند|no\.?|#|ser\.?|sr\.?|sl\.?|code|item no\.?|item code|s\/n|ر\.م|الرقم)$/],
    // «أعمال» فيها «عمال» — لازم نطابق كلمة العمال لوحدها، وإلا عمود «بيان الأعمال» بيتقرا طاقم
    ['crew', /طاقم|افراد|^عمال$|^عدد العمال$|^العدد من العمال$|crew|team size/],
    ['prod', /انتاجيه|معدل الانتاج|productivity|output rate/],
    ['rate', /سعر|unit rate|\brate\b|price|تكلفه للوحده|تكلفه الوحده|unit cost|قيمه الوحده/],
    ['total', /اجمال|مجموع|total|amount|قيمه|مبلغ/],
    ['qty', /كمي|qty|quantit|^العدد$|^عدد$/],
    ['unit', /وحد|\bunit\b|uom|u\.m/],
    ['stage', /مرحله|مراحل|phase|بند رئيسي|فئات|category|^فئه$|^الفئه$/],
    ['name', /بند|بنود|وصف|بيان|اعمال|تفاصيل|مواصفات|item|description|desc|particulars|work/],
];
function headCls(cell: string): Cls | '' {
    if (!cell || cell.length > 34) return '';
    const s = squash(cell).replace(/[\n\r]+/g, ' ');
    for (const [cls, re] of HEAD_RULES) if (re.test(s)) return cls;
    return '';
}
// أسماء الأعمدة «بالحرف» (مش «فيها كلمة شبه»): سطر العناوين لازم خلاياه تكون أسماء أعمدة معروفة بالظبط
const HEAD_EXACT: Record<Cls, string[]> = {
    code: ['كود', 'الكود', 'كود البند', 'رقم', 'الرقم', 'رقم البند', 'مسلسل', 'مسلسله', 'م', 'م.', 'م/', 'no', 'no.', '#', 'code', 'item no', 'item no.', 'item code', 's/n', 'ser', 'ser.', 'sr', 'sr.', 'sl', 'sl.', 'ر.م'],
    name: ['البند', 'بند', 'البنود', 'بنود', 'الوصف', 'وصف', 'البيان', 'بيان', 'الاعمال', 'اعمال', 'بيان الاعمال', 'بيان أعمال', 'بيان اعمال', 'بيان العمل', 'وصف الاعمال', 'وصف أعمال', 'وصف البنود', 'وصف العمل', 'بيانات الاعمال', 'التفاصيل', 'تفاصيل', 'المواصفات', 'مواصفات', 'item', 'description', 'desc', 'particulars', 'work'],
    qty: ['الكميه', 'كميه', 'الكميات', 'كميات', 'العدد', 'عدد', 'qty', 'quantity', 'quantities'],
    unit: ['الوحده', 'وحده', 'الوحدات', 'وحدات', 'unit', 'units', 'uom', 'u.m', 'u/m'],
    rate: ['السعر', 'سعر', 'سعر الوحده', 'الاسعار', 'اسعار', 'unit price', 'price', 'rate', 'unit rate', 'التكلفه للوحده', 'تكلفه الوحده', 'unit cost', 'قيمه الوحده'],
    total: ['الاجمالي', 'اجمالي', 'الاجمالى', 'اجمالى', 'المجموع', 'مجموع', 'total', 'amount', 'القيمه', 'قيمه', 'المبلغ', 'مبلغ'],
    prod: ['الانتاجيه', 'انتاجيه', 'معدل الانتاجيه', 'productivity', 'output rate'],
    crew: ['الطاقم', 'طاقم', 'عدد الافراد', 'الافراد', 'افراد', 'عمال', 'crew', 'team size'],
    stage: ['المرحله', 'مرحله', 'المراحل', 'مراحل', 'phase', 'الفئه', 'فئات', 'الفئات', 'category', 'البند الرئيسي', 'بند رئيسي'],
    preds: ['السوابق', 'سوابق', 'السابق', 'predecessors', 'predecessor', 'pred', 'preds'],
};
const HEAD_EXACT_SET = new Map<string, Cls>();
(Object.keys(HEAD_EXACT) as Cls[]).forEach((cls) => HEAD_EXACT[cls].forEach((word) => HEAD_EXACT_SET.set(squash(word), cls)));
/** كلاسة الخلية لازم تساوي اسم عمود معروف بالظبط — «وحدات إنارة LED» مش عنوان عمود الوحدة */
function headClsExact(cell: string): Cls | '' {
    if (!cell) return '';
    const key = squash(cell);
    if (!key || key.length > 24) return '';
    return HEAD_EXACT_SET.get(key) || '';
}
/** صف عناوين مكرر: خليتين على الأقل أسماء أعمدة معروفة بالظبط، ومفيش أي رقم في الكمية/السعر/الكود/الإجمالي */
const isRepeatHeaderRow = (row: string[], cols: ColMap) => {
    if (!row || !row.length) return false;
    const numCols = [cols.qty, cols.rate, cols.code, cols.total].filter((c) => c >= 0);
    if (numCols.some((c) => { const v = row[c]; return !!v && parseNum(v) === parseNum(v); })) return false;
    const known = row.filter((cell) => !!cell && !!headClsExact(cell)).length;
    return known >= 2;
};
/** سطر عناوين تاني (عربي/إنجليزي) لازم يكون كله نص وأسماء أعمدة معروفة بالظبط: أي رقم في الصف = صف بيانات */
const isSecondHeader = (row: string[]) => {
    if (!row || !row.length) return false;
    if (row.some((cell) => !!cell && parseNum(cell) === parseNum(cell))) return false;
    const set = new Set<string>();
    row.forEach((cell) => { const c = cell ? headClsExact(cell) : ''; if (c) set.add(c); });
    return set.size >= 2 && (set.has('qty') || set.has('unit'));
};

export interface ColMap { name: number; qty: number; unit: number; code: number; rate: number; total: number; prod: number; crew: number; stage: number; preds: number; }
export interface SheetPlan { header: number; cols: ColMap; auto: boolean; }
export const NO_COLS: ColMap = { name: -1, qty: -1, unit: -1, code: -1, rate: -1, total: -1, prod: -1, crew: -1, stage: -1, preds: -1 };
const COL_ORDER: Cls[] = ['name', 'code', 'qty', 'unit', 'rate', 'total', 'prod', 'crew', 'stage', 'preds'];
/** ممنوع نفس العمود يتسجل في خانتين: أول خانة بالترتيب بتاخده والباقي بيتفضّى */
function dedupeCols(cols: ColMap): ColMap {
    const out = { ...cols };
    const used = new Set<number>();
    COL_ORDER.forEach((key) => {
        const c = out[key];
        if (c < 0) return;
        if (used.has(c)) { out[key] = -1; return; }
        used.add(c);
    });
    return out;
}

function numericShare(rows: string[][], col: number, from: number): number {
    let n = 0; let ok = 0;
    for (let r = from; r < Math.min(rows.length, from + 200); r++) { const v = rows[r] && rows[r][col]; if (v) { n += 1; if (parseNum(v) === parseNum(v)) ok += 1; } }
    return n ? ok / n : 0;
}
function fillByContent(rows: string[][], from: number, cols: ColMap): ColMap {
    const out = { ...cols };
    const width = rows.slice(from, from + 200).reduce((m, r) => Math.max(m, (r || []).length), 0);
    const taken = () => Object.values(out).filter((c) => c >= 0);
    if (out.unit < 0) {
        let best = -1; let bestShare = 0.3;
        for (let c = 0; c < width; c++) {
            if (taken().includes(c)) continue;
            let n = 0; let hit = 0;
            for (let r = from; r < Math.min(rows.length, from + 200); r++) { const v = rows[r] && rows[r][c]; if (v) { n += 1; if (normUnit(v)) hit += 1; } }
            if (n >= 2 && hit / n > bestShare) { bestShare = hit / n; best = c; }
        }
        out.unit = best;
    }
    if (out.name < 0) {
        let best = -1; let bestLen = 0;
        for (let c = 0; c < width; c++) {
            if (taken().includes(c)) continue;
            let tot = 0; let n = 0;
            for (let r = from; r < Math.min(rows.length, from + 200); r++) { const v = rows[r] && rows[r][c]; if (v && parseNum(v) !== parseNum(v)) { tot += v.length; n += 1; } }
            if (n >= 2 && tot / n > bestLen) { bestLen = tot / n; best = c; }
        }
        out.name = best;
    }
    if (out.qty < 0) {
        const nums: number[] = [];
        for (let c = 0; c < width; c++) { if (taken().includes(c)) continue; if (numericShare(rows, c, from) >= 0.7) nums.push(c); }
        // عمود مسلسل (1,2,3...) مش كمية
        const filtered = nums.filter((c) => {
            const vals: number[] = [];
            for (let r = from; r < Math.min(rows.length, from + 30); r++) { const v = parseNum((rows[r] && rows[r][c]) || ''); if (v === v) vals.push(v); }
            const serial = vals.length >= 3 && vals.every((v, i) => i === 0 || v === vals[i - 1] + 1);
            if (serial && out.code < 0) out.code = c;
            return !serial;
        });
        if (out.unit >= 0) {
            const after = filtered.filter((c) => c > out.unit).sort((a, b) => a - b)[0];
            const before = filtered.filter((c) => c < out.unit).sort((a, b) => b - a)[0];
            out.qty = after !== undefined ? after : before !== undefined ? before : -1;
        } else out.qty = filtered.length ? filtered[0] : -1;
        if (out.qty >= 0 && out.rate < 0) {
            const next = filtered.filter((c) => c > out.qty).sort((a, b) => a - b)[0];
            if (next !== undefined) out.rate = next;
        }
    }
    return out;
}

export function detectPlan(rows: string[][]): SheetPlan | null {
    const findHeader = (strict: boolean) => {
        let hit = -1; let hitScore = 0;
        for (let r = 0; r < Math.min(rows.length, 100); r++) {
            const row = rows[r] || [];
            const set = new Set<string>();
            row.forEach((cell) => { if (parseNum(cell) !== parseNum(cell)) { const c = strict ? headClsExact(cell) : headCls(cell); if (c) set.add(c); } });
            if (!set.has('qty') || set.size < 2) continue;
            if (set.size > hitScore) { hitScore = set.size; hit = r; }
        }
        return hit;
    };
    // الأول بأسماء الأعمدة بالظبط، ولو مفيش يبقى بالمطابقة المرنة (ملفات بأسماء غريبة)
    const strictHit = findHeader(true);
    const best = strictHit >= 0 ? strictHit : findHeader(false);
    if (best >= 0) {
        let header = best;
        const cols = { ...NO_COLS };
        const apply = (row: string[]) => row.forEach((cell, c) => {
            if (parseNum(cell) === parseNum(cell)) return;
            const cls = headCls(cell);
            if (cls && cols[cls] < 0) cols[cls] = c;
        });
        apply(rows[best] || []);
        // صف عناوين تاني تحته (زي Unit / Qty / Rate بالإنجليزي)
        const nextRow = rows[best + 1] || [];
        if (isSecondHeader(nextRow)) { apply(nextRow); header = best + 1; }
        // عمود الاسم: نفضّل «وصف/Description» على «Item/بند»، ونتأكد إن محتواه نص مش أرقام (Item ممكن يكون مسلسل)
        const specific = [rows[best] || [], nextRow].map((row) => row.findIndex((cell) => cell && parseNum(cell) !== parseNum(cell) && /وصف|بيان|تفاصيل|description|desc\b|particulars/i.test(squash(cell)) && headCls(cell) === 'name')).find((c) => c >= 0);
        if (specific !== undefined && specific >= 0) cols.name = specific;
        if (cols.name >= 0 && numericShare(rows, cols.name, header + 1) > 0.6) { if (cols.code < 0) cols.code = cols.name; cols.name = -1; }
        const filled = fillByContent(rows, header + 1, dedupeCols(cols));
        return { header, cols: filled, auto: true };
    }
    // مفيش صف عناوين: نستنتج من المحتوى
    const first = rows.findIndex((row) => row && row.some((c) => c && c.trim()));
    if (first < 0) return null;
    const cols = fillByContent(rows, first, NO_COLS);
    if (cols.qty < 0 || cols.name < 0) return null;
    return { header: -1, cols, auto: false };
}

const TOTAL_NAME = /^\s*(اجمال|إجمال|الاجمال|الإجمال|مجموع|المجموع|جمله|الجمله|اجمالى|total|sub\s*-?total|grand total|الاجمالي)/i;
const short = (text: string, max: number) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text);
const cleanText = (text: string) => String(text || '').replace(/[\u200b-\u200f]/g, '').replace(/^["'«“]+|["'»”]+$/g, '').replace(/\s+/g, ' ').trim();

export interface SkippedRow { row: number; why: string; text: string; }
export interface ExtractResult { lines: string[]; count: number; total: number; headings: string[]; divisions: { name: string; count: number; total: number }[]; skipped: SkippedRow[]; skippedTotal: number; }

/** صفوف الملاحظات والتعليمات مش أقسام: مينفعش تتحول لاسم قسم */
const NOTE_ROW = /^(ملاحظ|ملحوظ|يجب|يرجى|يراع|يراعى|يراعى|على المقاول|علي المقاول|السعر يشمل|الاسعار تشمل|الأسعار تشمل|تنبيه|هام|يتم|يرجى ملاحظة|ملاحظات|ملاحظه|n\.?b)/i;
const NOTE_ROW2 = /^(ال)?(أعمال|اعمال|الأعمال|الاعمال)\s*(تشمل|على|لا تشمل)/;
const isNoteRow = (t: string) => NOTE_ROW.test(t) || NOTE_ROW2.test(t);
const DIVISION_RULES: [RegExp, string][] = [
    [/حريق|اطفاء|إطفاء|انذار|إنذار/, 'أعمال مكافحة الحريق'],
    [/كاميرا|مراقب/, 'أعمال كاميرات المراقبة'],
    [/كهرب|كهربية/, 'أعمال الكهرباء'],
    [/غاز/, 'أعمال الغاز'],
    [/صح|صحي|الصحى|سباك/, 'أعمال صحية'],
    [/اعتياد|إعتياد|معتاد|عادى|عادي/, 'أعمال إعتيادية'],
    [/تكييف|ميكانيك|تهوية/, 'أعمال ميكانيكا'],
];
/** اسم القسم من اسم الشيت: بشيل التشكيل والتطويل والمسافات الزيادة وبطابّق على تقسيمات المقايسة المعروفة */
export function divisionOf(sheetName: string): string {
    const s = String(sheetName || '').replace(/[\u0640\u200b-\u200f]/g, '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    for (const [re, label] of DIVISION_RULES) if (re.test(s)) return label;
    // X-3: اسم شيت عام (Sheet1 / شيت 2 / ورقة 3 / Table1) مش قسم — ما نوسمش بيه كل بند
    if (/^(sheet|شيت|ورقه|ورقة|table|data|data ?sheet|قائمة|جدول)\s*[\d\-]*$/i.test(s)) return '';
    return s.replace(/^(ال)?(أعمال|اعمال)\s*/, '').trim() || s;
}

/** رقم مسلسل في عمود «م» مش كود بند: المسلسلات مابتقطعش وراثة اسم البند الأب */
const isSerialCode = (c: string) => /^\d{1,4}$/.test(c);
/** اسم البند الأب للوراثة: أول 70 حرف لو الوصف طويل */
const ctxOf = (t: string) => (t.length <= 70 ? t : t.slice(0, 70).replace(/\s+\S*$/, ''));
/** صف تكملة: اسم قصير أو بيبدأ بعلامة فرع (أ- / 1- / قطر / مقاس / سعة …) */
const isContinuation = (n: string) => n.length <= 40
    || /^\s*(?:[أ-يa-z]|[\d\u0660-\u0669]+)\s*[-.)]/.test(n)
    || /^\s*(?:قطر|مقاس|سعة|بوص|مم|سم|عرض|طول|ارتفاع|عمق|عدد)/.test(n);

export function extractItems(sheet: SheetData, plan: SheetPlan): ExtractResult {
    const { cols } = plan;
    const lines: string[] = [];
    const headings: string[] = [];
    let total = 0;
    let ctx = '';
    let ctxCode = '';
    let ctxCodeOf = '';
    let subN = 0;
    let sec = '';
    const division = divisionOf(sheet.name);
    const skipped: SkippedRow[] = [];
    let skippedTotal = 0;
    const skip = (r: number, why: string, text: string) => { skippedTotal += 1; if (skipped.length < 12) skipped.push({ row: r + 1, why, text: cleanText(String(text || '')).slice(0, 60) }); };
    const get = (row: string[], c: number) => (c >= 0 ? row[c] || '' : '');
    for (let r = plan.header + 1; r < sheet.rows.length; r++) {
        const row = sheet.rows[r] || [];
        if (!row.some((c) => c)) continue;
        if (r > plan.header + 1 && isRepeatHeaderRow(row, plan.cols)) { skip(r, 'سطر عناوين متكرر', row.filter(Boolean).join(' · ')); continue; }
        const name = cleanText(get(row, cols.name));
        const code = cleanText(get(row, cols.code));
        const qty = parseNum(get(row, cols.qty));
        // أعمدة الإنتاجية/الطاقم/المرحلة لو موجودة في الملف بتتحوّل لوسوم على سطر البند
        const crewV = parseNum(get(row, cols.crew));
        const prodV = parseNum(get(row, cols.prod));
        const stageV = Math.round(parseNum(get(row, cols.stage)));
        const rowTags = [
            ...(crewV > 0 ? [`#crew=${crewV}`] : cols.crew >= 0 && String(get(row, cols.crew)).trim() !== '' && crewV === 0 ? ['#crew=0'] : []),
            ...(prodV > 0 ? [`#prod=${prodV}`] : cols.prod >= 0 && String(get(row, cols.prod)).trim() !== '' && prodV === 0 ? ['#prod=0'] : []),
            ...(stageV > 0 ? [`#stage=${stageV}`] : []),
            ...(cleanText(get(row, cols.preds)) ? [`#preds=${cleanText(get(row, cols.preds)).replace(/[\t\n]/g, ' ').slice(0, 200)}`] : []),
        ];
        if (!name) { if (qty > 0 || parseNum(get(row, cols.rate)) > 0) skip(r, 'من غير وصف', row.filter(Boolean).join(' · ')); continue; }
        // ملف من غير صف عناوين: الصف الأول لو الكمية فيه نص يبقى هو العناوين
        if (plan.header < 0 && r === sheet.rows.findIndex((x) => x && x.some((c) => c)) && get(row, cols.qty) && qty !== qty) continue;
        if (TOTAL_NAME.test(name)) { ctx = ''; skip(r, 'سطر إجمالي', name); continue; }
        // سطر مراجعة/ترويسة في آخر الشيت (Rev. / Riv. + كود المستند في عمود الكمية) مش بند
        if (/^(?:rev|riv|revision|مراجعة|مراجعه)\.?$/i.test(name)) { skip(r, 'سطر مراجعة/ترويسة', row.filter(Boolean).join(' · ')); continue; }
        if (!(qty > 0)) {
            const rateOnly = parseNum(get(row, cols.rate));
            // صف بند حقيقي بكمية نص («كام»/«abc») أو مالوش كمية: يدخل بكمية 0 ويتعدّ في المعاينة،
            // مش يتقال عليه «سطر قسم» ويختفي من العدد
            const qtyCell = String(get(row, cols.qty) || '').trim();
            if ((rateOnly > 0 || (qtyCell && !(parseNum(qtyCell) > 0))) && !/^[\d.\s\-]+$/.test(name)) {
                const qtyBad = !!(qtyCell && !(parseNum(qtyCell) > 0));
                if (qtyBad) skip(r, `الكمية مش رقم («${qtyCell.slice(0, 12)}») — اتسجلت صفر`, name);
                // بند متسعر بس مالوش كمية: يدخل بكمية 0 ويظهر في كارت البيانات الناقصة
                let zeroName = name;
                let zeroCode = code;
                const zeroSerial = isSerialCode(code);
                if (code && !zeroSerial) { ctx = ''; ctxCode = code; subN = 0; }
                if (ctx && ctx !== name && (!code || (zeroSerial && isContinuation(name)))) { zeroName = `${short(ctx, 2000)} - ${name}`; subN += 1; if (ctxCodeOf && !zeroSerial) zeroCode = `${ctxCodeOf}-${subN}`; }
                const zeroUnit = normUnit(get(row, cols.unit)) || unitFromName(name) || (zeroName !== name ? unitFromName(ctx) : '');
                const zeroUnitRaw = !zeroUnit && cleanText(get(row, cols.unit)) ? cleanText(get(row, cols.unit)) : '';
                const zeroTag = (v: string) => v.replace(/[\t\n]/g, ' ');
                lines.push([short(zeroName, 4000), '0', zeroUnit, ...(qtyBad ? ['#qtybad=1'] : []), ...(rateOnly > 0 ? [`#rate=${rateOnly}`] : []), ...(zeroUnitRaw ? [`#unitraw=${zeroUnitRaw.replace(/[\t\n]/g, ' ').slice(0, 30)}`] : []), ...(zeroCode && zeroCode.length <= 14 ? [`#code=${zeroTag(zeroCode)}`] : []), ...(division ? [`#sec=${zeroTag(division).slice(0, 60)}`] : []), ...(sec && sec !== division ? [`#sub=${zeroTag(sec).slice(0, 70)}`] : [])].join('\t'));
        lines[lines.length - 1] += rowTags.length ? ('\t' + rowTags.join('\t')) : '';
                continue;
            }
            if (!/^[\d.\s\-]+$/.test(name)) {
                const clean = name.replace(/^[\d\u0660-\u0669]+\s*[-.)]\s*/, '').replace(/^[أ-ي]\s+/, '').trim();
                const isHead = clean.length >= 3 && clean.length <= 70 && !isNoteRow(clean);
                if (isHead) { sec = clean; if (headings.length < 60) headings.push(clean); }
                // صف عنوان بيورّث اسمه لصفوف التكملة اللي تحته (مقاسات/أقطار/سعات)، حتى لو الوصف طويل
                const isCtx = clean.length >= 3 && !isNoteRow(clean);
                ctx = isCtx || code ? ctxOf(clean) : '';
                ctxCodeOf = code;
                subN = 0;
            }
            continue;
        }
        let rate = parseNum(get(row, cols.rate));
        const tot = parseNum(get(row, cols.total));
        if (!(rate > 0) && tot > 0) rate = Math.round((tot / qty) * 100) / 100;
        let itemName = name;
        let outCode = code;
        const serial = isSerialCode(code);
        if (code && !serial) { ctx = ''; ctxCode = code; subN = 0; }
        if (ctx && ctx !== name && (!code || (serial && isContinuation(name)))) { itemName = `${short(ctx, 2000)} - ${name}`; subN += 1; if (ctxCodeOf && !serial) outCode = `${ctxCodeOf}-${subN}`; }
        const unitCell = get(row, cols.unit);
        const kgKey = unitKey(unitCell);
        const isKg = /^(كجم|كيلو|كيلوجرام|كيلوجرامات|kg|kgs)$/.test(kgKey) || (!unitCell && /^\s*بالكيلو/.test(squash(name)));
        const unit = isKg ? 'طن' : normUnit(unitCell) || unitFromName(name) || (itemName !== name ? unitFromName(ctx) : '');
        itemName = short(itemName, 4000);
        total += qty * (rate > 0 ? rate : 0);
        const tag = (v: string) => v.replace(/[\t\n]/g, ' ');
        // الكيلو جرام بنحوّله لطن (الكمية ÷1000 والسعر ×1000) عشان الإجمالي ميتغيرش
        const outQty = isKg ? Math.round((qty / 1000) * 1e6) / 1e6 : qty;
        if (isKg && rate > 0) rate = Math.round(rate * 1000 * 100) / 100;
        const isLump = /^(بالمقطوعي[هة]|مقطوعي[هة]|مقطوع[هة]?|ls|l\.s|l\/s|lump\s*sum|lumpsum)$/i.test(unitKey(unitCell)) || /^\s*(بالمقطوعي[هة])/.test(squash(name));
        if (isLump) rowTags.push('#lump=1');
        const unitRaw = !unit && cleanText(unitCell) ? cleanText(unitCell) : '';
        lines.push([itemName, String(outQty), unit, ...(rate > 0 ? [`#rate=${rate}`] : []), ...(unitRaw ? [`#unitraw=${unitRaw.replace(/[\t\n]/g, ' ').slice(0, 30)}`] : []), ...(code && code.length <= 14 ? [`#code=${tag(code)}`] : []), ...(division ? [`#sec=${tag(division).slice(0, 60)}`] : []), ...(sec && sec !== division ? [`#sub=${tag(sec).slice(0, 70)}`] : [])].join('\t'));
        lines[lines.length - 1] += rowTags.length ? ('\t' + rowTags.join('\t')) : '';
    }
    const divMap = new Map<string, { name: string; count: number; total: number }>();
    lines.forEach((line) => {
        const cells = line.split('\t');
        const secCell = cells.find((c) => c.startsWith('#sec=')) || '#sec=بلا قسم';
        const rateCell = cells.find((c) => c.startsWith('#rate='));
        const name = secCell.slice(5) || 'بلا قسم';
        const at = divMap.get(name) || { name, count: 0, total: 0 };
        at.count += 1; at.total += (Number(cells[1]) || 0) * (rateCell ? Number(rateCell.slice(6)) || 0 : 0);
        divMap.set(name, at);
    });
    return { lines, count: lines.length, total, headings, divisions: Array.from(divMap.values()), skipped, skippedTotal };
}

export interface ImportSummary { sheets: { name: string; count: number; total: number }[]; lines: string[]; needMap: boolean; unknown: string[]; dateCols: string[]; skipped: (SkippedRow & { sheet: string })[]; skippedTotal: number; headings: string[]; }

// استيراد تلقائي لكل الشيتات اللي فيها بنود
export function autoImport(sheets: SheetData[]): ImportSummary {
    const out: ImportSummary = { sheets: [], lines: [], needMap: false, unknown: [], dateCols: [], skipped: [], skippedTotal: 0, headings: [] };
    const run = (wantAuto: boolean) => sheets.forEach((sheet) => {
        const plan = detectPlan(sheet.rows);
        if (!plan || plan.auto !== wantAuto) return;
        // أعمدة في صف العناوين مش عارفينها: بنرجّع اسمها الحقيقي من الملف عشان تتعرض للمستخدم
        if (plan.header >= 0) {
            const row = sheet.rows[plan.header] || [];
            row.forEach((cell) => {
                const name = cleanText(cell);
                if (!name || name.length > 34) return;
                if (parseNum(cell) === parseNum(cell)) return;
                if (headCls(cell)) return;
                if (/تاريخ|بدايه|بداية|نهايه|نهاية|\bstart\b|\bfinish\b|\bdate\b|\bend\b/i.test(name)) { if (!out.dateCols.includes(name)) out.dateCols.push(name); return; }
                if (!out.unknown.includes(name)) out.unknown.push(name);
            });
        }
        const res = extractItems(sheet, plan);
        out.skippedTotal += res.skippedTotal;
        res.headings.forEach((h) => { if (!out.headings.includes(h)) out.headings.push(h); });
        res.skipped.forEach((row) => { if (out.skipped.length < 20) out.skipped.push({ ...row, sheet: sheet.name }); });
        if (!res.count || (!wantAuto && res.count < 3)) return;
        out.sheets.push({ name: sheet.name, count: res.count, total: res.total });
        out.lines.push(...res.lines);
    });
    run(true);
    // مفيش عناوين واضحة في أي شيت: نخمّن من المحتوى ونطلب مراجعة المستخدم
    if (!out.lines.length) { run(false); out.needMap = true; }
    return out;
}

// واجهات قديمة (لسه مستخدمة في الاختبارات)
export async function readXlsxRows(file: ArrayBuffer): Promise<string[][]> {
    const sheets = await readXlsxSheets(file);
    const hit = sheets.find((s) => detectPlan(s.rows)?.auto && extractItems(s, detectPlan(s.rows) as SheetPlan).count > 0);
    return (hit || sheets[0]).rows;
}
export function rowsToBOQText(rows: string[][]): string {
    const plan = detectPlan(rows);
    return plan ? extractItems({ name: '', rows }, plan).lines.map((l) => l.replace(/\t#(sec|sub)=[^\t]*/g, '')).join('\n') : '';
}

// ---------- تقرير تحقق قبل الاستيراد: بيقول للمستخدم اللي ناقص أو غريب قبل ما يتحمّل ----------
export interface ImportIssue {
    index: number;
    code: string;
    name: string;
    kind: 'missing-name' | 'missing-qty' | 'missing-unit' | 'duplicate' | 'odd-value';
    text: string;
}
export interface ImportValidation {
    issues: ImportIssue[];
    blocking: number;
    warnings: number;
    summary: string;
}

export function validateImport(items: { code?: string; name?: string; unit?: string; qty?: number; rate?: number; crew?: number; prod?: number; unitEst?: boolean; unitRaw?: string }[]): ImportValidation {
    const issues: ImportIssue[] = [];
    const seen = new Map<string, number>();
    const seenRow = new Map<string, number>();
    const list = Array.isArray(items) ? items : [];
    list.forEach((item, index) => {
        const code = String(item.code || '').trim();
        const name = String(item.name || '').trim();
        const unit = String(item.unit || '').trim();
        const qty = Number(item.qty || 0);
        const label = name || code || `بند رقم ${index + 1}`;
        if (!name) {
            issues.push({ index, code, name, kind: 'missing-name', text: `البند رقم ${index + 1} من غير وصف — لازم يتحط اسم البند` });
        }
        if (!(qty > 0)) {
            issues.push({ index, code, name, kind: 'missing-qty', text: `«${label}» من غير كمية — الكمية لازم تكون أكبر من صفر` });
        }
        if (!unit || !UNITS.includes(unit)) {
            issues.push({ index, code, name, kind: 'missing-unit', text: `«${label}» وحدته «${item.unitRaw || unit || 'فاضية'}» ومش من الوحدات المعروفة (${UNITS.join('، ')}) — راجعها وعدّلها بعد الاستيراد` });
        } else if (item.unitEst) {
            issues.push({ index, code, name, kind: 'missing-unit', text: item.unitRaw ? `«${label}» وحدته «${item.unitRaw}» ومش من الوحدات المعروفة (${UNITS.join('، ')}) — اتحطت «${unit}» كتقدير ولازم تراجعها` : `«${label}» مالوش وحدة في المصدر — اتحطت «${unit}» كتقدير ولازم تراجعها` });
        }
        if (code) {
            const first = seen.get(code);
            if (first != null) {
                issues.push({ index, code, name, kind: 'duplicate', text: `الكود «${code}» متكرر — أول مرة في بند رقم ${first + 1} وتاني مرة في بند رقم ${index + 1}` });
            } else {
                seen.set(code, index);
            }
        }
        const rowKey = name && qty > 0 ? `${name.replace(/\s+/g, ' ')}|${unit}|${qty}|${Number(item.rate || 0)}` : '';
        if (rowKey) {
            const firstRow = seenRow.get(rowKey);
            if (firstRow != null) issues.push({ index, code, name, kind: 'duplicate', text: `«${label}» مكرر بنفس الاسم والكمية والوحدة والسعر (بند رقم ${firstRow + 1} وبند رقم ${index + 1}) — لو مش مقصود امسح واحد` });
            else seenRow.set(rowKey, index);
        }
        const odd: string[] = [];
        if (qty > 100000) odd.push(`الكمية كبيرة جدًا (${qty})`);
        // المقطوعية: الوحدة بتتحول لـ«عدد» في التحليل، فبنعتمد كمان على كمية 1 — سعر الباكدج كله مش سعر وحدة
        const lump = /مقطوع/.test(name) || /مقطوع/.test(unit) || (unit === 'عدد' && qty === 1);
        if (!lump && Number(item.rate || 0) > 1000000) odd.push(`السعر عالي جدًا (${item.rate})`);
        if (item.crew != null && Number(item.crew) <= 0) odd.push('عدد الأطقم صفر أو أقل');
        if (item.prod != null && Number(item.prod) <= 0) odd.push('معدل الإنتاجية صفر أو أقل');
        if (odd.length) {
            issues.push({ index, code, name, kind: 'odd-value', text: `«${label}»: ${odd.join('، ')} — راجع القيمة دي` });
        }
    });
    const blocking = issues.filter((issue) => issue.kind === 'missing-name' || issue.kind === 'missing-qty').length;
    const warnings = issues.length - blocking;
    const summary = issues.length === 0
        ? `الملف سليم: ${arBand(list.length)} من غير أي ملاحظات.`
        : `لقيت ${issues.length} ملاحظة على ${arBand(list.length)}: ${blocking} لازم تتصلح قبل الاستيراد و${warnings} تحذير مش مانع.`;
    return { issues, blocking, warnings, summary };
}
