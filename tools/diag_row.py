import sys
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer, num, parse_cal

t = parse_xer('gate/samples/Expressway-Project.xer')
cals = {c['clndr_id']: parse_cal(c) for c in t.get('CALENDAR', [])}
app = {}
for line in open('/tmp/Expressway-Project2.txt', encoding='utf-8'):
    p = line.rstrip().split('\t')
    if len(p) >= 12 and p[2].replace('.', '').isdigit():
        app[p[0]] = {'es': float(p[3]), 'ef': float(p[4]), 'ls': float(p[5]), 'lf': float(p[6]), 'tf': float(p[7]), 'crit': p[8] == 'C', 'esISO': p[10], 'efISO': p[11]}
for code in ['BEW/MO/SS/1000', 'BEW/MO/NC/1000', 'BEW/UTL/GEN/1040']:
    for tk in t['TASK']:
        if (tk.get('task_code') or '') != code: continue
        hpd = cals.get(tk.get('clndr_id'), (None, 9.0, {}))[1]
        print(code, '| clndr', tk.get('clndr_id'), 'hpd', hpd)
        print('   P6: ES', tk.get('early_start_date'), 'EF', tk.get('early_end_date'),
              'LS', tk.get('late_start_date'), 'LF', tk.get('late_end_date'),
              'TFhrs', tk.get('total_float_hr_cnt'), '-> TF days', num(tk.get('total_float_hr_cnt')) / hpd)
        a = app.get(code)
        print('   App: ES', a['esISO'], 'idx', a['es'], '| EF', a['efISO'], '| LS idx', a['ls'], '| LF idx', a['lf'], '| TF', a['tf'], '| crit', a['crit'])
