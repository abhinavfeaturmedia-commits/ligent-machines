import React, { useState, useMemo } from 'react';
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  CreditCard,
  ShieldAlert,
  TrendingUp,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { CrmDatePicker } from '../ui/CrmDatePicker';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { AttachedFileMeta } from '../FileAttachmentPicker';
import {
  BudgetLevelNode,
  InternalPurchaseRequest,
  IprCategory,
  Project,
} from '../../types';
import { industrialStore } from '../../services/store';
import { evaluateSpendImpact } from '../../services/budgetEngine';
import { formatInr, formatShortDate } from './helpers';

interface IprTabProps {
  liveProject: Project;
  onRefresh: () => void;
}

const BUDGET_LEVEL_TABS: Array<BudgetLevelNode['level']> = [
  'Project',
  'PO Line Item',
  'Milestone',
  'Task',
  'Department',
  'Responsible Person',
];

export const IprTab: React.FC<IprTabProps> = ({ liveProject, onRefresh }) => {
  const users = industrialStore.getUsers();
  const suppliers = industrialStore.getSuppliers();
  const sysSettings = industrialStore.getSystemSettings();
  const currentRole = industrialStore.getCurrentRole();
  const canLogVendorInvoice = ['Director', 'Procurement Officer', 'Project Manager', 'Finance Lead'].includes(currentRole);
  const canVerifyAndPayIpr = ['Director', 'Finance Lead'].includes(currentRole);
  const projectIprs = industrialStore.getProjectIprs(liveProject.id);
  const budgetSummary = industrialStore.getProjectMultiLevelBudget(liveProject.id);

  const [activeBudgetLevel, setActiveBudgetLevel] = useState<BudgetLevelNode['level']>('PO Line Item');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Raise IPR Modal
  const [isRaiseOpen, setIsRaiseOpen] = useState(false);
  const [category, setCategory] = useState<IprCategory>('Material');
  const [description, setDescription] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [qty, setQty] = useState(1);
  const [uom, setUom] = useState('Nos');
  const [estimatedRate, setEstimatedRate] = useState(0);
  const [requiredDate, setRequiredDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [poLineItemId, setPoLineItemId] = useState(liveProject.poLineItems?.[0]?.id || '');
  const [milestoneId, setMilestoneId] = useState(liveProject.milestones?.[0]?.id || '');
  const [taskId, setTaskId] = useState('');
  const [department, setDepartment] = useState(liveProject.vertical as string);
  const [responsiblePerson, setResponsiblePerson] = useState(liveProject.owner.split('(')[0].trim());
  const [preferredVendor, setPreferredVendor] = useState('');
  const [justification, setJustification] = useState('');
  const [thresholdBreachJustification, setThresholdBreachJustification] = useState('');
  const [formErr, setFormErr] = useState('');

  // Procurement Invoice Modal
  const [procTargetIpr, setProcTargetIpr] = useState<InternalPurchaseRequest | null>(null);
  const [vendorName, setVendorName] = useState('');
  const [vendorGstin, setVendorGstin] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [actualCost, setActualCost] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [invoiceAttachment, setInvoiceAttachment] = useState<AttachedFileMeta | null>(null);
  const [procRemarks, setProcRemarks] = useState('');

  // Finance Settlement Modal
  const [payTargetIpr, setPayTargetIpr] = useState<InternalPurchaseRequest | null>(null);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<'NEFT' | 'RTGS' | 'UPI' | 'Cheque' | 'Corporate Card' | 'Cash'>('NEFT');
  const [transactionRef, setTransactionRef] = useState('');
  const [paidAmount, setPaidAmount] = useState(0);
  const [payRemarks, setPayRemarks] = useState('');

  const estimatedTotal = (Number(qty) || 0) * (Number(estimatedRate) || 0);

  const liveImpact = useMemo(() => {
    return evaluateSpendImpact({
      project: liveProject,
      newAmount: estimatedTotal,
      poLineItemId: poLineItemId || undefined,
      milestoneId: milestoneId || undefined,
      taskId: taskId || undefined,
      department,
      responsiblePerson,
      iprs: industrialStore.getAllIprs(),
      pos: industrialStore.getAllPurchaseOrders(),
      expenses: industrialStore.getAllProjectExpenses(),
      settings: sysSettings,
    });
  }, [liveProject, estimatedTotal, poLineItemId, milestoneId, taskId, department, responsiblePerson, sysSettings]);

  const handleRaiseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = industrialStore.createIpr({
      projectIdOrCode: liveProject.id,
      poLineItemId: poLineItemId || undefined,
      milestoneId: milestoneId || undefined,
      taskId: taskId || undefined,
      department,
      responsiblePerson,
      category,
      description: description.trim(),
      specifications: specifications.trim() || undefined,
      qty: Number(qty),
      uom: uom.trim(),
      estimatedRate: Number(estimatedRate),
      requiredDate,
      preferredVendor: preferredVendor.trim() || undefined,
      justification: justification.trim(),
      thresholdBreachJustification: thresholdBreachJustification.trim() || undefined,
    });

    if (!res.success || !res.ipr) {
      setFormErr(res.error || 'Could not submit IPR.');
      return;
    }

    setIsRaiseOpen(false);
    setDescription('');
    setJustification('');
    setThresholdBreachJustification('');
    setFormErr('');
    setFeedback({
      text: `✓ IPR ${res.ipr.iprNumber} raised (₹${res.ipr.estimatedTotal.toLocaleString('en-IN')}) — Routed to ${res.ipr.approvalRule.requiredApproverRole}.`,
    });
    onRefresh();
  };

  const openProcModal = (ipr: InternalPurchaseRequest) => {
    setProcTargetIpr(ipr);
    setVendorName(ipr.preferredVendor || suppliers[0]?.vendorName || '');
    const matchedSup = suppliers.find(s => s.vendorName === (ipr.preferredVendor || ''));
    setVendorGstin(matchedSup?.gstin || '');
    setInvoiceNumber(`VINV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 899) + 100)}`);
    setInvoiceDate(new Date().toISOString().split('T')[0]);
    const base = Math.round(ipr.estimatedTotal / 1.18);
    setActualCost(base);
    setTaxAmount(ipr.estimatedTotal - base);
    setInvoiceAttachment(null);
    setProcRemarks('');
  };

  const handleRecordProcurement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procTargetIpr) return;
    const totalInv = (Number(actualCost) || 0) + (Number(taxAmount) || 0);
    const actor = industrialStore.getCurrentUser()?.name || 'Procurement Officer';
    const res = industrialStore.recordIprProcurementInvoice(procTargetIpr.id, {
      vendorName: vendorName.trim(),
      vendorGstin: vendorGstin.trim() || undefined,
      purchaseInvoiceNumber: invoiceNumber.trim(),
      invoiceDate,
      actualCost: Number(actualCost),
      taxAmount: Number(taxAmount),
      totalInvoiceAmount: totalInv,
      invoiceAttachment: invoiceAttachment
        ? {
            id: `iprdoc-${Date.now()}`,
            name: invoiceAttachment.name,
            type: invoiceAttachment.type === 'image' ? 'image' : 'document',
            uploadedAt: new Date().toISOString().split('T')[0],
            uploadedBy: actor,
            size: invoiceAttachment.size,
            fileData: invoiceAttachment.dataUrl,
          }
        : undefined,
      remarks: procRemarks.trim() || undefined,
    });
    setFeedback({ text: res.message, isError: !res.success });
    if (res.success) setProcTargetIpr(null);
    onRefresh();
  };

  const openPayModal = (ipr: InternalPurchaseRequest) => {
    setPayTargetIpr(ipr);
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setTransactionRef(`UTR/${new Date().getFullYear()}/${Math.floor(100000 + Math.random() * 899999)}`);
    setPaidAmount(ipr.procurementRecord?.totalInvoiceAmount ?? ipr.estimatedTotal);
    setPayRemarks('');
  };

  const handleSettlePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTargetIpr) return;
    const res = industrialStore.verifyAndPayIpr(payTargetIpr.id, {
      paymentDate,
      paymentMode,
      transactionRef: transactionRef.trim(),
      paidAmount: Number(paidAmount),
      remarks: payRemarks.trim() || undefined,
    });
    setFeedback({ text: res.message, isError: !res.success });
    if (res.success) setPayTargetIpr(null);
    onRefresh();
  };

  const activeNodes: BudgetLevelNode[] = budgetSummary
    ? activeBudgetLevel === 'Project'
      ? [budgetSummary.overall]
      : activeBudgetLevel === 'PO Line Item'
        ? budgetSummary.poLineItems
        : activeBudgetLevel === 'Milestone'
          ? budgetSummary.milestones
          : activeBudgetLevel === 'Task'
            ? budgetSummary.tasks
            : activeBudgetLevel === 'Department'
              ? budgetSummary.departments
              : budgetSummary.responsiblePersons
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header & Raise IPR Trigger */}
      <div className="pdm-section-head">
        <div>
          <h3 className="pdm-section-title" style={{ margin: 0 }}>
            <FileSpreadsheet size={16} color="#c2410c" aria-hidden="true" />
            <span>Structured Internal Purchase Requests (IPR) &amp; 6-Level Budget Control</span>
          </h3>
          <p className="pdm-section-sub">
            Continuous budget monitoring across Project, PO Line Item, Milestone, Task, Department &amp; Owner (80% Alert Threshold).
          </p>
        </div>

        <button
          type="button"
          className="btn-lime pdm-btn-compact"
          onClick={() => {
            setFormErr('');
            setIsRaiseOpen(true);
          }}
        >
          <Plus size={13} aria-hidden="true" />
          <span>Raise New IPR</span>
        </button>
      </div>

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
            fontWeight: 600,
          }}
        >
          {feedback.text}
        </div>
      )}

      {/* 80%+ Threshold Alert Strip (#18) */}
      {budgetSummary && budgetSummary.alerts.length > 0 && (
        <section
          className="pdm-section"
          aria-label="Active Budget Threshold Alerts"
          style={{ background: '#fffcf5', borderColor: 'rgba(217, 119, 6, 0.25)', gap: '6px' }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ShieldAlert size={16} color="#d97706" aria-hidden="true" />
            <span>Active Budget Threshold Alerts ({budgetSummary.alerts.length})</span>
          </div>
          {budgetSummary.alerts.slice(0, 4).map((al, i) => (
            <div key={i} style={{ fontSize: '11.5px', color: al.severity === 'critical' ? '#991b1b' : '#78350f' }}>
              • {al.message}
            </div>
          ))}
        </section>
      )}

      {/* 6-Level Multi-Dimensional Budget Tracker */}
      <section className="pdm-section" aria-label="6-Level Live Budget Utilization">
        <div className="pdm-section-head">
          <div className="pdm-section-title" style={{ fontSize: '13.5px' }}>
            <TrendingUp size={15} color="#c2410c" aria-hidden="true" />
            <span>6-Level Live Budget Utilization</span>
          </div>
          <div className="apple-segmented-group" role="tablist" aria-label="Budget Tracking Level">
            {BUDGET_LEVEL_TABS.map(lvl => (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={activeBudgetLevel === lvl}
                className={`apple-segmented-btn ${activeBudgetLevel === lvl ? 'active' : ''}`}
                onClick={() => setActiveBudgetLevel(lvl)}
                style={{ fontSize: '11px', padding: '4px 10px' }}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {activeNodes.length === 0 ? (
          <div className="pdm-empty">
            No budget allocations defined at this level yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
            {activeNodes.map(node => {
              const barColor =
                node.status === 'Breached (>100%)'
                  ? '#dc2626'
                  : node.status === 'Warning (>=80%)'
                    ? '#d97706'
                    : '#15803d';
              const badgeCls =
                node.status === 'Breached (>100%)'
                  ? 'pill-red'
                  : node.status === 'Warning (>=80%)'
                    ? 'pill-amber'
                    : 'pill-green';
              return (
                <div key={node.key} className="pdm-mini-stat" style={{ gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>{node.label}</div>
                    <span className={`pill-badge tabular-nums ${badgeCls}`}>
                      {node.utilizationPct}%
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: '6px' }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.min(100, node.utilizationPct)}%`, background: barColor }}
                    />
                  </div>
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)' }}>
                    <span>Cap: {formatInr(node.allocated)}</span>
                    <span>Used: {formatInr(node.totalUsed)}</span>
                    <span style={{ color: node.available < 0 ? '#dc2626' : '#15803d', fontWeight: 600 }}>
                      Rem: {formatInr(node.available)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* IPR Ledger & Workflow Lifecycle */}
      <section className="pdm-section" aria-label="Project IPR Ledger">
        <div className="pdm-section-head">
          <h3 className="pdm-section-title" style={{ margin: 0 }}>
            <Receipt size={15} color="#c2410c" aria-hidden="true" />
            <span>Project IPR Ledger ({projectIprs.length})</span>
          </h3>
        </div>

        {projectIprs.length === 0 ? (
          <div className="pdm-empty">
            No IPRs raised for this project yet. Click <strong>Raise New IPR</strong> above to log materials, services, consumables, or manpower.
          </div>
        ) : (
          <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Project Internal Purchase Requests">
            <table className="modern-table" style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th scope="col">IPR # &amp; Category</th>
                  <th scope="col">Item / Service &amp; Link</th>
                  <th scope="col">Est. vs Actual</th>
                  <th scope="col">Approver Rule</th>
                  <th scope="col">Status</th>
                  <th scope="col">Workflow Action</th>
                </tr>
              </thead>
              <tbody>
                {projectIprs.map(ipr => (
                  <tr key={ipr.id}>
                    <td>
                      <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>{ipr.iprNumber}</div>
                      <span className="pill-badge pill-neutral" style={{ marginTop: '3px' }}>{ipr.category}</span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>{ipr.description}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {ipr.qty} {ipr.uom} · {ipr.poLineItemTitle || ipr.department} {ipr.taskTitle ? `→ ${ipr.taskTitle}` : ''}
                      </div>
                      {ipr.procurementRecord && (
                        <div style={{ fontSize: '10.5px', color: '#0369a1' }}>
                          Vendor Inv #{ipr.procurementRecord.purchaseInvoiceNumber} ({ipr.procurementRecord.vendorName})
                        </div>
                      )}
                      {ipr.paymentRecord && (
                        <div style={{ fontSize: '10.5px', color: '#15803d' }}>
                          Paid {formatShortDate(ipr.paymentRecord.paymentDate, true)} via {ipr.paymentRecord.paymentMode} ({ipr.paymentRecord.transactionRef})
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums">
                      <div>Est: {formatInr(ipr.estimatedTotal)}</div>
                      {ipr.procurementRecord && (
                        <div style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                          Act: {formatInr(ipr.procurementRecord.totalInvoiceAmount)}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '11px' }}>
                      <div style={{ fontWeight: 600 }}>{ipr.approvalRule.requiredApproverRole}</div>
                      <div style={{ color: 'var(--text-muted)' }}>
                        {ipr.approvedBy ? `Signed by ${ipr.approvedBy}` : ipr.approvalRule.reason.slice(0, 46)}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`pill-badge ${
                          ipr.status === 'Paid'
                            ? 'pill-green'
                            : ipr.status === 'Rejected'
                              ? 'pill-red'
                              : ipr.status === 'Pending Approval'
                                ? 'pill-amber'
                                : 'pill-blue'
                        }`}
                      >
                        {ipr.status}
                      </span>
                    </td>
                    <td>
                      {ipr.status === 'Approved' && canLogVendorInvoice && (
                        <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => openProcModal(ipr)}>
                          <Receipt size={12} aria-hidden="true" />
                          <span>Record Purchase Invoice</span>
                        </button>
                      )}
                      {ipr.status === 'Procured - Invoice Pending Verification' && canVerifyAndPayIpr && (
                        <button type="button" className="btn-lime pdm-btn-compact" onClick={() => openPayModal(ipr)}>
                          <CreditCard size={12} aria-hidden="true" />
                          <span>Verify &amp; Pay (Finance)</span>
                        </button>
                      )}
                      {ipr.status === 'Paid' && (
                        <span style={{ fontSize: '11.5px', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700 }}>
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Settled</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal 1: Raise IPR with 80% Live Budget Threshold Guard (#17, #18) */}
      <NativeModalDialog
        open={isRaiseOpen}
        onClose={() => setIsRaiseOpen(false)}
        ariaLabelledBy="raise-ipr-title"
        className="pdm-subdialog"
        style={{ '--pdm-sub-width': '740px' } as React.CSSProperties}
      >
        <form onSubmit={handleRaiseSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
          <div className="modal-header">
            <div>
              <h2 id="raise-ipr-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                Raise Internal Purchase Request (IPR) — {liveProject.code}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Checks 6 budget levels live and requires justification if utilization crosses {sysSettings.budgetWarningThreshold ?? 80}%.
              </p>
            </div>
            <button
              type="button"
              className="modal-close-btn"
              aria-label="Close raise IPR modal"
              onClick={() => setIsRaiseOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {formErr && (
              <div
                role="alert"
                aria-live="assertive"
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {formErr}
              </div>
            )}

            <div className="pdm-form-grid">
              <div>
                <label htmlFor="ipr-cat" className="form-label">Expense Category *</label>
                <select id="ipr-cat" className="form-select" value={category} onChange={e => setCategory(e.target.value as IprCategory)}>
                  <option value="Material">Material</option>
                  <option value="Consumables">Consumables</option>
                  <option value="Services">Services</option>
                  <option value="Manpower">Manpower</option>
                  <option value="Other Project Expense">Other Project Expense</option>
                </select>
              </div>
              <div>
                <label htmlFor="ipr-line" className="form-label">PO Line Item</label>
                <select id="ipr-line" className="form-select" value={poLineItemId} onChange={e => setPoLineItemId(e.target.value)}>
                  <option value="">Project Overhead</option>
                  {(liveProject.poLineItems || []).map(l => <option key={l.id} value={l.id}>#{l.lineNumber} {l.description}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="ipr-ms" className="form-label">Milestone</label>
                <select id="ipr-ms" className="form-select" value={milestoneId} onChange={e => setMilestoneId(e.target.value)}>
                  <option value="">General</option>
                  {(liveProject.milestones || []).map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="ipr-tk" className="form-label">Task (Optional)</label>
                <select id="ipr-tk" className="form-select" value={taskId} onChange={e => setTaskId(e.target.value)}>
                  <option value="">All Line Tasks</option>
                  {(liveProject.planTasks || []).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </div>
            </div>

            <div className="pdm-two-col">
              <div>
                <label htmlFor="ipr-desc" className="form-label">Item / Service Description *</label>
                <input id="ipr-desc" required className="form-input" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. SA 516 Gr 70 Plates / TIG Consumables" />
              </div>
              <div>
                <label htmlFor="ipr-vendor" className="form-label">Preferred Vendor (if known)</label>
                <input id="ipr-vendor" list="ipr-vendors-list" className="form-input" value={preferredVendor} onChange={e => setPreferredVendor(e.target.value)} placeholder="Supplier name" />
                <datalist id="ipr-vendors-list">
                  {suppliers.map(s => <option key={s.id} value={s.vendorName} />)}
                </datalist>
              </div>
            </div>

            <div className="pdm-form-grid">
              <div>
                <label htmlFor="ipr-qty" className="form-label">Qty *</label>
                <input id="ipr-qty" type="number" min={0.01} step="any" className="form-input tabular-nums" value={qty} onChange={e => setQty(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="ipr-uom" className="form-label">UOM *</label>
                <input id="ipr-uom" className="form-input" value={uom} onChange={e => setUom(e.target.value)} />
              </div>
              <div>
                <label htmlFor="ipr-rate" className="form-label">Est. Unit Rate (₹) *</label>
                <input id="ipr-rate" type="number" min={1} className="form-input tabular-nums" value={estimatedRate} onChange={e => setEstimatedRate(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="ipr-reqdate" className="form-label">Required By</label>
                <CrmDatePicker id="ipr-reqdate" value={requiredDate} onChange={setRequiredDate} />
              </div>
              <div>
                <label htmlFor="ipr-person" className="form-label">Responsible Owner</label>
                <select id="ipr-person" className="form-select" value={responsiblePerson} onChange={e => setResponsiblePerson(e.target.value)}>
                  {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ipr-just" className="form-label">Operational Justification *</label>
              <input id="ipr-just" required className="form-input" value={justification} onChange={e => setJustification(e.target.value)} placeholder="Explain requirement & task dependency" />
            </div>

            {/* Live Impact & Authorization Routing Card */}
            <div
              className="pdm-mini-stat"
              style={{
                background: liveImpact.triggeredThresholdAlert ? '#fffcf5' : 'var(--bg-card-subtle)',
                borderColor: liveImpact.triggeredThresholdAlert ? '#d97706' : 'rgba(94, 32, 4, 0.1)',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontWeight: 700, color: 'var(--color-primary-dark)' }} className="tabular-nums">
                <span>Estimated Total: {formatInr(estimatedTotal)}</span>
                <span>Projected Utilization: {liveImpact.projectedProjectUtilPct}%</span>
                <span style={{ color: liveImpact.requiredApproverRole === 'Director' ? '#b45309' : '#15803d' }}>
                  Route: {liveImpact.requiredApproverRole} Approval
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>{liveImpact.routingReason}</div>
            </div>

            {liveImpact.requiresJustification && (
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                <label htmlFor="ipr-thresh" className="form-label" style={{ color: '#991b1b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertTriangle size={14} aria-hidden="true" />
                  <span>Compulsory Budget Threshold (&gt;=80%) Spending Justification *</span>
                </label>
                <textarea
                  id="ipr-thresh"
                  required
                  className="form-textarea"
                  rows={2}
                  value={thresholdBreachJustification}
                  onChange={e => setThresholdBreachJustification(e.target.value)}
                  placeholder="Required: Explain why this spend is necessary despite reaching/exceeding the 80% threshold..."
                />
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => setIsRaiseOpen(false)}>Cancel</button>
            <button type="submit" className="btn-lime">Submit IPR for Approval</button>
          </div>
        </form>
      </NativeModalDialog>

      {/* Modal 2: Record Procurement Purchase Invoice (#17d) */}
      <NativeModalDialog
        open={Boolean(procTargetIpr)}
        onClose={() => setProcTargetIpr(null)}
        ariaLabelledBy="proc-inv-title"
        className="pdm-subdialog"
        style={{ '--pdm-sub-width': '620px' } as React.CSSProperties}
      >
        {procTargetIpr && (
          <form onSubmit={handleRecordProcurement} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
            <div className="modal-header">
              <div>
                <h2 id="proc-inv-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                  Record Vendor Purchase Invoice — {procTargetIpr.iprNumber}
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Approved Est: {formatInr(procTargetIpr.estimatedTotal)} · Links actual vendor cost to IPR &amp; Finance Queue
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close purchase invoice modal"
                onClick={() => setProcTargetIpr(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="pdm-two-col">
                <div>
                  <label htmlFor="pi-vnd" className="form-label">Supplier / Vendor Name *</label>
                  <input id="pi-vnd" required className="form-input" value={vendorName} onChange={e => setVendorName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="pi-gst" className="form-label">Vendor GSTIN</label>
                  <input id="pi-gst" className="form-input" value={vendorGstin} onChange={e => setVendorGstin(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="pi-num" className="form-label">Purchase Invoice No. *</label>
                  <input id="pi-num" required className="form-input" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="pi-date" className="form-label">Invoice Date *</label>
                  <CrmDatePicker id="pi-date" required align="end" value={invoiceDate} onChange={setInvoiceDate} />
                </div>
                <div>
                  <label htmlFor="pi-cost" className="form-label">Taxable Cost (₹) *</label>
                  <input id="pi-cost" required type="number" min={1} className="form-input tabular-nums" value={actualCost} onChange={e => setActualCost(Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="pi-tax" className="form-label">GST Tax (₹)</label>
                  <input id="pi-tax" type="number" min={0} className="form-input tabular-nums" value={taxAmount} onChange={e => setTaxAmount(Number(e.target.value))} />
                </div>
              </div>
              <div className="pdm-mini-stat is-good" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#166534' }}>Total Purchase Invoice Payable</span>
                <strong className="tabular-nums" style={{ fontSize: '14px', color: '#15803d' }}>
                  {formatInr((Number(actualCost) || 0) + (Number(taxAmount) || 0))}
                </strong>
              </div>
              <div>
                <label className="form-label">Supporting Vendor Invoice PDF / Copy</label>
                <FileUploadDropzone value={invoiceAttachment} onFileSelected={setInvoiceAttachment} onClear={() => setInvoiceAttachment(null)} title="Attach vendor invoice & delivery challan" />
              </div>
              <div>
                <label htmlFor="pi-rem" className="form-label">Procurement Remarks</label>
                <input id="pi-rem" className="form-input" value={procRemarks} onChange={e => setProcRemarks(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setProcTargetIpr(null)}>Cancel</button>
              <button type="submit" className="btn-lime">Save Purchase Invoice &amp; Route to Finance</button>
            </div>
          </form>
        )}
      </NativeModalDialog>

      {/* Modal 3: Finance Verify & Mark Paid (#17e-f) */}
      <NativeModalDialog
        open={Boolean(payTargetIpr)}
        onClose={() => setPayTargetIpr(null)}
        ariaLabelledBy="fin-pay-title"
        className="pdm-subdialog"
        style={{ '--pdm-sub-width': '520px' } as React.CSSProperties}
      >
        {payTargetIpr && (
          <form onSubmit={handleSettlePayment} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
            <div className="modal-header">
              <div>
                <h2 id="fin-pay-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                  Verify Invoice &amp; Mark IPR Paid — {payTargetIpr.iprNumber}
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Vendor: {payTargetIpr.procurementRecord?.vendorName} · Inv #{payTargetIpr.procurementRecord?.purchaseInvoiceNumber}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close payment verification modal"
                onClick={() => setPayTargetIpr(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="pdm-two-col">
                <div>
                  <label htmlFor="fp-date" className="form-label">Payment Date *</label>
                  <CrmDatePicker id="fp-date" required value={paymentDate} onChange={setPaymentDate} />
                </div>
                <div>
                  <label htmlFor="fp-mode" className="form-label">Payment Mode *</label>
                  <select id="fp-mode" className="form-select" value={paymentMode} onChange={e => setPaymentMode(e.target.value as any)}>
                    <option value="NEFT">NEFT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="UPI">UPI</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Corporate Card">Corporate Card</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="fp-ref" className="form-label">Bank Transaction / UTR Reference *</label>
                <input id="fp-ref" required className="form-input" value={transactionRef} onChange={e => setTransactionRef(e.target.value)} />
              </div>
              <div>
                <label htmlFor="fp-amt" className="form-label">Verified Paid Amount (₹) *</label>
                <input id="fp-amt" required type="number" min={1} max={payTargetIpr.procurementRecord?.totalInvoiceAmount ?? payTargetIpr.estimatedTotal} className="form-input tabular-nums" value={paidAmount} onChange={e => setPaidAmount(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="fp-rem" className="form-label">Finance Settlement Notes</label>
                <input id="fp-rem" className="form-input" value={payRemarks} onChange={e => setPayRemarks(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setPayTargetIpr(null)}>Cancel</button>
              <button type="submit" className="btn-lime">Confirm Verification &amp; Mark Paid</button>
            </div>
          </form>
        )}
      </NativeModalDialog>
    </div>
  );
};
