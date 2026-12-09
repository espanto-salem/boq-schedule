"""CPM بالساعة من XER — تقويم لكل بند (أيام الشغل + ساعات اليوم + استثناءات الأيام).

النسخة اللي قبل دي كانت بتشتغل بأيام صحيحة، وده كان بيطلّع النهاية متأخرة عن بريمافيرا
لأن بريمافيرا بتحسب بالساعة: يوم استثناء فيه 8 ساعات بدل 9 بيخلّي البند ياخد يوم زيادة.
الاستخدام: python3 tools/xer_cpm3.py <file.xer> [--dates] [--app /tmp/dump2.txt]
"""
import sys, re, math
from datetime import date

TOKEN = re.compile(r'\(0\|\|([1-7])\(\)|\(0\|\|\d+\(s\|(\d\d):(\d\d)\|f\|(\d\d):(\d\d)\)\(\)\)')
WIN = re.compile(r'\(0\|\|\d+\(s\|(\d\d):(\d\d)\|f\|(\d\d):(\d\d)\)\(\)\)')
EPOCH = date(1899, 12, 30).toordinal()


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


def hh(a, b):
    return int(a) + int(b) / 60.0


def p6_day(py_weekday):
    """رقم اليوم في بريمافيرا: 1=الأحد .. 7=السبت"""
    return ((py_weekday + 1) % 7) + 1


class Cal:
    def __init__(self, row):
        raw = row.get('clndr_data') or ''
        cut = raw.find('(0||Exceptions()')
        body = raw[:cut] if cut > 0 else raw
        self.days = {}
        cur = None
        for m in TOKEN.finditer(body):
            if m.group(1):
                cur = int(m.group(1)); self.days.setdefault(cur, [])
            elif cur is not None:
                self.days[cur].append((hh(m.group(2), m.group(3)), hh(m.group(4), m.group(5))))
        self.days = {k: sorted(v) for k, v in self.days.items() if v}
        self.hpd = max([sum(b - a for a, b in v) for v in self.days.values()] or [0.0]) or num(row.get('day_hr_cnt'), 8.0) or 8.0
        # استثناءات: يوم معيّن بساعات محددة (قوسين متداخلين، فبنعدّ الأقواس مش regex كسول)
        self.exc = {}
        if cut > 0:
            seg = raw[cut:]
            for m in re.finditer(r'\(0\|\|\d+\(d\|(\d+)\)\(', seg):
                start = m.end(); depth = 1; j = start
                while j < len(seg) and depth > 0:
                    ch = seg[j]
                    if ch == '(': depth += 1
                    elif ch == ')': depth -= 1
                    j += 1
                wins = [(hh(a, b), hh(c, d)) for a, b, c, d in WIN.findall(seg[start:j - 1])]
                self.exc[EPOCH + int(m.group(1))] = sorted(wins)
        if not self.days:  # تقويم 7/24
            self.days = {k: [(0.0, 24.0)] for k in range(1, 8)}
            self.hpd = 24.0

    def ivs(self, d):
        if d in self.exc: return self.exc[d]
        return self.days.get(p6_day(date.fromordinal(d).weekday()), [])


def add_work(cal, d, h, dur):
    """يستهلك dur ساعة شغل من اللحظة (d,h) ويرجّع لحظة نهاية الشغل."""
    left = float(dur)
    if left <= 0: return (d, h)
    while True:
        for a, b in cal.ivs(d):
            if h < a: h = a
            if h >= b: continue
            avail = b - h
            if left <= avail + 1e-12: return (d, h + left)
            left -= avail; h = b
        d += 1; h = 0.0


def start_of_work(cal, d, h):
    while True:
        for a, b in cal.ivs(d):
            if b <= h: continue
            return (d, max(a, h))
        d += 1; h = 0.0


def end_of_work(cal, d, h):
    while True:
        for a, b in reversed(cal.ivs(d)):
            if a >= h: continue
            return (d, min(b, h))
        d -= 1; h = 24.0


