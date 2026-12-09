import sys, collections
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, num, parse_cal

for f in ['MDL4D', 'Project_Schedule', 'Expressway-Project']:
    t = parse_xer('gate/samples/%s.xer' % f)
    cals = {c['clndr_id']: parse_cal(c) for c in t.get('CALENDAR', [])}
    fb = next(iter(cals.values()), (set(range(7)), 8.0, {}))
    app = {}
    for line in open('/tmp/%s2.txt' % f, encoding='utf-8'):
        p = line.rstrip().split('\t')
        if len(p) >= 12 and p[2].replace('.', '').isdigit():
            app[p[0]] = {'dur': float(p[2]), 'tf': float(p[7]), 'crit': p[8] == 'C'}
    exact = 0
    hist = collections.Counter()
    for tk in t['TASK']:
        c = tk.get('task_code') or tk['task_id']
        if c not in app: continue
        hpd = cals.get(tk.get('clndr_id'), fb)[1]
        filetf = num(tk.get('total_float_hr_cnt')) / hpd
        a = app[c]
        if abs(a['tf'] - filetf) < 0.01: exact += 1
        hist[round(a['tf'] - filetf)] += 1
    print('%s | مطابقة عوم الملف بالظبط %d من %d | فرق (التطبيق - الملف) الأكثر تكرارا %s'
          % (f, exact, len(app), hist.most_common(3)))
