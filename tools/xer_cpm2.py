"""CPM مستقل من XER — نسخة واعية بالتقاويم: لكل بند تقويمه هو (أيام الشغل وساعات اليوم)،
والعوم بيتقاس بأيام عمل تقويم البند نفسه زي بريمافيرا.
الاستخدام: python3 tools/xer_cpm2.py <file.xer> [--app /tmp/dump2.txt]
"""
import sys, re, math
from datetime import date

def parse_xer(path):
    tables, hdr, name = {}, None, None
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            line = line.rstrip('\n')
            if line.startswith('%T'):
                name = line.split('\t')[1]; tables[name] = []
            elif line.startswith('%F'):
                hdr = line.split('\t')[1:]
            elif line.startswith('%R') and name:
                tables[name].append(dict(zip(hdr, line.split('\t')[1:])))
    return tables

def num(v, d=0.0):
    try: return float(v)
    except (TypeError, ValueError): return d

WIN = re.compile(r'\(0\|\|\d+\(s\|(\d\d):(\d\d)\|f\|(\d\d):(\d\d)\)\(\)\)')
DAYSTART = re.compile(r'\(0\|\|([1-7])\(\)')
TOKEN = re.compile(r'\(0\|\|([1-7])\(\)|\(0\|\|\d+\(s\|(\d\d):(\d\d)\|f\|(\d\d):(\d\d)\)\(\)\)')
EXC = re.compile(r'\(0\|\|\d+\(d\|(\d+)\)\((.*?)\)\)', re.S)

def parse_exceptions(raw):
    """استثناءات التقويم: يوم معيّن بساعات شغل مخصوصة (أو صفر = إجازة).
    البنية متداخلة الأقواس، فبنعدّ الأقواس بدل regex كسول كان بيقصّر المحتوى ويسجّل كل استثناء إجازة."""
    out = {}
    i = raw.find('(0||Exceptions()')
    if i < 0: return out
    seg = raw[i:]
    for m in re.finditer(r'\(0\|\|\d+\(d\|(\d+)\)\(', seg):
        start = m.end(); depth = 1; j = start
        while j < len(seg) and depth > 0:
            ch = seg[j]
            if ch == '(': depth += 1
            elif ch == ')': depth -= 1
            j += 1
        body = seg[start:j - 1]
        wins = WIN.findall(body)
        h = sum((int(fh) * 60 + int(fm) - (int(sh) * 60 + int(sm))) / 60.0 for sh, sm, fh, fm in wins)
        out[int(m.group(1))] = h
    return out

def parse_cal(row):
    """أيام الشغل (بمقياس بايثون: 0=الاتنين) وساعات اليوم — مسح خطي على clndr_data."""
    data = row.get('clndr_data') or ''
    cut = data.find('(0||Exceptions()')
    if cut > 0: data = data[:cut]  # استثناءات الأيام بتتحسب لوحدها، مش أيام أسبوع
    per_day = {}
    cur = None
    for m in TOKEN.finditer(data):
        if m.group(1):
            cur = int(m.group(1))
            per_day.setdefault(cur, 0.0)
        elif cur is not None:
            sh, sm, fh, fm = m.group(2), m.group(3), m.group(4), m.group(5)
            per_day[cur] += (int(fh) * 60 + int(fm) - (int(sh) * 60 + int(sm))) / 60.0
    work = {(d + 5) % 7 for d, h in per_day.items() if h > 0}  # 1=الأحد .. 7=السبت
    hours = max(per_day.values()) if per_day else 0.0
    # استثناءات التقويم: أيام معينة شغل/إجازة (بريمافيرا: رقم اليوم من 1899-12-30)
    exc = {}
    for ord_day, h in parse_exceptions(row.get('clndr_data') or '').items():
        exc[date(1899, 12, 30).toordinal() + ord_day] = h
    if not work:  # تقويم 7/24 أو مقروش غلط: كل الأيام
        work = set(range(7)); hours = num(row.get('day_hr_cnt'), 24.0) or 24.0
    return work, (hours or num(row.get('day_hr_cnt'), 8.0) or 8.0), exc

