"""أي مصدر مدة بيستخدمه التطبيق: المتبقي (remain) ولا الكلي (target)؟ — مقارنة مباشرة لكل ملف."""
import sys, math, collections
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, parse_cal, num

for f in ['MDL4D', 'Project_Schedule', 'Expressway-Project']:
    t = parse_xer('gate/samples/%s.xer' % f)
    cals = {c['clndr_id']: parse_cal(c) for c in t.get('CALENDAR', [])}
    fb = next(iter(cals.values()), (set(range(7)), 8.0))
    app = {}
    for line in open('/tmp/%s2.txt' % f, encoding='utf-8'):
        p = line.rstrip().split('\t')
        if len(p) >= 12 and p[2].replace('.', '').isdigit():
            app[p[0]] = float(p[2])
    hit = collections.Counter()
    differ = 0
    for tk in t['TASK']:
        c = tk.get('task_code') or tk['task_id']
        if c not in app: continue
        hpd = cals.get(tk.get('clndr_id'), fb)[1]
        rem = num(tk.get('remain_drtn_hr_cnt')); tar = num(tk.get('target_drtn_hr_cnt'))
        if abs(rem - tar) > 1e-6: differ += 1
        d = lambda h: 0 if h <= 0 else max(1, int(math.ceil(h / hpd - 1e-9)))
        if abs(app[c] - d(rem)) < 0.01: hit['remain'] += 1
        if abs(app[c] - d(tar)) < 0.01: hit['target'] += 1
    print('%s | بنود %d | بند فيه remain != target: %d | مطابقة remain: %d | مطابقة target: %d'
          % (f, len(app), differ, hit['remain'], hit['target']))
