import sys
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, num

t = parse_xer('gate/samples/Expressway-Project.xer')
app = {}
for line in open('/tmp/Expressway-Project2.txt', encoding='utf-8'):
    p = line.rstrip().split('\t')
    if len(p) >= 12 and p[2].replace('.', '').isdigit():
        app[p[0]] = float(p[2])
c = t['CALENDAR'][1]
print('clndr_name', c.get('clndr_name'))
print('clndr_data', repr(c.get('clndr_data'))[:900])
shown = 0
for tk in t['TASK']:
    code = tk.get('task_code') or tk['task_id']
    if code not in app or shown >= 6: continue
    shown += 1
    print(code, '| clndr', tk.get('clndr_id'), '| remain', num(tk.get('remain_drtn_hr_cnt')),
          '| target', num(tk.get('target_drtn_hr_cnt')), '| app dur', app[code])
