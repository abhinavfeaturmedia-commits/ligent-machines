// Cashflow & Revenue Multi-Curve Area / Paired Column Chart
// Smooth spline or standing columns toggle, Inflow/Outflow/Net pills, keyboard tooltips, smart empty hint

import React, { useState, useEffect, useMemo } from 'react';
import { industrialStore } from '../services/store';
import { formatAxisInr, formatSmartInr } from './dashboards/dashboardFormat';

interface DataPoint {
  day: string;
  income: number;
  expense: number;
  note: string;
}

export interface CashflowChartProps {
  period?: '7d' | '30d' | 'fy';
  onPeriodChange?: (period: '7d' | '30d' | 'fy') => void;
  onQuickAction?: (target: 'invoices' | 'sales') => void;
}

export const CashflowChart: React.FC<CashflowChartProps> = React.memo(({
  period: controlledPeriod,
  onPeriodChange,
  onQuickAction,
}) => {
  const [internalPeriod, setInternalPeriod] = useState<'7d' | '30d' | 'fy'>('7d');
  const activePeriod = controlledPeriod ?? internalPeriod;
  const [chartMode, setChartMode] = useState<'curves' | 'bars'>('curves');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [cashflowData, setCashflowData] = useState(() => industrialStore.getDynamicCashflow(activePeriod));

  const setActivePeriod = (next: '7d' | '30d' | 'fy') => {
    if (onPeriodChange) onPeriodChange(next);
    if (controlledPeriod === undefined) setInternalPeriod(next);
  };

  useEffect(() => {
    setCashflowData(industrialStore.getDynamicCashflow(activePeriod));
    setHoverIndex(null);
  }, [activePeriod]);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setCashflowData(industrialStore.getDynamicCashflow(activePeriod));
    });
    return unsub;
  }, [activePeriod]);

  const points: DataPoint[] = cashflowData.points;

  // Window totals (points are in ₹ Thousands from store.getDynamicCashflow)
  const windowInflowRupees = useMemo(
    () => points.reduce((s, p) => s + p.income, 0) * 1000,
    [points]
  );
  const windowOutflowRupees = useMemo(
    () => points.reduce((s, p) => s + p.expense, 0) * 1000,
    [points]
  );
  const windowNetRupees = windowInflowRupees - windowOutflowRupees;

  const hasCashflowActivity = points.some(p => p.income > 0 || p.expense > 0);

  // Suggest another timeframe when this window is empty but another window has real data
  const fallbackPeriodWithData = useMemo(() => {
    if (hasCashflowActivity) return null;
    const candidates: Array<'30d' | 'fy'> = activePeriod === '7d' ? ['30d', 'fy'] : activePeriod === '30d' ? ['fy'] : [];
    for (const cand of candidates) {
      const data = industrialStore.getDynamicCashflow(cand);
      if (data.points.some(p => p.income > 0 || p.expense > 0)) {
        return cand;
      }
    }
    return null;
  }, [hasCashflowActivity, activePeriod, cashflowData]);

  // SVG dimensions & geometry
  const width = 640;
  const height = 224;
  const paddingLeft = 48;
  const paddingRight = 22;
  const paddingTop = 26;
  const paddingBottom = 30;
  const graphWidth = width - paddingLeft - paddingRight;
  const graphHeight = height - paddingTop - paddingBottom;
  const baseY = paddingTop + graphHeight;

  const {
    computedMaxY,
    gridLevels,
    getX,
    getY,
    incomeLine,
    expenseLine,
    incomeArea,
    peakPoint,
  } = useMemo(() => {
    const safePoints = points.length > 0 ? points : [{ day: '-', income: 0, expense: 0, note: '' }];
    const maxVal = Math.max(0, ...safePoints.map(p => Math.max(p.income, p.expense)));
    const niceMax = maxVal > 0 ? Math.max(50, Math.ceil((maxVal * 1.18) / 50) * 50) : 200;
    const levels = [niceMax * 0.25, niceMax * 0.5, niceMax * 0.75, niceMax];
    const denom = Math.max(1, safePoints.length - 1);

    const calcX = (index: number) =>
      chartMode === 'bars'
        ? paddingLeft + ((index + 0.5) / safePoints.length) * graphWidth
        : paddingLeft + (index / denom) * graphWidth;
    const calcY = (val: number) => baseY - (val / niceMax) * graphHeight;

    const makeSmoothPath = (getDataVal: (p: DataPoint) => number) =>
      safePoints.reduce((acc, point, i, arr) => {
        const x = calcX(i);
        const y = calcY(getDataVal(point));
        if (i === 0) return `M ${x},${y}`;
        const prevX = calcX(i - 1);
        const prevY = calcY(getDataVal(arr[i - 1]));
        const controlX = prevX + (x - prevX) / 2;
        return `${acc} C ${controlX},${prevY} ${controlX},${y} ${x},${y}`;
      }, '');

    const inLine = makeSmoothPath(p => p.income);
    const exLine = makeSmoothPath(p => p.expense);
    const inArea = `${inLine} L ${calcX(safePoints.length - 1)},${baseY} L ${calcX(0)},${baseY} Z`;
    const peak = safePoints.reduce((prev, curr) => (curr.income > prev.income ? curr : prev), safePoints[0]);

    return {
      computedMaxY: niceMax,
      gridLevels: levels,
      getX: calcX,
      getY: calcY,
      incomeLine: inLine,
      expenseLine: exLine,
      incomeArea: inArea,
      peakPoint: peak,
    };
  }, [points, chartMode, graphWidth, graphHeight, baseY]);

  const hoveredPoint = hoverIndex !== null ? points[hoverIndex] : null;
  const barSlotW = graphWidth / Math.max(1, points.length);
  const barW = Math.min(24, Math.max(10, barSlotW * 0.28));

  return (
    <article className="bento-card col-7 dash-chart-card">
      {/* Header Row */}
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', minInlineSize: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 className="card-title">Money In vs. Money Out</h2>
            {peakPoint && peakPoint.income > 0 && (
              <div className="cashflow-peak-pill" title="Highest inflow in this period">
                <span className="peak-dot" aria-hidden="true" />
                <span>Peak: {formatSmartInr(peakPoint.income * 1000)} ({peakPoint.day.split(' ')[0]})</span>
              </div>
            )}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {cashflowData.scopeLabel} · Overall cash balance:{' '}
            <strong style={{ fontFamily: 'var(--font-family-number)', color: 'var(--color-primary-dark)' }}>
              {formatSmartInr(cashflowData.totalBalance, { exactUnderLakh: true })}
            </strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Curves / Bars Switcher */}
          <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Cashflow chart style">
            <button
              type="button"
              className={`segmented-pill ${chartMode === 'curves' ? 'active' : ''}`}
              aria-pressed={chartMode === 'curves'}
              style={{ fontSize: '10.5px', padding: '3px 8px' }}
              onClick={() => setChartMode('curves')}
            >
              Curves
            </button>
            <button
              type="button"
              className={`segmented-pill ${chartMode === 'bars' ? 'active' : ''}`}
              aria-pressed={chartMode === 'bars'}
              style={{ fontSize: '10.5px', padding: '3px 8px' }}
              onClick={() => setChartMode('bars')}
            >
              Bars
            </button>
          </div>

          {/* Period Control */}
          <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Cashflow period">
            {([
              { id: '7d', label: '7D', title: 'Last 7 Days' },
              { id: '30d', label: '30D', title: 'This Month (4 Weeks)' },
              { id: 'fy', label: 'FY', title: 'Financial Year (4 Quarters)' },
            ] as const).map(opt => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-pill ${activePeriod === opt.id ? 'active' : ''}`}
                aria-pressed={activePeriod === opt.id}
                style={{ fontSize: '10.5px', padding: '3px 9px' }}
                onClick={() => setActivePeriod(opt.id)}
                title={opt.title}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compact Inflow / Outflow / Net Flow Window Summary */}
      <div className="dash-mini-metrics">
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">
            <span className="dash-dot" style={{ background: '#fd6702' }} aria-hidden="true" />
            Money In ({activePeriod.toUpperCase()})
          </span>
          <strong style={{ color: windowInflowRupees > 0 ? '#c2410c' : undefined }}>
            {formatSmartInr(windowInflowRupees)}
          </strong>
        </div>
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">
            <span className="dash-dot" style={{ background: '#5e2004' }} aria-hidden="true" />
            Money Out ({activePeriod.toUpperCase()})
          </span>
          <strong>{formatSmartInr(windowOutflowRupees)}</strong>
        </div>
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">
            <span
              className="dash-dot"
              style={{ background: windowNetRupees < 0 ? '#dc2626' : '#059669' }}
              aria-hidden="true"
            />
            Net Flow
          </span>
          <strong style={{ color: windowNetRupees < 0 ? '#b91c1c' : windowNetRupees > 0 ? '#047857' : undefined }}>
            {windowNetRupees > 0 ? '+' : ''}
            {formatSmartInr(windowNetRupees)}
          </strong>
        </div>
      </div>

      {/* Interactive SVG Chart */}
      <div
        className="dash-svg-stage"
        onMouseLeave={() => setHoverIndex(null)}
      >
        <svg
          key={`chart-svg-${activePeriod}-${chartMode}`}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Cashflow and revenue ${chartMode} chart for ${activePeriod.toUpperCase()}`}
          className="dash-svg-responsive"
        >
          <defs>
            <linearGradient id="appleIncomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fd6702" stopOpacity="0.24" />
              <stop offset="80%" stopColor="#fda204" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#fd6702" stopOpacity="0.00" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {gridLevels.map((level, idx) => {
            const y = getY(level);
            return (
              <g key={`grid-${idx}`}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke={hasCashflowActivity ? 'rgba(94, 32, 4, 0.065)' : 'rgba(94, 32, 4, 0.045)'}
                  strokeDasharray="4 4"
                />
                {hasCashflowActivity && (
                  <text
                    x={paddingLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fontFamily="var(--font-family-number)"
                    fontWeight="500"
                    fill="var(--text-light)"
                  >
                    {formatAxisInr(level * 1000)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Baseline axis */}
          <line
            x1={paddingLeft}
            y1={baseY}
            x2={width - paddingRight}
            y2={baseY}
            stroke={hasCashflowActivity ? 'rgba(94, 32, 4, 0.2)' : 'rgba(94, 32, 4, 0.14)'}
            strokeWidth="1.25"
            strokeDasharray={hasCashflowActivity ? undefined : '4 4'}
          />

          {hasCashflowActivity && chartMode === 'curves' && (
            <>
              <path
                d={incomeArea}
                fill="url(#appleIncomeGrad)"
                className="chart-animated-area"
              />
              <path
                d={expenseLine}
                fill="none"
                stroke="#5e2004"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="chart-animated-stroke"
              />
              <path
                d={incomeLine}
                fill="none"
                stroke="#fd6702"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="chart-animated-stroke"
              />
            </>
          )}

          {hasCashflowActivity && chartMode === 'bars' && points.map((p, i) => {
            const cx = getX(i);
            const inH = p.income > 0 ? Math.max(6, (p.income / computedMaxY) * graphHeight) : 0;
            const exH = p.expense > 0 ? Math.max(6, (p.expense / computedMaxY) * graphHeight) : 0;
            return (
              <g key={`bars-${p.day}`}>
                {inH > 0 ? (
                  <rect x={cx - barW - 2} y={baseY - inH} width={barW} height={inH} rx="5" fill="#fd6702" />
                ) : (
                  <rect x={cx - barW - 2} y={baseY - 4} width={barW} height={4} rx="2" fill="rgba(253, 103, 2, 0.16)" />
                )}
                {exH > 0 ? (
                  <rect x={cx + 2} y={baseY - exH} width={barW} height={exH} rx="5" fill="#5e2004" />
                ) : (
                  <rect x={cx + 2} y={baseY - 4} width={barW} height={4} rx="2" fill="rgba(94, 32, 4, 0.12)" />
                )}
              </g>
            );
          })}

          {/* Hover Crosshair & Highlight Dots */}
          {hasCashflowActivity && hoverIndex !== null && (
            <g>
              <line
                x1={getX(hoverIndex)}
                y1={paddingTop}
                x2={getX(hoverIndex)}
                y2={baseY}
                stroke="rgba(94, 32, 4, 0.22)"
                strokeDasharray="3 3"
              />
              {chartMode === 'curves' && (
                <>
                  <circle cx={getX(hoverIndex)} cy={getY(points[hoverIndex].income)} r="8.5" fill="rgba(253, 103, 2, 0.22)" className="chart-halo-pulse" />
                  <circle cx={getX(hoverIndex)} cy={getY(points[hoverIndex].income)} r="4.5" fill="#fd6702" stroke="#ffffff" strokeWidth="2" />
                  <circle cx={getX(hoverIndex)} cy={getY(points[hoverIndex].expense)} r="8.5" fill="rgba(94, 32, 4, 0.14)" />
                  <circle cx={getX(hoverIndex)} cy={getY(points[hoverIndex].expense)} r="4.5" fill="#5e2004" stroke="#ffffff" strokeWidth="2" />
                </>
              )}
            </g>
          )}

          {/* X Axis Labels & Accessible Interactive Hit Targets */}
          {points.map((p, i) => {
            const x = getX(i);
            const sliceWidth = chartMode === 'bars' ? barSlotW : graphWidth / Math.max(1, points.length - 1);
            const xPos = chartMode === 'bars' ? paddingLeft + i * barSlotW : i === 0 ? 0 : x - sliceWidth / 2;
            const hitW = chartMode === 'bars' ? sliceWidth : i === 0 || i === points.length - 1 ? paddingLeft + sliceWidth / 2 : sliceWidth;

            return (
              <g
                key={`slot-${p.day}`}
                tabIndex={hasCashflowActivity ? 0 : -1}
                role="img"
                aria-label={`${p.day}: Money in ${formatSmartInr(p.income * 1000)}, Money out ${formatSmartInr(p.expense * 1000)}`}
                onMouseEnter={() => setHoverIndex(i)}
                onFocus={() => setHoverIndex(i)}
                onBlur={() => setHoverIndex(null)}
                onClick={() => setHoverIndex(i)}
                onTouchStart={() => setHoverIndex(i)}
                style={{ cursor: hasCashflowActivity ? 'pointer' : 'default', outline: 'none' }}
              >
                <rect x={xPos} y={0} width={hitW} height={height} fill="transparent" />
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="var(--font-family-number)"
                  fontWeight={hoverIndex === i ? '700' : '500'}
                  fill={hoverIndex === i ? 'var(--color-primary-dark)' : 'var(--text-tertiary)'}
                >
                  {p.day.split(' ')[0]}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Smart Empty State Overlay */}
        {!hasCashflowActivity && (
          <div className="dash-empty-overlay">
            <div className="dash-empty-pill">
              <div>
                <strong>No money movement in {activePeriod.toUpperCase()} window</strong>
                <span>
                  {fallbackPeriodWithData
                    ? `There is real activity recorded in the ${fallbackPeriodWithData.toUpperCase()} view.`
                    : 'Curves and bars fill automatically as customer bills are collected and supplier POs post.'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                {fallbackPeriodWithData && (
                  <button
                    type="button"
                    className="btn-secondary dash-empty-cta"
                    onClick={() => setActivePeriod(fallbackPeriodWithData)}
                  >
                    See {fallbackPeriodWithData.toUpperCase()} View →
                  </button>
                )}
                {!fallbackPeriodWithData && onQuickAction && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary dash-empty-cta"
                      onClick={() => onQuickAction('invoices')}
                    >
                      Customer Bills
                    </button>
                    <button
                      type="button"
                      className="btn-ghost dash-inline-link"
                      onClick={() => onQuickAction('sales')}
                    >
                      Open Sales →
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Frosted Glass Tooltip */}
        {hasCashflowActivity && hoveredPoint && hoverIndex !== null && (
          <div
            className="dash-floating-tooltip"
            role="status"
            aria-live="polite"
            style={{
              insetInlineStart: `${(getX(hoverIndex) / width) * 100}%`,
              transform:
                hoverIndex <= 1
                  ? 'translateX(-10%)'
                  : hoverIndex >= points.length - 2
                    ? 'translateX(-90%)'
                    : 'translateX(-50%)',
            }}
          >
            <div className="dash-tooltip-head">
              <strong>{hoveredPoint.day}</strong>
              <span
                className="dash-tooltip-badge"
                style={{
                  color: hoveredPoint.income >= hoveredPoint.expense ? '#047857' : '#b91c1c',
                  background: hoveredPoint.income >= hoveredPoint.expense ? 'rgba(5, 150, 105, 0.1)' : 'rgba(220, 38, 38, 0.1)',
                }}
              >
                Net {hoveredPoint.income >= hoveredPoint.expense ? '+' : ''}
                {formatSmartInr((hoveredPoint.income - hoveredPoint.expense) * 1000)}
              </span>
            </div>
            <div className="dash-tooltip-row">
              <span><i style={{ background: '#fd6702' }} /> Income</span>
              <strong style={{ color: '#c2410c' }}>{formatSmartInr(hoveredPoint.income * 1000)}</strong>
            </div>
            <div className="dash-tooltip-row">
              <span><i style={{ background: '#5e2004' }} /> Expense</span>
              <strong style={{ color: '#5e2004' }}>{formatSmartInr(hoveredPoint.expense * 1000)}</strong>
            </div>
            {hoveredPoint.note && (
              <div className="dash-tooltip-note">{hoveredPoint.note}</div>
            )}
          </div>
        )}
      </div>
    </article>
  );
});
