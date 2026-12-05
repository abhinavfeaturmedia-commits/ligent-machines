import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  History,
  Mail,
  MessageCircle,
  Download,
  Copy,
  FileText,
  ArrowRight,
  Edit3,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import {
  BusinessVertical,
  Lead,
  Quotation,
  QuotationLineItem,
} from '../types';
import { industrialStore } from '../services/store';

export interface EditableQuotationModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'revise';
  existingQuote?: Quotation | null;
  initialLead?: Lead | null;
  initialItems?: QuotationLineItem[];
  initialPaymentTerms?: string;
  onClose: () => void;
  onSaved: (savedQuote: Quotation, openShareAfter?: boolean) => void;
}

const makeBlankRow = (idx: number): QuotationLineItem => ({
  id: `q-li-${Date.now()}-${idx}`,
  description: '',
  specifications: '',
  hsnSac: '8466',
  uom: 'Nos',
  qty: 1,
  unitCost: 0,
  unitPrice: 0,
  totalCost: 0,
  totalPrice: 0,
  marginPercent: 0,
  taxRate: 18,
});

export const EditableQuotationModal: React.FC<EditableQuotationModalProps> = ({
  open,
  mode,
  existingQuote,
  initialLead,
  initialItems,
  initialPaymentTerms,
  onClose,
  onSaved,
}) => {
  const sysSettings = industrialStore.getSystemSettings();
  const marginFloor = sysSettings.marginFloor ?? 20;
  const maxDiscountAllowed = sysSettings.maxDiscountWithoutApproval ?? 10;

  const [leadId, setLeadId] = useState<string | undefined>(undefined);
  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [leadTimeWeeks, setLeadTimeWeeks] = useState(6);
  const [validityDays, setValidityDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState('30% Advance with PO, 60% against FAT, 10% on Delivery');
  const [termsAndConditions, setTermsAndConditions] = useState(
    'GST 18% extra at actuals. Ex-works Peenya Bangalore unless specified. Inspection & test certificates included.'
  );
  const [discountPercent, setDiscountPercent] = useState(0);
  const [revisionReason, setRevisionReason] = useState('');
  const [items, setItems] = useState<QuotationLineItem[]>([makeBlankRow(0)]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setSubmitAttempted(false);

    if ((mode === 'edit' || mode === 'revise') && existingQuote) {
      setLeadId(existingQuote.leadId);
      setCustomerName(existingQuote.customerName || '');
      setContactPerson(existingQuote.contactPerson || '');
      setCustomerEmail(existingQuote.customerEmail || '');
      setCustomerPhone(existingQuote.customerPhone || '');
      setCustomerGstin(existingQuote.customerGstin || '');
      setCustomerAddress(existingQuote.customerAddress || '');
      setVertical(existingQuote.vertical || 'Fabrication');
      setLeadTimeWeeks(existingQuote.deliveryWeeks || 6);
      setValidityDays(existingQuote.validityDays || 30);
      setPaymentTerms(existingQuote.paymentTerms || 'Net 30 Days');
      setTermsAndConditions(existingQuote.termsAndConditions || 'GST 18% extra. Ex-works Peenya Bangalore.');
      setDiscountPercent(existingQuote.discountPercent || 0);
      setRevisionReason('');
      setItems(
        existingQuote.items && existingQuote.items.length > 0
          ? existingQuote.items.map(it => ({ ...it }))
          : [makeBlankRow(0)]
      );
      return;
    }

    if (initialLead) {
      setLeadId(initialLead.id);
      setCustomerName(initialLead.companyName || '');
      setContactPerson(initialLead.contactPerson || '');
      setCustomerEmail(initialLead.email || '');
      setCustomerPhone(initialLead.phone || '');
      setCustomerGstin(initialLead.customerGstin || '');
      setCustomerAddress(initialLead.customerAddress || initialLead.location || '');
      setVertical(initialLead.vertical || 'Fabrication');
      setPaymentTerms(initialPaymentTerms || '30% Advance with PO, 60% against Dispatch, 10% Commissioning');
      const seeded =
        initialItems && initialItems.length > 0
          ? initialItems
          : initialLead.rfqLineItems && initialLead.rfqLineItems.length > 0
            ? initialLead.rfqLineItems
            : [
                {
                  ...makeBlankRow(0),
                  description: initialLead.rfqTitle || initialLead.notes || '',
                  specifications: initialLead.technicalScope || '',
                  unitPrice: initialLead.estimatedValue || 0,
                  totalPrice: initialLead.estimatedValue || 0,
                },
              ];
      setItems(seeded.map(it => ({ ...it })));
    } else {
      setLeadId(undefined);
      setCustomerName('');
      setContactPerson('');
      setCustomerEmail('');
      setCustomerPhone('');
      setCustomerGstin('');
      setCustomerAddress('');
      setVertical('Fabrication');
      setDiscountPercent(0);
      setItems([makeBlankRow(0)]);
    }
  }, [open, mode, existingQuote, initialLead, initialItems, initialPaymentTerms]);

  const updateRow = (idx: number, field: keyof QuotationLineItem, value: string | number) => {
    setItems(prev => {
      const next = [...prev];
      const row = { ...next[idx], [field]: value };
      const qty = Number(row.qty) || 0;
      const unitCost = Number(row.unitCost) || 0;
      const unitPrice = Number(row.unitPrice) || 0;
      row.totalCost = qty * unitCost;
      row.totalPrice = qty * unitPrice;
      row.marginPercent = row.totalPrice > 0 ? ((row.totalPrice - row.totalCost) / row.totalPrice) * 100 : 0;
      next[idx] = row;
      return next;
    });
  };

  const addRow = () => setItems(prev => [...prev, makeBlankRow(prev.length)]);
  const removeRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const grossSubtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  const totalCost = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  const discountedSubtotal = grossSubtotal * (1 - discountPercent / 100);
  const gstAmount = items.reduce((s, it) => {
    const lineNet = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0) * (1 - discountPercent / 100);
    return s + lineNet * ((it.taxRate ?? 18) / 100);
  }, 0);
  const grandTotal = discountedSubtotal + gstAmount;
  const grossMarginPct = discountedSubtotal > 0 ? ((discountedSubtotal - totalCost) / discountedSubtotal) * 100 : 0;
  const needsCommercialApproval = grossMarginPct < marginFloor || discountPercent > maxDiscountAllowed;

  const isRowCostingComplete = (it: QuotationLineItem) =>
    Boolean(it.description.trim()) && Number(it.qty) > 0 && Number(it.unitCost) > 0 && Number(it.unitPrice) > 0;

  const allRowsCosted = items.length > 0 && items.every(isRowCostingComplete);

  const handleSave = (proceedToNextStage: boolean, openShareAfter = false) => {
    setSubmitAttempted(true);
    const errs: string[] = [];
    if (!customerName.trim()) errs.push('Customer Company Name is required.');
    if (!contactPerson.trim()) errs.push('Contact Person is required.');
    if (items.filter(it => it.description.trim()).length === 0) {
      errs.push('At least one quotation line item is required.');
    }
    if (proceedToNextStage && !allRowsCosted) {
      errs.push(
        'Compulsory Costing Gate: Every line item must have Qty > 0, Internal Unit Cost > ₹0, and Selling Unit Rate > ₹0 before advancing to the next stage.'
      );
    }
    if (mode === 'revise' && !revisionReason.trim()) {
      errs.push('Please enter a Revision Reason describing what the customer requested.');
    }

    if (errs.length > 0) {
      setErrors(errs);
      return;
    }

    const cleanItems: QuotationLineItem[] = items
      .filter(it => it.description.trim())
      .map(it => {
        const qty = Number(it.qty) || 0;
        const unitCost = Number(it.unitCost) || 0;
        const unitPrice = Number(it.unitPrice) || 0;
        const totalC = qty * unitCost;
        const totalP = qty * unitPrice;
        return {
          ...it,
          qty,
          unitCost,
          unitPrice,
          totalCost: totalC,
          totalPrice: totalP,
          marginPercent: totalP > 0 ? ((totalP - totalC) / totalP) * 100 : 0,
        };
      });

    if (mode === 'create') {
      const created = industrialStore.createQuotation({
        leadId,
        customerName: customerName.trim(),
        contactPerson: contactPerson.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim(),
        customerAddress: customerAddress.trim(),
        vertical,
        items: cleanItems,
        subtotal: discountedSubtotal,
        discountPercent,
        taxAmount: gstAmount,
        totalAmount: grandTotal,
        totalCost,
        grossMarginPercent: grossMarginPct,
        requiresCommercialApproval: proceedToNextStage && needsCommercialApproval,
        status: !proceedToNextStage ? 'Draft' : needsCommercialApproval ? 'Pending Approval' : 'Sent',
        date: new Date().toISOString().split('T')[0],
        validityDays,
        deliveryWeeks: leadTimeWeeks,
        paymentTerms: paymentTerms.trim(),
        termsAndConditions: termsAndConditions.trim(),
        costingVerified: allRowsCosted,
      });
      onSaved(created, openShareAfter);
      onClose();
      return;
    }

    if (mode === 'edit' && existingQuote) {
      const res = industrialStore.updateQuotation(
        existingQuote.id,
        {
          customerName: customerName.trim(),
          contactPerson: contactPerson.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          customerGstin: customerGstin.trim(),
          customerAddress: customerAddress.trim(),
          vertical,
          items: cleanItems,
          discountPercent,
          deliveryWeeks: leadTimeWeeks,
          validityDays,
          paymentTerms: paymentTerms.trim(),
          termsAndConditions: termsAndConditions.trim(),
        },
        proceedToNextStage
      );
      if (!res.success || !res.quotation) {
        setErrors([res.message]);
        return;
      }
      onSaved(res.quotation, openShareAfter);
      onClose();
      return;
    }

    if (mode === 'revise' && existingQuote) {
      const revised = industrialStore.createQuotationRevision(
        existingQuote.id,
        {
          customerName: customerName.trim(),
          contactPerson: contactPerson.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          customerGstin: customerGstin.trim(),
          customerAddress: customerAddress.trim(),
          vertical,
          items: cleanItems,
          discountPercent,
          deliveryWeeks: leadTimeWeeks,
          validityDays,
          paymentTerms: paymentTerms.trim(),
          termsAndConditions: termsAndConditions.trim(),
          subtotal: discountedSubtotal,
          taxAmount: gstAmount,
          totalAmount: grandTotal,
          totalCost,
          grossMarginPercent: grossMarginPct,
        },
        revisionReason.trim()
      );
      if (!revised) {
        setErrors(['Failed to create non-overwriting revision.']);
        return;
      }
      if (proceedToNextStage && allRowsCosted && revised.status === 'Draft') {
        const progressed = industrialStore.updateQuotation(revised.id, {}, true);
        if (progressed.quotation) {
          onSaved(progressed.quotation, openShareAfter);
          onClose();
          return;
        }
      }
      onSaved(revised, openShareAfter);
      onClose();
    }
  };

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="editable-quote-title"
      style={{ maxWidth: '1040px', width: '96vw', padding: 0 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '92vh' }}>
        <div
          className="modal-header"
          style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)', background: '#fff' }}
        >
          <div>
            <h2 id="editable-quote-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
              {mode === 'create'
                ? 'Prepare Commercial Quotation'
                : mode === 'revise'
                  ? `Create Non-Overwriting Revision (${existingQuote?.versionCode || existingQuote?.quotationNumber} → R${(existingQuote?.revisionNumber || 1) + 1})`
                  : `Edit Quotation (${existingQuote?.versionCode || existingQuote?.quotationNumber})`}
            </h2>
            <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {mode === 'revise'
                ? 'Saves a new sub-version (-R2, -R3) while keeping every earlier revision in permanent audit history.'
                : 'Sequential Quotation Serial Number is generated automatically on save. Costing for all items is mandatory before proceeding.'}
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close quotation editor">
            ✕
          </button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {errors.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '12px',
              }}
            >
              {errors.map((e, i) => (
                <div key={i}>• {e}</div>
              ))}
            </div>
          )}

          {mode === 'revise' && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '12px', borderRadius: '10px' }}>
              <label htmlFor="quote-rev-reason" className="form-label" style={{ color: '#92400e' }}>
                Revision Change Summary * (What modifications did the customer request?)
              </label>
              <input
                id="quote-rev-reason"
                className="form-input"
                type="text"
                aria-invalid={submitAttempted && !revisionReason.trim() ? 'true' : 'false'}
                value={revisionReason}
                onChange={e => setRevisionReason(e.target.value)}
                placeholder="e.g. Customer updated quantity from 2 to 3 sets and requested 4-week express delivery"
              />
            </div>
          )}

          {/* Customer & Terms */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
            <div>
              <label htmlFor="qt-cust" className="form-label">Customer Company *</label>
              <input
                id="qt-cust"
                className="form-input"
                aria-invalid={submitAttempted && !customerName.trim() ? 'true' : 'false'}
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="qt-contact" className="form-label">Contact Person *</label>
              <input
                id="qt-contact"
                className="form-input"
                aria-invalid={submitAttempted && !contactPerson.trim() ? 'true' : 'false'}
                value={contactPerson}
                onChange={e => setContactPerson(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="qt-email" className="form-label">Customer Email</label>
              <input id="qt-email" className="form-input" type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} />
            </div>
            <div>
              <label htmlFor="qt-phone" className="form-label">WhatsApp / Phone</label>
              <input id="qt-phone" className="form-input" type="tel" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="qt-vertical" className="form-label">Business Vertical</label>
              <select id="qt-vertical" className="form-select" value={vertical} onChange={e => setVertical(e.target.value as BusinessVertical)}>
                <option value="Fabrication">Fabrication</option>
                <option value="Machine Shop">Machine Shop</option>
                <option value="Civil Construction">Civil Construction</option>
                <option value="Machine Repair & Selling">Machine Repair & Selling</option>
              </select>
            </div>
            <div>
              <label htmlFor="qt-gstin" className="form-label">Customer GSTIN</label>
              <input id="qt-gstin" className="form-input" value={customerGstin} onChange={e => setCustomerGstin(e.target.value.toUpperCase())} />
            </div>
            <div>
              <label htmlFor="qt-weeks" className="form-label">Lead Time (Weeks)</label>
              <input id="qt-weeks" className="form-input tabular-nums" type="number" min={1} value={leadTimeWeeks} onChange={e => setLeadTimeWeeks(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="qt-disc" className="form-label">Commercial Discount (%)</label>
              <input id="qt-disc" className="form-input tabular-nums" type="number" min={0} max={50} step={0.5} value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label htmlFor="qt-payterms" className="form-label">Payment Terms</label>
              <input id="qt-payterms" className="form-input" value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} />
            </div>
            <div>
              <label htmlFor="qt-terms" className="form-label">Commercial Terms & Conditions</label>
              <input id="qt-terms" className="form-input" value={termsAndConditions} onChange={e => setTermsAndConditions(e.target.value)} />
            </div>
          </div>

          {/* Editable Costing & Pricing Line Items Table */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>Bill of Quantities & Compulsory Costing Matrix</span>
                <span
                  style={{
                    fontSize: '10.5px',
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    background: allRowsCosted ? '#dcfce7' : '#fef3c7',
                    color: allRowsCosted ? '#166534' : '#92400e',
                  }}
                >
                  {allRowsCosted ? '✓ All Items Costed' : 'Costing Pending on Some Items'}
                </span>
              </div>
              <button type="button" className="btn-ghost" onClick={addRow} style={{ fontSize: '11.5px', padding: '4px 10px' }}>
                <Plus size={13} />
                <span>Add Line Item</span>
              </button>
            </div>

            <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Quotation Costing Table">
              <table className="data-table" style={{ fontSize: '11.5px' }}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Item Description & Specs</th>
                    <th scope="col" style={{ width: '75px' }}>HSN/SAC</th>
                    <th scope="col" style={{ width: '68px' }}>Qty *</th>
                    <th scope="col" style={{ width: '68px' }}>UOM</th>
                    <th scope="col" style={{ width: '110px' }}>Unit Cost (₹) *</th>
                    <th scope="col" style={{ width: '110px' }}>Selling Rate (₹) *</th>
                    <th scope="col" style={{ width: '60px' }}>GST %</th>
                    <th scope="col" style={{ width: '110px', textAlign: 'right' }}>Line Total</th>
                    <th scope="col" style={{ width: '36px' }} aria-label="Remove"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const rowCostOk = isRowCostingComplete(it);
                    return (
                      <tr key={it.id} style={{ background: !rowCostOk && submitAttempted ? '#fef2f2' : undefined }}>
                        <td className="tabular-nums">{idx + 1}</td>
                        <td>
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '4px 6px', fontSize: '11.5px', marginBottom: '3px' }}
                            value={it.description}
                            onChange={e => updateRow(idx, 'description', e.target.value)}
                            placeholder="Description *"
                            aria-label={`Item ${idx + 1} Description`}
                          />
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '3px 6px', fontSize: '10.5px', color: '#475569' }}
                            value={it.specifications || ''}
                            onChange={e => updateRow(idx, 'specifications', e.target.value)}
                            placeholder="Specs / Drawing Ref / Tolerance"
                            aria-label={`Item ${idx + 1} Specs`}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '4px 6px', fontSize: '11.5px' }}
                            value={it.hsnSac || ''}
                            onChange={e => updateRow(idx, 'hsnSac', e.target.value)}
                            aria-label={`Item ${idx + 1} HSN`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0.01}
                            step="any"
                            className="form-input tabular-nums"
                            aria-invalid={submitAttempted && Number(it.qty) <= 0 ? 'true' : 'false'}
                            style={{ padding: '4px 6px', fontSize: '11.5px' }}
                            value={it.qty}
                            onChange={e => updateRow(idx, 'qty', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Qty`}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '4px 6px', fontSize: '11.5px' }}
                            value={it.uom}
                            onChange={e => updateRow(idx, 'uom', e.target.value)}
                            aria-label={`Item ${idx + 1} UOM`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            className="form-input tabular-nums"
                            aria-invalid={submitAttempted && Number(it.unitCost) <= 0 ? 'true' : 'false'}
                            style={{ padding: '4px 6px', fontSize: '11.5px', borderColor: Number(it.unitCost) <= 0 ? '#f59e0b' : undefined }}
                            value={it.unitCost}
                            onChange={e => updateRow(idx, 'unitCost', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Internal Unit Cost`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            className="form-input tabular-nums"
                            aria-invalid={submitAttempted && Number(it.unitPrice) <= 0 ? 'true' : 'false'}
                            style={{ padding: '4px 6px', fontSize: '11.5px', borderColor: Number(it.unitPrice) <= 0 ? '#f59e0b' : undefined }}
                            value={it.unitPrice}
                            onChange={e => updateRow(idx, 'unitPrice', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Selling Unit Price`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={28}
                            className="form-input tabular-nums"
                            style={{ padding: '4px 6px', fontSize: '11.5px' }}
                            value={it.taxRate ?? 18}
                            onChange={e => updateRow(idx, 'taxRate', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} GST Percent`}
                          />
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>
                          ₹{((Number(it.qty) || 0) * (Number(it.unitPrice) || 0)).toLocaleString('en-IN')}
                          <div style={{ fontSize: '10px', color: (it.marginPercent || 0) >= marginFloor ? '#059669' : '#d97706' }}>
                            Margin {((Number(it.unitPrice) || 0) > 0 ? (((Number(it.unitPrice) - Number(it.unitCost)) / Number(it.unitPrice)) * 100) : 0).toFixed(1)}%
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            disabled={items.length <= 1}
                            aria-label={`Delete item ${idx + 1}`}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: items.length <= 1 ? '#cbd5e1' : '#dc2626' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary Financial Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '12px 14px',
            }}
          >
            <div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>Internal Baseline Cost</div>
              <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                ₹{totalCost.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>Net Basic Value (After {discountPercent}% Disc.)</div>
              <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                ₹{discountedSubtotal.toLocaleString('en-IN')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>Estimated Gross Margin</div>
              <div
                className="tabular-nums"
                style={{ fontSize: '15px', fontWeight: 700, color: grossMarginPct >= marginFloor ? '#059669' : '#d97706' }}
              >
                {grossMarginPct.toFixed(1)}% {grossMarginPct < marginFloor ? `(Floor ${marginFloor}%)` : '✓ Healthy'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '10.5px', color: '#64748b' }}>Grand Total (Incl. GST)</div>
              <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: '#059669' }}>
                ₹{grandTotal.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {needsCommercialApproval && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                fontSize: '11.5px',
                color: '#92400e',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <AlertTriangle size={15} color="#d97706" />
              <span>
                Margin is below {marginFloor}% or discount exceeds {maxDiscountAllowed}%. Saving & Proceeding will route this quote to the Director for commercial approval.
              </span>
            </div>
          )}
        </div>

        <div
          className="modal-footer"
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            background: '#fff',
          }}
        >
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-secondary" onClick={() => handleSave(false, false)}>
              Save Draft
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleSave(true, false)}>
              <CheckCircle2 size={14} />
              <span>Save & Proceed to Next Stage</span>
            </button>
            <button type="button" className="btn-lime" onClick={() => handleSave(true, true)} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Save & Share (Email / WhatsApp)</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </NativeModalDialog>
  );
};

