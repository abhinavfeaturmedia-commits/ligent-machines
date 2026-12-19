import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  X,
  ArrowRight,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Shield,
  Compass,
  Users,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  Crosshair
} from 'lucide-react';
import { NativeModalDialog } from '../project-detail/NativeModalDialog';
import { industrialStore } from '../../services/store';
import { BusinessScope, BusinessVertical, NavigationIntent } from '../../types';
import { isStatutoryTaxInvoice } from '../../utils/documentFormatting';
import { VerticalSummaryItem } from './VerticalOverviewStrip';

interface VerticalDetailDialogProps {
  vertical: BusinessVertical | null;
  allVerticals: VerticalSummaryItem[];
  businessScope: BusinessScope;
  onSelectVertical: (vertical: BusinessVertical) => void;
  onClose: () => void;
  onNavigateToTab: (target: NavigationIntent | any) => void;
}

function formatInrShort(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs === 0) return '₹0';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs / 1000)}k`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export const VerticalDetailDialog: React.FC<VerticalDetailDialogProps> = ({
  vertical,
  allVerticals,
  businessScope,
  onSelectVertical,
  onClose,
  onNavigateToTab
}) => {
  const titleId = useId();
  const [cashPeriod, setCashPeriod] = useState<'7d' | '30d' | 'fy'>('30d');
  const [ringMode, setRingMode] = useState<'bills' | 'spending'>('bills');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [storeTick, setStoreTick] = useState(0);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => setStoreTick(t => t + 1));
    return unsub;
  }, []);

  useEffect(() => {
    setHoveredIdx(null);
  }, [vertical, cashPeriod]);

  const data = useMemo(() => {
    if (!vertical) return null;
    const summary = allVerticals.find(v => v.unit.name === vertical);
    if (!summary) return null;

    const users = industrialStore.getUsers();
    const dedicatedStaff = users.filter(u => u.assignedBusiness === vertical);
    const sharedStaff = users.filter(u => u.assignedBusiness === 'ALL');
    const allStaff = [...dedicatedStaff, ...sharedStaff];

    const projects = industrialStore.getProjects(vertical);
    const leads = industrialStore.getLeads(vertical);
    const quotes = industrialStore.getQuotations(vertical).filter(q => q.isCurrent);
    const sentQuotes = quotes.filter(q => q.status !== 'Draft');
    const custPOs = industrialStore.getCustomerPOs().filter(po => po.vertical === vertical);
    const invoices = industrialStore.getInvoices(vertical).filter(isStatutoryTaxInvoice);
    const inventory = industrialStore.getInventory(vertical);
    const approvals = industrialStore.getApprovals(vertical).filter(a => a.status === 'Pending');
    const sysSettings = industrialStore.getSystemSettings();

    const paidAmt = invoices.reduce((s, i) => s + (i.amountPaid || 0), 0);
    const overdueAmt = invoices
      .filter(i => i.status === 'Overdue')
      .reduce((s, i) => s + (i.balanceDue || 0), 0);
    const pendingDueAmt = invoices
      .filter(i => i.status !== 'Overdue' && i.status !== 'Paid')
      .reduce((s, i) => s + (i.balanceDue || 0), 0);
    const totalBillsAmt = paidAmt + pendingDueAmt + overdueAmt;
    const collectionPct = totalBillsAmt > 0 ? Math.round((paidAmt / totalBillsAmt) * 100) : 0;

    const cashflow = industrialStore.getDynamicCashflow(cashPeriod, vertical);
    const expenseSplit = industrialStore.getDynamicExpenseBreakdown('Month', vertical);

    const wonLeads = leads.filter(l => l.stage === 'Won');
    const leadsValue = leads.reduce((s, l) => s + l.estimatedValue, 0);
    const sentQuotesValue = sentQuotes.reduce((s, q) => s + q.totalAmount, 0);
    const wonCount = custPOs.length > 0 ? custPOs.length : wonLeads.length;
    const wonValue = custPOs.length > 0
      ? custPOs.reduce((s, po) => s + po.orderValue, 0)
      : wonLeads.reduce((s, l) => s + l.estimatedValue, 0);
    const invoicedCount = invoices.length;
    const invoicedValue = invoices.reduce((s, inv) => s + inv.totalAmount, 0);

    const lowStockCount = inventory.filter(item => item.available <= item.minThreshold).length;
    const atRiskCount = projects.filter(
      p => p.status === 'At Risk' || p.actualCost + p.committedCost > p.budgetApproved
    ).length;

    return {
      summary,
      dedicatedStaff,
      sharedStaff,
      allStaff,
      projects,
      leads,
      quotes,
      sentQuotes,
      invoices,
      paidAmt,
      pendingDueAmt,
      overdueAmt,
      totalBillsAmt,
      collectionPct,
      cashflow,
      expenseSplit,
      wonCount,
      leadsValue,
      sentQuotesValue,
      wonValue,
      invoicedCount,
      invoicedValue,
      lowStockCount,
      atRiskCount,
      pendingApprovalsCount: approvals.length,
      marginFloor: sysSettings.marginFloor ?? 20
    };
  }, [vertical, allVerticals, cashPeriod, storeTick]);

  // Pick a helpful default ring tab when switching divisions
  useEffect(() => {
    if (!data) return;
    if (data.totalBillsAmt === 0 && data.expenseSplit.totalExpense > 0) {
      setRingMode('spending');
    } else {
      setRingMode('bills');
    }
  }, [vertical]);

  if (!vertical || !data) return null;

  const { summary } = data;
  const accentColor = summary.unit.color || '#fd6702';
  const isFocused = businessScope === vertical;

  const handleFocusToggle = () => {
    industrialStore.setBusinessScope(isFocused ? 'ALL' : vertical);
  };

  const handleJump = (intent: NavigationIntent | any) => {
    industrialStore.setBusinessScope(vertical);
    onClose();
    onNavigateToTab(intent);
  };

  // Paired vertical column chart math (Cash In vs Cash Out)
  const cfPoints = data.cashflow.points;
  const cfHasActivity = cfPoints.some(p => p.income > 0 || p.expense > 0);
  const cfMaxRaw = Math.max(0, ...cfPoints.map(p => Math.max(p.income, p.expense)));
  const cfMax = cfMaxRaw > 0 ? cfMaxRaw * 1.18 : 1;
  const chartW = 500;
  const chartH = 196;
  const padL = 48;
  const padR = 16;
  const padT = 22;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const slotW = plotW / Math.max(1, cfPoints.length);
  const colW = Math.min(22, Math.max(9, slotW * 0.28));
  const yTicks = [0, 0.5, 1];
  const hoveredPoint = hoveredIdx !== null ? cfPoints[hoveredIdx] : null;

  // Funnel steps
  const funnelSteps = [
    {
      label: 'Inquiries (Leads)',
      count: data.leads.length,
      value: data.leadsValue,
      color: '#0284c7'
    },
    {
      label: 'Quotes Sent',
      count: data.sentQuotes.length,
      value: data.sentQuotesValue,
      color: '#d97706'
    },
    {
      label: 'Deals Won (POs)',
      count: data.wonCount,
      value: data.wonValue,
      color: '#9333ea'
    },
    {
      label: 'Tax Bills Issued',
      count: data.invoicedCount,
      value: data.invoicedValue,
      color: '#059669'
    }
  ];
  const maxFunnelCount = Math.max(1, ...funnelSteps.map(s => s.count));

  // Ring widget math
  const spendCats = data.expenseSplit.categories;
  const topSpendPct = spendCats.length > 0 ? Math.max(...spendCats.map(c => c.percent)) : 0;
  const ringProgressValue = ringMode === 'bills' ? data.collectionPct : topSpendPct;
  const ringColor = ringMode === 'bills'
    ? (data.collectionPct >= 75 ? '#059669' : data.overdueAmt > 0 ? '#dc2626' : '#0284c7')
    : '#fd6702';
  const ringCenterTop = ringMode === 'bills' ? `${data.collectionPct}%` : formatInrShort(data.expenseSplit.totalExpense);
  const ringCenterSub = ringMode === 'bills' ? 'Collected' : 'Spent (30d)';

  const ringRows = ringMode === 'bills'
    ? [
        { label: 'Paid (In Bank)', amount: data.paidAmt, pct: data.totalBillsAmt > 0 ? Math.round((data.paidAmt / data.totalBillsAmt) * 100) : 0, color: '#059669' },
        { label: 'Coming Due', amount: data.pendingDueAmt, pct: data.totalBillsAmt > 0 ? Math.round((data.pendingDueAmt / data.totalBillsAmt) * 100) : 0, color: '#0284c7' },
        { label: 'Overdue', amount: data.overdueAmt, pct: data.totalBillsAmt > 0 ? Math.round((data.overdueAmt / data.totalBillsAmt) * 100) : 0, color: '#dc2626' }
      ]
    : spendCats.map((cat, idx) => ({
        label: cat.name,
        amount: cat.rawAmount || 0,
        pct: cat.percent,
        color: ['#5e2004', '#fd6702', '#fda204'][idx % 3]
      }));

  const hasMoneyYet = summary.invoicedRevenue > 0 || summary.totalCosts > 0;

  return (
    <NativeModalDialog
      open={Boolean(vertical)}
      onClose={onClose}
      ariaLabelledBy={titleId}
      className="pdm-subdialog vertical-detail-dialog"
    >
      {/* Sticky Dialog Header */}
      <header className="vdd-header" style={{ '--v-accent': accentColor } as React.CSSProperties}>
        <div className="vdd-header-top">
          <div className="vdd-title-block">
            <div className="vdd-eyebrow-row">
              <span
                className="vertical-code-badge"
                style={{
                  background: summary.unit.badgeBg,
                  borderColor: summary.unit.badgeBorder,
                  color: summary.unit.badgeText
                }}
              >
                <span className="vertical-code-dot" style={{ background: accentColor }} aria-hidden="true" />
                {summary.unit.code}
              </span>
              <span className={`status-pill ${!hasMoneyYet && summary.activeProjectsCount === 0 ? 'neutral' : summary.status === 'At Risk' ? 'alert' : summary.status === 'Healthy' ? 'completed' : 'info'}`} style={{ fontSize: '10.5px' }}>
                {!hasMoneyYet && summary.activeProjectsCount === 0 ? 'Ready for Activity' : summary.status}
              </span>
              <span className="vdd-head-meta">
                Head: {summary.unit.headOfBusiness}
              </span>
            </div>
            <h1 id={titleId} className="vdd-title">
              {summary.unit.name}
            </h1>
            <p className="vdd-tagline">{summary.unit.tagline}</p>
          </div>

          <div className="vdd-header-actions">
            <button
              type="button"
              className={isFocused ? 'btn-primary vdd-focus-btn' : 'btn-secondary vdd-focus-btn'}
              onClick={handleFocusToggle}
              aria-pressed={isFocused}
            >
              <Crosshair size={13} aria-hidden="true" />
              <span>{isFocused ? 'Focused on Screen' : 'Focus Whole Screen'}</span>
            </button>
            <button
              type="button"
              className="vdd-close-btn"
              onClick={onClose}
              aria-label="Close vertical details"
              autoFocus
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 1-Click Switcher Between All 4 Verticals */}
        <nav aria-label="Switch business vertical" className="vdd-switcher-row">
          {allVerticals.map(item => {
            const active = item.unit.name === vertical;
            return (
              <button
                key={item.unit.id}
                type="button"
                aria-pressed={active}
                className={`vdd-switch-pill${active ? ' is-active' : ''}`}
                style={{ '--v-accent': item.unit.color } as React.CSSProperties}
                onClick={() => onSelectVertical(item.unit.name)}
              >
                <span className="vertical-code-dot" style={{ background: item.unit.color }} aria-hidden="true" />
                <span>{item.unit.name}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Scrollable Body */}
      <div className="vdd-body">
        {/* Helpful friendly tip when a vertical has zero financial records yet */}
        {!hasMoneyYet && (
          <div className="vdd-empty-banner">
            <div className="vdd-empty-banner-icon" aria-hidden="true">
              <Compass size={16} />
            </div>
            <div>
              <strong>No bills or expenses recorded for {vertical} yet</strong>
              <span>
                You still have <strong>{data.leads.length}</strong> {data.leads.length === 1 ? 'inquiry' : 'inquiries'} and <strong>{data.allStaff.length}</strong> assigned team {data.allStaff.length === 1 ? 'member' : 'members'}. As soon as quotes turn into orders and bills, every tower and ring below fills up automatically.
              </span>
            </div>
          </div>
        )}

        {/* Row 1: 4 Plain-English Snapshot Numbers */}
        <div className="vdd-kpi-row">
          <article className="vdd-kpi-card">
            <div className="vdd-kpi-top">
              <span className="vdd-kpi-label">Money Billed</span>
              <span className="vdd-kpi-icon" style={{ background: '#fff3eb', color: '#c2410c' }} aria-hidden="true">
                <DollarSign size={14} />
              </span>
            </div>
            <strong className="vdd-kpi-val">{formatInrShort(summary.invoicedRevenue)}</strong>
            <span className="vdd-kpi-sub">
              {data.invoicedCount} tax {data.invoicedCount === 1 ? 'bill' : 'bills'} • {data.collectionPct}% collected
            </span>
          </article>

          <article className="vdd-kpi-card">
            <div className="vdd-kpi-top">
              <span className="vdd-kpi-label">Costs Spent</span>
              <span className="vdd-kpi-icon" style={{ background: '#fef2f2', color: '#b91c1c' }} aria-hidden="true">
                <Shield size={14} />
              </span>
            </div>
            <strong className="vdd-kpi-val">{formatInrShort(summary.totalCosts)}</strong>
            <span className="vdd-kpi-sub">
              Supplier orders &amp; site expenses
            </span>
          </article>

          <article className="vdd-kpi-card">
            <div className="vdd-kpi-top">
              <span className="vdd-kpi-label">{summary.netProfit < 0 ? 'Loss So Far' : 'Profit Left'}</span>
              <span
                className="vdd-kpi-icon"
                style={{
                  background: summary.netProfit < 0 ? '#fef2f2' : '#ecfdf5',
                  color: summary.netProfit < 0 ? '#b91c1c' : '#047857'
                }}
                aria-hidden="true"
              >
                {summary.netProfit < 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
              </span>
            </div>
            <strong
              className="vdd-kpi-val"
              style={{ color: summary.netProfit < 0 ? '#b91c1c' : summary.netProfit > 0 ? '#047857' : undefined }}
            >
              {formatInrShort(summary.netProfit)}
            </strong>
            <span className="vdd-kpi-sub">
              {summary.marginPercent}% margin (goal: {data.marginFloor}%+)
            </span>
          </article>

          <article className="vdd-kpi-card">
            <div className="vdd-kpi-top">
              <span className="vdd-kpi-label">Live Work</span>
              <span className="vdd-kpi-icon" style={{ background: '#f0f9ff', color: '#0369a1' }} aria-hidden="true">
                <Compass size={14} />
              </span>
            </div>
            <strong className="vdd-kpi-val">
              {summary.activeProjectsCount} {summary.activeProjectsCount === 1 ? 'Job' : 'Jobs'}
            </strong>
            <span className="vdd-kpi-sub">
              {data.leads.length} {data.leads.length === 1 ? 'lead' : 'leads'} • {data.quotes.length} {data.quotes.length === 1 ? 'quote' : 'quotes'}
            </span>
          </article>
        </div>

        {/* Row 2: Money In vs Out Column Chart + Ring Breakdown */}
        <div className="vdd-charts-grid">
          <figure className="vdd-panel vdd-panel-wide">
            <div className="vdd-panel-head">
              <div>
                <h2 className="vdd-panel-title">Money In vs. Money Out</h2>
                <p className="vdd-panel-sub">Standing bars show cash received next to money spent</p>
              </div>
              <div className="segmented-control" style={{ padding: '2px' }}>
                {(['7d', '30d', 'fy'] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    className={`segmented-pill ${cashPeriod === p ? 'active' : ''}`}
                    aria-pressed={cashPeriod === p}
                    style={{ fontSize: '10.5px', padding: '3px 9px' }}
                    onClick={() => setCashPeriod(p)}
                  >
                    {p.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="vdd-bar-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                role="img"
                aria-label={`Money in versus money out column chart for ${vertical} (${cashPeriod.toUpperCase()})`}
                className="vdd-bar-svg"
              >
                {/* Horizontal grid guides */}
                {yTicks.map(t => {
                  const y = padT + plotH * (1 - t);
                  const valRupees = t * cfMax * 1000;
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke={t === 0 ? 'rgba(94,32,4,0.2)' : 'rgba(94,32,4,0.08)'}
                        strokeDasharray={t === 0 ? undefined : '3 3'}
                      />
                      {cfHasActivity && (
                        <text
                          x={padL - 7}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="9.5"
                          fontFamily="var(--font-family-number)"
                          fill="var(--text-light)"
                        >
                          {t === 0 ? '₹0' : formatInrShort(valRupees)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Grouped upright column pairs */}
                {cfPoints.map((pt, idx) => {
                  const groupX = padL + idx * slotW + slotW / 2;
                  const inH = pt.income > 0 ? Math.max(6, (pt.income / cfMax) * plotH) : 14;
                  const exH = pt.expense > 0 ? Math.max(6, (pt.expense / cfMax) * plotH) : 14;
                  const inX = groupX - colW - 2;
                  const exX = groupX + 2;
                  const isActive = hoveredIdx === idx;
                  const baseLineY = padT + plotH;

                  return (
                    <g
                      key={pt.day}
                      tabIndex={0}
                      role="img"
                      aria-label={`${pt.day}: Money in ${formatInrShort(pt.income * 1000)}, Money out ${formatInrShort(pt.expense * 1000)}`}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onFocus={() => setHoveredIdx(idx)}
                      onBlur={() => setHoveredIdx(null)}
                      onClick={() => setHoveredIdx(idx)}
                      style={{ cursor: 'pointer', outline: 'none' }}
                    >
                      <rect
                        x={padL + idx * slotW + 2}
                        y={padT - 4}
                        width={Math.max(12, slotW - 4)}
                        height={plotH + 28}
                        rx="6"
                        fill={isActive ? 'rgba(253, 103, 2, 0.08)' : 'transparent'}
                        stroke={isActive ? 'rgba(253, 103, 2, 0.45)' : 'none'}
                        strokeWidth="1.2"
                      />
                      {/* Money In column */}
                      {pt.income > 0 ? (
                        <rect
                          x={inX}
                          y={baseLineY - inH}
                          width={colW}
                          height={inH}
                          rx="4"
                          fill="#fd6702"
                        />
                      ) : (
                        <rect
                          x={inX}
                          y={baseLineY - 14}
                          width={colW}
                          height={14}
                          rx="4"
                          fill="rgba(253,103,2,0.06)"
                          stroke="rgba(253,103,2,0.22)"
                          strokeDasharray="2 2"
                        />
                      )}

                      {/* Money Out column */}
                      {pt.expense > 0 ? (
                        <rect
                          x={exX}
                          y={baseLineY - exH}
                          width={colW}
                          height={exH}
                          rx="4"
                          fill="#5e2004"
                        />
                      ) : (
                        <rect
                          x={exX}
                          y={baseLineY - 14}
                          width={colW}
                          height={14}
                          rx="4"
                          fill="rgba(94,32,4,0.04)"
                          stroke="rgba(94,32,4,0.18)"
                          strokeDasharray="2 2"
                        />
                      )}

                      {/* Period X label */}
                      <text
                        x={groupX}
                        y={baseLineY + 17}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={isActive ? '700' : '500'}
                        fill={isActive ? 'var(--text-main)' : 'var(--text-muted)'}
                      >
                        {pt.day.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {!cfHasActivity && (
                <div className="vdd-empty-chart-overlay">
                  <span>No cash movement in this {cashPeriod.toUpperCase()} window yet</span>
                </div>
              )}

              {cfHasActivity && hoveredPoint && (
                <div className="vdd-chart-tooltip" role="status" aria-live="polite">
                  <strong>{hoveredPoint.day}</strong>
                  <span style={{ color: '#c2410c' }}>In: {formatInrShort(hoveredPoint.income * 1000)}</span>
                  <span style={{ color: '#5e2004' }}>Out: {formatInrShort(hoveredPoint.expense * 1000)}</span>
                </div>
              )}
            </div>

            <figcaption className="vdd-figcaption">
              <span>
                <span className="vertical-legend-swatch" style={{ background: '#fd6702' }} aria-hidden="true" /> Money In
                &nbsp;&nbsp;
                <span className="vertical-legend-swatch" style={{ background: '#5e2004' }} aria-hidden="true" /> Money Out
              </span>
              <span>Cash balance: <strong>{formatInrShort(data.cashflow.totalBalance)}</strong></span>
            </figcaption>
          </figure>

          {/* Chart B: Native <progress> ring + legend breakdown */}
          <article className="vdd-panel vdd-panel-narrow">
            <div className="vdd-panel-head">
              <div>
                <h2 className="vdd-panel-title">
                  {ringMode === 'bills' ? 'Bill Collection' : 'Spending Split'}
                </h2>
                <p className="vdd-panel-sub">
                  {ringMode === 'bills'
                    ? 'Paid vs. waiting to collect'
                    : 'Where money went (last 30 days)'}
                </p>
              </div>
              <div className="segmented-control" style={{ padding: '2px' }}>
                <button
                  type="button"
                  className={`segmented-pill ${ringMode === 'bills' ? 'active' : ''}`}
                  aria-pressed={ringMode === 'bills'}
                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                  onClick={() => setRingMode('bills')}
                >
                  Bills
                </button>
                <button
                  type="button"
                  className={`segmented-pill ${ringMode === 'spending' ? 'active' : ''}`}
                  aria-pressed={ringMode === 'spending'}
                  style={{ fontSize: '10.5px', padding: '3px 8px' }}
                  onClick={() => setRingMode('spending')}
                >
                  Spend
                </button>
              </div>
            </div>

            <div className="vdd-ring-layout">
              <div className="vdd-progress-ring-wrap">
                <progress
                  className="vdd-progress-ring"
                  value={ringProgressValue}
                  max={100}
                  aria-label={ringMode === 'bills' ? `Customer bills collected for ${vertical}` : `Largest expense share for ${vertical}`}
                  aria-valuetext={ringMode === 'bills' ? `${data.collectionPct}% collected` : `${ringCenterTop} spent`}
                  style={
                    {
                      '--vdd-ring-val': ringProgressValue,
                      '--fill-color': ringColor
                    } as React.CSSProperties
                  }
                />
                <div className="vdd-progress-ring-content" aria-hidden="true">
                  <strong>{ringCenterTop}</strong>
                  <span>{ringCenterSub}</span>
                </div>
              </div>

              <div className="vdd-ring-rows">
                {ringRows.map(row => (
                  <div key={row.label} className="vdd-ring-row">
                    <div className="vdd-ring-row-head">
                      <span className="vdd-ring-row-label">
                        <span className="vertical-legend-swatch" style={{ background: row.color }} aria-hidden="true" />
                        {row.label}
                      </span>
                      <strong>{formatInrShort(row.amount)}</strong>
                    </div>
                    <div className="simple-bar-track" style={{ blockSize: '6px' }}>
                      <div
                        className="simple-bar-fill"
                        style={{
                          inlineSize: `${row.pct > 0 ? Math.max(5, Math.min(100, row.pct)) : 0}%`,
                          background: row.color
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>

        {/* Row 3: Sales Journey Funnel + Jobs Progress & Team Health */}
        <div className="vdd-charts-grid">
          <article className="vdd-panel vdd-panel-narrow">
            <div className="vdd-panel-head">
              <div>
                <h2 className="vdd-panel-title">Sales Step Ladder</h2>
                <p className="vdd-panel-sub">How customer inquiries turn into real bills</p>
              </div>
            </div>

            <div className="vdd-funnel-list">
              {funnelSteps.map((step, idx) => {
                const widthPct = step.count > 0 ? Math.max(10, Math.round((step.count / maxFunnelCount) * 100)) : 0;
                const prevCount = idx > 0 ? funnelSteps[idx - 1].count : 0;
                const stepRate = idx > 0 && prevCount > 0 ? Math.round((step.count / prevCount) * 100) : null;

                return (
                  <div key={step.label} className="vdd-funnel-row">
                    <div className="vdd-funnel-meta">
                      <span className="vdd-funnel-name">
                        <span className="vdd-step-num" style={{ background: step.color }} aria-hidden="true">
                          {idx + 1}
                        </span>
                        {step.label}
                      </span>
                      <span className="vdd-funnel-values">
                        <strong>{step.count}</strong>
                        <span className="vdd-funnel-money">{formatInrShort(step.value)}</span>
                        {stepRate !== null && (
                          <span className="vdd-funnel-rate">{stepRate}%</span>
                        )}
                      </span>
                    </div>
                    <div className="simple-bar-track" style={{ blockSize: '9px' }}>
                      <div
                        className="simple-bar-fill"
                        style={{ inlineSize: `${widthPct}%`, background: step.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="vdd-panel vdd-panel-wide">
            <div className="vdd-panel-head">
              <div>
                <h2 className="vdd-panel-title">Active Jobs &amp; Team Readiness</h2>
                <p className="vdd-panel-sub">Work progress, budget usage, staff, and stock alerts</p>
              </div>
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.1)', borderRadius: '9999px' }}
                onClick={() => handleJump('projects')}
              >
                <span>All Jobs ({data.projects.length})</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>

            {data.projects.length === 0 ? (
              <div className="vdd-jobs-empty">
                <CheckCircle2 size={18} color="#9c7a67" aria-hidden="true" />
                <div>
                  <strong>No live jobs running in {vertical} yet</strong>
                  <span>Once a customer purchase order is verified, jobs and budget bars show up here.</span>
                </div>
              </div>
            ) : (
              <div className="vdd-jobs-list">
                {data.projects.slice(0, 4).map(p => {
                  const used = p.actualCost + p.committedCost;
                  const budgetPct = p.budgetApproved > 0 ? Math.min(100, Math.round((used / p.budgetApproved) * 100)) : 0;
                  const overBudget = p.budgetApproved > 0 && used > p.budgetApproved;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="vdd-job-row"
                      onClick={() => handleJump({ tab: 'projects', projectCode: p.code })}
                    >
                      <div className="vdd-job-head">
                        <strong>{p.name}</strong>
                        <span className={`status-pill ${p.status === 'At Risk' || overBudget ? 'alert' : p.status === 'Completed' || p.status === 'Closed' ? 'completed' : 'info'}`} style={{ fontSize: '10px' }}>
                          {overBudget ? 'Over Budget' : p.status}
                        </span>
                      </div>
                      <div className="vdd-job-bars">
                        <div className="vdd-job-bar-item">
                          <div className="vdd-job-bar-label">
                            <span>Work Done</span>
                            <strong>{p.progressPercent}%</strong>
                          </div>
                          <div className="simple-bar-track" style={{ blockSize: '6px' }}>
                            <div className="simple-bar-fill" style={{ inlineSize: `${p.progressPercent}%`, background: '#059669' }} />
                          </div>
                        </div>
                        <div className="vdd-job-bar-item">
                          <div className="vdd-job-bar-label">
                            <span>Budget Used</span>
                            <strong style={{ color: overBudget ? '#b91c1c' : undefined }}>
                              {formatInrShort(used)} / {formatInrShort(p.budgetApproved)}
                            </strong>
                          </div>
                          <div className="simple-bar-track" style={{ blockSize: '6px' }}>
                            <div
                              className="simple-bar-fill"
                              style={{
                                inlineSize: `${budgetPct}%`,
                                background: overBudget ? '#dc2626' : budgetPct > 85 ? '#d97706' : '#0284c7'
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Team & Operational Health Strip */}
            <div className="vdd-health-strip">
              <div className="vdd-health-pill">
                <Users size={14} color="#5e2004" aria-hidden="true" />
                <span>
                  <strong>{data.allStaff.length}</strong> staff ({data.dedicatedStaff.length} team + {data.sharedStaff.length} all-company)
                </span>
              </div>
              <div className={`vdd-health-pill${data.lowStockCount > 0 ? ' is-warn' : ' is-ok'}`}>
                <Boxes size={14} aria-hidden="true" />
                <span>
                  <strong>{data.lowStockCount}</strong> low stock items
                </span>
              </div>
              <div className={`vdd-health-pill${data.pendingApprovalsCount > 0 ? ' is-warn' : ' is-ok'}`}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  <strong>{data.pendingApprovalsCount}</strong> waiting approvals
                </span>
              </div>
            </div>
          </article>
        </div>

        {/* Row 4: Accessible Exact-Numbers Data Table */}
        <details className="vdd-data-details">
          <summary className="vdd-data-summary">See exact numbers in a table</summary>
          <div className="table-container" tabIndex={0} role="region" aria-label={`Exact metrics table for ${vertical}`}>
            <table className="modern-table">
              <caption>Live summary numbers for {vertical}</caption>
              <thead>
                <tr>
                  <th scope="col">Measure</th>
                  <th scope="col">Value</th>
                  <th scope="col">Plain Meaning</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Money Billed</td>
                  <td className="num-font">₹{summary.invoicedRevenue.toLocaleString('en-IN')}</td>
                  <td>Total statutory tax bills issued to customers</td>
                </tr>
                <tr>
                  <td>Costs Spent</td>
                  <td className="num-font">₹{summary.totalCosts.toLocaleString('en-IN')}</td>
                  <td>Purchase orders and site expenses recorded</td>
                </tr>
                <tr>
                  <td>Profit Left</td>
                  <td className="num-font">₹{summary.netProfit.toLocaleString('en-IN')} ({summary.marginPercent}%)</td>
                  <td>Money billed minus costs spent</td>
                </tr>
                <tr>
                  <td>Bills Paid / Coming Due / Overdue</td>
                  <td className="num-font">
                    ₹{data.paidAmt.toLocaleString('en-IN')} / ₹{data.pendingDueAmt.toLocaleString('en-IN')} / ₹{data.overdueAmt.toLocaleString('en-IN')}
                  </td>
                  <td>{data.collectionPct}% of issued bills are already in the bank</td>
                </tr>
                <tr>
                  <td>Sales Pipeline</td>
                  <td className="num-font">
                    {data.leads.length} leads • {data.sentQuotes.length} quotes sent • {data.wonCount} won
                  </td>
                  <td>Total inquiry value: ₹{data.leadsValue.toLocaleString('en-IN')}</td>
                </tr>
                <tr>
                  <td>Jobs &amp; Alerts</td>
                  <td className="num-font">
                    {summary.activeProjectsCount} active • {data.atRiskCount} at risk • {data.lowStockCount} low stock • {data.pendingApprovalsCount} approvals
                  </td>
                  <td>Team size: {data.allStaff.length} ({data.dedicatedStaff.length} dedicated, {data.sharedStaff.length} shared)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </div>

      {/* Footer Quick Jump Buttons */}
      <footer className="vdd-footer">
        <button type="button" className="btn-secondary" onClick={() => handleJump('projects')}>
          Open Jobs <ArrowRight size={13} aria-hidden="true" />
        </button>
        <button type="button" className="btn-secondary" onClick={() => handleJump('commercial')}>
          Open Sales &amp; Quotes <ArrowRight size={13} aria-hidden="true" />
        </button>
        <button type="button" className="btn-secondary" onClick={() => handleJump({ tab: 'finance', subTab: 'invoices' })}>
          Open Bills <ArrowRight size={13} aria-hidden="true" />
        </button>
        <button type="button" className="btn-primary" onClick={() => handleJump('analytics')}>
          Open Insights <ArrowRight size={13} aria-hidden="true" />
        </button>
      </footer>
    </NativeModalDialog>
  );
};
