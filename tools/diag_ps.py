import sys, math, collections
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, parse_cal, num

t = parse_xer('gate/samples/Project_Schedule.xer')
cals = {c['clndr_id']: parse_cal(c) for c in t.get('CALENDAR', [])}
for k, v in cals.items():
    print('cal', k, 'work', sorted(v[0]), 'hpd', v[1])
app = {}
for line in open('/tmp/Project_Schedule2.txt', encoding='utf-8'):
    p = line.rstrip().split('\t')
    if len(p) >= 12 and p[2].replace('.', '').isdigit():
        app[p[0]] = float(p[2])
fb = next(iter(cals.values()), (set(range(7)), 8.0))
bycal = collections.Counter()
ex = []
for tk in t['TASK']:
    c = tk.get('task_code') or tk['task_id']
    if c not in app: continue
    cid = tk.get('clndr_id')
    hpd = cals.get(cid, fb)[1]
    h = num(tk.get('target_drtn_hr_cnt'))
    mine = 0 if h <= 0 else max(1, int(math.ceil(h / hpd - 1e-9)))
    bycal[cid] += 1
    if abs(mine - app[c]) > 0.01 and len(ex) < 6:
        ex.append((c, cid, h, hpd, mine, app[c]))
print('tasks per calendar', dict(bycal))
for e in ex: print('  ', e)
