import { autoSequence, autoSequenceBase, emptyProject } from './src/boq.ts';
import { enforceLogic, refineLinks } from './src/logic.ts';

// نفس بنود الديمو بترتيب مبسط
const mk = (id, code, name, stage) => ({ id, code, trade: 'arch', name, unit: 'م2', qty: 100, crew: 1, prod: 10, stage, manual: 0, pin: 0, preds: [] });
const items = [
  mk('c6', 'C06', 'خرسانة مسلحة الأسقف والبلاطات', 6),
  mk('c7', 'C07', 'مباني الطوب للحوائط', 7),
  mk('a5', 'A05', 'نجارة الأبواب', 8),
  mk('a6', 'A06', 'الألومنيوم والشبابيك', 8),
  mk('a1', 'A01', 'محارة الحوائط والأسقف', 9),
  mk('a2', 'A02', 'بلاط الأرضيات', 10),
];
const p0 = { ...emptyProject(), items };
const b = autoSequenceBase(p0);
const a = autoSequence(p0);
const r = refineLinks(a);
const e = enforceLogic(a).project;
const show = (tag, proj) => console.log(tag, proj.items.map((i) => `${i.code}:${(i.preds || []).map((x) => x.id + (x.ruleRef ? '(' + x.ruleRef + ')' : '')).join(',') || '—'}`).join(' | '));
show('base ', b); show('auto ', a); show('refin', r); show('enfor', e);
