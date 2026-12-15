import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  TrendingUp,
  Plus,
  ArrowRight,
  Receipt,
  Layers,
  Trophy,
  Check,
  Boxes
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { canRoleAuthorizeApproval } from '../../services/rbac';
import { BusinessScope, NavigationIntent } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { DonutVisualCard, HorizontalBarsCard } from '../../components/dashboards/RoleCharts';
import { useToast } from '../../components/ui/ToastContext';

interface ProjectManagerDashboardProps {
  businessScope: BusinessScope;
  onNavigateToTab: (target: NavigationIntent | any) => void;
  onOpenSiteExpenseModal?: () => void;
}

export const ProjectManagerDashboard: React.FC<ProjectManagerDashboardProps> = ({
  businessScope,
  onNavigateToTab,
  onOpenSiteExpenseModal
}) => {
  const { showToast } = useToast();
  const [, setTick] = useState(0);

  const currentUser = industrialStore.getCurrentUser();
  const projects = industrialStore.getProjects();
  const approvals = industrialStore.getApprovals();
  const requisitions = industrialStore.getRequisitions().filter(pr =>
    projects.some(p => p.code === pr.projectCode)
  );

  const completedProjects = projects.filter(p => p.status === 'Completed' || p.status === 'Closed');
  const atRiskProjects = projects.filter(p => p.status === 'At Risk' || (p.actualCost + p.committedCost > p.budgetApproved));
  const onTrackProjects = projects.filter(
    p => !atRiskProjects.some(r => r.id === p.id) && !completedProjects.some(c => c.id === p.id)
  );
  const blockedProjects = projects.filter(p => Boolean(p.mainBlocker));

  const totalBudget = projects.reduce((sum, p) => sum + p.budgetApproved, 0);
  const totalUsed = projects.reduce((sum, p) => sum + p.actualCost + p.committedCost, 0);
  const budgetUtilPct = totalBudget > 0 ? Math.round((totalUsed / totalBudget) * 100) : 0;

  const avgProgress = projects.length > 0
    ? Math.round(projects.reduce((sum, p) => sum + p.progressPercent, 0) / projects.length)
    : 0;

  const pendingTeamApprovals = approvals.filter(
    a =>
      a.status === 'Pending' &&
      canRoleAuthorizeApproval('Project Manager', a) &&
      a.requester !== currentUser.name
  );
  const pendingRequisitions = requisitions.filter(r => r.status === 'Draft' || r.status === 'Yard Stock Reserved');

  const attentionCount = pendingTeamApprovals.length + blockedProjects.length + atRiskProjects.length;

  const handleQuickApprove = (apprId: string, title: string) => {
    industrialStore.resolveApproval(
      apprId,
      'Approved',
      'Approved directly from Project Manager Home.',
      `Project Manager (${currentUser.name})`
    );
    showToast(`Signed off "${title}".`, 'success', 'Approved');
    setTick(t => t + 1);
  };

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="All Jobs Moving Smoothly"
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong> • Division: <strong style={{ color: 'var(--text-main)' }}>{businessScope}</strong>
          </span>
        }
        rightActions={
          <>
            {onOpenSiteExpenseModal && (
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
                onClick={onOpenSiteExpenseModal}
              >
                <Receipt size={13} aria-hidden="true" />
                <span>Log Site Expense</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions', openCreateModal: true })}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Request Material</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('projects')}
            >
              <span>All Projects</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </>
        }
        items={[
          {
            id: 'pm-approvals',
            title: 'Waiting My Sign-Off',
            subtitle: pendingTeamApprovals.length > 0 ? `${pendingTeamApprovals.length} team requests` : 'Nothing waiting',
            icon: <ShieldAlert size={15} aria-hidden="true" />,
            toneBg: pendingTeamApprovals.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: pendingTeamApprovals.length > 0 ? '#d97706' : '#059669',
            onClick: () => onNavigateToTab('approvals')
          },
          {
            id: 'pm-blockers',
            title: 'Jobs With Problems',
            subtitle: blockedProjects.length > 0 ? `${blockedProjects.length} blocked on floor` : 'No active blockers',
            icon: <AlertTriangle size={15} aria-hidden="true" />,
            toneBg: blockedProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: blockedProjects.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'projects', statusFilter: blockedProjects.length > 0 ? 'at-risk' : 'all' })
          },
          {
            id: 'pm-requests',
            title: 'Material Requests',
            subtitle: pendingRequisitions.length > 0 ? `${pendingRequisitions.length} waiting warehouse/buyer` : 'All materials covered',
            icon: <Layers size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })
          },
          {
            id: 'pm-stock',
            title: 'Check Warehouse Stock',
            subtitle: 'Look on shelf before buying',
            icon: <Boxes size={15} aria-hidden="true" />,
            toneBg: '#ecfdf5',
            toneColor: '#059669',
            onClick: () => onNavigateToTab('inventory')
          }
        ]}
      />

      {/* PART 2A: 4 Simple Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'pm-jobs',
            label: 'My Division Jobs',
            value: `${projects.length} Jobs`,
            sublabel: `${avgProgress}% average work done`,
            badgeText: `${onTrackProjects.length + atRiskProjects.length} Active`,
            badgeTone: 'info',
            icon: <Layers size={14} aria-hidden="true" />,
            iconBg: '#ecfeff',
            iconColor: '#0e7490'
          },
          {
            id: 'pm-budget',
            label: 'Budget Spent',
            value: `₹${(totalUsed / 100000).toFixed(1)}L / ₹${(totalBudget / 100000).toFixed(1)}L`,
            sublabel: 'Spent + open supplier orders',
            badgeText: `${budgetUtilPct}% Used`,
            badgeTone: budgetUtilPct > 100 ? 'alert' : budgetUtilPct >= 85 ? 'warning' : 'completed',
            icon: <TrendingUp size={14} aria-hidden="true" />,
            iconBg: budgetUtilPct >= 90 ? '#fef2f2' : '#ecfdf5',
            iconColor: budgetUtilPct >= 90 ? '#dc2626' : '#059669'
          },
          {
            id: 'pm-risk',
            label: 'Stuck or Over Budget',
            value: `${blockedProjects.length} Blockers`,
            sublabel: blockedProjects[0] ? `${blockedProjects[0].code} needs clearing` : 'Everything moving smoothly',
            badgeText: atRiskProjects.length > 0 ? `${atRiskProjects.length} Attention` : 'Clear',
            badgeTone: atRiskProjects.length > 0 ? 'alert' : 'completed',
            icon: <AlertTriangle size={14} aria-hidden="true" />,
            iconBg: blockedProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            iconColor: blockedProjects.length > 0 ? '#dc2626' : '#059669'
          },
          {
            id: 'pm-signoff',
            label: 'Requests to Sign Off',
            value: `${pendingTeamApprovals.length} Waiting`,
            sublabel: `${pendingRequisitions.length} open material requests`,
            badgeText: pendingTeamApprovals.length > 0 ? 'Action Needed' : 'Clear',
            badgeTone: pendingTeamApprovals.length > 0 ? 'warning' : 'completed',
            icon: <ShieldAlert size={14} aria-hidden="true" />,
            iconBg: '#fffbeb',
            iconColor: '#d97706'
          }
        ]}
      />

      {/* PART 2B: 2 Clear Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <HorizontalBarsCard
          colSpan="col-7"
          title="Work Done vs. Money Spent (Per Job)"
          subtitle="Spot trouble easily: watch if the orange/red Money bar gets ahead of the green Work bar"
          legend={[
            { label: 'Work Done %', color: '#059669' },
            { label: 'Money Spent %', color: '#fd6702' }
          ]}
          actionLabel="All Projects"
          onAction={() => onNavigateToTab('projects')}
          emptyText={`No projects assigned to ${businessScope}.`}
          rows={projects.slice(0, 4).map(p => {
            const spent = p.actualCost + p.committedCost;
            const spentPct = p.budgetApproved > 0 ? Math.round((spent / p.budgetApproved) * 100) : 0;
            return {
              id: p.id,
              label: `${p.code} — ${p.name}`,
              sublabel: `${p.customerName} • Next: ${p.currentMilestone}`,
              valueText: `${p.progressPercent}% Done`,
              percent: p.progressPercent,
              color: p.status === 'At Risk' ? '#d97706' : '#059669',
              secondaryPercent: Math.min(100, spentPct),
              secondaryColor: spentPct > 100 ? '#dc2626' : '#fd6702',
              secondaryLabel: `${spentPct}% Budget Used`,
              statusText: p.status,
              statusTone: p.status === 'At Risk' ? 'alert' : 'completed',
              onClick: () => onNavigateToTab({ tab: 'projects', projectCode: p.code })
            };
          })}
        />

        <DonutVisualCard
          colSpan="col-5"
          title="Jobs Health"
          subtitle="Quick view of your active work"
          centerValue={`${projects.length}`}
          centerLabel="Total Jobs"
          actionLabel="Task Board"
          onAction={() => onNavigateToTab({ tab: 'projects', subTab: 'kanban' })}
          segments={[
            { label: 'On Track', value: onTrackProjects.length, color: '#059669', sublabel: `${onTrackProjects.length} smooth` },
            { label: 'Needs Attention', value: atRiskProjects.length, color: '#dc2626', sublabel: `${atRiskProjects.length} at risk` },
            { label: 'Finished', value: completedProjects.length, color: '#0284c7', sublabel: `${completedProjects.length} done` }
          ]}
        />
      </div>

      {/* PART 3: Next Actions & 1-Tap Sign-Offs */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Active Projects List</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Tap Open to update stages, request materials, or upload photos
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab('projects')}
            >
              Open All →
            </button>
          </div>
          <div className="table-container" tabIndex={0} role="region" aria-label="Division projects table">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Project</th>
                  <th scope="col">Next Stage</th>
                  <th scope="col">Done %</th>
                  <th scope="col">Budget</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {projects.map(p => {
                  const spent = p.actualCost + p.committedCost;
                  const pct = p.budgetApproved > 0 ? Math.round((spent / p.budgetApproved) * 100) : 0;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', fontSize: '12px' }}>{p.code}</div>
                        <div style={{ fontSize: '12px', fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.customerName}</div>
                      </td>
                      <td style={{ fontSize: '11.5px' }}>
                        <div>{p.currentMilestone}</div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Due {p.targetDate}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{p.progressPercent}%</td>
                      <td style={{ fontWeight: 600, color: pct > 100 ? '#dc2626' : pct >= 85 ? '#d97706' : '#059669' }}>
                        {pct}%
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-lime"
                          style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                          onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Waiting for My Sign-Off &amp; Blockers</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => onNavigateToTab('approvals')}
            >
              All Approvals →
            </button>
          </div>

          <div style={{ background: '#faf6f3', border: '1px solid rgba(94,32,4,0.08)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>Team Material Requests</span>
              <span className={`status-pill ${pendingTeamApprovals.length > 0 ? 'warning' : 'completed'}`} style={{ fontSize: '10px' }}>
                {pendingTeamApprovals.length} Waiting
              </span>
            </div>
            {pendingTeamApprovals.length === 0 ? (
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Nothing waiting for your sign-off right now.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pendingTeamApprovals.slice(0, 3).map(a => (
                  <div key={a.id} style={{ background: '#ffffff', padding: '9px 10px', borderRadius: '8px', border: '1px solid rgba(15,23,42,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div style={{ minInlineSize: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '12px' }}>{a.title}</div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{a.projectCode} • ₹{a.amount.toLocaleString('en-IN')}</div>
                    </div>
                    <button
                      type="button"
                      className="btn-lime"
                      style={{ fontSize: '10.5px', padding: '4px 9px', borderRadius: '9999px', flexShrink: 0 }}
                      onClick={() => handleQuickApprove(a.id, a.title)}
                    >
                      <Check size={11} aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ background: blockedProjects.length > 0 ? '#fef2f2' : '#f0fdf4', border: `1px solid ${blockedProjects.length > 0 ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}`, borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: blockedProjects.length > 0 ? '#991b1b' : '#166534' }}>
                Shop &amp; Site Blockers
              </span>
              <span className={`status-pill ${blockedProjects.length > 0 ? 'alert' : 'completed'}`} style={{ fontSize: '10px' }}>
                {blockedProjects.length} Stuck
              </span>
            </div>
            {blockedProjects.length === 0 ? (
              <div style={{ fontSize: '11.5px', color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>All jobs moving forward cleanly.</span>
              </div>
            ) : (
              blockedProjects.slice(0, 2).map(p => (
                <div key={p.id} style={{ marginTop: '4px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#991b1b' }}>{p.code}: {p.mainBlocker}</div>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ marginTop: '5px', fontSize: '10.5px', padding: '3px 9px' }}
                    onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
                  >
                    Fix Blocker →
                  </button>
                </div>
              ))
            )}
          </div>

          <div style={{ background: '#ecfdf5', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 'var(--radius-sm)', padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#065f46' }}>
                <Trophy size={14} color="#059669" aria-hidden="true" />
                <span>Under-Budget Bonus</span>
              </div>
              <div style={{ fontSize: '11px', color: '#047857' }}>Finish under budget to unlock team rewards</div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '10.5px', padding: '4px 10px', flexShrink: 0 }}
              onClick={() => onNavigateToTab('reports')}
            >
              Report
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
