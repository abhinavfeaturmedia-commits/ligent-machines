import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  DollarSign,
  Shield,
  PiggyBank,
  Compass,
  AlertTriangle,
  Boxes,
  Receipt,
  Globe,
  ArrowRight,
  Trophy,
  FileSpreadsheet,
  TrendingUp,
  UserPlus,
  Clock,
  Target,
  Briefcase
} from 'lucide-react';
import { CashflowChart } from '../components/CashflowChart';
import { ExpenseRings } from '../components/ExpenseRings';
import { PriorityStrip, KpiSummaryGrid } from '../components/dashboards/DashboardPrimitives';
import { StackedHealthCard } from '../components/dashboards/RoleCharts';
import { VerticalOverviewStrip } from '../components/dashboards/VerticalOverviewStrip';
import { VerticalDetailDialog } from '../components/dashboards/VerticalDetailDialog';
import { RevenueTrajectoryCard } from '../components/dashboards/RevenueTrajectoryCard';
import { DivisionCompareCard } from '../components/dashboards/DivisionCompareCard';
import { SalesPipelineCard } from '../components/dashboards/SalesPipelineCard';
import { ActiveJobsCard } from '../components/dashboards/ActiveJobsCard';
import { ExecutiveInsightsCard } from '../components/dashboards/ExecutiveInsightsCard';
import { formatSmartInr, pluralize, safePercent } from '../components/dashboards/dashboardFormat';
import { industrialStore } from '../services/store';
import { AnalyticsTimeframe, UserRole, BusinessScope, BusinessVertical, NavigationIntent } from '../types';
import { isStatutoryTaxInvoice } from '../utils/documentFormatting';
import { StorekeeperDashboard } from './dashboards/StorekeeperDashboard';
import { ShopSupervisorDashboard } from './dashboards/ShopSupervisorDashboard';
import { SalesLeadDashboard } from './dashboards/SalesLeadDashboard';
import { ProjectManagerDashboard } from './dashboards/ProjectManagerDashboard';
import { ProcurementDashboard } from './dashboards/ProcurementDashboard';
import { FinanceDashboard } from './dashboards/FinanceDashboard';
import { AdminDashboard } from './dashboards/AdminDashboard';

