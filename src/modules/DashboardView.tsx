import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Shield,
  PiggyBank,
  Compass,
  FileText,
  AlertTriangle,
  Boxes,
  Receipt,
  Globe,
  ArrowRight,
  Trophy,
  FileSpreadsheet,
  TrendingUp,
  UserPlus
} from 'lucide-react';
import { CashflowChart } from '../components/CashflowChart';
import { ExpenseRings } from '../components/ExpenseRings';
import { PriorityStrip, KpiSummaryGrid } from '../components/dashboards/DashboardPrimitives';
import { HorizontalBarsCard, StackedHealthCard } from '../components/dashboards/RoleCharts';
import { industrialStore } from '../services/store';
import { UserRole, BusinessScope, NavigationIntent } from '../types';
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
  const [currentRole, setCurrentRole] = useState<UserRole>(industrialStore.getCurrentRole());
  const [businessScope, setBusinessScope] = useState<BusinessScope>(industrialStore.getBusinessScope());
  const [, setStoreTick] = useState(0);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setCurrentRole(industrialStore.getCurrentRole());
      setBusinessScope(industrialStore.getBusinessScope());
      setStoreTick(t => t + 1);
    });
    return unsub;
  }, []);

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
     8. DIRECTOR CALM COMMAND DASHBOARD (CHARTS, VISUALS & PRIORITIES ONLY)
     ========================================================================= */
  const metricsSummary = industrialStore.getBusinessMetricsSummary();
  const inventory = industrialStore.getInventory();
  const projects = industrialStore.getProjects();
  const invoices = industrialStore.getInvoices().filter(isStatutoryTaxInvoice);
  const leads = industrialStore.getLeads();
  const quotations = industrialStore.getQuotations();
  const sysSettings = industrialStore.getSystemSettings();
  const defaultIncentivePct = industrialStore.getDefaultIncentivePercentage();

  const lowStockItems = inventory.filter(i => i.available <= i.minThreshold);
  const overdueInvoices = invoices.filter(i => i.status === 'Overdue');
  const pendingApprovals = industrialStore.getApprovals().filter(a => a.status === 'Pending');
  const atRiskProjects = projects.filter(p => p.status === 'At Risk' || (p.actualCost + p.committedCost > p.budgetApproved));
  const blockedProjects = projects.filter(p => Boolean(p.mainBlocker));
  const firstUrgentProject = blockedProjects[0] || atRiskProjects[0] || projects[0];
  const isDirector = industrialStore.isDirector();
  const teamUsers = industrialStore.getUsers();
  const isConsolidated = isDirector && businessScope === 'ALL';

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

  const savingsSummary = industrialStore.getTotalCostSavingsSummary();
  const totalOverdueAmount = overdueInvoices.reduce((s, i) => s + (i.balanceDue || 0), 0);
  const totalPaidAmount = invoices.reduce((s, i) => s + (i.amountPaid || 0), 0);
  const totalPendingDue = invoices
    .filter(i => i.status !== 'Overdue' && i.status !== 'Paid')
    .reduce((s, i) => s + (i.balanceDue || 0), 0);
  const totalInvoicedAll = totalPaidAmount + totalPendingDue + totalOverdueAmount;

  const totalNeedsAttention =
    pendingApprovals.length + atRiskProjects.length + overdueInvoices.length + lowStockItems.length;

  const maxDivRevenue = Math.max(1, ...metricsSummary.verticals.map(v => v.invoicedRevenue));

  const openQuotesValue = quotations
    .filter(q => q.isCurrent && q.status !== 'Rejected')
    .reduce((s, q) => s + q.totalAmount, 0);
  const wonLeadsCount = leads.filter(l => l.stage === 'Won').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* ZONE 1: Today's Priorities (Pre-filtered 1-click navigation) */}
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
              Showing {businessScope} • Reset to All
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
            onClick: () => onNavigateToTab('approvals')
          },
          {
            id: 'at-risk',
            title: 'Jobs Needing Help',
            subtitle: atRiskProjects.length > 0 ? `${atRiskProjects.length} delayed or over budget` : 'All on schedule',
            icon: <AlertTriangle size={15} aria-hidden="true" />,
            toneBg: atRiskProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: atRiskProjects.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'projects', statusFilter: atRiskProjects.length > 0 ? 'at-risk' : 'all' })
          },
          {
            id: 'overdue',
            title: 'Overdue Bills',
            subtitle: overdueInvoices.length > 0 ? `₹${(totalOverdueAmount / 100000).toFixed(1)}L past due` : 'All bills on time',
            icon: <Receipt size={15} aria-hidden="true" />,
            toneBg: overdueInvoices.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: overdueInvoices.length > 0 ? '#ea580c' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: overdueInvoices.length > 0 ? 'overdue' : 'all' })
          },
          {
            id: 'low-stock',
            title: 'Low Warehouse Stock',
            subtitle: lowStockItems.length > 0 ? `${lowStockItems.length} items running low` : 'Stock levels healthy',
            icon: <Boxes size={15} aria-hidden="true" />,
            toneBg: lowStockItems.length > 0 ? '#f0f9ff' : '#ecfdf5',
            toneColor: lowStockItems.length > 0 ? '#0284c7' : '#059669',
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

      {/* ZONE 2: 4 Simple Company Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'billed',
            label: 'Money Billed',
            value: `₹${displayIncome.toLocaleString('en-IN')}`,
            sublabel: isConsolidated ? 'Total billed across all 4 divisions' : `Billed in ${businessScope}`,
            badgeText: totalInvoicedAll > 0 ? `${Math.round((totalPaidAmount / totalInvoicedAll) * 100)}% Collected` : 'No Bills',
            badgeTone: totalInvoicedAll > 0 ? 'completed' : 'neutral',
            icon: <DollarSign size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'spent',
            label: 'Spent & Ordered',
            value: `₹${displayExpense.toLocaleString('en-IN')}`,
            sublabel: 'Supplier orders and site expenses',
            badgeText: 'Tracked',
            badgeTone: 'neutral',
            icon: <Shield size={14} aria-hidden="true" />,
            iconBg: '#fef2f2',
            iconColor: '#dc2626'
          },
          {
            id: 'profit',
            label: 'Profit Margin',
            value: `₹${displaySavings.toLocaleString('en-IN')}`,
            sublabel: displayMargin >= sysSettings.marginFloor
              ? `Healthy (above ${sysSettings.marginFloor}% target)`
              : `Below ${sysSettings.marginFloor}% target`,
            badgeText: `${displayMargin.toFixed(1)}%`,
            badgeTone: displayMargin >= sysSettings.marginFloor ? 'completed' : 'warning',
            icon: <PiggyBank size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'jobs',
            label: 'Active Jobs',
            value: `${displayActiveProjects}`,
            valueUnit: displayActiveProjects === 1 ? 'Project' : 'Projects',
            sublabel: isConsolidated ? 'Running across workshop & sites' : `Active in ${businessScope}`,
            badgeText: `${displayActiveProjects} Live`,
            badgeTone: displayActiveProjects > 0 ? 'info' : 'neutral',
            icon: <Compass size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          }
        ]}
      />

      {/* ZONE 3: Clear Visual Charts (2 Symmetrical Rows) */}
      <section aria-label="Visual business charts" className="exec-bento-scope">
        {/* Row 1: Money In vs Out + Where Money Is Spent (Both Division-Reactive) */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <CashflowChart />
          <ExpenseRings />
        </div>

        {/* Row 2: All 4 Divisions Side-by-Side Bar Chart + Payment & Sales Health */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <HorizontalBarsCard
            colSpan="col-7"
            title="All 4 Divisions Side-by-Side"
            subtitle="Click any division bar to focus your entire screen on that team"
            legend={[
              { label: 'Money Billed', color: '#fd6702' },
              { label: 'Costs Spent', color: '#5e2004' }
            ]}
            actionLabel={isConsolidated ? 'View Insights' : 'Show All 4'}
            onAction={() => (isConsolidated ? onNavigateToTab('analytics') : industrialStore.setBusinessScope('ALL'))}
            rows={metricsSummary.verticals.map(v => {
              const liveStaffCount = teamUsers.filter(
                u => u.assignedBusiness === v.unit.name || u.assignedBusiness === 'ALL'
              ).length;
              return {
                id: v.unit.id,
                label: v.unit.name,
                accentDotColor: v.unit.color || '#fd6702',
                sublabel: `${liveStaffCount} staff • ${v.activeProjectsCount} active jobs`,
                valueText: `₹${(v.invoicedRevenue / 100000).toFixed(1)}L`,
                percent: v.invoicedRevenue > 0 ? Math.round((v.invoicedRevenue / maxDivRevenue) * 100) : 0,
                color: '#fd6702',
                secondaryPercent: v.totalCosts > 0 ? Math.min(100, Math.round((v.totalCosts / maxDivRevenue) * 100)) : 0,
                secondaryColor: '#5e2004',
                secondaryLabel: `Costs ₹${(v.totalCosts / 100000).toFixed(1)}L`,
                statusText: `${v.marginPercent}% Profit`,
                statusTone: v.status === 'At Risk' ? 'alert' : v.marginPercent >= 20 ? 'completed' : 'neutral',
                isSelected: businessScope === v.unit.name,
                onClick: () => industrialStore.setBusinessScope(businessScope === v.unit.name ? 'ALL' : v.unit.name)
              };
            })}
          />

          <StackedHealthCard
            colSpan="col-5"
            title="Customer Bills & Sales Health"
            subtitle="Money already received vs. waiting to be collected"
            totalLabel={`₹${(totalInvoicedAll / 100000).toFixed(1)} Lakh`}
            actionLabel="Bills"
            onAction={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}
            slices={[
              {
                label: 'Paid (In Bank)',
                value: totalPaidAmount,
                amountText: `₹${(totalPaidAmount / 100000).toFixed(1)}L`,
                color: '#059669',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'paid' })
              },
              {
                label: 'Coming Due',
                value: totalPendingDue,
                amountText: `₹${(totalPendingDue / 100000).toFixed(1)}L`,
                color: '#0284c7',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'sent' })
              },
              {
                label: 'Overdue',
                value: totalOverdueAmount,
                amountText: `₹${(totalOverdueAmount / 100000).toFixed(1)}L`,
                color: '#dc2626',
                onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'overdue' })
              }
            ]}
            footerNote={`Sales Snapshot: ${leads.length} inquiries • ₹${(openQuotesValue / 100000).toFixed(1)}L in quotes • ${wonLeadsCount} deals won`}
          />
        </div>

        {/* Row 3: Active Jobs Progress + Director Quick Shortcuts & Team Bonus */}
        <div className="bento-grid" style={{ marginBottom: 0 }}>
          <article className="bento-card col-7" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="card-header-row" style={{ marginBottom: '4px' }}>
              <div>
                <h2 className="card-title" style={{ fontSize: '15px' }}>Active Jobs Progress</h2>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Tap any job to see milestones, photos, or delays
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.1)', borderRadius: '9999px' }}
                onClick={() => onNavigateToTab('projects')}
              >
                <span>All Jobs ({projects.length})</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>

            {projects.length === 0 ? (
              <div
                style={{
                  flex: 1,
                  minHeight: '150px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '24px 18px',
                  textAlign: 'center',
                  background: 'var(--bg-card-subtle)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px dashed rgba(94, 32, 4, 0.16)',
                  fontSize: '12.5px',
                  color: 'var(--text-muted)'
                }}
              >
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#ffffff', border: '1px solid rgba(94, 32, 4, 0.09)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-brand-terracotta)' }}>
                  <Compass size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                  No active jobs in {isConsolidated ? 'any division' : businessScope}
                </div>
                <div style={{ fontSize: '11.5px', maxWidth: '300px', lineHeight: 1.4 }}>
                  Verify a client PO from Sales &amp; Quotes to launch a live workshop or site project here.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {projects.slice(0, 4).map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className="exec-project-item"
                    onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '8px' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{p.name}</strong>
                      <span className={`status-pill ${p.status === 'Active' ? 'completed' : p.status === 'At Risk' ? 'alert' : 'info'}`} style={{ fontSize: '10px' }}>
                        {p.status}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', fontSize: '11px', color: 'var(--text-muted)', gap: '8px' }}>
                      <span>{p.customerName} • Next: <strong style={{ color: 'var(--text-secondary)' }}>{p.currentMilestone}</strong></span>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)', fontFamily: 'var(--font-family-number)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{p.progressPercent}%</span>
                    </div>
                    <div className="progress-track" style={{ height: '5px' }}>
                      <div className={`progress-fill ${p.status === 'At Risk' ? 'amber' : 'green'}`} style={{ width: `${p.progressPercent}%` }} />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </article>

          <article className="bento-card col-5 exec-actions-card">
            <div className="card-header-row" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="card-title" style={{ fontSize: '15px' }}>Director Shortcuts &amp; Savings</h2>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Quick decisions &amp; under-budget team rewards
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.1)', borderRadius: '9999px' }}
                onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'incentives' })}
              >
                <span>Savings</span>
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
              <div className="exec-bonus-metrics">
                <div>
                  <div className="exec-bonus-stat-label">Total Saved</div>
                  <div className="exec-bonus-stat-val">₹{savingsSummary.totalSavings.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div className="exec-bonus-stat-label">Team Bonus</div>
                  <div className="exec-bonus-stat-val">₹{savingsSummary.totalIncentivesDisbursed.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div className="exec-bonus-stat-label">Company Kept</div>
                  <div className="exec-bonus-stat-val">₹{savingsSummary.totalRetainedGain.toLocaleString('en-IN')}</div>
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
    </div>
  );
};
