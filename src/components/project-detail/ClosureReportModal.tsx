import React, { useState } from 'react';
import {
  CheckCircle2,
  Printer,
  Download,
  AlertTriangle,
  Award,
  TrendingUp,
  X,
} from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { AttachedFileMeta } from '../FileAttachmentPicker';
import { Project, TaskProofAttachment } from '../../types';
import { industrialStore } from '../../services/store';
import { formatInr, formatLakhs } from './helpers';

interface ClosureReportModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onClosed: () => void;
}

export const ClosureReportModal: React.FC<ClosureReportModalProps> = ({
  open,
  project,
  onClose,
  onClosed,
}) => {
  const [clientSignOffRef, setClientSignOffRef] = useState(project.closureRecord?.clientSignOffRef || '');
  const [handoverFile, setHandoverFile] = useState<AttachedFileMeta | null>(null);
  const [lessonsLearned, setLessonsLearned] = useState(
    project.closureRecord?.lessonsLearned || 'Parallel CNC machining and early ultrasonic qualification reduced commissioning risk.'
  );
  const [deviationsSummary, setDeviationsSummary] = useState(
    project.closureRecord?.deviationsSummary || 'All PO line items verified against final contractual tolerances and customer acceptance criteria.'
  );
  const [overrideGate, setOverrideGate] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; warnings?: string[]; isError?: boolean } | null>(null);

  const report = industrialStore.getProjectClosureReport(project.id, {
    lessonsLearned,
    deviationsSummary,
  });

  if (!report) return null;

  const currentRole = industrialStore.getCurrentRole();
  const canCloseProject = currentRole === 'Director' || currentRole === 'Project Manager';
  const canOverrideClosureGate = currentRole === 'Director';
  const isAlreadyClosed = project.status === 'Closed' && Boolean(project.closureRecord);

  const handleCloseProject = (e: React.FormEvent) => {
    e.preventDefault();
    const actor = industrialStore.getCurrentUser()?.name || project.owner;
    const cert: TaskProofAttachment | undefined = handoverFile
      ? {
          id: `handover-${Date.now()}`,
          name: handoverFile.name,
          type: handoverFile.type === 'image' ? 'image' : 'document',
          uploadedAt: new Date().toISOString().split('T')[0],
          uploadedBy: actor,
          size: handoverFile.size,
          fileData: handoverFile.dataUrl,
        }
      : undefined;

    const res = industrialStore.closeProject(project.id, {
      clientSignOffRef: clientSignOffRef.trim() || undefined,
      handoverCertificate: cert,
      lessonsLearned: lessonsLearned.trim(),
      deviationsSummary: deviationsSummary.trim(),
      overrideIncompleteGate: overrideGate,
      closedBy: actor,
    });

    setFeedback({ text: res.message, warnings: res.warnings, isError: !res.success });
    if (res.success) {
      onClosed();
    }
  };

  const handleExportCsv = () => {
    const lines = [
      ['Ligent Machines — Project Closure Report', report.projectCode],
      ['Project Name', report.projectName],
      ['Customer', report.customerName],
      ['PO Number', report.poNumber],
      ['Quotation Number', report.quotationNumber || '-'],
      ['Planned Duration (Days)', String(report.plannedDurationDays)],
      ['Actual Duration (Days)', String(report.actualDurationDays)],
      ['Schedule Variance (Days)', String(report.scheduleVarianceDays)],
      ['Contract PO Value (INR)', String(report.contractPoValue)],
      ['Approved Budget (INR)', String(report.approvedBudget)],
      ['Actual Expenses Total (INR)', String(report.actualExpensesTotal)],
      ['Gross Profit (INR)', String(report.grossProfit)],
      ['Gross Margin %', `${report.grossMarginPct}%`],
      ['Total Invoiced (INR)', String(report.totalInvoiced)],
      ['Total Collected (INR)', String(report.totalCollected)],
      ['Customer Outstanding (INR)', String(report.outstandingCustomerBalance)],
      ['Vendor Payables Billed (INR)', String(report.vendorPayablesTotal)],
      ['Vendor Paid Total (INR)', String(report.vendorPaidTotal)],
      ['Vendor Pending Liabilities (INR)', String(report.vendorOutstandingLiabilities)],
      ['Tasks Completed', `${report.completedTasks}/${report.totalTasks} (${report.taskCompletionPct}%)`],
    ];
    const csv = lines.map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Closure_Report_${report.projectCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="closure-report-title"
      className="pdm-subdialog"
      style={{ '--pdm-sub-width': '980px' } as React.CSSProperties}
    >
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Award size={19} color="#c2410c" aria-hidden="true" />
            <div>
              <h2 id="closure-report-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                Project Closure &amp; Performance Report — {report.projectCode}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                {report.projectName} · {report.customerName} · Generated {report.generatedAt}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={handleExportCsv}>
              <Download size={13} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => window.print()}>
              <Printer size={13} aria-hidden="true" />
              <span>Print Report</span>
            </button>
            <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close closure report">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isAlreadyClosed && (
            <div className="pdm-mini-stat is-good" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px', fontSize: '12.5px', fontWeight: 700, color: '#166534' }}>
              <CheckCircle2 size={18} color="#15803d" aria-hidden="true" />
              <span>
                Project Formally Closed on {project.closureRecord?.closedAt} by {project.closureRecord?.closedBy}
                {project.closureRecord?.clientSignOffRef ? ` · Sign-Off Ref: ${project.closureRecord.clientSignOffRef}` : ''}
              </span>
            </div>
          )}

          {feedback && (
            <div
              role={feedback.isError ? 'alert' : 'status'}
              aria-live={feedback.isError ? 'assertive' : 'polite'}
              style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: feedback.isError ? '#fef2f2' : '#f0fdf4',
                border: `1px solid ${feedback.isError ? '#fecaca' : '#bbf7d0'}`,
                color: feedback.isError ? '#991b1b' : '#166534',
                fontSize: '12px',
              }}
            >
              <div style={{ fontWeight: 700 }}>{feedback.text}</div>
              {feedback.warnings && feedback.warnings.length > 0 && (
                <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
                  {feedback.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
            </div>
          )}

          {/* Top Executive Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
            <div className="pdm-kpi-card">
              <div className="pdm-kpi-head"><span className="pdm-kpi-label">Contract PO vs Quoted</span></div>
              <div className="pdm-kpi-value tabular-nums">{formatLakhs(report.contractPoValue, 2)}</div>
              <div className="pdm-kpi-foot">
                PO: {report.poNumber} {report.quotedValue ? `· Quote ${formatLakhs(report.quotedValue, 2)}` : ''}
              </div>
            </div>

            <div className="pdm-kpi-card">
              <div className="pdm-kpi-head"><span className="pdm-kpi-label">Budget vs Actual Spend</span></div>
              <div className="pdm-kpi-value tabular-nums" style={{ color: report.budgetVarianceAmount >= 0 ? '#15803d' : '#dc2626' }}>
                {formatLakhs(report.actualExpensesTotal, 2)} / {formatLakhs(report.approvedBudget, 2)}
              </div>
              <div className="pdm-kpi-foot tabular-nums" style={{ color: report.budgetVarianceAmount >= 0 ? '#15803d' : '#dc2626' }}>
                {report.budgetVarianceAmount >= 0
                  ? `Under budget by ${formatInr(report.budgetVarianceAmount)}`
                  : `Over budget by ${formatInr(Math.abs(report.budgetVarianceAmount))}`}
              </div>
            </div>

            <div className="pdm-kpi-card">
              <div className="pdm-kpi-head"><span className="pdm-kpi-label">Realized Profitability</span></div>
              <div className="pdm-kpi-value tabular-nums" style={{ color: report.grossProfit >= 0 ? '#15803d' : '#dc2626' }}>
                {report.grossMarginPct}% ({formatLakhs(report.grossProfit, 2)})
              </div>
              <div className="pdm-kpi-foot">Planned Margin: {report.plannedMarginPct}%</div>
            </div>

            <div className="pdm-kpi-card">
              <div className="pdm-kpi-head"><span className="pdm-kpi-label">Settlement ({report.collectionPct}%)</span></div>
              <div className="pdm-kpi-value tabular-nums" style={{ color: report.outstandingCustomerBalance === 0 ? '#15803d' : '#b45309' }}>
                {formatLakhs(report.totalCollected, 2)} / {formatLakhs(report.totalInvoiced, 2)}
              </div>
              <div className="pdm-kpi-foot" style={{ color: report.outstandingCustomerBalance > 0 ? '#b45309' : '#15803d' }}>
                Outstanding: {formatInr(report.outstandingCustomerBalance)}
              </div>
            </div>

            <div className="pdm-kpi-card">
              <div className="pdm-kpi-head"><span className="pdm-kpi-label">Schedule &amp; Tasks</span></div>
              <div className="pdm-kpi-value tabular-nums">
                {report.completedTasks}/{report.totalTasks} ({report.taskCompletionPct}%)
              </div>
              <div className="pdm-kpi-foot" style={{ color: report.scheduleVarianceDays > 0 ? '#dc2626' : '#15803d' }}>
                {report.onTimeStatus} ({report.scheduleVarianceDays > 0 ? `+${report.scheduleVarianceDays}d slip` : `${report.scheduleVarianceDays}d`})
              </div>
            </div>
          </div>

          {/* PO Line Item Actuals Breakdown */}
          <section className="pdm-section" aria-label="PO Line Item Financials">
            <div className="pdm-section-head">
              <div className="pdm-section-title" style={{ fontSize: '13.5px' }}>
                <TrendingUp size={15} color="#c2410c" aria-hidden="true" />
                <span>PO Line Item Financials &amp; Completion</span>
              </div>
            </div>
            <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="PO Line Item Closure Breakdown">
              <table className="modern-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Line Description</th>
                    <th scope="col">Owner / Dept</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Contract (₹)</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Target Budget</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Actual Spend</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Variance</th>
                    <th scope="col" style={{ textAlign: 'right' }}>Done</th>
                  </tr>
                </thead>
                <tbody>
                  {report.poLineItemBreakdown.map(li => (
                    <tr key={li.lineNumber}>
                      <td className="tabular-nums">{li.lineNumber}</td>
                      <td style={{ fontWeight: 600 }}>{li.description}</td>
                      <td>{li.responsiblePerson} · {li.department}</td>
                      <td className="cell-amount tabular-nums">{formatInr(li.contractValue)}</td>
                      <td className="cell-amount tabular-nums">{formatInr(li.targetBudget)}</td>
                      <td className="cell-amount tabular-nums">{formatInr(li.actualSpend)}</td>
                      <td className="cell-amount tabular-nums" style={{ color: li.variance >= 0 ? '#15803d' : '#dc2626', fontWeight: 600 }}>
                        {formatInr(li.variance)}
                      </td>
                      <td className="cell-amount tabular-nums">{li.completionPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Vendor Expenses & Timeline Deviations */}
          <div className="pdm-two-col">
            <section className="pdm-section" aria-label="Vendor Settlements">
              <div className="pdm-section-head">
                <span className="pdm-section-title" style={{ fontSize: '13px' }}>
                  Vendor Settlements (Pending: {formatInr(report.vendorOutstandingLiabilities)})
                </span>
              </div>
              <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Vendor Settlements">
                <table className="modern-table" style={{ fontSize: '11.5px' }}>
                  <thead>
                    <tr>
                      <th scope="col">Vendor</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Billed</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Paid</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.vendorBreakdown.length === 0 ? (
                      <tr><td colSpan={4} className="pdm-empty">No vendor IPR invoices recorded.</td></tr>
                    ) : report.vendorBreakdown.map((v, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{v.vendorName}</td>
                        <td className="cell-amount tabular-nums">{formatInr(v.totalBilled)}</td>
                        <td className="cell-amount tabular-nums" style={{ color: '#15803d' }}>{formatInr(v.totalPaid)}</td>
                        <td className="cell-amount tabular-nums" style={{ color: v.pendingLiability > 0 ? '#dc2626' : '#15803d' }}>
                          {formatInr(v.pendingLiability)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="pdm-section" aria-label="Timeline Variances and Insights">
              <div className="pdm-section-head">
                <span className="pdm-section-title" style={{ fontSize: '13px' }}>
                  Timeline Variances &amp; Key Insights ({report.deviationsAndLessons.length})
                </span>
              </div>
              <div
                style={{
                  border: '1px solid rgba(94, 32, 4, 0.09)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                  background: 'var(--bg-card-subtle)',
                  fontSize: '11.5px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                  maxHeight: '180px',
                  overflowY: 'auto',
                }}
              >
                {report.deviationsAndLessons.length === 0 ? (
                  <span style={{ color: '#15803d', fontWeight: 500 }}>Zero schedule, budget, or PO deviations recorded.</span>
                ) : report.deviationsAndLessons.map((d, i) => (
                  <div key={i}>• {d}</div>
                ))}
              </div>
            </section>
          </div>

          {/* Close Project Form (if not closed yet and authorized) */}
          {!isAlreadyClosed && canCloseProject && (
            <form onSubmit={handleCloseProject} className="pdm-section" style={{ gap: '12px' }}>
              <div className="pdm-section-title" style={{ fontSize: '13.5px' }}>
                Formal Project Closure Sign-Off
              </div>
              <div className="pdm-two-col">
                <div>
                  <label htmlFor="cls-ref" className="form-label">Client Acceptance / FAT Sign-Off Reference</label>
                  <input id="cls-ref" className="form-input" value={clientSignOffRef} onChange={e => setClientSignOffRef(e.target.value)} placeholder="e.g. MOM-FAT-2026-11" />
                </div>
                <div>
                  <label className="form-label">Final Handover / Acceptance Document</label>
                  <FileUploadDropzone value={handoverFile} onFileSelected={setHandoverFile} onClear={() => setHandoverFile(null)} title="Upload client sign-off certificate" />
                </div>
              </div>
              <div className="pdm-two-col">
                <div>
                  <label htmlFor="cls-dev" className="form-label">Deviations Summary</label>
                  <textarea id="cls-dev" className="form-textarea" rows={2} value={deviationsSummary} onChange={e => setDeviationsSummary(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="cls-les" className="form-label">Lessons Learned</label>
                  <textarea id="cls-les" className="form-textarea" rows={2} value={lessonsLearned} onChange={e => setLessonsLearned(e.target.value)} />
                </div>
              </div>
              {canOverrideClosureGate && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={overrideGate} onChange={e => setOverrideGate(e.target.checked)} />
                  <AlertTriangle size={13} color="#d97706" aria-hidden="true" />
                  <span>Executive closure override (Director only — close even if minor pending tasks remain)</span>
                </label>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
                <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn-lime">Formally Close Project &amp; Lock Closure Report</button>
              </div>
            </form>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
