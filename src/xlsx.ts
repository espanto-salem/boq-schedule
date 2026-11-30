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
        if (/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml|workbook\.xml)$/.test(name)) {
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

export async function readXlsxRows(file: ArrayBuffer): Promise<string[][]> {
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
    const sheets = Array.from(files.keys()).filter((key) => /^xl\/worksheets\/[^/]+\.xml$/.test(key)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (!sheets.length) throw new Error('no sheet');
    const parse = (sheetName: string): string[][] => {
        const xml = dec.decode(files.get(sheetName) as Uint8Array);
        const rows: string[][] = [];
        const rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g;
        let rm: RegExpExecArray | null;
        while ((rm = rowRe.exec(xml))) {
            if (rows.length >= 20000) throw new Error('صفوف كتير');
            const cells: string[] = [];
            const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
            let cm: RegExpExecArray | null;
            while ((cm = cellRe.exec(rm[1]))) {
                const attrs = cm[1];
                const body = cm[2] || '';
                const ref = /r="([A-Z]+\d+)"/.exec(attrs);
                const type = /t="(\w+)"/.exec(attrs);
                const v = /<v>([\s\S]*?)<\/v>/.exec(body);
                let value = '';
                if (type && type[1] === 's' && v) value = shared[Number(v[1])] || '';
                else if (type && type[1] === 'inlineStr') value = textOf(body);
                else if (v) value = decodeXml(v[1]);
                const at = Math.min(200, ref ? colIndex(ref[1]) : cells.length);
                while (cells.length < at) cells.push('');
                cells[at] = value.trim();
            }
            rows.push(cells);
        }
        return rows;
    };
    // أول شيت فيه عمود كمية وعمود بند (ملف التصدير بتاعنا أول شيت فيه ملخص، والبنود في شيت تاني)
    let first: string[][] | null = null;
    for (const name of sheets) {
        const rows = parse(name);
        if (first === null) first = rows;
        const head = rows.slice(0, 15).some((row) => row.some((c) => /كمي|الكمية|qty|quantity/i.test(c)) && row.some((c) => /بند|وصف|بيان|item|description/i.test(c)));
        if (head) return rows;
    }
    return first || [];
}

const QTY_HEAD = /كمي|الكمية|qty|quantity/i;
const NAME_HEAD = /بند|وصف|بيان|item|description/i;
const CODE_HEAD = /^\s*(رقم|كود|م|code|no\.?|#|ser)|رقم البند|كود البند|item\s*(no|code)/i;
const UNIT_HEAD = /وحد|unit/i;
const PRICE_HEAD = /سعر|فئة|price|rate/i;
const TOTAL_HEAD = /إجمال|اجمال|total|amount|قيمة|مبلغ/i;

// يحوّل صفوف الجدول لنص "اسم<TAB>الكمية<TAB>الوحدة" يفهمه parseBOQ
export function rowsToBOQText(rows: string[][]): string {
    let nameCol = -1;
    let qtyCol = -1;
    let unitCol = -1;
    let priceCol = -1;
    let headerAt = -1;
    let codeCol = -1;
    rows.slice(0, 15).some((row, at) => {
        const q = row.findIndex((cell) => QTY_HEAD.test(cell));
        if (q < 0) return false;
        headerAt = at;
        qtyCol = q;
        nameCol = row.findIndex((cell) => NAME_HEAD.test(cell) && !CODE_HEAD.test(cell));
        codeCol = row.findIndex((cell) => CODE_HEAD.test(cell));
        if (nameCol < 0) {
            // أطول عمود نصي في أول 30 صف بعد العنوان
            let best = -1; let bestLen = 0;
            row.forEach((_, c) => { if (c === qtyCol || c === codeCol) return; let tot = 0; let n = 0; rows.slice(at + 1, at + 31).forEach((r) => { const v = r[c] || ''; if (v && !/^-?[\d.,٬]+$/.test(v)) { tot += v.length; n += 1; } }); if (n && tot / n > bestLen) { bestLen = tot / n; best = c; } });
            nameCol = best;
        }
        unitCol = row.findIndex((cell) => UNIT_HEAD.test(cell) && !PRICE_HEAD.test(cell));
        priceCol = row.findIndex((cell) => PRICE_HEAD.test(cell) && !TOTAL_HEAD.test(cell));
        return true;
    });
    const isNum = (cell: string) => cell !== '' && /^-?[\d.,٬]+$/.test(cell) && Number(cell.replace(/[,٬]/g, '')) > 0;
    const out: string[] = [];
    rows.forEach((row, at) => {
        if (at <= headerAt) return;
        let name = '';
        let qty = '';
        let unit = '';
        let rate = '';
        let code = '';
        if (headerAt >= 0 && qtyCol >= 0) {
            qty = row[qtyCol] || '';
            name = nameCol >= 0 ? row[nameCol] || '' : row.filter((cell) => cell && !isNum(cell))[0] || '';
            unit = unitCol >= 0 ? row[unitCol] || '' : '';
            rate = priceCol >= 0 ? row[priceCol] || '' : '';
            code = codeCol >= 0 && codeCol !== nameCol ? String(row[codeCol] || '').trim() : '';
        } else {
            const texts = row.filter((cell) => cell && !isNum(cell));
            name = texts.slice().sort((a, b) => b.length - a.length)[0] || '';
            unit = texts.find((cell) => cell !== name && cell.length <= 6) || '';
            const nums = row.filter(isNum);
            qty = nums.length > 1 ? nums[1] : nums[0] || '';
        }
        if (!name || !isNum(qty)) return;
        const rateNum = isNum(rate) ? Number(rate.replace(/[,٬]/g, '')) : 0;
        out.push([name, qty, unit].concat(rateNum > 0 ? [`#rate=${rateNum}`] : []).concat(code && code.length <= 14 && !/\t/.test(code) ? [`#code=${code}`] : []).join('\t'));
    });
    return out.join('\n');
}
