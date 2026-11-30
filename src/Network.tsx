import React from 'react';
import { dateFor, fmtShort, type Computed, type Project, type Schedule } from './boq';

interface Props {
    schedule: Schedule;
    project: Project;
    openId: string | null;
    onPick: (id: string) => void;
}

const NODE_W = 152;
const NODE_H = 58;
const GAP_X = 54;
const GAP_Y = 16;
const PAD = 10;

export function Network({ schedule, project, openId, onPick }: Props) {
    const byId = new Map(schedule.items.map((item) => [item.id, item] as [string, Computed]));
    const level = new Map<string, number>();
    const ordered = schedule.items.slice().sort((a, b) => a.es - b.es || a.code.localeCompare(b.code));
    ordered.forEach((item) => {
        const levels = (item.preds || []).map((pred) => level.get(pred.id)).filter((value): value is number => value !== undefined);
        level.set(item.id, levels.length ? Math.max(...levels) + 1 : 0);
    });

    const columns = new Map<number, Computed[]>();
    ordered.forEach((item) => {
        const column = level.get(item.id) || 0;
        const list = columns.get(column) || [];
        list.push(item);
        columns.set(column, list);
    });
    const columnKeys = Array.from(columns.keys()).sort((a, b) => a - b);
    const maxLevel = columnKeys.length ? columnKeys[columnKeys.length - 1] : 0;
    const maxRows = Math.max(1, ...columnKeys.map((key) => (columns.get(key) || []).length));

    const width = PAD * 2 + (maxLevel + 1) * NODE_W + maxLevel * GAP_X;
    const height = PAD * 2 + maxRows * NODE_H + (maxRows - 1) * GAP_Y;

    const position = new Map<string, { x: number; y: number }>();
    columnKeys.forEach((key) => {
        (columns.get(key) || []).forEach((item, rowIndex) => {
            position.set(item.id, { x: PAD + key * (NODE_W + GAP_X), y: PAD + rowIndex * (NODE_H + GAP_Y) });
        });
    });

    const edges: { from: { x: number; y: number }; to: { x: number; y: number }; hot: boolean }[] = [];
    schedule.items.forEach((item) => {
        const to = position.get(item.id);
        if (!to) return;
        (item.preds || []).forEach((pred) => {
            const from = position.get(pred.id);
            const source = byId.get(pred.id);
            if (!from || !source) return;
            edges.push({
                from: { x: from.x + NODE_W, y: from.y + NODE_H / 2 },
                to: { x: to.x, y: to.y + NODE_H / 2 },
                hot: source.critical && item.critical,
            });
        });
    });

    return <div className="boq-net-wrap">
        <div className="boq-net" style={{ width, height }} dir="ltr">
            <svg className="boq-net-edges" width={width} height={height} aria-hidden="true">
                <defs>
                    <marker id="boq-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                        <path d="M0,0 L8,4 L0,8 z" fill="rgba(77,53,51,0.45)" />
                    </marker>
                    <marker id="boq-arrow-hot" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                        <path d="M0,0 L8,4 L0,8 z" fill="rgba(237,49,62,0.7)" />
                    </marker>
                </defs>
                {edges.map((edge, index) => {
                    const midX = (edge.from.x + edge.to.x) / 2;
                    return <polyline
                        key={index}
                        points={`${edge.from.x},${edge.from.y} ${midX},${edge.from.y} ${midX},${edge.to.y} ${edge.to.x - 2},${edge.to.y}`}
                        fill="none"
                        stroke={edge.hot ? 'rgba(237,49,62,0.55)' : 'rgba(77,53,51,0.28)'}
                        strokeWidth={1.2}
                        markerEnd={edge.hot ? 'url(#boq-arrow-hot)' : 'url(#boq-arrow)'}
                    />;
                })}
            </svg>
            {schedule.items.map((item) => {
                const spot = position.get(item.id);
                if (!spot) return null;
                const start = dateFor(project.start, item.es, project.weekend);
                const end = dateFor(project.start, Math.max(item.es, item.ef - 1), project.weekend);
                return <button
                    key={item.id}
                    type="button"
                    dir="rtl"
                    className={`boq-node${item.critical ? ' is-critical' : ''}${item.id === openId ? ' is-open' : ''}`}
                    style={{ left: spot.x, top: spot.y, width: NODE_W, height: NODE_H }}
                    onClick={() => onPick(item.id)}
                    title={`${item.name} — ${item.dur} يوم · سماحية ${item.tf}`}
                >
                    <span className="boq-node-top"><b>{item.code}</b><em>{item.dur} يوم</em></span>
                    <span className="boq-node-name">{item.name}</span>
                    <span className="boq-node-foot">{fmtShort(start)} → {fmtShort(end)} · TF {item.tf}</span>
                </button>;
            })}
        </div>
        <p className="boq-hint">كل مربع نشاط، والأسهم هي العلاقات المنطقية. الأحمر على المسار الحرج. اضغط أي نشاط تعدّله.</p>
    </div>;
}
