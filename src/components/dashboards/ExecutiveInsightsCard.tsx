import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Lightbulb,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { InventoryItem, MarginLeakage, StrategicRecommendation } from '../../types';
import { formatSmartInr, pluralize } from './dashboardFormat';

interface ExecutiveInsightsCardProps {
  recommendations: StrategicRecommendation[];
  marginLeakage: MarginLeakage;
  targetMargin: number;
  inventory: InventoryItem[];
  dormantYardStockValue: number;
  dormantItemsCount: number;
  dormantItemsList: Array<{ name: string; qtyLabel: string; location: string; value: number }>;
  openPosCount: number;
  lockedPosCount: number;
  pendingApprovalsCount: number;
  planningProjectsCount: number;
  onNavigateToTab: (intent: any) => void;
}

export const ExecutiveInsightsCard: React.FC<ExecutiveInsightsCardProps> = React.memo(({
  recommendations,
  marginLeakage,
  targetMargin,
  inventory,
  dormantYardStockValue,
  dormantItemsCount,
  dormantItemsList,
  openPosCount,
  lockedPosCount,
  pendingApprovalsCount,
  planningProjectsCount,
  onNavigateToTab,
}) => {
  const [tab, setTab] = useState<'insights' | 'stock'>('insights');

  // Merge real analytics recommendations with live operational action items (zero duplicates, zero fake data)
  const insightItems = useMemo(() => {
    const items: Array<{
      id: string;
      tone: 'critical' | 'warning' | 'good' | 'info';
      badge: string;
      title: string;
      detail: string;
      cta: string;
      route: any;
    }> = [];

    if (pendingApprovalsCount > 0) {
      items.push({
        id: 'live-approvals',
        tone: 'warning',
        badge: `${pendingApprovalsCount} Waiting`,
        title: `Sign off ${pendingApprovalsCount} pending ${pluralize(pendingApprovalsCount, 'request')}`,
        detail: 'Teams pause quotes, discounts, or over-budget orders until you say Yes or No.',
        cta: 'Review',
        route: 'approvals',
      });
    }

    recommendations.slice(0, 3).forEach(rec => {
      items.push({
        id: rec.id,
        tone:
          rec.impact === 'Critical'
            ? 'critical'
            : rec.type === 'growth'
              ? 'good'
              : rec.type === 'risk'
                ? 'warning'
                : 'info',
        badge: rec.potentialGain,
        title: rec.title,
        detail: rec.description,
        cta: 'Open',
        route: rec.actionRoute,
      });
    });

    if (planningProjectsCount > 0 && items.length < 4) {
      items.push({
        id: 'live-planning',
        tone: 'info',
        badge: `${planningProjectsCount} In Plan`,
        title: `Complete kickoff checklist for ${planningProjectsCount} ${pluralize(planningProjectsCount, 'job')}`,
        detail: 'Moving jobs from Planning into Active unlocks live progress and cost tracking.',
        cta: 'Projects',
        route: 'projects',
      });
    }

    return items.slice(0, 4);
  }, [pendingApprovalsCount, planningProjectsCount, recommendations]);

  const stockStats = useMemo(() => {
    const totalValue = inventory.reduce((s, i) => s + i.onHand * i.unitCost, 0);
    const reservedValue = inventory.reduce((s, i) => s + i.reserved * i.unitCost, 0);
    const availableValue = inventory.reduce((s, i) => s + i.available * i.unitCost, 0);
    const lowStockCount = inventory.filter(i => i.available <= i.minThreshold).length;
    const outOfStockCount = inventory.filter(i => i.available === 0).length;
    const denom = Math.max(1, reservedValue + availableValue);
    return {
      totalValue,
      reservedValue,
      availableValue,
      lowStockCount,
      outOfStockCount,
      reservedPct: Math.round((reservedValue / denom) * 100),
      availablePct: Math.round((availableValue / denom) * 100),
    };
  }, [inventory]);

  const toneIcon = (tone: 'critical' | 'warning' | 'good' | 'info') => {
    if (tone === 'critical') return <AlertTriangle size={14} color="#dc2626" aria-hidden="true" />;
    if (tone === 'warning') return <ShieldAlert size={14} color="#d97706" aria-hidden="true" />;
    if (tone === 'good') return <TrendingUp size={14} color="#059669" aria-hidden="true" />;
    return <Lightbulb size={14} color="#0284c7" aria-hidden="true" />;
  };

  return (
    <article className="bento-card col-7 dash-chart-card">
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">
            {tab === 'insights' ? 'Smart Insights & Profit Guardrails' : 'Warehouse Stock & Buying'}
          </h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {tab === 'insights'
              ? 'Plain-English highlights and money leaks to watch today'
              : 'Live stock health, unreserved yard value, and supplier orders'}
          </div>
        </div>

        <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Insights card view">
          <button
            type="button"
            className={`segmented-pill ${tab === 'insights' ? 'active' : ''}`}
            aria-pressed={tab === 'insights'}
            style={{ fontSize: '10.5px', padding: '3px 10px' }}
            onClick={() => setTab('insights')}
          >
            Insights
          </button>
          <button
            type="button"
            className={`segmented-pill ${tab === 'stock' ? 'active' : ''}`}
            aria-pressed={tab === 'stock'}
            style={{ fontSize: '10.5px', padding: '3px 10px' }}
            onClick={() => setTab('stock')}
          >
            Stock &amp; POs
          </button>
        </div>
      </div>

      {tab === 'insights' ? (
        <>
          <div className="dash-insights-list">
            {insightItems.length === 0 ? (
              <div className="dash-empty-box" style={{ minHeight: '118px' }}>
                <div className="dash-empty-icon" style={{ color: '#059669' }}>
                  <CheckCircle2 size={16} aria-hidden="true" />
                </div>
                <strong>Everything looks calm right now</strong>
                <span>New smart alerts appear automatically when quotes dip below margin, bills go overdue, or stock runs low.</span>
              </div>
            ) : (
              insightItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`dash-insight-row tone-${item.tone}`}
                  onClick={() => onNavigateToTab(item.route)}
                >
                  <div className="dash-insight-icon">{toneIcon(item.tone)}</div>
                  <div className="dash-insight-copy">
                    <div className="dash-insight-head">
                      <strong>{item.title}</strong>
                      <span className={`dash-insight-pill tone-${item.tone}`}>{item.badge}</span>
                    </div>
                    <span className="dash-insight-desc">{item.detail}</span>
                  </div>
                  <span className="dash-insight-go" aria-hidden="true">
                    {item.cta} <ArrowRight size={11} />
                  </span>
                </button>
              ))
            )}
          </div>

          {/* Profit Guardrail Micro-Strip */}
          <div className="dash-guardrail-strip">
            <div className="dash-guardrail-item">
              <span>Low-Margin Quotes</span>
              <strong style={{ color: marginLeakage.lowMarginQuotesCount > 0 ? '#b45309' : '#047857' }}>
                {marginLeakage.lowMarginQuotesCount}
              </strong>
            </div>
            <div className="dash-guardrail-item">
              <span>Locked POs</span>
              <strong style={{ color: marginLeakage.poBudgetBreachesCount > 0 ? '#b91c1c' : '#047857' }}>
                {marginLeakage.poBudgetBreachesCount}
              </strong>
            </div>
            <div className="dash-guardrail-item">
              <span>Discounts Given</span>
              <strong>{formatSmartInr(marginLeakage.totalDiscountGiven)}</strong>
            </div>
            <div className="dash-guardrail-item">
              <span>Profit Floor</span>
              <strong>{targetMargin}% min</strong>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="dash-mini-metrics">
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">Total Stock Value</span>
              <strong>{formatSmartInr(stockStats.totalValue)}</strong>
            </div>
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">Unreserved Stock</span>
              <strong>{formatSmartInr(dormantYardStockValue)}</strong>
            </div>
            <div className="dash-mini-metric">
              <span className="dash-mini-metric-label">Open / Locked POs</span>
              <strong style={{ color: lockedPosCount > 0 ? '#b91c1c' : undefined }}>
                {openPosCount} / {lockedPosCount}
              </strong>
            </div>
          </div>

          {/* Stock Allocation Capsule */}
          <div className="dash-stock-bar-wrap">
            <div className="dash-stock-bar-legend">
              <span>
                <span className="dash-dot" style={{ background: '#0284c7' }} aria-hidden="true" />
                Reserved for Jobs: <strong>{formatSmartInr(stockStats.reservedValue)}</strong>
              </span>
              <span>
                <span className="dash-dot" style={{ background: '#059669' }} aria-hidden="true" />
                Free on Shelf: <strong>{formatSmartInr(stockStats.availableValue)}</strong>
              </span>
            </div>
            <div className="dash-stage-capsule" style={{ blockSize: '10px' }} role="img" aria-label={`Reserved ${stockStats.reservedPct}%, Free on shelf ${stockStats.availablePct}%`}>
              {stockStats.totalValue > 0 ? (
                <>
                  {stockStats.reservedValue > 0 && <div style={{ flexGrow: stockStats.reservedValue, background: '#0284c7' }} />}
                  {stockStats.availableValue > 0 && <div style={{ flexGrow: stockStats.availableValue, background: '#059669' }} />}
                </>
              ) : null}
            </div>
          </div>

          {/* Dormant Stock Highlights or Empty Note */}
          {dormantItemsList.length > 0 ? (
            <div className="dash-dormant-list">
              {dormantItemsList.map(item => (
                <button
                  key={`${item.name}-${item.location}`}
                  type="button"
                  className="dash-dormant-row"
                  onClick={() => onNavigateToTab('inventory')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minInlineSize: 0 }}>
                    <Boxes size={13} color="#5e2004" aria-hidden="true" />
                    <span className="dash-truncate">
                      <strong>{item.name}</strong> · {item.qtyLabel} ({item.location})
                    </span>
                  </span>
                  <strong>{formatSmartInr(item.value)}</strong>
                </button>
              ))}
            </div>
          ) : (
            <div className="dash-quiet-note">
              {inventory.length === 0
                ? 'No warehouse stock lots recorded yet. Add stock items or receive a supplier delivery (GRN) to track inventory live.'
                : `${dormantItemsCount} unreserved items sitting on shelves. Low stock alerts: ${stockStats.lowStockCount} (${stockStats.outOfStockCount} out of stock).`}
            </div>
          )}

          <div className="dash-stock-actions">
            <button
              type="button"
              className="btn-ghost dash-chip-link"
              onClick={() => onNavigateToTab('inventory')}
            >
              <span>Warehouse ({inventory.length})</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-ghost dash-chip-link"
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })}
            >
              <span>Supplier POs ({openPosCount})</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </article>
  );
});