def sub_work(cal, d, h, dur):
    """لحظة البداية اللي لو استهلكنا منها dur ساعة نوصل لـ(d,h)."""
    left = float(dur)
    if left <= 0: return (d, h)
    while True:
        for a, b in reversed(cal.ivs(d)):
            if h > b: h = b
            if h <= a: continue
            avail = h - a
            if left <= avail + 1e-12: return (d, h - left)
            left -= avail; h = a
        d -= 1; h = 24.0


def shift(cal, m, lag):
    """إزاحة بالساعات على تقويم معيّن — العوم بالسالب بيتحرك لورا (زي بريمافيرا)"""
    if lag >= 0: return add_work(cal, m[0], m[1], lag)
    return sub_work(cal, m[0], m[1], -lag)


def canon(cal, m):
    """شكل قانوني للحظة: نهاية آخر شريحة في اليوم = بداية اليوم اللي بعده،
    عشان مقارنة تواريخ بريمافيرا (اللي بتعرض 17:00) مع حسابنا (اللي بيعرض 07:00 تاني يوم)"""
    d, h = m
    ivs = cal.ivs(d)
    if ivs:
        if abs(h - ivs[-1][1]) < 1e-9: return (d + 1, 0.0)
        if abs(h - ivs[0][0]) < 1e-9: return (d, 0.0)
    return (d, h)


def work_hours(cal, m1, m2):
    """ساعات الشغل بين لحظتين في تقويم معيّن."""
    d1, h1 = m1; d2, h2 = m2
    if (d2, h2) <= (d1, h1): return 0.0
    tot = 0.0
    d = d1
    while d <= d2:
        for a, b in cal.ivs(d):
            lo = a if d > d1 else max(a, h1)
            hi = b if d < d2 else min(b, h2)
            if hi > lo: tot += hi - lo
        d += 1
    return tot


def iso(m):
    d, h = m
    hh_ = int(h); mm = int(round((h - hh_) * 60))
    if mm == 60: hh_ += 1; mm = 0
    if hh_ >= 24: return date.fromordinal(d + 1).isoformat() + ' 00:00'
    return '%s %02d:%02d' % (date.fromordinal(d).isoformat(), hh_, mm)


def parse_dt(v):
    m = re.match(r'(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?', v or '')
    if not m: return None
    d = date(int(m.group(1)), int(m.group(2)), int(m.group(3))).toordinal()
    h = int(m.group(4) or 0) + int(m.group(5) or 0) / 60.0
    return (d, h)


