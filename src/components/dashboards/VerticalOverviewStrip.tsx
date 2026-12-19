import React, { useId, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BusinessScope, BusinessUnit, BusinessVertical } from '../../types';
import { formatSmartInr, pluralize } from './dashboardFormat';

export interface VerticalSummaryItem {
  unit: BusinessUnit;
  invoicedRevenue: number;
  totalCosts: number;
  netProfit: number;
  marginPercent: number;
  activeProjectsCount: number;
  quotationsCount: number;
  leadsCount: number;
  blockersCount: number;
  status: 'Healthy' | 'At Risk' | 'On Track';
}

interface VerticalOverviewStripProps {
  verticals: VerticalSummaryItem[];
  staffCountByVertical: Record<BusinessVertical, number>;
  planningCountByVertical?: Record<BusinessVertical, number>;
  quotesValueByVertical?: Record<BusinessVertical, number>;
  businessScope: BusinessScope;
  onSelectVertical: (vertical: BusinessVertical) => void;
  onResetScope: () => void;
}

export const VerticalOverviewStrip: React.FC<VerticalOverviewStripProps> = React.memo(({
  verticals,
  staffCountByVertical,
  planningCountByVertical,
  quotesValueByVertical,
  businessScope,
  onSelectVertical,
  onResetScope
}) => {
  const headingId = useId();
  const [viewMode, setViewMode] = useState<'money' | 'pipeline'>('money');

  // Shared ruler across all 4 divisions so taller bars genuinely mean larger amounts
  const sharedMoneyMax = Math.max(
    0,
    ...verticals.flatMap(v => [v.invoicedRevenue, v.totalCosts, Math.abs(v.netProfit)])
  );
  const sharedPipelineMax = Math.max(
    0,
    ...verticals.flatMap(v => {
      const planCount = planningCountByVertical?.[v.unit.name] ?? 0;
      return [v.leadsCount, v.quotationsCount, v.activeProjectsCount + planCount];
    })
  );

  // SVG chart geometry
  const svgW = 220;
  const svgH = 128;
  const plotTop = 26;
  const baselineY = 102;
  const plotH = baselineY - plotTop;
  const barW = 34;
  const centers = [46, 110, 174];
  const gridLevels = [0.33, 0.66, 1];

  return (
    <section
      aria-labelledby={headingId}
      className="vertical-strip-scope"
    >
      <div className="vertical-strip-header">
        <div className="vertical-strip-title-group">
          <h2 id={headingId} className="vertical-strip-title">
            4 Business Verticals
          </h2>
          <p className="vertical-strip-subtitle">
            Switch between money and live work — click any card for full division charts
          </p>
        </div>

        <div className="vertical-strip-controls">
          <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Division graph view">
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'money' ? 'active' : ''}`}
              aria-pressed={viewMode === 'money'}
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => setViewMode('money')}
            >
              Money
            </button>
            <button
              type="button"
              className={`segmented-pill ${viewMode === 'pipeline' ? 'active' : ''}`}
              aria-pressed={viewMode === 'pipeline'}
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => setViewMode('pipeline')}
            >
              Pipeline
            </button>
          </div>

          <div className="vertical-legend" aria-label="Graph bar colors">
            {viewMode === 'money' ? (
              <>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#fd6702' }} aria-hidden="true" />
                  Billed
                </span>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#5e2004' }} aria-hidden="true" />
                  Costs
                </span>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#059669' }} aria-hidden="true" />
                  Profit
                </span>
              </>
            ) : (
              <>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#0284c7' }} aria-hidden="true" />
                  Leads
                </span>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#d97706' }} aria-hidden="true" />
                  Quotes
                </span>
                <span className="vertical-legend-item">
                  <span className="vertical-legend-swatch" style={{ background: '#059669' }} aria-hidden="true" />
                  Jobs
                </span>
              </>
            )}
          </div>

          {businessScope !== 'ALL' && (
            <button
              type="button"
              className="btn-secondary vertical-reset-pill"
              onClick={onResetScope}
            >
              Showing {businessScope} · Show All 4
            </button>
          )}
        </div>
      </div>

      <div className="vertical-graphs-grid">
        {verticals.map((v) => {
          const staffCount = staffCountByVertical[v.unit.name] ?? 0;
          const planningCount = planningCountByVertical?.[v.unit.name] ?? 0;
          const quotesVal = quotesValueByVertical?.[v.unit.name] ?? 0;
          const totalJobsCount = v.activeProjectsCount + planningCount;
          const isFocused = businessScope === v.unit.name;
          const hasMoneyActivity = v.invoicedRevenue > 0 || v.totalCosts > 0;
          const hasPipelineActivity = v.leadsCount > 0 || v.quotationsCount > 0 || totalJobsCount > 0;

          const statusLabel = v.blockersCount > 0
            ? 'At Risk'
            : hasMoneyActivity
              ? v.status
              : v.activeProjectsCount > 0
                ? 'Active'
                : planningCount > 0
                  ? 'Planning'
                  : hasPipelineActivity
                    ? 'In Pipeline'
                    : 'Ready';

          const statusTone = statusLabel === 'At Risk'
            ? 'alert'
            : statusLabel === 'Healthy' || statusLabel === 'Active'
              ? 'completed'
              : statusLabel === 'Ready'
                ? 'neutral'
                : 'info';

          const accentColor = v.unit.color || '#fd6702';
          const profitColor = v.netProfit < 0 ? '#dc2626' : '#059669';
          const descId = `${headingId}-${v.unit.id}-desc`;

          const moneyBars = [
            {
              key: 'billed',
              label: 'Billed',
              value: v.invoicedRevenue,
              displayText: formatSmartInr(v.invoicedRevenue),
              fillId: `vb-billed-${v.unit.id}`,
              textColor: '#c2410c'
            },
            {
              key: 'costs',
              label: 'Costs',
              value: v.totalCosts,
              displayText: formatSmartInr(v.totalCosts),
              fillId: `vb-costs-${v.unit.id}`,
              textColor: '#5e2004'
            },
            {
              key: 'profit',
              label: v.netProfit < 0 ? 'Loss' : 'Profit',
              value: Math.abs(v.netProfit),
              displayText: formatSmartInr(v.netProfit),
              fillId: `vb-profit-${v.unit.id}`,
              textColor: v.netProfit < 0 ? '#b91c1c' : '#047857'
            }
          ];

          const pipelineBars = [
            {
              key: 'leads',
              label: 'Leads',
              value: v.leadsCount,
              displayText: `${v.leadsCount}`,
              fillId: `vb-leads-${v.unit.id}`,
              textColor: '#0369a1'
            },
            {
              key: 'quotes',
              label: 'Quotes',
              value: v.quotationsCount,
              displayText: `${v.quotationsCount}`,
              fillId: `vb-quotes-${v.unit.id}`,
              textColor: '#b45309'
            },
            {
              key: 'jobs',
              label: 'Jobs',
              value: totalJobsCount,
              displayText: `${totalJobsCount}`,
              fillId: `vb-jobs-${v.unit.id}`,
              textColor: '#047857'
            }
          ];

          const activeBars = viewMode === 'money' ? moneyBars : pipelineBars;
          const activeMax = viewMode === 'money' ? sharedMoneyMax : sharedPipelineMax;

          const chartSummary = viewMode === 'money'
            ? `${v.unit.name}: Billed ${formatSmartInr(v.invoicedRevenue)}, Costs ${formatSmartInr(v.totalCosts)}, ${v.netProfit < 0 ? 'Loss' : 'Profit'} ${formatSmartInr(Math.abs(v.netProfit))}, Margin ${v.marginPercent}%, ${v.activeProjectsCount} live jobs, ${planningCount} planning, ${v.leadsCount} inquiries.`
            : `${v.unit.name}: ${v.leadsCount} leads, ${v.quotationsCount} quotes (${formatSmartInr(quotesVal)}), ${totalJobsCount} jobs.`;

          return (
            <article
              key={v.unit.id}
              className={`vertical-graph-card${isFocused ? ' is-focused' : ''}`}
              style={{ '--v-accent': accentColor } as React.CSSProperties}
            >
              {/* Region 1: Header with stretched button trigger for accessible whole-card click */}
              <header className="vertical-card-header">
                <div className="vertical-card-meta-row">
                  <span
                    className="vertical-code-badge"
                    style={{
                      background: v.unit.badgeBg,
                      borderColor: v.unit.badgeBorder,
                      color: v.unit.badgeText
                    }}
                  >
                    <span
                      className="vertical-code-dot"
                      style={{ background: accentColor }}
                      aria-hidden="true"
                    />
                    {v.unit.code}
                  </span>
                  <div className="vertical-badge-group">
                    {isFocused && (
                      <span className="status-pill info vertical-mini-pill">
                        Focused
                      </span>
                    )}
                    <span className={`status-pill ${statusTone} vertical-mini-pill`}>
                      {statusLabel}
                    </span>
                  </div>
                </div>

                <h3 className="vertical-card-heading">
                  <button
                    type="button"
                    className="vertical-card-action"
                    aria-describedby={descId}
                    onClick={() => onSelectVertical(v.unit.name)}
                  >
                    {v.unit.name}
                  </button>
                </h3>
              </header>

              {/* Region 2: Standing Vertical Bar Graph (SVG) */}
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label={chartSummary}
                className="vertical-card-svg"
              >
                <defs>
                  <linearGradient id={`vb-billed-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fd6702" />
                    <stop offset="100%" stopColor="#e05200" />
                  </linearGradient>
                  <linearGradient id={`vb-costs-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c2d12" />
                    <stop offset="100%" stopColor="#431407" />
                  </linearGradient>
                  <linearGradient id={`vb-profit-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={v.netProfit < 0 ? '#ef4444' : '#10b981'} />
                    <stop offset="100%" stopColor={v.netProfit < 0 ? '#b91c1c' : '#047857'} />
                  </linearGradient>
                  <linearGradient id={`vb-leads-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                  </linearGradient>
                  <linearGradient id={`vb-quotes-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#d97706" />
                  </linearGradient>
                  <linearGradient id={`vb-jobs-${v.unit.id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#059669" />
                  </linearGradient>
                </defs>

                {/* Faint horizontal reference lines */}
                {gridLevels.map(level => {
                  const y = baselineY - level * plotH;
                  return (
                    <line
                      key={level}
                      x1="14"
                      y1={y}
                      x2={svgW - 14}
                      y2={y}
                      stroke="rgba(94, 32, 4, 0.065)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  );
                })}

                {/* Shared baseline axis */}
                <line
                  x1="12"
                  y1={baselineY}
                  x2={svgW - 12}
                  y2={baselineY}
                  stroke="rgba(94, 32, 4, 0.2)"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />

                {/* 3 upright columns */}
                {activeBars.map((bar, idx) => {
                  const cx = centers[idx];
                  const x = cx - barW / 2;
                  const isZero = bar.value <= 0 || activeMax <= 0;
                  const computedH = isZero
                    ? 6
                    : Math.max(14, Math.round((bar.value / activeMax) * plotH));
                  const y = baselineY - computedH;

                  return (
                    <g key={bar.key}>
                      {isZero ? (
                        <rect
                          x={x}
                          y={baselineY - 6}
                          width={barW}
                          height={6}
                          rx="3"
                          fill="rgba(94, 32, 4, 0.09)"
                        />
                      ) : (
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={computedH}
                          rx="6"
                          fill={`url(#${bar.fillId})`}
                          className="vertical-bar-rect"
                        />
                      )}

                      {/* Value label above each tower */}
                      <text
                        x={cx}
                        y={Math.max(14, y - 6)}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="700"
                        fontFamily="var(--font-family-number)"
                        fill={isZero ? 'var(--text-light)' : bar.textColor}
                      >
                        {bar.displayText}
                      </text>

                      {/* Column name below baseline */}
                      <text
                        x={cx}
                        y={baselineY + 16}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill="var(--text-secondary)"
                      >
                        {bar.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Region 3: Plain-English Quick Stats Row */}
              <div id={descId} className="vertical-stats-strip">
                {viewMode === 'money' ? (
                  <>
                    <div className="vertical-stat-chip">
                      <span className="vertical-stat-label">Margin</span>
                      <strong
                        className="vertical-stat-val"
                        style={{ color: v.marginPercent < 0 ? '#b91c1c' : undefined }}
                      >
                        {v.marginPercent}%
                      </strong>
                    </div>
                    <div className="vertical-stat-chip" title={planningCount > 0 ? `${v.activeProjectsCount} live, ${planningCount} in planning` : undefined}>
                      <span className="vertical-stat-label">Jobs</span>
                      <strong className="vertical-stat-val">
                        {v.activeProjectsCount > 0
                          ? v.activeProjectsCount
                          : planningCount > 0
                            ? `${planningCount} Plan`
                            : 0}
                      </strong>
                    </div>
                    <div className="vertical-stat-chip">
                      <span className="vertical-stat-label">Leads</span>
                      <strong className="vertical-stat-val">{v.leadsCount}</strong>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="vertical-stat-chip">
                      <span className="vertical-stat-label">Quote Val</span>
                      <strong className="vertical-stat-val">{formatSmartInr(quotesVal)}</strong>
                    </div>
                    <div className="vertical-stat-chip">
                      <span className="vertical-stat-label">Jobs</span>
                      <strong className="vertical-stat-val">{totalJobsCount}</strong>
                    </div>
                    <div className="vertical-stat-chip">
                      <span className="vertical-stat-label">Staff</span>
                      <strong className="vertical-stat-val">{staffCount}</strong>
                    </div>
                  </>
                )}
              </div>

              {/* Region 4: Footer cue */}
              <footer className="vertical-card-footer">
                <span className="vertical-card-team">
                  {viewMode === 'money'
                    ? quotesVal > 0
                      ? `${formatSmartInr(quotesVal)} quoted · ${staffCount} staff`
                      : `${staffCount} staff · ${v.quotationsCount} ${pluralize(v.quotationsCount, 'quote')}`
                    : `${v.quotationsCount} ${pluralize(v.quotationsCount, 'quote')} · ${staffCount} staff`}
                </span>
                <span className="vertical-card-cta" aria-hidden="true">
                  Charts <ArrowRight size={12} />
                </span>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
});
