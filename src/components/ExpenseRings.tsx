// Expense & Vertical Breakdown Widget
// Interactive Donut / Activity Rings with linked arc↔row hover/focus sync & By Type / By Division toggle

import React, { useState, useEffect, useMemo } from 'react';
import { industrialStore } from '../services/store';
import { formatSmartInr, getVerticalColor } from './dashboards/dashboardFormat';

export interface ExpenseRingsProps {
  onOpenProcurement?: () => void;
}

function getIsoDate(offsetDays = 0): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ExpenseRings: React.FC<ExpenseRingsProps> = React.memo(({ onOpenProcurement }) => {
  const [period, setPeriod] = useState<'Today' | 'Week' | 'Month'>('Month');
  const [viewMode, setViewMode] = useState<'donut' | 'rings'>('donut');
  const [groupBy, setGroupBy] = useState<'type' | 'division'>('type');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [storeTick, setStoreTick] = useState(0);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => setStoreTick(t => t + 1));
    return unsub;
  }, []);

  useEffect(() => {
    setActiveIdx(null);
  }, [period, groupBy, viewMode]);

  const expenseData = useMemo(
    () => industrialStore.getDynamicExpenseBreakdown(period),
    [period, storeTick]
  );

  // Real division spend breakdown for selected window (zero fake baselines)
  const divisionBreakdown = useMemo(() => {
    const todayIso = getIsoDate(0);
    const startIso = getIsoDate(period === 'Today' ? 0 : period === 'Week' ? -6 : -29);
    const units = industrialStore.getBusinessUnits();
    const pos = industrialStore.getPurchaseOrders();
    const exps = industrialStore.getProjectExpenses();
    const projects = industrialStore.getAllProjects();
    const projectVerticalByCode = new Map(projects.map(p => [p.code, p.vertical]));

    const rows = units.map(unit => {
      const poSum = pos
        .filter(po => {
          const d = (po.issueDate || todayIso).slice(0, 10);
          const v = po.vertical || projectVerticalByCode.get(po.projectCode);
          return v === unit.name && d >= startIso && d <= todayIso;
        })
        .reduce((s, po) => s + po.totalAmount, 0);
      const exSum = exps
        .filter(ex => {
          const d = (ex.date || todayIso).slice(0, 10);
          const v = ex.vertical || projectVerticalByCode.get(ex.projectCode);
          return v === unit.name && d >= startIso && d <= todayIso;
        })
        .reduce((s, ex) => s + ex.amount, 0);
      return {
        name: unit.name,
        rawAmount: Math.round(poSum + exSum),
        color: unit.color || getVerticalColor(unit.name),
      };
    });

    const total = rows.reduce((s, r) => s + r.rawAmount, 0);
    return {
      totalExpense: total,
      items: rows
        .sort((a, b) => b.rawAmount - a.rawAmount)
        .map(r => ({
          name: r.name,
          rawAmount: r.rawAmount,
          percent: total > 0 ? Math.round((r.rawAmount / total) * 100) : 0,
          color: r.color,
        })),
    };
  }, [period, storeTick]);

  const typePalette = ['#5e2004', '#fd6702', '#fda204'];

  const items = groupBy === 'type'
    ? expenseData.categories.map((cat, idx) => ({
        name: cat.name,
        rawAmount: cat.rawAmount ?? 0,
        percent: cat.percent,
        color: typePalette[idx % typePalette.length],
      }))
    : divisionBreakdown.items;

  const totalExpense = groupBy === 'type' ? expenseData.totalExpense : divisionBreakdown.totalExpense;
  const focusedItem = activeIdx !== null ? items[activeIdx] : null;

  // Donut geometry
  const donutR = 39;
  const donutC = 2 * Math.PI * donutR;
  const activeCount = items.filter(c => c.percent > 0).length;
  const gapPx = activeCount > 1 ? 2.5 : 0;
  const availableLength = donutC - activeCount * gapPx;

  // Concentric Rings geometry (supports up to 4 rings smoothly)
  const radii = items.length > 3 ? [45, 38.5, 32, 25.5] : [44, 36.5, 29];
  const strokeW = items.length > 3 ? 3.8 : 4.5;
  const ringCircumferences = radii.map(r => 2 * Math.PI * r);

  let cumulativeOffset = 0;

  return (
    <article className="bento-card col-5 radial-breakdown-card dash-chart-card">
      {/* Header */}
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ minInlineSize: 0 }}>
          <h2 className="card-title">Where Money Is Spent</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {expenseData.scopeLabel} · {groupBy === 'type' ? 'By main work cost' : 'By business division'}
          </div>
        </div>

        <select
          className="card-dropdown-select"
          aria-label="Expense breakdown period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as 'Today' | 'Week' | 'Month')}
        >
          <option value="Today">Today</option>
          <option value="Week">This Week</option>
          <option value="Month">This Month</option>
        </select>
      </div>

      {/* Sub-toolbar: View mode + Grouping */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Spending grouping">
          <button
            type="button"
            className={`segmented-pill ${groupBy === 'type' ? 'active' : ''}`}
            aria-pressed={groupBy === 'type'}
            style={{ fontSize: '10.5px', padding: '3px 9px' }}
            onClick={() => setGroupBy('type')}
          >
            By Type
          </button>
          <button
            type="button"
            className={`segmented-pill ${groupBy === 'division' ? 'active' : ''}`}
            aria-pressed={groupBy === 'division'}
            style={{ fontSize: '10.5px', padding: '3px 9px' }}
            onClick={() => setGroupBy('division')}
          >
            By Division
          </button>
        </div>

        <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Chart ring style">
          <button
            type="button"
            className={`segmented-pill ${viewMode === 'donut' ? 'active' : ''}`}
            aria-pressed={viewMode === 'donut'}
            style={{ fontSize: '10.5px', padding: '3px 9px' }}
            onClick={() => setViewMode('donut')}
          >
            Donut
          </button>
          <button
            type="button"
            className={`segmented-pill ${viewMode === 'rings' ? 'active' : ''}`}
            aria-pressed={viewMode === 'rings'}
            style={{ fontSize: '10.5px', padding: '3px 9px' }}
            onClick={() => setViewMode('rings')}
          >
            Rings
          </button>
        </div>
      </div>

      {/* Balanced Side-by-Side Content */}
      <div className="radial-breakdown-wrapper" onMouseLeave={() => setActiveIdx(null)}>
        {/* Left: Interactive Visual Meter */}
        <div className="donut-gauge-box">
          {viewMode === 'donut' ? (
            <svg viewBox="0 0 100 100" className="donut-svg-meter" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r={donutR}
                fill="none"
                stroke="rgba(94, 32, 4, 0.08)"
                strokeWidth="7.5"
              />

              {items.map((cat, idx) => {
                if (cat.percent <= 0) return null;
                const segLength = (cat.percent / 100) * availableLength;
                const dashArray = `${segLength} ${donutC - segLength}`;
                const currentOffset = -cumulativeOffset;
                cumulativeOffset += segLength + gapPx;
                const isDimmed = activeIdx !== null && activeIdx !== idx;
                const isHot = activeIdx === idx;

                return (
                  <circle
                    key={cat.name}
                    cx="50"
                    cy="50"
                    r={donutR}
                    fill="none"
                    stroke={cat.color}
                    strokeWidth={isHot ? '9.5' : '7.5'}
                    strokeDasharray={dashArray}
                    strokeDashoffset={currentOffset}
                    strokeLinecap="round"
                    opacity={isDimmed ? 0.32 : 1}
                    style={{
                      cursor: 'pointer',
                      transition: 'stroke-dasharray 0.45s ease, stroke-dashoffset 0.45s ease, stroke-width 0.18s ease, opacity 0.18s ease',
                    }}
                    onMouseEnter={() => setActiveIdx(idx)}
                  />
                );
              })}
            </svg>
          ) : (
            <svg viewBox="0 0 100 100" className="donut-svg-meter" aria-hidden="true">
              {items.map((_, idx) => (
                <circle
                  key={`track-${idx}`}
                  cx="50"
                  cy="50"
                  r={radii[idx] ?? 24}
                  fill="none"
                  stroke="rgba(94, 32, 4, 0.08)"
                  strokeWidth={strokeW}
                />
              ))}

              {items.map((cat, idx) => {
                if (cat.percent <= 0) return null;
                const r = radii[idx] ?? 24;
                const c = ringCircumferences[idx] ?? 2 * Math.PI * r;
                const offset = c * (1 - Math.min(1, cat.percent / 100));
                const isDimmed = activeIdx !== null && activeIdx !== idx;

                return (
                  <circle
                    key={cat.name}
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke={cat.color}
                    strokeWidth={activeIdx === idx ? strokeW + 1.2 : strokeW}
                    strokeDasharray={c}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    opacity={isDimmed ? 0.3 : 1}
                    style={{
                      cursor: 'pointer',
                      transition: 'stroke-dashoffset 0.55s ease, stroke-width 0.18s ease, opacity 0.18s ease',
                    }}
                    onMouseEnter={() => setActiveIdx(idx)}
                  />
                );
              })}
            </svg>
          )}

          {/* Centered KPI Readout (updates dynamically on row/arc hover or focus) */}
          <div className="donut-center-kpi">
            <span className="donut-center-label">
              {focusedItem ? `${focusedItem.percent}% Share` : 'Outflow'}
            </span>
            <span className="donut-center-val">
              {formatSmartInr(focusedItem ? focusedItem.rawAmount : totalExpense)}
            </span>
            <span
              className="donut-center-trend"
              style={{
                color: focusedItem ? focusedItem.color : totalExpense > 0 ? 'var(--color-brand-terracotta)' : 'var(--text-muted)',
              }}
            >
              {focusedItem
                ? focusedItem.name.split(' ')[0]
                : period === 'Today'
                  ? 'Today'
                  : period === 'Week'
                    ? '7 Days'
                    : 'Month'}
            </span>
          </div>
        </div>

        {/* Right: Interactive Category Ledger Rows */}
        <div className="radial-meta-box">
          {items.map((cat, idx) => {
            const isActive = activeIdx === idx;
            return (
              <button
                key={cat.name}
                type="button"
                className={`radial-item-card is-interactive${isActive ? ' is-highlighted' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                onBlur={() => setActiveIdx(null)}
                aria-label={`${cat.name}: ${formatSmartInr(cat.rawAmount)}, ${cat.percent}%`}
              >
                <div className="radial-item-header">
                  <div className="radial-item-label">
                    <span className="radial-dot" style={{ background: cat.color }} aria-hidden="true" />
                    <span className="radial-item-name" title={cat.name}>{cat.name}</span>
                  </div>
                  <span className="radial-item-amount">{formatSmartInr(cat.rawAmount)}</span>
                </div>

                <div className="radial-item-sub">
                  <div className="radial-progress-track">
                    <div
                      className="radial-progress-bar"
                      style={{ width: `${cat.percent}%`, background: cat.color }}
                    />
                  </div>
                  <span className="radial-item-pct">{cat.percent}%</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {totalExpense === 0 && (
        <div className="dash-quiet-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <span>No spending recorded in this window yet.</span>
          {period !== 'Month' ? (
            <button
              type="button"
              className="btn-ghost dash-inline-link"
              onClick={() => setPeriod('Month')}
            >
              Check Month →
            </button>
          ) : onOpenProcurement ? (
            <button
              type="button"
              className="btn-ghost dash-inline-link"
              onClick={onOpenProcurement}
            >
              Open Buying →
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
});
