// PDF بنفس شكل الشاشة: بناخد نسخ من أقسام الشاشة الحقيقية (نفس التنسيقات والألوان والرسوم)
// ونحوّلها صور عالية الدقة على صفحات A4 عرضية جوه ملف PDF واحد.
const PAGE_W = 1123; // A4 عرضي بـ96dpi
const PAGE_H = 794;

const save = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
};

const safeName = (name: string) => (name || 'مشروع').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60);

export async function exportScreenPdf(name: string, nodes: HTMLElement[], progress: (text: string) => void, openInTab = false): Promise<{ filename: string; bytes: number; pages: number }> {
    if (!nodes.length) throw new Error('no sections');
    const jsPDFMod: any = await import('jspdf');
    const h2cMod: any = await import('html2canvas');
    const jsPDF = jsPDFMod.jsPDF || jsPDFMod.default;
    const html2canvas = h2cMod.default || h2cMod;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'px', format: [PAGE_W, PAGE_H], compress: true });
    const host = document.createElement('div');
    host.setAttribute('dir', 'rtl');
    host.className = 'boq-screenpdf-host';
    host.style.cssText = `position:fixed; top:0; inset-inline-start:-12000px; width:${PAGE_W}px; background:#ffffff; z-index:-1;`;
    // بس صناديق التمرير الطويلة هي اللي بنفكّها؛ باقي التنسيقات زي ما هي عشان القسم يترسم بشكله الحقيقي
    const style = document.createElement('style');
    style.textContent = `.boq-screenpdf-host .boq-table-wrap, .boq-screenpdf-host .boq-itable, .boq-screenpdf-host .boq-gantt { overflow: visible !important; max-height: none !important; }`;
    document.head.appendChild(style);
    document.body.appendChild(host);
    let first = true;
    let pages = 0;
    try {
        for (let i = 0; i < nodes.length; i += 1) {
            progress(`بيجهّز صفحة ${i + 1} من ${nodes.length}…`);
            host.innerHTML = '';
            const wrap = document.createElement('div');
            wrap.style.cssText = `background:#ffffff; width:${PAGE_W}px; padding:0;`;
            wrap.appendChild(nodes[i]);
            host.appendChild(wrap);
            // نستنى لحظة عشان الخطوط والرسوم تترسم قبل التصوير
            await new Promise((resolve) => setTimeout(resolve, 60));
            const fullH = Math.max(1200, Math.ceil(wrap.scrollHeight) + 120);
            const canvas = await html2canvas(wrap, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: PAGE_W, windowHeight: fullH, height: Math.ceil(wrap.scrollHeight), scrollX: 0, scrollY: 0 });
            const ratio = PAGE_W / canvas.width;
            const sliceH = Math.max(1, Math.floor(PAGE_H / ratio));
            let y = 0;
            while (y < canvas.height) {
                const h = Math.min(sliceH, canvas.height - y);
                const part = document.createElement('canvas');
                part.width = canvas.width;
                part.height = h;
                const ctx = part.getContext('2d');
                if (!ctx) break;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, part.width, part.height);
                ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
                const img = part.toDataURL('image/jpeg', 0.82);
                if (!first) doc.addPage([PAGE_W, PAGE_H], 'landscape');
                doc.addImage(img, 'JPEG', 0, 0, PAGE_W, h * ratio);
                first = false;
                pages += 1;
                y += h;
            }
        }
    } finally {
        host.remove();
        style.remove();
    }
    const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'project';
    const filename = `gadwal-${slug}-${stamp()}.pdf`;
    const blob: Blob = doc.output('blob');
    if (openInTab) {
        const url = URL.createObjectURL(blob);
        try { (window as any).__lastPdfUrl = url; } catch (e) { void e; }
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 600000);
    } else {
        save(blob, filename);
    }
    return { filename, bytes: blob.size, pages };
}
