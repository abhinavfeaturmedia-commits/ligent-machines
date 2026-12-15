// Expense & Vertical Breakdown Widget
// Apple Wallet / macOS Storage inspired Donut & Activity Ring Hub with dual-column balanced layout

import React, { useState, useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { industrialStore } from '../services/store';

export const ExpenseRings: React.FC = () => {
  const [period, setPeriod] = useState<'Today' | 'Week' | 'Month'>('Month');
  const [viewMode, setViewMode] = useState<'donut' | 'rings'>('donut');
  const [expenseData, setExpenseData] = useState(() => industrialStore.getDynamicExpenseBreakdown('Month'));

  useEffect(() => {
    setExpenseData(industrialStore.getDynamicExpenseBreakdown(period));
  }, [period]);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setExpenseData(industrialStore.getDynamicExpenseBreakdown(period));
    });
    return unsub;
  }, [period]);

  const categories = expenseData.categories;
  const palette = ['#5e2004', '#fd6702', '#fda204'];

  // Donut geometry (Radius 39, Circumference = 245.04)
  const donutR = 39;
  const donutC = 2 * Math.PI * donutR;
  const totalPercentActive = categories.filter(c => c.percent > 0).length;
  const gapPx = totalPercentActive > 1 ? 2.5 : 0; // micro gap only when multiple segments exist
  const availableLength = donutC - totalPercentActive * gapPx;

  // Concentric Rings geometry (Expanded radii: 44, 36.5, 29 with 4.5px stroke for 79px+ clear aperture)
  const radii = [44, 36.5, 29];
  const ringCircumferences = radii.map(r => 2 * Math.PI * r);

  let cumulativeOffset = 0;

  return (
    <article className="bento-card col-5 radial-breakdown-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: '14px', minInlineSize: 0 }}>
      {/* Header */}
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">Where Money Is Spent</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {expenseData.scopeLabel} · Breakdown by main work costs
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Subtle View Switcher */}
          <div className="segmented-control" style={{ padding: '2px' }}>
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'donut' ? 'active' : ''}`}
              aria-pressed={viewMode === 'donut'}
              style={{ fontSize: '10.5px', padding: '3px 9px' }}
              onClick={() => setViewMode('donut')}
              title="Segmented Donut Share"
            >
              Donut
            </button>
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'rings' ? 'active' : ''}`}
              aria-pressed={viewMode === 'rings'}
              style={{ fontSize: '10.5px', padding: '3px 9px' }}
              onClick={() => setViewMode('rings')}
              title="Activity Rings"
            >
              Rings
            </button>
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
      </div>

      {/* Balanced Side-by-Side Content */}
      <div className="radial-breakdown-wrapper">
        {/* Left: Interactive Visual Meter */}
        <div className="donut-gauge-box">
          {viewMode === 'donut' ? (
            /* Apple Proportional Donut Gauge */
            <svg viewBox="0 0 100 100" className="donut-svg-meter" aria-hidden="true">
              {/* Background Track Ring */}
              <circle
                cx="50"
                cy="50"
                r={donutR}
                fill="none"
                stroke="rgba(94, 32, 4, 0.08)"
                strokeWidth="7"
              />

              {/* Segmented Proportional Arcs (skip 0% segments so round caps never draw a phantom dot) */}
              {categories.map((cat, idx) => {
                if (cat.percent <= 0) return null;
                const segLength = (cat.percent / 100) * availableLength;
                const dashArray = `${segLength} ${donutC - segLength}`;
                const currentOffset = -cumulativeOffset;
                cumulativeOffset += segLength + gapPx;
                const strokeColor = palette[idx % palette.length];

                return (
                  <circle
                    key={cat.name}
                    cx="50"
                    cy="50"
                    r={donutR}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="7"
                    strokeDasharray={dashArray}
                    strokeDashoffset={currentOffset}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dasharray 0.5s ease, stroke-dashoffset 0.5s ease' }}
                  />
                );
              })}
            </svg>
          ) : (
            /* Apple Activity Concentric Rings with expanded inner clearance */
            <svg viewBox="0 0 100 100" className="donut-svg-meter" aria-hidden="true">
              {/* Background Tracks */}
              {radii.map((r, idx) => (
                <circle 
                  key={`track-${idx}`} 
                  cx="50" 
                  cy="50" 
                  r={r} 
                  fill="none" 
                  stroke="rgba(94, 32, 4, 0.08)" 
                  strokeWidth="4.5" 
                />
              ))}

              {/* Active Concentric Arcs */}
              {categories.map((cat, idx) => {
                if (cat.percent <= 0) return null;
                const r = radii[idx];
                const c = ringCircumferences[idx];
                const offset = c * (1 - Math.min(1, cat.percent / 100));
                const strokeColor = palette[idx % palette.length];

                return (
                  <circle
                    key={cat.name}
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="4.5"
                    strokeDasharray={c}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 0.6s ease' }}
                  />
                );
              })}
            </svg>
          )}

          {/* Centered KPI Telemetry Inside Donut / Rings */}
          <div className="donut-center-kpi">
            <span className="donut-center-label">Outflow</span>
            <span className="donut-center-val">
              {expenseData.totalExpense === 0
                ? '₹0'
                : expenseData.totalExpense >= 100000
                  ? `₹${(expenseData.totalExpense / 100000).toFixed(1)}L`
                  : `₹${Math.round(expenseData.totalExpense).toLocaleString('en-IN')}`}
            </span>
            <span
              className="donut-center-trend"
              style={{ color: expenseData.totalExpense > 0 ? 'var(--color-brand-terracotta)' : 'var(--text-muted)' }}
            >
              <span>{period === 'Today' ? 'Today' : period === 'Week' ? '7 Days' : 'Month'}</span>
            </span>
          </div>
        </div>

        {/* Right: Category Ledger Cards with 2-tier layout */}
        <div className="radial-meta-box">
          {categories.map((cat, idx) => {
            const color = palette[idx % palette.length];
            // Format amount safely without double ₹ prefix
            const formattedAmount = cat.amount.startsWith('₹') ? cat.amount : `₹${cat.amount}`;

            return (
              <div key={cat.name} className="radial-item-card">
                {/* Row 1: Category Name and Amount */}
                <div className="radial-item-header">
                  <div className="radial-item-label">
                    <span className="radial-dot" style={{ background: color }} />
                    <span className="radial-item-name" title={cat.name}>{cat.name}</span>
                  </div>
                  <span className="radial-item-amount">{formattedAmount}</span>
                </div>

                {/* Row 2: Progress Track and Percentage */}
                <div className="radial-item-sub">
                  <div className="radial-progress-track">
                    <div
                      className="radial-progress-bar"
                      style={{ width: `${cat.percent}%`, background: color }}
                    />
                  </div>
                  <span className="radial-item-pct">{cat.percent}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
};

