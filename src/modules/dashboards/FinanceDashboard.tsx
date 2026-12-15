import React from 'react';
import {
  Receipt,
  Scale,
  Truck,
  ArrowRight,
  CheckCircle2,
  Trophy,
  FileSpreadsheet,
  DollarSign,
  Plus
} from 'lucide-react';
import { CashflowChart } from '../../components/CashflowChart';
import { industrialStore } from '../../services/store';
import { NavigationIntent } from '../../types';
import { isStatutoryTaxInvoice } from '../../utils/documentFormatting';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { StackedHealthCard } from '../../components/dashboards/RoleCharts';

interface FinanceDashboardProps {
  onNavigateToTab: (target: NavigationIntent | any) => void;
}

export const FinanceDashboard: React.FC<FinanceDashboardProps> = ({ onNavigateToTab }) => {
  const currentUser = industrialStore.getCurrentUser();
  const invoices = industrialStore.getInvoices().filter(isStatutoryTaxInvoice);
  const projects = industrialStore.getProjects();
  const threeWayMatches = industrialStore.getThreeWayMatches();
  const incentives = industrialStore.getCostSavingIncentiveRecords();

  const totalBilled = invoices.reduce((sum, i) => sum + i.totalAmount, 0);
  const totalCollected = invoices.reduce((sum, i) => sum + i.amountPaid, 0);
  const overdueInvoices = invoices.filter(i => i.status === 'Overdue');
  const overdueTotal = overdueInvoices.reduce((sum, i) => sum + i.balanceDue, 0);
  const comingDueTotal = invoices
    .filter(i => i.status !== 'Overdue' && i.status !== 'Paid')
    .reduce((sum, i) => sum + i.balanceDue, 0);

  const pendingEinvoice = invoices.filter(i => i.irnStatus !== 'Generated');
  const discrepancies = threeWayMatches.filter(m => m.status === 'Discrepancy Flagged');
  const directorApprovedIncentives = incentives.filter(r => r.status === 'Director Approved');
  const completedProjects = projects.filter(p => p.progressPercent === 100 || (p.stages || []).some(s => s.status === 'Completed'));

  const attentionCount = overdueInvoices.length + discrepancies.length + pendingEinvoice.length;

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="All Bills & GST Up to Date"
        attentionLabel={`${attentionCount} Money Items Need Attention`}
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong>
          </span>
        }
        rightActions={
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('reports')}
            >
              <FileSpreadsheet size={13} aria-hidden="true" />
              <span>Reports</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('einvoice')}
            >
              <Truck size={13} aria-hidden="true" />
              <span>GST E-Invoice ({pendingEinvoice.length})</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices', openCreateModal: true })}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Create Customer Bill</span>
            </button>
          </>
        }
        items={[
          {
            id: 'fin-overdue',
            title: 'Overdue Customer Bills',
            subtitle: overdueInvoices.length > 0 ? `₹${(overdueTotal / 100000).toFixed(1)}L waiting payment` : 'All bills on time',
            icon: <Receipt size={15} aria-hidden="true" />,
            toneBg: overdueInvoices.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: overdueInvoices.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: overdueInvoices.length > 0 ? 'overdue' : 'all' })
          },
          {
            id: 'fin-match',
            title: 'Supplier Bill Mismatches',
            subtitle: discrepancies.length > 0 ? `${discrepancies.length} bill doesn't match delivery` : 'All supplier bills match',
            icon: <Scale size={15} aria-hidden="true" />,
            toneBg: discrepancies.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: discrepancies.length > 0 ? '#d97706' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'finance', subTab: '3-way-match' })
          },
          {
            id: 'fin-gst',
            title: 'Needs GST Stamp',
            subtitle: pendingEinvoice.length > 0 ? `${pendingEinvoice.length} bills need GST E-Invoice` : 'All stamped',
            icon: <Truck size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab('einvoice')
          }
        ]}
      />

      {/* PART 2A: 4 Simple Money Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'fin-collected',
            label: 'Money Collected',
            value: `₹${(totalCollected / 100000).toFixed(2)} L`,
            sublabel: `Out of ₹${(totalBilled / 100000).toFixed(2)}L billed across ${invoices.length} bills`,
            badgeText: `${totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0}% In Bank`,
            badgeTone: 'completed',
            icon: <DollarSign size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'fin-overdue-kpi',
            label: 'Overdue to Collect',
            value: `₹${(overdueTotal / 100000).toFixed(2)} L`,
            sublabel: overdueInvoices.length > 0 ? 'Follow up with customers' : 'No late payments',
            badgeText: `${overdueInvoices.length} Overdue`,
            badgeTone: overdueInvoices.length > 0 ? 'alert' : 'completed',
            icon: <Receipt size={14} aria-hidden="true" />,
            iconBg: overdueInvoices.length > 0 ? '#fef2f2' : '#ecfdf5',
            iconColor: overdueInvoices.length > 0 ? '#dc2626' : '#059669',
            valueColor: overdueInvoices.length > 0 ? '#dc2626' : undefined
          },
          {
            id: 'fin-3way',
            label: 'Bill Check (3-Step)',
            value: `${discrepancies.length} Mismatches`,
            sublabel: 'Order vs. Delivery vs. Supplier Bill',
            badgeText: discrepancies.length > 0 ? `${discrepancies.length} Flagged` : 'All Match',
            badgeTone: discrepancies.length > 0 ? 'warning' : 'completed',
            icon: <Scale size={14} aria-hidden="true" />,
            iconBg: discrepancies.length > 0 ? '#fffbeb' : '#ecfdf5',
            iconColor: discrepancies.length > 0 ? '#d97706' : '#059669'
          },
          {
            id: 'fin-gst-kpi',
            label: 'Needs GST E-Invoice',
            value: `${pendingEinvoice.length} Bills`,
            sublabel: 'Ready for 1-click GST stamp',
            badgeText: pendingEinvoice.length > 0 ? 'Waiting' : 'Done',
            badgeTone: pendingEinvoice.length > 0 ? 'info' : 'completed',
            icon: <Truck size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          }
        ]}
      />

      {/* PART 2B: Live Charts RIGHT IN THE OPEN (No More Hidden Folder!) */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <CashflowChart />

        <StackedHealthCard
          colSpan="col-5"
          title="Customer Bills Health"
          subtitle="Paid (Green) vs. Coming Due (Blue) vs. Overdue (Red)"
          totalLabel={`₹${(totalBilled / 100000).toFixed(2)} Lakh`}
          actionLabel="View All Bills"
          onAction={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}
          slices={[
            {
              label: 'Paid in Bank',
              value: totalCollected,
              amountText: `₹${(totalCollected / 100000).toFixed(1)}L`,
              color: '#059669',
              onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'paid' })
            },
            {
              label: 'Due Soon',
              value: comingDueTotal,
              amountText: `₹${(comingDueTotal / 100000).toFixed(1)}L`,
              color: '#0284c7',
              onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'sent' })
            },
            {
              label: 'Overdue',
              value: overdueTotal,
              amountText: `₹${(overdueTotal / 100000).toFixed(1)}L`,
              color: '#dc2626',
              onClick: () => onNavigateToTab({ tab: 'finance', subTab: 'invoices', statusFilter: 'overdue' })
            }
          ]}
          footerNote={`3-Step Supplier Check: ${threeWayMatches.length - discrepancies.length} matched cleanly • ${discrepancies.length} mismatch flagged`}
        />
      </div>

      {/* PART 3: Customer Bills & 3-Step Supplier Bill Check */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Customer Bills to Collect</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Mark payments received or open GST E-Invoice in 1 tap
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices' })}
            >
              All Bills →
            </button>
          </div>

          <div className="table-container" tabIndex={0} role="region" aria-label="Customer bills queue">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Bill &amp; Customer</th>
                  <th scope="col">Due Date</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Left to Pay</th>
                  <th scope="col">GST Stamp</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {invoices.slice(0, 5).map(inv => (
                  <tr key={inv.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', fontSize: '12px' }}>{inv.invoiceNumber}</div>
                      <div style={{ fontSize: '11.5px', fontWeight: 600 }}>{inv.customerName}</div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{inv.projectCode}</div>
                    </td>
                    <td style={{ fontSize: '11.5px' }}>
                      <div>{inv.dueDate}</div>
                      <span className={`status-pill ${inv.status === 'Paid' ? 'completed' : inv.status === 'Overdue' ? 'alert' : 'warning'}`} style={{ fontSize: '10px', marginTop: '2px' }}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="cell-amount">₹{inv.balanceDue.toLocaleString('en-IN')}</td>
                    <td>
                      <span className={`status-pill ${inv.irnStatus === 'Generated' ? 'completed' : 'pending'}`} style={{ fontSize: '10px' }}>
                        {inv.irnStatus === 'Generated' ? 'Stamped' : 'Needs Stamp'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {inv.status !== 'Paid' && (
                          <button
                            type="button"
                            className="btn-lime"
                            style={{ padding: '3px 8px', fontSize: '10.5px', borderRadius: '9999px' }}
                            onClick={() => industrialStore.markInvoicePaid(inv.id)}
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => onNavigateToTab({ tab: 'einvoice', invoiceId: inv.id })}
                        >
                          GST
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Supplier Check &amp; Milestone Billing</h2>
          </div>

          {/* 3-Step Visual Match */}
          <div style={{ background: discrepancies.length > 0 ? '#fffbeb' : '#f0fdf4', border: `1px solid ${discrepancies.length > 0 ? 'rgba(245,158,11,0.25)' : 'rgba(34,197,94,0.2)'}`, borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: discrepancies.length > 0 ? '#92400e' : '#166534' }}>
                3-Step Supplier Bill Check
              </span>
              <span className={`status-pill ${discrepancies.length > 0 ? 'warning' : 'completed'}`} style={{ fontSize: '10px' }}>
                {discrepancies.length} Flagged
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', color: 'var(--text-secondary)', marginBottom: '8px', flexWrap: 'wrap' }}>
              <span className="status-pill completed" style={{ fontSize: '10px' }}>1. Ordered</span>
              <span>→</span>
              <span className="status-pill completed" style={{ fontSize: '10px' }}>2. Arrived at Gate</span>
              <span>→</span>
              <span className={`status-pill ${discrepancies.length > 0 ? 'alert' : 'completed'}`} style={{ fontSize: '10px' }}>
                3. {discrepancies.length > 0 ? 'Bill Mismatch' : 'Bill Matches'}
              </span>
            </div>
            {discrepancies.length > 0 ? (
              <>
                <div style={{ fontSize: '11.5px', color: '#78350f', lineHeight: 1.45 }}>
                  <strong>{discrepancies[0].supplierInvoiceNumber}</strong> ({discrepancies[0].poNumber}): {discrepancies[0].discrepancyReason}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ marginTop: '8px', fontSize: '11px', padding: '5px 10px', width: '100%', justifyContent: 'center' }}
                  onClick={() => onNavigateToTab({ tab: 'finance', subTab: '3-way-match' })}
                >
                  Fix Supplier Bill Mismatch →
                </button>
              </>
            ) : (
              <div style={{ fontSize: '11.5px', color: '#166534', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>Every supplier bill matches what arrived at the warehouse.</span>
              </div>
            )}
          </div>

          {/* 1-Click Create Milestone Bill */}
          <div style={{ background: '#faf6f3', border: '1px solid rgba(94,32,4,0.08)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600 }}>
                Finished Stages Ready to Bill
              </span>
              <span className="status-pill info" style={{ fontSize: '10px' }}>{completedProjects.length} Ready</span>
            </div>
            {completedProjects.slice(0, 2).map(p => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '11.5px', padding: '6px 0', borderBottom: '1px solid rgba(15,23,42,0.05)' }}>
                <div style={{ minInlineSize: 0 }}>
                  <strong>{p.code}</strong> ({p.customerName})
                </div>
                <button
                  type="button"
                  className="btn-lime"
                  style={{ fontSize: '10.5px', padding: '3px 9px', borderRadius: '9999px', flexShrink: 0 }}
                  onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices', projectCode: p.code, openCreateModal: true })}
                >
                  Send Bill →
                </button>
              </div>
            ))}
          </div>

          {/* Team Savings Bonus */}
          <div style={{ background: '#ecfdf5', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 'var(--radius-sm)', padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                <Trophy size={14} color="#059669" aria-hidden="true" />
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#065f46' }}>
                  Team Cost-Saving Bonuses
                </span>
              </div>
              <div style={{ fontSize: '11px', color: '#047857' }}>
                {directorApprovedIncentives.length > 0
                  ? `${directorApprovedIncentives.length} approved bonus ready to pay.`
                  : 'Track under-budget rewards approved by Director.'}
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px', flexShrink: 0 }}
              onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'incentives' })}
            >
              Open
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
