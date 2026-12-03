p = 'src/Gantt.tsx'
s = open(p, encoding='utf-8').read()

old = "type GArrow = { from: string; to: string; x1: number; y1: number; x2: number; y2: number; hot: boolean; fan: number; pts: [number, number][] };"
assert old in s
s = s.replace(old, "type GArrow = { from: string; to: string; x1: number; y1: number; x2: number; y2: number; hot: boolean; drive: boolean; ctrl: number; fan: number; pts: [number, number][] };", 1)

old_push = """                hot: source.critical && item.critical,
                fan: 0,"""
assert old_push in s
s = s.replace(old_push, """                hot: source.critical && item.critical,
                drive: false,
                ctrl: (lt === 'FS' || lt === 'FF' ? source.ef : source.es) + (pred.lag || 0),
                fan: 0,""", 1)

anchor = "    // تباعد الأسهم المتجمعة على نفس العمود الزمني عشان مترسمش فوق بعضها"
assert anchor in s
drive_block = r'''    // السهم «المحرّك»: العلاقة اللي فعلاً بتحدد بداية البند التالي (أبعد تاريخ تحكم) — بتترسم غامق،
    // والباقي بيرسم خفيف للسياق. كده العين بتمشي على سلسلة واحدة واضحة بدل شبكة خطوط متلخبطة
    {
        const best = new Map<string, number>();
        links.forEach((l) => {
            const cur = best.get(l.to);
            if (cur === undefined || l.ctrl > cur) best.set(l.to, l.ctrl);
        });
        links.forEach((l) => { l.drive = Math.abs((best.get(l.to) as number) - l.ctrl) < 0.001; });
    }
'''
s = s.replace(anchor, drive_block + anchor, 1)

old_g = """                            return <g key={position} opacity={focusId && !near ? 0.16 : 1}>"""
assert old_g in s
s = s.replace(old_g, """                            const baseOpacity = focusId && !near ? 0.16 : link.drive ? 1 : 0.34;
                            return <g key={position} opacity={baseOpacity}>""", 1)

old_w = "                                    strokeWidth={linkW}"
assert old_w in s
s = s.replace(old_w, "                                    strokeWidth={link.drive ? linkW : Math.max(1, linkW - 0.5)}", 1)

old_leg = "<span>لون لكل مرحلة · الأسهم السودا: علاقات التبعية — دوس على أي بند عشان أسهمه تبان لوحدها، أو شغّل «أسهم البند المحدد بس»</span>"
assert old_leg in s
s = s.replace(old_leg, "<span>لون لكل مرحلة · الأسهم الغامقة: العلاقة اللي بتحكم بداية البند (المحرّكة)، والفاتحة للسياق — دوس على أي بند عشان أسهمه تبان لوحدها</span>", 1)

open(p, 'w', encoding='utf-8').write(s)
print('drive emphasis patched')
