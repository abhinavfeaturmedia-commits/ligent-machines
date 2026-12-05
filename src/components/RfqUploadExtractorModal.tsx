import React, { useState, useRef } from 'react';
import {
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  ArrowRight,
  Building2,
  Upload,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { FileUploadDropzone } from './FileUploadDropzone';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { BusinessVertical, Lead, QuotationLineItem } from '../types';
import { industrialStore } from '../services/store';
import {
  RfqExtractionResult,
  extractRfqFromFile,
  extractRfqFromText,
} from '../services/documentExtractor';

export interface RfqPreparedPayload {
  lead: Lead;
  extractedItems: QuotationLineItem[];
  paymentTerms?: string;
}

interface RfqUploadExtractorModalProps {
  open: boolean;
  onClose: () => void;
  onLeadSaved: (lead: Lead) => void;
  onSaveAndPrepareQuote: (payload: RfqPreparedPayload) => void;
}

const SAMPLE_RFQS = [
  {
    label: 'Heavy Fabrication RFQ (BOQ)',
    text: `Customer Name: Tata Advanced Systems Ltd.
Contact Person: Rajeshwari Nair
Email: procurement@tasl-aerospace.in
Phone: +91 98450 22190
GSTIN: 29AABCT8891F1Z2
RFQ No: TASL-RFQ-2026-412
Project Title: Aerospace Wing Assembly Welding Jigs & Trunnion Fixtures
Delivery Date: 2026-12-28
Payment Terms: 30% Advance, 60% against FAT, 10% after Site Commissioning

Line Items:
1. Main Box-Girder Trunnion Base Frame IS 2062 E350BR Stress Relieved | 2 Sets | Rate: 1450000
2. Precision Rotary Indexing Headstock & Tailstock Pair | 2 Sets | Rate: 625000
3. Laser Alignment Check & CMM Inspection Report | 1 Lot | Rate: 185000`
  },
  {
    label: 'Sparse WhatsApp Inquiry (Missing Contact Demo)',
    text: `Customer Name: Bharat Heavy Electricals (BHEL Trichy)
RFQ No: BHEL-ENQ-9091
Project Title: 5-Axis Impeller Blisk Machining Batch
1. Ti-6Al-4V Forged Blisk 5-Axis Milling & Deburring | 6 Nos | Rate: 215000
2. Dyno Balanced Spindle Shaft Sleeves EN24 | 4 Nos`
  }
];

export const RfqUploadExtractorModal: React.FC<RfqUploadExtractorModalProps> = ({
  open,
  onClose,
  onLeadSaved,
  onSaveAndPrepareQuote,
}) => {
  const customers = industrialStore.getCustomers();
  const [attachedFile, setAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [rawPasteText, setRawPasteText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractionMeta, setExtractionMeta] = useState<RfqExtractionResult | null>(null);

  // Form fields
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [rfqNumber, setRfqNumber] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [technicalScope, setTechnicalScope] = useState('');
  const [targetDeliveryDate, setTargetDeliveryDate] = useState(
    new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0]
  );
  const [paymentTerms, setPaymentTerms] = useState('Net 30 Days');
  const [lineItems, setLineItems] = useState<QuotationLineItem[]>([
    {
      id: `rfq-init-${Date.now()}`,
      description: '',
      specifications: '',
      uom: 'Nos',
      qty: 1,
      unitCost: 0,
      unitPrice: 0,
      totalCost: 0,
      totalPrice: 0,
      marginPercent: 0,
      taxRate: 18,
    },
  ]);

  // Validation tracking per modern-web-guidance: show errors after interaction or submit
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const submitIntentRef = useRef<'lead' | 'quote'>('quote');

  const companyInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const applyExtractionResult = (res: RfqExtractionResult) => {
    setExtractionMeta(res);
    setCompanyName(res.customerName || '');
    setContactPerson(res.contactPerson || '');
    setEmail(res.email || '');
    setPhone(res.phone || '');
    setAddress(res.address || '');
    setGstin(res.gstin || '');
    setRfqNumber(res.rfqNumber || '');
    setProjectTitle(res.projectTitle || '');
    setVertical(res.vertical || 'Fabrication');
    setTechnicalScope(res.technicalScope || '');
    if (res.targetDeliveryDate) setTargetDeliveryDate(res.targetDeliveryDate);
    if (res.paymentTerms) setPaymentTerms(res.paymentTerms);
    if (res.lineItems && res.lineItems.length > 0) {
      setLineItems(res.lineItems);
    }
    setFormErrors([]);
  };

  const handleFileSelected = async (meta: AttachedFileMeta) => {
    setAttachedFile(meta);
    if (!meta.rawFile) return;
    setExtracting(true);
    try {
      const result = await extractRfqFromFile(meta.rawFile, customers);
      applyExtractionResult(result);
    } finally {
      setExtracting(false);
    }
  };

  const handleParseText = (textToParse: string, label = 'Pasted_RFQ.txt') => {
    if (!textToParse.trim()) return;
    setExtracting(true);
    try {
      const result = extractRfqFromText(textToParse, label, 'Structured Text', customers);
      applyExtractionResult(result);
    } finally {
      setExtracting(false);
    }
  };

  const handleLineChange = (idx: number, field: keyof QuotationLineItem, value: string | number) => {
    setLineItems(prev => {
      const next = [...prev];
      const updated = { ...next[idx], [field]: value };
      updated.totalPrice = (Number(updated.qty) || 0) * (Number(updated.unitPrice) || 0);
      next[idx] = updated;
      return next;
    });
  };

  const handleAddLine = () => {
    setLineItems(prev => [
      ...prev,
      {
        id: `rfq-row-${Date.now()}-${prev.length}`,
        description: '',
        specifications: '',
        uom: 'Nos',
        qty: 1,
        unitCost: 0,
        unitPrice: 0,
        totalCost: 0,
        totalPrice: 0,
        marginPercent: 0,
        taxRate: 18,
      },
    ]);
  };

  const handleRemoveLine = (idx: number) => {
    if (lineItems.length <= 1) return;
    setLineItems(prev => prev.filter((_, i) => i !== idx));
  };

  const validateFields = (): { valid: boolean; errors: string[] } => {
    const errs: string[] = [];
    if (!companyName.trim()) errs.push('Customer Company Name is required.');
    if (!contactPerson.trim()) errs.push('Contact Person must be completed before saving.');
    if (!email.trim() && !phone.trim()) errs.push('At least one Customer Email or Phone is required.');
    if (!rfqNumber.trim()) errs.push('RFQ / Inquiry Reference Number is required.');
    if (!projectTitle.trim()) errs.push('Project Title / Work Description is required.');
    const validItems = lineItems.filter(it => it.description.trim().length > 0);
    if (validItems.length === 0) errs.push('At least one RFQ Line Item description is required.');
    return { valid: errs.length === 0, errors: errs };
  };

  const isFieldInvalid = (key: string, emptyCheck: boolean) =>
    (Boolean(touched[key]) || submitAttempted) && emptyCheck;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    const check = validateFields();
    if (!check.valid) {
      setFormErrors(check.errors);
      if (!companyName.trim()) companyInputRef.current?.focus();
      else if (!contactPerson.trim()) contactInputRef.current?.focus();
      else if (!email.trim() && !phone.trim()) emailInputRef.current?.focus();
      else if (!projectTitle.trim()) titleInputRef.current?.focus();
      return;
    }

    const cleanedItems: QuotationLineItem[] = lineItems
      .filter(it => it.description.trim())
      .map(it => ({
        ...it,
        qty: Number(it.qty) > 0 ? Number(it.qty) : 1,
        unitPrice: Number(it.unitPrice) || 0,
        unitCost: Number(it.unitCost) || 0,
        totalPrice: (Number(it.qty) > 0 ? Number(it.qty) : 1) * (Number(it.unitPrice) || 0),
        totalCost: (Number(it.qty) > 0 ? Number(it.qty) : 1) * (Number(it.unitCost) || 0),
      }));

    const estimatedTotal =
      cleanedItems.reduce((s, it) => s + it.totalPrice, 0) ||
      extractionMeta?.estimatedValue ||
      0;

    const currentUser = industrialStore.getCurrentUser();
    const ownerLabel = `${currentUser.name} (${currentUser.role})`;

    const createdLead = industrialStore.addLead({
      companyName: companyName.trim(),
      contactPerson: contactPerson.trim(),
      email: email.trim() || 'pending-email@client.in',
      phone: phone.trim() || '+91 00000 00000',
      vertical,
      estimatedValue: estimatedTotal,
      stage: 'RFQ Received',
      owner: ownerLabel,
      assignedTo: [ownerLabel],
      nextActionDate: new Date().toISOString().split('T')[0],
      notes: extractionMeta?.notes || technicalScope || `RFQ extracted from ${attachedFile?.name || 'uploaded intake'}.`,
      rfqNumber: rfqNumber.trim(),
      rfqTitle: projectTitle.trim(),
      technicalScope: technicalScope.trim(),
      targetDeliveryDate,
      priority: 'High',
      leadSource: attachedFile ? `Uploaded RFQ (${extractionMeta?.sourceFormat || 'Document'})` : 'Manual / Pasted RFQ',
      location: address.trim(),
      customerGstin: gstin.trim(),
      customerAddress: address.trim(),
      rfqFileName: attachedFile?.name,
      rfqFileData: attachedFile?.dataUrl,
      rfqFileType: attachedFile?.type,
      extractedRfqSummary: extractionMeta?.rawTextPreview?.slice(0, 500),
      rfqLineItems: cleanedItems,
      missingInfoFlags: extractionMeta?.missingFields || [],
    });

    if (submitIntentRef.current === 'quote') {
      onSaveAndPrepareQuote({
        lead: createdLead,
        extractedItems: cleanedItems,
        paymentTerms: paymentTerms.trim(),
      });
    } else {
      onLeadSaved(createdLead);
    }
    onClose();
  };

  const missingSet = new Set(extractionMeta?.missingFields || []);

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="rfq-extractor-title"
      style={{ maxWidth: '880px', width: '96vw', padding: 0 }}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
        <div
          className="modal-header"
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: 'rgba(5, 150, 105, 0.1)',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={18} />
            </div>
            <div>
              <h2 id="rfq-extractor-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>
                Upload Any RFQ Document & Auto-Extract Lead
              </h2>
              <p style={{ margin: 0, fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Supports PDF, Excel (.xlsx/.xls), Word (.docx), CSV, TXT, JSON, or Image RFQs. Auto-fills Customer Master records & highlights missing fields.
              </p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close RFQ extractor">
            ✕
          </button>
        </div>

        <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Step 1: Upload Any Document or Paste Text */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '14px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '14px',
            }}
          >
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Upload size={14} color="#059669" />
                <span>1A. Drop Any RFQ Document</span>
              </div>
              <FileUploadDropzone
                value={attachedFile}
                onFileSelected={handleFileSelected}
                onClear={() => setAttachedFile(null)}
                title="Drop RFQ (PDF, Excel, Word, CSV, TXT, JSON, Image)"
                accept=".pdf,.xlsx,.xls,.ods,.csv,.tsv,.txt,.docx,.doc,.json,.html,.xml,.png,.jpg,.jpeg,.webp"
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label htmlFor="rfq-paste-text" style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  1B. Or Paste Email / WhatsApp RFQ Text
                </label>
                <div style={{ display: 'flex', gap: '4px' }}>
                  {SAMPLE_RFQS.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: '10.5px', padding: '2px 7px', border: '1px solid #cbd5e1', borderRadius: '9999px' }}
                      onClick={() => {
                        setRawPasteText(s.text);
                        handleParseText(s.text, `Sample_RFQ_${idx + 1}.txt`);
                      }}
                    >
                      Try Sample {idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="rfq-paste-text"
                className="form-textarea"
                rows={4}
                value={rawPasteText}
                onChange={e => setRawPasteText(e.target.value)}
                placeholder="Paste customer RFQ table, scope or email body here..."
                style={{ fontSize: '11.5px', resize: 'vertical' }}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={() => handleParseText(rawPasteText)}
                disabled={!rawPasteText.trim() || extracting}
                style={{ alignSelf: 'flex-start', fontSize: '11.5px', padding: '5px 12px' }}
              >
                <Sparkles size={13} />
                <span>{extracting ? 'Extracting Fields...' : 'Extract Details from Text'}</span>
              </button>
            </div>
          </div>

          {/* Extraction Diagnostics Banner */}
          {extractionMeta && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: missingSet.size > 0 ? '#fffbeb' : '#ecfdf5',
                border: missingSet.size > 0 ? '1px solid #fde68a' : '1px solid #a7f3d0',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                {missingSet.size > 0 ? (
                  <AlertTriangle size={16} color="#d97706" style={{ marginTop: '2px', flexShrink: 0 }} />
                ) : (
                  <CheckCircle2 size={16} color="#059669" style={{ marginTop: '2px', flexShrink: 0 }} />
                )}
                <div style={{ fontSize: '12px' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                    Extracted ({extractionMeta.sourceFormat}) from {extractionMeta.sourceFileName}
                    {extractionMeta.customerMatchedId && (
                      <span
                        style={{
                          marginLeft: '8px',
                          background: '#d1fae5',
                          color: '#065f46',
                          padding: '1px 7px',
                          borderRadius: '9999px',
                          fontSize: '10.5px',
                        }}
                      >
                        <Building2 size={10} style={{ display: 'inline', marginRight: '3px' }} />
                        Customer Master Auto-Filled
                      </span>
                    )}
                  </div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    {extractionMeta.extractedFields.length} fields auto-organized · {extractionMeta.lineItems.length} line item(s) detected.
                    {missingSet.size > 0 && (
                      <strong style={{ color: '#b45309', marginLeft: '6px' }}>
                        Please complete missing details: {extractionMeta.missingFields.join(', ')}.
                      </strong>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Accessible Error Summary on Failed Submit */}
          {formErrors.length > 0 && (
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
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>Please complete the highlighted required fields:</div>
              <ul style={{ margin: 0, paddingLeft: '18px' }}>
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Step 2: Customer & Project Organization (Auto-filled + Manual Completion) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div>
              <label htmlFor="rfq-company" className="form-label">
                Customer Company Name *{' '}
                {missingSet.has('Customer Company Name') && !companyName.trim() && (
                  <span style={{ color: '#d97706', fontSize: '10.5px' }}>(Missing in RFQ)</span>
                )}
              </label>
              <input
                ref={companyInputRef}
                id="rfq-company"
                className="form-input"
                type="text"
                required
                aria-invalid={isFieldInvalid('company', !companyName.trim()) ? 'true' : 'false'}
                value={companyName}
                onBlur={() => setTouched(t => ({ ...t, company: true }))}
                onChange={e => setCompanyName(e.target.value)}
                placeholder="e.g. Bharat Forge Ltd."
              />
            </div>

            <div>
              <label htmlFor="rfq-contact" className="form-label">
                Contact Person *{' '}
                {missingSet.has('Contact Person') && !contactPerson.trim() && (
                  <span style={{ color: '#d97706', fontSize: '10.5px' }}>(Complete manually)</span>
                )}
              </label>
              <input
                ref={contactInputRef}
                id="rfq-contact"
                className="form-input"
                type="text"
                required
                aria-invalid={isFieldInvalid('contact', !contactPerson.trim()) ? 'true' : 'false'}
                value={contactPerson}
                onBlur={() => setTouched(t => ({ ...t, contact: true }))}
                onChange={e => setContactPerson(e.target.value)}
                placeholder="Authorized buyer / engineer name"
              />
            </div>

            <div>
              <label htmlFor="rfq-email" className="form-label">
                Customer Email{' '}
                {missingSet.has('Customer Email') && !email.trim() && (
                  <span style={{ color: '#d97706', fontSize: '10.5px' }}>(Missing)</span>
                )}
              </label>
              <input
                ref={emailInputRef}
                id="rfq-email"
                className="form-input"
                type="email"
                aria-invalid={isFieldInvalid('email', !email.trim() && !phone.trim()) ? 'true' : 'false'}
                value={email}
                onBlur={() => setTouched(t => ({ ...t, email: true }))}
                onChange={e => setEmail(e.target.value)}
                placeholder="buyer@company.com"
              />
            </div>

            <div>
              <label htmlFor="rfq-phone" className="form-label">
                WhatsApp / Phone{' '}
                {missingSet.has('Phone / WhatsApp Number') && !phone.trim() && (
                  <span style={{ color: '#d97706', fontSize: '10.5px' }}>(Missing)</span>
                )}
              </label>
              <input
                id="rfq-phone"
                className="form-input"
                type="tel"
                aria-invalid={isFieldInvalid('phone', !email.trim() && !phone.trim()) ? 'true' : 'false'}
                value={phone}
                onBlur={() => setTouched(t => ({ ...t, phone: true }))}
                onChange={e => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
              />
            </div>

            <div>
              <label htmlFor="rfq-number" className="form-label">
                RFQ Reference Number *
              </label>
              <input
                id="rfq-number"
                className="form-input"
                type="text"
                required
                aria-invalid={isFieldInvalid('rfqNumber', !rfqNumber.trim()) ? 'true' : 'false'}
                value={rfqNumber}
                onBlur={() => setTouched(t => ({ ...t, rfqNumber: true }))}
                onChange={e => setRfqNumber(e.target.value)}
                placeholder="RFQ-2026-..."
              />
            </div>

            <div>
              <label htmlFor="rfq-vertical" className="form-label">
                Business Vertical *
              </label>
              <select
                id="rfq-vertical"
                className="form-select"
                value={vertical}
                onChange={e => setVertical(e.target.value as BusinessVertical)}
              >
                <option value="Fabrication">Fabrication</option>
                <option value="Machine Shop">Machine Shop</option>
                <option value="Civil Construction">Civil Construction</option>
                <option value="Machine Repair & Selling">Machine Repair & Selling</option>
              </select>
            </div>

            <div>
              <label htmlFor="rfq-gstin" className="form-label">
                Customer GSTIN
              </label>
              <input
                id="rfq-gstin"
                className="form-input"
                type="text"
                value={gstin}
                onChange={e => setGstin(e.target.value.toUpperCase())}
                placeholder="29AABCU9603R1ZM"
              />
            </div>

            <div>
              <label htmlFor="rfq-delivery" className="form-label">
                Target Delivery Date
              </label>
              <CrmDatePicker
                id="rfq-delivery"
                align="end"
                value={targetDeliveryDate}
                onChange={setTargetDeliveryDate}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label htmlFor="rfq-title" className="form-label">
                Project Title / Requirement Summary *
              </label>
              <input
                ref={titleInputRef}
                id="rfq-title"
                className="form-input"
                type="text"
                required
                aria-invalid={isFieldInvalid('title', !projectTitle.trim()) ? 'true' : 'false'}
                value={projectTitle}
                onBlur={() => setTouched(t => ({ ...t, title: true }))}
                onChange={e => setProjectTitle(e.target.value)}
                placeholder="e.g. Heavy Gantry Frame Fabrication & CNC Machining"
              />
            </div>
            <div>
              <label htmlFor="rfq-address" className="form-label">
                Customer / Site Address
              </label>
              <input
                id="rfq-address"
                className="form-input"
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Plant address / delivery location"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rfq-scope" className="form-label">
              Extracted Technical Scope & Payment Terms
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
              <input
                id="rfq-scope"
                className="form-input"
                type="text"
                value={technicalScope}
                onChange={e => setTechnicalScope(e.target.value)}
                placeholder="Specs, standards, tolerances, NDT requirements..."
              />
              <input
                aria-label="Extracted Payment Terms"
                className="form-input"
                type="text"
                value={paymentTerms}
                onChange={e => setPaymentTerms(e.target.value)}
                placeholder="Payment terms"
              />
            </div>
          </div>

          {/* Step 3: Extracted Line Items Table */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={14} color="#059669" />
                <span>Extracted RFQ Line Items ({lineItems.length}) — Carried directly into Editable Quotation</span>
              </div>
              <button type="button" className="btn-ghost" onClick={handleAddLine} style={{ fontSize: '11.5px', padding: '4px 10px' }}>
                <Plus size={13} />
                <span>Add Row</span>
              </button>
            </div>

            <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Extracted RFQ Line Items">
              <table className="data-table" style={{ fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Item Description *</th>
                    <th scope="col">Specifications / Grade</th>
                    <th scope="col" style={{ width: '76px' }}>Qty</th>
                    <th scope="col" style={{ width: '76px' }}>UOM</th>
                    <th scope="col" style={{ width: '115px' }}>Est. Rate (₹)</th>
                    <th scope="col" style={{ width: '40px' }} aria-label="Remove"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="tabular-nums">{idx + 1}</td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Description`}
                          value={row.description}
                          onChange={e => handleLineChange(idx, 'description', e.target.value)}
                          placeholder="Scope item description"
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '4px 8px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Specifications`}
                          value={row.specifications || ''}
                          onChange={e => handleLineChange(idx, 'specifications', e.target.value)}
                          placeholder="IS 2062 / Tolerance / HSN"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          className="form-input tabular-nums"
                          style={{ padding: '4px 6px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Quantity`}
                          value={row.qty}
                          onChange={e => handleLineChange(idx, 'qty', Number(e.target.value))}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '4px 6px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Unit of Measure`}
                          value={row.uom}
                          onChange={e => handleLineChange(idx, 'uom', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className="form-input tabular-nums"
                          style={{ padding: '4px 6px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Estimated Rate`}
                          value={row.unitPrice}
                          onChange={e => handleLineChange(idx, 'unitPrice', Number(e.target.value))}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(idx)}
                          disabled={lineItems.length <= 1}
                          aria-label={`Remove line ${idx + 1}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: lineItems.length <= 1 ? 'not-allowed' : 'pointer',
                            color: lineItems.length <= 1 ? '#cbd5e1' : '#dc2626',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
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
            background: '#ffffff',
          }}
        >
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="btn-secondary"
              onClick={() => {
                submitIntentRef.current = 'lead';
              }}
            >
              Save Inquiry Only
            </button>
            <button
              type="submit"
              className="btn-lime"
              onClick={() => {
                submitIntentRef.current = 'quote';
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <span>Save Lead & Prepare Quotation</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </form>
    </NativeModalDialog>
  );
};
