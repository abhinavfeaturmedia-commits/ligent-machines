import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  FileCheck2,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FolderKanban,
  Wallet,
  RotateCcw,
} from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { CrmDatePicker } from './ui/CrmDatePicker';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { AiDocumentIntakePanel, AiStatusBadge } from './AiDocumentIntakePanel';
import {
  ExpandableFieldTarget,
  ExpandableFieldWrap,
  FieldTextEditorDialog,
} from './ui/ExpandableFieldEditor';
import {
  BusinessVertical,
  CustomerPOLineItem,
  KickoffGateGroup,
  NavigationIntent,
  NavigationTab,
  Quotation,
} from '../types';
import { industrialStore } from '../services/store';
import { AiSettingsStatusDto, fetchAiSettings } from '../services/authClient';
import { formatMoney } from '../utils/documentFormatting';
import {
  PoExtractionResult,
  comparePoItemsWithQuotation,
  extractCustomerPoFromFileWithAi,
  extractCustomerPoFromTextWithAi,
} from '../services/documentExtractor';

interface CustomerPoInitiationModalProps {
  open: boolean;
  quotation: Quotation | null;
  onClose: () => void;
  onInitiated: (
    projectCode: string,
    navigateTo?: NavigationTab,
    subTab?: string,
    modalTab?: NavigationIntent['modalTab']
  ) => void;
}

const buildSamplePoText = (quotation: Quotation): string => {
  const firstItem = quotation.items[0];
  const sampleDesc = firstItem?.description || 'Heavy Fabrication & Machining Assembly';
  const sampleQty = firstItem?.qty || 1;
  const sampleRate = Math.round((firstItem?.unitPrice || 150000) * 0.98);
  const poDate = new Date().toISOString().split('T')[0];
  const delivDate = new Date(Date.now() + 35 * 86400000).toISOString().split('T')[0];
  return `PURCHASE ORDER
Customer: ${quotation.customerName}
Contact Person: ${quotation.contactPerson || 'Procurement Head'}
GSTIN: ${quotation.customerGstin || '27AABCT8891F1Z2'}
PO Number: PO/${quotation.customerName.slice(0, 4).toUpperCase().replace(/[^A-Z]/g, '') || 'CUST'}/2026/904
PO Date: ${poDate}
Delivery Deadline: ${delivDate}
Reference Quotation: ${quotation.versionCode || quotation.quotationNumber}
Payment Terms: 30% Advance with PO, 60% against FAT, 10% after Commissioning

Line Items:
1. ${sampleDesc} | ${sampleQty} ${firstItem?.uom || 'Nos'} | Rate: ₹${sampleRate} | GST 18%
2. On-Site Commissioning & Dynamic Alignment Check | 1 Lot | Rate: ₹45000 | GST 18%`;
};

