import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ConversionFunnelStage } from '../../types';
import { formatSmartInr, pluralize } from './dashboardFormat';

interface SalesPipelineCardProps {
  funnel: ConversionFunnelStage[];
  openPipelineValue: number;
  quoteWinRatePercent: number;
  averageDealSize: number;
  pendingQuoteApprovals: number;
  onNavigateToTab: (intent: any) => void;
}

const STAGE_META = [
  { color: '#0284c7', short: 'Inquiries', route: { tab: 'commercial', subTab: 'leads' } },
  { color: '#6366f1', short: 'RFQs Received', route: { tab: 'commercial', subTab: 'leads' } },
  { color: '#d97706', short: 'Quotes Sent', route: { tab: 'commercial', subTab: 'quotes' } },
  { color: '#9333ea', short: 'Deals Won', route: { tab: 'commercial', subTab: 'customer-pos' } },
  { color: '#059669', short: 'Billed', route: { tab: 'finance', subTab: 'invoices' } },
];

export const SalesPipelineCard: React.FC<SalesPipelineCardProps> = React.memo(({
  funnel,
  openPipelineValue,
  quoteWinRatePercent,
  averageDealSize,
  pendingQuoteApprovals,
  onNavigateToTab,
}) => {
  const maxCount = Math.max(1, ...funnel.map(s => s.count));

  return (
    <article className="bento-card col-5 dash-chart-card">
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">Sales Pipeline Ladder</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            How customer inquiries move step by step to paid bills
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost dash-chip-link"
          onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'leads' })}
        >
          <span>Sales</span>
          <ArrowRight size={12} aria-hidden="true" />
        </button>
      </div>

      {/* 3 Mini Sales KPI Chips */}
      <div className="dash-mini-metrics">
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">Open Pipeline</span>
          <strong>{formatSmartInr(openPipelineValue)}</strong>
        </div>
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">Win Rate</span>
          <strong style={{ color: quoteWinRatePercent >= 30 ? '#047857' : undefined }}>
            {quoteWinRatePercent}%
          </strong>
        </div>
        <div className="dash-mini-metric">
          <span className="dash-mini-metric-label">Avg Deal</span>
          <strong>{formatSmartInr(averageDealSize)}</strong>
        </div>
      </div>

      {/* Tapered Conversion Funnel Bars */}
      <div className="dash-funnel-list">
        {funnel.map((step, idx) => {
          const meta = STAGE_META[idx] || STAGE_META[0];
          const widthPct = step.count > 0 ? Math.max(12, Math.round((step.count / maxCount) * 100)) : 0;
          const prevCount = idx > 0 ? funnel[idx - 1].count : 0;
          const stepRate = idx > 0 && prevCount > 0 ? Math.round((step.count / prevCount) * 100) : null;

          return (
            <button
              key={step.stage}
              type="button"
              className="dash-funnel-btn"
              onClick={() => onNavigateToTab(meta.route)}
              aria-label={`${meta.short}: ${step.count} ${pluralize(step.count, 'item')}, ${formatSmartInr(step.value)}`}
            >
              <div className="dash-funnel-top">
                <span className="dash-funnel-label">
                  <span className="dash-step-badge" style={{ background: meta.color }} aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span>{meta.short}</span>
                </span>
                <span className="dash-funnel-right">
                  <strong>{step.count}</strong>
                  <span className="dash-funnel-money">{formatSmartInr(step.value)}</span>
                  {stepRate !== null && (
                    <span className="dash-funnel-rate">{stepRate}%</span>
                  )}
                </span>
              </div>
              <div className="dash-rank-track" style={{ blockSize: '8px' }}>
                <div
                  className="dash-rank-fill"
                  style={{
                    transform: `scaleX(${widthPct / 100})`,
                    background: meta.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {pendingQuoteApprovals > 0 ? (
        <button
          type="button"
          className="dash-alert-footer"
          onClick={() => onNavigateToTab('approvals')}
        >
          <span>
            <strong>{pendingQuoteApprovals}</strong> {pluralize(pendingQuoteApprovals, 'quote')} waiting for your Yes/No approval
          </span>
          <ArrowRight size={12} aria-hidden="true" />
        </button>
      ) : (
        <div className="dash-quiet-note">
          Tap any step above to jump straight into leads, quotes, or customer orders.
        </div>
      )}
    </article>
  );
});
