import React, { useState, useEffect } from 'react';
import {
  FileCheck2,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FolderKanban,
  Wallet,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { FileUploadDropzone } from './FileUploadDropzone';
import { AttachedFileMeta } from './FileAttachmentPicker';
import {
  BusinessVertical,
  CustomerPOLineItem,
  NavigationTab,
  Quotation,
} from '../types';
import { industrialStore } from '../services/store';
import {
  comparePoItemsWithQuotation,
  extractCustomerPoFromFile,
} from '../services/documentExtractor';

interface CustomerPoInitiationModalProps {
  open: boolean;
  quotation: Quotation | null;
  onClose: () => void;
  onInitiated: (projectCode: string, navigateTo?: NavigationTab, subTab?: string) => void;
}

export const CustomerPoInitiationModal: React.FC<CustomerPoInitiationModalProps> = ({
  open,
  quotation,
  onClose,
  onInitiated,
}) => {
  const customers = industrialStore.getCustomers();
  const users = industrialStore.getUsers();
  const [poFile, setPoFile] = useState<AttachedFileMeta | null>(null);
  const [extracting, setExtracting] = useState(false);

  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryDeadline, setDeliveryDeadline] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [projectName, setProjectName] = useState('');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [owner, setOwner] = useState('Naresh G. (Project Manager)');
  const [poItems, setPoItems] = useState<CustomerPOLineItem[]>([]);
  const [targetBudget, setTargetBudget] = useState(0);
  const [differenceFlags, setDifferenceFlags] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [initiatedProjectCode, setInitiatedProjectCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !quotation) return;
    setPoFile(null);
    setInitiatedProjectCode(null);
    setErrors([]);
    setPoNumber('');
    const today = new Date().toISOString().split('T')[0];
    setPoDate(today);
    const estEnd = new Date(Date.now() + (quotation.deliveryWeeks || 6) * 7 * 86400000).toISOString().split('T')[0];
    setDeliveryDeadline(estEnd);
    setPaymentTerms(quotation.paymentTerms || '30% Advance, 60% FAT, 10% Commissioning');
    setVertical(quotation.vertical);
    setProjectName(
      `${quotation.customerName.split(' ')[0]} — ${quotation.items[0]?.description?.slice(0, 42) || quotation.quotationNumber}`
    );
    const pmDefault = users.find(u => u.role === 'Project Manager') || users[0];
    if (pmDefault) setOwner(`${pmDefault.name} (${pmDefault.role})`);

    const seededPoItems: CustomerPOLineItem[] = quotation.items.map((qi, idx) => ({
      id: `cpo-li-${Date.now()}-${idx}`,
      lineNumber: idx + 1,
      description: qi.description,
      specifications: qi.specifications,
      hsnSac: qi.hsnSac || '8466',
      uom: qi.uom,
      qty: qi.qty,
      unitPrice: qi.unitPrice * (1 - (quotation.discountPercent || 0) / 100),
      taxRate: qi.taxRate ?? 18,
      totalAmount: Number((qi.qty * qi.unitPrice * (1 - (quotation.discountPercent || 0) / 100)).toFixed(2)),
      matchedQuoteItemId: qi.id,
      matchStatus: 'Matched',
      varianceNote: 'Matches Quotation',
    }));
    setPoItems(seededPoItems);
    const defaultBudget = quotation.totalCost > 0 ? Math.round(quotation.totalCost) : Math.round(quotation.subtotal * 0.8);
    setTargetBudget(defaultBudget);
    setDifferenceFlags([]);
  }, [open, quotation]);

  if (!quotation) return null;

  const handlePoFileSelected = async (meta: AttachedFileMeta) => {
    setPoFile(meta);
    if (!meta.rawFile) return;
    setExtracting(true);
    try {
      const extracted = await extractCustomerPoFromFile(meta.rawFile, quotation, customers);
      if (extracted.poNumber) setPoNumber(extracted.poNumber);
      if (extracted.poDate) setPoDate(extracted.poDate);
      if (extracted.deliveryDeadline) setDeliveryDeadline(extracted.deliveryDeadline);
      if (extracted.paymentTerms) setPaymentTerms(extracted.paymentTerms);
      if (extracted.items && extracted.items.length > 0) {
        const comp = comparePoItemsWithQuotation(extracted.items, quotation.items);
        setPoItems(comp.items);
        setDifferenceFlags(Array.from(new Set([...extracted.differenceFlags, ...comp.differenceFlags])));
        const poNet = comp.items.reduce((s, i) => s + i.totalAmount, 0);
        if (poNet > 0) setTargetBudget(Math.round(poNet * 0.8));
      } else {
        setDifferenceFlags(extracted.differenceFlags);
      }
      setErrors([]);
    } finally {
      setExtracting(false);
    }
  };

  const updatePoItem = (idx: number, field: keyof CustomerPOLineItem, val: string | number) => {
    setPoItems(prev => {
      const next = [...prev];
      const row = { ...next[idx], [field]: val };
      row.totalAmount = Number(((Number(row.qty) || 0) * (Number(row.unitPrice) || 0)).toFixed(2));
      next[idx] = row;
      const comp = comparePoItemsWithQuotation(next, quotation.items);
      setDifferenceFlags(comp.differenceFlags);
      return comp.items;
    });
  };

  const addPoItem = () => {
    setPoItems(prev => {
      const next: CustomerPOLineItem[] = [
        ...prev,
        {
          id: `cpo-li-${Date.now()}-${prev.length}`,
          lineNumber: prev.length + 1,
          description: '',
          specifications: '',
          hsnSac: '8466',
          uom: 'Nos',
          qty: 1,
          unitPrice: 0,
          taxRate: 18,
          totalAmount: 0,
          matchStatus: 'Added in PO',
          varianceNote: 'Added directly on Customer PO',
        },
      ];
      const comp = comparePoItemsWithQuotation(next, quotation.items);
      setDifferenceFlags(comp.differenceFlags);
      return comp.items;
    });
  };

  const removePoItem = (idx: number) => {
    if (poItems.length <= 1) return;
    setPoItems(prev => {
      const next = prev.filter((_, i) => i !== idx);
      const comp = comparePoItemsWithQuotation(next, quotation.items);
      setDifferenceFlags(comp.differenceFlags);
      return comp.items;
    });
  };

  const poSubtotal = poItems.reduce((s, it) => s + (Number(it.totalAmount) || 0), 0);
  const poTax = poItems.reduce((s, it) => s + (Number(it.totalAmount) || 0) * ((it.taxRate ?? 18) / 100), 0);
  const poGrandTotal = poSubtotal + poTax;

  const handleInitiateProject = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: string[] = [];
    if (!poFile) errs.push('Uploading the confirmed Customer Purchase Order (PO) PDF / file is mandatory.');
    if (!poNumber.trim()) errs.push('Confirmed Customer PO Number is required.');
    if (!projectName.trim()) errs.push('Project Title is required.');
    if (poItems.filter(it => it.description.trim()).length === 0) {
      errs.push('At least one contractual PO line item is required.');
    }
    if (targetBudget <= 0) errs.push('Initial Internal Budget baseline must be greater than ₹0.');

    if (errs.length > 0) {
      setErrors(errs);
      return;
    }

    const weeksEst = Math.max(
      1,
      Math.ceil((new Date(deliveryDeadline).getTime() - new Date(poDate).getTime()) / (7 * 86400000)) || quotation.deliveryWeeks || 6
    );

    const createdProject = industrialStore.convertPOToProject({
      poNumber: poNumber.trim(),
      quotationId: quotation.id,
      quotationNumber: quotation.versionCode || quotation.quotationNumber,
      customerName: quotation.customerName,
      contactPerson: quotation.contactPerson,
      customerGstin: quotation.customerGstin,
      customerAddress: quotation.customerAddress,
      vertical,
      projectName: projectName.trim(),
      budgetApproved: Number(targetBudget),
      owner,
      targetWeeks: weeksEst,
      leadId: quotation.leadId,
      poValue: poGrandTotal,
      startDate: poDate,
      targetDate: deliveryDeadline,
      poItems: poItems.filter(it => it.description.trim()),
      poFileRef: poFile?.name,
      poFileData: poFile?.dataUrl,
      poFileType: poFile?.type,
    });

    setInitiatedProjectCode(createdProject.code);
    onInitiated(createdProject.code);
  };

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="po-init-title"
      style={{ maxWidth: '940px', width: '96vw', padding: 0 }}
    >
      {initiatedProjectCode ? (
        <div style={{ padding: '28px 26px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center' }}>
          <div style={{ width: '54px', height: '54px', borderRadius: '50%', background: '#dcfce7', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CheckCircle2 size={28} />
          </div>
          <div>
            <h2 id="po-init-title" style={{ margin: '0 0 6px', fontSize: '20px', color: '#0f172a' }}>
              Project Initiated: <span className="tabular-nums" style={{ color: '#059669' }}>{initiatedProjectCode}</span>
            </h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#475569', maxWidth: '580px' }}>
              Confirmed Customer PO <strong>{poNumber}</strong> (₹{poGrandTotal.toLocaleString('en-IN')}) is permanently linked to Quotation{' '}
              <strong>{quotation.versionCode || quotation.quotationNumber}</strong>. Both Planning & Finance modules are now unlocked and synchronized.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '6px' }}>
            <button
              type="button"
              className="btn-lime"
              onClick={() => {
                const code = initiatedProjectCode;
                onClose();
                onInitiated(code, 'projects', 'cockpit');
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <FolderKanban size={15} />
              <span>Open Checklist & PO-Line Budgeting (Planning)</span>
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                const code = initiatedProjectCode;
                onClose();
                onInitiated(code, 'finance', 'invoices');
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <Wallet size={15} />
              <span>Open Finance & Issue Proforma / Tax Invoice</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleInitiateProject} noValidate style={{ display: 'flex', flexDirection: 'column', maxHeight: '92vh' }}>
          <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FileCheck2 size={20} color="#059669" />
              <div>
                <h2 id="po-init-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
                  Upload Customer PO & Initiate Project ({quotation.versionCode || quotation.quotationNumber})
                </h2>
                <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Extracts final contractual PO line items (differences vs quotation are tracked without forcing a match) and generates unique Project ID.
                </p>
              </div>
            </div>
            <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close PO initiation dialog">✕</button>
          </div>

          <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label className="form-label">1. Upload Customer Purchase Order (PO PDF / Excel / Word / CSV / Image) *</label>
              <FileUploadDropzone
                value={poFile}
                onFileSelected={handlePoFileSelected}
                onClear={() => setPoFile(null)}
                title="Drop confirmed Customer PO PDF or document to auto-extract contractual scope"
                accept=".pdf,.xlsx,.xls,.csv,.docx,.doc,.txt,.png,.jpg,.jpeg"
              />
              {extracting && <div style={{ fontSize: '11.5px', color: '#059669', marginTop: '4px' }}>Extracting contractual PO items & comparing with quotation...</div>}
            </div>

            {errors.length > 0 && (
              <div role="status" aria-live="polite" style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '12px' }}>
                {errors.map((err, i) => <div key={i}>• {err}</div>)}
              </div>
            )}

            {differenceFlags.length > 0 && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '12px', color: '#92400e' }}>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <AlertCircle size={14} />
                  <span>PO vs Quotation Differences Detected (PO contractual terms preserved without forced match):</span>
                </div>
                <ul style={{ margin: 0, paddingLeft: '18px' }}>
                  {differenceFlags.map((flag, i) => <li key={i}>{flag}</li>)}
                </ul>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
              <div>
                <label htmlFor="po-num" className="form-label">Confirmed Customer PO Number *</label>
                <input id="po-num" className="form-input" value={poNumber} onChange={e => setPoNumber(e.target.value)} placeholder="e.g. PO/BHEL/2026/882" />
              </div>
              <div>
                <label htmlFor="po-date" className="form-label">PO Date</label>
                <CrmDatePicker id="po-date" value={poDate} onChange={setPoDate} />
              </div>
              <div>
                <label htmlFor="po-deliv" className="form-label">Contractual Delivery Deadline</label>
                <CrmDatePicker id="po-deliv" value={deliveryDeadline} onChange={setDeliveryDeadline} />
              </div>
              <div>
                <label htmlFor="po-proj" className="form-label">Project Title *</label>
                <input id="po-proj" className="form-input" value={projectName} onChange={e => setProjectName(e.target.value)} />
              </div>
              <div>
                <label htmlFor="po-vert" className="form-label">Business Vertical</label>
                <select id="po-vert" className="form-select" value={vertical} onChange={e => setVertical(e.target.value as BusinessVertical)}>
                  <option value="Fabrication">Fabrication</option>
                  <option value="Machine Shop">Machine Shop</option>
                  <option value="Civil Construction">Civil Construction</option>
                  <option value="Machine Repair & Selling">Machine Repair & Selling</option>
                </select>
              </div>
              <div>
                <label htmlFor="po-owner" className="form-label">Responsible Project Manager</label>
                <select id="po-owner" className="form-select" value={owner} onChange={e => setOwner(e.target.value)}>
                  {users.map(u => {
                    const label = `${u.name} (${u.role})`;
                    return <option key={u.id} value={label}>{label}</option>;
                  })}
                </select>
              </div>
              <div>
                <label htmlFor="po-budget" className="form-label">Initial Target Budget (₹) *</label>
                <input id="po-budget" className="form-input tabular-nums" type="number" min={1} value={targetBudget} onChange={e => setTargetBudget(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="po-payterms" className="form-label">PO Payment Terms</label>
                <input id="po-payterms" className="form-input" value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
                  Final Contractual PO Line Items ({poItems.length}) — Editable Contractual Baseline
                </span>
                <button type="button" className="btn-ghost" onClick={addPoItem} style={{ fontSize: '11.5px', padding: '4px 10px' }}>
                  <Plus size={13} /> Add PO Line Item
                </button>
              </div>

              <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Contractual PO Line Items">
                <table className="data-table" style={{ fontSize: '11.5px' }}>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">PO Description & Specs</th>
                      <th scope="col" style={{ width: '70px' }}>Qty</th>
                      <th scope="col" style={{ width: '70px' }}>UOM</th>
                      <th scope="col" style={{ width: '110px' }}>Contract Rate (₹)</th>
                      <th scope="col" style={{ width: '64px' }}>GST %</th>
                      <th scope="col" style={{ width: '115px', textAlign: 'right' }}>Contract Total</th>
                      <th scope="col" style={{ width: '140px' }}>Quote Variance</th>
                      <th scope="col" style={{ width: '36px' }} aria-label="Delete"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {poItems.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="tabular-nums">{idx + 1}</td>
                        <td>
                          <input className="form-input" style={{ padding: '4px 6px', fontSize: '11.5px', marginBottom: '3px' }} value={it.description} onChange={e => updatePoItem(idx, 'description', e.target.value)} />
                          <input className="form-input" style={{ padding: '3px 6px', fontSize: '10.5px' }} value={it.specifications || ''} onChange={e => updatePoItem(idx, 'specifications', e.target.value)} placeholder="Contract specs" />
                        </td>
                        <td><input type="number" step="any" min={0.01} className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={it.qty} onChange={e => updatePoItem(idx, 'qty', Number(e.target.value))} /></td>
                        <td><input className="form-input" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={it.uom} onChange={e => updatePoItem(idx, 'uom', e.target.value)} /></td>
                        <td><input type="number" min={0} className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={it.unitPrice} onChange={e => updatePoItem(idx, 'unitPrice', Number(e.target.value))} /></td>
                        <td><input type="number" min={0} max={28} className="form-input tabular-nums" style={{ padding: '4px 6px', fontSize: '11.5px' }} value={it.taxRate ?? 18} onChange={e => updatePoItem(idx, 'taxRate', Number(e.target.value))} /></td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700 }}>₹{it.totalAmount.toLocaleString('en-IN')}</td>
                        <td style={{ fontSize: '10.5px', color: it.varianceNote && it.varianceNote !== 'Matches Quotation' ? '#b45309' : '#059669' }}>
                          {it.varianceNote || 'Contractual'}
                        </td>
                        <td>
                          <button type="button" onClick={() => removePoItem(idx)} disabled={poItems.length <= 1} style={{ background: 'none', border: 'none', cursor: 'pointer', color: poItems.length <= 1 ? '#cbd5e1' : '#dc2626' }}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '20px', marginTop: '8px', fontSize: '12px' }} className="tabular-nums">
                <span>Contract Basic: <strong>₹{poSubtotal.toLocaleString('en-IN')}</strong></span>
                <span>GST: <strong>₹{poTax.toLocaleString('en-IN')}</strong></span>
                <span style={{ color: '#059669' }}>Confirmed PO Value: <strong>₹{poGrandTotal.toLocaleString('en-IN')}</strong></span>
              </div>
            </div>
          </div>

          <div className="modal-footer" style={{ padding: '12px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-lime" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Confirm PO & Initiate Project ID</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </form>
      )}
    </NativeModalDialog>
  );
};