export const CustomerPoInitiationModal: React.FC<CustomerPoInitiationModalProps> = ({
  open,
  quotation,
  onClose,
  onInitiated,
}) => {
  const customers = industrialStore.getCustomers();
  const users = industrialStore.getUsers();
  const [poFile, setPoFile] = useState<AttachedFileMeta | null>(null);
  const [rawPasteText, setRawPasteText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractStatusMsg, setExtractStatusMsg] = useState('');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [clearedNotice, setClearedNotice] = useState('');
  const [extractionMeta, setExtractionMeta] = useState<PoExtractionResult | null>(null);
  const [aiStatus, setAiStatus] = useState<AiSettingsStatusDto | null>(null);

  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(new Date().toISOString().split('T')[0]);
  const [deliveryDeadline, setDeliveryDeadline] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [projectName, setProjectName] = useState('');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [owner, setOwner] = useState('Naresh G. (Project Manager)');
  const [poItems, setPoItems] = useState<CustomerPOLineItem[]>([]);
  const [targetBudget, setTargetBudget] = useState(0);
  const [kickoffGateGroups, setKickoffGateGroups] = useState<KickoffGateGroup[]>([]);
  const [differenceFlags, setDifferenceFlags] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState({
    poNumber: false,
    projectName: false,
    targetBudget: false,
  });
  const [initiatedProjectCode, setInitiatedProjectCode] = useState<string | null>(null);
  const [expandedFieldTarget, setExpandedFieldTarget] = useState<ExpandableFieldTarget | null>(null);

  const poNumInputRef = useRef<HTMLInputElement>(null);
  const projNameInputRef = useRef<HTMLInputElement>(null);
  const budgetInputRef = useRef<HTMLInputElement>(null);

  const resetToQuotationDefaults = useCallback(
    (announceClear = false) => {
      if (!quotation) return;
      setPoFile(null);
      setRawPasteText('');
      setExtracting(false);
      setExtractStatusMsg('');
      setExtractError(null);
      setExtractionMeta(null);
      setInitiatedProjectCode(null);
      setErrors([]);
      setSubmitAttempted(false);
      setTouchedFields({ poNumber: false, projectName: false, targetBudget: false });
      setExpandedFieldTarget(null);
      setPoNumber('');
      const today = new Date().toISOString().split('T')[0];
      setPoDate(today);
      const estEnd = new Date(Date.now() + (quotation.deliveryWeeks || 6) * 7 * 86400000)
        .toISOString()
        .split('T')[0];
      setDeliveryDeadline(estEnd);
      setPaymentTerms(quotation.paymentTerms || '30% Advance, 60% FAT, 10% Commissioning');
      setVertical(quotation.vertical);
      setProjectName(
        `${quotation.customerName.split(' ')[0]} — ${quotation.items[0]?.description?.slice(0, 42) || quotation.quotationNumber}`
      );
      const pmDefault = users.find((u) => u.role === 'Project Manager') || users[0];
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
        totalAmount: Number(
          (qi.qty * qi.unitPrice * (1 - (quotation.discountPercent || 0) / 100)).toFixed(2)
        ),
        matchedQuoteItemId: qi.id,
        matchStatus: 'Matched',
        varianceNote: 'Matches Quotation',
      }));
      setPoItems(seededPoItems);
      const defaultBudget =
        quotation.totalCost > 0
          ? Math.round(quotation.totalCost)
          : Math.round(quotation.subtotal * 0.8);
      setTargetBudget(defaultBudget);
      setKickoffGateGroups(industrialStore.getKickoffGateGroups());
      setDifferenceFlags([]);
      setClearedNotice(announceClear ? 'PO upload & extracted edits reset back to Quotation baseline.' : '');
    },
    [quotation, users]
  );

  useEffect(() => {
    if (!open || !quotation) return;
    resetToQuotationDefaults(false);
    let cancelled = false;
    fetchAiSettings(false)
      .then(({ settings }) => {
        if (!cancelled) setAiStatus(settings);
      })
      .catch(() => {
        // Non-blocking AI status check
      });
    return () => {
      cancelled = true;
    };
  }, [open, quotation]);

  if (!quotation) return null;

  const applyPoExtraction = (extracted: PoExtractionResult) => {
    setClearedNotice('');
    setExtractError(null);
    setExtractionMeta(extracted);
    if (extracted.poNumber) setPoNumber(extracted.poNumber);
    if (extracted.poDate) setPoDate(extracted.poDate);
    if (extracted.deliveryDeadline) setDeliveryDeadline(extracted.deliveryDeadline);
    if (extracted.paymentTerms) setPaymentTerms(extracted.paymentTerms);
    if (extracted.projectTitle) setProjectName(extracted.projectTitle);
    if (extracted.vertical) setVertical(extracted.vertical);
    if (extracted.items && extracted.items.length > 0) {
      const comp = comparePoItemsWithQuotation(extracted.items, quotation.items);
      setPoItems(comp.items);
      setDifferenceFlags(Array.from(new Set([...extracted.differenceFlags, ...comp.differenceFlags])));
      const poNet = comp.items.reduce((s, i) => s + i.totalAmount, 0);
      if (poNet > 0) setTargetBudget(Math.round(poNet * 0.8));
    } else {
      setDifferenceFlags(extracted.differenceFlags);
      setExtractError(
        '0 PO line items were detected automatically from this file/text. The table below retains Quotation items for reference only — verify and update quantities and prices against the Customer PO.'
      );
    }
    setErrors([]);
  };

  const handlePoFileSelected = async (meta: AttachedFileMeta) => {
    setPoFile(meta);
    if (!meta.rawFile) return;
    setExtracting(true);
    setExtractError(null);
    setExtractStatusMsg(`Reading PO file ${meta.name}...`);
    try {
      const extracted = await extractCustomerPoFromFileWithAi(
        meta.rawFile,
        quotation,
        customers,
        (msg) => setExtractStatusMsg(msg)
      );
      applyPoExtraction(extracted);
    } catch (err: any) {
      setExtractError(err?.message || `Failed to read PO file "${meta.name}". Please verify fields and items manually.`);
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
    }
  };

  const handleParsePoText = async (textToParse: string, label = 'Email_or_WhatsApp_PO.txt') => {
    if (!textToParse.trim()) return;
    setExtracting(true);
    setExtractError(null);
    setExtractStatusMsg('Analyzing pasted PO confirmation with OpenRouter AI...');
    try {
      const extracted = await extractCustomerPoFromTextWithAi(
        textToParse,
        label,
        'Email / WhatsApp PO Text',
        quotation,
        customers,
        { onStatus: (msg) => setExtractStatusMsg(msg) }
      );
      if (!poFile) {
        const textDataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(textToParse)}`;
        setPoFile({
          name: label,
          size: `${Math.max(1, Math.round(textToParse.length / 1024))} KB`,
          type: 'doc',
          dataUrl: textDataUrl,
        });
      }
      applyPoExtraction(extracted);
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to analyze PO confirmation text. Please enter details manually.');
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
    }
  };

  const updatePoItem = (idx: number, field: keyof CustomerPOLineItem, val: string | number) => {
    setPoItems((prev) => {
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
    setPoItems((prev) => {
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
    setPoItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      const comp = comparePoItemsWithQuotation(next, quotation.items);
      setDifferenceFlags(comp.differenceFlags);
      return comp.items;
    });
  };

  const poSubtotal = poItems.reduce((s, it) => s + (Number(it.totalAmount) || 0), 0);
  const poTax = poItems.reduce(
    (s, it) => s + (Number(it.totalAmount) || 0) * ((it.taxRate ?? 18) / 100),
    0
  );
  const poGrandTotal = poSubtotal + poTax;
  const quoteGrandTotal = quotation.items.reduce((sum, qi) => {
    const discounted = qi.qty * qi.unitPrice * (1 - (quotation.discountPercent || 0) / 100);
    const gst = discounted * ((qi.taxRate ?? 18) / 100);
    return sum + discounted + gst;
  }, 0);
  const estMarginPct = poSubtotal > 0 ? ((poSubtotal - targetBudget) / poSubtotal) * 100 : 0;
  const budgetSharePct = poSubtotal > 0 ? Math.round((targetBudget / poSubtotal) * 100) : 0;
  const showPoNumberErr = (touchedFields.poNumber || submitAttempted) && !poNumber.trim();
  const showProjectNameErr = (touchedFields.projectName || submitAttempted) && !projectName.trim();
  const showBudgetErr = (touchedFields.targetBudget || submitAttempted) && targetBudget <= 0;

  const handleInitiateProject = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    const errs: string[] = [];
    if (!poNumber.trim()) errs.push('Confirmed Customer PO Number is required.');
    if (!projectName.trim()) errs.push('Project Title is required.');
    if (poItems.filter((it) => it.description.trim()).length === 0) {
      errs.push('At least one contractual PO line item is required.');
    }
    if (targetBudget <= 0) errs.push('Initial Internal Budget baseline must be greater than ₹0.');
    const uncheckedRequired = kickoffGateGroups
      .flatMap((grp) => grp.gates)
      .filter((g) => g.isRequired && !g.checked);
    if (uncheckedRequired.length > 0) {
      errs.push(`${uncheckedRequired.length} mandatory Kickoff Readiness Gate(s) must be verified before starting execution.`);
    }

    if (errs.length > 0) {
      setErrors(errs);
      if (!poNumber.trim()) poNumInputRef.current?.focus();
      else if (!projectName.trim()) projNameInputRef.current?.focus();
      else if (targetBudget <= 0) budgetInputRef.current?.focus();
      return;
    }

    const weeksEst = Math.max(
      1,
      Math.ceil((new Date(deliveryDeadline).getTime() - new Date(poDate).getTime()) / (7 * 86400000)) ||
        quotation.deliveryWeeks ||
        6
    );
    industrialStore.saveKickoffGateGroups(kickoffGateGroups);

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
      kickoffGates: kickoffGateGroups,
      kickoffCompletedBy: industrialStore.getCurrentUser()?.name || owner,
      poItems: poItems.filter((it) => it.description.trim()),
      poFileRef: poFile?.name,
      poFileData: poFile?.dataUrl,
      poFileType: poFile?.type,
    });

    setInitiatedProjectCode(createdProject.code);
    onInitiated(createdProject.code);
  };

  return (
    <>
      <NativeModalDialog
        open={open}
        onClose={onClose}
        ariaLabelledBy="po-init-title"
        className="pdm-subdialog po-init-dialog"
        style={{ padding: 0 }}
      >
        {initiatedProjectCode ? (
          <div
            style={{
              padding: '32px 26px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              alignItems: 'center',
              textAlign: 'center',
              background: '#fdfaf8',
            }}
          >
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#15803d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircle2 size={28} aria-hidden="true" />
            </div>
            <div>
              <h2 id="po-init-title" style={{ margin: '0 0 6px', fontSize: '20px', color: '#2b1408' }}>
                Project Started:{' '}
                <span className="tabular-nums" style={{ color: '#c2410c' }}>
                  {initiatedProjectCode}
                </span>
              </h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#6f5243', maxWidth: '580px', lineHeight: 1.5 }}>
                Customer PO <strong>{poNumber}</strong> (<strong>{formatMoney(poGrandTotal)}</strong>) is linked to Quotation{' '}
                <strong>{quotation.versionCode || quotation.quotationNumber}</strong>. Planning and Finance workspaces are now ready.
              </p>
            </div>

            <div
              style={{
                display: 'flex',
                gap: '10px',
                flexWrap: 'wrap',
                justifyContent: 'center',
                marginTop: '6px',
              }}
            >
              <button
                type="button"
                className="btn-lime"
                onClick={() => {
                  const code = initiatedProjectCode;
                  onClose();
                  onInitiated(code, 'projects', 'cockpit', 'work');
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <FolderKanban size={15} aria-hidden="true" />
                <span>Open Project Planning &amp; Budget</span>
                <ArrowRight size={14} aria-hidden="true" />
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
                <Wallet size={15} aria-hidden="true" />
                <span>Open Finance &amp; Billing</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleInitiateProject}
            noValidate
            className="po-dialog-shell"
          >
            <div className="po-dialog-header">
              <div className="po-header-lead">
                <div className="po-header-icon">
                  <FileCheck2 size={18} aria-hidden="true" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="po-header-title-row">
                    <h2 id="po-init-title" className="modal-title" style={{ margin: 0, fontSize: '16px', color: '#2b1408' }}>
                      Confirm Customer PO &amp; Start Project
                    </h2>
                    <span className="po-quote-ref-pill">
                      {quotation.versionCode || quotation.quotationNumber}
                    </span>
                    <AiStatusBadge aiStatus={aiStatus} tone="porcelain" />
                  </div>
                  <p className="po-header-subtitle">
                    For <strong>{quotation.customerName}</strong> — optionally attach the customer&apos;s PO to auto-fill, or enter details manually below to launch the project.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => resetToQuotationDefaults(true)}
                  disabled={extracting}
                  title="Reset uploaded PO and restore original quotation items"
                  style={{
                    fontSize: '11.5px',
                    padding: '5px 11px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={onClose}
                  aria-label="Close PO initiation dialog"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="po-step-bar" aria-label="Order setup progress">
              <span className={`po-step-chip ${poFile ? 'is-done' : ''}`}>
                <span className="po-step-dot">{poFile ? '✓' : '1'}</span>
                <span>Customer PO (Optional)</span>
              </span>
              <span className="po-step-connector" aria-hidden="true" />
              <span
                className={`po-step-chip ${
                  poNumber.trim() && projectName.trim() ? 'is-done' : 'is-active'
                }`}
              >
                <span className="po-step-dot">{poNumber.trim() && projectName.trim() ? '✓' : '2'}</span>
                <span>PO Details &amp; Schedule</span>
              </span>
              <span className="po-step-connector" aria-hidden="true" />
              <span
                className={`po-step-chip ${
                  targetBudget > 0 && poItems.some((it) => it.description.trim()) ? 'is-done' : 'is-active'
                }`}
              >
                <span className="po-step-dot">
                  {targetBudget > 0 && poItems.some((it) => it.description.trim()) ? '✓' : '3'}
                </span>
                <span>Items &amp; Target Budget</span>
              </span>
            </div>

            <div className="po-dialog-body">
              <section className="po-section-card" aria-labelledby="po-sec-intake">
                <div className="po-section-header">
                  <div className="po-section-title-group">
                    <span className="po-section-num" aria-hidden="true">1</span>
                    <h3 id="po-sec-intake" className="po-section-title">
                      Customer Purchase Order Document{' '}
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          color: '#785542',
                          background: '#faf6f3',
                          border: '1px solid rgba(94, 32, 4, 0.12)',
                          borderRadius: '9999px',
                          padding: '1px 8px',
                          marginLeft: '4px',
                        }}
                      >
                        Optional
                      </span>
                    </h3>
                  </div>
                  <span className="po-section-hint">
                    {poFile
                      ? 'PO attached — fields below can still be edited anytime'
                      : 'Optional: upload PDF/Excel/Image or paste text to auto-fill, or type details manually below'}
                  </span>
                </div>

                <AiDocumentIntakePanel
                  mode="compact-tabs"
                  accentTone="porcelain"
                  fileTabLabel="Upload PO File"
                  pasteTabLabel="Paste Email / WhatsApp"
                  fileStepTitle="Upload Customer Purchase Order"
                  dropzoneTitle="Drop Customer PO file here, or browse from computer"
                  dropzoneDescription="PDF, Excel, Word, CSV, or Photo up to 25 MB"
                  pasteStepTitle="Paste PO Email, LOI, or WhatsApp Confirmation"
                  pastePlaceholder="Paste customer Purchase Order email, LOI, or WhatsApp text here..."
                  extractButtonLabel="Read & Auto-Fill PO"
                  attachedFile={poFile}
                  onFileSelected={handlePoFileSelected}
                  onClearFile={() => setPoFile(null)}
                  rawPasteText={rawPasteText}
                  onPasteTextChange={setRawPasteText}
                  onExtractText={(text, sampleName) =>
                    void handleParsePoText(text, sampleName || 'Email_or_WhatsApp_PO.txt')
                  }
                  samples={[
                    {
                      label: 'Load a sample Customer PO matching this quotation with slight variance',
                      buttonLabel: 'Try Sample PO',
                      text: buildSamplePoText(quotation),
                    },
                  ]}
                  extracting={extracting}
                  extractStatusMsg={extractStatusMsg}
                  progressAriaLabel="Analyzing Customer Purchase Order"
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
                          lineItemsCount: extractionMeta.items.length,
                          missingFields: extractionMeta.missingFields,
                          understandingTitle: 'AI PO Summary:',
                          understandingText: extractionMeta.documentUnderstanding,
                          clarificationsTitle: 'Items to Check:',
                          clarificationQuestions: extractionMeta.clarificationQuestions,
                          aiNotice: extractionMeta.aiNotice,
                        }
                      : null
                  }
                />
              </section>

              {errors.length > 0 && (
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
                  <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                    Please check these required items before starting the project:
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '18px' }}>
                    {errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {differenceFlags.length > 0 && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    fontSize: '12px',
                    color: '#92400e',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      marginBottom: '4px',
                    }}
                  >
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>
                      Differences vs Quotation Found (Customer PO terms take priority):
                    </span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: '18px' }}>
                    {differenceFlags.map((flag, i) => (
                      <li key={i}>{flag}</li>
                    ))}
                  </ul>
                </div>
              )}

              <section className="po-section-card" aria-labelledby="po-sec-details">
                <div className="po-section-header">
                  <div className="po-section-title-group">
                    <span className="po-section-num" aria-hidden="true">2</span>
                    <h3 id="po-sec-details" className="po-section-title">
                      PO Details, Schedule &amp; Project Setup
                    </h3>
                  </div>
                  <p className="po-required-note">
                    Fields marked <span className="po-required-star" aria-hidden="true">*</span> are required.
                  </p>
                </div>

                <div className="po-form-grid">
                  <div className="po-field po-span-2">
                    <label htmlFor="po-num" className="po-field-label">
                      Customer PO Number <span className="po-required-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={poNumInputRef}
                      id="po-num"
                      className="form-input"
                      required
                      aria-invalid={showPoNumberErr ? 'true' : 'false'}
                      aria-describedby={showPoNumberErr ? 'po-num-err' : undefined}
                      value={poNumber}
                      onBlur={() => setTouchedFields((prev) => ({ ...prev, poNumber: true }))}
                      onChange={(e) => setPoNumber(e.target.value)}
                      placeholder="e.g. PO/BHEL/2026/882"
                    />
                    {showPoNumberErr && (
                      <span id="po-num-err" className="po-field-error">
                        Enter the confirmed PO number from the customer.
                      </span>
                    )}
                  </div>

                  <div className="po-field po-span-1">
                    <label htmlFor="po-date" className="po-field-label">
                      PO Date
                    </label>
                    <CrmDatePicker id="po-date" value={poDate} onChange={setPoDate} />
                  </div>

                  <div className="po-field po-span-1">
                    <label htmlFor="po-deliv" className="po-field-label">
                      Delivery Deadline
                    </label>
                    <CrmDatePicker id="po-deliv" value={deliveryDeadline} onChange={setDeliveryDeadline} />
                  </div>

                  <div className="po-field po-span-2">
                    <label htmlFor="po-proj" className="po-field-label">
                      Project Title <span className="po-required-star" aria-hidden="true">*</span>
                    </label>
                    <ExpandableFieldWrap
                      value={projectName}
                      label="Project Title"
                      minExpandLength={44}
                      onOpenEditor={() =>
                        setExpandedFieldTarget({
                          id: 'po-proj',
                          label: 'Project Title',
                          subtitle: 'Edit full project title carried into Planning & Finance.',
                          value: projectName,
                          placeholder: 'e.g. AGX — Isolation Transformer 200kVA Supply',
                          onApply: setProjectName,
                        })
                      }
                    >
                      <input
                        ref={projNameInputRef}
                        id="po-proj"
                        className="form-input"
                        required
                        aria-invalid={showProjectNameErr ? 'true' : 'false'}
                        aria-describedby={showProjectNameErr ? 'po-proj-err' : undefined}
                        value={projectName}
                        onBlur={() => setTouchedFields((prev) => ({ ...prev, projectName: true }))}
                        onChange={(e) => setProjectName(e.target.value)}
                      />
                    </ExpandableFieldWrap>
                    {showProjectNameErr && (
                      <span id="po-proj-err" className="po-field-error">
                        Enter a project title so teams can track this order.
                      </span>
                    )}
                  </div>

                  <div className="po-field po-span-1">
                    <label htmlFor="po-vert" className="po-field-label">
                      Business Vertical
                    </label>
                    <select
                      id="po-vert"
                      className="form-select"
                      value={vertical}
                      onChange={(e) => setVertical(e.target.value as BusinessVertical)}
                    >
                      <option value="Fabrication">Fabrication</option>
                      <option value="Machine Shop">Machine Shop</option>
                      <option value="Civil Construction">Civil Construction</option>
                      <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                    </select>
                  </div>

                  <div className="po-field po-span-1">
                    <label htmlFor="po-owner" className="po-field-label">
                      Project Manager
                    </label>
                    <select
                      id="po-owner"
                      className="form-select"
                      value={owner}
                      onChange={(e) => setOwner(e.target.value)}
                    >
                      {users.map((u) => {
                        const label = `${u.name} (${u.role})`;
                        return (
                          <option key={u.id} value={label}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="po-field po-span-2">
                    <label htmlFor="po-payterms" className="po-field-label">
                      PO Payment Terms
                    </label>
                    <ExpandableFieldWrap
                      value={paymentTerms}
                      label="PO Payment Terms"
                      minExpandLength={68}
                      onOpenEditor={() =>
                        setExpandedFieldTarget({
                          id: 'po-payterms',
                          label: 'PO Payment Terms',
                          subtitle: 'Review or edit contractual payment milestones from the Customer PO.',
                          value: paymentTerms,
                          placeholder: 'e.g. 30% Advance, 60% FAT, 10% Commissioning',
                          multiline: true,
                          onApply: setPaymentTerms,
                        })
                      }
                    >
                      <textarea
                        id="po-payterms"
                        className="form-textarea rfq-autofit-textarea"
                        rows={1}
                        value={paymentTerms}
                        onChange={(e) => setPaymentTerms(e.target.value)}
                        placeholder="e.g. 30% Advance with PO, 60% against FAT, 10% after Commissioning"
                      />
                    </ExpandableFieldWrap>
                  </div>

                  <div className="po-field po-span-2">
                    <label htmlFor="po-budget" className="po-field-label">
                      Target Cost Budget (₹) <span className="po-required-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={budgetInputRef}
                      id="po-budget"
                      className="form-input tabular-nums"
                      type="number"
                      min={1}
                      required
                      aria-invalid={showBudgetErr ? 'true' : 'false'}
                      aria-describedby={showBudgetErr ? 'po-budget-err' : 'po-budget-hint'}
                      value={targetBudget}
                      onBlur={() => setTouchedFields((prev) => ({ ...prev, targetBudget: true }))}
                      onChange={(e) => setTargetBudget(Number(e.target.value))}
                    />
                    {showBudgetErr ? (
                      <span id="po-budget-err" className="po-field-error">
                        Enter a cost budget above ₹0.
                      </span>
                    ) : (
                      <div id="po-budget-hint" className="po-field-hint">
                        <span>{budgetSharePct}% of PO basic value</span>
                        <span
                          className={`po-margin-chip ${
                            estMarginPct >= 15 ? 'is-healthy' : estMarginPct <= 0 ? 'is-tight' : ''
                          }`}
                        >
                          Est. Margin: {estMarginPct.toFixed(1)}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="po-section-card" aria-labelledby="po-sec-items">
                <div className="po-section-header">
                  <div className="po-section-title-group">
                    <span className="po-section-num" aria-hidden="true">3</span>
                    <h3 id="po-sec-items" className="po-section-title">
                      PO Line Items ({poItems.length})
                    </h3>
                    <span className="po-section-hint">
                      Review contractual quantities, rates, and specs below
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={addPoItem}
                    style={{
                      fontSize: '11.5px',
                      padding: '5px 11px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>Add Line Item</span>
                  </button>
                </div>

                <div
                  className="po-table-region"
                  tabIndex={0}
                  role="region"
                  aria-label="Customer PO line items"
                >
                  <table
                    className="po-line-table"
                    style={
                      {
                        '--label-2': "'Description & Specs'",
                        '--label-3': "'Qty'",
                        '--label-4': "'UOM'",
                        '--label-5': "'Contract Rate (₹)'",
                        '--label-6': "'GST %'",
                        '--label-7': "'Contract Total'",
                        '--label-8': "'Quote Check'",
                      } as React.CSSProperties
                    }
                  >
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '36px' }}>#</th>
                        <th scope="col">PO Description &amp; Specs</th>
                        <th scope="col" style={{ width: '68px' }}>Qty</th>
                        <th scope="col" style={{ width: '74px' }}>UOM</th>
                        <th scope="col" style={{ width: '112px' }}>Contract Rate (₹)</th>
                        <th scope="col" style={{ width: '66px' }}>GST %</th>
                        <th scope="col" style={{ width: '118px', textAlign: 'right' }}>
                          Contract Total
                        </th>
                        <th scope="col" style={{ width: '146px' }}>Quote Check</th>
                        <th scope="col" style={{ width: '40px' }} aria-label="Remove item"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {poItems.map((it, idx) => {
                        const varianceClass =
                          it.matchStatus === 'Added in PO'
                            ? 'is-added'
                            : it.varianceNote && it.varianceNote !== 'Matches Quotation'
                              ? 'is-changed'
                              : 'is-match';
                        return (
                          <tr key={it.id}>
                            <th scope="row" className="po-cell-num" style={{ paddingTop: '14px', color: '#6f5243' }}>
                              {idx + 1}
                            </th>
                            <td>
                              <div className="po-spec-stack">
                                <ExpandableFieldWrap
                                  value={it.description}
                                  label={`PO Line ${idx + 1} Description`}
                                  minExpandLength={70}
                                  onOpenEditor={() =>
                                    setExpandedFieldTarget({
                                      id: `po-line-${idx}-desc`,
                                      label: `PO Line #${idx + 1} — Description`,
                                      subtitle: `Edit full contractual description for PO item #${idx + 1}.`,
                                      value: it.description,
                                      placeholder: 'Contractual PO line description',
                                      multiline: true,
                                      onApply: (val) => updatePoItem(idx, 'description', val),
                                      onDeleteRow:
                                        poItems.length > 1 ? () => removePoItem(idx) : undefined,
                                      deleteRowLabel: `PO Line #${idx + 1}`,
                                    })
                                  }
                                >
                                  <textarea
                                    className="form-input rfq-autofit-textarea"
                                    rows={1}
                                    aria-label={`PO Line ${idx + 1} Description`}
                                    style={{ padding: '6px 8px', fontSize: '12px', fontWeight: 600 }}
                                    value={it.description}
                                    onChange={(e) => updatePoItem(idx, 'description', e.target.value)}
                                    placeholder="Item description"
                                  />
                                </ExpandableFieldWrap>
                                <ExpandableFieldWrap
                                  value={it.specifications || ''}
                                  label={`PO Line ${idx + 1} Specifications`}
                                  minExpandLength={76}
                                  onOpenEditor={() =>
                                    setExpandedFieldTarget({
                                      id: `po-line-${idx}-spec`,
                                      label: `PO Line #${idx + 1} — Specifications`,
                                      subtitle: `Edit contract specs, drawing refs, or delivery clauses for PO line #${idx + 1}.`,
                                      value: it.specifications || '',
                                      placeholder: 'Contract specs / drawing ref',
                                      multiline: true,
                                      onApply: (val) => updatePoItem(idx, 'specifications', val),
                                      onDeleteRow:
                                        poItems.length > 1 ? () => removePoItem(idx) : undefined,
                                      deleteRowLabel: `PO Line #${idx + 1}`,
                                    })
                                  }
                                >
                                  <textarea
                                    className="form-input rfq-autofit-textarea po-spec-textarea"
                                    rows={1}
                                    aria-label={`PO Line ${idx + 1} Specifications`}
                                    style={{ padding: '5px 8px' }}
                                    value={it.specifications || ''}
                                    onChange={(e) => updatePoItem(idx, 'specifications', e.target.value)}
                                    placeholder="Make, technical specs, or drawing reference"
                                  />
                                </ExpandableFieldWrap>
                              </div>
                            </td>
                            <td>
                              <input
                                type="number"
                                step="any"
                                min={0.01}
                                aria-label={`PO Line ${idx + 1} Qty`}
                                className="form-input po-cell-num"
                                style={{ padding: '6px 8px', fontSize: '12px' }}
                                value={it.qty}
                                onChange={(e) => updatePoItem(idx, 'qty', Number(e.target.value))}
                              />
                            </td>
                            <td>
                              <input
                                className="form-input"
                                aria-label={`PO Line ${idx + 1} UOM`}
                                style={{ padding: '6px 8px', fontSize: '12px' }}
                                value={it.uom}
                                onChange={(e) => updatePoItem(idx, 'uom', e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label={`PO Line ${idx + 1} Contract Rate`}
                                className="form-input po-cell-num"
                                style={{ padding: '6px 8px', fontSize: '12px' }}
                                value={it.unitPrice}
                                onChange={(e) =>
                                  updatePoItem(idx, 'unitPrice', Number(e.target.value))
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min={0}
                                max={28}
                                aria-label={`PO Line ${idx + 1} GST Percent`}
                                className="form-input po-cell-num"
                                style={{ padding: '6px 8px', fontSize: '12px' }}
                                value={it.taxRate ?? 18}
                                onChange={(e) => updatePoItem(idx, 'taxRate', Number(e.target.value))}
                              />
                            </td>
                            <td
                              className="po-cell-num"
                              style={{
                                textAlign: 'right',
                                fontWeight: 700,
                                color: '#2b1408',
                                paddingTop: '14px',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {formatMoney(it.totalAmount)}
                            </td>
                            <td style={{ paddingTop: '12px' }}>
                              <span className={`po-variance-pill ${varianceClass}`}>
                                {it.varianceNote === 'Matches Quotation'
                                  ? 'Matches Quote'
                                  : it.varianceNote || 'Contractual'}
                              </span>
                            </td>
                            <td style={{ paddingTop: '10px', textAlign: 'center' }}>
                              <button
                                type="button"
                                className="po-row-delete-btn"
                                onClick={() => removePoItem(idx)}
                                disabled={poItems.length <= 1}
                                aria-label={`Remove PO item ${idx + 1}`}
                                title={
                                  poItems.length <= 1
                                    ? 'At least one PO item is required'
                                    : `Remove PO item ${idx + 1}`
                                }
                                style={{
                                  opacity: poItems.length <= 1 ? 0.35 : 1,
                                  cursor: poItems.length <= 1 ? 'not-allowed' : 'pointer',
                                }}
                              >
                                <Trash2 size={15} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <div className="po-totals-bar">
                    <div className="po-quote-compare">
                      <span>
                        Original Quote:{' '}
                        <strong className="po-cell-num" style={{ color: '#2b1408' }}>
                          {formatMoney(quoteGrandTotal)}
                        </strong>
                      </span>
                      {Math.abs(poGrandTotal - quoteGrandTotal) < 1 ? (
                        <span className="po-variance-pill is-match">Matches Quote Total</span>
                      ) : (
                        <span className="po-variance-pill is-changed po-cell-num">
                          {poGrandTotal > quoteGrandTotal ? '+' : '−'}
                          {formatMoney(Math.abs(poGrandTotal - quoteGrandTotal))} vs Quote
                        </span>
                      )}
                    </div>

                    <div className="po-totals-values po-cell-num">
                      <span className="po-total-item">
                        <span>Basic:</span>
                        <strong>{formatMoney(poSubtotal)}</strong>
                      </span>
                      <span className="po-total-item">
                        <span>GST:</span>
                        <strong>{formatMoney(poTax)}</strong>
                      </span>
                      <span className="po-total-grand">
                        <span>Confirmed PO Value:</span>
                        <strong>{formatMoney(poGrandTotal)}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {kickoffGateGroups.length > 0 && (
                <section className="po-section-card" aria-labelledby="po-sec-gates">
                  <div className="po-section-header">
                    <div className="po-section-title-group">
                      <span className="po-section-num" aria-hidden="true">4</span>
                      <h4 id="po-sec-gates" className="po-section-title">
                        Pre-Project Kickoff Clearance Gates
                      </h4>
                    </div>
                    <span className="po-section-hint">Mandatory checkpoints locked before releasing job to production</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                    {kickoffGateGroups.map((grp) => (
                      <div key={grp.id} style={{ background: '#fdfaf8', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px' }}>
                        <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#2b1408', marginBottom: '6px' }}>
                          {grp.name}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {grp.gates.map((gate) => (
                            <label key={gate.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', fontSize: '11.5px', color: '#334155', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={gate.checked}
                                onChange={() =>
                                  setKickoffGateGroups((prev) =>
                                    prev.map((g) =>
                                      g.id !== grp.id
                                        ? g
                                        : { ...g, gates: g.gates.map((x) => (x.id === gate.id ? { ...x, checked: !x.checked } : x)) }
                                    )
                                  )
                                }
                                style={{ marginTop: '2px' }}
                              />
                              <span>
                                {gate.label}
                                {gate.isRequired && <span className="po-required-star" aria-label="mandatory"> *</span>}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            <div className="po-footer-bar">
              <div className="po-footer-status" role="status" aria-live="polite">
                {!poNumber.trim() || !projectName.trim() || targetBudget <= 0
                  ? 'Fill all required * boxes to confirm the order (PO file is optional).'
                  : poFile
                    ? 'Ready to lock PO baseline and create Project ID.'
                    : 'Manual entry ready — click Confirm to create Project ID without uploading a file.'}
              </div>
              <div className="po-footer-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-lime"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>Confirm PO &amp; Start Project</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>
        )}
      </NativeModalDialog>

      <FieldTextEditorDialog
        target={expandedFieldTarget}
        onClose={() => setExpandedFieldTarget(null)}
      />
    </>
  );
};
