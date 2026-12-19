import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BusinessScope, BusinessVertical, VerticalAnalytics } from '../../types';
import { VerticalSummaryItem } from './VerticalOverviewStrip';
import { formatSmartInr, pluralize } from './dashboardFormat';

type CompareMetric = 'pipeline' | 'revenue' | 'margin' | 'ontime';

interface DivisionCompareCardProps {
  verticals: VerticalSummaryItem[];
  verticalAnalytics: VerticalAnalytics[];
  quotesValueByVertical: Record<BusinessVertical, number>;
  businessScope: BusinessScope;
  onSelectVertical: (vertical: BusinessVertical) => void;
}

export const DivisionCompareCard: React.FC<DivisionCompareCardProps> = React.memo(({
  verticals,
  verticalAnalytics,
  quotesValueByVertical,
  businessScope,
  onSelectVertical,
}) => {
  const hasAnyRevenue = verticals.some(v => v.invoicedRevenue > 0);
  const [metric, setMetric] = useState<CompareMetric>(hasAnyRevenue ? 'revenue' : 'pipeline');

  const analyticsByVertical = useMemo(() => {
    const map = new Map<BusinessVertical, VerticalAnalytics>();
    verticalAnalytics.forEach(a => map.set(a.vertical, a));
    return map;
  }, [verticalAnalytics]);

  const rows = useMemo(() => {
    const enriched = verticals.map(v => {
      const va = analyticsByVertical.get(v.unit.name);
      const pipelineVal = quotesValueByVertical[v.unit.name] || 0;
      const onTime = va?.onTimeDeliveryRate ?? 100;
      return {
        vertical: v.unit.name,
        code: v.unit.code,
        color: v.unit.color || '#fd6702',
        revenue: v.invoicedRevenue,
        profit: v.netProfit,
        margin: v.marginPercent,
        pipelineVal,
        leadsCount: v.leadsCount,
        quotesCount: v.quotationsCount,
        jobsCount: v.activeProjectsCount,
        onTime,
        status: v.status,
      };
    });

    enriched.sort((a, b) => {
      if (metric === 'revenue') return b.revenue - a.revenue || b.pipelineVal - a.pipelineVal;
      if (metric === 'pipeline') return b.pipelineVal - a.pipelineVal || b.leadsCount - a.leadsCount;
      if (metric === 'margin') return b.margin - a.margin || b.revenue - a.revenue;
      return b.onTime - a.onTime || b.jobsCount - a.jobsCount;
    });

    const maxValue = Math.max(
      1,
      ...enriched.map(r => {
        if (metric === 'revenue') return r.revenue;
        if (metric === 'pipeline') return r.pipelineVal > 0 ? r.pipelineVal : r.leadsCount;
        if (metric === 'margin') return Math.max(0, r.margin, 30);
        return 100;
      })
    );

    const hasAnyPipelineMetric = enriched.some(r => r.pipelineVal > 0);

    return { enriched, maxValue, hasAnyPipelineMetric };
  }, [verticals, analyticsByVertical, quotesValueByVertical, metric]);

  const metricLabel: Record<CompareMetric, string> = {
    revenue: 'Billed revenue side-by-side',
    pipeline: 'Live quotes value & inquiries per division',
    margin: 'Profit margin % earned per division',
    ontime: 'Jobs running smoothly without delays',
  };

  return (
    <article className="bento-card col-5 dash-chart-card">
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ minInlineSize: 0 }}>
          <h2 className="card-title">Division Scoreboard</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {metricLabel[metric]}
          </div>
        </div>
      </div>

      {/* Metric Switcher */}
      <div className="segmented-control dash-full-segmented" role="group" aria-label="Division comparison metric">
        {([
          { id: 'revenue', label: 'Revenue' },
          { id: 'pipeline', label: 'Pipeline' },
          { id: 'margin', label: 'Margin' },
          { id: 'ontime', label: 'On-Time' },
        ] as const).map(opt => (
          <button
            key={opt.id}
            type="button"
            className={`segmented-pill ${metric === opt.id ? 'active' : ''}`}
            aria-pressed={metric === opt.id}
            style={{ fontSize: '10.5px', padding: '4px 8px', flex: 1, justifyContent: 'center' }}
            onClick={() => setMetric(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Shared-ruler ranked horizontal bars */}
      <div className="dash-rank-list">
        {rows.enriched.map((row, idx) => {
          const isFocused = businessScope === row.vertical;
          let rawBarVal = 0;
          let valueText = '';
          let subText = '';
          let barColor = row.color;

          if (metric === 'revenue') {
            rawBarVal = row.revenue;
            valueText = formatSmartInr(row.revenue);
            subText = row.revenue > 0
              ? `Profit ${formatSmartInr(row.profit)} · ${row.margin}% margin`
              : `${row.leadsCount} ${pluralize(row.leadsCount, 'lead')} · ${row.quotesCount} ${pluralize(row.quotesCount, 'quote')}`;
          } else if (metric === 'pipeline') {
            rawBarVal = rows.hasAnyPipelineMetric ? row.pipelineVal : row.leadsCount;
            valueText = row.pipelineVal > 0 ? formatSmartInr(row.pipelineVal) : `${row.leadsCount} ${pluralize(row.leadsCount, 'lead')}`;
            subText = `${row.leadsCount} ${pluralize(row.leadsCount, 'inquiry', 'inquiries')} · ${row.quotesCount} ${pluralize(row.quotesCount, 'quote')}`;
          } else if (metric === 'margin') {
            rawBarVal = Math.max(0, row.margin);
            valueText = `${row.margin}%`;
            subText = row.revenue > 0 ? `On ${formatSmartInr(row.revenue)} billed` : 'Waiting for first bill';
            barColor = row.margin < 0 ? '#dc2626' : row.margin >= 20 ? '#059669' : '#d97706';
          } else {
            rawBarVal = row.onTime;
            valueText = `${row.onTime}%`;
            subText = row.jobsCount > 0 ? `${row.jobsCount} active ${pluralize(row.jobsCount, 'job')}` : 'No delayed jobs';
            barColor = row.onTime < 75 ? '#dc2626' : row.onTime < 90 ? '#d97706' : '#059669';
          }

          const pct = rawBarVal > 0 ? Math.max(6, Math.min(100, Math.round((rawBarVal / rows.maxValue) * 100))) : 0;

          return (
            <button
              key={row.code}
              type="button"
              className={`dash-rank-row${isFocused ? ' is-focused' : ''}`}
              onClick={() => onSelectVertical(row.vertical)}
              aria-label={`Rank ${idx + 1}: ${row.vertical}, ${valueText}. Click for division charts.`}
            >
              <div className="dash-rank-head">
                <span className="dash-rank-name-wrap">
                  <span className="dash-rank-num">{idx + 1}</span>
                  <span className="vertical-code-dot" style={{ background: row.color }} aria-hidden="true" />
                  <span className="dash-rank-name">{row.vertical}</span>
                  <span className="dash-rank-code">{row.code}</span>
                </span>
                <strong className="dash-rank-val">{valueText}</strong>
              </div>
              <div className="dash-rank-track">
                <div
                  className="dash-rank-fill"
                  style={{
                    transform: `scaleX(${pct / 100})`,
                    background: barColor,
                  }}
                />
              </div>
              <div className="dash-rank-sub">
                <span>{subText}</span>
                <span className="dash-rank-open" aria-hidden="true">
                  Open <ArrowRight size={10} />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {metric === 'revenue' && !hasAnyRevenue && (
        <div className="dash-quiet-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <span>No bills posted yet. Compare live inquiries &amp; quotes instead.</span>
          <button
            type="button"
            className="btn-ghost dash-inline-link"
            onClick={() => setMetric('pipeline')}
          >
            View Pipeline →
          </button>
        </div>
      )}
    </article>
  );
});
