// Cashflow & Revenue Multi-Curve Area Chart
// Apple Health / Financial style smooth spline area chart with interactive tooltip and tabular figures

import React, { useState, useEffect } from 'react';
import { industrialStore } from '../services/store';

interface DataPoint {
  day: string;
  income: number;
  expense: number;
  note: string;
}

export const CashflowChart: React.FC = () => {
  const [activePeriod, setActivePeriod] = useState<'7d' | '30d' | 'fy'>('7d');
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [cashflowData, setCashflowData] = useState(() => industrialStore.getDynamicCashflow('7d'));

  // Reactive data fetching on period change and store updates (including division filter)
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

  // SVG dimensions
  const width = 640;
  const height = 230;
  const paddingLeft = 44; // Room for Y-axis currency scale labels
  const paddingRight = 24;
  const paddingY = 28;
  const graphWidth = width - paddingLeft - paddingRight;
  const graphHeight = height - paddingY * 2;

  // Adaptive dynamic Y-scale
  const maxVal = Math.max(...points.map(p => Math.max(p.income, p.expense)));
  const step = activePeriod === 'fy' ? 3000 : activePeriod === '30d' ? 1000 : 500;
  const maxY = Math.max(step * 4, Math.ceil((maxVal * 1.15) / step) * step);
  const gridLevels = [step, step * 2, step * 3, maxY];

  // Helper to map coordinates
  const getX = (index: number) => paddingLeft + (index / (points.length - 1)) * graphWidth;
  const getY = (val: number) => height - paddingY - (val / maxY) * graphHeight;

  // Generate cubic bezier smooth spline path
  const makeSmoothPath = (getDataVal: (p: DataPoint) => number) => {
    return points.reduce((acc, point, i, arr) => {
      const x = getX(i);
      const y = getY(getDataVal(point));
      if (i === 0) return `M ${x},${y}`;
      const prevX = getX(i - 1);
      const prevY = getY(getDataVal(arr[i - 1]));
      const controlX1 = prevX + (x - prevX) / 2;
      const controlX2 = prevX + (x - prevX) / 2;
      return `${acc} C ${controlX1},${prevY} ${controlX2},${y} ${x},${y}`;
    }, '');
  };

  const incomeLine = makeSmoothPath(p => p.income);
  const expenseLine = makeSmoothPath(p => p.expense);

  // Close area under income curve
  const incomeArea = `${incomeLine} L ${getX(points.length - 1)},${height - paddingY} L ${getX(0)},${height - paddingY} Z`;

  // Format currency scale benchmark label
  const formatGridLabel = (val: number) => {
    const lakhs = val / 100;
    if (lakhs >= 100) return `₹${(lakhs / 100).toFixed(1)}Cr`;
    return `₹${Math.round(lakhs)}L`;
  };

  // Find peak income milestone point
  const peakPoint = points.reduce((prev, curr) => (curr.income > prev.income ? curr : prev), points[0]);
  const hoveredPoint = hoverIndex !== null ? points[hoverIndex] : null;

  return (
    <article className="bento-card col-7" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minInlineSize: 0 }}>
      {/* Header Row */}
      <div className="card-header-row" style={{ marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', minInlineSize: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 className="card-title">Money In vs. Money Out</h2>
            <span className="status-pill info" style={{ fontSize: '10px' }}>{cashflowData.scopeLabel}</span>
            <div className="cashflow-peak-pill" title="Highest inflow in this period">
              <span className="peak-dot" />
              <span>Peak: {formatGridLabel(peakPoint.income)} ({peakPoint.day})</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '3px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Cash Balance (In Minus Out)</span>
            <span style={{ fontFamily: 'var(--font-family-number)', fontFeatureSettings: '"tnum" 1', fontSize: '18px', fontWeight: 700, color: 'var(--color-primary-dark)', letterSpacing: '-0.02em' }}>
              ₹{cashflowData.totalBalance.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Legend dots */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#fd6702' }} />
              Income
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#5e2004' }} />
              Expense
            </span>
          </div>

          {/* Apple Glass Segmented Period Control */}
          <div className="segmented-control" style={{ padding: '2px' }}>
            <button
              type="button"
              className={`segmented-pill ${activePeriod === '7d' ? 'active' : ''}`}
              style={{ fontSize: '10px', padding: '3px 9px' }}
              onClick={() => setActivePeriod('7d')}
              title="Last 7 Days"
            >
              7D
            </button>
            <button
              type="button"
              className={`segmented-pill ${activePeriod === '30d' ? 'active' : ''}`}
              style={{ fontSize: '10px', padding: '3px 9px' }}
              onClick={() => setActivePeriod('30d')}
              title="This Month (4 Weeks)"
            >
              30D
            </button>
            <button
              type="button"
              className={`segmented-pill ${activePeriod === 'fy' ? 'active' : ''}`}
              style={{ fontSize: '10px', padding: '3px 9px' }}
              onClick={() => setActivePeriod('fy')}
              title="FY 2026-27 (4 Quarters)"
            >
              FY
            </button>
          </div>
        </div>
      </div>

      {/* Interactive SVG Spline Area Chart */}
      <div 
        style={{ position: 'relative', width: '100%', marginTop: 'auto' }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <svg
          key={`chart-svg-${activePeriod}`}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Cashflow and revenue chart for ${activePeriod.toUpperCase()}`}
          style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        >
          <defs>
            {/* Luminous Ligent Flame Area Gradient */}
            <linearGradient id="appleIncomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fd6702" stopOpacity="0.24" />
              <stop offset="80%" stopColor="#fda204" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#fd6702" stopOpacity="0.00" />
            </linearGradient>
            <filter id="appleShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.08" />
            </filter>
          </defs>

          {/* Y-Axis Horizontal Grid Lines and Benchmarks */}
          {gridLevels.map((level) => {
            const y = getY(level);
            return (
              <g key={`grid-${level}`}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="rgba(15, 23, 42, 0.05)"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fontFamily="var(--font-family-number)"
                  fontWeight="500"
                  fill="var(--text-tertiary)"
                >
                  {formatGridLabel(level)}
                </text>
              </g>
            );
          })}

          {/* Animated Shaded Emerald Area */}
          <path
            key={`area-${activePeriod}`}
            d={incomeArea}
            fill="url(#appleIncomeGrad)"
            className="chart-animated-area"
          />

          {/* Animated Expense Curve (Deep Mahogany) */}
          <path
            key={`expense-${activePeriod}`}
            d={expenseLine}
            fill="none"
            stroke="#5e2004"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="chart-animated-stroke"
          />

          {/* Animated Income Curve (Ligent Flame Orange) */}
          <path
            key={`income-${activePeriod}`}
            d={incomeLine}
            fill="none"
            stroke="#fd6702"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="chart-animated-stroke"
          />

          {/* Magnetic Vertical Tracking Indicator & Glowing Halos */}
          {hoverIndex !== null && (
            <g style={{ transition: 'all 0.12s ease-out' }}>
              {/* Vertical Guide Line */}
              <line
                x1={getX(hoverIndex)}
                y1={paddingY}
                x2={getX(hoverIndex)}
                y2={height - paddingY}
                stroke="rgba(94, 32, 4, 0.22)"
                strokeDasharray="3 3"
              />
              {/* Income Magnetic Halo & Dot */}
              <circle
                cx={getX(hoverIndex)}
                cy={getY(points[hoverIndex].income)}
                r="9"
                fill="rgba(253, 103, 2, 0.24)"
                className="chart-halo-pulse"
              />
              <circle
                cx={getX(hoverIndex)}
                cy={getY(points[hoverIndex].income)}
                r="4.5"
                fill="#fd6702"
                stroke="#ffffff"
                strokeWidth="2"
              />
              {/* Expense Magnetic Halo & Dot */}
              <circle
                cx={getX(hoverIndex)}
                cy={getY(points[hoverIndex].expense)}
                r="9"
                fill="rgba(94, 32, 4, 0.15)"
              />
              <circle
                cx={getX(hoverIndex)}
                cy={getY(points[hoverIndex].expense)}
                r="4.5"
                fill="#5e2004"
                stroke="#ffffff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* X Axis Time Labels (Days / Weeks / Quarters) */}
          {points.map((p, i) => (
            <text
              key={`label-${p.day}`}
              x={getX(i)}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fontFamily="var(--font-family-number)"
              fontWeight={hoverIndex === i ? '700' : '500'}
              fill={hoverIndex === i ? 'var(--text-primary)' : 'var(--text-tertiary)'}
              style={{ cursor: 'pointer', transition: 'fill 0.15s ease' }}
              onMouseEnter={() => setHoverIndex(i)}
              onClick={() => setHoverIndex(i)}
            >
              {p.day}
            </text>
          ))}

          {/* Full-Height Transparent Interactive Hover Columns */}
          {points.map((p, i) => {
            const deltaX = graphWidth / (points.length - 1);
            const xPos = i === 0 ? 0 : getX(i) - deltaX / 2;
            const sliceWidth = i === 0 || i === points.length - 1 ? paddingLeft + deltaX / 2 : deltaX;
            return (
              <rect
                key={`hit-${p.day}`}
                x={xPos}
                y={0}
                width={sliceWidth}
                height={height}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIndex(i)}
                onTouchStart={() => setHoverIndex(i)}
              />
            );
          })}
        </svg>

        {/* Floating Apple Porcelain Glassmorphism Tooltip */}
        {hoveredPoint && hoverIndex !== null && (
          <div
            style={{
              position: 'absolute',
              top: '8px',
              left: `${(getX(hoverIndex) / width) * 100}%`,
              transform:
                hoverIndex <= 1
                  ? 'translateX(-12%)'
                  : hoverIndex >= points.length - 2
                  ? 'translateX(-88%)'
                  : 'translateX(-50%)',
              background: 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(15, 23, 42, 0.08)',
              borderRadius: 'var(--radius-sm)',
              boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.12)',
              padding: '9px 13px',
              pointerEvents: 'none',
              zIndex: 10,
              minWidth: '165px',
              animation: 'fadeIn 0.15s ease-out',
              transition: 'left 0.12s ease-out, transform 0.12s ease-out'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '5px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {hoveredPoint.day}
              </span>
              <span style={{ 
                fontFamily: 'var(--font-family-number)',
                fontSize: '9.5px', 
                fontWeight: 600, 
                color: hoveredPoint.income >= hoveredPoint.expense ? '#059669' : '#e11d48',
                background: hoveredPoint.income >= hoveredPoint.expense ? 'rgba(5, 150, 105, 0.08)' : 'rgba(225, 29, 72, 0.08)',
                padding: '1.5px 6px',
                borderRadius: '4px'
              }}>
                Net {hoveredPoint.income >= hoveredPoint.expense ? '+' : ''}₹{((hoveredPoint.income - hoveredPoint.expense) / 100).toFixed(2)}L
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fd6702' }} />
                  Income:
                </span>
                <span style={{ fontWeight: 600, color: '#c2410c', fontFamily: 'var(--font-family-number)' }}>
                  ₹{(hoveredPoint.income / 100).toFixed(2)} Lakh
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#5e2004' }} />
                  Expense:
                </span>
                <span style={{ fontWeight: 600, color: '#5e2004', fontFamily: 'var(--font-family-number)' }}>
                  ₹{(hoveredPoint.expense / 100).toFixed(2)} Lakh
                </span>
              </div>
            </div>
            <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '5px', borderTop: '1px solid #f1f5f9', paddingTop: '4px', lineHeight: 1.35 }}>
              {hoveredPoint.note}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};

