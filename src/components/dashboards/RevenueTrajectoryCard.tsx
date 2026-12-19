import React, { useMemo, useState } from 'react';
import { ArrowRight, Receipt, TrendingUp } from 'lucide-react';
import { ReceivablesAging, TrajectoryPoint } from '../../types';
import { formatLakhsShort, formatSmartInr, pluralize } from './dashboardFormat';

interface RevenueTrajectoryCardProps {
  trajectory: TrajectoryPoint[];
  receivablesAging: ReceivablesAging;
  targetMargin: number;
  scopeLabel: string;
  onOpenAnalytics: () => void;
  onOpenInvoices: (statusFilter?: string) => void;
  onOpenSales: () => void;
}

export const RevenueTrajectoryCard: React.FC<RevenueTrajectoryCardProps> = React.memo(({
  trajectory,
  receivablesAging,
  targetMargin,
  scopeLabel,
  onOpenAnalytics,
  onOpenInvoices,
  onOpenSales,
}) => {
  const [viewMode, setViewMode] = useState<'forecast' | 'aging'>('forecast');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 640;
  const height = 216;
  const padL = 48;
  const padR = 22;
  const padT = 24;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const hasTrajectoryActivity = useMemo(
    () => trajectory.some(p => p.actualRevenue > 0 || p.forecastRevenue > 0 || p.netProfit !== 0),
    [trajectory]
  );
  const totalActualLakhs = useMemo(
    () => trajectory.reduce((s, p) => s + p.actualRevenue, 0),
    [trajectory]
  );
  const totalForecastLakhs = useMemo(
    () => trajectory.reduce((s, p) => s + p.forecastRevenue, 0),
    [trajectory]
  );

  const {
    maxY,
    yTicks,
    getX,
    getY,
    actualPath,
    forecastPath,
    forecastArea,
    actualArea,
    profitPath,
  } = useMemo(() => {
    const safePts = trajectory.length > 0
      ? trajectory
      : [{ periodLabel: '-', actualRevenue: 0, forecastRevenue: 0, netProfit: 0, targetMargin }];
    const peak = Math.max(
      0,
      ...safePts.map(p => Math.max(p.actualRevenue, p.forecastRevenue, Math.max(0, p.netProfit)))
    );
    const niceMax = peak > 0 ? Math.max(0.5, peak * 1.22) : 1;
    const ticks = [0, 0.33, 0.66, 1].map(t => t * niceMax);
    const denom = Math.max(1, safePts.length - 1);

    const calcX = (idx: number) => padL + (idx / denom) * plotW;
    const calcY = (val: number) => padT + plotH - (Math.max(0, val) / niceMax) * plotH;

    const makeSpline = (selector: (p: TrajectoryPoint) => number) =>
      safePts.reduce((acc, pt, i, arr) => {
        const x = calcX(i);
        const y = calcY(selector(pt));
        if (i === 0) return `M ${x},${y}`;
        const prevX = calcX(i - 1);
        const prevY = calcY(selector(arr[i - 1]));
        const cx = prevX + (x - prevX) / 2;
        return `${acc} C ${cx},${prevY} ${cx},${y} ${x},${y}`;
      }, '');

    const actLine = makeSpline(p => p.actualRevenue);
    const fcLine = makeSpline(p => p.forecastRevenue);
    const profLine = makeSpline(p => Math.max(0, p.netProfit));
    const baseY = padT + plotH;

    return {
      maxY: niceMax,
      yTicks: ticks,
      getX: calcX,
      getY: calcY,
      actualPath: actLine,
      forecastPath: fcLine,
      actualArea: `${actLine} L ${calcX(safePts.length - 1)},${baseY} L ${calcX(0)},${baseY} Z`,
      forecastArea: `${fcLine} L ${calcX(safePts.length - 1)},${baseY} L ${calcX(0)},${baseY} Z`,
      profitPath: profLine,
    };
  }, [trajectory, targetMargin, plotW, plotH]);

  const hoveredPoint = hoverIdx !== null && viewMode === 'forecast' ? trajectory[hoverIdx] : null;

  const agingBuckets = [
    {
      id: '0-30',
      label: '0–30 Days',
      sublabel: 'Current / Recent',
      value: receivablesAging.currentUnder30Days,
      color: '#059669',
      filter: 'sent',
    },
    {
      id: '31-60',
      label: '31–60 Days',
      sublabel: 'Follow up soon',
      value: receivablesAging.aging31To60Days,
      color: '#d97706',
      filter: 'overdue',
    },
    {
      id: '60+',
      label: '60+ Days',
      sublabel: 'Urgent collection',
      value: receivablesAging.overdue60PlusDays,
      color: '#dc2626',
      filter: 'overdue',
    },
  ];
  const agingMax = Math.max(1, ...agingBuckets.map(b => b.value));

  return (
    <article className="bento-card col-7 dash-chart-card">
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ minInlineSize: 0 }}>
          <h2 className="card-title">
            {viewMode === 'forecast' ? '6-Month Revenue & Quote Outlook' : 'Unpaid Bills by Age'}
          </h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {viewMode === 'forecast'
              ? `${scopeLabel} · Actual billed vs. live quotes pipeline`
              : `${scopeLabel} · How long unpaid customer bills have waited`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Outlook chart mode">
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'forecast' ? 'active' : ''}`}
              aria-pressed={viewMode === 'forecast'}
              style={{ fontSize: '10.5px', padding: '3px 9px' }}
              onClick={() => {
                setViewMode('forecast');
                setHoverIdx(null);
              }}
            >
              Forecast
            </button>
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'aging' ? 'active' : ''}`}
              aria-pressed={viewMode === 'aging'}
              style={{ fontSize: '10.5px', padding: '3px 9px' }}
              onClick={() => {
                setViewMode('aging');
                setHoverIdx(null);
              }}
            >
              Aging
            </button>
          </div>
          <button
            type="button"
            className="btn-ghost dash-chip-link"
            onClick={viewMode === 'forecast' ? onOpenAnalytics : () => onOpenInvoices('all')}
          >
            <span>{viewMode === 'forecast' ? 'Analytics' : 'Bills'}</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>

      {viewMode === 'forecast' ? (
        <>
          {/* Compact 3-stat readout bar */}
          <div className="dash-mini-metrics">
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">
                <span className="dash-dot" style={{ background: '#fd6702' }} aria-hidden="true" />
                Actual Billed (6M)
              </span>
              <strong>{formatLakhsShort(totalActualLakhs)}</strong>
            </div>
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">
                <span className="dash-dot dash-dot-dashed" style={{ borderColor: '#0284c7' }} aria-hidden="true" />
                Quote Outlook (6M)
              </span>
              <strong>{formatLakhsShort(totalForecastLakhs)}</strong>
            </div>
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">
                <span className="dash-dot" style={{ background: '#059669' }} aria-hidden="true" />
                Margin Goal
              </span>
              <strong>{targetMargin}%+</strong>
            </div>
          </div>

          <div
            className="dash-svg-stage"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`6-month revenue and quote outlook chart for ${scopeLabel}`}
              className="dash-svg-responsive"
            >
              <defs>
                <linearGradient id="trajForecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="trajActualGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fd6702" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#fd6702" stopOpacity="0" />
                </linearGradient>
              </defs>

              {yTicks.map((tick, idx) => {
                const y = getY(tick);
                return (
                  <g key={`yt-${idx}`}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke={idx === 0 ? 'rgba(94, 32, 4, 0.2)' : 'rgba(94, 32, 4, 0.065)'}
                      strokeDasharray={idx === 0 ? undefined : '4 4'}
                    />
                    {hasTrajectoryActivity && (
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="9.5"
                        fontFamily="var(--font-family-number)"
                        fill="var(--text-light)"
                      >
                        {tick === 0 ? '₹0' : formatLakhsShort(tick)}
                      </text>
                    )}
                  </g>
                );
              })}

              {hasTrajectoryActivity && (
                <>
                  <path d={forecastArea} fill="url(#trajForecastGrad)" className="dash-fade-in" />
                  <path d={actualArea} fill="url(#trajActualGrad)" className="dash-fade-in" />
                  <path
                    d={forecastPath}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                  />
                  {totalActualLakhs > 0 && (
                    <path
                      d={actualPath}
                      fill="none"
                      stroke="#fd6702"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  )}
                  {trajectory.some(p => p.netProfit > 0) && (
                    <path
                      d={profitPath}
                      fill="none"
                      stroke="#059669"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      opacity="0.8"
                    />
                  )}
                </>
              )}

              {/* Data nodes + keyboard-focusable hover zones */}
              {trajectory.map((pt, i) => {
                const x = getX(i);
                const slot = plotW / Math.max(1, trajectory.length - 1);
                const hitX = i === 0 ? padL - 10 : x - slot / 2;
                const hitW = i === 0 || i === trajectory.length - 1 ? slot / 2 + 12 : slot;
                const isActive = hoverIdx === i;

                return (
                  <g
                    key={pt.periodLabel}
                    tabIndex={hasTrajectoryActivity ? 0 : -1}
                    role="img"
                    aria-label={`${pt.periodLabel}: Actual billed ${formatLakhsShort(pt.actualRevenue)}, Quote outlook ${formatLakhsShort(pt.forecastRevenue)}, Net profit ${formatLakhsShort(pt.netProfit)}`}
                    onMouseEnter={() => setHoverIdx(i)}
                    onFocus={() => setHoverIdx(i)}
                    onBlur={() => setHoverIdx(null)}
                    onClick={() => setHoverIdx(i)}
                    style={{ cursor: hasTrajectoryActivity ? 'pointer' : 'default', outline: 'none' }}
                  >
                    <rect
                      x={hitX}
                      y={padT - 8}
                      width={hitW}
                      height={plotH + 34}
                      fill="transparent"
                    />

                    {hasTrajectoryActivity && isActive && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        stroke="rgba(94, 32, 4, 0.22)"
                        strokeDasharray="3 3"
                      />
                    )}

                    {hasTrajectoryActivity && pt.forecastRevenue > 0 && (
                      <circle
                        cx={x}
                        cy={getY(pt.forecastRevenue)}
                        r={isActive ? 5 : 3.2}
                        fill="#0284c7"
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    )}
                    {hasTrajectoryActivity && pt.actualRevenue > 0 && (
                      <circle
                        cx={x}
                        cy={getY(pt.actualRevenue)}
                        r={isActive ? 5.5 : 3.5}
                        fill="#fd6702"
                        stroke="#ffffff"
                        strokeWidth="1.8"
                      />
                    )}

                    <text
                      x={x}
                      y={height - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="var(--font-family-number)"
                      fontWeight={isActive ? '700' : '500'}
                      fill={isActive ? 'var(--color-primary-dark)' : 'var(--text-tertiary)'}
                    >
                      {pt.periodLabel}
                    </text>
                  </g>
                );
              })}

              {/* Calm max reference label when only quotes exist */}
              {hasTrajectoryActivity && maxY > 0 && totalActualLakhs === 0 && (
                <text
                  x={width - padR}
                  y={padT - 8}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#0369a1"
                >
                  Showing live quotes forecast
                </text>
              )}
            </svg>

            {!hasTrajectoryActivity && (
              <div className="dash-empty-overlay">
                <div className="dash-empty-pill">
                  <TrendingUp size={15} color="var(--color-brand-terracotta)" aria-hidden="true" />
                  <div>
                    <strong>No quotes or bills recorded in the last 6 months</strong>
                    <span>Send a price quote to see your forward sales outlook appear automatically.</span>
                  </div>
                  <button type="button" className="btn-secondary dash-empty-cta" onClick={onOpenSales}>
                    Open Sales
                  </button>
                </div>
              </div>
            )}

            {hasTrajectoryActivity && hoveredPoint && hoverIdx !== null && (
              <div
                className="dash-floating-tooltip"
                role="status"
                aria-live="polite"
                style={{
                  insetInlineStart: `${(getX(hoverIdx) / width) * 100}%`,
                  transform:
                    hoverIdx <= 1
                      ? 'translateX(-8%)'
                      : hoverIdx >= trajectory.length - 2
                        ? 'translateX(-92%)'
                        : 'translateX(-50%)',
                }}
              >
                <div className="dash-tooltip-head">
                  <strong>{hoveredPoint.periodLabel}</strong>
                  <span className="dash-tooltip-badge">
                    {hoveredPoint.targetMargin}% margin
                  </span>
                </div>
                <div className="dash-tooltip-row">
                  <span><i style={{ background: '#fd6702' }} /> Actual Billed</span>
                  <strong>{formatLakhsShort(hoveredPoint.actualRevenue)}</strong>
                </div>
                <div className="dash-tooltip-row">
                  <span><i style={{ background: '#0284c7' }} /> Quote Outlook</span>
                  <strong>{formatLakhsShort(hoveredPoint.forecastRevenue)}</strong>
                </div>
                <div className="dash-tooltip-row">
                  <span><i style={{ background: '#059669' }} /> Net Profit</span>
                  <strong style={{ color: hoveredPoint.netProfit < 0 ? '#b91c1c' : '#047857' }}>
                    {formatLakhsShort(hoveredPoint.netProfit)}
                  </strong>
                </div>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="dash-aging-view">
          <div className="dash-aging-summary">
            <div>
              <span className="dash-mini-metric-label">Total Unpaid Balance</span>
              <strong className="dash-aging-total">{formatSmartInr(receivablesAging.totalReceivables)}</strong>
            </div>
            <span className={`status-pill ${receivablesAging.overdue60PlusDays > 0 ? 'alert' : receivablesAging.aging31To60Days > 0 ? 'warning' : 'completed'}`} style={{ fontSize: '10.5px' }}>
              {receivablesAging.totalReceivables === 0
                ? 'Zero Unpaid Bills'
                : receivablesAging.overdue60PlusDays > 0
                  ? 'Action Needed'
                  : 'Under Control'}
            </span>
          </div>

          <div className="dash-aging-bars">
            {agingBuckets.map(bucket => {
              const heightPct = receivablesAging.totalReceivables > 0
                ? Math.max(bucket.value > 0 ? 12 : 4, Math.round((bucket.value / agingMax) * 100))
                : 12;
              const sharePct = receivablesAging.totalReceivables > 0
                ? Math.round((bucket.value / receivablesAging.totalReceivables) * 100)
                : 0;
              return (
                <button
                  key={bucket.id}
                  type="button"
                  className="dash-aging-col"
                  onClick={() => onOpenInvoices(bucket.filter)}
                  aria-label={`${bucket.label}: ${formatSmartInr(bucket.value)} (${sharePct}% of unpaid)`}
                >
                  <span className="dash-aging-col-val">{formatSmartInr(bucket.value)}</span>
                  <div className="dash-aging-col-track">
                    <div
                      className={`dash-aging-col-fill${bucket.value === 0 ? ' is-zero' : ''}`}
                      style={{
                        blockSize: `${heightPct}%`,
                        background: bucket.value > 0 ? bucket.color : undefined,
                      }}
                    />
                  </div>
                  <strong className="dash-aging-col-label">{bucket.label}</strong>
                  <span className="dash-aging-col-sub">{bucket.value > 0 ? `${sharePct}% share` : bucket.sublabel}</span>
                </button>
              );
            })}
          </div>

          {receivablesAging.highRiskInvoices.length > 0 ? (
            <div className="dash-aging-risk-list">
              {receivablesAging.highRiskInvoices.slice(0, 2).map(inv => (
                <button
                  key={inv.invoiceNumber}
                  type="button"
                  className="dash-aging-risk-row"
                  onClick={() => onOpenInvoices('overdue')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minInlineSize: 0 }}>
                    <Receipt size={13} color="#dc2626" aria-hidden="true" />
                    <span className="dash-truncate">
                      <strong>{inv.customerName}</strong> · {inv.invoiceNumber}
                    </span>
                  </span>
                  <span className="dash-aging-risk-meta">
                    <strong>{formatSmartInr(inv.amount)}</strong>
                    <span>{inv.daysOverdue} {pluralize(inv.daysOverdue, 'day')} late</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="dash-quiet-note">
              No overdue bills right now. As customer bills age past due dates, they sort cleanly into these three buckets.
            </div>
          )}
        </div>
      )}
    </article>
  );
});
