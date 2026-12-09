"""مقارنة حساب التطبيق بتواريخ/عوم بريمافيرا المخزّنة في ملف XER نفسه (مرجع الملف، مش موديل بتاعي)."""
import sys, collections
sys.path.insert(0, 'tools')
from xer_cpm2 import parse_xer
from datetime import date

def d(s):
    try: return date(int(s[:4]), int(s[5:7]), int(s[8:10]))
    except Exception: return None

for f in ['MDL4D', 'Project_Schedule', 'Expressway-Project']:
    t = parse_xer('gate/samples/%s.xer' % f)
    app = {}
    for line in open('/tmp/%s2.txt' % f, encoding='utf-8'):
        p = line.rstrip().split('\t')
        if len(p) >= 12 and p[2].replace('.', '').isdigit():
            app[p[0]] = {'es': p[10], 'ef': p[11], 'tf': float(p[7]), 'crit': p[8] == 'C'}
    n = esdiff = efdiff = 0
    tfhist = collections.Counter()
    ex = []
    for tk in t['TASK']:
        c = tk.get('task_code') or tk['task_id']
        a = app.get(c)
        if not a: continue
        fes, fef = d(tk.get('early_start_date', '')), d(tk.get('early_end_date', ''))
        lss = d(tk.get('late_start_date', ''))
        if not fes or not fef: continue
        n += 1
        if a['es'] != fes.isoformat():
            esdiff += 1
            if len(ex) < 4: ex.append((c, a['es'], fes.isoformat(), a['ef'], fef.isoformat()))
        if a['ef'] != fef.isoformat(): efdiff += 1
        if lss: tfhist[round(a['tf'] - (lss - fes).days)] += 1
    print('%s | بنود مقارنة %d | بداية مختلفة %d | نهاية مختلفة %d | فرق العوم (التطبيق - الملف) %s'
          % (f, n, esdiff, efdiff, tfhist.most_common(4)))
    for e in ex: print('   ', e)
