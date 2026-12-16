// مودال تأكيد داخلي واحد لكل التطبيق (بدل window.confirm اللي المتصفحات المؤتمتة بتقفله
// واللي شكله مش من التطبيق). الشاشة اللي بترسمه هي App، وده الجسر اللي بيخلي أي ملف
// (حتى اللي مش React component زي ai.ts) يقدر يسأل سؤال تأكيد وينتظر الجواب.
export interface AskRequest {
    title: string;
    body: string;
    label: string;
    cancelLabel?: string;
    danger?: boolean;
    /** موافقة إلزامية: مفيش × ولا قفل بالضغط بره ولا Esc */
    blocking?: boolean;
}

type Host = (req: AskRequest, resolve: (v: boolean) => void) => void;
let host: Host | null = null;

export function registerAskHost(h: Host | null) { host = h; }

/** بيسأل المستخدم ويرجع true لو وافق. لو مفيش مستضيف مسجّل بيرجع false (مش بيأكد لوحده). */
export function ask(req: AskRequest): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
        if (!host) { resolve(false); return; }
        host(req, resolve);
    });
}
