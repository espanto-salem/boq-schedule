import sys, math, collections
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, parse_cal, num

t = parse_xer('gate/samples/Expressway-Project.xer')
cals = {c['clndr_id']: parse_cal(c) for c in t.get('CALENDAR', [])}
for k, v in cals.items():
    print('cal', k, sorted(v[0]), v[1])
app = {}
for line in open('/tmp/Expressway-Project2.txt', encoding='utf-8'):
    p = line.rstrip().split('\t')
    if len(p) >= 12 and p[2].replace('.', '').isdigit():
        app[p[0]] = float(p[2])
hit = collections.Counter()
for tk in t['TASK']:
    c = tk.get('task_code') or tk['task_id']
    if c not in app: continue
    rem = num(tk.get('remain_drtn_hr_cnt')); tar = num(tk.get('target_drtn_hr_cnt'))
    hpd = cals.get(tk.get('clndr_id'), (set(range(7)), 9.0))[1]
    d = lambda h, hp: 0 if h <= 0 else max(1, int(math.ceil(h / hp - 1e-9)))
    for label, val in (('remain', rem), ('target', tar)):
        for hp_label, hp in (('cal', hpd), ('24', 24.0)):
            if abs(app[c] - d(val, hp)) < 0.01: hit[label + '/' + hp_label] += 1
print(dict(hit), 'of', len(app))
