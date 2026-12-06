import React, { Suspense, useMemo, useState } from 'react';

/** شاشة كسولة: لو الـchunk فشل (نت ضعيف أو نسخة قديمة بعد نشر) بتظهر رسالة وزرار إعادة محاولة.
 *  من غير كده الـSuspense يفضل معلّق للأبد أو تطلع شاشة فاضية. */

type Loader<T> = () => Promise<T>;

class Catch extends React.Component<{ children: React.ReactNode; onRetry: () => void }, { failed: boolean }> {
    constructor(props: { children: React.ReactNode; onRetry: () => void }) {
        super(props);
        this.state = { failed: false };
    }
    static getDerivedStateFromError() { return { failed: true }; }
    componentDidCatch() { /* الخطأ بيظهر للمستخدم في مكان الشاشة، مش شاشة بيضا */ }
    render() {
        if (!this.state.failed) return this.props.children;
        return <div className="boq-lazyfail" role="alert">
            <b>مقدرتش أحمّل الشاشة دي.</b>
            <p>غالبًا النت قطع أو فيه نسخة جديدة من التطبيق. جرّب تاني، ولو كررت وعيّت اعمل تحديث للصفحة.</p>
            <button type="button" className="boq-btn" onClick={() => { this.setState({ failed: false }); this.props.onRetry(); }}>جرّب تاني</button>
        </div>;
    }
}

function Loading() {
    return <div className="boq-lazyload" role="status"><span className="boq-sp" /> بنجهّز الشاشة…</div>;
}

export function lazyScreen<T extends { default: React.ComponentType<never> }>(loader: Loader<T>) {
    const once = (): Promise<T> => loader().catch(async (e) => {
        // محاولة تانية بعد لحظة قبل ما نقول للمستخدم إنها فشلت
        await new Promise((r) => setTimeout(r, 700));
        try { return await loader(); } catch (e2) { throw e2 || e; }
    });
    return function LazyScreen(props: Record<string, unknown>) {
        const [attempt, setAttempt] = useState(0);
        const Comp = useMemo(() => React.lazy(once), [attempt]);
        return <Catch key={attempt} onRetry={() => setAttempt((a) => a + 1)}>
            <Suspense fallback={<Loading />}><Comp {...(props as never)} /></Suspense>
        </Catch>;
    };
}
