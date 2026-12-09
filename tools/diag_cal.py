import sys
sys.path.insert(0, 'tools')
import xer_cpm2 as m

t = m.parse_xer('gate/samples/Project_Schedule.xer')
c = t['CALENDAR'][0]
data = c.get('clndr_data', '')
print('repr head:', repr(data[:120]))
print('DAYBLK matches:', len(m.DAYBLK.findall(data)))
for mm in m.DAYBLK.finditer(data):
    print(' day', mm.group(1), 'body', repr(mm.group(2))[:90], 'wins', len(m.WIN.findall(mm.group(2))))
print('parse_cal ->', m.parse_cal(c)[0], m.parse_cal(c)[1])