// ============================================================================
// NON-OVERWRITING REVISION HISTORY & DIFF MODAL
// ============================================================================

export const QuotationRevisionHistoryModal: React.FC<{
  open: boolean;
  quotation: Quotation | null;
  onClose: () => void;
  onCreateRevision: (q: Quotation) => void;
  onPrintQuote: (q: Quotation) => void;
  onShareQuote: (q: Quotation) => void;
}> = ({ open, quotation, onClose, onCreateRevision, onPrintQuote, onShareQuote }) => {
  if (!quotation) return null;
  const history = industrialStore.getQuotationVersionHistory(quotation.quotationNumber);

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rev-history-title"
      style={{ maxWidth: '820px', width: '94vw', padding: 0 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
        <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <History size={18} color="#059669" />
            <div>
              <h2 id="rev-history-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
                Quotation Version History: {quotation.baseQuotationNumber || quotation.quotationNumber}
              </h2>
              <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)' }}>
                {quotation.customerName} · {history.length} revision version(s) preserved
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close history modal">✕</button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {history.map((ver, idx) => {
            const prevVer = idx < history.length - 1 ? history[idx + 1] : null;
            const totalDiff = prevVer ? ver.totalAmount - prevVer.totalAmount : 0;
            return (
              <div
                key={ver.id}
                style={{
                  border: ver.isCurrent ? '1.5px solid #059669' : '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px',
                  background: ver.isCurrent ? '#f0fdf4' : '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="tabular-nums" style={{ fontWeight: 800, fontSize: '14px', color: '#0f172a' }}>
                        {ver.versionCode || `${ver.quotationNumber}-R${ver.revisionNumber || 1}`}
                      </span>
                      {ver.isCurrent && (
                        <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px', background: '#059669', color: '#fff' }}>
                          Active Version
                        </span>
                      )}
                      <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '9999px', background: '#f1f5f9', color: '#334155', fontWeight: 600 }}>
                        {ver.status}
                      </span>
                      {prevVer && totalDiff !== 0 && (
                        <span className="tabular-nums" style={{ fontSize: '11px', fontWeight: 600, color: totalDiff > 0 ? '#0369a1' : '#b45309' }}>
                          {totalDiff > 0 ? `+₹${totalDiff.toLocaleString('en-IN')}` : `-₹${Math.abs(totalDiff).toLocaleString('en-IN')}`} vs R{prevVer.revisionNumber}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
                      Date: {ver.date || '—'} · {ver.items.length} item(s) · Discount {ver.discountPercent}% · Margin {ver.grossMarginPercent.toFixed(1)}%
                    </div>
                    {ver.changeNote && (
                      <div style={{ fontSize: '11.5px', color: '#0f172a', marginTop: '4px', fontStyle: 'italic' }}>
                        Change Note: “{ver.changeNote}”
                      </div>
                    )}
                    {ver.communications && ver.communications.length > 0 && (
                      <div style={{ fontSize: '11px', color: '#059669', marginTop: '4px' }}>
                        Shared {ver.communications.length} time(s) ({ver.communications[0].channel} to {ver.communications[0].recipientContact})
                      </div>
                    )}
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div className="tabular-nums" style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                      ₹{ver.totalAmount.toLocaleString('en-IN')}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn-ghost" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => onPrintQuote(ver)}>
                        <FileText size={12} /> Print / PDF
                      </button>
                      <button type="button" className="btn-ghost" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => onShareQuote(ver)}>
                        <Mail size={12} /> Share
                      </button>
                      {ver.isCurrent && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ fontSize: '11px', padding: '4px 10px' }}
                          onClick={() => {
                            onClose();
                            onCreateRevision(ver);
                          }}
                        >
                          <Edit3 size={12} /> + Create Revision (R{(ver.revisionNumber || 1) + 1})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </NativeModalDialog>
  );
};

// ============================================================================
// EMAIL & WHATSAPP SHARE MODAL WITH ATTACHMENT & COMMUNICATION LOGGING
// ============================================================================

export const QuotationShareModal: React.FC<{
  open: boolean;
  quotation: Quotation | null;
  onClose: () => void;
  onShared: () => void;
}> = ({ open, quotation, onClose, onShared }) => {
  const sys = industrialStore.getSystemSettings();
  const [channel, setChannel] = useState<'Email' | 'WhatsApp'>('Email');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!open || !quotation) return;
    const customer = industrialStore
      .getCustomers()
      .find(c => c.companyName.toLowerCase() === quotation.customerName.toLowerCase());
    setRecipientEmail(quotation.customerEmail || customer?.email || '');
    setRecipientPhone(quotation.customerPhone || customer?.phone || '');
    const verLabel = quotation.versionCode || quotation.quotationNumber;
    setSubject(`Commercial Quotation ${verLabel} — ${quotation.customerName} (${sys.companyName})`);
    const lineSummary = quotation.items
      .map(
        (it, i) =>
          `${i + 1}. ${it.description} (${it.qty} ${it.uom}) @ ₹${it.unitPrice.toLocaleString('en-IN')} = ₹${it.totalPrice.toLocaleString('en-IN')}`
      )
      .join('\n');
    setMessageBody(
      `Dear ${quotation.contactPerson},\n\nPlease find our commercial quotation ${verLabel} from ${sys.companyName}:\n\n${lineSummary}\n\nNet Basic Value: ₹${quotation.subtotal.toLocaleString('en-IN')}\nGST Taxes: ₹${quotation.taxAmount.toLocaleString('en-IN')}\nGrand Total: ₹${quotation.totalAmount.toLocaleString('en-IN')}\nLead Time: ${quotation.deliveryWeeks} Weeks | Payment Terms: ${quotation.paymentTerms || 'As agreed'}\n\nWarm regards,\n${industrialStore.getCurrentUser()?.name || 'Commercial Team'}\n${sys.companyName}`
    );
    setFeedback('');
  }, [open, quotation, sys.companyName]);

  if (!quotation) return null;
  const verLabel = quotation.versionCode || quotation.quotationNumber;

  const handleDownloadFormattedQuote = () => {
    const htmlContent = `<!doctype html><html><head><meta charset="utf-8"><title>${verLabel}</title>
<style>body{font-family:Arial,sans-serif;padding:32px;color:#0f172a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}</style></head>
<body><h2>${sys.companyName} — Commercial Quotation ${verLabel}</h2>
<p><strong>GSTIN:</strong> ${sys.companyGstin} | <strong>To:</strong> ${quotation.customerName} (Attn: ${quotation.contactPerson})</p>
<table><thead><tr><th>#</th><th>Description</th><th>Specs</th><th>Qty</th><th>Rate (₹)</th><th>Total (₹)</th></tr></thead><tbody>
${quotation.items.map((it, i) => `<tr><td>${i + 1}</td><td>${it.description}</td><td>${it.specifications || '-'}</td><td>${it.qty} ${it.uom}</td><td>${it.unitPrice.toLocaleString('en-IN')}</td><td>${it.totalPrice.toLocaleString('en-IN')}</td></tr>`).join('')}
</tbody></table>
<h3>Grand Total (Incl. GST): ₹${quotation.totalAmount.toLocaleString('en-IN')}</h3>
<p><strong>Payment Terms:</strong> ${quotation.paymentTerms || 'Net 30 Days'}<br/><strong>Lead Time:</strong> ${quotation.deliveryWeeks} Weeks</p></body></html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${verLabel}_${quotation.customerName.replace(/[^a-zA-Z0-9]+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Formatted quotation document downloaded for attachment.');
  };

  const handleDispatch = (launchExternal: boolean) => {
    const recipientContact = channel === 'Email' ? recipientEmail.trim() : recipientPhone.trim();
    if (!recipientContact) {
      setFeedback(`Please enter customer ${channel === 'Email' ? 'email address' : 'WhatsApp phone number'} before sending.`);
      return;
    }

    industrialStore.logQuotationCommunication(quotation.id, {
      channel,
      recipient: quotation.contactPerson || quotation.customerName,
      recipientContact,
      subject: channel === 'Email' ? subject : `WhatsApp Proposal ${verLabel}`,
      messagePreview: messageBody.slice(0, 180),
      attachments: [`${verLabel}_Quotation.html`],
      quotationVersion: verLabel,
      status: 'Sent',
    });

    if (launchExternal) {
      if (channel === 'Email') {
        const href = `mailto:${encodeURIComponent(recipientContact)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageBody)}`;
        window.open(href, '_blank', 'noopener');
      } else {
        const digits = recipientContact.replace(/[^\d]/g, '');
        const waPhone = digits.length === 10 ? `91${digits}` : digits;
        const href = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(messageBody)}`;
        window.open(href, '_blank', 'noopener');
      }
    }

    onShared();
    setFeedback(`✓ ${channel} dispatch logged in communication trail (${verLabel}).`);
  };

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="quote-share-title"
      style={{ maxWidth: '760px', width: '94vw', padding: 0 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
        <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 id="quote-share-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
              Share Quotation {verLabel} via Email / WhatsApp
            </h2>
            <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {quotation.customerName} · Grand Total ₹{quotation.totalAmount.toLocaleString('en-IN')}
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close share dialog">✕</button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div className="apple-segmented-group" role="tablist" aria-label="Share Channel">
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'Email'}
                className={`apple-segmented-btn ${channel === 'Email' ? 'active' : ''}`}
                onClick={() => setChannel('Email')}
              >
                <Mail size={13} style={{ marginRight: '5px' }} /> Email Proposal
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={channel === 'WhatsApp'}
                className={`apple-segmented-btn ${channel === 'WhatsApp' ? 'active' : ''}`}
                onClick={() => setChannel('WhatsApp')}
              >
                <MessageCircle size={13} style={{ marginRight: '5px' }} /> WhatsApp Proposal
              </button>
            </div>

            <button type="button" className="btn-secondary" onClick={handleDownloadFormattedQuote} style={{ fontSize: '11.5px' }}>
              <Download size={13} /> Download Formatted Attachment (.html)
            </button>
          </div>

          {channel === 'Email' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label htmlFor="share-email" className="form-label">Customer Email *</label>
                <input id="share-email" className="form-input" type="email" value={recipientEmail} onChange={e => setRecipientEmail(e.target.value)} placeholder="client@company.com" />
              </div>
              <div>
                <label htmlFor="share-subj" className="form-label">Email Subject</label>
                <input id="share-subj" className="form-input" value={subject} onChange={e => setSubject(e.target.value)} />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="share-wa" className="form-label">Customer WhatsApp Number *</label>
              <input id="share-wa" className="form-input" type="tel" value={recipientPhone} onChange={e => setRecipientPhone(e.target.value)} placeholder="+91 98XXXXXXXX" />
            </div>
          )}

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label htmlFor="share-msg" className="form-label" style={{ margin: 0 }}>Formatted Message Preview</label>
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11px', padding: '2px 8px' }}
                onClick={() => {
                  navigator.clipboard?.writeText(messageBody);
                  setFeedback('Formatted message copied to clipboard.');
                }}
              >
                <Copy size={12} /> Copy Text
              </button>
            </div>
            <textarea
              id="share-msg"
              className="form-textarea"
              rows={8}
              value={messageBody}
              onChange={e => setMessageBody(e.target.value)}
              style={{ fontSize: '12px', fontFamily: 'inherit' }}
            />
          </div>

          {feedback && (
            <div role="status" aria-live="polite" style={{ padding: '8px 12px', borderRadius: '8px', background: '#ecfdf5', color: '#065f46', fontSize: '12px', fontWeight: 600 }}>
              {feedback}
            </div>
          )}

          {/* Communication Audit Log */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
              Communication Tracking History ({(quotation.communications || []).length})
            </div>
            {(quotation.communications || []).length === 0 ? (
              <div style={{ fontSize: '11.5px', color: '#64748b', fontStyle: 'italic' }}>No dispatch events logged yet for this version.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                {quotation.communications!.map(log => (
                  <div key={log.id} style={{ fontSize: '11.5px', padding: '6px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      <strong>{log.channel}</strong> → {log.recipientContact} ({log.subject || log.quotationVersion})
                    </span>
                    <span style={{ color: '#64748b' }}>{log.sentAt} · {log.sentBy}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ padding: '12px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between' }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn-secondary" onClick={() => handleDispatch(false)}>
              Log Shared in CRM
            </button>
            <button type="button" className="btn-lime" onClick={() => handleDispatch(true)}>
              Send via {channel} & Log Communication
            </button>
          </div>
        </div>
      </div>
    </NativeModalDialog>
  );
};
