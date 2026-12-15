// Approvals & Commercial Governance Hub
// Multi-tier governance: discount thresholds, high-value PO sign-offs (> ₹5L), SCO project budget expansions, and Segregation of Duties

import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Clock,
  UserCheck,
  ShieldCheck,
  FileSpreadsheet,
  Layers,
  Lock,
  ArrowUpRight,
  Boxes,
  Truck,
  Trophy,
  Award
} from 'lucide-react';
import { ApprovalRequest, UserRole } from '../types';
import { industrialStore } from '../services/store';
import { filterApprovalsForRole, canRoleAuthorizeApproval } from '../services/rbac';
import { useToast } from '../components/ui/ToastContext';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import { formatCompactInr } from '../components/QuotationRowActions';

const hasDistinctApprovalDetails = (triggeredRule: string, details: string): boolean => {
  const cleanDetails = details.trim();
  if (!cleanDetails) return false;
  const normRule = triggeredRule.toLowerCase();
  const normDetails = cleanDetails.toLowerCase();
  if (normRule === normDetails || normRule.includes(normDetails)) return false;

  const pctTokens = normDetails.match(/\d+(?:\.\d+)?%/g) || [];
  if (
    pctTokens.length > 0 &&
    pctTokens.every(tok => normRule.includes(tok)) &&
    normRule.includes('margin') &&
    normDetails.includes('margin') &&
    normDetails.includes('discount')
  ) {
    return false;
  }
  return true;
};

interface ApprovalsModuleProps {
  onNavigateToTab?: (tab: any) => void;
}