def main():
    path = sys.argv[1]
    appfile = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else None
    t = parse_xer(path)
    tasks, preds = t.get('TASK', []), t.get('TASKPRED', [])
    cals = {c['clndr_id']: Cal(c) for c in t.get('CALENDAR', [])}
    fallback = next(iter(cals.values()), None)

    byid = {tk['task_id']: tk for tk in tasks}
    cal_of, dur, code = {}, {}, {}
    for tk in tasks:
        tid = tk['task_id']
        cal_of[tid] = cals.get(tk.get('clndr_id'), fallback)
        dur[tid] = num(tk.get('remain_drtn_hr_cnt')) or num(tk.get('target_drtn_hr_cnt'))
        code[tid] = tk.get('task_code') or tid

    links = []
    for p in preds:
        a, b = p.get('pred_task_id'), p.get('task_id')
        if a not in dur or b not in dur: continue
        lag = num(p.get('lag_hr_cnt'))
        links.append((a, b, (p.get('pred_type') or 'PR_FS').replace('PR_', ''), lag))

    succ = {x: [] for x in dur}; indeg = {x: 0 for x in dur}
    for a, b, ty, lag in links:
        succ[a].append((b, ty, lag)); indeg[b] += 1
    order, q = [], [x for x in dur if indeg[x] == 0]
    while q:
        x = q.pop(0); order.append(x)
        for y, ty, lag in succ[x]:
            indeg[y] -= 1
            if indeg[y] == 0: q.append(y)
    if len(order) != len(dur):
        print('CYCLE: %d من %d' % (len(order), len(dur)))
        order += [x for x in dur if x not in order]

    # بداية المشروع: أول تاريخ بداية في الجدول
    starts = [parse_dt(tk.get('early_start_date') or tk.get('target_start_date')) for tk in tasks]
    starts = [s for s in starts if s]
    base = min(starts) if starts else (date(2000, 1, 1).toordinal(), 8.0)

    inc = {x: [] for x in dur}
    for a, b, ty, lag in links: inc[b].append((a, ty, lag))
    es, ef = {}, {}
    for tid in order:
        cal = cal_of[tid]
        cands = []
        for a, ty, lag in inc[tid]:
            # العوم بيتقاس على تقويم السابق (بريمافيرا) — مش على تقويم اللاحق
            pc = cal_of[a]
            if ty == 'FS': cands.append(shift(pc, ef[a], lag))
            elif ty == 'SS': cands.append(shift(pc, es[a], lag))
            elif ty == 'FF': cands.append(sub_work(cal, *shift(pc, ef[a], lag), dur[tid]))
            else: cands.append(sub_work(cal, *shift(pc, es[a], lag), dur[tid]))
        # المعلم (مدة صفر) بياخد لحظة سابقه زي ما هي — بريمافيرا ما بتقدّمها لأول ساعة شغل في اليوم اللي بعده
        s0 = max(cands) if cands else base
        # المعلم بياخد لحظة سابقه لو جوه وقت شغل؛ لو على حد اليوم أو عطلة بيتقدّم لأول لحظة شغل
        # المعلم الحقيقي بياخد لحظة سابقه زي ما هي؛ النشاط الصفري من نوع مهمة بيتقدّم لأول لحظة شغل
        s = s0 if (dur[tid] <= 0 and cands and 'Mile' in (byid[tid].get('task_type') or '')) else start_of_work(cal, *s0)
        # قيود بريمافيرا: بداية/نهاية إجبارية أو «مش قبل» — من غيرها التواريخ تطلع بدري
        ct = (byid[tid].get('cstr_type') or '').strip()
        cd = parse_dt(byid[tid].get('cstr_date'))
        if ct and cd:
            if ct == 'CS_MSO': s = start_of_work(cal, *cd)
            elif ct == 'CS_MSOF': s = start_of_work(cal, *sub_work(cal, cd[0], cd[1], dur[tid]))
            elif ct == 'CS_SNET': s = max(s, start_of_work(cal, *cd))
            elif ct == 'CS_FNET': s = max(s, start_of_work(cal, *sub_work(cal, cd[0], cd[1], dur[tid])))
        es[tid] = s
        ef[tid] = add_work(cal, s[0], s[1], dur[tid])

    fin = max(ef.values())

    def backward(pin):
        ls, lf = {}, {}
        for tid in reversed(order):
            cal = cal_of[tid]
            cands = []
            for b, ty, lag in succ[tid]:
                if ty == 'FS': cands.append(shift(cal, ls[b], -lag))
                elif ty == 'SS': cands.append(add_work(cal, *shift(cal, ls[b], -lag), dur[tid]))
                elif ty == 'FF': cands.append(shift(cal, lf[b], -lag))
                else: cands.append(add_work(cal, *shift(cal, lf[b], -lag), dur[tid]))
            # نهاية المشروع سقف لكل بند: بريمافيرا بترجّع النهاية المتأخرة للسقف لما القيد بيعدّيه
            # (بند مالوش غير علاقة SS بلاحق متأخر كان بيطلع بعد نهاية المشروع)
            f = end_of_work(cal, *min(min(cands) if cands else fin, fin))
            # قيد إجباري بيقفل الاتجاهين: بريمافيرا بتثبّت البداية المتأخرة كمان على تاريخ القيد
            ct = (byid[tid].get('cstr_type') or '').strip()
            cd = parse_dt(byid[tid].get('cstr_date'))
            if pin and ct and cd:
                if ct == 'CS_MSO': f = add_work(cal, *start_of_work(cal, *cd), dur[tid])
                elif ct == 'CS_MSOF': f = end_of_work(cal, *cd)
                elif ct == 'CS_SNLT': f = min(f, add_work(cal, *start_of_work(cal, *cd), dur[tid]))
                elif ct == 'CS_FNLT': f = min(f, end_of_work(cal, *cd))
            lf[tid] = f
            ls[tid] = sub_work(cal, f[0], f[1], dur[tid])
        return ls, lf

    # جولتين: (pin=True) بتحترم القيود الإجبارية، وعليها بيطلع total_float_hr_cnt بتاع بريمافيرا؛
    # و(pin=False) من غير القيود، وعليها بيطلع driving_path_flag بتاع بريمافيرا.
    # الدالة دي بتتقارن بالعلم بتاع بريمافيرا، فالمقارنة لازم تكون بالجولة من غير القيود.
    ls, lf = backward(True)
    ls_net, lf_net = backward(False)
    tf = {x: work_hours(cal_of[x], es[x], ls[x]) for x in dur}
    crit = {x for x in dur if tf[x] <= 1e-6}
    tf_net = {x: work_hours(cal_of[x], es[x], ls_net[x]) for x in dur}
    crit_net = {x for x in dur if tf_net[x] <= 1e-6}

    print('%s: بنود %d · علاقات %d · نهاية %s · حرجة %d' % (path, len(dur), len(links), iso(fin), len(crit)))

    if '--emit' in sys.argv:
        # تصدير صف لكل بند للتحليل: الساعات، ساعات اليوم، التقويم، القيد، وأنواع العلاقات الداخلة
        for tid in order:
            ins = ','.join(sorted({ty for _a, ty, _l in inc[tid]})) or '-'
            print('E\t%s\t%.4f\t%.4f\t%s\t%s\t%s\t%s\t%.4f' % (code[tid], dur[tid], cal_of[tid].hpd,
                  (byid[tid].get('clndr_id') or ''), (byid[tid].get('cstr_type') or '-') or '-', ins,
                  (byid[tid].get('task_type') or '-'), tf[tid]))
        return

    if '--dates' in sys.argv:
        cnt = {'ES': 0, 'EF': 0, 'LS': 0, 'LF': 0}; tot = dict.fromkeys(cnt, 0)
        bad = []
        for tk in tasks:
            tid = tk['task_id']
            for lbl, key, me in (('ES', 'early_start_date', es[tid]), ('EF', 'early_end_date', ef[tid]),
                                 ('LS', 'late_start_date', ls[tid]), ('LF', 'late_end_date', lf[tid])):
                p6 = parse_dt(tk.get(key))
                if p6 is None: continue
                tot[lbl] += 1
                _c = cal_of[tid]
                same = (start_of_work(_c, *p6) == start_of_work(_c, *me)) if dur[tid] <= 0 else (canon(_c, p6) == canon(_c, me))
                if not same:
                    cnt[lbl] += 1
                    bad.append((es[tid], code[tid], lbl, iso(p6), iso(me), dur[tid], tk.get('clndr_id')))
        print('  فروق: ES %d/%d · EF %d/%d · LS %d/%d · LF %d/%d' % (cnt['ES'], tot['ES'], cnt['EF'], tot['EF'], cnt['LS'], tot['LS'], cnt['LF'], tot['LF']))
        bad.sort()
        for r in bad[:25]:
            print('  DIFF %s %s %s/%s · ساعات %.0f · تقويم %s' % (r[1], r[2], r[3], r[4], r[5], r[6]))

    if '--trace' in sys.argv:
        want = set(sys.argv[sys.argv.index('--trace') + 1].split(','))
        for tid in dur:
            if code[tid] not in want: continue
            tk = byid[tid]
            print('  TRACE %s cal %s dur_h %.0f | p6 ES %s EF %s LS %s LF %s | me ES %s EF %s LS %s LF %s | tf %.1f'
                  % (code[tid], tk.get('clndr_id'), dur[tid], tk.get('early_start_date'), tk.get('early_end_date'),
                     tk.get('late_start_date'), tk.get('late_end_date'), iso(es[tid]), iso(ef[tid]), iso(ls[tid]), iso(lf[tid]), tf[tid]))
            for a, ty, lag in inc[tid]:
                print('      in  %s %s lag %.0f | p6 EF of pred %s | my EF %s' % (code[a], ty, lag, byid[a].get('early_end_date'), iso(ef[a])))
            for b, ty, lag in succ[tid]:
                print('      out %s %s lag %.0f | p6 LS of succ %s | my LS %s' % (code[b], ty, lag, byid[b].get('late_start_date'), iso(ls[b])))

    if '--p6float' in sys.argv:
        bad = 0; rows = []
        for tk in tasks:
            tid = tk['task_id']
            v = tk.get('total_float_hr_cnt')
            if v is None or v == '': continue
            p6 = num(v, -1.0)
            if p6 < 0: continue  # -1 = مفتوح
            if abs(p6 - tf[tid]) > 0.01:
                bad += 1; rows.append((code[tid], p6, round(tf[tid], 2), dur[tid], tk.get('cstr_type'), tk.get('clndr_id')))
        print('  عوم مقابل بريمافيرا: فروق %d من %d' % (bad, len([1 for tk in tasks if (tk.get('total_float_hr_cnt') or '') not in ('',) and num(tk.get('total_float_hr_cnt'), -1) >= 0])))
        for r in rows[:12]:
            print('  TF %s بريمافيرا %.1f / عندي %.1f · ساعات %.0f · قيد %s · تقويم %s' % r)

    if appfile:
        app = {}
        for line in open(appfile, encoding='utf-8'):
            p = line.rstrip('\n').split('\t')
            if len(p) >= 12 and p[2].replace('.', '').isdigit():
                try:
                    hr = lambda i: (float(p[i]) if len(p) > i and p[i] not in ('', '-') else None)
                    app[p[0]] = {'dur': float(p[2]), 'tf': float(p[7]), 'crit': p[8] == 'C', 'startISO': p[10], 'endISO': p[11],
                                 'durH': hr(12), 'tfH': hr(13), 'tfNetH': hr(14),
                                 'esISO': (p[20] if len(p) > 20 and p[20] else None), 'efISO': (p[21] if len(p) > 21 and p[21] else None)}
                except (ValueError, IndexError):
                    pass
        bycode = {code[x]: x for x in dur}
        bad = 0; sd = sf = sc = 0; rows = []
        for c, a in app.items():
            tid = bycode.get(c)
            if tid is None: continue
            # لو الدامب جاب الساعات، قارن بالساعات: الملف بيحفظ مدة بالساعات، والتطبيق بيعرض أيام مقرّبة لفوق،
            # والمقارنة بالأيام المقرّبة بتولّد فروق وهمية على تقويم 9 ساعات (Expressway 59 صف).
            hpd = cal_of[tid].hpd or 8.0
            d_dur = (a['durH'] - dur[tid]) if a.get('durH') is not None else (a['dur'] - dur[tid] / hpd)
            d_tf = (a['tfH'] - tf[tid]) if a.get('tfH') is not None else (a['tf'] - tf[tid] / hpd)
            d_crit = (tid in crit_net) != a['crit']
            if abs(d_dur) > 0.01: sd += 1
            if abs(d_tf) > 0.01: sf += 1
            if d_crit: sc += 1
            if abs(d_tf) > 0.01 or d_crit or abs(d_dur) > 0.01:
                bad += 1
                rows.append((c, a['dur'], dur[tid] / cal_of[tid].hpd, a['tf'], tf[tid] / cal_of[tid].hpd, a['crit'], tid in crit_net, a['startISO'], iso(es[tid])))
        # تواريخ البداية المبكرة: التطبيق بيعرض تاريخ البند اللي بيبدأ فيه فعلاً، والمرجع بيطلع نفس اليوم من الساعات
        # اتفاقية العرض: النهاية تتعرض على اليوم اللي بتحصل فيه. النهاية في المرجع لحظة حد فاصل
        # (بداية شغل اليوم اللي بعده)، فبنرجّع ساعة شغل واحدة عشان نقع جوه يوم النهاية نفسه.
        # اتفاقية العرض: النهاية (وكذلك المعلم) تتعرض على اليوم اللي بتحصل فيه. المرجع بيحمل لحظة
        # حد فاصل (بداية شغل اليوم اللي بعده)، فبنرجّع دقيقة شغل واحدة وناخد يومها.
        EPS = 0.0167

        def day_of(tid, t):
            return iso(sub_work(cal_of[tid], t[0], t[1], EPS))[:10]

        # البداية: اليوم اللي فيه لحظة البداية زي ما هي (بداية الشغل = نفس اليوم).
        # النهاية: اليوم اللي فيه آخر دقيقة شغل قبل الحد الفاصل.
        # المعالم (مدة صفر) بتتعرض على اليوم اللي فيها زي ما هي، وبتتحسب لوحدها.
        # المقارنة بتتاخد من التواريخ المخزنة في الملف نفسه (early_start/early_end) لما تكون موجودة،
        # لأنها هي اللي بريمافيرا عرضتها، والمحرك بيتحسب عليها في الجولات التانية.
        def start_day(tid):
            return (byid[tid].get('early_start_date') or '')[:10] or iso(es[tid])[:10]

        def end_day(tid):
            p6e = (byid[tid].get('early_end_date') or '')[:10]
            if p6e:
                return p6e
            if dur[tid] <= 0:
                # المعلم بينتهي في لحظته. النشاط الصفري من نوع مهمة بريمافيرا بتخزنه ببداية أول
                # لحظة شغل بعد الحد ونهاية على الحد نفسه، يعني اليوم اللي قبل بدايته.
                if 'Mile' in (byid[tid].get('task_type') or ''):
                    return iso(ef[tid])[:10]
                return day_of(tid, es[tid])
            return day_of(tid, ef[tid])

        def ms(tid):
            return dur[tid] <= 0
        sds = sum(1 for c, a in app.items() if bycode.get(c) and not ms(bycode[c]) and a['startISO'] and a['startISO'] != start_day(bycode[c]))
        eds = sum(1 for c, a in app.items() if bycode.get(c) and not ms(bycode[c]) and a['endISO'] and a['endISO'] != end_day(bycode[c]))
        sms = sum(1 for c, a in app.items() if bycode.get(c) and ms(bycode[c]) and a['startISO'] and a['startISO'] != start_day(bycode[c]))
        ems = sum(1 for c, a in app.items() if bycode.get(c) and ms(bycode[c]) and a['endISO'] and a['endISO'] != end_day(bycode[c]))
        print('  فروق بداية مبكرة %d · فروق نهاية مبكرة %d (تاريخ العرض)' % (sds, eds))
        # اللحظة اللي المحرك ماسكها بالدقيقة مقابل لحظة المرجع — مش التاريخ المعروض
        ins = 0; iex = []
        for c, a in app.items():
            tid = bycode.get(c)
            if not tid or not a.get('esISO'): continue
            if a['esISO'] != iso(es[tid]):
                ins += 1
                if len(iex) < 3: iex.append((c, a['esISO'], iso(es[tid])))
        print('  فروق لحظة البداية %d (بالدقيقة)' % ins)
        for e in iex: print('   INST %s التطبيق %s / المرجع %s' % e)
        print('  معالم: فروق بداية %d · فروق نهاية %d (تمثيل لحظة المعلم عند حد اليوم)' % (sms, ems))
        for c, a in app.items():
            tid = bycode.get(c)
            if tid and a['startISO'] and a['startISO'] != start_day(tid):
                print('   START %s التطبيق %s / المرجع %s' % (c, a['startISO'], start_day(tid))); break
        for c, a in app.items():
            tid = bycode.get(c)
            if tid and a['endISO'] and a['endISO'] != end_day(tid):
                print('   END %s التطبيق %s / المرجع %s' % (c, a['endISO'], end_day(tid))); break
        print('  مقارنة %d بند · فروق %d' % (len(app), bad))
        print('  ملخص: فروق مدة %d · فروق عوم %d · فروق حرج %d' % (sd, sf, sc))
        for r in rows[:20]:
            print('  APP %s المدة %.0f/%.0f · العوم %.1f/%.1f · حرج %s/%s · بداية %s/%s' % r)


if __name__ == '__main__':
    main()