interface DashboardViewProps {
  onOpenDirectorBriefing: () => void;
  onNavigateToTab: (tab: NavigationIntent | any) => void;
  onOpenGrnModal?: (poNumber?: string) => void;
  onOpenSiteExpenseModal?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenDirectorBriefing,
  onNavigateToTab,
  onOpenGrnModal,
  onOpenSiteExpenseModal
}) => {
  const [currentRole, setCurrentRole] = useState<UserRole>(() => industrialStore.getCurrentRole());
  const [businessScope, setBusinessScope] = useState<BusinessScope>(() => industrialStore.getBusinessScope());
  const [selectedVertical, setSelectedVertical] = useState<BusinessVertical | null>(null);
  const [analyticsWindow, setAnalyticsWindow] = useState<AnalyticsTimeframe>('fy');
  const [dataRevision, setDataRevision] = useState<number>(() => industrialStore.getDataRevision());

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      const nextScope = industrialStore.getBusinessScope();
      const nextRevision = industrialStore.getDataRevision();
      setCurrentRole(prev => (prev === nextRole ? prev : nextRole));
      setBusinessScope(prev => (prev === nextScope ? prev : nextScope));
      setDataRevision(prev => (prev === nextRevision ? prev : nextRevision));
    });
    return unsub;
  }, []);

  // Stable callbacks so React.memo prevents unrelated chart redraws on local state changes
  const handleSelectVertical = useCallback((vertical: BusinessVertical) => {
    setSelectedVertical(vertical);
  }, []);
  const handleResetScope = useCallback(() => {
    industrialStore.setBusinessScope('ALL');
  }, []);
  const handleOpenAnalytics = useCallback(() => {
    onNavigateToTab('analytics');
  }, [onNavigateToTab]);
  const handleOpenInvoices = useCallback((statusFilter?: string) => {
    onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: statusFilter || 'all' });
  }, [onNavigateToTab]);
  const handleOpenQuotes = useCallback(() => {
    onNavigateToTab({ tab: 'commercial', subTab: 'quotes' });
  }, [onNavigateToTab]);
  const handleOpenProcurementPos = useCallback(() => {
    onNavigateToTab({ tab: 'procurement', subTab: 'pos' });
  }, [onNavigateToTab]);
  const handleCashflowQuickAction = useCallback((target: 'invoices' | 'sales') => {
    if (target === 'invoices') {
      onNavigateToTab({ tab: 'finance', subTab: 'invoices' });
    } else {
      onNavigateToTab({ tab: 'commercial', subTab: 'quotes' });
    }
  }, [onNavigateToTab]);

  // Compute Director executive analytics & ledger summaries unconditionally before role early-returns (Rules of Hooks)
  const analytics = useMemo(
    () => (currentRole === 'Director' ? industrialStore.getExecutiveAnalytics(analyticsWindow, businessScope) : null),
    [currentRole, analyticsWindow, businessScope, dataRevision]
  );

  const monthSpend = useMemo(
    () => (currentRole === 'Director' ? industrialStore.getDynamicExpenseBreakdown('Month', businessScope) : null),
    [currentRole, businessScope, dataRevision]
  );

  const directorLedger = useMemo(() => {
    if (currentRole !== 'Director') return null;
    const metricsSummary = industrialStore.getBusinessMetricsSummary();
    const businessUnits = industrialStore.getBusinessUnits();
    const inventory = industrialStore.getInventory();
    const projects = industrialStore.getProjects();
    const allProjects = industrialStore.getAllProjects();
    const invoices = industrialStore.getInvoices().filter(isStatutoryTaxInvoice);
    const quotations = industrialStore.getQuotations();
    const allQuotations = industrialStore.getAllQuotations();
    const purchaseOrders = industrialStore.getPurchaseOrders();
    const sysSettings = industrialStore.getSystemSettings();
    const defaultIncentivePct = industrialStore.getDefaultIncentivePercentage();

    const lowStockItems = inventory.filter(i => i.available <= i.minThreshold);
    const overdueInvoices = invoices.filter(i => i.status === 'Overdue');
    const pendingApprovals = industrialStore.getApprovals().filter(a => a.status === 'Pending');
    const pendingQuoteApprovals = quotations.filter(q => q.isCurrent && q.status === 'Pending Approval').length;
    const openPosCount = purchaseOrders.filter(
      po => po.status === 'Approved' || po.status === 'Issued' || po.status === 'Pending Approval'
    ).length;
    const lockedPosCount = purchaseOrders.filter(po => po.status === 'Locked: Overrun').length;

    const atRiskProjects = projects.filter(
      p => p.status === 'At Risk' || (p.budgetApproved > 0 && p.actualCost + p.committedCost > p.budgetApproved)
    );
    const planningProjects = projects.filter(p => p.status === 'Planning');
    const completedProjects = projects.filter(p => p.status === 'Completed' || p.status === 'Closed');
    const blockedProjects = projects.filter(p => Boolean(p.mainBlocker));
    const firstUrgentProject = blockedProjects[0] || atRiskProjects[0] || projects[0];

    const teamUsers = industrialStore.getUsers();
    const savingsSummary = industrialStore.getTotalCostSavingsSummary();
    const totalOverdueAmount = overdueInvoices.reduce((s, i) => s + (i.balanceDue || 0), 0);
    const totalPaidAmount = invoices.reduce((s, i) => s + (i.amountPaid || 0), 0);
    const totalPendingDue = invoices
      .filter(i => i.status !== 'Overdue' && i.status !== 'Paid')
      .reduce((s, i) => s + (i.balanceDue || 0), 0);
    const totalInvoicedAll = totalPaidAmount + totalPendingDue + totalOverdueAmount;
    const collectionPct = safePercent(totalPaidAmount, totalInvoicedAll);

    const totalNeedsAttention =
      pendingApprovals.length + atRiskProjects.length + overdueInvoices.length + lowStockItems.length;

    const staffCountByVertical = metricsSummary.verticals.reduce(
      (acc, v) => {
        acc[v.unit.name] = teamUsers.filter(
          u => u.assignedBusiness === v.unit.name || u.assignedBusiness === 'ALL'
        ).length;
        return acc;
      },
      {} as Record<BusinessVertical, number>
    );

    const planningCountByVertical = metricsSummary.verticals.reduce(
      (acc, v) => {
        acc[v.unit.name] = allProjects.filter(
          p => p.vertical === v.unit.name && p.status === 'Planning'
        ).length;
        return acc;
      },
      {} as Record<BusinessVertical, number>
    );

    const quotesValueByVertical = metricsSummary.verticals.reduce(
      (acc, v) => {
        acc[v.unit.name] = Math.round(
          allQuotations
            .filter(q => q.vertical === v.unit.name && q.isCurrent && q.status !== 'Rejected' && q.status !== 'Lost')
            .reduce((s, q) => s + q.totalAmount, 0)
        );
        return acc;
      },
      {} as Record<BusinessVertical, number>
    );

    return {
      metricsSummary,
      businessUnits,
      inventory,
      projects,
      sysSettings,
      defaultIncentivePct,
      lowStockItems,
      overdueInvoices,
      pendingApprovals,
      pendingQuoteApprovals,
      openPosCount,
      lockedPosCount,
      atRiskProjects,
      planningProjects,
      completedProjects,
      firstUrgentProject,
      teamUsers,
      savingsSummary,
      totalOverdueAmount,
      totalPaidAmount,
      totalPendingDue,
      totalInvoicedAll,
      collectionPct,
      totalNeedsAttention,
      staffCountByVertical,
      planningCountByVertical,
      quotesValueByVertical
    };
  }, [currentRole, businessScope, dataRevision]);

  /* =========================================================================
     ROLE-SPECIFIC DEDICATED DASHBOARDS (1-7)
     ========================================================================= */
  if (currentRole === 'Storekeeper') {
    return (
      <StorekeeperDashboard
        onNavigateToTab={onNavigateToTab}
        onOpenGrnModal={onOpenGrnModal}
      />
    );
  }

  if (currentRole === 'Shop Supervisor') {
    return (
      <ShopSupervisorDashboard
        businessScope={businessScope}
        onNavigateToTab={onNavigateToTab}
        onOpenSiteExpenseModal={onOpenSiteExpenseModal}
      />
    );
  }

  if (currentRole === 'Project Manager') {
    return (
      <ProjectManagerDashboard
        businessScope={businessScope}
        onNavigateToTab={onNavigateToTab}
        onOpenSiteExpenseModal={onOpenSiteExpenseModal}
      />
    );
  }

  if (currentRole === 'Procurement Officer') {
    return (
      <ProcurementDashboard
        businessScope={businessScope}
        onNavigateToTab={onNavigateToTab}
      />
    );
  }

  if (currentRole === 'Finance Lead') {
    return <FinanceDashboard onNavigateToTab={onNavigateToTab} />;
  }

  if (currentRole === 'Sales Lead') {
    return <SalesLeadDashboard onNavigateToTab={onNavigateToTab} />;
  }

  if (currentRole === 'Admin') {
    return <AdminDashboard onNavigateToTab={onNavigateToTab} />;
  }

  /* =========================================================================
     8. DIRECTOR EXECUTIVE COMMAND OVERVIEW (100% LIVE ERP LEDGER DATA)
     ========================================================================= */
  if (!directorLedger || !analytics || !monthSpend) {
    return null;
  }

  const {
    metricsSummary,
    businessUnits,
    inventory,
    projects,
    sysSettings,
    defaultIncentivePct,
    lowStockItems,
    overdueInvoices,
    pendingApprovals,
    pendingQuoteApprovals,
    openPosCount,
    lockedPosCount,
    atRiskProjects,
    planningProjects,
    completedProjects,
    firstUrgentProject,
    teamUsers,
    savingsSummary,
    totalOverdueAmount,
    totalPaidAmount,
    totalPendingDue,
    totalInvoicedAll,
    collectionPct,
    totalNeedsAttention,
    staffCountByVertical,
    planningCountByVertical,
    quotesValueByVertical
  } = directorLedger;

  const isDirector = industrialStore.isDirector();
  const isConsolidated = isDirector && businessScope === 'ALL';
  const scopeLabel = isConsolidated ? 'All Divisions' : businessScope;

  const activeVerticalMetrics = !isConsolidated
    ? metricsSummary.verticals.find(v => v.unit.name === businessScope)
    : null;

  const displayIncome = isConsolidated
    ? metricsSummary.group.totalIncome
    : (activeVerticalMetrics?.invoicedRevenue || 0);

  const displayExpense = isConsolidated
    ? metricsSummary.group.totalExpense
    : (activeVerticalMetrics?.totalCosts || 0);

  const displaySavings = isConsolidated
    ? metricsSummary.group.netProfit
    : (activeVerticalMetrics?.netProfit || 0);

  const displayMargin = isConsolidated
    ? metricsSummary.group.avgMarginPercent
    : (activeVerticalMetrics?.marginPercent || 0);

  const displayActiveProjects = isConsolidated
    ? metricsSummary.group.totalActiveProjects
    : (activeVerticalMetrics?.activeProjectsCount || 0);

  // Gauge meter geometry for the 4 KPI cards
  const marginFloor = sysSettings.marginFloor ?? 20;
  const marginMeterMax = Math.max(40, marginFloor * 2);
  const marginFillPct = displayMargin > 0 ? Math.min(100, Math.round((displayMargin / marginMeterMax) * 100)) : 0;
  const marginTargetPct = Math.round((marginFloor / marginMeterMax) * 100);

  const totalJobsForMeter = Math.max(1, projects.length);
  const bonusTotal = savingsSummary.totalIncentivesDisbursed + savingsSummary.totalRetainedGain;
  const bonusSharePct = bonusTotal > 0 ? safePercent(savingsSummary.totalIncentivesDisbursed, bonusTotal) : defaultIncentivePct;
  const keptSharePct = 100 - bonusSharePct;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* ZONE 1: 4 Standing Business Vertical Graphs (Money | Pipeline toggle) */}
      <VerticalOverviewStrip
        verticals={metricsSummary.verticals}
        staffCountByVertical={staffCountByVertical}
        planningCountByVertical={planningCountByVertical}
        quotesValueByVertical={quotesValueByVertical}
        businessScope={businessScope}
        onSelectVertical={handleSelectVertical}
        onResetScope={handleResetScope}
      />

      {/* ZONE 2: Today's Priorities (Pre-filtered 1-click navigation + singular/plural fix) */}
      <PriorityStrip
        attentionCount={totalNeedsAttention}
        leftExtra={
          !isConsolidated ? (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11.5px', padding: '4px 11px', borderRadius: '9999px' }}
              onClick={() => industrialStore.setBusinessScope('ALL')}
            >
              Showing {businessScope} · Reset to All
            </button>
          ) : undefined
        }
        rightActions={
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('staff')}
            >
              <UserPlus size={13} color="#c2410c" aria-hidden="true" />
              <span>Staff &amp; Logins ({teamUsers.length})</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('reports')}
            >
              <FileSpreadsheet size={13} color="#059669" aria-hidden="true" />
              <span>Reports</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={onOpenDirectorBriefing}
            >
              <span>Daily Summary</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </>
        }
        items={[
          {
            id: 'approvals',
            title: 'Approvals',
            subtitle: pendingApprovals.length > 0 ? `${pendingApprovals.length} waiting your Yes/No` : 'Nothing waiting',
            icon: <Shield size={15} aria-hidden="true" />,
            toneBg: pendingApprovals.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: pendingApprovals.length > 0 ? '#d97706' : '#059669',
            count: pendingApprovals.length,
            isUrgent: pendingApprovals.length > 0,
            onClick: () => onNavigateToTab('approvals')
          },
          {
            id: 'at-risk',
            title: 'Jobs Needing Help',
            subtitle: atRiskProjects.length > 0 ? `${atRiskProjects.length} delayed or over budget` : 'All on schedule',
            icon: <AlertTriangle size={15} aria-hidden="true" />,
            toneBg: atRiskProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: atRiskProjects.length > 0 ? '#dc2626' : '#059669',
            count: atRiskProjects.length,
            isUrgent: atRiskProjects.length > 0,
            onClick: () => onNavigateToTab({ tab: 'projects', statusFilter: atRiskProjects.length > 0 ? 'at-risk' : 'all' })
          },
          {
            id: 'overdue',
            title: 'Overdue Bills',
            subtitle: overdueInvoices.length > 0 ? `${formatSmartInr(totalOverdueAmount)} past due` : 'All bills on time',
            icon: <Receipt size={15} aria-hidden="true" />,
            toneBg: overdueInvoices.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: overdueInvoices.length > 0 ? '#ea580c' : '#059669',
            count: overdueInvoices.length,
            isUrgent: overdueInvoices.length > 0,
            onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: overdueInvoices.length > 0 ? 'overdue' : 'all' })
          },
          {
            id: 'low-stock',
            title: 'Low Warehouse Stock',
            subtitle: lowStockItems.length > 0 ? `${lowStockItems.length} ${pluralize(lowStockItems.length, 'item')} running low` : 'Stock levels healthy',
            icon: <Boxes size={15} aria-hidden="true" />,
            toneBg: lowStockItems.length > 0 ? '#f0f9ff' : '#ecfdf5',
            toneColor: lowStockItems.length > 0 ? '#0284c7' : '#059669',
            count: lowStockItems.length,
            onClick: () => onNavigateToTab({ tab: 'inventory', statusFilter: lowStockItems.length > 0 ? 'low' : 'all' })
          }
        ]}
      />

      {teamUsers.length <= 1 && (
        <div
          style={{
            background: 'linear-gradient(135deg, #fffaf7 0%, #fff3eb 100%)',
            border: '1px solid rgba(253, 103, 2, 0.28)',
            borderRadius: '14px',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: '1 1 300px' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '9px', background: '#c2410c', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <UserPlus size={16} aria-hidden="true" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#240d03' }}>
                Add Your Staff Members &amp; Allocate Logins
              </div>
              <div style={{ fontSize: '12px', color: '#5c3a28', marginTop: '1px' }}>
                Only your Director account is set up right now. Create separate login emails, passwords, and division permissions for your team.
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ fontSize: '12.5px', padding: '8px 16px', whiteSpace: 'nowrap' }}
            onClick={() => onNavigateToTab('staff')}
          >
            <UserPlus size={14} aria-hidden="true" />
            <span>Open Staff &amp; Logins</span>
          </button>
        </div>
      )}

      {/* ZONE 3: 4 Core KPI Cards with Mini Visual Gauges + Commercial Pulse Strip */}
      <KpiSummaryGrid
        items={[
          {
            id: 'billed',
            label: 'Money Billed',
            value: formatSmartInr(displayIncome, { exactUnderLakh: true }),
            sublabel: isConsolidated ? 'Total billed across all 4 divisions' : `Billed in ${businessScope}`,
            badgeText: totalInvoicedAll > 0 ? `${collectionPct}% Collected` : 'No Bills',
            badgeTone: totalInvoicedAll > 0 ? (collectionPct >= 75 ? 'completed' : 'info') : 'neutral',
            icon: <DollarSign size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669',
            meter: {
              segments: [
                { pct: safePercent(totalPaidAmount, totalInvoicedAll), color: '#059669', label: 'Paid' },
                { pct: safePercent(totalPendingDue, totalInvoicedAll), color: '#0284c7', label: 'Coming Due' },
                { pct: safePercent(totalOverdueAmount, totalInvoicedAll), color: '#dc2626', label: 'Overdue' }
              ],
              caption: totalInvoicedAll > 0 ? `${formatSmartInr(totalPaidAmount)} in bank` : 'Paid · Due · Overdue'
            },
            onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })
          },
          {
            id: 'spent',
            label: 'Spent & Ordered',
            value: formatSmartInr(displayExpense, { exactUnderLakh: true }),
            sublabel: 'Supplier orders and site expenses',
            badgeText: lockedPosCount > 0 ? `${lockedPosCount} Locked` : openPosCount > 0 ? `${openPosCount} Open POs` : 'Tracked',
            badgeTone: lockedPosCount > 0 ? 'alert' : 'neutral',
            icon: <Shield size={14} aria-hidden="true" />,
            iconBg: '#fef2f2',
            iconColor: '#dc2626',
            meter: {
              segments: monthSpend.categories.map(c => ({
                pct: c.percent,
                color: c.color,
                label: `${c.name}: ${c.percent}%`
              })),
              caption: monthSpend.totalExpense > 0 ? `${formatSmartInr(monthSpend.totalExpense)} this month` : 'Materials · Parts · Site'
            },
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })
          },
          {
            id: 'profit',
            label: 'Profit Margin',
            value: formatSmartInr(displaySavings, { exactUnderLakh: true }),
            valueColor: displaySavings < 0 ? '#b91c1c' : undefined,
            sublabel: displayMargin >= marginFloor
              ? `Healthy (above ${marginFloor}% target)`
              : `Below ${marginFloor}% target`,
            badgeText: `${displayMargin.toFixed(1)}%`,
            badgeTone: displayMargin >= marginFloor ? 'completed' : displayIncome > 0 ? 'warning' : 'neutral',
            icon: <PiggyBank size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669',
            meter: {
              segments: [{ pct: marginFillPct, color: displayMargin >= marginFloor ? '#059669' : '#d97706' }],
              targetMarkPercent: marginTargetPct,
              caption: `Goal marker: ${marginFloor}%`
            },
            onClick: () => onNavigateToTab('analytics')
          },
          {
            id: 'jobs',
            label: 'Active Jobs',
            value: `${displayActiveProjects}`,
            valueUnit: pluralize(displayActiveProjects, 'Project'),
            sublabel: planningProjects.length > 0
              ? `${planningProjects.length} in planning · ${completedProjects.length} completed`
              : isConsolidated
                ? 'Running across workshop & sites'
                : `Active in ${businessScope}`,
            badgeText: planningProjects.length > 0 && displayActiveProjects === 0
              ? `${planningProjects.length} Planning`
              : `${displayActiveProjects} Live`,
            badgeTone: displayActiveProjects > 0 ? 'completed' : planningProjects.length > 0 ? 'info' : 'neutral',
            icon: <Compass size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7',
            meter: {
              segments: [
                { pct: safePercent(planningProjects.length, totalJobsForMeter), color: '#0284c7', label: 'Planning' },
                { pct: safePercent(Math.max(0, displayActiveProjects - atRiskProjects.length), totalJobsForMeter), color: '#059669', label: 'On Track' },
                { pct: safePercent(atRiskProjects.length, totalJobsForMeter), color: '#dc2626', label: 'At Risk' }
              ],
              caption: projects.length > 0 ? `${projects.length} total tracked` : 'No jobs yet'
            },
            onClick: () => onNavigateToTab('projects')
          }
        ]}
      />

      {/* Compact Commercial Pulse Strip + Global Analytics Window Selector */}
      <section aria-label="Commercial pulse and analytics timeframe" className="dash-pulse-shell">
        <div className="dash-pulse-metrics">
          <button type="button" className="dash-pulse-item" onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })}>
            <span className="dash-pulse-icon" style={{ background: '#f0f9ff', color: '#0284c7' }} aria-hidden="true">
              <Briefcase size={13} />
            </span>
            <span className="dash-pulse-copy">
              <span className="dash-pulse-label">Open Pipeline</span>
              <strong>{formatSmartInr(analytics.kpis.activePipelineValue)}</strong>
            </span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })}>
            <span className="dash-pulse-icon" style={{ background: '#ecfdf5', color: '#059669' }} aria-hidden="true">
              <Target size={13} />
            </span>
            <span className="dash-pulse-copy">
              <span className="dash-pulse-label">Quote Win Rate</span>
              <strong>{analytics.kpis.quoteWinRatePercent}%</strong>
            </span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })}>
            <span className="dash-pulse-icon" style={{ background: '#fff7ed', color: '#c2410c' }} aria-hidden="true">
              <TrendingUp size={13} />
            </span>
            <span className="dash-pulse-copy">
              <span className="dash-pulse-label">Avg Deal Size</span>
              <strong>{formatSmartInr(analytics.kpis.averageDealSize)}</strong>
            </span>
          </button>

          <button type="button" className="dash-pulse-item" onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}>
            <span className="dash-pulse-icon" style={{ background: '#faf5ff', color: '#7c3aed' }} aria-hidden="true">
              <Clock size={13} />
            </span>
            <span className="dash-pulse-copy">
              <span className="dash-pulse-label">Payment Speed (DSO)</span>
              <strong>
                {analytics.kpis.avgDsoDays} {pluralize(analytics.kpis.avgDsoDays, 'day')}
                <span className="dash-pulse-tag">{analytics.kpis.dsoHealth}</span>
              </strong>
            </span>
          </button>
        </div>

        <div className="dash-pulse-controls">
          <div className="segmented-control" style={{ padding: '2px' }} role="group" aria-label="Analytics timeframe">
            {([
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
              { id: 'fy', label: 'FY' },
              { id: 'all', label: 'All' },
            ] as const).map(opt => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-pill ${analyticsWindow === opt.id ? 'active' : ''}`}
                aria-pressed={analyticsWindow === opt.id}
                style={{ fontSize: '10.5px', padding: '3px 9px' }}
                onClick={() => setAnalyticsWindow(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-ghost dash-chip-link"
            onClick={() => onNavigateToTab('analytics')}
          >
            <span>Full Analytics</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* ZONE 4 & 5: Balanced Visual Analytics Bento Grid */}
      <section aria-label="Visual business charts" className="exec-bento-scope">
        {/* Row 4A: Money In vs Out + Where Money Is Spent */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <CashflowChart onQuickAction={handleCashflowQuickAction} />
          <ExpenseRings onOpenProcurement={handleOpenProcurementPos} />
        </div>

        {/* Row 4B: 6-Month Revenue & Quote Outlook + Division Scoreboard */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <RevenueTrajectoryCard
            trajectory={analytics.trajectory}
            receivablesAging={analytics.receivablesAging}
            targetMargin={analytics.targetMargin ?? marginFloor}
            scopeLabel={scopeLabel}
            onOpenAnalytics={handleOpenAnalytics}
            onOpenInvoices={handleOpenInvoices}
            onOpenSales={handleOpenQuotes}
          />
          <DivisionCompareCard
            verticals={metricsSummary.verticals}
            verticalAnalytics={analytics.verticals}
            quotesValueByVertical={quotesValueByVertical}
            businessScope={businessScope}
            onSelectVertical={handleSelectVertical}
          />
        </div>

        {/* Row 5A: Active Jobs Progress + Sales Pipeline Ladder */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <ActiveJobsCard
            projects={projects}
            businessUnits={businessUnits}
            scopeLabel={scopeLabel}
            isConsolidated={isConsolidated}
            onNavigateToTab={onNavigateToTab}
          />
          <SalesPipelineCard
            funnel={analytics.funnel}
            openPipelineValue={analytics.kpis.activePipelineValue}
            quoteWinRatePercent={analytics.kpis.quoteWinRatePercent}
            averageDealSize={analytics.kpis.averageDealSize}
            pendingQuoteApprovals={pendingQuoteApprovals}
            onNavigateToTab={onNavigateToTab}
          />
        </div>

        {/* Row 5B: Customer Bills Health + Smart Insights & Stock Radar */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <StackedHealthCard
            colSpan="col-5"
            title="Customer Bills Health"
            subtitle="Money already received vs. waiting to collect"
            totalLabel={formatSmartInr(totalInvoicedAll)}
            badgeText={totalInvoicedAll > 0 ? `${collectionPct}% Collected` : 'Awaiting Bills'}
            badgeTone={totalInvoicedAll > 0 ? (collectionPct >= 75 ? 'completed' : 'info') : 'neutral'}
            metaChips={[
              { label: 'DSO', value: `${analytics.kpis.avgDsoDays}d` }
            ]}
            actionLabel="Bills"
            onAction={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}
            slices={[
              {
                label: 'Paid (In Bank)',
                value: totalPaidAmount,
                amountText: formatSmartInr(totalPaidAmount),
                color: '#059669',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'paid' })
              },
              {
                label: 'Coming Due',
                value: totalPendingDue,
                amountText: formatSmartInr(totalPendingDue),
                color: '#0284c7',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'sent' })
              },
              {
                label: 'Overdue',
                value: totalOverdueAmount,
                amountText: formatSmartInr(totalOverdueAmount),
                color: '#dc2626',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'overdue' })
              }
            ]}
            emptyMessage="No customer bills issued yet. Collection splits appear here automatically."
            emptyActionLabel="Bills"
            onEmptyAction={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}
          />
          <ExecutiveInsightsCard
            recommendations={analytics.recommendations}
            marginLeakage={analytics.marginLeakage}
            targetMargin={analytics.targetMargin ?? marginFloor}
            inventory={inventory}
            dormantYardStockValue={analytics.dormantYardStockValue}
            dormantItemsCount={analytics.dormantItemsCount}
            dormantItemsList={analytics.dormantItemsList ?? []}
            openPosCount={openPosCount}
            lockedPosCount={lockedPosCount}
            pendingApprovalsCount={pendingApprovals.length}
            planningProjectsCount={planningProjects.length}
            onNavigateToTab={onNavigateToTab}
          />
        </div>

        {/* Row 6: Director Quick Shortcuts & Team Cost-Saving Bonus (with 80/20 split bar) */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <article className="bento-card col-12 exec-actions-card">
            <div className="card-header-row" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title" style={{ fontSize: '15px' }}>Director Shortcuts &amp; Savings</h2>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Quick decisions &amp; under-budget team reward pool
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost dash-chip-link"
                onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'incentives' })}
              >
                <span>Savings Ledger</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div className="exec-bonus-summary">
              <div className="exec-bonus-header">
                <span className="exec-bonus-title">
                  <Trophy size={14} color="#059669" aria-hidden="true" />
                  <span>Team Cost-Saving Bonus ({defaultIncentivePct}% share)</span>
                </span>
                <span className="status-pill completed" style={{ fontSize: '10px' }}>Active</span>
              </div>

              <div className="exec-bonus-split-bar" role="img" aria-label={`Company keeps ${keptSharePct}%, Team bonus ${bonusSharePct}%`}>
                <div style={{ flexGrow: keptSharePct, background: '#047857' }} />
                <div style={{ flexGrow: bonusSharePct, background: '#34d399' }} />
              </div>

              <div className="exec-bonus-metrics">
                <div>
                  <div className="exec-bonus-stat-label">Total Saved</div>
                  <div className="exec-bonus-stat-val">{formatSmartInr(savingsSummary.totalSavings, { exactUnderLakh: true })}</div>
                </div>
                <div>
                  <div className="exec-bonus-stat-label">Team Bonus ({bonusSharePct}%)</div>
                  <div className="exec-bonus-stat-val">{formatSmartInr(savingsSummary.totalIncentivesDisbursed, { exactUnderLakh: true })}</div>
                </div>
                <div>
                  <div className="exec-bonus-stat-label">Company Kept ({keptSharePct}%)</div>
                  <div className="exec-bonus-stat-val">{formatSmartInr(savingsSummary.totalRetainedGain, { exactUnderLakh: true })}</div>
                </div>
              </div>
            </div>

            <div className="exec-shortcut-grid">
              <button type="button" className="exec-shortcut-btn" onClick={() => onNavigateToTab('approvals')}>
                <div className="exec-shortcut-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                  <Shield size={15} aria-hidden="true" />
                </div>
                <div className="exec-shortcut-text">
                  <span className="exec-shortcut-label">Review Approvals</span>
                  <span className="exec-shortcut-sub">{pendingApprovals.length} waiting Yes/No</span>
                </div>
              </button>

              <button type="button" className="exec-shortcut-btn" onClick={() => onNavigateToTab(firstUrgentProject ? { tab: 'projects', projectCode: firstUrgentProject.code } : 'projects')}>
                <div className="exec-shortcut-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
                  <Globe size={15} aria-hidden="true" />
                </div>
                <div className="exec-shortcut-text">
                  <span className="exec-shortcut-label">Check Urgent Job</span>
                  <span className="exec-shortcut-sub">{firstUrgentProject ? firstUrgentProject.code : 'All active jobs'}</span>
                </div>
              </button>

              <button type="button" className="exec-shortcut-btn" onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: overdueInvoices.length > 0 ? 'overdue' : 'all' })}>
                <div className="exec-shortcut-icon" style={{ background: '#fff7ed', color: '#ea580c' }}>
                  <Receipt size={15} aria-hidden="true" />
                </div>
                <div className="exec-shortcut-text">
                  <span className="exec-shortcut-label">Chase Overdue Bills</span>
                  <span className="exec-shortcut-sub">{overdueInvoices.length} past due</span>
                </div>
              </button>

              <button type="button" className="exec-shortcut-btn" onClick={() => onNavigateToTab('analytics')}>
                <div className="exec-shortcut-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                  <TrendingUp size={15} aria-hidden="true" />
                </div>
                <div className="exec-shortcut-text">
                  <span className="exec-shortcut-label">Business Insights</span>
                  <span className="exec-shortcut-sub">Trends &amp; top clients</span>
                </div>
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Click-to-Open Graphical Vertical Details Dialog */}
      <VerticalDetailDialog
        vertical={selectedVertical}
        allVerticals={metricsSummary.verticals}
        businessScope={businessScope}
        onSelectVertical={(vertical) => setSelectedVertical(vertical)}
        onClose={() => setSelectedVertical(null)}
        onNavigateToTab={onNavigateToTab}
      />
    </div>
  );
};
