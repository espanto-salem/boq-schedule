// بوابة EVM المرجعية: قيم محسوبة يدويًا لـ BAC/PV/EV/AC وCPI/SPI/EAC/VAC.
import { emptyProject, compute } from '../src/boq.ts';
import { analyse, evmOf } from '../src/analysis.ts';

let bad = 0;
const chk = (name, got, want) => { const ok = typeof want === 'number' && typeof got === 'number' ? Math.abs(got - want) < 1e-6 : JSON.stringify(got) === JSON.stringify(want); if (!ok) { console.log(`خلل: ${name} — الناتج ${got} والمتوقع ${want}`); bad += 1; } };

const mk = (id, preds = [], extra = {}) => ({
    id, code: id, trade: 'general', name: id, unit: 'م3', qty: 100, crew: 1, prod: 10,
    stage: 1, manual: 0, pin: 0, rate: 100, preds, ...extra,
});
const base = { ...emptyProject(), start: '2027-01-03', items: [mk('A'), mk('B', [{ id: 'A', type: 'FS', lag: 0 }])] };

let project = { ...base, statusDate: '2027-03-01' };
let an = analyse(compute(project), project);
let e = evmOf(project, an);
chk('BAC', e.bac, 20000);
chk('PV بعد نهاية المشروع = الميزانية', e.pv, 20000);
chk('EV بدون إنجاز', e.ev, 0);
chk('AC بدون تكلفة فعلية', e.ac, 0);
chk('CPI بدون AC', e.cpi, 0);
chk('SPI بدون إنجاز', e.spi, 0);
chk('EAC بدون CPI', e.eac, 0);

project = {
    ...base,
    statusDate: '2027-03-01',
    items: [mk('A', [], { progress: 50, ac: 6000 }), mk('B', [{ id: 'A', type: 'FS', lag: 0 }], { progress: 100, ac: 6000 })],
};
an = analyse(compute(project), project);
e = evmOf(project, an);
chk('EV = 15,000', Math.round(e.ev), 15000);
chk('AC = 12,000', Math.round(e.ac), 12000);
chk('CPI = 1.25', Number(e.cpi.toFixed(2)), 1.25);
chk('PV = 20,000', Math.round(e.pv), 20000);
chk('SPI = 0.75', Number(e.spi.toFixed(2)), 0.75);
chk('EAC = 16,000', Math.round(e.eac), 16000);
chk('VAC = 4,000', Math.round(e.vac), 4000);

project = {
    ...base,
    statusDate: '2027-03-01',
    items: [mk('A', [], { progress: 50, ac: 10000 }), mk('B', [{ id: 'A', type: 'FS', lag: 0 }], { progress: 100, ac: 10000 })],
};
an = analyse(compute(project), project);
e = evmOf(project, an);
chk('CPI = 0.75', Number(e.cpi.toFixed(2)), 0.75);
chk('EAC = 26,667', Math.round(e.eac), Math.round(20000 / 0.75));
chk('VAC سالب', Math.round(e.vac), Math.round(20000 - 20000 / 0.75));

project = {
    ...base,
    statusDate: '2027-03-01',
    items: [mk('A', [], { progress: 100, ac: 10000 }), mk('B', [{ id: 'A', type: 'FS', lag: 0 }], { progress: 0, ac: 0 })],
};
an = analyse(compute(project), project);
e = evmOf(project, an);
chk('EV نصف الميزانية لما بند من اتنين يخلص', Math.round(e.ev), 10000);
chk('AC = 10,000', Math.round(e.ac), 10000);
chk('CPI = 1.00', Number(e.cpi.toFixed(2)), 1);

console.log(`EVM-GATE defects: ${bad}`);
