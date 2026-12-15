import React, { useState } from 'react';
import {
  CheckCircle2,
  Printer,
  Download,
  AlertTriangle,
  Award,
  TrendingUp,
} from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { AttachedFileMeta } from '../FileAttachmentPicker';
import { Project, TaskProofAttachment } from '../../types';
import { industrialStore } from '../../services/store';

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
    <NativeModalDialog open={open} onClose={onClose} ariaLabelledBy="closure-report-title" style={{ maxWidth: '980px', width: '96vw', padding: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '92vh' }}>
        <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)', background: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Award size={20} color="#059669" />
            <div>
              <h2 id="closure-report-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
                Project Closure & Automated Performance Report — {report.projectCode}
              </h2>
              <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                {report.projectName} · {report.customerName} · Generated {report.generatedAt}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button type="button" className="btn-secondary" style={{ fontSize: '11.5px' }} onClick={handleExportCsv}>
              <Download size={13} /> Export CSV
            </button>
            <button type="button" className="btn-secondary" style={{ fontSize: '11.5px' }} onClick={() => window.print()}>
              <Printer size={13} /> Print Report
            </button>
            <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close closure report">✕</button>
          </div>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isAlreadyClosed && (
            <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '12.5px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={18} />
              <span>
                Project Formally Closed on {project.closureRecord?.closedAt} by {project.closureRecord?.closedBy}
                {project.closureRecord?.clientSignOffRef ? ` · Sign-Off Ref: ${project.closureRecord.clientSignOffRef}` : ''}
              </span>
            </div>
          )}

          {feedback && (
            <div role="status" aria-live="polite" style={{ padding: '10px 14px', borderRadius: '10px', background: feedback.isError ? '#fef2f2' : '#ecfdf5', border: `1px solid ${feedback.isError ? '#fecaca' : '#a7f3d0'}`, color: feedback.isError ? '#991b1b' : '#065f46', fontSize: '12px' }}>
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
            <div className="bento-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Contract PO vs Quoted</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                ₹{(report.contractPoValue / 100000).toFixed(2)} L
              </div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                PO: {report.poNumber} {report.quotedValue ? `· Quote ₹${(report.quotedValue / 100000).toFixed(2)}L` : ''}
              </div>
            </div>

            <div className="bento-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Budget vs Actual Spend</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: report.budgetVarianceAmount >= 0 ? '#059669' : '#dc2626' }}>
                ₹{(report.actualExpensesTotal / 100000).toFixed(2)} L / ₹{(report.approvedBudget / 100000).toFixed(2)} L
              </div>
              <div style={{ fontSize: '10.5px', color: report.budgetVarianceAmount >= 0 ? '#059669' : '#dc2626' }} className="tabular-nums">
                {report.budgetVarianceAmount >= 0 ? `Under budget by ₹${report.budgetVarianceAmount.toLocaleString('en-IN')}` : `Over budget by ₹${Math.abs(report.budgetVarianceAmount).toLocaleString('en-IN')}`}
              </div>
            </div>

            <div className="bento-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Realized Profitability</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: report.grossProfit >= 0 ? '#059669' : '#dc2626' }}>
                {report.grossMarginPct}% (₹{(report.grossProfit / 100000).toFixed(2)} L)
              </div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>Planned Margin: {report.plannedMarginPct}%</div>
            </div>

            <div className="bento-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Customer Settlement ({report.collectionPct}%)</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: report.outstandingCustomerBalance === 0 ? '#059669' : '#d97706' }}>
                ₹{(report.totalCollected / 100000).toFixed(2)} L / ₹{(report.totalInvoiced / 100000).toFixed(2)} L
              </div>
              <div style={{ fontSize: '10.5px', color: report.outstandingCustomerBalance > 0 ? '#b45309' : '#059669' }}>
                Outstanding: ₹{report.outstandingCustomerBalance.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bento-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontSize: '11px', color: '#64748b' }}>Schedule & Task Completion</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                {report.completedTasks}/{report.totalTasks} ({report.taskCompletionPct}%)
              </div>
              <div style={{ fontSize: '10.5px', color: report.scheduleVarianceDays > 0 ? '#dc2626' : '#059669' }}>
                {report.onTimeStatus} ({report.scheduleVarianceDays > 0 ? `+${report.scheduleVarianceDays}d slip` : `${report.scheduleVarianceDays}d`})
              </div>
            </div>
          </div>

          {/* PO Line Item Actuals Breakdown */}
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <TrendingUp size={15} color="#059669" />
              <span>PO Line Item Financials & Completion</span>
            </div>
            <div className="responsive-table-region" tabIndex={0} role="region" aria-label="PO Line Item Closure Breakdown">
              <table className="data-table" style={{ fontSize: '11.5px' }}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Line Description</th>
                    <th scope="col">Owner / Dept</th>
                    <th scope="col">Contract (₹)</th>
                    <th scope="col">Target Budget</th>
                    <th scope="col">Actual Spend</th>
                    <th scope="col">Variance</th>
                    <th scope="col">Done</th>
                  </tr>
                </thead>
                <tbody>
                  {report.poLineItemBreakdown.map(li => (
                    <tr key={li.lineNumber}>
                      <td className="tabular-nums">{li.lineNumber}</td>
                      <td style={{ fontWeight: 600 }}>{li.description}</td>
                      <td>{li.responsiblePerson} · {li.department}</td>
                      <td className="tabular-nums">₹{li.contractValue.toLocaleString('en-IN')}</td>
                      <td className="tabular-nums">₹{li.targetBudget.toLocaleString('en-IN')}</td>
                      <td className="tabular-nums">₹{li.actualSpend.toLocaleString('en-IN')}</td>
                      <td className="tabular-nums" style={{ color: li.variance >= 0 ? '#059669' : '#dc2626', fontWeight: 600 }}>
                        ₹{li.variance.toLocaleString('en-IN')}
                      </td>
                      <td className="tabular-nums">{li.completionPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vendor Expenses & Timeline Deviations */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '14px' }}>
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                Vendor Settlements (Liabilities Pending: ₹{report.vendorOutstandingLiabilities.toLocaleString('en-IN')})
              </div>
              <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Vendor Settlements">
                <table className="data-table" style={{ fontSize: '11.5px' }}>
                  <thead>
                    <tr><th scope="col">Vendor</th><th scope="col">Billed</th><th scope="col">Paid</th><th scope="col">Pending</th></tr>
                  </thead>
                  <tbody>
                    {report.vendorBreakdown.length === 0 ? (
                      <tr><td colSpan={4} style={{ color: '#64748b' }}>No vendor IPR invoices recorded.</td></tr>
                    ) : report.vendorBreakdown.map((v, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{v.vendorName}</td>
                        <td className="tabular-nums">₹{v.totalBilled.toLocaleString('en-IN')}</td>
                        <td className="tabular-nums" style={{ color: '#059669' }}>₹{v.totalPaid.toLocaleString('en-IN')}</td>
                        <td className="tabular-nums" style={{ color: v.pendingLiability > 0 ? '#dc2626' : '#059669' }}>₹{v.pendingLiability.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                Timeline Variances, Delays & Key Insights ({report.deviationsAndLessons.length})
              </div>
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px', background: '#f8fafc', fontSize: '11.5px', display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '180px', overflowY: 'auto' }}>
                {report.deviationsAndLessons.length === 0 ? (
                  <span style={{ color: '#059669' }}>Zero schedule, budget, or PO deviations recorded.</span>
                ) : report.deviationsAndLessons.map((d, i) => (
                  <div key={i}>• {d}</div>
                ))}
              </div>
            </div>
          </div>

          {/* Close Project Form (if not closed yet and authorized) */}
          {!isAlreadyClosed && canCloseProject && (
            <form onSubmit={handleCloseProject} style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                Formal Project Closure Sign-Off
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label htmlFor="cls-ref" className="form-label">Client Acceptance / FAT Sign-Off Reference</label>
                  <input id="cls-ref" className="form-input" value={clientSignOffRef} onChange={e => setClientSignOffRef(e.target.value)} placeholder="e.g. MOM-FAT-2026-11" />
                </div>
                <div>
                  <label className="form-label">Final Handover / Acceptance Document</label>
                  <FileUploadDropzone value={handoverFile} onFileSelected={setHandoverFile} onClear={() => setHandoverFile(null)} title="Upload client sign-off certificate" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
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
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#475569' }}>
                  <input type="checkbox" checked={overrideGate} onChange={e => setOverrideGate(e.target.checked)} />
                  <AlertTriangle size={13} color="#d97706" />
                  <span>Executive closure override (Director only — close even if minor pending tasks remain)</span>
                </label>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn-ghost" onClick={onClose}>Close Preview</button>
                <button type="submit" className="btn-lime">Formally Close Project & Lock Closure Report</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </NativeModalDialog>
  );
};
