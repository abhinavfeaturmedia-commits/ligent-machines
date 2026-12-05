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

  // Segregation of Duties validation
  // Directorial authority (Director, Admin) can approve all. Originators/Specialists cannot self-approve.
  const isSegregationBlocked = (appr: ApprovalRequest): { blocked: boolean; reason?: string } => {
    if (currentRole === 'Director' || currentRole === 'Admin') {
      return { blocked: false };
    }

    if (currentRole === 'Sales Lead' && (appr.department.includes('Sales') || appr.type === 'Discount & Margin')) {
      return {
        blocked: true,
        reason: 'Segregation of Duties (PRD Sec 4): Sales Leads cannot self-approve customer discounts or low margins. Requires Director sign-off.'
      };
    }

    if (currentRole === 'Procurement Officer' && (appr.department.includes('Procurement') || appr.type === 'Budget Overrun Lock' || appr.type === 'High-Value PO')) {
      return {
        blocked: true,
        reason: 'Segregation of Duties (PRD Sec 4): Procurement Officers cannot self-authorize budget overrun locks or high-value POs. Requires Director sign-off.'
      };
    }

    if (currentRole === 'Project Manager' && (appr.department.includes('Projects') || appr.type === 'Project Scope Change')) {
      return {
        blocked: true,
        reason: 'Segregation of Duties (PRD Sec 4): Project Managers cannot self-authorize baseline budget increases. Requires Commercial Director sign-off.'
      };
    }

    if (appr.type === 'Budget Cap Increase Request') {
      return {
        blocked: true,
        reason: 'Segregation of Duties: Project budget cap expansions strictly require Director sign-off and commercial authorization.'
      };
    }

    if (appr.type === 'Cost-Saving Incentive Award') {
      return {
        blocked: true,
        reason: 'Segregation of Duties: Project Cost-Saving Gainsharing Incentives require Directorial sign-off and fund disbursement authorization.'
      };
    }

    if (appr.type === 'Material Allocation' || appr.type === 'Project Purchase Request') {
      if (currentRole === 'Project Manager') {
        return { blocked: false };
      }
      return {
        blocked: true,
        reason: 'Segregation of Duties: Project material allocation and purchase authorization require Plant Head / Project Head sign-off.'
      };
    }

    return { blocked: false };
  };

  const handleOpenReview = (appr: ApprovalRequest, type: 'Approved' | 'Rejected') => {
    const sod = isSegregationBlocked(appr);
    if ((sod.blocked || !canRoleAuthorizeApproval(currentRole, appr)) && type === 'Approved') {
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
        return { color: '#dc2626', bg: '#fef2f2', border: '#fecdd3', icon: <Lock size={13} /> };
      case 'Budget Cap Increase Request':
        return { color: '#b91c1c', bg: '#fef2f2', border: '#fca5a5', icon: <Lock size={13} color="#dc2626" /> };
      case 'High-Value PO':
        return { color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe', icon: <ShieldAlert size={13} /> };
      case 'Project Scope Change':
        return { color: '#0284c7', bg: '#f0f9ff', border: '#bae6fd', icon: <Layers size={13} /> };
      case 'Material Allocation':
        return { color: '#059669', bg: '#ecfdf5', border: '#a7f3d0', icon: <Boxes size={13} /> };
      case 'Project Purchase Request':
        return { color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: <Truck size={13} /> };
      case 'Project Plan Approval':
        return { color: '#059669', bg: '#ecfdf5', border: '#a7f3d0', icon: <CheckCircle size={13} color="#059669" /> };
      case 'Plan Change Request':
        return { color: '#0369a1', bg: '#f0f9ff', border: '#bae6fd', icon: <ShieldAlert size={13} color="#0284c7" /> };
      case 'Internal Purchase Request (IPR)':
        return { color: '#b45309', bg: '#fffbeb', border: '#fde68a', icon: <Truck size={13} color="#d97706" /> };
      case 'Cost-Saving Incentive Award':
        return { color: '#047857', bg: '#ecfdf5', border: '#a7f3d0', icon: <Trophy size={13} color="#059669" /> };
      case 'Discount & Margin':
      default:
        return { color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: <AlertTriangle size={13} /> };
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
          <div className="apple-kpi-val" style={{ color: pendingCount > 0 ? 'var(--color-amber)' : 'var(--color-emerald)' }}>
            {pendingCount} Critical
          </div>
          <span className="apple-kpi-sub">
            {pendingCount > 0 ? 'Awaiting commercial sign-off' : 'Queue fully cleared'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Pending Capital Exposure</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <Layers size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            ₹{(totalExposure / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub">
            Total volume across pending requests
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Authorized & Cleared</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#ecfdf5', color: 'var(--color-emerald)' }}>
              <CheckCircle size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: 'var(--color-emerald)' }}>
            {approvedCount} Approved
          </div>
          <span className="apple-kpi-sub">
            Compliant with margin & budget SOPs
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Rejected / Overturned</span>
            <div className="apple-kpi-icon-wrap" style={{ background: rejectedCount > 0 ? '#fef2f2' : 'rgba(15, 23, 42, 0.04)', color: rejectedCount > 0 ? 'var(--color-red)' : 'var(--text-secondary)' }}>
              <XCircle size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: rejectedCount > 0 ? 'var(--color-red)' : 'var(--text-primary)' }}>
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
                  borderLeft: `4px solid ${badge.color}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  padding: '20px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span 
                        style={{ 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          gap: '5px', 
                          padding: '4px 8px', 
                          borderRadius: '8px', 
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
                        <span style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--color-slate-900)', fontWeight: 600 }}>
                          {appr.projectCode}
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '8px', letterSpacing: '-0.01em' }}>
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

                <div style={{ background: 'var(--bg-canvas)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: badge.color }}>
                    Why this needs approval: {appr.triggeredRule}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                    {appr.details}
                  </div>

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
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Customer Order</span>
                                <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>₹{((appr.metadata?.poValue || 1000000) / 100000).toFixed(2)}L</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Budget Limit</span>
                                <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>₹{((appr.metadata?.expenseLimit || 800000) / 100000).toFixed(2)}L</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Actual Spent</span>
                                <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>₹{((appr.metadata?.actualCost || 750000) / 100000).toFixed(2)}L</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#059669', display: 'block', fontWeight: 700 }}>Money Saved</span>
                                <strong style={{ fontSize: '13px', color: '#059669' }}>+₹{(appr.metadata?.savingsAchieved || 50000).toLocaleString('en-IN')}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Team Share %</span>
                                <strong style={{ fontSize: '12.5px', color: '#0f172a' }}>{appr.metadata?.incentivePercentage || 20}%</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#047857', display: 'block', fontWeight: 700 }}>Team Bonus</span>
                                <strong style={{ fontSize: '13.5px', color: '#047857' }}>₹{appr.amount.toLocaleString('en-IN')}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '10px', color: '#0284c7', display: 'block', fontWeight: 700 }}>Company Keeps</span>
                                <strong style={{ fontSize: '13px', color: '#0284c7' }}>+₹{((appr.metadata?.savingsAchieved || 50000) - appr.amount).toLocaleString('en-IN')}</strong>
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
                              <ShieldCheck size={13} color="#16a34a" />
                              <span>Checks Passed: Job 100% Finished &amp; Customer Paid in Full</span>
                            </div>
                            <div style={{
                              fontSize: '11px',
                              color: '#065f46',
                              background: '#ecfdf5',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              border: '1px solid rgba(5, 150, 105, 0.15)'
                            }}>
                              <strong>Bonus Split:</strong> Plant Head (40%: ₹{Math.round(appr.amount * 0.4).toLocaleString('en-IN')}) • Project Lead (30%: ₹{Math.round(appr.amount * 0.3).toLocaleString('en-IN')}) • Quality (15%: ₹{Math.round(appr.amount * 0.15).toLocaleString('en-IN')}) • Site (15%: ₹{Math.round(appr.amount * 0.15).toLocaleString('en-IN')})
                            </div>
                          </div>
                        ) : appr.metadata && (
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                            gap: '8px',
                            background: '#ffffff',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: '1px solid var(--border-subtle)'
                          }}>
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Category / Authority</span>
                              <strong style={{ fontSize: '12px', color: '#0f172a' }}>{appr.metadata.category || appr.metadata.requiredApproverRole || 'Governance'}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Reference / Item</span>
                              <strong style={{ fontSize: '12px', color: '#0f172a' }}>{appr.metadata.iprNumber || appr.metadata.material || appr.metadata.itemName || appr.metadata.projectCode || appr.projectCode || 'Baseline'}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Code</span>
                              <code style={{ fontSize: '11.5px', color: '#047857', fontWeight: 700 }}>{appr.metadata.partNo || appr.metadata.itemCode}</code>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Quantity</span>
                              <strong style={{ fontSize: '12px', color: '#0f172a' }}>{appr.metadata.qty} {appr.metadata.uom}</strong>
                            </div>
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Rate</span>
                              <strong style={{ fontSize: '12px', color: '#0f172a' }}>₹{appr.metadata.rate?.toLocaleString('en-IN')}</strong>
                            </div>
                            {appr.metadata.gstNumber && (
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>GST Number</span>
                                <code style={{ fontSize: '11px', color: '#334155' }}>{appr.metadata.gstNumber}</code>
                              </div>
                            )}
                            <div>
                              <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Total Cost</span>
                              <strong style={{ fontSize: '12.5px', color: '#16a34a' }}>₹{appr.metadata.totalCost?.toLocaleString('en-IN')}</strong>
                            </div>
                            {appr.metadata.supplierName && (
                              <div>
                                <span style={{ fontSize: '10px', color: '#64748b', display: 'block', fontWeight: 600 }}>Supplier</span>
                                <span style={{ fontSize: '11.5px', color: '#0f172a', fontWeight: 600 }}>{appr.metadata.supplierName}</span>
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
                    Requested by: <strong style={{ color: 'var(--text-primary)' }}>{appr.requester}</strong> ({appr.department}) • Value: <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>₹{(appr.amount / 100000).toFixed(2)} Lakh</strong>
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
      {reviewModalAppr && (
        <div className="modal-backdrop" onClick={() => setReviewModalAppr(null)}>
          <div className="modal-card" style={{ maxWidth: '540px', borderRadius: '20px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                  {decisionType === 'Approved' ? 'Authorize Governance Approval' : 'Reject Request'}
                </h2>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Decision will be indelibly stamped in the corporate compliance audit log.
                </div>
              </div>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', background: 'var(--bg-canvas)', padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                Executing decision as <strong style={{ color: 'var(--text-primary)' }}>{currentRole}</strong> for:
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px' }}>
                  {reviewModalAppr.title}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                  Commercial exposure: ₹{(reviewModalAppr.amount / 100000).toFixed(2)} Lakh
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Reviewer Reason & Compliance Audit Note</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={reviewComment}
                  onChange={e => setReviewComment(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer" style={{ marginTop: '10px' }}>
              <button className="btn-secondary" onClick={() => setReviewModalAppr(null)}>
                Cancel
              </button>
              <button
                className={decisionType === 'Approved' ? "btn-lime" : "btn-danger"}
                onClick={handleConfirmDecision}
              >
                Confirm {decisionType}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
