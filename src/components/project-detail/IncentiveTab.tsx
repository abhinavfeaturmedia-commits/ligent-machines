import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Edit3,
  Lock,
  Percent,
  Plus,
  Receipt,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Truck,
  User,
  Users,
  X
} from 'lucide-react';
import {
  IncentiveDistributionItem,
  Project,
  StageCostAnalyticsItem,
  StageCostAnalyticsSummary
} from '../../types';
import { industrialStore } from '../../services/store';
import { formatLakhs } from './helpers';

type SavingsCalc = ReturnType<typeof industrialStore.calculateProjectSavings>;

export interface IncentiveTabProps {
  liveProject: Project;
  isDirector: boolean;
  savingsCalc: SavingsCalc;
  stageAnalytics: StageCostAnalyticsSummary;
  isConfigDrawerOpen: boolean;
  setIsConfigDrawerOpen: (v: boolean) => void;
  editPoValue: number;
  setEditPoValue: (v: number) => void;
  editExpenseLimit: number;
  setEditExpenseLimit: (v: number) => void;
  editIncentivePct: number;
  setEditIncentivePct: (v: number) => void;
  incentiveActionMessage: string | null;
  onSaveDirectorConfig: (e: React.FormEvent) => void;
  onDirectApproveIncentive: () => void;
  onClaimIncentive: () => void;
  isEditingDistribution: boolean;
  distributionDraft: IncentiveDistributionItem[];
  distActionMessage: string | null;
  onStartEditDistribution: () => void;
  onCancelEditDistribution: () => void;
  onUpdateDistributionRow: (idx: number, field: keyof IncentiveDistributionItem, val: any) => void;
  onAddDistributionRow: () => void;
  onRemoveDistributionRow: (idx: number) => void;
  onPresetEqualSplit: () => void;
  onPresetIndividualMembers: () => void;
  onPresetStandardExecutive: () => void;
  onPresetLeadAndTeam: () => void;
  onAutoAssignRemainder: () => void;
  onSaveDistribution: () => void;
  isEditingStageCosts: boolean;
  stageCostsDraft: StageCostAnalyticsItem[];
  stageCostActionMsg: string | null;
  onStartEditStageCosts: () => void;
  onCancelEditStageCosts: () => void;
  onUpdateStageDraftRow: (stageId: string, field: 'budgetAllocated' | 'actualCost', val: number) => void;
  onSaveStageCosts: () => void;
}

