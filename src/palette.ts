// ألوان الواجهات اللي بترسم بنفسها (زي «لو اتأخر») من متغيرات الثيم نفسها
export interface Palette { bg: string; card: string; ink: string; muted: string; line: string; bar: string; accent: string; danger: string; dark: boolean }
const lum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
    if (!m) return 1;
    const n = parseInt(m[1], 16);
    return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
export function readPalette(): Palette {
    if (typeof window === 'undefined' || typeof getComputedStyle !== 'function') {
        return { bg: '#e9f4ee', card: '#ffffff', ink: '#1c232d', muted: '#485668', line: '#dfe9e2', bar: '#10437A', accent: '#F48E34', danger: '#B42318', dark: false };
    }
    const cs = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string) => (cs.getPropertyValue(name) || '').trim() || fallback;
    const bg = v('--ds-page', '#f7f4ec');
    const dark = lum(bg) < 0.45;
    return {
        bg,
        card: v('--ds-bg1', dark ? '#062B58' : '#ffffff'),
        ink: v('--ds-ink', dark ? '#F2F6FB' : '#1c232d'),
        muted: v('--ds-ink-3', dark ? '#8EA5BF' : '#485668'),
        line: v('--ds-hairline', dark ? '#10437A' : '#dfe9e2'),
        bar: v('--ds-blue', dark ? '#A8BCD4' : '#10437A'),
        accent: dark ? v('--gdw-orange-dark-500', '#FFA53C') : v('--gdw-orange-500', '#F48E34'),
        danger: v('--ds-red', dark ? '#FF9D94' : '#B42318'),
        dark,
    };
}
