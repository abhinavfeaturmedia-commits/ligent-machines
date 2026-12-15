// Director Briefing Modal
// Live daily executive summary with visual budget meter and 1-tap approvals

import React, { useState } from 'react';
import { X, ShieldAlert, CheckCircle, Clock, AlertTriangle, Trophy, Award, Check } from 'lucide-react';
import { industrialStore } from '../services/store';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { OptimizedPicture } from './ui/OptimizedPicture';
import { isStatutoryTaxInvoice } from '../utils/documentFormatting';
import { useToast } from './ui/ToastContext';

interface DirectorBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToApprovals: () => void;
}

export const DirectorBriefingModal: React.FC<DirectorBriefingModalProps> = ({
  isOpen,
  onClose,
  onNavigateToApprovals
}) => {
  const { showToast } = useToast();
  const [, setTick] = useState(0);

  if (!isOpen) return null;

  const projects = industrialStore.getProjects();
  const approvals = industrialStore.getApprovals().filter(a => a.status === 'Pending');
  const invoices = industrialStore.getInvoices().filter(isStatutoryTaxInvoice);
  const savingsSummary = industrialStore.getTotalCostSavingsSummary();
  const milestoneNotifs = industrialStore.getNotifications().filter(n => n.type === 'milestone');
  const currentUser = industrialStore.getCurrentUser();

  const totalBudget = projects.reduce((sum, p) => sum + p.budgetApproved, 0);
  const totalActual = projects.reduce((sum, p) => sum + p.actualCost, 0);
  const totalCommitted = projects.reduce((sum, p) => sum + p.committedCost, 0);
  const usedTotal = totalActual + totalCommitted;
  const usedPct = totalBudget > 0 ? Math.round((usedTotal / totalBudget) * 100) : 0;
  const overdueInvoices = invoices.filter(i => i.status === 'Overdue');
  const overdueTotal = overdueInvoices.reduce((sum, i) => sum + i.balanceDue, 0);

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const handleQuickApprove = (approvalId: string, title: string) => {
    industrialStore.resolveApproval(
      approvalId,
      'Approved',
      'Approved directly from Director Morning Briefing.',
      `Director (${currentUser.name})`
    );
    showToast(`Approved "${title}".`, 'success', 'Decision Saved');
    setTick(t => t + 1);
  };

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="director-briefing-title"
      className="pdm-dialog"
      style={{ maxWidth: '780px' }}
    >
      {/* Header */}
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#fff3eb', border: '1px solid rgba(253, 103, 2, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}>
            <OptimizedPicture src="/website_images/ligent-mark.png" alt="" width={24} height={24} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <h1 id="director-briefing-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Director&apos;s Daily Summary
            </h1>
            <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px', display: 'block' }}>
              Live Company Pulse • {todayFormatted}
            </span>
          </div>
        </div>
        <button type="button" className="modal-close-btn" aria-label="Close daily summary" onClick={onClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px', overflowY: 'auto' }}>
        {/* Executive Summary Metrics */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
          <div style={{ background: 'var(--bg-secondary)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Total Job Budgets</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', marginTop: '4px' }}>
              ₹{(totalBudget / 100000).toFixed(1)} Lakh
            </div>
            <div style={{ fontSize: '11px', color: 'var(--color-emerald)', marginTop: '2px' }}>Across {projects.length} Active Jobs</div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Spent + Ordered</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', marginTop: '4px' }}>
              ₹{(usedTotal / 100000).toFixed(1)} Lakh
            </div>
            <div className="simple-bar-track" style={{ marginTop: '6px' }}>
              <div
                className="simple-bar-fill"
                style={{
                  inlineSize: `${Math.min(100, usedPct)}%`,
                  background: usedPct > 95 ? '#dc2626' : usedPct > 80 ? '#d97706' : '#059669'
                }}
              />
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px' }}>
              {usedPct}% of budget used
            </div>
          </div>

          <div style={{ background: 'rgba(239, 68, 68, 0.04)', padding: '14px 16px', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            <div style={{ fontSize: '11px', color: 'var(--color-red)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Overdue Bills</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-red)', fontVariantNumeric: 'tabular-nums', marginTop: '4px' }}>
              ₹{(overdueTotal / 100000).toFixed(2)} Lakh
            </div>
            <div style={{ fontSize: '11px', color: 'var(--color-red)', marginTop: '2px' }}>{overdueInvoices.length} Bills Waiting Payment</div>
          </div>

          <div style={{ background: 'rgba(5, 150, 105, 0.05)', padding: '14px 16px', borderRadius: '12px', border: '1px solid rgba(5, 150, 105, 0.2)' }}>
            <div style={{ fontSize: '11px', color: '#047857', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Money Saved Under Budget</div>
            <div style={{ fontSize: '20px', fontWeight: 700, color: '#047857', fontVariantNumeric: 'tabular-nums', marginTop: '4px' }}>
              ₹{savingsSummary.totalSavings.toLocaleString('en-IN')}
            </div>
            <div style={{ fontSize: '11px', color: '#059669', marginTop: '2px' }}>
              Team Bonus: ₹{savingsSummary.totalIncentivesDisbursed.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Section 1: Decisions Required Right Now (1-Tap Approve) */}
        <div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldAlert size={16} color="var(--color-red)" aria-hidden="true" />
            <span>Waiting for Your Yes / No ({approvals.length})</span>
          </div>

          {approvals.length === 0 ? (
            <div className="explain-banner">
              <CheckCircle size={16} color="var(--color-emerald)" aria-hidden="true" />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Nothing is waiting for your approval right now.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {approvals.map(appr => {
                const isIncentive = appr.type === 'Cost-Saving Incentive Award';
                const isLock = appr.type === 'Budget Overrun Lock';
                return (
                  <div
                    key={appr.id}
                    style={{
                      background: isIncentive ? 'rgba(5, 150, 105, 0.05)' : isLock ? 'rgba(239, 68, 68, 0.04)' : 'rgba(245, 158, 11, 0.04)',
                      border: `1px solid ${isIncentive ? 'rgba(5, 150, 105, 0.25)' : isLock ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)'}`,
                      padding: '12px 14px',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ minInlineSize: 0, flex: '1 1 260px' }}>
                      <div style={{ fontWeight: 700, fontSize: '13px', color: isIncentive ? '#047857' : isLock ? 'var(--color-red)' : '#b45309', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {isIncentive && <Trophy size={14} color="#059669" aria-hidden="true" />}
                        <span>{appr.title}</span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {appr.triggeredRule}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-lime"
                        style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: '9999px' }}
                        onClick={() => handleQuickApprove(appr.id, appr.title)}
                      >
                        <Check size={13} aria-hidden="true" />
                        <span>Approve Now</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: '9999px' }}
                        onClick={() => {
                          onClose();
                          onNavigateToApprovals();
                        }}
                      >
                        See Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 2: Active Project Blockers */}
        <div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={16} color="var(--color-amber)" aria-hidden="true" />
            <span>Jobs Stuck or Needing Help</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {projects.filter(p => p.mainBlocker).length === 0 ? (
              <div className="explain-banner">
                <CheckCircle size={16} color="var(--color-emerald)" aria-hidden="true" />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>No jobs are blocked today.</span>
              </div>
            ) : (
              projects.filter(p => p.mainBlocker).map(p => (
                <div key={p.id} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>{p.code} — {p.name}</span>
                    <span className="status-pill pending">{p.vertical}</span>
                  </div>
                  <div style={{ fontSize: '12px', color: '#b45309', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={13} aria-hidden="true" />
                    <span><strong>Problem:</strong> {p.mainBlocker}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Section 3: Recent Milestone Wins */}
        <div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Award size={16} color="var(--color-emerald)" aria-hidden="true" />
            <span>Recent Stage Milestones Finished ({milestoneNotifs.length})</span>
          </div>

          {milestoneNotifs.length === 0 ? (
            <div className="explain-banner">
              <CheckCircle size={16} color="var(--color-emerald)" aria-hidden="true" />
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Completed job stages will show up here as soon as teams finish them.
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {milestoneNotifs.slice(0, 4).map(notif => (
                <div
                  key={notif.id}
                  style={{
                    background: 'rgba(5, 150, 105, 0.04)',
                    border: '1px solid rgba(5, 150, 105, 0.2)',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: '#047857' }}>{notif.title}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                      {notif.timestamp}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    {notif.message}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="modal-footer">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          Print Summary
        </button>
      </div>
    </NativeModalDialog>
  );
};
