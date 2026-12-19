import React, { useState, useEffect, useRef } from 'react';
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
  Lead,
  Quotation,
  QuotationLineItem,
} from '../types';
import { industrialStore } from '../services/store';
import { AiSettingsStatusDto, fetchAiSettings } from '../services/authClient';
import {
  QuotationExtractionResult,
  extractQuotationFromFileWithAi,
  extractQuotationFromTextWithAi,
} from '../services/documentExtractor';
import {
  computeDocumentTaxSummary,
  formatDocumentDate,
  formatMoney,
  numberToIndianCurrencyWords,
  resolveGstStateInfo
} from '../utils/documentFormatting';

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
  hsnSac: '995473',
  uom: 'Nos',
  qty: 1,
  unitCost: 0,
  unitPrice: 0,
  discountPercent: 0,
  totalCost: 0,
  totalPrice: 0,
  marginPercent: 0,
  taxRate: 18,
});

const hasMeaningfulLineItem = (it: QuotationLineItem): boolean =>
  Boolean(
    (it.description && it.description.trim().length > 0) ||
    (it.specifications && it.specifications.trim().length > 0) ||
    Number(it.unitCost) > 0 ||
    Number(it.unitPrice) > 0
  );

const SAMPLE_QUOTATION_TEXT = `Customer: Kirloskar Pneumatic Co. Ltd.
Contact Person: Vikram Deshmukh
Email: vikram.deshmukh@kirloskarpneumatic.com
Phone: +91 98220 44120
GSTIN: 27AAACK7312L1Z5
Address: Hadapsar Industrial Estate, Pune - 411013, Maharashtra
Enquiry Ref: KPCL-ENQ-2026-308
Lead Time: 5 Weeks
Payment Terms: 30% Advance with PO, 60% against FAT, 10% after Commissioning

BOQ Items:
1. Heavy Acoustic Canopy & Base Skid Frame (IS 2062 E250) | 2 Sets | Rate: 385000 | HSN: 841490
2. Dynamic Rotor Balancing & Dimensional CMM Report | 1 Lot | Rate: 95000 | HSN: 998346`;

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

  const customers = industrialStore.getCustomers();
  const [attachedFile, setAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [rawPasteText, setRawPasteText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractStatusMsg, setExtractStatusMsg] = useState('');
  const [extractError, setExtractError] = useState<string | null>(null);
  const [clearedNotice, setClearedNotice] = useState('');
  const [extractionMeta, setExtractionMeta] = useState<QuotationExtractionResult | null>(null);
  const [pendingExtraction, setPendingExtraction] = useState<QuotationExtractionResult | null>(null);
  const [mergeResultNotice, setMergeResultNotice] = useState('');
  const [aiStatus, setAiStatus] = useState<AiSettingsStatusDto | null>(null);
  const [expandedFieldTarget, setExpandedFieldTarget] = useState<ExpandableFieldTarget | null>(null);

  const [leadId, setLeadId] = useState<string | undefined>(undefined);
  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerStateCode, setCustomerStateCode] = useState('27');
  const [projectTitle, setProjectTitle] = useState('');
  const [rfqNumber, setRfqNumber] = useState('');
  const [rfqDate, setRfqDate] = useState(new Date().toISOString().split('T')[0]);
  const [rfqFileName, setRfqFileName] = useState('');
  const [rfqSpecifications, setRfqSpecifications] = useState('');
  const [deliveryBasis, setDeliveryBasis] = useState('Ex-Works Ligent Machines Works (Moi, Pune - 410501)');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [leadTimeWeeks, setLeadTimeWeeks] = useState(6);
  const [validityDays, setValidityDays] = useState(30);
  const [paymentTerms, setPaymentTerms] = useState('30% Advance with PO, 60% against FAT, 10% on Delivery');
  const [termsAndConditions, setTermsAndConditions] = useState(
    'GST extra as applicable. Delivery Ex-Works Moi, Pune unless specified. Inspection & test certificates included.'
  );
  const [discountPercent, setDiscountPercent] = useState(0);
  const [revisionReason, setRevisionReason] = useState('');
  const [items, setItems] = useState<QuotationLineItem[]>([makeBlankRow(0)]);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState({
    cust: false,
    contact: false,
    revReason: false,
  });

  const custInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);
  const revReasonRef = useRef<HTMLInputElement>(null);
  const pendingChoiceRef = useRef<HTMLDivElement>(null);

  const applyCustomerFromMaster = (company: string) => {
    const cust = customers.find(c => c.companyName === company);
    if (!cust) return;
    setCustomerName(cust.companyName);
    setContactPerson(cust.contactPerson || '');
    setCustomerEmail(cust.email || '');
    setCustomerPhone(cust.phone || '');
    setCustomerGstin(cust.gstin || '');
    setCustomerAddress(cust.address || '');
    setCustomerStateCode(resolveGstStateInfo(cust.gstin, cust.stateCode, cust.stateName).code);
    setVertical(cust.vertical);
    if (cust.paymentTerms) setPaymentTerms(cust.paymentTerms);
  };

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setSubmitAttempted(false);
    setTouchedFields({ cust: false, contact: false, revReason: false });
    setAttachedFile(null);
    setRawPasteText('');
    setExtracting(false);
    setExtractStatusMsg('');
    setExtractError(null);
    setClearedNotice('');
    setExtractionMeta(null);
    setPendingExtraction(null);
    setMergeResultNotice('');
    setExpandedFieldTarget(null);

    let cancelled = false;
    fetchAiSettings(false)
      .then(({ settings }) => {
        if (!cancelled) setAiStatus(settings);
      })
      .catch(() => {
        // Non-blocking AI status check
      });

    if ((mode === 'edit' || mode === 'revise') && existingQuote) {
      setLeadId(existingQuote.leadId);
      setCustomerName(existingQuote.customerName || '');
      setContactPerson(existingQuote.contactPerson || '');
      setCustomerEmail(existingQuote.customerEmail || '');
      setCustomerPhone(existingQuote.customerPhone || '');
      setCustomerGstin(existingQuote.customerGstin || '');
      setCustomerAddress(existingQuote.customerAddress || '');
      setCustomerStateCode(resolveGstStateInfo(existingQuote.customerGstin, existingQuote.customerStateCode).code);
      setProjectTitle(existingQuote.projectTitle || '');
      setRfqNumber(existingQuote.rfqNumber || '');
      setRfqDate(existingQuote.rfqDate || existingQuote.date || new Date().toISOString().split('T')[0]);
      setRfqFileName(existingQuote.rfqFileName || '');
      setRfqSpecifications(existingQuote.rfqSpecifications || '');
      setDeliveryBasis(existingQuote.deliveryBasis || 'Ex-Works Ligent Machines Works (Moi, Pune - 410501)');
      setVertical(existingQuote.vertical || 'Fabrication');
      setLeadTimeWeeks(existingQuote.deliveryWeeks || 6);
      setValidityDays(existingQuote.validityDays || 30);
      setPaymentTerms(existingQuote.paymentTerms || 'Net 30 Days');
      setTermsAndConditions(existingQuote.termsAndConditions || 'GST extra as applicable. Delivery Ex-Works Moi, Pune.');
      setDiscountPercent(existingQuote.discountPercent || 0);
      setRevisionReason('');
      setItems(
        existingQuote.items && existingQuote.items.length > 0
          ? existingQuote.items.map(it => ({ ...it }))
          : [makeBlankRow(0)]
      );
      return () => {
        cancelled = true;
      };
    }

    if (initialLead) {
      setLeadId(initialLead.id);
      setCustomerName(initialLead.companyName || '');
      setContactPerson(initialLead.contactPerson || '');
      setCustomerEmail(initialLead.email || '');
      setCustomerPhone(initialLead.phone || '');
      setCustomerGstin(initialLead.customerGstin || '');
      setCustomerAddress(initialLead.customerAddress || initialLead.location || '');
      setCustomerStateCode(resolveGstStateInfo(initialLead.customerGstin).code);
      setProjectTitle(initialLead.rfqTitle || '');
      setRfqNumber(initialLead.rfqNumber || '');
      setRfqDate(new Date().toISOString().split('T')[0]);
      setRfqFileName(initialLead.rfqFileName || initialLead.drawingRef || '');
      setRfqSpecifications(initialLead.technicalScope || '');
      setDeliveryBasis('Ex-Works Ligent Machines Works (Moi, Pune - 410501)');
      setVertical(initialLead.vertical || 'Fabrication');
      setLeadTimeWeeks(6);
      setValidityDays(30);
      setDiscountPercent(0);
      setPaymentTerms(initialPaymentTerms || initialLead.paymentTerms || '30% Advance with PO, 60% against Dispatch, 10% Commissioning');
      setTermsAndConditions('GST extra as applicable. Delivery Ex-Works Moi, Pune unless specified. Inspection & test certificates included.');
      setRevisionReason('');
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
      setCustomerStateCode('27');
      setProjectTitle('');
      setRfqNumber('');
      setRfqDate(new Date().toISOString().split('T')[0]);
      setRfqFileName('');
      setRfqSpecifications('');
      setDeliveryBasis('Ex-Works Ligent Machines Works (Moi, Pune - 410501)');
      setVertical('Fabrication');
      setLeadTimeWeeks(6);
      setValidityDays(30);
      setPaymentTerms('30% Advance with PO, 60% against FAT, 10% on Delivery');
      setTermsAndConditions('GST extra as applicable. Delivery Ex-Works Moi, Pune unless specified. Inspection & test certificates included.');
      setRevisionReason('');
      setDiscountPercent(0);
      setItems([makeBlankRow(0)]);
    }

    return () => {
      cancelled = true;
    };
  }, [open, mode, existingQuote, initialLead, initialItems, initialPaymentTerms]);

  useEffect(() => {
    if (!pendingExtraction) return;
    pendingChoiceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    pendingChoiceRef.current?.focus();
  }, [pendingExtraction]);

  const commitQuotationExtraction = (
    res: QuotationExtractionResult,
    itemMergeMode: 'replace' | 'add'
  ) => {
    const existingFilled = items.filter(hasMeaningfulLineItem);
    const incomingItems = res.lineItems && res.lineItems.length > 0 ? res.lineItems : [];
    const stamp = Date.now();
    const freshIncoming = incomingItems.map((it, idx) => ({
      ...it,
      id: `q-ai-${stamp}-${idx}`,
    }));

    setClearedNotice('');
    setExtractError(null);
    setPendingExtraction(null);
    setExtractionMeta(res);

    // When adding items to an existing lead/quotation, keep filled customer details untouched
    // and only fill fields that are still blank. When replacing, update extracted fields directly.
    const onlyIfBlank = itemMergeMode === 'add';
    if (res.customerName && (!onlyIfBlank || !customerName.trim())) setCustomerName(res.customerName);
    if (res.contactPerson && (!onlyIfBlank || !contactPerson.trim())) setContactPerson(res.contactPerson);
    if (res.email && (!onlyIfBlank || !customerEmail.trim())) setCustomerEmail(res.email);
    if (res.phone && (!onlyIfBlank || !customerPhone.trim())) setCustomerPhone(res.phone);
    if (res.gstin && (!onlyIfBlank || !customerGstin.trim())) setCustomerGstin(res.gstin);
    if (res.address && (!onlyIfBlank || !customerAddress.trim())) setCustomerAddress(res.address);
    const resolvedState = resolveGstStateInfo(res.gstin, res.stateCode).code;
    if (resolvedState && (!onlyIfBlank || !customerGstin.trim())) setCustomerStateCode(resolvedState);
    if (res.sourceFileName && (!onlyIfBlank || !rfqFileName.trim())) setRfqFileName(res.sourceFileName);
    if (res.documentUnderstanding) {
      if (!onlyIfBlank || !rfqSpecifications.trim()) {
        setRfqSpecifications(res.documentUnderstanding.slice(0, 500));
      }
      if (!projectTitle.trim()) setProjectTitle(res.documentUnderstanding.slice(0, 90));
    }
    if (res.rfqNumber && (!onlyIfBlank || !rfqNumber.trim())) setRfqNumber(res.rfqNumber);
    if (res.rfqDate && (!onlyIfBlank || !rfqDate.trim())) setRfqDate(res.rfqDate);
    if (res.vertical && !onlyIfBlank) setVertical(res.vertical);
    if (res.deliveryWeeks > 0 && !onlyIfBlank) setLeadTimeWeeks(res.deliveryWeeks);
    if (res.validityDays > 0 && !onlyIfBlank) setValidityDays(res.validityDays);
    if (res.deliveryBasis && (!onlyIfBlank || !deliveryBasis.trim())) setDeliveryBasis(res.deliveryBasis);
    if (res.discountPercent > 0 && !onlyIfBlank) setDiscountPercent(res.discountPercent);
    if (res.paymentTerms && (!onlyIfBlank || !paymentTerms.trim())) setPaymentTerms(res.paymentTerms);
    if (res.termsAndConditions && (!onlyIfBlank || !termsAndConditions.trim())) {
      setTermsAndConditions(res.termsAndConditions);
    }

    if (freshIncoming.length > 0) {
      if (itemMergeMode === 'add' && existingFilled.length > 0) {
        setItems([...existingFilled, ...freshIncoming]);
        setMergeResultNotice(
          `Added ${freshIncoming.length} new ${freshIncoming.length === 1 ? 'item' : 'items'} below your ${existingFilled.length} existing ${existingFilled.length === 1 ? 'item' : 'items'} (${existingFilled.length + freshIncoming.length} total).`
        );
      } else {
        setItems(freshIncoming);
        setMergeResultNotice(
          existingFilled.length > 0
            ? `Replaced ${existingFilled.length} existing ${existingFilled.length === 1 ? 'item' : 'items'} with ${freshIncoming.length} ${freshIncoming.length === 1 ? 'item' : 'items'} from "${res.sourceFileName || 'document'}".`
            : ''
        );
      }
    } else {
      setMergeResultNotice('');
    }

    if (mode === 'revise' && !revisionReason.trim() && res.documentUnderstanding) {
      setRevisionReason(res.documentUnderstanding.slice(0, 180));
    }
    setErrors([]);
  };

  const applyQuotationExtraction = (res: QuotationExtractionResult) => {
    setClearedNotice('');
    setExtractError(null);
    setMergeResultNotice('');
    const existingFilledCount = items.filter(hasMeaningfulLineItem).length;
    const incomingCount = res.lineItems ? res.lineItems.length : 0;

    // Ask the user before overwriting items when this lead/quotation already has rows listed
    if (existingFilledCount > 0 && incomingCount > 0) {
      setPendingExtraction(res);
      return;
    }

    commitQuotationExtraction(res, 'replace');
  };

  const handleCancelPendingExtraction = () => {
    setPendingExtraction(null);
    setAttachedFile(null);
    setMergeResultNotice('Import cancelled. Your existing items were kept untouched.');
  };

  const handleQuotationFileSelected = async (meta: AttachedFileMeta) => {
    setAttachedFile(meta);
    if (!meta.rawFile) return;
    setExtracting(true);
    setExtractError(null);
    setPendingExtraction(null);
    setMergeResultNotice('');
    setExtractStatusMsg(`Reading ${meta.name}...`);
    try {
      const result = await extractQuotationFromFileWithAi(
        meta.rawFile,
        customers,
        (msg) => setExtractStatusMsg(msg)
      );
      applyQuotationExtraction(result);
    } catch (err: any) {
      setExtractError(err?.message || `Failed to read "${meta.name}". Please enter quotation items manually.`);
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
    }
  };

  const handleParseQuotationText = async (
    textToParse: string,
    label = 'Email_or_WhatsApp_Quote.txt'
  ) => {
    if (!textToParse.trim()) return;
    setExtracting(true);
    setExtractError(null);
    setPendingExtraction(null);
    setMergeResultNotice('');
    setExtractStatusMsg('Analyzing pasted document with OpenRouter AI...');
    try {
      const result = await extractQuotationFromTextWithAi(
        textToParse,
        label,
        'WhatsApp / Email Text',
        customers,
        { onStatus: (msg) => setExtractStatusMsg(msg) }
      );
      applyQuotationExtraction(result);
    } catch (err: any) {
      setExtractError(err?.message || 'Failed to parse document text. Please enter quotation items manually.');
    } finally {
      setExtracting(false);
      setExtractStatusMsg('');
    }
  };

  const handleResetAiAndBlankFields = () => {
    setAttachedFile(null);
    setRawPasteText('');
    setExtractionMeta(null);
    setPendingExtraction(null);
    setMergeResultNotice('');
    setExtractStatusMsg('');
    setExtractError(null);
    setErrors([]);
    setSubmitAttempted(false);
    if (mode === 'create' && !initialLead) {
      setCustomerName('');
      setContactPerson('');
      setCustomerEmail('');
      setCustomerPhone('');
      setCustomerGstin('');
      setCustomerAddress('');
      setCustomerStateCode('27');
      setRfqNumber('');
      setRfqDate(new Date().toISOString().split('T')[0]);
      setVertical('Fabrication');
      setLeadTimeWeeks(6);
      setValidityDays(30);
      setDiscountPercent(0);
      setItems([makeBlankRow(0)]);
    }
    setClearedNotice(
      mode === 'create' && !initialLead
        ? 'All quotation fields cleared.'
        : 'AI import banner cleared.'
    );
  };

  const updateRow = (idx: number, field: keyof QuotationLineItem, value: string | number) => {
    setItems(prev => {
      const next = [...prev];
      const row = { ...next[idx], [field]: value };
      const qty = Number(row.qty) || 0;
      const unitCost = Number(row.unitCost) || 0;
      const unitPrice = Number(row.unitPrice) || 0;
      const lineDisc = Math.max(0, Math.min(100, Number(row.discountPercent) || 0));
      row.totalCost = qty * unitCost;
      row.totalPrice = Number((qty * unitPrice * (1 - lineDisc / 100)).toFixed(2));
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

  const sellerState = resolveGstStateInfo(sysSettings.companyGstin, sysSettings.stateCode, sysSettings.stateName, '27');
  const partyState = resolveGstStateInfo(customerGstin, customerStateCode, undefined, sellerState.code);
  const taxSummary = computeDocumentTaxSummary(
    items.map(it => ({
      qty: it.qty,
      rate: it.unitPrice,
      discountPercent: it.discountPercent,
      taxRate: it.taxRate
    })),
    sellerState.code,
    partyState.code,
    discountPercent
  );
  const totalCost = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unitCost) || 0), 0);
  const discountedSubtotal = taxSummary.taxableSubtotal;
  const gstAmount = taxSummary.totalTax;
  const grandTotal = taxSummary.grandTotal;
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
        'Compulsory Costing Gate: Every line item must have Qty > 0, Internal Unit Purchase Cost > ₹0, and Selling Unit Rate > ₹0 before advancing to the next stage.'
      );
    }
    if (mode === 'revise' && !revisionReason.trim()) {
      errs.push('Please enter a Revision Reason describing what the customer requested.');
    }

    if (errs.length > 0) {
      setErrors(errs);
      if (!customerName.trim()) custInputRef.current?.focus();
      else if (!contactPerson.trim()) contactInputRef.current?.focus();
      else if (mode === 'revise' && !revisionReason.trim()) revReasonRef.current?.focus();
      return;
    }

    const cleanItems: QuotationLineItem[] = items
      .filter(it => it.description.trim())
      .map(it => {
        const qty = Number(it.qty) || 0;
        const unitCost = Number(it.unitCost) || 0;
        const unitPrice = Number(it.unitPrice) || 0;
        const lineDisc = Math.max(0, Math.min(100, Number(it.discountPercent) || 0));
        const totalC = qty * unitCost;
        const totalP = Number((qty * unitPrice * (1 - lineDisc / 100)).toFixed(2));
        return {
          ...it,
          qty,
          unitCost,
          unitPrice,
          discountPercent: lineDisc,
          totalCost: totalC,
          totalPrice: totalP,
          marginPercent: totalP > 0 ? ((totalP - totalC) / totalP) * 100 : 0,
        };
      });

    if (mode === 'create') {
      const created = industrialStore.createQuotation({
        leadId,
        projectTitle: projectTitle.trim() || undefined,
        customerName: customerName.trim(),
        contactPerson: contactPerson.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        customerGstin: customerGstin.trim(),
        customerAddress: customerAddress.trim(),
        customerStateCode: partyState.code,
        customerStateName: partyState.name,
        rfqNumber: rfqNumber.trim() || undefined,
        rfqDate: rfqDate || undefined,
        rfqFileName: rfqFileName.trim() || undefined,
        rfqSpecifications: rfqSpecifications.trim() || undefined,
        deliveryBasis: deliveryBasis.trim() || undefined,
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
      onSaved(created, openShareAfter && created.status === 'Sent');
      onClose();
      return;
    }

    if (mode === 'edit' && existingQuote) {
      const res = industrialStore.updateQuotation(
        existingQuote.id,
        {
          projectTitle: projectTitle.trim() || undefined,
          customerName: customerName.trim(),
          contactPerson: contactPerson.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          customerGstin: customerGstin.trim(),
          customerAddress: customerAddress.trim(),
          customerStateCode: partyState.code,
          customerStateName: partyState.name,
          rfqNumber: rfqNumber.trim() || undefined,
          rfqDate: rfqDate || undefined,
          rfqFileName: rfqFileName.trim() || undefined,
          rfqSpecifications: rfqSpecifications.trim() || undefined,
          deliveryBasis: deliveryBasis.trim() || undefined,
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
      onSaved(res.quotation, openShareAfter && (res.quotation.status === 'Sent' || res.quotation.status === 'Approved'));
      onClose();
      return;
    }

    if (mode === 'revise' && existingQuote) {
      const revised = industrialStore.createQuotationRevision(
        existingQuote.id,
        {
          projectTitle: projectTitle.trim() || undefined,
          customerName: customerName.trim(),
          contactPerson: contactPerson.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          customerGstin: customerGstin.trim(),
          customerAddress: customerAddress.trim(),
          customerStateCode: partyState.code,
          customerStateName: partyState.name,
          rfqNumber: rfqNumber.trim() || undefined,
          rfqDate: rfqDate || undefined,
          rfqFileName: rfqFileName.trim() || undefined,
          rfqSpecifications: rfqSpecifications.trim() || undefined,
          deliveryBasis: deliveryBasis.trim() || undefined,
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
          onSaved(progressed.quotation, openShareAfter && (progressed.quotation.status === 'Sent' || progressed.quotation.status === 'Approved'));
          onClose();
          return;
        }
      }
      onSaved(revised, openShareAfter && (revised.status === 'Sent' || revised.status === 'Approved'));
      onClose();
    }
  };

  const showCustErr = (touchedFields.cust || submitAttempted) && !customerName.trim();
  const showContactErr = (touchedFields.contact || submitAttempted) && !contactPerson.trim();
  const showRevReasonErr = mode === 'revise' && (touchedFields.revReason || submitAttempted) && !revisionReason.trim();
  const step1Done = Boolean(customerName.trim()) && Boolean(contactPerson.trim());
  const step2Done = Boolean(paymentTerms.trim()) && Boolean(termsAndConditions.trim());

  return (
    <>
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="editable-quote-title"
      className="pdm-subdialog po-init-dialog sales-modal-lg"
      style={{ padding: 0 }}
    >
      <div className="po-dialog-shell">
        <div className="po-dialog-header">
          <div className="po-header-lead">
            <div className="po-header-icon">
              <FileText size={18} aria-hidden="true" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="po-header-title-row">
                <h2 id="editable-quote-title" className="modal-title" style={{ margin: 0, fontSize: '16px', color: '#2b1408' }}>
                  {mode === 'create'
                    ? 'Prepare Commercial Quotation'
                    : mode === 'revise'
                      ? `Create Revision (${existingQuote?.versionCode || existingQuote?.quotationNumber} → R${(existingQuote?.revisionNumber || 1) + 1})`
                      : `Edit Quotation (${existingQuote?.versionCode || existingQuote?.quotationNumber})`}
                </h2>
                <AiStatusBadge aiStatus={aiStatus} tone="porcelain" />
              </div>
              <p className="po-header-subtitle">
                {mode === 'revise'
                  ? 'Creates a new version (-R2, -R3) while keeping every earlier quote safely in audit history.'
                  : 'Fill customer info, set commercial terms, and price each line item below. Quote serial numbers generate automatically on save.'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleResetAiAndBlankFields}
              disabled={extracting}
              title={mode === 'create' && !initialLead ? 'Clear all quotation fields and AI import' : 'Clear AI import status'}
              style={{
                fontSize: '11.5px',
                padding: '5px 11px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{mode === 'create' && !initialLead ? 'Clear All' : 'Clear AI'}</span>
            </button>
            <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close quotation editor">
              ✕
            </button>
          </div>
        </div>

        <div className="po-step-bar" aria-label="Quotation preparation progress">
          <span className={`po-step-chip ${step1Done ? 'is-done' : 'is-active'}`}>
            <span className="po-step-dot">{step1Done ? '✓' : '1'}</span>
            <span>Customer &amp; Tax *</span>
          </span>
          <span className="po-step-connector" aria-hidden="true" />
          <span className={`po-step-chip ${step2Done ? 'is-done' : step1Done ? 'is-active' : ''}`}>
            <span className="po-step-dot">{step2Done ? '✓' : '2'}</span>
            <span>Commercial Terms</span>
          </span>
          <span className="po-step-connector" aria-hidden="true" />
          <span className={`po-step-chip ${allRowsCosted ? 'is-done' : 'is-active'}`}>
            <span className="po-step-dot">{allRowsCosted ? '✓' : '3'}</span>
            <span>BOQ &amp; Costing ({items.length})</span>
          </span>
        </div>

        <div className="po-dialog-body">
          <AiDocumentIntakePanel
            mode="compact-tabs"
            accentTone="porcelain"
            fileTabLabel="Upload RFQ / BOQ File"
            pasteTabLabel="Paste Customer Text"
            fileStepTitle="Upload RFQ / BOQ / Reference Quote"
            dropzoneTitle="Drop RFQ, Excel BOQ, Word, PDF, or Image to auto-fill Quotation"
            dropzoneDescription="PDF, Excel, Word, CSV, TXT, or Photo up to 25 MB"
            pasteStepTitle="Paste Email / WhatsApp Scope or Revision Message"
            pastePlaceholder="Paste customer inquiry, BOQ items, or revision email/WhatsApp text here..."
            extractButtonLabel="Analyze & Fill Quotation with AI"
            attachedFile={attachedFile}
            onFileSelected={handleQuotationFileSelected}
            onClearFile={() => setAttachedFile(null)}
            rawPasteText={rawPasteText}
            onPasteTextChange={setRawPasteText}
            onExtractText={(text, sampleName) =>
              void handleParseQuotationText(text, sampleName || 'Email_or_WhatsApp_Quote.txt')
            }
            samples={
              mode === 'create'
                ? [
                    {
                      label: 'Load a sample industrial BOQ inquiry to auto-fill this quotation',
                      buttonLabel: 'Try Sample BOQ',
                      text: SAMPLE_QUOTATION_TEXT,
                    },
                  ]
                : []
            }
            extracting={extracting}
            extractStatusMsg={extractStatusMsg}
            progressAriaLabel="Analyzing document for quotation"
            errorMessage={extractError}
            clearedNotice={clearedNotice}
            collapsible={true}
            defaultCollapsed={true}
            collapsedButtonLabel={
              mode === 'revise'
                ? 'Optional: Import Customer Revision Email / BOQ with AI'
                : 'Optional: Auto-Fill Quotation from File, Email, or WhatsApp'
            }
            collapsedSubLabel="Drop PDF, Excel BOQ, Word, Image, or paste customer text"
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
                    understandingTitle: 'AI Quotation Understanding:',
                    understandingText: extractionMeta.documentUnderstanding,
                    clarificationsTitle: 'Costing & Commercial Notes:',
                    clarificationQuestions: extractionMeta.clarificationQuestions,
                    aiNotice: extractionMeta.aiNotice,
                  }
                : null
            }
          />

          {pendingExtraction && (() => {
            const existingCount = items.filter(hasMeaningfulLineItem).length;
            const incomingItems = pendingExtraction.lineItems || [];
            const incomingCount = incomingItems.length;
            const previewItems = incomingItems.slice(0, 3);
            const extraCount = Math.max(0, incomingCount - previewItems.length);
            return (
              <div
                ref={pendingChoiceRef}
                tabIndex={-1}
                role="region"
                aria-labelledby="pending-autofill-choice-title"
                style={{
                  background: 'linear-gradient(135deg, #fffaf5 0%, #fff3e8 100%)',
                  border: '1.5px solid rgba(253, 103, 2, 0.45)',
                  borderRadius: '12px',
                  padding: '13px 15px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  outlineOffset: '2px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <div
                    style={{
                      width: '30px',
                      height: '30px',
                      borderRadius: '8px',
                      background: '#ffedd5',
                      color: '#c2410c',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '1px',
                    }}
                    aria-hidden="true"
                  >
                    <AlertTriangle size={16} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      id="pending-autofill-choice-title"
                      style={{ fontSize: '13.5px', fontWeight: 700, color: '#2b1408', lineHeight: 1.3 }}
                    >
                      Replace existing items or add to the list?
                    </div>
                    <div style={{ fontSize: '12px', color: '#5c3a28', marginTop: '3px', lineHeight: 1.45 }}>
                      Found <strong>{incomingCount}</strong> new {incomingCount === 1 ? 'item' : 'items'} in{' '}
                      <strong>&ldquo;{pendingExtraction.sourceFileName || 'this document'}&rdquo;</strong>. This quotation already has{' '}
                      <strong>{existingCount}</strong> {existingCount === 1 ? 'item' : 'items'} listed below. Your existing items won&rsquo;t change until you choose an option.
                    </div>
                    {previewItems.length > 0 && (
                      <div
                        style={{
                          marginTop: '7px',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.85)',
                          border: '1px solid rgba(94, 32, 4, 0.1)',
                          fontSize: '11.5px',
                          color: '#5c3a28',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '3px',
                        }}
                      >
                        <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#9a3412', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                          New items detected
                        </span>
                        {previewItems.map((it, idx) => (
                          <div key={idx} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            • {it.description || it.specifications || `Item ${idx + 1}`}
                            {Number(it.qty) > 0 ? ` (${it.qty} ${it.uom || 'Nos'})` : ''}
                          </div>
                        ))}
                        {extraCount > 0 && (
                          <div style={{ fontSize: '11px', color: '#785542', fontWeight: 600 }}>
                            + {extraCount} more {extraCount === 1 ? 'item' : 'items'}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ fontSize: '12px', padding: '6px 12px' }}
                    onClick={handleCancelPendingExtraction}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{
                      fontSize: '12px',
                      padding: '6px 14px',
                      borderColor: 'rgba(185, 28, 28, 0.35)',
                      color: '#991b1b',
                      background: '#ffffff',
                    }}
                    onClick={() => commitQuotationExtraction(pendingExtraction, 'replace')}
                  >
                    Replace All ({incomingCount})
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ fontSize: '12px', padding: '6px 14px' }}
                    onClick={() => commitQuotationExtraction(pendingExtraction, 'add')}
                  >
                    <Plus size={13} aria-hidden="true" />
                    <span>Add to Existing ({existingCount + incomingCount} Total)</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {mergeResultNotice && !pendingExtraction && (() => {
            const isCancelled = mergeResultNotice.startsWith('Import cancelled');
            return (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: '8px 12px',
                  borderRadius: '9px',
                  background: isCancelled ? '#f8fafc' : '#f0fdf4',
                  border: isCancelled ? '1px solid #cbd5e1' : '1px solid rgba(5, 150, 105, 0.25)',
                  color: isCancelled ? '#334155' : '#166534',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                {!isCancelled && <CheckCircle2 size={14} aria-hidden="true" style={{ flexShrink: 0 }} />}
                <span>{mergeResultNotice}</span>
              </div>
            );
          })()}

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
              {errors.map((e, i) => (
                <div key={i}>• {e}</div>
              ))}
            </div>
          )}

          {mode === 'revise' && (
            <section className="po-section-card" style={{ background: '#fffbeb', borderColor: '#fde68a' }}>
              <div className="po-field">
                <label htmlFor="quote-rev-reason" className="po-field-label" style={{ color: '#92400e' }}>
                  Revision Change Summary <span className="po-required-star" aria-hidden="true">*</span>
                  <span style={{ fontWeight: 400 }}>(What changes did the customer request?)</span>
                </label>
                <input
                  ref={revReasonRef}
                  id="quote-rev-reason"
                  className="form-input"
                  type="text"
                  required
                  aria-invalid={showRevReasonErr ? 'true' : 'false'}
                  aria-describedby={showRevReasonErr ? 'quote-rev-reason-err' : undefined}
                  value={revisionReason}
                  onBlur={() => setTouchedFields(prev => ({ ...prev, revReason: true }))}
                  onChange={e => setRevisionReason(e.target.value)}
                  placeholder="e.g. Customer updated quantity from 2 to 3 sets and requested 4-week express delivery"
                />
                {showRevReasonErr && (
                  <span id="quote-rev-reason-err" className="po-field-error">
                    Enter a short note explaining why this revision was created.
                  </span>
                )}
              </div>
            </section>
          )}

          <section className="po-section-card" aria-labelledby="qt-sec-customer">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">1</span>
                <h3 id="qt-sec-customer" className="po-section-title">
                  Customer, GST &amp; Enquiry Reference
                </h3>
              </div>
              <p className="po-required-note">
                Fields marked <span className="po-required-star" aria-hidden="true">*</span> are required.
              </p>
            </div>

            <div className="po-form-grid">
              <div className="po-field po-span-2">
                <label htmlFor="qt-master-pick" className="po-field-label">Quick Pick Saved Customer</label>
                <select
                  id="qt-master-pick"
                  className="form-select"
                  value={customers.some(c => c.companyName === customerName) ? customerName : ''}
                  onChange={e => { if (e.target.value) applyCustomerFromMaster(e.target.value); }}
                >
                  <option value="">-- Optional: Select Registered Customer --</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.companyName}>{c.companyName}</option>
                  ))}
                </select>
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-cust" className="po-field-label">
                  Customer Company <span className="po-required-star" aria-hidden="true">*</span>
                </label>
                <input
                  ref={custInputRef}
                  id="qt-cust"
                  className="form-input"
                  required
                  aria-invalid={showCustErr ? 'true' : 'false'}
                  aria-describedby={showCustErr ? 'qt-cust-err' : undefined}
                  value={customerName}
                  onBlur={() => setTouchedFields(prev => ({ ...prev, cust: true }))}
                  onChange={e => setCustomerName(e.target.value)}
                  placeholder="Enter client company name"
                />
                {showCustErr && (
                  <span id="qt-cust-err" className="po-field-error">Enter customer company name.</span>
                )}
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-contact" className="po-field-label">
                  Contact Person <span className="po-required-star" aria-hidden="true">*</span>
                </label>
                <input
                  ref={contactInputRef}
                  id="qt-contact"
                  className="form-input"
                  required
                  aria-invalid={showContactErr ? 'true' : 'false'}
                  aria-describedby={showContactErr ? 'qt-contact-err' : undefined}
                  value={contactPerson}
                  onBlur={() => setTouchedFields(prev => ({ ...prev, contact: true }))}
                  onChange={e => setContactPerson(e.target.value)}
                  placeholder="Authorized buyer or engineer name"
                />
                {showContactErr && (
                  <span id="qt-contact-err" className="po-field-error">Enter contact person name.</span>
                )}
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-email" className="po-field-label">Customer Email</label>
                <input id="qt-email" className="form-input" type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="buyer@company.com" />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-phone" className="po-field-label">WhatsApp / Phone</label>
                <input id="qt-phone" className="form-input" type="tel" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} placeholder="+91 98..." />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-vertical" className="po-field-label">Business Vertical</label>
                <select id="qt-vertical" className="form-select" value={vertical} onChange={e => setVertical(e.target.value as BusinessVertical)}>
                  <option value="Fabrication">Fabrication</option>
                  <option value="Machine Shop">Machine Shop</option>
                  <option value="Civil Construction">Civil Construction</option>
                  <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                </select>
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-gstin" className="po-field-label">Customer GSTIN</label>
                <input
                  id="qt-gstin"
                  className="form-input"
                  value={customerGstin}
                  placeholder="27AAAAA0000A1Z5"
                  onChange={e => {
                    const v = e.target.value.toUpperCase();
                    setCustomerGstin(v);
                    if (/^\d{2}/.test(v)) setCustomerStateCode(v.slice(0, 2));
                  }}
                />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-state" className="po-field-label">State Code ({partyState.name})</label>
                <input id="qt-state" className="form-input po-cell-num" value={customerStateCode} onChange={e => setCustomerStateCode(e.target.value)} />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-weeks" className="po-field-label">Lead Time (Weeks)</label>
                <input id="qt-weeks" className="form-input po-cell-num" type="number" min={1} value={leadTimeWeeks} onChange={e => setLeadTimeWeeks(Number(e.target.value))} />
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-rfqno" className="po-field-label">Enquiry Ref. No.</label>
                <input id="qt-rfqno" className="form-input" value={rfqNumber} onChange={e => setRfqNumber(e.target.value)} placeholder="e.g. ENQ-2026-14 or N/A" />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-rfqdt" className="po-field-label">Enquiry Date</label>
                <CrmDatePicker id="qt-rfqdt" value={rfqDate} onChange={setRfqDate} />
              </div>

              <div className="po-field po-span-1">
                <label htmlFor="qt-disc" className="po-field-label">Overall Discount (%)</label>
                <input id="qt-disc" className="form-input po-cell-num" type="number" min={0} max={50} step={0.5} value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} />
              </div>
            </div>
          </section>

          <section className="po-section-card" aria-labelledby="qt-sec-terms">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">2</span>
                <h3 id="qt-sec-terms" className="po-section-title">
                  Site Address &amp; Commercial Terms
                </h3>
              </div>
              <span className="po-section-hint">Auto-grows as you type so clauses never get cut off</span>
            </div>

            <div className="po-form-grid">
              <div className="po-field po-span-2">
                <label htmlFor="qt-addr" className="po-field-label">Customer Registered / Site Address (Printed on PDF)</label>
                <textarea
                  id="qt-addr"
                  rows={2}
                  className="form-textarea rfq-autofit-textarea"
                  value={customerAddress}
                  onChange={e => setCustomerAddress(e.target.value)}
                  placeholder="Plot / Gat No., Industrial Area, City - Pincode, State"
                />
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-basis" className="po-field-label">Delivery Basis &amp; Validity ({validityDays} Days)</label>
                <textarea
                  id="qt-basis"
                  rows={2}
                  className="form-textarea rfq-autofit-textarea"
                  value={deliveryBasis}
                  onChange={e => setDeliveryBasis(e.target.value)}
                />
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-payterms" className="po-field-label">Payment Terms</label>
                <ExpandableFieldWrap
                  value={paymentTerms}
                  label="Payment Terms"
                  minExpandLength={76}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'qt-payterms',
                      label: 'Payment Terms',
                      subtitle: 'Edit commercial payment milestones and credit terms.',
                      value: paymentTerms,
                      placeholder: '30% Advance with PO, 60% against FAT, 10% on Delivery',
                      multiline: true,
                      onApply: setPaymentTerms,
                    })
                  }
                >
                  <textarea
                    id="qt-payterms"
                    rows={1}
                    className="form-textarea rfq-autofit-textarea"
                    value={paymentTerms}
                    onChange={e => setPaymentTerms(e.target.value)}
                  />
                </ExpandableFieldWrap>
              </div>

              <div className="po-field po-span-2">
                <label htmlFor="qt-terms" className="po-field-label">Commercial Terms &amp; Conditions</label>
                <ExpandableFieldWrap
                  value={termsAndConditions}
                  label="Commercial Terms & Conditions"
                  minExpandLength={96}
                  onOpenEditor={() =>
                    setExpandedFieldTarget({
                      id: 'qt-terms',
                      label: 'Commercial Terms & Conditions',
                      subtitle: 'Edit GST, freight, inspection, warranty, and commercial clauses.',
                      value: termsAndConditions,
                      placeholder: 'GST extra as applicable...',
                      multiline: true,
                      onApply: setTermsAndConditions,
                    })
                  }
                >
                  <textarea
                    id="qt-terms"
                    rows={2}
                    className="form-textarea rfq-autofit-textarea"
                    value={termsAndConditions}
                    onChange={e => setTermsAndConditions(e.target.value)}
                  />
                </ExpandableFieldWrap>
              </div>
            </div>
          </section>

          <section className="po-section-card" aria-labelledby="qt-sec-boq">
            <div className="po-section-header">
              <div className="po-section-title-group">
                <span className="po-section-num" aria-hidden="true">3</span>
                <h3 id="qt-sec-boq" className="po-section-title">
                  Bill of Quantities &amp; Costing Matrix
                </h3>
                <span className={`po-variance-pill ${allRowsCosted ? 'is-match' : 'is-changed'}`}>
                  {allRowsCosted ? 'All Items Costed' : 'Costing Pending'}
                </span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={addRow}
                style={{ fontSize: '11.5px', padding: '5px 11px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Plus size={13} aria-hidden="true" />
                <span>Add Line Item</span>
              </button>
            </div>

            <div className="po-table-region" tabIndex={0} role="region" aria-label="Quotation Costing Table">
              <table
                className="po-line-table"
                style={
                  {
                    '--label-2': "'Item Description & Specs'",
                    '--label-3': "'HSN/SAC'",
                    '--label-4': "'Qty *'",
                    '--label-5': "'UOM'",
                    '--label-6': "'Unit Purchase Cost (₹) *'",
                    '--label-7': "'Selling Rate (₹) *'",
                    '--label-8': "'Dis%'",
                    '--label-9': "'GST %'",
                    '--label-10': "'Line Total'",
                  } as React.CSSProperties
                }
              >
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '34px' }}>#</th>
                    <th scope="col">Item Description &amp; Specs</th>
                    <th scope="col" style={{ width: '82px' }}>HSN/SAC</th>
                    <th scope="col" style={{ width: '74px' }}>Qty *</th>
                    <th scope="col" style={{ width: '74px' }}>UOM</th>
                    <th scope="col" style={{ width: '148px' }}>Unit Purchase Cost (₹) *</th>
                    <th scope="col" style={{ width: '116px' }}>Selling Rate (₹) *</th>
                    <th scope="col" style={{ width: '72px' }}>Dis%</th>
                    <th scope="col" style={{ width: '74px' }}>GST %</th>
                    <th scope="col" style={{ width: '118px', textAlign: 'right' }}>Line Total</th>
                    <th scope="col" style={{ width: '38px' }} aria-label="Remove"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => {
                    const rowCostOk = isRowCostingComplete(it);
                    const rowBasicTotal =
                      (Number(it.qty) || 0) * (Number(it.unitPrice) || 0) * (1 - (Number(it.discountPercent) || 0) / 100);
                    return (
                      <tr key={it.id} style={{ background: !rowCostOk && submitAttempted ? '#fef2f2' : undefined }}>
                        <th scope="row" className="po-cell-num" style={{ paddingTop: '14px', color: '#6f5243' }}>
                          {idx + 1}
                        </th>
                        <td>
                          <div className="po-spec-stack">
                            <ExpandableFieldWrap
                              value={it.description}
                              label={`Item ${idx + 1} Description`}
                              minExpandLength={70}
                              onOpenEditor={() =>
                                setExpandedFieldTarget({
                                  id: `qt-line-${idx}-desc`,
                                  label: `Quotation Line #${idx + 1} — Description`,
                                  subtitle: `Edit the full commercial description for item #${idx + 1}.`,
                                  value: it.description,
                                  placeholder: 'Description *',
                                  multiline: true,
                                  onApply: val => updateRow(idx, 'description', val),
                                  onDeleteRow: items.length > 1 ? () => removeRow(idx) : undefined,
                                  deleteRowLabel: `Line #${idx + 1}`,
                                })
                              }
                            >
                              <textarea
                                rows={1}
                                className="form-input rfq-autofit-textarea"
                                style={{ padding: '6px 8px', fontSize: '12px', fontWeight: 600 }}
                                value={it.description}
                                onChange={e => updateRow(idx, 'description', e.target.value)}
                                placeholder="Description *"
                                aria-label={`Item ${idx + 1} Description`}
                              />
                            </ExpandableFieldWrap>
                            <ExpandableFieldWrap
                              value={it.specifications || ''}
                              label={`Item ${idx + 1} Specifications`}
                              minExpandLength={76}
                              onOpenEditor={() =>
                                setExpandedFieldTarget({
                                  id: `qt-line-${idx}-spec`,
                                  label: `Quotation Line #${idx + 1} — Specifications`,
                                  subtitle: `Edit tolerances, drawing refs, grade, or test standards for item #${idx + 1}.`,
                                  value: it.specifications || '',
                                  placeholder: 'Specs / Drawing Ref / Tolerance',
                                  multiline: true,
                                  onApply: val => updateRow(idx, 'specifications', val),
                                  onDeleteRow: items.length > 1 ? () => removeRow(idx) : undefined,
                                  deleteRowLabel: `Line #${idx + 1}`,
                                })
                              }
                            >
                              <textarea
                                rows={1}
                                className="form-input rfq-autofit-textarea po-spec-textarea"
                                style={{ padding: '5px 8px' }}
                                value={it.specifications || ''}
                                onChange={e => updateRow(idx, 'specifications', e.target.value)}
                                placeholder="Specs / Drawing Ref / Tolerance"
                                aria-label={`Item ${idx + 1} Specs`}
                              />
                            </ExpandableFieldWrap>
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '6px 8px', fontSize: '12px' }}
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
                            className="form-input po-table-num-input"
                            aria-invalid={submitAttempted && Number(it.qty) <= 0 ? 'true' : 'false'}
                            value={it.qty}
                            onChange={e => updateRow(idx, 'qty', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Qty`}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-input"
                            style={{ padding: '6px 8px', fontSize: '12px' }}
                            value={it.uom}
                            onChange={e => updateRow(idx, 'uom', e.target.value)}
                            aria-label={`Item ${idx + 1} UOM`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            className={`form-input po-table-num-input${Number(it.unitCost) <= 0 ? ' is-pending' : ''}`}
                            aria-invalid={submitAttempted && Number(it.unitCost) <= 0 ? 'true' : 'false'}
                            value={it.unitCost}
                            onChange={e => updateRow(idx, 'unitCost', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Internal Unit Purchase Cost`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            className={`form-input po-table-num-input${Number(it.unitPrice) <= 0 ? ' is-pending' : ''}`}
                            aria-invalid={submitAttempted && Number(it.unitPrice) <= 0 ? 'true' : 'false'}
                            value={it.unitPrice}
                            onChange={e => updateRow(idx, 'unitPrice', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Selling Unit Price`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            className="form-input po-table-num-input"
                            value={it.discountPercent ?? 0}
                            onChange={e => updateRow(idx, 'discountPercent', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} Discount Percent`}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            max={28}
                            className="form-input po-table-num-input"
                            value={it.taxRate ?? 18}
                            onChange={e => updateRow(idx, 'taxRate', Number(e.target.value))}
                            aria-label={`Item ${idx + 1} GST Percent`}
                          />
                        </td>
                        <td className="po-cell-num" style={{ textAlign: 'right', fontWeight: 700, color: '#2b1408', paddingTop: '12px' }}>
                          {formatMoney(rowBasicTotal)}
                          <div
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              color: (it.marginPercent || 0) >= marginFloor ? '#166534' : '#b45309',
                              marginTop: '2px',
                            }}
                          >
                            Margin {(it.marginPercent || 0).toFixed(1)}%
                          </div>
                        </td>
                        <td style={{ paddingTop: '10px', textAlign: 'center' }}>
                          <button
                            type="button"
                            className="po-row-delete-btn"
                            onClick={() => removeRow(idx)}
                            disabled={items.length <= 1}
                            aria-label={`Delete item ${idx + 1}`}
                            title={items.length <= 1 ? 'At least one item is required' : `Remove item ${idx + 1}`}
                            style={{
                              opacity: items.length <= 1 ? 0.35 : 1,
                              cursor: items.length <= 1 ? 'not-allowed' : 'pointer',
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
            </div>

            <div className="po-summary-strip">
              <div className="po-summary-card">
                <span className="po-summary-label">Internal Baseline Cost</span>
                <span className="po-summary-value">{formatMoney(totalCost)}</span>
                <span className="po-summary-sub">Estimated internal cost</span>
              </div>
              <div className="po-summary-card">
                <span className="po-summary-label">Net Basic Value</span>
                <span className="po-summary-value">{formatMoney(discountedSubtotal)}</span>
                <span className="po-summary-sub">After {discountPercent}% discount</span>
              </div>
              <div className={`po-summary-card ${grossMarginPct >= marginFloor ? 'is-healthy' : 'is-warning'}`}>
                <span className="po-summary-label">Estimated Gross Margin</span>
                <span className="po-summary-value">{grossMarginPct.toFixed(1)}%</span>
                <span className="po-summary-sub">
                  {grossMarginPct < marginFloor ? `Below ${marginFloor}% floor (Approval needed)` : `Meets ${marginFloor}% target`}
                </span>
              </div>
              <div className="po-summary-card is-accent">
                <span className="po-summary-label">Grand Total (Incl. GST)</span>
                <span className="po-summary-value">{formatMoney(grandTotal)}</span>
                <span className="po-summary-sub">GST {formatMoney(gstAmount)}</span>
              </div>
            </div>

            {needsCommercialApproval && (
              <div className="po-inline-notice">
                <AlertTriangle size={15} color="#d97706" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Margin is below {marginFloor}% or discount exceeds {maxDiscountAllowed}%. Saving &amp; Proceeding will route this quote to the Director for commercial approval.
                </span>
              </div>
            )}
          </section>
        </div>

        <div className="po-footer-bar">
          <div className="po-footer-status" role="status" aria-live="polite">
            {!step1Done
              ? 'Enter Customer Company * and Contact Person * to save.'
              : !allRowsCosted
                ? 'Fill Unit Purchase Cost * & Selling Rate * on each item before sending.'
                : 'Costing verified — ready to save or share with client.'}
          </div>
          <div className="po-footer-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="btn-secondary" onClick={() => handleSave(false, false)}>
              Save Draft
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => handleSave(true, false)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Save &amp; Proceed</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              onClick={() => handleSave(true, true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <span>Save &amp; Share (Email / WhatsApp)</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </NativeModalDialog>

    <FieldTextEditorDialog
      target={expandedFieldTarget}
      onClose={() => setExpandedFieldTarget(null)}
    />
    </>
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

  const handleDownloadFormattedQuote = async () => {
    const seller = resolveGstStateInfo(sys.companyGstin, sys.stateCode, sys.stateName, '27');
    const cust = industrialStore
      .getCustomers()
      .find(c => c.companyName.toLowerCase() === quotation.customerName.toLowerCase());
    const custGstin = quotation.customerGstin || cust?.gstin || '';
    const custAddress = quotation.customerAddress || cust?.address || '';
    const party = resolveGstStateInfo(custGstin, quotation.customerStateCode || cust?.stateCode, undefined, seller.code);
    const taxSum = computeDocumentTaxSummary(
      quotation.items.map(it => ({
        qty: it.qty,
        rate: it.unitPrice,
        discountPercent: it.discountPercent,
        taxRate: it.taxRate
      })),
      seller.code,
      party.code,
      quotation.discountPercent || 0
    );

    let logoSrc = `${window.location.origin}/website_images/ligent-logo-full.png`;
    try {
      const r = await fetch('/website_images/ligent-logo-full.png');
      if (r.ok) {
        const b = await r.blob();
        logoSrc = await new Promise<string>(resolve => {
          const fr = new FileReader();
          fr.onloadend = () => resolve(typeof fr.result === 'string' ? fr.result : logoSrc);
          fr.readAsDataURL(b);
        });
      }
    } catch {
      // Fallback to origin URL
    }

    const esc = (v?: string | number | null) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const rowsHtml = quotation.items
      .map((it, i) => {
        const effDisc = Number(it.discountPercent) || quotation.discountPercent || 0;
        const lineNet = it.qty * it.unitPrice * (1 - effDisc / 100);
        return `<tr>
          <td style="text-align:center">${i + 1}</td>
          <td><strong>${esc(it.description)}</strong>${it.specifications ? `<div style="font-size:10px;color:#5c3a28">${esc(it.specifications)}</div>` : ''}</td>
          <td style="text-align:center;font-family:monospace">${esc(it.hsnSac || '')}</td>
          <td style="text-align:right">${formatMoney(it.taxRate ?? 18)}</td>
          <td style="text-align:right">${formatMoney(it.qty)}</td>
          <td style="text-align:center">${esc(it.uom)}</td>
          <td style="text-align:right">${formatMoney(it.unitPrice)}</td>
          <td style="text-align:right">${effDisc > 0 ? formatMoney(effDisc) : ''}</td>
          <td style="text-align:right;font-weight:700">${formatMoney(lineNet)}</td>
        </tr>`;
      })
      .join('');

    const taxRowsHtml = taxSum.slabs
      .map(s =>
        taxSum.isLocal
          ? `<tr><td colspan="7"></td><td style="text-align:right;font-weight:600">C-Gst ${s.rate / 2}%</td><td style="text-align:right">${formatMoney(s.cgstAmount)}</td></tr>
             <tr><td colspan="7"></td><td style="text-align:right;font-weight:600">S-Gst ${s.rate / 2}%</td><td style="text-align:right">${formatMoney(s.sgstAmount)}</td></tr>`
          : `<tr><td colspan="7"></td><td style="text-align:right;font-weight:600">I-Gst ${s.rate}%</td><td style="text-align:right">${formatMoney(s.igstAmount)}</td></tr>`
      )
      .join('');

    const htmlContent = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(verLabel)} - ${esc(quotation.customerName)}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;padding:24px;background:#f8f5f2;color:#1c1008;font-size:11px}
  .frame{max-width:794px;margin:0 auto;background:#fff;border:1.5px solid #5e2004}
  .bar{height:4px;background:linear-gradient(90deg,#5e2004,#fd6702)}
  .hdr{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#fdf9f6;border-bottom:1px solid #d6c3b8}
  .stat{display:grid;grid-template-columns:1.2fr .85fr 1.15fr .9fr;padding:5px 12px;border-bottom:1px solid #5e2004;font-size:10px}
  .title{background:#5e2004;color:#fff;text-align:center;padding:5px;font-weight:800;letter-spacing:.14em;border-bottom:2px solid #fd6702}
  .grid2{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #5e2004}
  .col{padding:8px 10px}.col+.col{border-left:1px solid #b8a397}
  table{width:100%;border-collapse:collapse}th,td{border:1px solid #d6c3b8;padding:5px 6px;font-size:10.5px}
  thead th{background:#5e2004;color:#fff}
  @media print{body{padding:0;background:#fff}}
</style></head>
<body>
<div class="frame">
  <div class="bar"></div>
  <div class="hdr">
    <img src="${esc(logoSrc)}" alt="${esc(sys.companyName)}" style="height:46px;width:auto" />
    <div style="text-align:right">
      <div style="font-size:17px;font-weight:800;color:#2c1003">${esc(sys.companyName)}</div>
      <div style="font-size:10px;color:#4a3529">${esc(sys.companyAddress)}</div>
      <div style="font-size:10px;font-weight:600">Ph. No. ${esc(sys.companyPhone)} | Email: ${esc(sys.companyEmail)}</div>
    </div>
  </div>
  <div class="stat"><div><strong>GSTIN:</strong> ${esc(sys.companyGstin)}</div><div><strong>W.E.F.</strong> ${esc(sys.gstWefDate || '01/07/2017')}</div><div><strong>State:</strong> ${esc(seller.label)}</div><div><strong>PAN:</strong> ${esc(sys.companyPan)}</div></div>
  <div class="title">QUOTATION</div>
  <div class="grid2">
    <div class="col"><strong>M/S :- ${esc(quotation.customerName)}</strong><div style="white-space:pre-line;margin-top:3px">${esc(custAddress)}</div><div style="margin-top:6px"><strong>GST No.:</strong> ${esc(custGstin || 'UNREGISTERED')}</div></div>
    <div class="col"><div><strong>No :-</strong> ${esc(verLabel)}</div><div><strong>Date :-</strong> ${esc(formatDocumentDate(quotation.date, 'dash-month'))}</div><div><strong>Ref.No :-</strong> ${esc(quotation.rfqNumber || 'N/A')}</div><div><strong>Date :-</strong> ${esc(formatDocumentDate(quotation.rfqDate || quotation.date, 'dash-month'))}</div><div><strong>State Code :-</strong> ${esc(party.label)} (${taxSum.isLocal ? 'SC-GST (Local)' : 'IGST (Interstate)'})</div></div>
  </div>
  <div style="padding:6px 10px;border-bottom:1px solid #5e2004">${esc(sys.defaultQuotationIntro || 'We acknowledge with thanks the receipt of your above enquiry and have great pleasure in submitting our lowest quotation, subject to the conditions printed below.')}</div>
  <table><thead><tr><th>S.N.</th><th>Description</th><th>Hsn/Sac</th><th>Tax%</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Dis%</th><th>Amount</th></tr></thead>
  <tbody>${rowsHtml}<tr><td colspan="7"></td><td style="text-align:right;font-weight:700">Sub Total</td><td style="text-align:right;font-weight:700">${formatMoney(taxSum.taxableSubtotal)}</td></tr>${taxRowsHtml}<tr style="background:#fff4ec"><td colspan="7"><strong>Amount In Words Rs.:</strong> ${esc(numberToIndianCurrencyWords(taxSum.grandTotal, { includeZeroPaise: true }))}</td><td style="text-align:right;font-weight:800;color:#5e2004">Grand Total</td><td style="text-align:right;font-weight:800;color:#5e2004">${formatMoney(taxSum.grandTotal)}</td></tr></tbody></table>
  <div style="padding:8px 10px;border-top:1px solid #5e2004;border-bottom:1px solid #b8a397"><strong>TERMS AND CONDITIONS :</strong><div style="margin-top:4px">${esc(quotation.termsAndConditions || '')}</div><div><strong>Payment:</strong> ${esc(quotation.paymentTerms || 'As agreed')} | <strong>Delivery:</strong> ${esc(quotation.deliveryWeeks)} Weeks</div></div>
  <div class="grid2" style="border-bottom:none">
    <div class="col"><strong>Bank Details :</strong><br/>Bank Name : ${esc(sys.bankName || 'HDFC Bank')}<br/>Account Name : ${esc(sys.bankAccountName || sys.companyName)}<br/>Branch : ${esc(sys.bankBranch || 'Dehu-Alandi Road, Chikhali.')}<br/>A/c No : ${esc(sys.bankAccountNumber || '99999999036999')} ${esc(sys.bankAccountType || 'CURRENT')}<br/>IFSC/Neft Code : ${esc(sys.bankIfsc || 'HDFC0007692')}</div>
    <div class="col" style="text-align:right;display:flex;flex-direction:column;justify-content:space-between"><div><em>We Thank you for your enquiry.</em><br/><strong style="color:#5e2004">For ${esc(sys.companyName)}</strong></div><div style="padding-top:28px"><strong>Authorised Signatory</strong></div></div>
  </div>
</div>
<div style="text-align:center;font-size:9.5px;margin-top:6px;font-weight:700">As it is auto computer generated Quotation No Signature Is Required</div>
</body></html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${verLabel}_${quotation.customerName.replace(/[^a-zA-Z0-9]+/g, '_')}.html`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Branded Ligent quotation document downloaded for Email / WhatsApp attachment.');
  };

  const shareBlockedReason =
    quotation.status === 'Pending Approval'
      ? 'This quotation is pending Director discount/margin approval and cannot be sent externally yet.'
      : quotation.status === 'Rejected'
        ? 'This quotation was rejected during commercial review. Create a new revision before sharing.'
        : quotation.costingVerified === false
          ? 'Complete internal costing on all line items before sharing this quotation.'
          : null;

  const handleDispatch = (launchExternal: boolean) => {
    if (shareBlockedReason) {
      setFeedback(shareBlockedReason);
      return;
    }
    const recipientContact = channel === 'Email' ? recipientEmail.trim() : recipientPhone.trim();
    if (!recipientContact) {
      setFeedback(`Please enter customer ${channel === 'Email' ? 'email address' : 'WhatsApp phone number'} before sending.`);
      return;
    }

    const logRes = industrialStore.logQuotationCommunication(quotation.id, {
      channel,
      recipient: quotation.contactPerson || quotation.customerName,
      recipientContact,
      subject: channel === 'Email' ? subject : `WhatsApp Proposal ${verLabel}`,
      messagePreview: messageBody.slice(0, 180),
      attachments: [`${verLabel}_Quotation.html`],
      quotationVersion: verLabel,
      status: 'Sent',
    });
    if (!logRes) {
      setFeedback('Commercial approval is required before sharing this quotation (margin/discount policy gate).');
      return;
    }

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

        <div className="modal-footer" style={{ padding: '12px 22px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
          {shareBlockedReason ? (
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#b45309' }}>{shareBlockedReason}</span>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => handleDispatch(false)}>
                Log Shared in CRM
              </button>
              <button type="button" className="btn-lime" onClick={() => handleDispatch(true)}>
                Send via {channel} &amp; Log Communication
              </button>
            </div>
          )}
        </div>
      </div>
    </NativeModalDialog>
  );
};
