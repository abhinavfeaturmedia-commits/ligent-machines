import React, { useState, useEffect } from 'react';
import { Plus, Trash2, FileCheck2, CreditCard } from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { CustomerInvoice, CustomerPaymentRecord, InvoiceLineItem, Project } from '../types';
import { industrialStore } from '../services/store';
import { computeDocumentTaxSummary, INDIAN_STATE_CODES, resolveGstStateInfo } from '../utils/documentFormatting';

export const CustomerInvoiceBuilderModal: React.FC<{
  open: boolean;
  initialProjectCode?: string;
  onClose: () => void;
  onCreated: (inv: CustomerInvoice) => void;
}> = ({ open, initialProjectCode, onClose, onCreated }) => {
  const projects = industrialStore.getProjects();
  const [selectedProjCode, setSelectedProjCode] = useState(initialProjectCode || projects[0]?.code || '');
  const [invoiceType, setInvoiceType] = useState<'Proforma Invoice' | 'Tax Invoice' | 'Final Invoice'>('Tax Invoice');
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]);
  const [paymentTerms, setPaymentTerms] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState('');
  const [challanNo, setChallanNo] = useState('');
  const [challanDate, setChallanDate] = useState('');
  const [deliveryDetails, setDeliveryDetails] = useState('');
  const [kindAttn, setKindAttn] = useState('');
  const [copyLabel, setCopyLabel] = useState<'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER'>('ORIGINAL FOR RECIPIENT');
  const [sameAsBuyer, setSameAsBuyer] = useState(true);
  const [consigneeName, setConsigneeName] = useState('');
  const [consigneeAddress, setConsigneeAddress] = useState('');
  const [consigneeGstin, setConsigneeGstin] = useState('');
  const [consigneeStateCode, setConsigneeStateCode] = useState('27');
  const [customerGstinInput, setCustomerGstinInput] = useState('');
  const [customerStateCodeInput, setCustomerStateCodeInput] = useState('27');
  const [customerRegType, setCustomerRegType] = useState<'Registered' | 'Unregistered' | 'Composition' | 'SEZ'>('Registered');
  const [adjustmentsAmount, setAdjustmentsAmount] = useState(0);
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [lines, setLines] = useState<Array<Omit<InvoiceLineItem, 'id' | 'taxableAmount' | 'taxAmount' | 'totalAmount'>>>([]);
  const [error, setError] = useState('');

  const targetProj: Project | undefined = projects.find(p => p.code === selectedProjCode || p.id === selectedProjCode);
  const sysSettings = industrialStore.getSystemSettings();
  const customers = industrialStore.getCustomers();
  const matchedCustomer = targetProj
    ? customers.find(
        c => c.companyName.toLowerCase() === targetProj.customerName.toLowerCase() ||
          targetProj.customerName.toLowerCase().includes(c.companyName.toLowerCase())
      )
    : undefined;

  useEffect(() => {
    if (!open) return;
    const code = initialProjectCode || projects[0]?.code || '';
    setSelectedProjCode(code);
    setError('');
  }, [open, initialProjectCode]);

  // Populate buyer info & default PO line items ONLY when opening or switching projects (preserves user-edited lines when toggling invoiceType)
  useEffect(() => {
    if (!open || !targetProj) return;
    const po = industrialStore.getCustomerPOs().find(p => p.id === targetProj.customerPoId || p.poNumber === targetProj.poNumber);
    const resolvedGstin = (matchedCustomer?.gstin || po?.customerGstin || '').trim().toUpperCase();
    const resolvedAddress = matchedCustomer?.address || po?.customerAddress || '';
    const resolvedState = resolveGstStateInfo(
      resolvedGstin,
      matchedCustomer?.stateCode,
      matchedCustomer?.stateName,
      sellerState.code,
      resolvedAddress
    );

    setCustomerGstinInput(resolvedGstin);
    setCustomerStateCodeInput(resolvedState.code);
    setCustomerRegType(matchedCustomer?.regType || (resolvedGstin ? 'Registered' : 'Unregistered'));
    setPaymentTerms(po?.paymentTerms || matchedCustomer?.paymentTerms || 'Net 30 Days');
    setPoNumber(targetProj.poNumber || po?.poNumber || '');
    setPoDate(po?.poDate || '');
    setKindAttn(matchedCustomer?.contactPerson || po?.contactPerson || '');
    setConsigneeName(targetProj.customerName);
    setConsigneeAddress(matchedCustomer?.shippingAddress || resolvedAddress);
    setConsigneeGstin(resolvedGstin);
    setConsigneeStateCode(resolvedState.code);
    setSameAsBuyer(!matchedCustomer?.shippingAddress);

    const defaultHsn =
      targetProj.vertical === 'Civil Construction' ? '995413' :
      targetProj.vertical === 'Machine Repair & Selling' ? '998717' :
      targetProj.vertical === 'Fabrication' ? '998898' : '998719';

    if (targetProj.poLineItems && targetProj.poLineItems.length > 0) {
      setLines(
        targetProj.poLineItems.map(li => ({
          poLineItemId: li.id,
          description: li.description,
          hsnSac: defaultHsn,
          uom: li.uom,
          qty: li.qty,
          rate: li.contractRate,
          discountPercent: 0,
          taxRate: 18,
        }))
      );
    } else {
      setLines([
        {
          description: `${targetProj.name} — Billing Milestone`,
          hsnSac: defaultHsn,
          uom: 'Lot',
          qty: 1,
          rate: Math.round((targetProj.poValue || targetProj.budgetApproved) / 1.18),
          discountPercent: 0,
          taxRate: 18,
        },
      ]);
    }
  }, [open, targetProj?.id]);

  // Adjust milestone heading & advance deduction cleanly on invoiceType switch without wiping line items
  useEffect(() => {
    if (!open || !targetProj) return;
    if (invoiceType === 'Final Invoice') {
      const priorPaid = industrialStore
        .getAllInvoices()
        .filter(i => i.projectCode === targetProj.code && i.invoiceType !== 'Proforma Invoice' && i.status !== 'Converted')
        .reduce((s, i) => s + i.amountPaid, 0);
      setMilestoneTitle('Final Commissioning & Full Project Settlement');
      setAdjustmentsAmount(priorPaid > 0 ? -priorPaid : 0);
      setAdjustmentNote(priorPaid > 0 ? 'Less advance / milestone collections received' : '');
    } else if (invoiceType === 'Proforma Invoice') {
      setMilestoneTitle('Advance / Stage Billing Proforma');
      setAdjustmentsAmount(0);
      setAdjustmentNote('');
    } else {
      setMilestoneTitle(targetProj.currentMilestone || 'Milestone Billing Release');
      setAdjustmentsAmount(0);
      setAdjustmentNote('');
    }
  }, [open, targetProj?.id, invoiceType]);

  const sellerState = resolveGstStateInfo(sysSettings.companyGstin, sysSettings.stateCode, sysSettings.stateName, '27');
  const buyerState = resolveGstStateInfo(
    customerGstinInput,
    customerStateCodeInput,
    INDIAN_STATE_CODES[customerStateCodeInput],
    sellerState.code,
    matchedCustomer?.address
  );
  const taxSummary = computeDocumentTaxSummary(
    lines.map(l => ({ qty: l.qty, rate: l.rate, discountPercent: l.discountPercent, taxRate: l.taxRate })),
    sellerState.code,
    buyerState.code,
    0,
    adjustmentsAmount
  );
  const subtotal = taxSummary.taxableSubtotal;
  const taxTotal = taxSummary.totalTax;
  const netPayable = taxSummary.grandTotal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetProj) {
      setError('Select a linked project first.');
      return;
    }
    const res = industrialStore.createCustomerInvoice({
      projectIdOrCode: targetProj.id,
      invoiceType,
      copyLabel,
      milestoneTitle: milestoneTitle.trim() || 'Milestone Invoice',
      lineItems: lines.filter(l => l.description.trim() && l.qty > 0),
      issueDate,
      dueDate,
      adjustmentsAmount: Number(adjustmentsAmount) || 0,
      adjustmentNote: adjustmentNote.trim() || undefined,
      paymentTerms: paymentTerms.trim(),
      poNumber: poNumber.trim() || undefined,
      poDate: poDate || undefined,
      challanNo: challanNo.trim() || undefined,
      challanDate: challanDate || undefined,
      deliveryDetails: deliveryDetails.trim() || undefined,
      kindAttn: kindAttn.trim() || undefined,
      customerGstin: customerGstinInput.trim() || undefined,
      customerRegType,
      customerStateCode: buyerState.code,
      customerStateName: buyerState.name,
      ...(sameAsBuyer
        ? {}
        : {
            consigneeName: consigneeName.trim() || targetProj.customerName,
            consigneeAddress: consigneeAddress.trim(),
            consigneeGstin: consigneeGstin.trim(),
            consigneeStateCode: consigneeStateCode.trim()
          })
    });
    if (!res.success || !res.invoice) {
      setError(res.message);
      return;
    }
    onCreated(res.invoice);
    onClose();
  };

  return (
    <NativeModalDialog open={open} onClose={onClose} ariaLabelledBy="cib-title" style={{ maxWidth: '880px', width: '95vw', padding: 0 }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
        <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck2 size={20} color="#059669" />
            <div>
              <h2 id="cib-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
                Generate Proforma / Tax / Final Customer Invoice
              </h2>
              <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                Auto-populates Customer GSTIN, PO Reference, PO Line Items, Taxes & Sequential Invoice Numbering.
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '16px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {error && <div role="status" style={{ padding: '8px 12px', borderRadius: '8px', background: '#fef2f2', color: '#991b1b', fontSize: '12px' }}>{error}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px' }}>
            <div>
              <label htmlFor="cib-type" className="form-label">Document Type *</label>
              <select id="cib-type" className="form-select" value={invoiceType} onChange={e => setInvoiceType(e.target.value as any)}>
                <option value="Proforma Invoice">Proforma Invoice (PI)</option>
                <option value="Tax Invoice">Tax Invoice (Milestone / GST)</option>
                <option value="Final Invoice">Final Settlement Invoice</option>
              </select>
            </div>
            <div>
              <label htmlFor="cib-proj" className="form-label">Linked Project & Client *</label>
              <select id="cib-proj" className="form-select" value={selectedProjCode} onChange={e => setSelectedProjCode(e.target.value)}>
                {projects.map(p => <option key={p.id} value={p.code}>{p.code} — {p.customerName}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="cib-iss" className="form-label">Issue Date *</label>
              <CrmDatePicker id="cib-iss" required value={issueDate} onChange={setIssueDate} />
            </div>
            <div>
              <label htmlFor="cib-due" className="form-label">Payment Due Date *</label>
              <CrmDatePicker id="cib-due" required align="end" value={dueDate} onChange={setDueDate} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '10px' }}>
            <div>
              <label htmlFor="cib-ms" className="form-label">Billing Milestone / Particulars *</label>
              <input id="cib-ms" required className="form-input" value={milestoneTitle} onChange={e => setMilestoneTitle(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cib-terms" className="form-label">Payment Terms</label>
              <input id="cib-terms" className="form-input" value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cib-copy" className="form-label">Copy Designation</label>
              <select id="cib-copy" className="form-select" value={copyLabel} onChange={e => setCopyLabel(e.target.value as any)}>
                <option value="ORIGINAL FOR RECIPIENT">ORIGINAL FOR RECIPIENT</option>
                <option value="DUPLICATE FOR TRANSPORTER">DUPLICATE FOR TRANSPORTER</option>
                <option value="TRIPLICATE FOR SUPPLIER">TRIPLICATE FOR SUPPLIER</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div>
              <label htmlFor="cib-po" className="form-label">Customer P.O. No.</label>
              <input id="cib-po" className="form-input" value={poNumber} onChange={e => setPoNumber(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cib-podate" className="form-label">P.O. Date</label>
              <CrmDatePicker id="cib-podate" value={poDate} onChange={setPoDate} />
            </div>
            <div>
              <label htmlFor="cib-attn" className="form-label">Kind Attn.</label>
              <input id="cib-attn" className="form-input" value={kindAttn} onChange={e => setKindAttn(e.target.value)} />
            </div>
            <div>
              <label htmlFor="cib-dc" className="form-label">Challan No.</label>
              <input id="cib-dc" className="form-input" value={challanNo} onChange={e => setChallanNo(e.target.value)} placeholder="172" />
            </div>
            <div>
              <label htmlFor="cib-dcdate" className="form-label">Challan Date</label>
              <CrmDatePicker id="cib-dcdate" value={challanDate} onChange={setChallanDate} />
            </div>
            <div>
              <label htmlFor="cib-deliv" className="form-label">Delivery / Transport Ref</label>
              <input id="cib-deliv" className="form-input" value={deliveryDetails} onChange={e => setDeliveryDetails(e.target.value)} placeholder="By Road / Vehicle No." />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div>
              <label htmlFor="cib-gstin" className="form-label">Buyer GSTIN (blank if Unregistered)</label>
              <input
                id="cib-gstin"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={customerGstinInput}
                placeholder="e.g. 29AAACT2727Q1ZW"
                onChange={e => {
                  const val = e.target.value.toUpperCase();
                  setCustomerGstinInput(val);
                  if (/^\d{2}[A-Z0-9]{5,}/.test(val)) {
                    setCustomerStateCodeInput(val.slice(0, 2));
                    setCustomerRegType('Registered');
                  } else if (!val.trim()) {
                    setCustomerRegType('Unregistered');
                  }
                }}
              />
            </div>
            <div>
              <label htmlFor="cib-pos" className="form-label">Place of Supply (Buyer State) *</label>
              <select
                id="cib-pos"
                className="form-select"
                value={buyerState.code}
                onChange={e => setCustomerStateCodeInput(e.target.value)}
              >
                {Object.entries(INDIAN_STATE_CODES).map(([code, name]) => (
                  <option key={code} value={code}>{code} — {name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="cib-reg" className="form-label">GST Registration Type</label>
              <select id="cib-reg" className="form-select" value={customerRegType} onChange={e => setCustomerRegType(e.target.value as any)}>
                <option value="Registered">Registered</option>
                <option value="Unregistered">Unregistered (URP)</option>
                <option value="Composition">Composition</option>
                <option value="SEZ">SEZ Supply</option>
              </select>
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                Consignee (Ship-To) Details · {taxSummary.isLocal ? 'SC-GST (Local)' : 'IGST (Interstate)'}
              </span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', cursor: 'pointer' }}>
                <input type="checkbox" checked={sameAsBuyer} onChange={e => setSameAsBuyer(e.target.checked)} />
                <span>Consignee same as Buyer ({targetProj?.customerName})</span>
              </label>
            </div>
            {!sameAsBuyer && (
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 0.6fr 1.6fr', gap: '8px', marginTop: '8px' }}>
                <input className="form-input" placeholder="Consignee Company" value={consigneeName} onChange={e => setConsigneeName(e.target.value)} />
                <input className="form-input" placeholder="Consignee GSTIN" value={consigneeGstin} onChange={e => setConsigneeGstin(e.target.value.toUpperCase())} />
                <input className="form-input" placeholder="State Code" value={consigneeStateCode} onChange={e => setConsigneeStateCode(e.target.value)} />
                <input className="form-input" placeholder="Ship-To Site Address" value={consigneeAddress} onChange={e => setConsigneeAddress(e.target.value)} />
              </div>
            )}
          </div>

          {/* Line Items */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700 }}>Billable Line Items ({lines.length})</span>
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '4px 10px' }}
                onClick={() => setLines(prev => [...prev, { description: '', hsnSac: '998717', uom: 'NOS', qty: 1, rate: 0, discountPercent: 0, taxRate: 18 }])}
              >
                <Plus size={13} /> Add Line
              </button>
            </div>
            <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Invoice Line Items">
              <table className="data-table" style={{ fontSize: '11.5px' }}>
                <thead>
                  <tr><th>Description</th><th style={{ width: '76px' }}>HSN/SAC</th><th style={{ width: '64px' }}>Qty</th><th style={{ width: '60px' }}>UOM</th><th style={{ width: '100px' }}>Rate (₹)</th><th style={{ width: '58px' }}>Dis%</th><th style={{ width: '58px' }}>GST %</th><th style={{ width: '100px', textAlign: 'right' }}>Total</th><th style={{ width: '32px' }}></th></tr>
                </thead>
                <tbody>
                  {lines.map((li, idx) => {
                    const rowTaxable = (Number(li.qty) || 0) * (Number(li.rate) || 0) * (1 - (Number(li.discountPercent) || 0) / 100);
                    const rowTot = rowTaxable * (1 + (Number(li.taxRate) || 0) / 100);
                    return (
                      <tr key={idx}>
                        <td><input className="form-input" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.description} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))} /></td>
                        <td><input className="form-input" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.hsnSac} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, hsnSac: e.target.value } : x))} /></td>
                        <td><input type="number" step="any" className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.qty} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, qty: Number(e.target.value) } : x))} /></td>
                        <td><input className="form-input" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.uom} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, uom: e.target.value } : x))} /></td>
                        <td><input type="number" step="any" className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.rate} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, rate: Number(e.target.value) } : x))} /></td>
                        <td><input type="number" min={0} max={100} step="any" className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.discountPercent || 0} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, discountPercent: Number(e.target.value) } : x))} /></td>
                        <td><input type="number" step="any" className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={li.taxRate} onChange={e => setLines(prev => prev.map((x, i) => i === idx ? { ...x, taxRate: Number(e.target.value) } : x))} /></td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700 }}>₹{rowTot.toLocaleString('en-IN')}</td>
                        <td>
                          <button type="button" onClick={() => setLines(prev => prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626' }}>
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', alignItems: 'end' }}>
            <div>
              <label htmlFor="cib-adj" className="form-label">Adjustments / Prior Advance Deduction (₹)</label>
              <input id="cib-adj" type="number" className="form-input tabular-nums" value={adjustmentsAmount} onChange={e => setAdjustmentsAmount(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="cib-adjnote" className="form-label">Adjustment Note</label>
              <input id="cib-adjnote" className="form-input" value={adjustmentNote} onChange={e => setAdjustmentNote(e.target.value)} placeholder="e.g. Less 30% advance against Proforma LGT-PI-2026-001" />
            </div>
          </div>

          <div className="tabular-nums" style={{ padding: '12px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 700, color: '#065f46' }}>
            <span>Basic: ₹{subtotal.toLocaleString('en-IN')}</span>
            <span>GST Taxes: ₹{taxTotal.toLocaleString('en-IN')}</span>
            <span>Net {invoiceType} Total: ₹{netPayable.toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="modal-footer" style={{ padding: '12px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-lime">Issue {invoiceType}</button>
        </div>
      </form>
    </NativeModalDialog>
  );
};

export const CustomerPaymentModal: React.FC<{
  invoice: CustomerInvoice | null;
  onClose: () => void;
  onRecorded: (msg: string) => void;
}> = ({ invoice, onClose, onRecorded }) => {
  const [amount, setAmount] = useState(0);
  const [tdsDeducted, setTdsDeducted] = useState(0);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<CustomerPaymentRecord['paymentMode']>('NEFT');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [payError, setPayError] = useState('');

  useEffect(() => {
    if (!invoice) return;
    setAmount(invoice.balanceDue);
    setTdsDeducted(0);
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setTransactionRef(`UTR/${new Date().getFullYear()}/${Math.floor(100000 + Math.random() * 899999)}`);
    setNotes('');
    setPayError('');
  }, [invoice]);

  if (!invoice) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError('');
    const res = industrialStore.recordCustomerInvoicePayment(invoice.id, {
      amount: Number(amount),
      tdsDeducted: Number(tdsDeducted) || 0,
      paymentDate,
      paymentMode,
      transactionRef: transactionRef.trim() || 'BANK-TRANSFER',
      notes: notes.trim() || undefined,
    });
    if (res.success) {
      onRecorded(res.message);
      onClose();
    } else {
      setPayError(res.message);
    }
  };

  return (
    <NativeModalDialog open={Boolean(invoice)} onClose={onClose} ariaLabelledBy="cpay-title" style={{ maxWidth: '520px', width: '94vw', padding: 0 }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CreditCard size={18} color="#059669" />
            <div>
              <h2 id="cpay-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                Record Customer Collection — {invoice.invoiceNumber}
              </h2>
              <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                {invoice.customerName} · Outstanding Balance: ₹{invoice.balanceDue.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {payError && <div role="alert" style={{ padding: '8px 10px', borderRadius: '6px', background: '#fef2f2', color: '#991b1b', fontSize: '12px', fontWeight: 600 }}>{payError}</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div><label className="form-label">Collection Amount (₹) *</label><input required type="number" min={1} max={invoice.balanceDue} step="any" className="form-input tabular-nums" value={amount} onChange={e => setAmount(Number(e.target.value))} /></div>
            <div><label className="form-label">TDS Deducted by Client (₹)</label><input type="number" min={0} max={invoice.balanceDue} step="any" className="form-input tabular-nums" value={tdsDeducted} onChange={e => setTdsDeducted(Number(e.target.value))} /></div>
            <div><label className="form-label">Receipt Date *</label><CrmDatePicker required align="end" aria-label="Receipt Date" value={paymentDate} onChange={setPaymentDate} /></div>
            <div>
              <label className="form-label">Payment Mode *</label>
              <select className="form-select" value={paymentMode} onChange={e => setPaymentMode(e.target.value as any)}>
                <option value="NEFT">NEFT</option><option value="RTGS">RTGS</option><option value="UPI">UPI</option><option value="Cheque">Cheque</option><option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>
          <div><label className="form-label">UTR / Reference *</label><input required className="form-input" value={transactionRef} onChange={e => setTransactionRef(e.target.value)} /></div>
          <div><label className="form-label">Notes</label><input className="form-input" value={notes} onChange={e => setNotes(e.target.value)} /></div>

          {invoice.paymentHistory && invoice.paymentHistory.length > 0 && (
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '8px', fontSize: '11px' }}>
              <strong>Previous Collections:</strong>
              {invoice.paymentHistory.map(p => (
                <div key={p.id} style={{ color: '#475569' }}>• {p.paymentDate}: ₹{p.amount.toLocaleString('en-IN')}{p.tdsDeducted ? ` (+ ₹${p.tdsDeducted.toLocaleString('en-IN')} TDS)` : ''} ({p.paymentMode} / {p.transactionRef})</div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-lime">Save Customer Receipt</button>
        </div>
      </form>
    </NativeModalDialog>
  );
};
