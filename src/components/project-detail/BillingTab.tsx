import React from 'react';
import {
  ArrowRight,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Plus,
  Printer,
  Receipt
} from 'lucide-react';
import { CustomerInvoice, Project, ProjectStage } from '../../types';
import { formatInr, formatLakhs, formatShortDate } from './helpers';

export interface BillingTabProps {
  liveProject: Project;
  invoices: CustomerInvoice[];
  projectStages: ProjectStage[];
  inProgressStageIdx: number;
  totalInvoicedAmount: number;
  totalPaidAmount: number;
  totalBalanceDue: number;
  contractPoValue: number;
  remainingUninvoicedBalance: number;
  canCreateInvoices?: boolean;
  onOpenCreateInvoice: (preselectedStage?: ProjectStage) => void;
  onOpenRemainingBalanceInvoice: () => void;
  onShareWhatsApp: (inv: CustomerInvoice) => void;
  onCopyWhatsAppText: (inv: CustomerInvoice) => void;
  onShareEmail: (inv: CustomerInvoice) => void;
  onDownloadInvoice: (inv: CustomerInvoice) => void;
  onPrintInvoice: (inv: CustomerInvoice) => void;
  onNavigateFinance?: () => void;
}

export const BillingTab: React.FC<BillingTabProps> = ({
  liveProject,
  invoices,
  projectStages,
  inProgressStageIdx,
  totalInvoicedAmount,
  totalPaidAmount,
  totalBalanceDue,
  contractPoValue,
  remainingUninvoicedBalance,
  canCreateInvoices = true,
  onOpenCreateInvoice,
  onOpenRemainingBalanceInvoice,
  onShareWhatsApp,
  onCopyWhatsAppText,
  onShareEmail,
  onDownloadInvoice,
  onPrintInvoice,
  onNavigateFinance
}) => {
  const billedStagesCount = projectStages.filter(st =>
    invoices.some(
      inv =>
        inv.milestoneTitle.toLowerCase().includes(st.title.toLowerCase()) ||
        st.title.toLowerCase().includes(inv.milestoneTitle.toLowerCase())
    )
  ).length;

  return (
    <div className="pdm-stack">
      <div className="pdm-section-head">
        <div>
          <h2 className="pdm-section-title">
            <Receipt size={16} color="#c2410c" aria-hidden="true" />
            <span>Billing &amp; Receivables ({invoices.length})</span>
          </h2>
          <p className="pdm-section-sub">
            Milestone-linked GST invoices, collections, and remaining balance for {liveProject.customerName}
          </p>
        </div>

        <div className="pdm-actions-row">
          {canCreateInvoices && (
            <button
              type="button"
              className="btn-lime pdm-btn-compact"
              onClick={() => onOpenCreateInvoice()}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Create Invoice</span>
            </button>
          )}

          {onNavigateFinance && (
            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={onNavigateFinance}
            >
              <span>Finance Desk</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 4-Card Billing Summary */}
      <div className="pdm-kpi-grid-4">
        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">Total Invoiced</span>
          <strong className="pdm-kpi-val" style={{ color: '#166534' }}>
            {formatLakhs(totalInvoicedAmount, 2)}
          </strong>
          <span className="pdm-kpi-foot">
            {invoices.length} invoice{invoices.length === 1 ? '' : 's'} issued
          </span>
        </article>

        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">Collected</span>
          <strong className="pdm-kpi-val">{formatLakhs(totalPaidAmount, 2)}</strong>
          <span className="pdm-kpi-foot">Cash realized from client</span>
        </article>

        <article className="pdm-kpi-card">
          <span className="eyebrow-pill">Outstanding Due</span>
          <strong className="pdm-kpi-val" style={{ color: totalBalanceDue > 0 ? '#b45309' : '#166534' }}>
            {formatLakhs(totalBalanceDue, 2)}
          </strong>
          <span className="pdm-kpi-foot">
            {totalBalanceDue > 0 ? 'Pending collection' : 'Fully settled'}
          </span>
        </article>

        <article className="pdm-kpi-card is-accent">
          <div className="pdm-kpi-head">
            <span className="eyebrow-pill" style={{ color: '#065f46' }}>Unbilled Balance</span>
            {canCreateInvoices && (
              <button type="button" className="pdm-inline-link" onClick={onOpenRemainingBalanceInvoice}>
                Bill Balance
              </button>
            )}
          </div>
          <strong className="pdm-kpi-val" style={{ color: '#15803d' }}>
            {formatLakhs(remainingUninvoicedBalance, 2)}
          </strong>
          <span className="pdm-kpi-foot">Of {formatLakhs(contractPoValue, 2)} PO value</span>
        </article>
      </div>

      {/* Stage-to-Invoice Matrix */}
      <section className="pdm-section">
        <div className="pdm-section-head">
          <div>
            <h3 className="pdm-section-title" style={{ fontSize: '13.5px' }}>
              Milestone Invoicing Coverage
            </h3>
            <p className="pdm-section-sub">
              {billedStagesCount} of {projectStages.length} milestone stages invoiced
            </p>
          </div>
        </div>

        <div className="pdm-stage-rail">
          {projectStages.map((st, idx) => {
            const matchedInvoice = invoices.find(
              inv =>
                inv.milestoneTitle.toLowerCase().includes(st.title.toLowerCase()) ||
                st.title.toLowerCase().includes(inv.milestoneTitle.toLowerCase())
            );
            const isBilled = !!matchedInvoice;
            const isPassed = st.status === 'Completed' || (inProgressStageIdx >= 0 && idx <= inProgressStageIdx);

            return (
              <div
                key={st.id || idx}
                className="pdm-kpi-card"
                style={{
                  background: isBilled ? '#f6fef9' : 'var(--bg-card-subtle)',
                  borderColor: isBilled ? 'rgba(21, 128, 61, 0.25)' : undefined,
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div className="pdm-kpi-head" style={{ marginBottom: '5px' }}>
                    <span className="eyebrow-pill">Stage 0{idx + 1}</span>
                    <span className={`status-pill ${isBilled ? 'completed' : isPassed ? 'warning' : 'neutral'}`}>
                      {isBilled ? 'Invoiced' : isPassed ? 'Ready' : 'Pending'}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-primary-dark)', lineHeight: 1.3 }}>
                    {st.title}
                  </div>
                </div>

                {isBilled && matchedInvoice ? (
                  <div className="pdm-kpi-foot" style={{ paddingTop: '8px', borderTop: '1px solid rgba(21, 128, 61, 0.18)' }}>
                    <span className="num-val" style={{ fontWeight: 600, color: '#166534' }}>
                      {formatLakhs(matchedInvoice.totalAmount, 2)}
                    </span>
                    <button
                      type="button"
                      className="pdm-inline-link"
                      onClick={() => onPrintInvoice(matchedInvoice)}
                    >
                      View PDF
                    </button>
                  </div>
                ) : (
                  <div className="pdm-kpi-foot" style={{ paddingTop: '8px', borderTop: '1px solid rgba(94, 32, 4, 0.08)' }}>
                    <span>{st.budgetAllocated ? formatLakhs(st.budgetAllocated, 2) : 'Unbilled'}</span>
                    {canCreateInvoices && (
                      <button
                        type="button"
                        className={isPassed ? 'btn-lime pdm-btn-compact' : 'btn-secondary pdm-btn-compact'}
                        style={{ padding: '3px 9px', fontSize: '11px' }}
                        onClick={() => onOpenCreateInvoice(st)}
                      >
                        <Plus size={10} aria-hidden="true" />
                        <span>Bill Stage</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Issued Tax Invoices Table */}
      <section className="pdm-section" aria-label="Issued Tax Invoices">
        <div className="pdm-section-head">
          <h3 className="pdm-section-title" style={{ margin: 0 }}>
            <Receipt size={15} color="#c2410c" aria-hidden="true" />
            <span>Issued Tax Invoices ({invoices.length})</span>
          </h3>
        </div>

        {invoices.length === 0 ? (
          <div className="pdm-empty">
            <p style={{ margin: '0 0 12px' }}>No tax invoices generated for this project yet.</p>
            {canCreateInvoices && (
              <button
                type="button"
                className="btn-lime pdm-btn-compact"
                onClick={() => onOpenCreateInvoice()}
              >
                <Plus size={13} aria-hidden="true" />
                <span>Create First Invoice</span>
              </button>
            )}
          </div>
        ) : (
          <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Issued tax invoices table">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Invoice</th>
                  <th scope="col">Milestone / Scope</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Base</th>
                  <th scope="col" style={{ textAlign: 'right' }}>GST</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Total</th>
                  <th scope="col">Due</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Share &amp; Export</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.id}>
                    <td className="cell-code">{inv.invoiceNumber}</td>
                    <td>
                      <div className="cell-highlight">{inv.milestoneTitle}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{inv.customerName}</div>
                    </td>
                    <td className="cell-amount tabular-nums">{formatInr(inv.amount)}</td>
                    <td className="cell-amount tabular-nums">{formatInr(inv.taxAmount)}</td>
                    <td className="cell-amount tabular-nums">{formatInr(inv.totalAmount)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatShortDate(inv.dueDate, true)}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          inv.status === 'Paid' ? 'completed' : inv.status === 'Overdue' ? 'alert' : 'pending'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          className="btn-secondary pdm-btn-compact"
                          onClick={() => onShareWhatsApp(inv)}
                          title="Share via WhatsApp"
                        >
                          <MessageSquare size={11} aria-hidden="true" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          className="pdm-icon-btn"
                          onClick={() => onCopyWhatsAppText(inv)}
                          aria-label={`Copy WhatsApp text for ${inv.invoiceNumber}`}
                          title="Copy summary text"
                        >
                          <Copy size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="pdm-icon-btn"
                          onClick={() => onShareEmail(inv)}
                          aria-label={`Email invoice ${inv.invoiceNumber}`}
                          title="Share via email"
                        >
                          <Mail size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="pdm-icon-btn"
                          onClick={() => onDownloadInvoice(inv)}
                          aria-label={`Download ${inv.invoiceNumber}`}
                          title="Download invoice text"
                        >
                          <Download size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn-primary pdm-btn-compact"
                          onClick={() => onPrintInvoice(inv)}
                        >
                          <Printer size={11} aria-hidden="true" />
                          <span>Print</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
