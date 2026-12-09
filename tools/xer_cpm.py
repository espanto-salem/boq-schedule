"""CPM مستقل من ملف XER مباشرة — مرجع خارجي لجدول التطبيق.
الاستخدام: python3 tools/xer_cpm.py gate/samples/MDL4D.xer [--app /tmp/MDL4D.txt]
"""
import sys, re, math

def parse_xer(path):
    tables = {}
    hdr = None
    name = None
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            line = line.rstrip('\n')
            if line.startswith('%T'):
                name = line.split('\t')[1]
                tables[name] = []
            elif line.startswith('%F'):
                hdr = line.split('\t')[1:]
            elif line.startswith('%R') and name:
                tables[name].append(dict(zip(hdr, line.split('\t')[1:])))
    return tables

def num(v, d=0.0):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d

def main():
    path = sys.argv[1]
    appfile = None
    if '--app' in sys.argv:
        appfile = sys.argv[sys.argv.index('--app') + 1]
    t = parse_xer(path)
    tasks = t.get('TASK', [])
    preds = t.get('TASKPRED', [])
    cal = {c['clndr_id']: num(c.get('day_hr_cnt'), 8.0) for c in t.get('CALENDAR', [])}
    dayh = {}
    for tk in tasks:
        dayh[tk['task_id']] = cal.get(tk.get('clndr_id'), 8.0) or 8.0

    dur, code, name = {}, {}, {}
    for tk in tasks:
        tid = tk['task_id']
        raw = num(tk.get('target_drtn_hr_cnt')) / dayh[tid]
        # نفس سياسة التطبيق: أي جزء من اليوم = يوم كامل، والصفر يفضل صفر
        dur[tid] = 0.0 if raw <= 0 else max(1.0, math.ceil(raw - 1e-9))
        code[tid] = tk.get('task_code') or tid
        name[tid] = tk.get('task_name') or ''

    links = []
    for p in preds:
        a, b = p.get('pred_task_id'), p.get('task_id')
        if a not in dur or b not in dur:
            continue
        lag = num(p.get('lag_hr_cnt')) / dayh.get(b, 8.0)
        if lag > 0:
            lag = math.ceil(lag - 1e-9)
        elif lag < 0:
            lag = -math.ceil(-lag - 1e-9)
        links.append((a, b, (p.get('pred_type') or 'PR_FS').replace('PR_', ''), lag))

    # ترتيب طوبولوجي
    succ = {tid: [] for tid in dur}
    indeg = {tid: 0 for tid in dur}
    for a, b, typ, lag in links:
        succ[a].append(b)
        indeg[b] += 1
    order, queue = [], [tid for tid in dur if indeg[tid] == 0]
    while queue:
        n = queue.pop(0)
        order.append(n)
        for m in succ[n]:
            indeg[m] -= 1
            if indeg[m] == 0:
                queue.append(m)
    if len(order) != len(dur):
        print('CYCLE: الرسم فيه حلقة — %d من %d' % (len(order), len(dur)))
        order = order + [x for x in dur if x not in order]

    es = {tid: 0.0 for tid in dur}
    ef = {tid: dur[tid] for tid in dur}
    incoming = {tid: [] for tid in dur}
    for a, b, typ, lag in links:
        incoming[b].append((a, typ, lag))
    for tid in order:
        start = es[tid]
        for a, typ, lag in incoming[tid]:
            if typ == 'FS':
                cand = ef[a] + lag
            elif typ == 'SS':
                cand = es[a] + lag
            elif typ == 'FF':
                cand = ef[a] + lag - dur[tid]
            else:  # SF
                cand = es[a] + lag - dur[tid]
            start = max(start, cand)
        es[tid] = start
        ef[tid] = start + dur[tid]

    total = max(ef.values()) if ef else 0.0
    ls = {tid: total - dur[tid] for tid in dur}
    lf = {tid: total for tid in dur}
    outgoing = {tid: [] for tid in dur}
    for a, b, typ, lag in links:
        outgoing[a].append((b, typ, lag))
    for tid in reversed(order):
        fin = total
        for b, typ, lag in outgoing[tid]:
            if typ == 'FS':
                cand = ls[b] - lag
            elif typ == 'SS':
                cand = ls[b] - lag + dur[tid]
            elif typ == 'FF':
                cand = lf[b] - lag
            else:
                cand = lf[b] - lag + dur[tid]
            fin = min(fin, cand)
        lf[tid] = fin
        ls[tid] = fin - dur[tid]
    tf = {tid: round(ls[tid] - es[tid], 6) for tid in dur}
    crit = {tid for tid in dur if abs(tf[tid]) < 1e-6}

    print('%s: بنود %d · علاقات %d · مدة مستقلة %.2f يوم · حرجة %d' % (path, len(dur), len(links), total, len(crit)))

    if appfile:
        app = {}
        for line in open(appfile, encoding='utf-8'):
            parts = line.rstrip('\n').split('\t')
            if len(parts) >= 9 and re.match(r'^[A-Za-z0-9][\w./-]*$', parts[0]) and parts[2].replace('.', '').isdigit():
                app[parts[0]] = {'dur': float(parts[2]), 'es': float(parts[3]), 'ef': float(parts[4]),
                                 'ls': float(parts[5]), 'lf': float(parts[6]), 'tf': float(parts[7]),
                                 'crit': parts[8] == 'C'}
        bad = 0
        for tid in dur:
            c = code[tid]
            if c not in app:
                continue
            a = app[c]
            if abs(a['dur'] - dur[tid]) > 0.01:
                print('  DIFF %s المدة: مستقل %.2f · التطبيق %.2f' % (c, dur[tid], a['dur'])); bad += 1
            if abs(a['tf'] - tf[tid]) > 0.01:
                print('  DIFF %s العوم: مستقل %.2f · التطبيق %.2f' % (c, tf[tid], a['tf'])); bad += 1
            if (c in {code[x] for x in crit}) != a['crit']:
                print('  DIFF %s حرج: مستقل %s · التطبيق %s' % (c, c in {code[x] for x in crit}, a['crit'])); bad += 1
        print('  مقارنة %d بند · فروق %d' % (len(app), bad))

if __name__ == '__main__':
    main()