const DIST_COLORS = ['#059669', '#0284c7', '#d97706', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1'];

export const IncentiveTab: React.FC<IncentiveTabProps> = ({
  liveProject,
  isDirector,
  savingsCalc,
  stageAnalytics,
  isConfigDrawerOpen,
  setIsConfigDrawerOpen,
  editPoValue,
  setEditPoValue,
  editExpenseLimit,
  setEditExpenseLimit,
  editIncentivePct,
  setEditIncentivePct,
  incentiveActionMessage,
  onSaveDirectorConfig,
  onDirectApproveIncentive,
  onClaimIncentive,
  isEditingDistribution,
  distributionDraft,
  distActionMessage,
  onStartEditDistribution,
  onCancelEditDistribution,
  onUpdateDistributionRow,
  onAddDistributionRow,
  onRemoveDistributionRow,
  onPresetEqualSplit,
  onPresetIndividualMembers,
  onPresetStandardExecutive,
  onPresetLeadAndTeam,
  onAutoAssignRemainder,
  onSaveDistribution,
  isEditingStageCosts,
  stageCostsDraft,
  stageCostActionMsg,
  onStartEditStageCosts,
  onCancelEditStageCosts,
  onUpdateStageDraftRow,
  onSaveStageCosts
}) => {
  const totalAllocatedInDraft = Math.round(
    distributionDraft.reduce((s, r) => s + (Number(r.sharePercent) || 0), 0) * 10
  ) / 10;
  const remainderInDraft = Math.round((100 - totalAllocatedInDraft) * 10) / 10;
  const isValid100 = Math.abs(totalAllocatedInDraft - 100) <= 0.1;
  const activeDistribution = savingsCalc.distribution || [];

  const activeStages = isEditingStageCosts ? stageCostsDraft : stageAnalytics.stages;
  const currentTotalBudget = activeStages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
  const currentTotalActual = activeStages.reduce((acc, s) => acc + (s.actualCost || 0), 0);
  const currentNetSavings = currentTotalBudget - currentTotalActual;

  let topSaver = activeStages.find(s => s.isTopSaver) || null;
  let heaviestSpend = activeStages.find(s => s.isHeaviestSpend) || null;
  let worstOverrun = stageAnalytics.worstOverrunStage;

  if (isEditingStageCosts) {
    let maxSav = 0;
    let maxSpd = 0;
    let maxOvr = 0;
    topSaver = null;
    heaviestSpend = null;
    worstOverrun = null;
    activeStages.forEach(s => {
      if (s.savings > maxSav) {
        maxSav = s.savings;
        topSaver = s;
      }
      if (s.actualCost > maxSpd) {
        maxSpd = s.actualCost;
        heaviestSpend = s;
      }
      if (s.overrun > maxOvr) {
        maxOvr = s.overrun;
        worstOverrun = s;
      }
    });
  }

  return (
    <div className="pdm-stack">
      {/* Header Card */}
      <section className="pdm-section">
        <div className="pdm-section-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div className="apple-kpi-icon-wrap" style={{ background: '#fff4ec', color: '#c2410c' }}>
              <Award size={18} aria-hidden="true" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2 className="pdm-section-title">Cost-Saving Incentive Engine</h2>
                <span className="status-pill completed">Gainsharing</span>
              </div>
              <p className="pdm-section-sub">
                Finish under the {formatLakhs(savingsCalc.expenseLimit, 2)} limit to expand company margin and reward the team.
              </p>
            </div>
          </div>

          <div className="pdm-actions-row">
            {isDirector && (
              <button
                type="button"
                className="btn-secondary pdm-btn-compact"
                onClick={() => setIsConfigDrawerOpen(!isConfigDrawerOpen)}
              >
                <Sliders size={13} aria-hidden="true" />
                <span>{isConfigDrawerOpen ? 'Close Controls' : 'Configure Baseline'}</span>
              </button>
            )}

            {liveProject.incentiveStatus === 'Director Approved' ? (
              <span className="status-pill completed">Award Disbursed</span>
            ) : liveProject.incentiveStatus === 'Claimed' ? (
              isDirector ? (
                <button type="button" className="btn-lime pdm-btn-compact" onClick={onDirectApproveIncentive}>
                  <CheckCircle2 size={13} aria-hidden="true" />
                  <span>Authorize Award (₹{savingsCalc.incentiveAmount.toLocaleString('en-IN')})</span>
                </button>
              ) : (
                <span className="status-pill warning">Pending Director Sign-off</span>
              )
            ) : savingsCalc.isCostSavingApplied ? (
              <button type="button" className="btn-lime pdm-btn-compact" onClick={onClaimIncentive}>
                <Trophy size={13} aria-hidden="true" />
                <span>Submit Claim (₹{savingsCalc.incentiveAmount.toLocaleString('en-IN')})</span>
              </button>
            ) : savingsCalc.savingsAchieved > 0 ? (
              <span className="status-pill neutral" title={savingsCalc.gateStatusMessage}>
                <Lock size={11} aria-hidden="true" />
                <span>Locked Until Settlement</span>
              </span>
            ) : (
              <span className="status-pill neutral">On Budget Track</span>
            )}
          </div>
        </div>

        {incentiveActionMessage && (
          <div className="explain-banner" role="status">
            <CheckCircle2 size={16} color="#059669" aria-hidden="true" />
            <span>{incentiveActionMessage}</span>
          </div>
        )}

        {isConfigDrawerOpen && isDirector && (
          <form
            onSubmit={onSaveDirectorConfig}
            style={{
              background: 'var(--bg-card-subtle)',
              border: '1px solid rgba(94, 32, 4, 0.1)',
              borderRadius: 'var(--radius-md)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div className="pdm-section-head">
              <strong style={{ fontSize: '13px', color: 'var(--color-primary-dark)' }}>
                Director Gainsharing Controls
              </strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Managing Director Authorization
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <div className="form-group">
                <label htmlFor="pdm-cfg-po-val" className="form-label">
                  Customer PO Value (₹)
                </label>
                <input
                  id="pdm-cfg-po-val"
                  type="number"
                  className="form-input"
                  value={editPoValue}
                  onChange={e => setEditPoValue(Number(e.target.value))}
                  step="10000"
                  min="100000"
                />
              </div>

              <div className="form-group">
                <label htmlFor="pdm-cfg-exp-limit" className="form-label">
                  Expense Limit (₹)
                </label>
                <input
                  id="pdm-cfg-exp-limit"
                  type="number"
                  className="form-input"
                  value={editExpenseLimit}
                  onChange={e => setEditExpenseLimit(Number(e.target.value))}
                  step="10000"
                  min="10000"
                />
              </div>

              <div className="form-group">
                <label htmlFor="pdm-cfg-pct" className="form-label">
                  Team Share on Savings ({editIncentivePct}%)
                </label>
                <input
                  id="pdm-cfg-pct"
                  type="range"
                  className="apple-slider"
                  min="5"
                  max="50"
                  step="5"
                  value={editIncentivePct}
                  onChange={e => setEditIncentivePct(Number(e.target.value))}
                  style={{ marginTop: '10px' }}
                />
                <span className="form-hint">
                  Company keeps {100 - editIncentivePct}% · Team gets {editIncentivePct}%
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => setIsConfigDrawerOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-lime pdm-btn-compact">
                Save Baseline
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 4-Pillar Metric Strip */}
      <div className="pdm-kpi-grid-4">
        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">1. Customer PO Value</span>
          <strong className="pdm-kpi-val">{formatLakhs(savingsCalc.poValue, 2)}</strong>
          <span className="pdm-kpi-foot">Ref: {liveProject.poNumber}</span>
        </article>

        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">2. Expense Limit</span>
          <strong className="pdm-kpi-val">{formatLakhs(savingsCalc.expenseLimit, 2)}</strong>
          <span className="pdm-kpi-foot">Director target ceiling</span>
        </article>

        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">3. Actual Incurred</span>
          <strong className="pdm-kpi-val">{formatLakhs(savingsCalc.actualCost, 2)}</strong>
          <span className="pdm-kpi-foot">{liveProject.progressPercent}% job complete</span>
        </article>

        <article className={`pdm-kpi-card ${savingsCalc.savingsAchieved > 0 ? 'is-accent' : ''}`}>
          <span className="eyebrow-pill">4. Cost Savings</span>
          <strong className="pdm-kpi-val" style={{ color: savingsCalc.savingsAchieved > 0 ? '#15803d' : undefined }}>
            {formatLakhs(savingsCalc.savingsAchieved, 2)}
          </strong>
          <span className="pdm-kpi-foot">
            {savingsCalc.savingsAchieved > 0
              ? `₹${savingsCalc.savingsAchieved.toLocaleString('en-IN')} net savings achieved`
              : 'Tracking to target'}
          </span>
        </article>
      </div>

      {/* Statutory 4-Gate Eligibility Check */}
      <section className="pdm-section">
        <div className="pdm-section-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {savingsCalc.isCostSavingApplied ? (
              <ShieldCheck size={16} color="#15803d" aria-hidden="true" />
            ) : (
              <Lock size={16} color="#785542" aria-hidden="true" />
            )}
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              Settlement Verification Gates
            </h3>
          </div>
          <span className={`status-pill ${savingsCalc.isCostSavingApplied ? 'completed' : 'warning'}`}>
            {savingsCalc.isCostSavingApplied ? '4/4 Cleared' : 'Gate Check In Progress'}
          </span>
        </div>

        <div className="pdm-kpi-grid-4">
          <div className={`pdm-mini-stat ${savingsCalc.isOfficiallyDone ? 'is-good' : ''}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span className="eyebrow-pill">1. Completion</span>
              {savingsCalc.isOfficiallyDone ? (
                <CheckCircle2 size={13} color="#15803d" aria-hidden="true" />
              ) : (
                <span className="pill-badge pill-amber" style={{ gap: '3px' }}>
                  <Clock size={10} aria-hidden="true" /> Pending
                </span>
              )}
            </div>
            <strong className="num-val" style={{ fontSize: '13.5px' }}>{liveProject.progressPercent}% Handover</strong>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Status: {liveProject.status}</span>
          </div>

          <div className={`pdm-mini-stat ${savingsCalc.arePaymentsCompleted ? 'is-good' : ''}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span className="eyebrow-pill">2. Payments</span>
              {savingsCalc.arePaymentsCompleted ? (
                <CheckCircle2 size={13} color="#15803d" aria-hidden="true" />
              ) : (
                <span className="pill-badge pill-amber" style={{ gap: '3px' }}>
                  <Receipt size={10} aria-hidden="true" /> Due
                </span>
              )}
            </div>
            <strong className="num-val" style={{ fontSize: '13.5px' }}>
              {savingsCalc.arePaymentsCompleted ? '100% Settled' : `${formatLakhs(savingsCalc.pendingReceivablesAmount, 2)} Due`}
            </strong>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {savingsCalc.projectInvoicesCount} invoices · {formatLakhs(savingsCalc.totalPaid, 2)} paid
            </span>
          </div>

          <div className={`pdm-mini-stat ${savingsCalc.areCommitmentsCleared ? 'is-good' : ''}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span className="eyebrow-pill">3. Vendor POs</span>
              {savingsCalc.areCommitmentsCleared ? (
                <span className="pill-badge pill-green" style={{ gap: '3px' }}>
                  <CheckCircle2 size={10} aria-hidden="true" /> Cleared
                </span>
              ) : (
                <span className="pill-badge pill-amber" style={{ gap: '3px' }}>
                  <Truck size={10} aria-hidden="true" /> Open
                </span>
              )}
            </div>
            <strong className="num-val" style={{ fontSize: '13.5px' }}>
              {savingsCalc.areCommitmentsCleared ? '₹0 Open POs' : `${formatLakhs(liveProject.committedCost || 0, 2)} Open`}
            </strong>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {savingsCalc.areCommitmentsCleared ? 'All POs closed' : 'Pending PO reconciliation'}
            </span>
          </div>

          <div className={`pdm-mini-stat ${savingsCalc.hasSavings ? 'is-good' : 'is-bad'}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
              <span className="eyebrow-pill">4. Under Limit</span>
              {savingsCalc.hasSavings ? (
                <span className="pill-badge pill-green" style={{ gap: '3px' }}>
                  <CheckCircle2 size={10} aria-hidden="true" /> Saved
                </span>
              ) : (
                <span className="pill-badge pill-red" style={{ gap: '3px' }}>
                  <X size={10} aria-hidden="true" /> Breach
                </span>
              )}
            </div>
            <strong className="num-val" style={{ fontSize: '13.5px' }}>
              {savingsCalc.hasSavings ? `Saved ₹${savingsCalc.savingsAchieved.toLocaleString('en-IN')}` : 'Over Limit'}
            </strong>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {formatLakhs(savingsCalc.actualCost, 2)} vs {formatLakhs(savingsCalc.expenseLimit, 2)}
            </span>
          </div>
        </div>

        <div className={`explain-banner ${savingsCalc.isCostSavingApplied ? '' : 'warning'}`}>
          <Sparkles size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>{savingsCalc.gateStatusMessage}</span>
        </div>
      </section>

      {/* 2-Column Profit Impact & Gainsharing Split */}
      <div className="pdm-two-col">
        <section className="pdm-section">
          <div className="pdm-section-head">
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              <TrendingUp size={15} color="#c2410c" aria-hidden="true" />
              <span>Profit Margin Expansion</span>
            </h3>
            <span className="status-pill completed">+{savingsCalc.marginExpansion}% margin</span>
          </div>

          <div className="pdm-two-col">
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Planned Profit</span>
              <strong className="num-val" style={{ fontSize: '17px' }}>{formatLakhs(savingsCalc.plannedProfit, 2)}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{savingsCalc.plannedMarginPercent}% margin</span>
            </div>
            <div className="pdm-mini-stat is-good">
              <span className="eyebrow-pill" style={{ color: '#065f46' }}>Realized Profit</span>
              <strong className="num-val" style={{ fontSize: '17px', color: '#059669' }}>
                {formatLakhs(savingsCalc.realizedProfit, 2)}
              </strong>
              <span style={{ fontSize: '11px', color: '#166534' }}>{savingsCalc.realizedMarginPercent}% margin</span>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '5px' }}>
              <span>Margin: {savingsCalc.plannedMarginPercent}% → {savingsCalc.realizedMarginPercent}%</span>
              <strong style={{ color: '#059669' }}>+₹{savingsCalc.savingsAchieved.toLocaleString('en-IN')} cash</strong>
            </div>
            <div className="progress-track" style={{ height: '7px' }}>
              <div
                className="progress-fill green"
                style={{ width: `${Math.min(100, (savingsCalc.realizedMarginPercent / 40) * 100)}%` }}
              />
            </div>
          </div>
        </section>

        <section className="pdm-section">
          <div className="pdm-section-head">
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              <Coins size={15} color="#d97706" aria-hidden="true" />
              <span>Gainsharing Split</span>
            </h3>
            <span className="status-pill warning">{savingsCalc.incentiveRate}% team share</span>
          </div>

          <div className="pdm-two-col">
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Team Award</span>
              <strong className="num-val" style={{ fontSize: '17px', color: '#b45309' }}>
                ₹{savingsCalc.incentiveAmount.toLocaleString('en-IN')}
              </strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{savingsCalc.incentiveRate}% of savings</span>
            </div>
            <div className="pdm-mini-stat is-good">
              <span className="eyebrow-pill" style={{ color: '#065f46' }}>Company Retained</span>
              <strong className="num-val" style={{ fontSize: '17px', color: '#059669' }}>
                ₹{savingsCalc.retainedGain.toLocaleString('en-IN')}
              </strong>
              <span style={{ fontSize: '11px', color: '#166534' }}>{100 - savingsCalc.incentiveRate}% bottom-line</span>
            </div>
          </div>

          <div className="apple-capsule-bar">
            <div className="apple-capsule-segment" style={{ width: `${savingsCalc.incentiveRate}%`, background: '#f59e0b' }} />
            <div className="apple-capsule-segment" style={{ width: `${100 - savingsCalc.incentiveRate}%`, background: '#10b981' }} />
          </div>
        </section>
      </div>

      {/* Team Distribution Ledger */}
      <section className="pdm-section">
        <datalist id="recipient-roles-list">
          <option value="Plant Head / Workshop Head" />
          <option value="Project Manager / Lead" />
          <option value="Lead Design Engineer" />
          <option value="Site Supervisor" />
          <option value="Quality & Inspection Head" />
          <option value="CNC Specialist / Programmer" />
          <option value="Shop-Floor Technicians & Fitters" />
          <option value="Assembly & Welding Crew" />
        </datalist>

        <datalist id="team-members-list">
          {liveProject.owner && <option value={liveProject.owner} />}
          {liveProject.teamMembers.map((tm, i) => (
            <option key={i} value={tm} />
          ))}
          <option value="Shop-Floor Technicians & Fitters" />
          <option value="Assembly & Welding Crew" />
        </datalist>

        {distActionMessage && (
          <div className="explain-banner" role="status">
            <CheckCircle2 size={15} color="#059669" aria-hidden="true" />
            <span>{distActionMessage}</span>
          </div>
        )}

        <div className="pdm-section-head">
          <div>
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              Team Incentive Distribution Ledger
            </h3>
            <p className="pdm-section-sub">
              Pool: ₹{savingsCalc.incentiveAmount.toLocaleString('en-IN')} distributed across leads and execution crew
            </p>
          </div>

          {isDirector && (!isEditingDistribution ? (
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={onStartEditDistribution}>
              <Sliders size={12} aria-hidden="true" />
              <span>Customize Share %</span>
            </button>
          ) : (
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={onCancelEditDistribution}>
              <X size={12} aria-hidden="true" />
              <span>Cancel</span>
            </button>
          ))}
        </div>

        {!isEditingDistribution ? (
          <>
            <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Team incentive distribution ledger">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th scope="col">Role</th>
                    <th scope="col">Personnel</th>
                    <th scope="col" style={{ textAlign: 'center' }}>Share</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Award</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeDistribution.map((item, idx) => (
                    <tr key={idx}>
                      <td className="cell-highlight">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: DIST_COLORS[idx % DIST_COLORS.length] }} />
                          <span>{item.role}</span>
                        </span>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <User size={12} color="#64748b" aria-hidden="true" />
                          <span>{item.name}</span>
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }} className="num-val">
                        {item.sharePercent}%
                      </td>
                      <td className="cell-amount" style={{ color: '#059669' }}>
                        ₹{item.amount.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <span className={`status-pill ${liveProject.incentiveStatus === 'Director Approved' ? 'completed' : 'warning'}`}>
                          {liveProject.incentiveStatus === 'Director Approved' ? 'Paid' : 'Ready'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="apple-capsule-bar">
              {activeDistribution.map((item, idx) => (
                <div
                  key={idx}
                  className="apple-capsule-segment"
                  style={{ width: `${item.sharePercent}%`, background: DIST_COLORS[idx % DIST_COLORS.length] }}
                  title={`${item.role}: ${item.sharePercent}%`}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="pdm-stack" style={{ gap: '12px' }}>
            <div className="pdm-actions-row">
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Presets:</span>
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={onPresetIndividualMembers}>
                <Users size={11} aria-hidden="true" />
                <span>All Members Equal</span>
              </button>
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={onPresetEqualSplit}>
                <Percent size={11} aria-hidden="true" />
                <span>Equal Split</span>
              </button>
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={onPresetStandardExecutive}>
                40 / 30 / 30
              </button>
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={onPresetLeadAndTeam}>
                50 / 50
              </button>
            </div>

            <div className={`explain-banner ${isValid100 ? '' : totalAllocatedInDraft > 100 ? 'alert' : 'warning'}`} style={{ justifyContent: 'space-between' }}>
              <span>
                {isValid100
                  ? `100.0% allocated (₹${savingsCalc.incentiveAmount.toLocaleString('en-IN')})`
                  : totalAllocatedInDraft > 100
                    ? `${totalAllocatedInDraft.toFixed(1)}% allocated — reduce by ${Math.abs(remainderInDraft).toFixed(1)}%`
                    : `${totalAllocatedInDraft.toFixed(1)}% allocated — ${remainderInDraft.toFixed(1)}% remaining`}
              </span>
              {!isValid100 && remainderInDraft > 0 && (
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={onAutoAssignRemainder}>
                  Assign {remainderInDraft.toFixed(1)}% to last row
                </button>
              )}
            </div>

            <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Edit team incentive distribution">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th scope="col">Role</th>
                    <th scope="col">Personnel / Team</th>
                    <th scope="col" style={{ textAlign: 'center' }}>Share %</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Award</th>
                    <th scope="col" style={{ textAlign: 'center' }}>Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {distributionDraft.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="text"
                          list="recipient-roles-list"
                          className="form-input"
                          aria-label={`Recipient role row ${idx + 1}`}
                          value={row.role}
                          onChange={e => onUpdateDistributionRow(idx, 'role', e.target.value)}
                          style={{ padding: '5px 8px', fontSize: '12px' }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          list="team-members-list"
                          className="form-input"
                          aria-label={`Personnel name row ${idx + 1}`}
                          value={row.name}
                          onChange={e => onUpdateDistributionRow(idx, 'name', e.target.value)}
                          style={{ padding: '5px 8px', fontSize: '12px' }}
                        />
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <button
                            type="button"
                            className="btn-secondary pdm-btn-compact"
                            style={{ padding: '2px 6px' }}
                            onClick={() => onUpdateDistributionRow(idx, 'sharePercent', Math.max(0, row.sharePercent - 5))}
                          >
                            -5
                          </button>
                          <input
                            type="number"
                            className="form-input"
                            min="0"
                            max="100"
                            aria-label={`Share percentage row ${idx + 1}`}
                            value={row.sharePercent}
                            onChange={e => onUpdateDistributionRow(idx, 'sharePercent', e.target.value)}
                            style={{ width: '56px', padding: '4px', textAlign: 'center', fontSize: '12px' }}
                          />
                          <button
                            type="button"
                            className="btn-secondary pdm-btn-compact"
                            style={{ padding: '2px 6px' }}
                            onClick={() => onUpdateDistributionRow(idx, 'sharePercent', Math.min(100, row.sharePercent + 5))}
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td className="cell-amount" style={{ color: '#059669' }}>
                        ₹{Math.round(savingsCalc.incentiveAmount * (row.sharePercent / 100)).toLocaleString('en-IN')}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="pdm-icon-btn is-danger"
                          disabled={distributionDraft.length <= 1}
                          onClick={() => onRemoveDistributionRow(idx)}
                          aria-label={`Remove row ${idx + 1}`}
                        >
                          <Trash2 size={12} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pdm-section-head">
              <button type="button" className="btn-secondary pdm-btn-compact" onClick={onAddDistributionRow}>
                <Plus size={12} aria-hidden="true" />
                <span>Add Recipient</span>
              </button>
              <div className="pdm-actions-row">
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={onCancelEditDistribution}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-lime pdm-btn-compact"
                  disabled={!isValid100}
                  onClick={onSaveDistribution}
                >
                  Save Distribution
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Stage Cost Savings & Expenditure Analysis */}
      <section className="pdm-section">
        {stageCostActionMsg && (
          <div className="explain-banner" role="status">
            <CheckCircle2 size={15} color="#059669" aria-hidden="true" />
            <span>{stageCostActionMsg}</span>
          </div>
        )}

        <div className="pdm-section-head">
          <div>
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              Stage Cost Variance Analysis
            </h3>
            <p className="pdm-section-sub">
              Net stage variance: {currentNetSavings >= 0 ? `+₹${currentNetSavings.toLocaleString('en-IN')} saved` : `-₹${Math.abs(currentNetSavings).toLocaleString('en-IN')} overrun`}
            </p>
          </div>

          {isDirector && (!isEditingStageCosts ? (
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={onStartEditStageCosts}>
              <Edit3 size={12} aria-hidden="true" />
              <span>Adjust Stage Costs</span>
            </button>
          ) : (
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={onCancelEditStageCosts}>
              <X size={12} aria-hidden="true" />
              <span>Cancel</span>
            </button>
          ))}
        </div>

        <div className="pdm-summary-grid">
          <div className="pdm-mini-stat is-good">
            <span className="eyebrow-pill" style={{ color: '#065f46' }}>Top Saver</span>
            <strong style={{ fontSize: '13px' }}>
              {topSaver && topSaver.savings > 0 ? `Stage ${topSaver.order}: ${topSaver.title}` : 'None yet'}
            </strong>
            <span className="num-val" style={{ fontSize: '12px', color: '#059669' }}>
              {topSaver && topSaver.savings > 0 ? `+₹${topSaver.savings.toLocaleString('en-IN')} (${topSaver.savingsPercent}% under)` : 'Tracking'}
            </span>
          </div>

          <div className="pdm-mini-stat">
            <span className="eyebrow-pill">Heaviest Spend</span>
            <strong style={{ fontSize: '13px' }}>
              {heaviestSpend && heaviestSpend.actualCost > 0 ? `Stage ${heaviestSpend.order}: ${heaviestSpend.title}` : '₹0 Spent'}
            </strong>
            <span className="num-val" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {heaviestSpend && heaviestSpend.actualCost > 0 ? `₹${heaviestSpend.actualCost.toLocaleString('en-IN')} (${heaviestSpend.shareOfTotalSpend}%)` : 'No stage expenses yet'}
            </span>
          </div>

          <div className={`pdm-mini-stat ${worstOverrun ? 'is-bad' : ''}`}>
            <span className="eyebrow-pill" style={{ color: worstOverrun ? '#991b1b' : undefined }}>Overrun Risk</span>
            <strong style={{ fontSize: '13px' }}>
              {worstOverrun ? `Stage ${worstOverrun.order}: ${worstOverrun.title}` : 'Zero Overruns'}
            </strong>
            <span className="num-val" style={{ fontSize: '12px', color: worstOverrun ? '#dc2626' : '#059669' }}>
              {worstOverrun ? `-₹${worstOverrun.overrun.toLocaleString('en-IN')} (+${worstOverrun.overrunPercent}%)` : `All ${activeStages.length} stages on budget`}
            </span>
          </div>
        </div>

        <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Stage cost variance analysis">
          <table className="modern-table">
            <thead>
              <tr>
                <th scope="col">Stage</th>
                <th scope="col">Status</th>
                <th scope="col" style={{ textAlign: 'right' }}>Target (₹)</th>
                <th scope="col" style={{ textAlign: 'right' }}>Actual (₹)</th>
                <th scope="col" style={{ textAlign: 'right' }}>Variance</th>
              </tr>
            </thead>
            <tbody>
              {activeStages.map(stg => {
                const isOver = stg.variance < 0;
                const isUnder = stg.variance > 0;
                return (
                  <tr key={stg.stageId}>
                    <td className="cell-highlight">
                      {stg.order}. {stg.title}
                    </td>
                    <td>
                      <span className={`status-pill ${stg.status === 'Completed' ? 'completed' : stg.status === 'In Progress' ? 'info' : 'neutral'}`}>
                        {stg.status}
                      </span>
                    </td>
                    <td className="cell-amount">
                      {isEditingStageCosts ? (
                        <input
                          type="number"
                          className="form-input"
                          aria-label={`Target budget for ${stg.title}`}
                          value={stg.budgetAllocated}
                          onChange={e => onUpdateStageDraftRow(stg.stageId, 'budgetAllocated', Number(e.target.value))}
                          step="10000"
                          min="0"
                          style={{ width: '110px', padding: '4px 6px', textAlign: 'right' }}
                        />
                      ) : (
                        `₹${stg.budgetAllocated.toLocaleString('en-IN')}`
                      )}
                    </td>
                    <td className="cell-amount">
                      {isEditingStageCosts ? (
                        <input
                          type="number"
                          className="form-input"
                          aria-label={`Actual cost for ${stg.title}`}
                          value={stg.actualCost}
                          onChange={e => onUpdateStageDraftRow(stg.stageId, 'actualCost', Number(e.target.value))}
                          step="5000"
                          min="0"
                          style={{ width: '110px', padding: '4px 6px', textAlign: 'right' }}
                        />
                      ) : (
                        `₹${stg.actualCost.toLocaleString('en-IN')}`
                      )}
                    </td>
                    <td className="cell-amount" style={{ color: isUnder ? '#059669' : isOver ? '#dc2626' : 'var(--text-muted)' }}>
                      {isUnder
                        ? `+₹${stg.savings.toLocaleString('en-IN')}`
                        : isOver
                          ? `-₹${stg.overrun.toLocaleString('en-IN')}`
                          : '₹0'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {isEditingStageCosts && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={onCancelEditStageCosts}>
              Cancel
            </button>
            <button type="button" className="btn-lime pdm-btn-compact" onClick={onSaveStageCosts}>
              Save Stage Costs
            </button>
          </div>
        )}
      </section>

      {/* Collapsible Governance Timeline */}
      <details className="apple-disclosure">
        <summary>
          <span>Directorial Governance Timeline (5 Steps)</span>
        </summary>
        <div className="apple-disclosure-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">1. Baseline</span>
              <strong className="num-val">{formatLakhs(savingsCalc.expenseLimit, 2)} limit</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Set by Managing Director</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">2. Execution</span>
              <strong className="num-val">{formatLakhs(savingsCalc.actualCost, 2)} actual</strong>
              <span style={{ fontSize: '11px', color: savingsCalc.hasSavings ? '#059669' : '#dc2626' }}>
                {savingsCalc.hasSavings ? `Saved ₹${savingsCalc.savingsAchieved.toLocaleString('en-IN')}` : 'No savings'}
              </span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">3. Settlement</span>
              <strong>{savingsCalc.isCostSavingApplied ? 'Verified' : 'In Progress'}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>4 statutory gates</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">4. Claim</span>
              <strong>{liveProject.incentiveStatus ? 'Submitted' : savingsCalc.isCostSavingApplied ? 'Ready' : 'Locked'}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Plant head review</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">5. Payout</span>
              <strong>{liveProject.incentiveApprovedBy || 'Pending Director'}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Disbursed via Finance</span>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
