import React, { useState } from 'react';
import {
  CheckCircle2,
  Receipt,
  CreditCard,
  Plus,
  Building2,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { FileUploadDropzone } from './FileUploadDropzone';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { InternalPurchaseRequest, IprCategory } from '../types';
import { industrialStore } from '../services/store';

interface UnifiedIprQueuePanelProps {
  mode: 'procurement' | 'finance';
  onUpdated?: () => void;
}

export const UnifiedIprQueuePanel: React.FC<UnifiedIprQueuePanelProps> = ({ mode, onUpdated }) => {
  const iprs = industrialStore.getIprs();
  const projects = industrialStore.getProjects();
  const suppliers = industrialStore.getSuppliers();
  const users = industrialStore.getUsers();
  const currentRole = industrialStore.getCurrentRole();
  const canLogVendorInvoice = ['Director', 'Procurement Officer', 'Project Manager', 'Finance Lead'].includes(currentRole);
  const canVerifyAndPayIpr = ['Director', 'Finance Lead'].includes(currentRole);

  const [statusFilter, setStatusFilter] = useState<'ALL' | InternalPurchaseRequest['status']>('ALL');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Raise IPR quick dialog
  const [isRaiseOpen, setIsRaiseOpen] = useState(false);
  const [projId, setProjId] = useState(projects[0]?.id || '');
  const [poLineItemId, setPoLineItemId] = useState('');
  const [milestoneId, setMilestoneId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [responsiblePerson, setResponsiblePerson] = useState(projects[0]?.owner.split('(')[0].trim() || '');
  const [category, setCategory] = useState<IprCategory>('Material');
  const [description, setDescription] = useState('');
  const [qty, setQty] = useState(1);
  const [uom, setUom] = useState('Nos');
  const [rate, setRate] = useState(0);
  const [reqDate, setReqDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [preferredVendor, setPreferredVendor] = useState('');
  const [justification, setJustification] = useState('');
  const [threshReason, setThreshReason] = useState('');
  const [raiseErr, setRaiseErr] = useState('');

  // Procurement Invoice Dialog
  const [procTarget, setProcTarget] = useState<InternalPurchaseRequest | null>(null);
  const [vendorName, setVendorName] = useState('');
  const [vendorGstin, setVendorGstin] = useState('');
  const [invNo, setInvNo] = useState('');
  const [invDate, setInvDate] = useState(new Date().toISOString().split('T')[0]);
  const [actualCost, setActualCost] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [invDoc, setInvDoc] = useState<AttachedFileMeta | null>(null);

  // Finance Payment Dialog
  const [payTarget, setPayTarget] = useState<InternalPurchaseRequest | null>(null);
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payMode, setPayMode] = useState<'NEFT' | 'RTGS' | 'UPI' | 'Cheque' | 'Corporate Card' | 'Cash'>('NEFT');
  const [txnRef, setTxnRef] = useState('');
  const [paidAmt, setPaidAmt] = useState(0);

  const selectedProj = projects.find(p => p.id === projId || p.code === projId);
  const effectiveOwner = responsiblePerson || selectedProj?.owner.split('(')[0].trim() || users[0]?.name || 'Project Manager';
  const impact = selectedProj
    ? industrialStore.evaluateIprSpendImpact({
        projectIdOrCode: selectedProj.id,
        estimatedTotal: (Number(qty) || 0) * (Number(rate) || 0),
        poLineItemId: poLineItemId || undefined,
        milestoneId: milestoneId || undefined,
        taskId: taskId || undefined,
        department: selectedProj.vertical,
        responsiblePerson: effectiveOwner,
      })
    : null;

  const filteredIprs = iprs.filter(r => (statusFilter === 'ALL' ? true : r.status === statusFilter));

  const pendingProcCount = iprs.filter(r => r.status === 'Approved').length;
  const pendingFinPayCount = iprs.filter(r => r.status === 'Procured - Invoice Pending Verification').length;
  const pendingPayableAmount = iprs
    .filter(r => r.status === 'Procured - Invoice Pending Verification')
    .reduce((s, r) => s + (r.procurementRecord?.totalInvoiceAmount ?? r.estimatedTotal), 0);
  const paidTotalAmount = iprs
    .filter(r => r.status === 'Paid')
    .reduce((s, r) => s + (r.paymentRecord?.paidAmount ?? 0), 0);

  const handleRaiseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProj) return;
    const res = industrialStore.createIpr({
      projectIdOrCode: selectedProj.id,
      poLineItemId: poLineItemId || undefined,
      milestoneId: milestoneId || undefined,
      taskId: taskId || undefined,
      department: selectedProj.vertical,
      responsiblePerson: effectiveOwner,
      category,
      description: description.trim(),
      qty: Number(qty),
      uom: uom.trim(),
      estimatedRate: Number(rate),
      requiredDate: reqDate,
      preferredVendor: preferredVendor.trim() || undefined,
      justification: justification.trim(),
      thresholdBreachJustification: threshReason.trim() || undefined,
    });
    if (!res.success || !res.ipr) {
      setRaiseErr(res.error || 'Could not raise IPR.');
      return;
    }
    setIsRaiseOpen(false);
    setDescription('');
    setJustification('');
    setThreshReason('');
    setRaiseErr('');
    setFeedback({ text: `✓ ${res.ipr.iprNumber} submitted for ${res.ipr.approvalRule.requiredApproverRole} review.` });
    onUpdated?.();
  };

  const handleProcSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!procTarget) return;
    const actor = industrialStore.getCurrentUser()?.name || 'Procurement Officer';
    const res = industrialStore.recordIprProcurementInvoice(procTarget.id, {
      vendorName: vendorName.trim(),
      vendorGstin: vendorGstin.trim() || undefined,
      purchaseInvoiceNumber: invNo.trim(),
      invoiceDate: invDate,
      actualCost: Number(actualCost),
      taxAmount: Number(taxAmount),
      totalInvoiceAmount: Number(actualCost) + Number(taxAmount),
      invoiceAttachment: invDoc
        ? {
            id: `uipr-${Date.now()}`,
            name: invDoc.name,
            type: invDoc.type === 'image' ? 'image' : 'document',
            uploadedAt: new Date().toISOString().split('T')[0],
            uploadedBy: actor,
            size: invDoc.size,
            fileData: invDoc.dataUrl,
          }
        : undefined,
    });
    setFeedback({ text: res.message, isError: !res.success });
    if (res.success) setProcTarget(null);
    onUpdated?.();
  };

  const handlePaySave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const res = industrialStore.verifyAndPayIpr(payTarget.id, {
      paymentDate: payDate,
      paymentMode: payMode,
      transactionRef: txnRef.trim(),
      paidAmount: Number(paidAmt),
    });
    setFeedback({ text: res.message, isError: !res.success });
    if (res.success) setPayTarget(null);
    onUpdated?.();
  };

  return (
    <div className="bento-card col-12" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="card-header-row" style={{ flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 className="card-title" style={{ margin: 0 }}>
            {mode === 'finance'
              ? 'Vendor Purchase Invoices, IPR Settlements & Outstanding Liabilities'
              : 'Internal Purchase Requests (IPR) & Actual Purchase Invoice Intake'}
          </h2>
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
            {mode === 'finance'
              ? `Verify purchase bills, log UTR/payment details, and settle vendor liabilities (${pendingFinPayCount} awaiting payment · ₹${(pendingPayableAmount / 100000).toFixed(2)}L).`
              : `Track approved project IPRs, link vendor invoices & actual costs (${pendingProcCount} ready to purchase). Settled: ₹${(paidTotalAmount / 100000).toFixed(2)}L.`}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            aria-label="Filter IPR status"
            className="form-select"
            style={{ fontSize: '12px', padding: '5px 10px', width: 'auto' }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
          >
            <option value="ALL">All Statuses ({iprs.length})</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Approved">Approved (Ready to Procure)</option>
            <option value="Procured - Invoice Pending Verification">Invoice Pending Finance Payment</option>
            <option value="Paid">Paid</option>
            <option value="Rejected">Rejected</option>
          </select>

          <button type="button" className="btn-lime" style={{ fontSize: '12px', padding: '6px 14px' }} onClick={() => setIsRaiseOpen(true)}>
            <Plus size={14} /> Raise IPR
          </button>
        </div>
      </div>

      {feedback && (
        <div role="status" aria-live="polite" style={{ padding: '8px 12px', borderRadius: '8px', background: feedback.isError ? '#fef2f2' : '#ecfdf5', color: feedback.isError ? '#991b1b' : '#065f46', fontSize: '12px', fontWeight: 600 }}>
          {feedback.text}
        </div>
      )}

      <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Unified IPR Queue">
        <table className="modern-table" style={{ fontSize: '12px' }}>
          <thead>
            <tr>
              <th>IPR # & Project</th>
              <th>Category & Description</th>
              <th>Est. vs Actual Cost</th>
              <th>Vendor / Invoice</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredIprs.map(ipr => (
              <tr key={ipr.id}>
                <td>
                  <div className="tabular-nums" style={{ fontWeight: 700, color: '#0f172a' }}>{ipr.iprNumber}</div>
                  <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>{ipr.projectCode}</div>
                </td>
                <td>
                  <span className="status-pill info">{ipr.category}</span>
                  <div style={{ fontWeight: 600, marginTop: '3px' }}>{ipr.description}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>
                    {ipr.qty} {ipr.uom} · {ipr.poLineItemTitle || ipr.department}
                  </div>
                </td>
                <td className="tabular-nums">
                  <div>Est: ₹{ipr.estimatedTotal.toLocaleString('en-IN')}</div>
                  {ipr.procurementRecord && (
                    <div style={{ fontWeight: 700 }}>Act: ₹{ipr.procurementRecord.totalInvoiceAmount.toLocaleString('en-IN')}</div>
                  )}
                </td>
                <td>
                  {ipr.procurementRecord ? (
                    <div>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Building2 size={12} color="#64748b" />
                        <span>{ipr.procurementRecord.vendorName}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#475569' }}>
                        Inv #{ipr.procurementRecord.purchaseInvoiceNumber} ({ipr.procurementRecord.invoiceDate})
                      </div>
                    </div>
                  ) : (
                    <span style={{ color: '#64748b', fontSize: '11.5px' }}>{ipr.preferredVendor || 'TBD'}</span>
                  )}
                  {ipr.paymentRecord && (
                    <div style={{ fontSize: '10.5px', color: '#059669', marginTop: '2px' }}>
                      Paid {ipr.paymentRecord.paymentDate} · {ipr.paymentRecord.transactionRef}
                    </div>
                  )}
                </td>
                <td>
                  <span
                    className={`status-pill ${
                      ipr.status === 'Paid'
                        ? 'completed'
                        : ipr.status === 'Rejected'
                          ? 'alert'
                          : 'pending'
                    }`}
                  >
                    {ipr.status}
                  </span>
                </td>
                <td style={{ textAlign: 'right' }}>
                  {ipr.status === 'Approved' && canLogVendorInvoice && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11px', padding: '5px 10px' }}
                      onClick={() => {
                        setProcTarget(ipr);
                        setVendorName(ipr.preferredVendor || suppliers[0]?.vendorName || '');
                        setVendorGstin(suppliers.find(s => s.vendorName === ipr.preferredVendor)?.gstin || '');
                        setInvNo(`VINV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`);
                        const b = Math.round(ipr.estimatedTotal / 1.18);
                        setActualCost(b);
                        setTaxAmount(ipr.estimatedTotal - b);
                        setInvDoc(null);
                      }}
                    >
                      <Receipt size={12} /> Log Purchase Invoice
                    </button>
                  )}
                  {ipr.status === 'Procured - Invoice Pending Verification' && canVerifyAndPayIpr && (
                    <button
                      type="button"
                      className="btn-lime"
                      style={{ fontSize: '11px', padding: '5px 10px' }}
                      onClick={() => {
                        setPayTarget(ipr);
                        setPayDate(new Date().toISOString().split('T')[0]);
                        setTxnRef(`UTR/${new Date().getFullYear()}/${Math.floor(100000 + Math.random() * 899999)}`);
                        setPaidAmt(ipr.procurementRecord?.totalInvoiceAmount ?? ipr.estimatedTotal);
                      }}
                    >
                      <CreditCard size={12} /> Verify & Pay
                    </button>
                  )}
                  {ipr.status === 'Paid' && (
                    <span style={{ fontSize: '11.5px', color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={13} /> Paid
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modals inside Unified IPR Panel */}
      <NativeModalDialog open={isRaiseOpen} onClose={() => setIsRaiseOpen(false)} ariaLabelledBy="uipr-raise-title" style={{ maxWidth: '640px', width: '94vw', padding: 0 }}>
        <form onSubmit={handleRaiseSubmit} style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
          <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <h2 id="uipr-raise-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>Raise Structured IPR</h2>
            <button type="button" className="modal-close-btn" onClick={() => setIsRaiseOpen(false)}>✕</button>
          </div>
          <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {raiseErr && <div role="status" style={{ padding: '8px', background: '#fef2f2', color: '#991b1b', fontSize: '12px', borderRadius: '6px' }}>{raiseErr}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label htmlFor="u-proj" className="form-label">Project *</label>
                <select
                  id="u-proj"
                  className="form-select"
                  value={projId}
                  onChange={e => {
                    const nextId = e.target.value;
                    setProjId(nextId);
                    setPoLineItemId('');
                    setMilestoneId('');
                    setTaskId('');
                    const p = projects.find(pr => pr.id === nextId);
                    if (p) setResponsiblePerson(p.owner.split('(')[0].trim());
                  }}
                >
                  {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="u-cat" className="form-label">Category *</label>
                <select id="u-cat" className="form-select" value={category} onChange={e => setCategory(e.target.value as IprCategory)}>
                  <option value="Material">Material</option>
                  <option value="Consumables">Consumables</option>
                  <option value="Services">Services</option>
                  <option value="Manpower">Manpower</option>
                  <option value="Other Project Expense">Other Project Expense</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label htmlFor="u-po-line" className="form-label">PO Line Item</label>
                <select id="u-po-line" className="form-select" value={poLineItemId} onChange={e => setPoLineItemId(e.target.value)}>
                  <option value="">General Project Cost</option>
                  {(selectedProj?.poLineItems || []).map(l => (
                    <option key={l.id} value={l.id}>#{l.lineNumber} {l.description}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="u-ms" className="form-label">Milestone</label>
                <select id="u-ms" className="form-select" value={milestoneId} onChange={e => { setMilestoneId(e.target.value); setTaskId(''); }}>
                  <option value="">General / Cross-Milestone</option>
                  {(selectedProj?.milestones || []).map(m => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="u-task" className="form-label">Task</label>
                <select id="u-task" className="form-select" value={taskId} onChange={e => setTaskId(e.target.value)}>
                  <option value="">Any / Unlinked Task</option>
                  {(selectedProj?.planTasks || [])
                    .filter(t => !milestoneId || t.milestoneId === milestoneId)
                    .map(t => (
                      <option key={t.id} value={t.id}>{t.title}</option>
                    ))}
                </select>
              </div>
              <div>
                <label htmlFor="u-owner" className="form-label">Responsible Owner *</label>
                <input
                  id="u-owner"
                  list="u-owner-list"
                  required
                  className="form-input"
                  value={effectiveOwner}
                  onChange={e => setResponsiblePerson(e.target.value)}
                />
                <datalist id="u-owner-list">
                  {users.map(u => <option key={u.id} value={u.name} />)}
                </datalist>
              </div>
            </div>
            <div>
              <label htmlFor="u-desc" className="form-label">Description *</label>
              <input id="u-desc" required className="form-input" value={description} onChange={e => setDescription(e.target.value)} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px' }}>
              <div><label htmlFor="u-q" className="form-label">Qty *</label><input id="u-q" type="number" min={1} className="form-input tabular-nums" value={qty} onChange={e => setQty(Number(e.target.value))} /></div>
              <div><label htmlFor="u-u" className="form-label">UOM</label><input id="u-u" className="form-input" value={uom} onChange={e => setUom(e.target.value)} /></div>
              <div><label htmlFor="u-r" className="form-label">Rate (₹) *</label><input id="u-r" type="number" min={1} className="form-input tabular-nums" value={rate} onChange={e => setRate(Number(e.target.value))} /></div>
              <div><label htmlFor="u-d" className="form-label">Need By</label><CrmDatePicker id="u-d" align="end" value={reqDate} onChange={setReqDate} /></div>
            </div>
            <div><label htmlFor="u-v" className="form-label">Vendor (if known)</label><input id="u-v" className="form-input" value={preferredVendor} onChange={e => setPreferredVendor(e.target.value)} /></div>
            <div><label htmlFor="u-j" className="form-label">Justification *</label><input id="u-j" required className="form-input" value={justification} onChange={e => setJustification(e.target.value)} /></div>
            {impact && impact.requiresJustification && (
              <div style={{ background: '#fef2f2', padding: '10px', borderRadius: '8px', border: '1px solid #fecaca' }}>
                <label htmlFor="u-tj" className="form-label" style={{ color: '#991b1b' }}>Threshold Alert ({impact.projectedProjectUtilPct}%) Justification *</label>
                <input id="u-tj" required className="form-input" value={threshReason} onChange={e => setThreshReason(e.target.value)} placeholder={impact.routingReason} />
              </div>
            )}
          </div>
          <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn-ghost" onClick={() => setIsRaiseOpen(false)}>Cancel</button>
            <button type="submit" className="btn-lime">Submit IPR</button>
          </div>
        </form>
      </NativeModalDialog>

      <NativeModalDialog open={Boolean(procTarget)} onClose={() => setProcTarget(null)} ariaLabelledBy="uipr-proc-title" style={{ maxWidth: '580px', width: '94vw', padding: 0 }}>
        {procTarget && (
          <form onSubmit={handleProcSave} style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
            <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <h2 id="uipr-proc-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>Record Purchase Invoice — {procTarget.iprNumber}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setProcTarget(null)}>✕</button>
            </div>
            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div><label className="form-label">Vendor Name *</label><input required className="form-input" value={vendorName} onChange={e => setVendorName(e.target.value)} /></div>
                <div><label className="form-label">Vendor GSTIN</label><input className="form-input" value={vendorGstin} onChange={e => setVendorGstin(e.target.value)} /></div>
                <div><label className="form-label">Purchase Invoice No *</label><input required className="form-input" value={invNo} onChange={e => setInvNo(e.target.value)} /></div>
                <div><label className="form-label">Invoice Date *</label><CrmDatePicker required align="end" aria-label="Invoice Date" value={invDate} onChange={setInvDate} /></div>
                <div><label className="form-label">Taxable Cost (₹) *</label><input required type="number" min={1} className="form-input tabular-nums" value={actualCost} onChange={e => setActualCost(Number(e.target.value))} /></div>
                <div><label className="form-label">GST Tax (₹)</label><input type="number" min={0} className="form-input tabular-nums" value={taxAmount} onChange={e => setTaxAmount(Number(e.target.value))} /></div>
              </div>
              <FileUploadDropzone value={invDoc} onFileSelected={setInvDoc} onClear={() => setInvDoc(null)} title="Attach vendor invoice copy" />
            </div>
            <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn-ghost" onClick={() => setProcTarget(null)}>Cancel</button>
              <button type="submit" className="btn-lime">Save Invoice & Forward to Finance</button>
            </div>
          </form>
        )}
      </NativeModalDialog>

      <NativeModalDialog open={Boolean(payTarget)} onClose={() => setPayTarget(null)} ariaLabelledBy="uipr-pay-title" style={{ maxWidth: '500px', width: '94vw', padding: 0 }}>
        {payTarget && (
          <form onSubmit={handlePaySave} style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <h2 id="uipr-pay-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>Verify & Pay IPR — {payTarget.iprNumber}</h2>
              <button type="button" className="modal-close-btn" onClick={() => setPayTarget(null)}>✕</button>
            </div>
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div><label className="form-label">Payment Date *</label><CrmDatePicker required aria-label="Payment Date" value={payDate} onChange={setPayDate} /></div>
                <div>
                  <label className="form-label">Mode *</label>
                  <select className="form-select" value={payMode} onChange={e => setPayMode(e.target.value as any)}>
                    <option value="NEFT">NEFT</option><option value="RTGS">RTGS</option><option value="UPI">UPI</option><option value="Cheque">Cheque</option>
                  </select>
                </div>
              </div>
              <div><label className="form-label">Transaction / UTR Reference *</label><input required className="form-input" value={txnRef} onChange={e => setTxnRef(e.target.value)} /></div>
              <div><label className="form-label">Paid Amount (₹) *</label><input required type="number" min={1} max={payTarget.procurementRecord?.totalInvoiceAmount ?? payTarget.estimatedTotal} className="form-input tabular-nums" value={paidAmt} onChange={e => setPaidAmt(Number(e.target.value))} /></div>
            </div>
            <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn-ghost" onClick={() => setPayTarget(null)}>Cancel</button>
              <button type="submit" className="btn-lime">Confirm Verification & Mark Paid</button>
            </div>
          </form>
        )}
      </NativeModalDialog>
    </div>
  );
};
