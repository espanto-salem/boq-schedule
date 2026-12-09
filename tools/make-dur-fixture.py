#!/usr/bin/env python3
"""يبني ملف XER صغير من 3 بنود لاختبار عرض المدة: يوم كامل، يوم كسري، ومعلم.

بياخد رؤوس الجداول من عيّنة MDL4D (نفس المشروع والتقويم 1423 اللي ساعات يومه 9)
وبيبدّل جدول TASK بـ3 صفوف وجدول TASKPRED برابطين. الاستخدام:
    python3 tools/make-dur-fixture.py gate/samples/MDL4D.xer tools/fixtures/DUR3.xer
"""
import sys

SRC, OUT = sys.argv[1], sys.argv[2]

def parse(path):
    tables, cur = [], None
    for raw in open(path, encoding='utf-8', errors='replace'):
        line = raw.rstrip('\n')
        if line.startswith('%T\t'):
            cur = {'name': line.split('\t')[1], 'fields': [], 'rows': []}
            tables.append(cur)
        elif line.startswith('%F\t') and cur is not None:
            cur['fields'] = line.split('\t')[1:]
        elif line.startswith('%R\t') and cur is not None:
            cur['rows'].append(line.split('\t')[1:])
    return tables

tables = parse(SRC)
by = {t['name']: t for t in tables}

def row(name, key, value):
    t = by[name]
    i = t['fields'].index(key)
    return next((r for r in t['rows'] if len(r) > i and r[i] == value), None)

proj = by['PROJECT']['rows'][0]
pf = by['PROJECT']['fields']
def setp(field, value):
    proj[pf.index(field)] = value
setp('plan_start_date', '2023-07-23 08:00')
setp('plan_end_date', '')
setp('clndr_id', '1423')
setp('proj_short_name', 'DUR3')

cal = row('CALENDAR', 'clndr_id', '1423')
hpd = cal[by['CALENDAR']['fields'].index('day_hr_cnt')]
assert hpd == '9', 'العيّنة مش على تقويم 9 ساعات: ' + hpd

tasks = by['TASK']; tf = tasks['fields']
tpl = tasks['rows'][0]
def make(tid, code, name, hours, ttype):
    r = list(tpl)
    def s(field, value):
        r[tf.index(field)] = value
    s('task_id', str(tid)); s('proj_id', proj[pf.index('proj_id')])
    s('clndr_id', '1423'); s('task_code', code); s('task_name', name)
    s('task_type', ttype); s('target_drtn_hr_cnt', hours); s('remain_drtn_hr_cnt', hours)
    s('act_work_qty', '0'); s('act_equip_qty', '0'); s('target_work_qty', hours); s('target_equip_qty', '0')
    s('phys_complete_pct', '0'); s('cstr_type', ''); s('cstr_date', '')
    s('early_start_date', ''); s('early_end_date', ''); s('late_start_date', ''); s('late_end_date', '')
    s('driving_path_flag', 'N'); s('total_float_hr_cnt', '')
    return r

# 9 ساعات = يوم كامل على تقويم 9 ساعات · 40 ساعة = 4 يوم و4 س · 0 = معلم
tasks['rows'] = [
    make(9001, 'DUR3-10', 'يوم كامل 9 س', '9', 'TT_Task'),
    make(9002, 'DUR3-20', 'كسري 40 س', '40', 'TT_Task'),
    make(9003, 'DUR3-30', 'معلم النهاية', '0', 'TT_Mile'),
]
preds = by['TASKPRED']; pflds = preds['fields']
prow = preds['rows'][0]
def link(pred, succ):
    r = list(prow)
    for k, v in (('pred_task_id', str(pred)), ('task_id', str(succ)), ('pred_type', 'PR_FS'), ('lag_hr_cnt', '0')):
        r[pflds.index(k)] = v
    return r
preds['rows'] = [link(9001, 9002), link(9002, 9003)]

if 'PROJWBS' in by:
    wbs = by['PROJWBS']
    keep = {proj[pf.index('proj_id')]}
    wbs['rows'] = [r for r in wbs['rows'] if len(r) > wbs['fields'].index('proj_id') and r[wbs['fields'].index('proj_id')] in keep]

with open(OUT, 'w', encoding='utf-8') as f:
    for t in tables:
        f.write('%T\t' + t['name'] + '\n')
        if t['fields']:
            f.write('%F\t' + '\t'.join(t['fields']) + '\n')
        for r in t['rows']:
            f.write('%R\t' + '\t'.join(r) + '\n')
        f.write('%E\n')
print('wrote', OUT)
