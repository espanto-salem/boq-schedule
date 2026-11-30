// تحميل المكتبات الكبيرة (jsPDF / html2canvas / exceljs) بأمان:
// لو التحميل فشل لأن الصفحة المفتوحة قديمة بعد نشر نسخة جديدة → تحديث الصفحة مرة واحدة.
// ولو النت ضعيف → محاولة تانية بعد ثانية ونص. ولو فشل تاني → رسالة عربية مفهومة.
declare const __BUILD__: string;

const RELOAD_FLAG = 'boq.chunkreload';

export class ChunkLoadError extends Error {
    readonly chunkFail = true;
}

export function isChunkError(e: unknown): boolean {
    if (e instanceof ChunkLoadError) return true;
    return /dynamically imported module|module script|importing a module|loading chunk|failed to fetch/i.test(String((e as Error)?.message || e));
}

export function markAppReady() {
    try { sessionStorage.removeItem(RELOAD_FLAG); } catch { /* ignore */ }
}

/** هل فيه نسخة أحدث منشورة دلوقتي؟ (false عند أي شك) */
export async function newerVersionLive(): Promise<boolean> {
    try {
        const r = await fetch('version.json', { cache: 'no-store' });
        if (!r.ok) return false;
        const j = (await r.json()) as { v?: string };
        return !!j.v && j.v !== __BUILD__;
    } catch { return false; }
}

async function hardReloadOnce(): Promise<never> {
    let already = false;
    try {
        already = !!sessionStorage.getItem(RELOAD_FLAG);
        if (!already) sessionStorage.setItem(RELOAD_FLAG, '1');
    } catch { /* ignore */ }
    if (!already) {
        location.reload();
        await new Promise(() => { /* الصفحة بتتحدث */ });
    }
    throw new ChunkLoadError('stale');
}

/** حمّل مكتبة كسولة؛ عند فشل الجلب: تحقق من النسخة → تحديث مرة واحدة، وإلا أعد المحاولة مرة. */
export async function dynImport<T>(loader: () => Promise<T>): Promise<T> {
    try {
        const mod = await loader();
        markAppReady();
        return mod;
    } catch (e) {
        if (!isChunkError(e)) throw e;
    }
    if (await newerVersionLive()) return hardReloadOnce();
    try {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const mod = await loader();
        markAppReady();
        return mod;
    } catch (e2) {
        if (await newerVersionLive()) return hardReloadOnce();
        throw new ChunkLoadError(String((e2 as Error)?.message || e2));
    }
}