export const ApprovalsModule: React.FC<ApprovalsModuleProps> = ({ onNavigateToTab }) => {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('Pending');
  const [currentRole, setCurrentRole] = useState<UserRole>(industrialStore.getCurrentRole());
  const [approvals, setApprovals] = useState<ApprovalRequest[]>(() =>
    filterApprovalsForRole(industrialStore.getApprovals(), industrialStore.getCurrentRole())
  );
  const [reviewModalAppr, setReviewModalAppr] = useState<ApprovalRequest | null>(null);
  const [decisionType, setDecisionType] = useState<'Approved' | 'Rejected'>('Approved');
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    return industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      setCurrentRole(nextRole);
      setApprovals(filterApprovalsForRole(industrialStore.getApprovals(), nextRole));
    });
  }, []);

  useEffect(() => {
    if (!reviewModalAppr) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setReviewModalAppr(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviewModalAppr]);

  const refresh = () => {
    const roleNow = industrialStore.getCurrentRole();
    setApprovals(filterApprovalsForRole(industrialStore.getApprovals(), roleNow));
  };

  const filtered = filter === 'All'
    ? approvals
    : approvals.filter(a => a.status === filter);

  // Segregation of Duties validation driven directly by rbac.ts policy + requester guard
  const isSegregationBlocked = (appr: ApprovalRequest): { blocked: boolean; reason?: string } => {
    const activeUser = industrialStore.getCurrentUser();
    if (currentRole === 'Director') {
      return { blocked: false };
    }

    if (
      activeUser?.name &&
      appr.requester === activeUser.name
    ) {
      return {
        blocked: true,
        reason: 'Segregation of Duties: You cannot approve or reject a request you submitted yourself.'
      };
    }

    if (!canRoleAuthorizeApproval(currentRole, appr)) {
      return {
        blocked: true,
        reason:
          appr.type === 'Internal Purchase Request (IPR)' && appr.metadata?.requiredApproverRole === 'Director'
            ? 'Director Escalation Required: IPRs above the PM limit or budget threshold strictly require Managing Director sign-off.'
            : `Segregation of Duties: Role "${currentRole}" cannot authorize "${appr.type}" requests. Requires Director sign-off.`
      };
    }

    return { blocked: false };
  };

  const handleOpenReview = (appr: ApprovalRequest, type: 'Approved' | 'Rejected') => {
    const sod = isSegregationBlocked(appr);
    if (sod.blocked || !canRoleAuthorizeApproval(currentRole, appr)) {
      showToast(`${sod.reason || 'Requires Director authorization.'}`, 'warning', 'Segregation of Duties');
      return;
    }

    setReviewModalAppr(appr);
    setDecisionType(type);
    setReviewComment(
      type === 'Approved'
        ? `Authorized under ${currentRole} governance authority.`
        : 'Commercial terms or budget impact rejected.'
    );
  };

  const handleConfirmDecision = () => {
    if (!reviewModalAppr) return;
    const activeUser = industrialStore.getCurrentUser();
    industrialStore.resolveApproval(
      reviewModalAppr.id,
      decisionType,
      reviewComment,
      `${currentRole} (${activeUser.name})`
    );

    showToast(`Approval request ${decisionType.toLowerCase()}.`, decisionType === 'Approved' ? 'success' : 'info');
    refresh();
    setReviewModalAppr(null);
  };

  const getTypeBadge = (type: ApprovalRequest['type']) => {
    switch (type) {
      case 'Budget Overrun Lock':
        return { color: '#b91c1c', bg: '#fef2f2', border: '#fecdd3', icon: <Lock size={13} /> };
      case 'Budget Cap Increase Request':
        return { color: '#b91c1c', bg: '#fef2f2', border: '#fca5a5', icon: <Lock size={13} color="#b91c1c" /> };
      case 'High-Value PO':
        return { color: '#6d28d9', bg: '#f5f3ff', border: '#ddd6fe', icon: <ShieldAlert size={13} /> };
      case 'Project Scope Change':
        return { color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd', icon: <Layers size={13} /> };
      case 'Material Allocation':
        return { color: '#15803d', bg: '#ecfdf5', border: '#a7f3d0', icon: <Boxes size={13} /> };
      case 'Project Purchase Request':
        return { color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe', icon: <Truck size={13} /> };
      case 'Project Plan Approval':
        return { color: '#15803d', bg: '#ecfdf5', border: '#a7f3d0', icon: <CheckCircle size={13} color="#15803d" /> };
      case 'Plan Change Request':
        return { color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd', icon: <ShieldAlert size={13} color="#0369a1" /> };
      case 'Internal Purchase Request (IPR)':
        return { color: '#b45309', bg: '#fffbeb', border: '#fde68a', icon: <Truck size={13} color="#b45309" /> };
      case 'Cost-Saving Incentive Award':
        return { color: '#15803d', bg: '#ecfdf5', border: '#a7f3d0', icon: <Trophy size={13} color="#15803d" /> };
      case 'Discount & Margin':
      default:
        return { color: '#b45309', bg: '#fffbeb', border: '#fde68a', icon: <AlertTriangle size={13} /> };
    }
  };

  // Governance summary metrics
  const pendingCount = approvals.filter(a => a.status === 'Pending').length;
  const approvedCount = approvals.filter(a => a.status === 'Approved').length;
  const rejectedCount = approvals.filter(a => a.status === 'Rejected').length;
  const totalExposure = approvals.filter(a => a.status === 'Pending').reduce((sum, a) => sum + a.amount, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Apple Toolbar Header filter & role authority */}
      <div className="apple-toolbar">
        <div className="apple-segmented-group">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map(tab => (
            <button
              key={tab}
              className={`apple-segmented-item ${filter === tab ? 'active' : ''}`}
              onClick={() => setFilter(tab)}
            >
              {tab === 'Pending' && <Clock size={13} style={{ marginRight: '6px' }} />}
              {tab === 'Approved' && <CheckCircle size={13} style={{ marginRight: '6px' }} />}
              {tab === 'Rejected' && <XCircle size={13} style={{ marginRight: '6px' }} />}
              <span>{tab} ({tab === 'All' ? approvals.length : approvals.filter(a => a.status === tab).length})</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
            Authority: <strong style={{ color: currentRole === 'Director' ? 'var(--color-emerald)' : 'var(--text-primary)' }}>{currentRole}</strong>
          </div>
          {currentRole !== 'Director' && (
            <span className="status-pill info" style={{ fontSize: '11px' }}>
              <ShieldCheck size={12} style={{ marginRight: '4px' }} />
              {currentRole === 'Project Manager' ? 'Team Material Sign-off + Status Tracking' : 'Read-Only Request Tracking'}
            </span>
          )}
        </div>
      </div>

      {/* Governance Metrics Strip - Apple Porcelain KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Pending Governance Sign-Offs</span>
            <div className="apple-kpi-icon-wrap" style={{ background: pendingCount > 0 ? '#fffbeb' : '#ecfdf5', color: pendingCount > 0 ? 'var(--color-amber)' : 'var(--color-emerald)' }}>
              <Clock size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: pendingCount > 0 ? 'var(--color-amber)' : 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums' }}>
            {pendingCount} Pending
          </div>
          <span className="apple-kpi-sub">
            {pendingCount > 0 ? 'Awaiting commercial sign-off' : 'Queue fully cleared'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Pending Capital Exposure</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(94, 32, 4, 0.05)', color: 'var(--text-secondary)' }}>
              <Layers size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatCompactInr(totalExposure)}
          </div>
          <span className="apple-kpi-sub">
            Total volume across pending requests
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Authorized &amp; Cleared</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#ecfdf5', color: 'var(--color-emerald)' }}>
              <CheckCircle size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums' }}>
            {approvedCount} Approved
          </div>
          <span className="apple-kpi-sub">
            Compliant with margin &amp; budget SOPs
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Rejected / Overturned</span>
            <div className="apple-kpi-icon-wrap" style={{ background: rejectedCount > 0 ? '#fef2f2' : 'rgba(94, 32, 4, 0.05)', color: rejectedCount > 0 ? 'var(--color-red)' : 'var(--text-secondary)' }}>
              <XCircle size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: rejectedCount > 0 ? 'var(--color-red)' : 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
            {rejectedCount} Vetoed
          </div>
          <span className="apple-kpi-sub">
            Budget overruns blocked
          </span>
        </div>
      </div>

      {/* Approvals Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {filtered.length === 0 ? (
          <div className="bento-card col-12" style={{ textAlign: 'center', padding: '48px 20px' }}>
            <CheckCircle size={36} color="var(--color-emerald)" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
              No {filter} Governance Items
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              All commercial quotes and purchase commitments are currently aligned with approved corporate policy.
            </p>
          </div>
        ) : (
          filtered.map(appr => {
            const isPending = appr.status === 'Pending';
            const badge = getTypeBadge(appr.type);
            const sod = isSegregationBlocked(appr);

            return (
              <div
                key={appr.id}
                className="bento-card col-12"
                style={{
                  borderColor: isPending ? 'rgba(94, 32, 4, 0.11)' : 'var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  padding: '20px 22px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 9px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          color: badge.color,
                          background: badge.bg,
                          border: `1px solid ${badge.border}`
                        }}
                      >
                        {badge.icon}
                        <span>{appr.type}</span>
                      </span>
                      {appr.projectCode && (
                        <span className="data-code" style={{ fontSize: '11.5px', fontWeight: 600 }}>
                          {appr.projectCode}
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '8px', letterSpacing: '-0.015em', textWrap: 'balance' }}>
                      {appr.title}
                    </h3>
                  </div>

                  <span className={`status-pill ${
                    appr.status === 'Approved' ? 'completed' :
                    appr.status === 'Rejected' ? 'alert' : 'pending'
                  }`}>
                    {appr.status}
                  </span>
                </div>

                <div style={{ background: 'var(--bg-canvas)', padding: '12px 15px', borderRadius: '12px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: badge.color, lineHeight: '1.45' }}>
                    {appr.triggeredRule}
                  </div>
                  {hasDistinctApprovalDetails(appr.triggeredRule, appr.details) && (
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                      {appr.details}
                    </div>
                  )}

                  {(appr.type === 'Cost-Saving Incentive Award' || appr.metadata || (sod.blocked && isPending)) && (
                    <details className="apple-inline-details" style={{ marginTop: '4px' }}>
                      <summary>View calculation &amp; rule details</summary>
                      <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {appr.type === 'Cost-Saving Incentive Award' ? (
                          <div style={{
                            background: '#ffffff',
                            padding: '12px 16px',
                            borderRadius: '10px',
                            border: '1px solid rgba(5, 150, 105, 0.25)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                          }}>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontVariantNumeric: 'tabular-nums' }}>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Customer Order</span>
                                <strong style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>{formatCompactInr(appr.metadata?.poValue || 1000000)}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Budget Limit</span>
                                <strong style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>{formatCompactInr(appr.metadata?.expenseLimit || 800000)}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Actual Spent</span>
                                <strong style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>{formatCompactInr(appr.metadata?.actualCost || 750000)}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--color-emerald)', display: 'block', fontWeight: 700 }}>Money Saved</span>
                                <strong style={{ fontSize: '13px', color: 'var(--color-emerald)' }}>+{formatCompactInr(appr.metadata?.savingsAchieved || 50000)}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Team Share %</span>
                                <strong style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>{appr.metadata?.incentivePercentage || 20}%</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--color-emerald)', display: 'block', fontWeight: 700 }}>Team Bonus</span>
                                <strong style={{ fontSize: '13.5px', color: 'var(--color-emerald)' }}>₹{appr.amount.toLocaleString('en-IN')}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#0369a1', display: 'block', fontWeight: 700 }}>Company Keeps</span>
                                <strong style={{ fontSize: '13px', color: '#0369a1' }}>+₹{((appr.metadata?.savingsAchieved || 50000) - appr.amount).toLocaleString('en-IN')}</strong>
                              </div>
                            </div>
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '11px',
                              color: '#15803d',
                              background: '#dcfce7',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              border: '1px solid #86efac',
                              fontWeight: 600
                            }}>
                              <ShieldCheck size={13} color="#15803d" />
                              <span>Checks Passed: Job 100% Finished &amp; Customer Paid in Full</span>
                            </div>
                            <div style={{
                              fontSize: '11px',
                              color: '#166534',
                              background: '#ecfdf5',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              border: '1px solid rgba(21, 128, 61, 0.18)',
                              fontVariantNumeric: 'tabular-nums'
                            }}>
                              <strong>Bonus Split:</strong> Plant Head (40%: ₹{Math.round(appr.amount * 0.4).toLocaleString('en-IN')}) • Project Lead (30%: ₹{Math.round(appr.amount * 0.3).toLocaleString('en-IN')}) • Quality (15%: ₹{Math.round(appr.amount * 0.15).toLocaleString('en-IN')}) • Site (15%: ₹{Math.round(appr.amount * 0.15).toLocaleString('en-IN')})
                            </div>
                          </div>
                        ) : appr.metadata && (
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                            gap: '8px',
                            background: 'var(--bg-card)',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: '1px solid var(--border-subtle)',
                            fontVariantNumeric: 'tabular-nums'
                          }}>
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Category / Authority</span>
                              <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{appr.metadata.category || appr.metadata.requiredApproverRole || 'Governance'}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Reference / Item</span>
                              <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{appr.metadata.iprNumber || appr.metadata.material || appr.metadata.itemName || appr.metadata.projectCode || appr.projectCode || 'Baseline'}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Code</span>
                              <code className="data-code" style={{ fontSize: '11px', fontWeight: 600 }}>{appr.metadata.partNo || appr.metadata.itemCode}</code>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Quantity</span>
                              <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{appr.metadata.qty} {appr.metadata.uom}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Rate</span>
                              <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>₹{appr.metadata.rate?.toLocaleString('en-IN')}</strong>
                            </div>
                            {appr.metadata.gstNumber && (
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>GST Number</span>
                                <code className="data-code" style={{ fontSize: '11px' }}>{appr.metadata.gstNumber}</code>
                              </div>
                            )}
                            <div>
                              <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Total Cost</span>
                              <strong style={{ fontSize: '12.5px', color: 'var(--color-emerald)' }}>₹{appr.metadata.totalCost?.toLocaleString('en-IN')}</strong>
                            </div>
                            {appr.metadata.supplierName && (
                              <div>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block', fontWeight: 600 }}>Supplier</span>
                                <span style={{ fontSize: '11.5px', color: 'var(--text-primary)', fontWeight: 600 }}>{appr.metadata.supplierName}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {sod.blocked && isPending && (
                          <div style={{ fontSize: '11.5px', color: 'var(--color-red)', background: 'rgba(239, 68, 68, 0.06)', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                            <strong>Two-Person Rule:</strong> As a {currentRole}, you cannot approve your own request. A Director or Plant Head must sign off.
                          </div>
                        )}
                      </div>
                    </details>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2px', fontSize: '12.5px', color: 'var(--text-secondary)', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    Requested by: <strong style={{ color: 'var(--text-primary)' }}>{appr.requester}</strong> ({appr.department}) • Value: <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{formatCompactInr(appr.amount)}</strong>
                  </div>

                  {isPending ? (
                    canRoleAuthorizeApproval(currentRole, appr) ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          className="btn-danger"
                          style={{ padding: '6px 14px', fontSize: '12px' }}
                          onClick={() => handleOpenReview(appr, 'Rejected')}
                        >
                          <XCircle size={14} />
                          <span>Reject</span>
                        </button>
                        <button
                          className="btn-lime"
                          style={{
                            padding: '6px 16px',
                            fontSize: '12px',
                            opacity: sod.blocked ? 0.6 : 1,
                            cursor: sod.blocked ? 'not-allowed' : 'pointer'
                          }}
                          title={sod.blocked ? sod.reason : 'Authorize and grant approval'}
                          onClick={() => handleOpenReview(appr, 'Approved')}
                        >
                          <CheckCircle size={14} />
                          <span>Authorize & Approve</span>
                        </button>
                      </div>
                    ) : (
                      <span className="status-pill pending" style={{ fontSize: '11px' }}>
                        <Clock size={12} style={{ marginRight: '4px' }} />
                        Awaiting Director Sign-off (View Only)
                      </span>
                    )
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-emerald)', fontWeight: 600, fontSize: '12px' }}>
                      <UserCheck size={15} />
                      <span>Reviewed by {appr.reviewedBy}: "{appr.reviewComment}"</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Review Modal */}
      <NativeModalDialog
        open={Boolean(reviewModalAppr)}
        onClose={() => setReviewModalAppr(null)}
        ariaLabelledBy="approval-review-dialog-title"
        className="modal-card"
        style={{ maxWidth: '540px', width: '94vw', padding: 0 }}
      >
        {reviewModalAppr && (
          <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div className="modal-header">
              <div>
                <h1 id="approval-review-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
                  {decisionType === 'Approved' ? 'Authorize Governance Approval' : 'Reject Request'}
                </h1>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Decision will be indelibly stamped in the corporate compliance audit log.
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close approval review dialog" onClick={() => setReviewModalAppr(null)}>×</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', background: 'var(--bg-canvas)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                Executing decision as <strong style={{ color: 'var(--text-primary)' }}>{currentRole}</strong> for:
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {reviewModalAppr.title}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                  Commercial exposure: {formatCompactInr(reviewModalAppr.amount)}
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="approval-review-comment">Reviewer Reason &amp; Compliance Audit Note</label>
                <textarea
                  id="approval-review-comment"
                  className="form-textarea"
                  rows={3}
                  style={{ minHeight: '84px' }}
                  value={reviewComment}
                  onChange={e => setReviewComment(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setReviewModalAppr(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={decisionType === 'Approved' ? "btn-lime" : "btn-danger"}
                onClick={handleConfirmDecision}
              >
                Confirm {decisionType}
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>
    </div>
  );
};