def main():
    path = sys.argv[1]
    appfile = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else None
    t = parse_xer(path)
    tasks, preds = t.get('TASK', []), t.get('TASKPRED', [])
    cals = {}
    for c in t.get('CALENDAR', []):
        cals[c['clndr_id']] = parse_cal(c)
    fallback = next(iter(cals.values()), (set(range(7)), 8.0, {}))

    cal_of, n, code = {}, {}, {}
    for tk in tasks:
        tid = tk['task_id']
        work, hpd, exc = cals.get(tk.get('clndr_id'), fallback)
        cal_of[tid] = (work, hpd, exc)
        hrs = num(tk.get('remain_drtn_hr_cnt')) or num(tk.get('target_drtn_hr_cnt'))
        raw = hrs / hpd
        n[tid] = 0 if raw <= 0 else max(1, int(math.ceil(raw - 1e-9)))
        code[tid] = tk.get('task_code') or tid

    links = []
    for p in preds:
        a, b = p.get('pred_task_id'), p.get('task_id')
        if a not in n or b not in n: continue
        lag = num(p.get('lag_hr_cnt')) / cal_of[b][1]
        lag = int(math.ceil(lag - 1e-9)) if lag > 0 else (-int(math.ceil(-lag - 1e-9)) if lag < 0 else 0)
        links.append((a, b, (p.get('pred_type') or 'PR_FS').replace('PR_', ''), lag))

    succ = {x: [] for x in n}; indeg = {x: 0 for x in n}
    for a, b, ty, lag in links:
        succ[a].append(b); indeg[b] += 1
    order, q = [], [x for x in n if indeg[x] == 0]
    while q:
        x = q.pop(0); order.append(x)
        for y in succ[x]:
            indeg[y] -= 1
            if indeg[y] == 0: q.append(y)
    if len(order) != len(n):
        print('CYCLE: %d من %d' % (len(order), len(n)))
        order += [x for x in n if x not in order]

    def ok(tid, d):
        if not (0 < d < 3652059): return False
        exc = cal_of[tid][2]
        if d in exc: return exc[d] > 0
        return date.fromordinal(d).weekday() in cal_of[tid][0]
    def nxt(tid, d):
        for _ in range(4000):
            if ok(tid, d): return d
            d += 1
        return d
    def prv(tid, d):
        for _ in range(4000):
            if ok(tid, d): return d
            d -= 1
        return d
    def fwd(tid, d, k):
        cur = d
        for _ in range(k): cur = nxt(tid, cur) + 1
        return cur
    def back(tid, d, k):
        cur = d
        for _ in range(k): cur = prv(tid, cur - 1)
        return cur
    def span(tid, s, k):
        if k <= 0: return s
        d, left = s, k
        while True:
            if ok(tid, d): left -= 1
            if left == 0: return d + 1
            d += 1
    def start_back(tid, fin_excl, k):
        if k <= 0: return fin_excl
        d, left = fin_excl - 1, k
        while True:
            if ok(tid, d):
                left -= 1
                if left == 0: return d
            d -= 1
    def workdays_between(tid, a, b):
        if b <= a: return 0
        return sum(1 for d in range(a, b) if ok(tid, d))

    st = tasks[0].get('early_start_date') or tasks[0].get('target_start_date') or ''
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)', st)
    base = date(int(m.group(1)), int(m.group(2)), int(m.group(3))).toordinal() if m else date(2000, 1, 1).toordinal()

    es, ef = {}, {}
    inc = {x: [] for x in n}
    for a, b, ty, lag in links: inc[b].append((a, ty, lag))
    for tid in order:
        s = base
        for a, ty, lag in inc[tid]:
            if ty == 'FS': cand = fwd(a, ef[a], lag)
            elif ty == 'SS': cand = fwd(a, es[a], lag)
            elif ty == 'FF': cand = start_back(tid, fwd(a, ef[a], lag), n[tid])
            else: cand = start_back(tid, fwd(a, es[a], lag), n[tid])
            s = max(s, cand)
        es[tid] = nxt(tid, s)
        ef[tid] = span(tid, es[tid], n[tid]) if n[tid] else es[tid]

    fin = max(ef.values())
    out = {x: [] for x in n}
    for a, b, ty, lag in links: out[a].append((b, ty, lag))
    ls, lf = {}, {}
    for tid in reversed(order):
        f = fin
        for b, ty, lag in out[tid]:
            if ty == 'FS': cand = back(tid, ls[b], lag)
            elif ty == 'SS': cand = span(tid, back(tid, ls[b], lag), n[tid])
            elif ty == 'FF': cand = back(tid, lf[b], lag)
            else: cand = span(tid, back(tid, lf[b], lag), n[tid])
            f = min(f, cand)
        lf[tid] = f
        ls[tid] = start_back(tid, f, n[tid]) if n[tid] else f
    tf = {x: workdays_between(x, es[x], ls[x]) for x in n}
    crit = {x for x in n if tf[x] == 0}
    iso = lambda d: date.fromordinal(d).isoformat()

    print('%s: بنود %d · علاقات %d · نهاية مستقلة %s · حرجة %d' % (path, len(n), len(links), iso(max(ef.values())), len(crit)))

    if '--dates' in sys.argv:
        # مقارنة تواريخ بريمافيرا نفسها: بداية/نهاية مبكرة ومتأخرة لكل بند
        def d0(v):
            m = re.match(r'(\d{4})-(\d\d)-(\d\d)', v or '')
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3))).toordinal() if m else None
        cnt = {'ES': 0, 'EF': 0, 'LS': 0, 'LF': 0}
        tot = {'ES': 0, 'EF': 0, 'LS': 0, 'LF': 0}
        early_bad, late_bad = [], []
        for tk in tasks:
            tid = tk['task_id']
            for lbl, p6, me in (('ES', d0(tk.get('early_start_date')), es[tid]), ('EF', d0(tk.get('early_end_date')), ef[tid] - 1),
                                ('LS', d0(tk.get('late_start_date')), ls[tid]), ('LF', d0(tk.get('late_end_date')), lf[tid] - 1)):
                if p6 is None: continue
                tot[lbl] += 1
                if p6 != me:
                    cnt[lbl] += 1
                    row = (code[tid], tid, lbl, date.fromordinal(p6).isoformat(), date.fromordinal(me).isoformat(), n[tid], tk.get('clndr_id'), es[tid])
                    (early_bad if lbl in ('ES', 'EF') else late_bad).append(row)
        print('  فروق التواريخ: ES %d/%d · EF %d/%d · LS %d/%d · LF %d/%d' % (cnt['ES'], tot['ES'], cnt['EF'], tot['EF'], cnt['LS'], tot['LS'], cnt['LF'], tot['LF']))
        early_bad.sort(key=lambda r: r[7])
        for r in early_bad[:20]:
            print('  EARLY %s %s %s/%s · مدة %d · تقويم %s' % (r[0], r[2], r[3], r[4], r[5], r[6]))
        late_bad.sort(key=lambda r: r[3])
        for r in late_bad[:12]:
            print('  LATE %s %s %s/%s · مدة %d · تقويم %s' % (r[0], r[2], r[3], r[4], r[5], r[6]))

if __name__ == '__main__':
    main()
