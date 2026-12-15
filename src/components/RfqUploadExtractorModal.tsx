import React, { useCallback, useEffect, useState, useRef } from 'react';
import {
  FileText,
  Sparkles,
  Plus,
  Trash2,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import {
  ExpandableFieldTarget,
  ExpandableFieldWrap,
  FieldTextEditorDialog,
} from './ui/ExpandableFieldEditor';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { AiDocumentIntakePanel, AiStatusBadge } from './AiDocumentIntakePanel';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { BusinessVertical, Lead, QuotationLineItem } from '../types';
import { industrialStore } from '../services/store';
import { AiSettingsStatusDto, fetchAiSettings } from '../services/authClient';
import { formatMoney } from '../utils/documentFormatting';
import {
  RfqExtractionResult,
  extractRfqFromFileWithAi,
  extractRfqFromTextWithAi,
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

const createDefaultDeliveryDate = () =>
  new Date(Date.now() + 45 * 86400000).toISOString().split('T')[0];

const createBlankLineItem = (): QuotationLineItem => ({
  id: `rfq-init-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
});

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
  const [extractStatusMsg, setExtractStatusMsg] = useState('');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [clearedNotice, setClearedNotice] = useState('');
  const [extractionMeta, setExtractionMeta] = useState<RfqExtractionResult | null>(null);
  const [aiStatus, setAiStatus] = useState<AiSettingsStatusDto | null>(null);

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
  const [commercialNotes, setCommercialNotes] = useState('');
  const [targetDeliveryDate, setTargetDeliveryDate] = useState(createDefaultDeliveryDate);
  const [paymentTerms, setPaymentTerms] = useState('Net 30 Days');
  const [lineItems, setLineItems] = useState<QuotationLineItem[]>(() => [createBlankLineItem()]);

  // Validation tracking per modern-web-guidance: show errors after interaction or submit
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const submitIntentRef = useRef<'lead' | 'quote'>('quote');
  const wasOpenRef = useRef(false);

  const [expandedFieldTarget, setExpandedFieldTarget] = useState<ExpandableFieldTarget | null>(null);

  const resetAllFields = useCallback((announceClear = false) => {
    setAttachedFile(null);
    setRawPasteText('');
    setExtracting(false);
    setExtractStatusMsg('');
    setExtractError(null);
    setExtractionMeta(null);
    setCompanyName('');
    setContactPerson('');
    setEmail('');
    setPhone('');
    setAddress('');
    setGstin('');
    setRfqNumber('');
    setProjectTitle('');
    setVertical('Fabrication');
    setTechnicalScope('');
    setCommercialNotes('');
    setTargetDeliveryDate(createDefaultDeliveryDate());
    setPaymentTerms('Net 30 Days');
    setLineItems([createBlankLineItem()]);
    setTouched({});
    setSubmitAttempted(false);
    setFormErrors([]);
    setExpandedFieldTarget(null);
    setClearedNotice(announceClear ? 'All RFQ fields cleared.' : '');
  }, []);

  const handleModalClose = useCallback(() => {
    resetAllFields(false);
    onClose();
  }, [onClose, resetAllFields]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      setClearedNotice('');
      let cancelled = false;
      fetchAiSettings(false)
        .then(({ settings }) => {
          if (!cancelled) setAiStatus(settings);
        })
        .catch(() => {
          // Non-blocking status check
        });
      return () => {
        cancelled = true;
      };
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      resetAllFields(false);
    }
  }, [open, resetAllFields]);

  const companyInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLTextAreaElement>(null);

  const applyExtractionResult = (res: RfqExtractionResult) => {
    setClearedNotice('');
    setExtractError(null);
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
    setCommercialNotes(res.notes || '');
    if (res.targetDeliveryDate) setTargetDeliveryDate(res.targetDeliveryDate);
    if (res.paymentTerms) setPaymentTerms(res.paymentTerms);
    if (res.lineItems && res.lineItems.length > 0) {
      setLineItems(res.lineItems);
    }
    setTouched({});
    setSubmitAttempted(false);
    setFormErrors([]);
  };

  const handleFileSelected = async (meta: AttachedFileMeta) => {
    setAttachedFile(meta);
    if (!meta.rawFile) return;
    setExtracting(true);
    setExtractError(null);
    setExtractStatusMsg(`Preparing ${meta.name}...`);
    try {
      const result = await extractRfqFromFileWithAi(
        meta.rawFile,
        customers,
        (msg) => setExtractStatusMsg(msg)
      );
      applyExtractionResult(result);
    } catch (err: any) {
      setExtractError(err?.message || `Unable to extract data from "${meta.name}". Please enter RFQ fields manually.`);
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
    }
  };

  const handleParseText = async (textToParse: string, label = 'WhatsApp_or_Email_RFQ.txt') => {
    if (!textToParse.trim()) return;
    setExtracting(true);
    setExtractError(null);
    setExtractStatusMsg('Analyzing pasted RFQ text with OpenRouter AI...');
    try {
      const result = await extractRfqFromTextWithAi(
        textToParse,
        label,
        'WhatsApp / Email Text',
        customers,
        { onStatus: (msg) => setExtractStatusMsg(msg) }
      );
      applyExtractionResult(result);
    } catch (err: any) {
      setExtractError(err?.message || 'Unable to parse RFQ text. Please fill the fields manually.');
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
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
      email: email.trim(),
      phone: phone.trim(),
      vertical,
      estimatedValue: estimatedTotal,
      stage: 'RFQ Received',
      owner: ownerLabel,
      assignedTo: [ownerLabel],
      nextActionDate: new Date().toISOString().split('T')[0],
      notes: commercialNotes.trim() || extractionMeta?.notes || technicalScope || `RFQ extracted from ${attachedFile?.name || 'uploaded intake'}.`,
      rfqNumber: rfqNumber.trim(),
      rfqTitle: projectTitle.trim(),
      technicalScope: technicalScope.trim(),
      targetDeliveryDate,
      priority: 'High',
      leadSource: attachedFile
        ? `Uploaded RFQ (${extractionMeta?.sourceFormat || 'Document'}${extractionMeta?.extractionEngine === 'openrouter' ? ' · OpenRouter AI' : ''})`
        : extractionMeta?.extractionEngine === 'openrouter'
          ? 'WhatsApp / Pasted RFQ · OpenRouter AI'
          : 'Manual / Pasted RFQ',
      location: address.trim(),
      customerGstin: gstin.trim(),
      customerAddress: address.trim(),
      paymentTerms: paymentTerms.trim() || undefined,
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
    handleModalClose();
  };

  const missingSet = new Set(extractionMeta?.missingFields || []);
  const rfqBasicTotal = lineItems.reduce(
    (sum, row) => sum + (Number(row.qty) || 0) * (Number(row.unitPrice) || 0),
    0
  );
  const hasCustomerCore =
    Boolean(companyName.trim()) &&
    Boolean(contactPerson.trim()) &&
    (Boolean(email.trim()) || Boolean(phone.trim())) &&
    Boolean(rfqNumber.trim()) &&
    Boolean(projectTitle.trim());
  const hasValidLineItem = lineItems.some((row) => row.description.trim().length > 0);

  return (
    <>
      <NativeModalDialog
        open={open}
        onClose={handleModalClose}
        ariaLabelledBy="rfq-extractor-title"
        className="pdm-subdialog po-init-dialog sales-modal-lg"
        style={{ padding: 0 }}
      >
      <form onSubmit={handleSubmit} noValidate className="po-dialog-shell">
        <div className="po-dialog-header">
          <div className="po-header-lead">
            <div className="po-header-icon">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="po-header-title-row">
                <h2 id="rfq-extractor-title" className="modal-title" style={{ margin: 0, fontSize: '16px', color: '#2b1408' }}>
                  Upload RFQ &amp; Auto-Extract Lead
                </h2>
                <AiStatusBadge aiStatus={aiStatus} tone="porcelain" />
              </div>
              <p className="po-header-subtitle">
                Drop a PDF, Excel, Word, or image RFQ—or paste email/WhatsApp text—then verify customer details and line items below.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => resetAllFields(true)}
              disabled={extracting}
              title="Clear uploaded file, pasted text, and all form fields"
              style={{ fontSize: '11.5px', padding: '5px 11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Clear All</span>
            </button>
            <button type="button" className="modal-close-btn" onClick={handleModalClose} aria-label="Close RFQ extractor">
              ✕
            </button>
          </div>
        </div>

        <div className="po-step-bar" aria-label="RFQ import progress">
          <span className={`po-step-chip ${attachedFile || extractionMeta ? 'is-done' : 'is-active'}`}>
            <span className="po-step-dot">{attachedFile || extractionMeta ? '✓' : '1'}</span>
            <span>Provide RFQ</span>
          </span>
          <span className="po-step-connector" aria-hidden="true" />
          <span className={`po-step-chip ${hasCustomerCore ? 'is-done' : 'is-active'}`}>
            <span className="po-step-dot">{hasCustomerCore ? '✓' : '2'}</span>
            <span>Customer &amp; Scope *</span>
          </span>
          <span className="po-step-connector" aria-hidden="true" />
          <span className={`po-step-chip ${hasValidLineItem ? 'is-done' : ''}`}>
            <span className="po-step-dot">{hasValidLineItem ? '✓' : '3'}</span>
            <span>BOQ Items ({lineItems.length})</span>
          </span>
        </div>

        <div className="po-dialog-body">
          <section className="po-section-card" aria-labelledby="rfq-sec-intake">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">1</span>
                <h3 id="rfq-sec-intake" className="po-section-title">
                  Source Document or Message
                </h3>
              </div>
              <span className="po-section-hint">Choose file upload or paste customer message text</span>
            </div>

            <AiDocumentIntakePanel
              mode="compact-tabs"
              accentTone="porcelain"
              fileTabLabel="Upload RFQ File"
              pasteTabLabel="Paste Email / WhatsApp"
              fileStepTitle="Upload RFQ Document"
              dropzoneTitle="Drop customer RFQ here, or browse from computer"
              dropzoneDescription="PDF, Excel, Word, CSV, TXT, JSON, or Image up to 25 MB"
              pasteStepTitle="Paste Email / WhatsApp RFQ Text"
              pastePlaceholder="Paste customer RFQ table, WhatsApp inquiry, or email body here..."
              extractButtonLabel="Extract Details from Text"
              attachedFile={attachedFile}
              onFileSelected={handleFileSelected}
              onClearFile={() => setAttachedFile(null)}
              rawPasteText={rawPasteText}
              onPasteTextChange={setRawPasteText}
              onExtractText={(text, sampleName) =>
                void handleParseText(
                  text,
                  sampleName ? sampleName.replace('Sample_', 'Sample_RFQ_') : 'WhatsApp_or_Email_RFQ.txt'
                )
              }
              samples={SAMPLE_RFQS}
              extracting={extracting}
              extractStatusMsg={extractStatusMsg}
              progressAriaLabel="Analyzing RFQ document"
              errorMessage={extractError}
              clearedNotice={clearedNotice}
              diagnostics={
                extractionMeta
                  ? {
                      sourceFormat: extractionMeta.sourceFormat,
                      sourceFileName: extractionMeta.sourceFileName,
                      extractionEngine: extractionMeta.extractionEngine,
                      aiModelUsed: extractionMeta.aiModelUsed,
                      routingCategory: extractionMeta.routingCategory,
                      customerMatchedId: extractionMeta.customerMatchedId,
                      extractedFieldsCount: extractionMeta.extractedFields.length,
                      lineItemsCount: extractionMeta.lineItems.length,
                      missingFields: extractionMeta.missingFields,
                      understandingTitle: 'AI RFQ Understanding:',
                      understandingText: extractionMeta.rfqUnderstanding,
                      clarificationsTitle: 'Suggested Client Clarifications:',
                      clarificationQuestions: extractionMeta.clarificationQuestions,
                      aiNotice: extractionMeta.aiNotice,
                    }
                  : null
              }
            />
          </section>

          {formErrors.length > 0 && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '10px 14px',
                borderRadius: '10px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '12px',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>Please complete these required items:</div>
              <ul style={{ margin: 0, paddingLeft: '18px' }}>
                {formErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <section className="po-section-card" aria-labelledby="rfq-sec-customer">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">2</span>
                <h3 id="rfq-sec-customer" className="po-section-title">
                  Customer Details &amp; Commercial Terms
                </h3>
              </div>
              <p className="po-required-note">
                Fields marked <span className="po-required-star" aria-hidden="true">*</span> are required.
              </p>
            </div>

            <div className="po-form-grid">
              <div className="po-field po-span-2">
                <label htmlFor="rfq-company" className="po-field-label">
                  Customer Company Name <span className="po-required-star" aria-hidden="true">*</span>
                  {missingSet.has('Customer Company Name') && !companyName.trim() && (
                    <span style={{ color: '#b45309', fontSize: '10.5px', fontWeight: 600 }}>(Missing in RFQ)</span>
                  )}
                </label>
                <input
                  ref={companyInputRef}
                  id="rfq-company"
                  className="form-input"
                  type="text"
                  required
                  aria-invalid={isFieldInvalid('company', !companyName.trim()) ? 'true' : 'false'}
                  aria-describedby={isFieldInvalid('company', !companyName.trim()) ? 'rfq-company-err' : undefined}
                  value={companyName}
                  onBlur={() => setTouched(t => ({ ...t, company: true }))}
                  onChange={e => setCompanyName(e.target.value)}
                  placeholder="e.g. Bharat Forge Ltd."
                />
                {isFieldInvalid('company', !companyName.trim()) && (
                  <span id="rfq-company-err" className="po-field-error">Enter customer company name.</span>
                )}
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-contact" className="po-field-label">
                  Contact Person <span className="po-required-star" aria-hidden="true">*</span>
                  {missingSet.has('Contact Person') && !contactPerson.trim() && (
                    <span style={{ color: '#b45309', fontSize: '10.5px', fontWeight: 600 }}>(Add manually)</span>
                  )}
                </label>
                <input
                  ref={contactInputRef}
                  id="rfq-contact"
                  className="form-input"
                  type="text"
                  required
                  aria-invalid={isFieldInvalid('contact', !contactPerson.trim()) ? 'true' : 'false'}
                  aria-describedby={isFieldInvalid('contact', !contactPerson.trim()) ? 'rfq-contact-err' : undefined}
                  value={contactPerson}
                  onBlur={() => setTouched(t => ({ ...t, contact: true }))}
                  onChange={e => setContactPerson(e.target.value)}
                  placeholder="Authorized buyer / engineer name"
                />
                {isFieldInvalid('contact', !contactPerson.trim()) && (
                  <span id="rfq-contact-err" className="po-field-error">Enter buyer or engineer name.</span>
                )}
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-email" className="po-field-label">
                  Customer Email
                  {missingSet.has('Customer Email') && !email.trim() && (
                    <span style={{ color: '#b45309', fontSize: '10.5px', fontWeight: 600 }}>(Missing)</span>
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

              <div className="po-field po-span-2">
                <label htmlFor="rfq-phone" className="po-field-label">
                  WhatsApp / Phone
                  {(missingSet.has('Customer Phone') || missingSet.has('Phone / WhatsApp Number')) && !phone.trim() && (
                    <span style={{ color: '#b45309', fontSize: '10.5px', fontWeight: 600 }}>(Missing)</span>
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
                {(isFieldInvalid('email', !email.trim() && !phone.trim()) || isFieldInvalid('phone', !email.trim() && !phone.trim())) && (
                  <span className="po-field-error">Provide at least an email or phone number.</span>
                )}
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="rfq-number" className="po-field-label">
                  RFQ Reference No. <span className="po-required-star" aria-hidden="true">*</span>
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

              <div className="po-field po-span-1">
                <label htmlFor="rfq-vertical" className="po-field-label">
                  Business Vertical <span className="po-required-star" aria-hidden="true">*</span>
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
                  <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                </select>
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="rfq-gstin" className="po-field-label">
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

              <div className="po-field po-span-1">
                <label htmlFor="rfq-delivery" className="po-field-label">
                  Target Delivery Date
                </label>
                <CrmDatePicker
                  id="rfq-delivery"
                  align="end"
                  value={targetDeliveryDate}
                  onChange={setTargetDeliveryDate}
                />
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-title" className="po-field-label">
                  Project Title / Requirement Summary <span className="po-required-star" aria-hidden="true">*</span>
                </label>
                <ExpandableFieldWrap
                  value={projectTitle}
                  label="Project Title / Requirement Summary"
                  minExpandLength={68}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'rfq-title',
                      label: 'Project Title / Requirement Summary',
                      subtitle: 'Edit or clean up the full project title extracted from the RFQ.',
                      value: projectTitle,
                      placeholder: 'e.g. Heavy Gantry Frame Fabrication & CNC Machining',
                      multiline: true,
                      onApply: val => {
                        setTouched(t => ({ ...t, title: true }));
                        setProjectTitle(val);
                      },
                    })
                  }
                >
                  <textarea
                    ref={titleInputRef}
                    id="rfq-title"
                    className="form-textarea rfq-autofit-textarea"
                    rows={1}
                    required
                    aria-invalid={isFieldInvalid('title', !projectTitle.trim()) ? 'true' : 'false'}
                    aria-describedby={isFieldInvalid('title', !projectTitle.trim()) ? 'rfq-title-err' : undefined}
                    value={projectTitle}
                    onBlur={() => setTouched(t => ({ ...t, title: true }))}
                    onChange={e => setProjectTitle(e.target.value)}
                    placeholder="e.g. Heavy Gantry Frame Fabrication & CNC Machining"
                  />
                </ExpandableFieldWrap>
                {isFieldInvalid('title', !projectTitle.trim()) && (
                  <span id="rfq-title-err" className="po-field-error">Enter a project title for this inquiry.</span>
                )}
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-address" className="po-field-label">
                  Customer / Site Address
                </label>
                <ExpandableFieldWrap
                  value={address}
                  label="Customer / Site Address"
                  minExpandLength={68}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'rfq-address',
                      label: 'Customer / Site Address',
                      subtitle: 'Edit full plant, billing, or delivery site address.',
                      value: address,
                      placeholder: 'Plant address / delivery location',
                      multiline: true,
                      onApply: setAddress,
                    })
                  }
                >
                  <textarea
                    id="rfq-address"
                    className="form-textarea rfq-autofit-textarea"
                    rows={1}
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    placeholder="Plant address / delivery location"
                  />
                </ExpandableFieldWrap>
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-scope" className="po-field-label">
                  Technical Scope &amp; Standards
                </label>
                <ExpandableFieldWrap
                  value={technicalScope}
                  label="Extracted Technical Scope & Standards"
                  minExpandLength={76}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'rfq-scope',
                      label: 'Extracted Technical Scope & Standards',
                      subtitle: 'Review, edit, split into bullets/clauses, or clear technical specs and standards.',
                      value: technicalScope,
                      placeholder: 'Specs, standards, tolerances, NDT, drawing refs...',
                      multiline: true,
                      onApply: setTechnicalScope,
                    })
                  }
                >
                  <textarea
                    id="rfq-scope"
                    className="form-textarea rfq-autofit-textarea"
                    rows={1}
                    value={technicalScope}
                    onChange={e => setTechnicalScope(e.target.value)}
                    placeholder="Specs, standards, tolerances, NDT, drawing refs..."
                  />
                </ExpandableFieldWrap>
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="rfq-payment-terms" className="po-field-label">
                  Payment Terms
                </label>
                <ExpandableFieldWrap
                  value={paymentTerms}
                  label="Payment Terms"
                  minExpandLength={68}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'rfq-payment-terms',
                      label: 'Payment Terms',
                      subtitle: 'Edit commercial payment milestones and credit terms.',
                      value: paymentTerms,
                      placeholder: 'Payment terms',
                      multiline: true,
                      onApply: setPaymentTerms,
                    })
                  }
                >
                  <textarea
                    id="rfq-payment-terms"
                    className="form-textarea rfq-autofit-textarea"
                    rows={1}
                    value={paymentTerms}
                    onChange={e => setPaymentTerms(e.target.value)}
                    placeholder="e.g. 30% Advance, 60% against FAT, 10% Commissioning"
                  />
                </ExpandableFieldWrap>
              </div>

              <div className="po-field po-span-4">
                <label htmlFor="rfq-notes" className="po-field-label">
                  Commercial Remarks &amp; Deliverables Summary
                </label>
                <ExpandableFieldWrap
                  value={commercialNotes}
                  label="Extracted Commercial Remarks & Deliverables Summary"
                  multiline
                  minExpandLength={90}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'rfq-notes',
                      label: 'Extracted Commercial Remarks & Deliverables Summary',
                      subtitle: 'Full view for delivery notes, metadata, EHS requirements, deliverables, and clarifying remarks.',
                      value: commercialNotes,
                      placeholder: 'Document issue date, EHS requirements, manuals/test certificates, or other notes...',
                      multiline: true,
                      onApply: setCommercialNotes,
                    })
                  }
                >
                  <textarea
                    id="rfq-notes"
                    className="form-textarea rfq-autofit-textarea"
                    rows={2}
                    value={commercialNotes}
                    onChange={e => setCommercialNotes(e.target.value)}
                    placeholder="Document issue date, EHS requirements, manuals/test certificates, or other notes..."
                  />
                </ExpandableFieldWrap>
              </div>
            </div>
          </section>

          <section className="po-section-card" aria-labelledby="rfq-sec-items">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">3</span>
                <h3 id="rfq-sec-items" className="po-section-title">
                  Extracted RFQ Line Items ({lineItems.length})
                </h3>
                <span className="po-section-hint">Carried directly into Commercial Quotation</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleAddLine}
                style={{ fontSize: '11.5px', padding: '5px 11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Plus size={13} aria-hidden="true" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="po-table-region" tabIndex={0} role="region" aria-label="Extracted RFQ Line Items">
              <table
                className="po-line-table"
                style={
                  {
                    '--label-2': "'Item Description *'",
                    '--label-3': "'Specifications / Grade'",
                    '--label-4': "'Qty'",
                    '--label-5': "'UOM'",
                    '--label-6': "'Est. Rate (₹)'",
                  } as React.CSSProperties
                }
              >
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '36px' }}>#</th>
                    <th scope="col">Item Description *</th>
                    <th scope="col">Specifications / Grade</th>
                    <th scope="col" style={{ width: '78px' }}>Qty</th>
                    <th scope="col" style={{ width: '76px' }}>UOM</th>
                    <th scope="col" style={{ width: '124px' }}>Est. Rate (₹)</th>
                    <th scope="col" style={{ width: '40px' }} aria-label="Remove item"></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((row, idx) => (
                    <tr key={row.id}>
                      <th scope="row" className="po-cell-num" style={{ paddingTop: '14px', color: '#6f5243' }}>
                        {idx + 1}
                      </th>
                      <td>
                        <ExpandableFieldWrap
                          value={row.description}
                          label={`Line ${idx + 1} Item Description`}
                          minExpandLength={68}
                          onOpenEditor={() =>
                            setExpandedFieldTarget({
                              id: `line-${idx}-description`,
                              label: `Line #${idx + 1} — Item Description`,
                              subtitle: `Edit the full scope description for RFQ item #${idx + 1}.`,
                              value: row.description,
                              placeholder: 'Scope item description',
                              multiline: true,
                              onApply: val => handleLineChange(idx, 'description', val),
                              onDeleteRow: lineItems.length > 1 ? () => handleRemoveLine(idx) : undefined,
                              deleteRowLabel: `Line #${idx + 1}`,
                            })
                          }
                        >
                          <textarea
                            rows={1}
                            className="form-input rfq-autofit-textarea"
                            style={{ padding: '6px 8px', fontSize: '12px', fontWeight: 600 }}
                            aria-label={`Line ${idx + 1} Description`}
                            value={row.description}
                            onChange={e => handleLineChange(idx, 'description', e.target.value)}
                            placeholder="Scope item description"
                          />
                        </ExpandableFieldWrap>
                      </td>
                      <td>
                        <ExpandableFieldWrap
                          value={row.specifications || ''}
                          label={`Line ${idx + 1} Specifications`}
                          minExpandLength={68}
                          onOpenEditor={() =>
                            setExpandedFieldTarget({
                              id: `line-${idx}-specifications`,
                              label: `Line #${idx + 1} — Specifications / Grade`,
                              subtitle: `Edit grades, dimensions, tolerances, standards, or HSN for row #${idx + 1}.`,
                              value: row.specifications || '',
                              placeholder: 'IS 2062 / Tolerance / HSN',
                              multiline: true,
                              onApply: val => handleLineChange(idx, 'specifications', val),
                              onDeleteRow: lineItems.length > 1 ? () => handleRemoveLine(idx) : undefined,
                              deleteRowLabel: `Line #${idx + 1}`,
                            })
                          }
                        >
                          <textarea
                            rows={1}
                            className="form-input rfq-autofit-textarea po-spec-textarea"
                            style={{ padding: '6px 8px' }}
                            aria-label={`Line ${idx + 1} Specifications`}
                            value={row.specifications || ''}
                            onChange={e => handleLineChange(idx, 'specifications', e.target.value)}
                            placeholder="IS 2062 / Tolerance / HSN"
                          />
                        </ExpandableFieldWrap>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          className="form-input po-table-num-input"
                          aria-label={`Line ${idx + 1} Quantity`}
                          value={row.qty}
                          onChange={e => handleLineChange(idx, 'qty', Number(e.target.value))}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '6px 8px', fontSize: '12px' }}
                          aria-label={`Line ${idx + 1} Unit of Measure`}
                          value={row.uom}
                          onChange={e => handleLineChange(idx, 'uom', e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className="form-input po-table-num-input"
                          aria-label={`Line ${idx + 1} Estimated Rate`}
                          value={row.unitPrice}
                          onChange={e => handleLineChange(idx, 'unitPrice', Number(e.target.value))}
                        />
                      </td>
                      <td style={{ paddingTop: '10px', textAlign: 'center' }}>
                        <button
                          type="button"
                          className="po-row-delete-btn"
                          onClick={() => handleRemoveLine(idx)}
                          disabled={lineItems.length <= 1}
                          aria-label={`Remove line ${idx + 1}`}
                          title={lineItems.length <= 1 ? 'At least one item is required' : `Remove item ${idx + 1}`}
                          style={{
                            opacity: lineItems.length <= 1 ? 0.35 : 1,
                            cursor: lineItems.length <= 1 ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="po-totals-bar">
                <span style={{ fontSize: '11.5px', color: '#6f5243' }}>
                  {lineItems.filter((it) => it.description.trim()).length} active item(s) ready to transfer
                </span>
                <div className="po-totals-values po-cell-num">
                  <span className="po-total-grand">
                    <span>Estimated RFQ Value:</span>
                    <strong>{formatMoney(rfqBasicTotal)}</strong>
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="po-footer-bar">
          <div className="po-footer-status" role="status" aria-live="polite">
            {!hasCustomerCore || !hasValidLineItem
              ? 'Complete required * fields and at least 1 scope item.'
              : 'Ready to save inquiry or open pricing quotation.'}
          </div>
          <div className="po-footer-actions">
            <button type="button" className="btn-secondary" onClick={handleModalClose}>
              Cancel
            </button>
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
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <span>Save Lead &amp; Prepare Quotation</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
        </form>
      </NativeModalDialog>

      <FieldTextEditorDialog
        target={expandedFieldTarget}
        onClose={() => setExpandedFieldTarget(null)}
      />
    </>
  );
};
