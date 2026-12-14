// Leads and Quotations Module — Lead-to-Order Pipeline Hub
// Apple-inspired layout: Unified 3-step pipeline journey, rich RFQ data capture, interactive lead management modal, live margin safeguards & PO kickoff gates

import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import {
  Plus,
  FileText,
  AlertTriangle,
  History,
  Rocket,
  Printer,
  CheckCircle2,
  ThumbsUp,
  ThumbsDown,
  Trash2,
  Sparkles,
  ArrowRight,
  Workflow,
  Layers,
  Search,
  Filter,
  Paperclip,
  Eye,
  Calendar,
  Building,
  User,
  Phone,
  Mail,
  ExternalLink,
  ShieldCheck,
  Clock,
  Tag,
  Check,
  Edit3,
  Save,
  X,
  MessageSquare,
  PhoneCall,
  CheckCircle,
  ChevronRight,
  MapPin,
  RotateCcw,
  Edit2,
  PlusCircle,
  Sliders,
  PieChart,
  IndianRupee,
  FileSpreadsheet,
  ChevronDown,
  Users,
  Star,
  Share2
} from 'lucide-react';
import { Lead, Quotation, BusinessVertical, CustomerPO, LeadActivityLog, KickoffGateGroup, KickoffGateItem, UserProfile, ProjectStage, NavigationIntent, NavigationTab, QuotationLineItem } from '../types';
import { industrialStore, generateDefaultStages } from '../services/store';
import { PrintQuotationModal } from '../components/PrintQuotationModal';
import { RfqUploadExtractorModal } from '../components/RfqUploadExtractorModal';
import {
  EditableQuotationModal,
  QuotationRevisionHistoryModal,
  QuotationShareModal
} from '../components/QuotationWorkspaceModals';
import { CustomerPoInitiationModal } from '../components/CustomerPoInitiationModal';
import { FileAttachmentPicker, AttachedFileMeta, detectFileType } from '../components/FileAttachmentPicker';
import { FilePreviewModal, FilePreviewData } from '../components/FilePreviewModal';
import { useToast } from '../components/ui/ToastContext';
import { CrmCalendarView, CrmCalendarEvent } from '../components/ui/CrmCalendarView';
import { CrmDatePicker } from '../components/ui/CrmDatePicker';
import { CrmPopover } from '../components/ui/CrmPopover';
import { anchorTriggerStyle, buildSafeAnchorName } from '../utils/popoverPosition';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import { QuotationRowActions, formatCompactInr, formatExactInr } from '../components/QuotationRowActions';
import { AiDocumentIntakePanel, AiStatusBadge } from '../components/AiDocumentIntakePanel';
import {
  ExpandableFieldTarget,
  ExpandableFieldWrap,
  FieldTextEditorDialog,
} from '../components/ui/ExpandableFieldEditor';
import { AiSettingsStatusDto, fetchAiSettings } from '../services/authClient';
import {
  RfqExtractionResult,
  extractInquiryFromFileWithAi,
  extractInquiryFromTextWithAi,
} from '../services/documentExtractor';

const VERTICAL_PRESETS: Record<BusinessVertical, Array<{ description: string; uom: string; unitCost: number; unitPrice: number; qty: number }>> = {
  'Fabrication': [
    { description: '40mm High Tensile Boiler Steel Plates (SA-516 Gr 70)', uom: 'MT', qty: 10, unitCost: 80000, unitPrice: 110000 },
    { description: 'Heavy Shell Rolling & Submerged Arc Welding', uom: 'Job', qty: 1, unitCost: 150000, unitPrice: 215000 },
    { description: 'Pressure Vessel Nozzle Flange CNC Turning & Facing', uom: 'Nos', qty: 4, unitCost: 35000, unitPrice: 52000 }
  ],
  'Civil Construction': [
    { description: 'M30 Heavy Machine Foundation RCC Casting & Reinforcement', uom: 'Cum', qty: 45, unitCost: 9500, unitPrice: 13800 },
    { description: 'Bilz Anti-Vibration Isolator Wedge Anchoring & Grouting', uom: 'Sets', qty: 8, unitCost: 28000, unitPrice: 42000 },
    { description: 'Heavy Machine Pit Excavation & Shoring (Peenya Site)', uom: 'Sqm', qty: 120, unitCost: 1800, unitPrice: 2900 }
  ],
  'Machine Repair & Selling': [
    { description: 'TOS Varnsdorf HBM Spindle Headstock Overhaul & Bearings', uom: 'Job', qty: 1, unitCost: 450000, unitPrice: 680000 },
    { description: 'Siemens 840D Solution CNC Retrofit Package & Commissioning', uom: 'Package', qty: 1, unitCost: 620000, unitPrice: 920000 },
    { description: 'Turcite-B Precision Guideway Scraping & Alignment', uom: 'Metres', qty: 6, unitCost: 35000, unitPrice: 54000 }
  ],
  'Machine Shop': [
    { description: 'Heavy CNC VMC Machining & Boring (IS-2062 Forged Block)', uom: 'Hours', qty: 80, unitCost: 2200, unitPrice: 3400 },
    { description: 'CNC Cylindrical Grinding & Micro-Hardness Finish', uom: 'Hours', qty: 40, unitCost: 1800, unitPrice: 2800 },
    { description: 'Heavy CNC Turning & Precision Metric Thread Cutting', uom: 'Hours', qty: 50, unitCost: 1950, unitPrice: 3100 }
  ]
};

interface SalesModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const SalesModule: React.FC<SalesModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const { showToast, confirmAction } = useToast();
  // Navigation & View Mode State
  // Mode: 'pipeline' = Unified Step-by-Step Lead-to-Order Process | 'stages' = Segmented Stage Tabs | 'calendar' = CRM Follow-Up & Quote Calendar
  const [viewMode, setViewMode] = useState<'pipeline' | 'stages' | 'calendar'>('pipeline');
  // Order of sub-pages: 1. Leads & RFQs (First!), 2. Commercial Quotations, 3. Customer PO Registry
  const [activeTab, setActiveTab] = useState<'leads' | 'quotes' | 'customer-pos'>('leads');

  // Master Data & Store State
  const [leads, setLeads] = useState<Lead[]>(industrialStore.getLeads());
  const [quotations, setQuotations] = useState<Quotation[]>(industrialStore.getQuotations());
  const [customers, setCustomers] = useState(industrialStore.getCustomers());
  const [customerPOs, setCustomerPOs] = useState<CustomerPO[]>(industrialStore.getCustomerPOs());
  const [users, setUsers] = useState<UserProfile[]>(industrialStore.getUsers());

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'All' | Lead['stage']>('All');
  const [verticalFilter, setVerticalFilter] = useState<'All' | BusinessVertical>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [quoteSearchQuery, setQuoteSearchQuery] = useState('');
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<'All' | Quotation['status']>('All');
  const [quoteVerticalFilter, setQuoteVerticalFilter] = useState<'All' | BusinessVertical>('All');
  const [showSupersededQuotes, setShowSupersededQuotes] = useState(false);
  const [poSearchQuery, setPoSearchQuery] = useState('');
  const [poMatchFilter, setPoMatchFilter] = useState<'All' | 'Matched' | 'Discrepancy'>('All');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const salesTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [bulkAssignMembers, setBulkAssignMembers] = useState<string[]>([]);

  // Add Lead & RFQ Modal State
  const [isNewLeadOpen, setIsNewLeadOpen] = useState(false);
  const [leadCompanyName, setLeadCompanyName] = useState('');
  const [leadContactPerson, setLeadContactPerson] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadLocation, setLeadLocation] = useState('');
  const [leadVertical, setLeadVertical] = useState<BusinessVertical>('Fabrication');
  const [leadEstimatedValue, setLeadEstimatedValue] = useState<number>(4500000);
  const [leadRfqNumber, setLeadRfqNumber] = useState('');
  const [leadRfqTitle, setLeadRfqTitle] = useState('');
  const [leadTechnicalScope, setLeadTechnicalScope] = useState('');
  const [leadTargetDeliveryDate, setLeadTargetDeliveryDate] = useState('2026-11-30');
  const [leadPriority, setLeadPriority] = useState<'Critical' | 'High' | 'Medium' | 'Standard'>('High');
  const [leadSource, setLeadSource] = useState('Direct Enterprise Inbound');
  const [leadDrawingRef, setLeadDrawingRef] = useState('');
  const [leadDrawingAttachedFile, setLeadDrawingAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [leadOwner, setLeadOwner] = useState('Anand Kumar (Commercial & BD Lead)');
  const [leadAssignedTo, setLeadAssignedTo] = useState<string[]>(['Anand Kumar (Commercial & BD Lead)']);
  const [leadNotes, setLeadNotes] = useState('');
  // OpenRouter AI intake state for New Customer Inquiry modal
  const [inquiryAiStatus, setInquiryAiStatus] = useState<AiSettingsStatusDto | null>(null);
  const [inquiryAttachedFile, setInquiryAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [inquiryRawPasteText, setInquiryRawPasteText] = useState('');
  const [inquiryExtracting, setInquiryExtracting] = useState(false);
  const [inquiryExtractStatusMsg, setInquiryExtractStatusMsg] = useState('');
  const [inquiryClearedNotice, setInquiryClearedNotice] = useState('');
  const [inquiryExtractionMeta, setInquiryExtractionMeta] = useState<RfqExtractionResult | null>(null);
  const [inquiryCustomerGstin, setInquiryCustomerGstin] = useState('');
  const [inquiryCustomerAddress, setInquiryCustomerAddress] = useState('');
  const [inquiryExtractedLineItems, setInquiryExtractedLineItems] = useState<QuotationLineItem[]>([]);
  const [inquiryExpandedTarget, setInquiryExpandedTarget] = useState<ExpandableFieldTarget | null>(null);
  const [inquirySubmitAttempted, setInquirySubmitAttempted] = useState(false);
  const [inquiryTouched, setInquiryTouched] = useState({ company: false });

  // Comprehensive Lead Inspection & Management Modal State
  const [selectedLeadForManage, setSelectedLeadForManage] = useState<Lead | null>(null);
  const [leadModalTab, setLeadModalTab] = useState<'overview' | 'commercial' | 'activity'>('overview');
  const [isEditingLead, setIsEditingLead] = useState(false);
  const [isHeaderAssignPopoverOpen, setIsHeaderAssignPopoverOpen] = useState(false);
  const [isCardAssignPopoverOpen, setIsCardAssignPopoverOpen] = useState(false);
  const [assigneeSearchQuery, setAssigneeSearchQuery] = useState('');
  const headerAssignTriggerRef = useRef<HTMLButtonElement>(null);
  const cardAssignTriggerRef = useRef<HTMLButtonElement>(null);
  const headerAssignReactId = useId();
  const cardAssignReactId = useId();
  const headerAssignAnchor = useMemo(() => buildSafeAnchorName('lead-hdr-asn', headerAssignReactId), [headerAssignReactId]);
  const cardAssignAnchor = useMemo(() => buildSafeAnchorName('lead-crd-asn', cardAssignReactId), [cardAssignReactId]);

  // Edit fields inside modal
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editContactPerson, setEditContactPerson] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editVertical, setEditVertical] = useState<BusinessVertical>('Fabrication');
  const [editEstimatedValue, setEditEstimatedValue] = useState<number>(0);
  const [editRfqNumber, setEditRfqNumber] = useState('');
  const [editRfqTitle, setEditRfqTitle] = useState('');
  const [editTechnicalScope, setEditTechnicalScope] = useState('');
  const [editTargetDeliveryDate, setEditTargetDeliveryDate] = useState('');
  const [editPriority, setEditPriority] = useState<'Critical' | 'High' | 'Medium' | 'Standard'>('High');
  const [editLeadSource, setEditLeadSource] = useState('');
  const [editDrawingRef, setEditDrawingRef] = useState('');
  const [editDrawingAttachedFile, setEditDrawingAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [viewingFilePreview, setViewingFilePreview] = useState<FilePreviewData | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editOwner, setEditOwner] = useState('');
  const [editAssignedTo, setEditAssignedTo] = useState<string[]>([]);
  const [editNextActionDate, setEditNextActionDate] = useState('');

  // Activity Log inputs inside modal
  const [newActivityText, setNewActivityText] = useState('');
  const [newActivityType, setNewActivityType] = useState<'note' | 'call' | 'stage' | 'quote' | 'po'>('note');

  // New Quote Wizard State
  const [isNewQuoteOpen, setIsNewQuoteOpen] = useState(false);
  const [targetLeadId, setTargetLeadId] = useState<string | undefined>(undefined);
  const [customerName, setCustomerName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [vertical, setVertical] = useState<BusinessVertical>('Fabrication');
  const [items, setItems] = useState([
    { description: 'Boiler Plate Heavy Machining & Rolling', uom: 'MT', qty: 10, unitCost: 80000, unitPrice: 110000 }
  ]);
  const [discountPercent, setDiscountPercent] = useState(5);
  const [paymentTerms, setPaymentTerms] = useState('30% Advance, 70% against delivery');
  const [deliveryWeeks, setDeliveryWeeks] = useState(4);

  // Revision state
  const [isRevisionOpen, setIsRevisionOpen] = useState(false);
  const [selectedQuoteForRev, setSelectedQuoteForRev] = useState<Quotation | null>(null);
  const [revNote, setRevNote] = useState('');
  const [revPriceAdjustment, setRevPriceAdjustment] = useState(0);

  // Print PDF Modal
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [selectedQuoteForPrint, setSelectedQuoteForPrint] = useState<Quotation | null>(null);

  // Enhanced End-to-End RFQ -> Quotation -> PO Initiation Modals
  const [isRfqExtractorOpen, setIsRfqExtractorOpen] = useState(false);
  const [quoteEditorState, setQuoteEditorState] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'revise';
    existingQuote?: Quotation | null;
    initialLead?: Lead | null;
    initialItems?: QuotationLineItem[];
    initialPaymentTerms?: string;
  }>({ open: false, mode: 'create' });
  const [quoteHistoryTarget, setQuoteHistoryTarget] = useState<Quotation | null>(null);
  const [quoteShareTarget, setQuoteShareTarget] = useState<Quotation | null>(null);
  const [poInitQuote, setPoInitQuote] = useState<Quotation | null>(null);

  // Customer PO Comparison & Kickoff Modal State
  const [isKickoffModalOpen, setIsKickoffModalOpen] = useState(false);
  const [selectedQuoteForKickoff, setSelectedQuoteForKickoff] = useState<Quotation | null>(null);
  const [poNumber, setPoNumber] = useState('');
  const [poDate, setPoDate] = useState(new Date().toISOString().split('T')[0]);
  const [orderValue, setOrderValue] = useState(0);
  const [poPaymentTerms, setPoPaymentTerms] = useState('');
  const [targetWeeks, setTargetWeeks] = useState(6);
  // Pre-flight Project Dates & Grouped Kickoff Checklist
  const [projectStartDate, setProjectStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [projectEndDate, setProjectEndDate] = useState(
    new Date(Date.now() + 6 * 7 * 86400000).toISOString().split('T')[0]
  );
  const [kickoffGateGroups, setKickoffGateGroups] = useState<KickoffGateGroup[]>([]);
  const [editingGateId, setEditingGateId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [newGateLabelMap, setNewGateLabelMap] = useState<Record<string, string>>({});
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  // Project Kickoff Budgeting State (Dual-Mode: Defaults to Whole Project Cap)
  const [kickoffBudgetingMode, setKickoffBudgetingMode] = useState<'Whole Project' | 'Stage-Wise'>('Whole Project');
  const [kickoffTotalBudget, setKickoffTotalBudget] = useState(0);
  const [kickoffStages, setKickoffStages] = useState<ProjectStage[]>([]);
  const [kickoffProjectOwner, setKickoffProjectOwner] = useState('Kavita Menon (Heavy Fabrication Lead)');

  // Outcome Tracking Modal State
  const [isOutcomeModalOpen, setIsOutcomeModalOpen] = useState(false);
  const [selectedQuoteForOutcome, setSelectedQuoteForOutcome] = useState<Quotation | null>(null);
  const [outcomeStatus, setOutcomeStatus] = useState<'Accepted' | 'Lost'>('Accepted');
  const [outcomeReason, setOutcomeReason] = useState('Superior technical engineering proposal & Bilz vibration isolation guarantee');

  // Success Notification Banner
  const [launchedProjectNotice, setLaunchedProjectNotice] = useState<{ projectCode: string; customerName: string } | null>(null);

  // Re-fetch store
  const refresh = () => {
    setLeads(industrialStore.getLeads());
    setQuotations(industrialStore.getQuotations());
    setCustomers(industrialStore.getCustomers());
    setCustomerPOs(industrialStore.getCustomerPOs());
    setUsers(industrialStore.getUsers());
  };

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      refresh();
    });
    return unsub;
  }, []);

  // Handle cross-module deep-linking intents
  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab === 'quotes' || navIntent.subTab === 'customer-pos' || navIntent.subTab === 'leads') {
      setViewMode('stages');
      setActiveTab(navIntent.subTab);
    }
    if (navIntent.leadId) {
      const targetLead = industrialStore.getLeads().find(l => l.id === navIntent.leadId);
      if (targetLead) {
        setViewMode('stages');
        setActiveTab('leads');
        handleOpenLeadManage(targetLead);
      }
    }
    if (navIntent.quotationId) {
      const targetQuote = industrialStore.getQuotations().find(q => q.id === navIntent.quotationId);
      if (targetQuote) {
        setViewMode('stages');
        setActiveTab('quotes');
        setSelectedQuoteForPrint(targetQuote);
        setIsPrintOpen(true);
      }
    }
    if (navIntent.openCreateModal) {
      setQuoteEditorState({
        open: true,
        mode: 'create',
        existingQuote: null,
        initialLead: null,
      });
    }
    onClearIntent?.();
  }, [navIntent]);

  // Calculations for Quote Wizard (governed by live SystemSettings)
  const sysSettings = industrialStore.getSystemSettings();
  const marginFloor = sysSettings.marginFloor ?? 20;
  const maxDiscountAllowed = sysSettings.maxDiscountWithoutApproval ?? 10;
  const totalCost = items.reduce((sum, it) => sum + (it.qty * it.unitCost), 0);
  const grossPrice = items.reduce((sum, it) => sum + (it.qty * it.unitPrice), 0);
  const discountedPrice = grossPrice * (1 - discountPercent / 100);
  const taxAmount = discountedPrice * 0.18;
  const totalAmount = discountedPrice + taxAmount;
  const grossMarginPercent = discountedPrice > 0 ? ((discountedPrice - totalCost) / discountedPrice) * 100 : 0;
  const requiresCommercialApproval = grossMarginPercent < marginFloor || discountPercent > maxDiscountAllowed;

  const resetNewInquiryModalFields = (announceClear = false) => {
    setLeadCompanyName('');
    setLeadContactPerson('');
    setLeadEmail('');
    setLeadPhone('');
    setLeadVertical('Fabrication');
    setLeadEstimatedValue(4800000);
    setLeadLocation('Vadodara Heavy Plant');
    setLeadRfqNumber(`RFQ-${Math.floor(Math.random() * 899 + 100)}`);
    setLeadRfqTitle('');
    setLeadTechnicalScope('');
    setLeadTargetDeliveryDate(new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]);
    setLeadPriority('High');
    setLeadSource('Direct Enterprise Inbound');
    setLeadDrawingRef('');
    setLeadDrawingAttachedFile(null);
    setLeadNotes('');
    setLeadOwner('Anand Kumar (Commercial & BD Lead)');
    setLeadAssignedTo(['Anand Kumar (Commercial & BD Lead)']);
    setInquiryAttachedFile(null);
    setInquiryRawPasteText('');
    setInquiryExtracting(false);
    setInquiryExtractStatusMsg('');
    setInquiryExtractionMeta(null);
    setInquiryCustomerGstin('');
    setInquiryCustomerAddress('');
    setInquiryExtractedLineItems([]);
    setInquiryExpandedTarget(null);
    setInquirySubmitAttempted(false);
    setInquiryTouched({ company: false });
    setInquiryClearedNotice(announceClear ? 'All inquiry fields cleared.' : '');
  };

  // Handler: Open Add Lead Modal
  const handleOpenAddLead = () => {
    resetNewInquiryModalFields(false);
    setIsNewLeadOpen(true);
    fetchAiSettings(false)
      .then(({ settings }) => setInquiryAiStatus(settings))
      .catch(() => {
        // Non-blocking AI status check
      });
  };

  const applyInquiryExtraction = (res: RfqExtractionResult) => {
    setInquiryClearedNotice('');
    setInquiryExtractionMeta(res);
    if (res.customerName) setLeadCompanyName(res.customerName);
    if (res.contactPerson) setLeadContactPerson(res.contactPerson);
    if (res.email) setLeadEmail(res.email);
    if (res.phone) setLeadPhone(res.phone);
    if (res.address) {
      setLeadLocation(res.address);
      setInquiryCustomerAddress(res.address);
    }
    if (res.gstin) setInquiryCustomerGstin(res.gstin);
    if (res.vertical) setLeadVertical(res.vertical);
    if (res.rfqNumber) setLeadRfqNumber(res.rfqNumber);
    if (res.projectTitle) setLeadRfqTitle(res.projectTitle);
    if (res.technicalScope) setLeadTechnicalScope(res.technicalScope);
    if (res.targetDeliveryDate) setLeadTargetDeliveryDate(res.targetDeliveryDate);
    if (res.priority) setLeadPriority(res.priority);
    if (res.estimatedValue > 0) setLeadEstimatedValue(res.estimatedValue);
    if (res.notes) setLeadNotes(res.notes);
    if (res.lineItems && res.lineItems.length > 0) {
      setInquiryExtractedLineItems(res.lineItems);
    }
    if (res.leadSource) {
      setLeadSource(res.leadSource);
    } else if (res.sourceFormat === 'WhatsApp / Email Text') {
      setLeadSource('Direct Enterprise Inbound');
    }
  };

  const handleInquiryFileSelected = async (meta: AttachedFileMeta) => {
    setInquiryAttachedFile(meta);
    if (!leadDrawingAttachedFile) {
      setLeadDrawingAttachedFile(meta);
      setLeadDrawingRef(meta.name);
    }
    if (!meta.rawFile) return;
    setInquiryExtracting(true);
    setInquiryExtractStatusMsg(`Reading ${meta.name}...`);
    try {
      const result = await extractInquiryFromFileWithAi(
        meta.rawFile,
        customers,
        (msg) => setInquiryExtractStatusMsg(msg)
      );
      applyInquiryExtraction(result);
    } finally {
      setInquiryExtracting(false);
      setInquiryExtractStatusMsg('');
    }
  };

  const handleParseInquiryText = async (
    textToParse: string,
    label = 'Email_or_WhatsApp_Inquiry.txt'
  ) => {
    if (!textToParse.trim()) return;
    setInquiryExtracting(true);
    setInquiryExtractStatusMsg('Analyzing pasted customer inquiry with OpenRouter AI...');
    try {
      const result = await extractInquiryFromTextWithAi(
        textToParse,
        label,
        'WhatsApp / Email Text',
        customers,
        { onStatus: (msg) => setInquiryExtractStatusMsg(msg) }
      );
      applyInquiryExtraction(result);
    } finally {
      setInquiryExtracting(false);
      setInquiryExtractStatusMsg('');
    }
  };

  // Dynamic list of assignable team members
  const assigneeOptions = React.useMemo(() => {
    const defaultList = [
      'Anand Kumar (Commercial & BD Lead)',
      'Pooja Verma (Sales)',
      'Kavita Menon (Heavy Fabrication Lead)',
      'Deepak Varma (Machine Shop & CNC Lead)',
      'Naresh G. (Civil Construction Lead)',
      'Raghavan S. (Machine Repair Workshop Lead)',
      'Andrew Forbat (Director)',
      'Gopal Iyer (Procurement Officer)',
      'Meera Deshmukh (Finance Controller)'
    ];
    const userList = (users || []).map(u => `${u.name} (${u.role})`);
    const merged = Array.from(new Set([...userList, ...defaultList]));
    if (selectedLeadForManage?.owner && !merged.includes(selectedLeadForManage.owner)) {
      merged.unshift(selectedLeadForManage.owner);
    }
    if (selectedLeadForManage?.assignedTo) {
      selectedLeadForManage.assignedTo.forEach(m => {
        if (!merged.includes(m)) merged.unshift(m);
      });
    }
    return merged;
  }, [users, selectedLeadForManage?.owner, selectedLeadForManage?.assignedTo]);

  // Handler: Open Lead Inspection & Management Modal
  const handleOpenLeadManage = (lead: Lead) => {
    setSelectedLeadForManage(lead);
    setLeadModalTab('overview');
    setIsEditingLead(false);
    setIsHeaderAssignPopoverOpen(false);
    setIsCardAssignPopoverOpen(false);
    setAssigneeSearchQuery('');
    setEditCompanyName(lead.companyName);
    setEditContactPerson(lead.contactPerson);
    setEditPhone(lead.phone);
    setEditEmail(lead.email);
    setEditLocation(lead.location || '');
    setEditVertical(lead.vertical);
    setEditEstimatedValue(lead.estimatedValue);
    setEditRfqNumber(lead.rfqNumber || '');
    setEditRfqTitle(lead.rfqTitle || '');
    setEditTechnicalScope(lead.technicalScope || lead.notes || '');
    setEditTargetDeliveryDate(lead.targetDeliveryDate || lead.nextActionDate || '');
    setEditNextActionDate(lead.nextActionDate || new Date().toISOString().split('T')[0]);
    setEditPriority(lead.priority || 'High');
    setEditLeadSource(lead.leadSource || 'Direct Enterprise Inbound');
    setEditDrawingRef(lead.drawingRef || '');
    setEditNotes(lead.notes || '');
    const currentAssigned = lead.assignedTo && lead.assignedTo.length > 0 
      ? lead.assignedTo 
      : (lead.owner ? [lead.owner] : ['Anand Kumar (Commercial & BD Lead)']);
    setEditAssignedTo(currentAssigned);
    setEditOwner(lead.owner || currentAssigned[0]);
    setNewActivityText('');
  };

  // Handler: Quick toggle an assignee on/off in the active lead
  const handleQuickToggleAssignee = (person: string) => {
    if (!selectedLeadForManage || !person) return;
    const current = selectedLeadForManage.assignedTo && selectedLeadForManage.assignedTo.length > 0
      ? selectedLeadForManage.assignedTo
      : [selectedLeadForManage.owner || 'Unassigned'];

    let updated: string[];
    if (current.includes(person)) {
      if (current.length === 1) {
        showToast('An RFQ lead must have at least one assigned team member.', 'warning');
        return;
      }
      updated = current.filter(p => p !== person);
    } else {
      updated = [...current, person];
    }

    const newPrimary = updated.includes(selectedLeadForManage.owner)
      ? selectedLeadForManage.owner
      : updated[0];

    industrialStore.assignTeamToLead(selectedLeadForManage.id, updated, newPrimary);
    refresh();
    const fresh = industrialStore.getLeads().find(l => l.id === selectedLeadForManage.id);
    if (fresh) {
      setSelectedLeadForManage(fresh);
      setEditAssignedTo(fresh.assignedTo || updated);
      setEditOwner(fresh.owner || newPrimary);
    }
  };

  // Handler: Quick designate Primary Lead
  const handleQuickSetPrimary = (person: string) => {
    if (!selectedLeadForManage || !person) return;
    industrialStore.setPrimaryLeadAssignee(selectedLeadForManage.id, person);
    refresh();
    const fresh = industrialStore.getLeads().find(l => l.id === selectedLeadForManage.id);
    if (fresh) {
      setSelectedLeadForManage(fresh);
      setEditAssignedTo(fresh.assignedTo || []);
      setEditOwner(fresh.owner || person);
    }
  };

  // Handler: Bulk Assign Team to Selected Leads
  const handleExecuteBulkAssign = () => {
    if (selectedLeadIds.length === 0 || bulkAssignMembers.length === 0) return;
    selectedLeadIds.forEach(leadId => {
      const target = leads.find(l => l.id === leadId);
      if (!target) return;
      const existing = target.assignedTo && target.assignedTo.length > 0 ? target.assignedTo : [target.owner];
      const merged = Array.from(new Set([...existing, ...bulkAssignMembers]));
      industrialStore.assignTeamToLead(leadId, merged, target.owner);
    });
    refresh();
    setIsBulkAssignOpen(false);
    setBulkAssignMembers([]);
    setSelectedLeadIds([]);
  };

  // Handler: Cancel In-place Edits
  const handleCancelLeadEdits = () => {
    if (!selectedLeadForManage) return;
    setEditCompanyName(selectedLeadForManage.companyName);
    setEditContactPerson(selectedLeadForManage.contactPerson);
    setEditPhone(selectedLeadForManage.phone);
    setEditEmail(selectedLeadForManage.email);
    setEditLocation(selectedLeadForManage.location || '');
    setEditVertical(selectedLeadForManage.vertical);
    setEditEstimatedValue(selectedLeadForManage.estimatedValue);
    setEditRfqNumber(selectedLeadForManage.rfqNumber || '');
    setEditRfqTitle(selectedLeadForManage.rfqTitle || '');
    setEditTechnicalScope(selectedLeadForManage.technicalScope || selectedLeadForManage.notes || '');
    setEditTargetDeliveryDate(selectedLeadForManage.targetDeliveryDate || selectedLeadForManage.nextActionDate || '');
    setEditNextActionDate(selectedLeadForManage.nextActionDate || '');
    setEditPriority(selectedLeadForManage.priority || 'High');
    setEditLeadSource(selectedLeadForManage.leadSource || 'Direct Enterprise Inbound');
    setEditDrawingRef(selectedLeadForManage.drawingRef || '');
    setEditNotes(selectedLeadForManage.notes || '');
    const currentAssigned = selectedLeadForManage.assignedTo && selectedLeadForManage.assignedTo.length > 0
      ? selectedLeadForManage.assignedTo
      : [selectedLeadForManage.owner || 'Anand Kumar (Commercial & BD Lead)'];
    setEditAssignedTo(currentAssigned);
    setEditOwner(selectedLeadForManage.owner || currentAssigned[0]);
    setIsEditingLead(false);
  };

  // Handler: Save In-place Edits to Lead
  const handleSaveLeadEdits = () => {
    if (!selectedLeadForManage) return;
    const cleanAssigned = editAssignedTo.length > 0 ? editAssignedTo : [editOwner || selectedLeadForManage.owner];
    const finalPrimary = editOwner && cleanAssigned.includes(editOwner) ? editOwner : cleanAssigned[0];

    const updates: Partial<Lead> = {
      companyName: editCompanyName.trim() || selectedLeadForManage.companyName,
      contactPerson: editContactPerson.trim(),
      phone: editPhone.trim(),
      email: editEmail.trim(),
      location: editLocation.trim(),
      vertical: editVertical,
      estimatedValue: Number(editEstimatedValue) || selectedLeadForManage.estimatedValue,
      rfqNumber: editRfqNumber.trim(),
      rfqTitle: editRfqTitle.trim(),
      technicalScope: editTechnicalScope.trim(),
      targetDeliveryDate: editTargetDeliveryDate,
      nextActionDate: editNextActionDate.trim() || selectedLeadForManage.nextActionDate,
      priority: editPriority,
      leadSource: editLeadSource,
      drawingRef: editDrawingAttachedFile ? editDrawingAttachedFile.name : editDrawingRef.trim(),
      drawingData: editDrawingAttachedFile ? editDrawingAttachedFile.dataUrl : selectedLeadForManage.drawingData,
      drawingSize: editDrawingAttachedFile ? editDrawingAttachedFile.size : selectedLeadForManage.drawingSize,
      drawingType: editDrawingAttachedFile ? editDrawingAttachedFile.type : selectedLeadForManage.drawingType,
      notes: editNotes.trim(),
      owner: finalPrimary,
      assignedTo: cleanAssigned
    };
    industrialStore.updateLead(selectedLeadForManage.id, updates);
    const actorName = industrialStore.getCurrentUser()?.name || 'Director';
    industrialStore.addLeadActivityLog(selectedLeadForManage.id, {
      user: actorName,
      text: `Updated RFQ details. Assigned team: ${cleanAssigned.join(', ')} (Primary: ${finalPrimary}).`,
      type: 'note'
    });
    refresh();
    const updated = industrialStore.getLeads().find(l => l.id === selectedLeadForManage.id);
    setSelectedLeadForManage(updated || null);
    setIsEditingLead(false);
  };

  // Handler: Modal Stage Change
  const handleModalStageChange = (newStage: Lead['stage']) => {
    if (!selectedLeadForManage) return;
    industrialStore.updateLeadStage(selectedLeadForManage.id, newStage);
    industrialStore.addLeadActivityLog(selectedLeadForManage.id, {
      user: industrialStore.getCurrentUser()?.name || 'Director',
      text: `Stage advanced from "${selectedLeadForManage.stage}" to "${newStage}".`,
      type: 'stage'
    });
    refresh();
    const updated = industrialStore.getLeads().find(l => l.id === selectedLeadForManage.id);
    setSelectedLeadForManage(updated || null);
  };

  // Handler: Add Activity Log
  const handleAddActivityLog = () => {
    if (!selectedLeadForManage || !newActivityText.trim()) return;
    industrialStore.addLeadActivityLog(selectedLeadForManage.id, {
      user: industrialStore.getCurrentUser()?.name || 'Director',
      text: newActivityText.trim(),
      type: newActivityType
    });
    setNewActivityText('');
    refresh();
    const updated = industrialStore.getLeads().find(l => l.id === selectedLeadForManage.id);
    setSelectedLeadForManage(updated || null);
  };

  // Handler: Delete Lead
  const handleDeleteLead = (leadId: string) => {
    if (confirm('Are you sure you want to delete this Lead & RFQ inquiry?')) {
      industrialStore.deleteLead(leadId);
      refresh();
      setSelectedLeadForManage(null);
    }
  };

  // Handler: Save New Lead from Modal
  const handleSaveLead = (openQuoteAfter = false) => {
    setInquirySubmitAttempted(true);
    if (!leadCompanyName.trim()) {
      showToast('Please enter a client or company name.', 'warning');
      document.getElementById('new-inq-company')?.focus();
      return;
    }

    const cleanPrefix = leadCompanyName.slice(0, 4).toUpperCase().replace(/[^A-Z]/g, '') || 'IND';
    const finalRfqNumber = leadRfqNumber.trim() || `RFQ-${cleanPrefix}-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
    const finalDrawingRef = leadDrawingRef.trim() || `DRW-${cleanPrefix}-${finalRfqNumber.slice(-3)}.dwg`;
    const primaryAttachment = leadDrawingAttachedFile || inquiryAttachedFile;

    const createdLead = industrialStore.addLead({
      companyName: leadCompanyName.trim(),
      contactPerson: leadContactPerson.trim() || 'Procurement In-Charge',
      email: leadEmail.trim() || `${cleanPrefix.toLowerCase()}@industrial-client.com`,
      phone: leadPhone.trim() || '+91 98450 12000',
      vertical: leadVertical,
      estimatedValue: Number(leadEstimatedValue) || 1000000,
      stage: 'RFQ Received',
      owner: leadOwner || (leadAssignedTo[0] || 'Anand Kumar (Commercial & BD Lead)'),
      assignedTo: leadAssignedTo.length > 0 ? leadAssignedTo : [leadOwner || 'Anand Kumar (Commercial & BD Lead)'],
      nextActionDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      notes: leadNotes.trim() || (leadTechnicalScope.trim() ? `RFQ Specifications: ${leadTechnicalScope}` : 'New industrial inquiry recorded.'),
      rfqNumber: finalRfqNumber,
      rfqTitle: leadRfqTitle.trim() || `${leadCompanyName} — ${leadVertical} RFQ Requirements`,
      technicalScope: leadTechnicalScope.trim() || 'Standard tolerances and certified raw materials per ASTM/IS specifications.',
      targetDeliveryDate: leadTargetDeliveryDate,
      priority: leadPriority,
      leadSource: inquiryExtractionMeta?.extractionEngine === 'openrouter'
        ? `${leadSource} · OpenRouter AI`
        : leadSource,
      drawingRef: primaryAttachment ? primaryAttachment.name : finalDrawingRef,
      drawingData: primaryAttachment?.dataUrl,
      drawingSize: primaryAttachment?.size,
      drawingType: primaryAttachment?.type,
      location: leadLocation.trim() || 'Vadodara Heavy Plant',
      customerGstin: inquiryCustomerGstin.trim() || undefined,
      customerAddress: inquiryCustomerAddress.trim() || leadLocation.trim() || undefined,
      rfqFileName: inquiryAttachedFile?.name,
      rfqFileData: inquiryAttachedFile?.dataUrl,
      rfqFileType: inquiryAttachedFile?.type,
      extractedRfqSummary: inquiryExtractionMeta?.documentUnderstanding || inquiryExtractionMeta?.rawTextPreview?.slice(0, 500),
      rfqLineItems: inquiryExtractedLineItems.length > 0 ? inquiryExtractedLineItems : undefined,
      missingInfoFlags: inquiryExtractionMeta?.missingFields,
      activityLogs: [
        {
          id: `act-${Date.now()}`,
          timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
          user: leadOwner,
          text: `Inquiry recorded with RFQ ${finalRfqNumber} via ${leadSource}${inquiryExtractionMeta?.extractionEngine === 'openrouter' ? ' (Analyzed by OpenRouter AI)' : ''}.`,
          type: 'note'
        }
      ]
    });

    refresh();
    setIsNewLeadOpen(false);
    if (openQuoteAfter) {
      setQuoteEditorState({
        open: true,
        mode: 'create',
        existingQuote: null,
        initialLead: createdLead,
        initialItems: inquiryExtractedLineItems.length > 0 ? inquiryExtractedLineItems : undefined,
        initialPaymentTerms: inquiryExtractionMeta?.paymentTerms || undefined,
      });
    }
  };

  // Handler: Pre-populate Quote from Lead / RFQ
  const handlePrepareQuoteFromLead = (lead: Lead) => {
    setQuoteEditorState({
      open: true,
      mode: 'create',
      existingQuote: null,
      initialLead: lead,
      initialItems: lead.rfqLineItems,
    });
  };

  // Handler: Save New Quotation
  const handleCreateQuote = () => {
    if (!customerName) {
      showToast('Please enter a customer or company name.', 'warning');
      return;
    }

    const matchedCust = customers.find(c => c.companyName.toLowerCase() === customerName.toLowerCase());

    industrialStore.createQuotation({
      customerName,
      contactPerson: contactPerson || matchedCust?.contactPerson || 'Procurement Manager',
      customerGstin: matchedCust?.gstin,
      customerAddress: matchedCust?.address,
      customerStateCode: matchedCust?.stateCode,
      customerStateName: matchedCust?.stateName,
      customerEmail: matchedCust?.email,
      customerPhone: matchedCust?.phone,
      vertical,
      leadId: targetLeadId,
      status: requiresCommercialApproval ? 'Pending Approval' : 'Sent',
      date: new Date().toISOString().split('T')[0],
      validityDays: 30,
      items: items.map((it, idx) => ({
        id: `li-${idx}`,
        description: it.description,
        uom: it.uom,
        qty: it.qty,
        unitCost: it.unitCost,
        unitPrice: it.unitPrice,
        totalCost: it.qty * it.unitCost,
        totalPrice: it.qty * it.unitPrice,
        marginPercent: ((it.unitPrice - it.unitCost) / it.unitPrice) * 100,
        taxRate: 18
      })),
      subtotal: discountedPrice,
      taxAmount,
      totalAmount,
      totalCost,
      grossMarginPercent,
      discountPercent,
      paymentTerms,
      deliveryWeeks,
      requiresCommercialApproval,
      approvalReason: requiresCommercialApproval 
        ? `Margin ${grossMarginPercent.toFixed(1)}% vs ${marginFloor}% floor or ${discountPercent}% discount (> ${maxDiscountAllowed}% limit).` 
        : undefined
    });

    refresh();
    setIsNewQuoteOpen(false);
    setTargetLeadId(undefined);
  };

  // Handler: Create Revision
  const handleCreateRevision = () => {
    if (!selectedQuoteForRev || !revNote) {
      showToast('Please enter a reason or change note for this revision.', 'warning');
      return;
    }

    const updatedSubtotal = selectedQuoteForRev.subtotal + revPriceAdjustment;
    const updatedTax = updatedSubtotal * 0.18;

    industrialStore.createQuotationRevision(selectedQuoteForRev.id, {
      subtotal: updatedSubtotal,
      taxAmount: updatedTax,
      totalAmount: updatedSubtotal + updatedTax,
      status: 'Sent'
    }, revNote);

    refresh();
    setIsRevisionOpen(false);
    setSelectedQuoteForRev(null);
    setRevNote('');
  };

  // Date synchronization handlers
  const handleStartDateChange = (val: string) => {
    setProjectStartDate(val);
    if (val && targetWeeks > 0) {
      const d = new Date(val);
      d.setDate(d.getDate() + targetWeeks * 7);
      setProjectEndDate(d.toISOString().split('T')[0]);
    }
  };

  const handleEndDateChange = (val: string) => {
    setProjectEndDate(val);
    if (projectStartDate && val) {
      const startMs = new Date(projectStartDate).getTime();
      const endMs = new Date(val).getTime();
      const days = Math.round((endMs - startMs) / 86400000);
      const computedWeeks = Math.max(1, Math.round(days / 7));
      setTargetWeeks(computedWeeks);
    }
  };

  const handleWeeksChange = (w: number) => {
    const clampedWeeks = Math.max(1, w);
    setTargetWeeks(clampedWeeks);
    if (projectStartDate) {
      const d = new Date(projectStartDate);
      d.setDate(d.getDate() + clampedWeeks * 7);
      setProjectEndDate(d.toISOString().split('T')[0]);
    }
  };

  // Gate management handlers
  const handleToggleGate = (groupId: string, gateId: string) => {
    setKickoffGateGroups(prev => prev.map(grp => {
      if (grp.id !== groupId) return grp;
      return {
        ...grp,
        gates: grp.gates.map(g => g.id === gateId ? { ...g, checked: !g.checked } : g)
      };
    }));
  };

  const handleToggleMandatory = (groupId: string, gateId: string) => {
    setKickoffGateGroups(prev => prev.map(grp => {
      if (grp.id !== groupId) return grp;
      return {
        ...grp,
        gates: grp.gates.map(g => g.id === gateId ? { ...g, isRequired: !g.isRequired } : g)
      };
    }));
  };

  const handleUpdateGateLabel = (groupId: string, gateId: string, newLabel: string) => {
    setKickoffGateGroups(prev => prev.map(grp => {
      if (grp.id !== groupId) return grp;
      return {
        ...grp,
        gates: grp.gates.map(g => g.id === gateId ? { ...g, label: newLabel } : g)
      };
    }));
  };

  const handleDeleteGate = (groupId: string, gateId: string) => {
    setKickoffGateGroups(prev => prev.map(grp => {
      if (grp.id !== groupId) return grp;
      return {
        ...grp,
        gates: grp.gates.filter(g => g.id !== gateId)
      };
    }));
  };

  const handleAddGate = (groupId: string) => {
    const label = (newGateLabelMap[groupId] || '').trim();
    if (!label) return;
    setKickoffGateGroups(prev => prev.map(grp => {
      if (grp.id !== groupId) return grp;
      return {
        ...grp,
        gates: [
          ...grp.gates,
          {
            id: `gate-${Date.now()}-${Math.floor(Math.random() * 899 + 100)}`,
            label,
            isRequired: true,
            checked: true
          }
        ]
      };
    }));
    setNewGateLabelMap(prev => ({ ...prev, [groupId]: '' }));
  };

  const handleUpdateGroupName = (groupId: string, newName: string) => {
    if (!newName.trim()) return;
    setKickoffGateGroups(prev => prev.map(grp => grp.id === groupId ? { ...grp, name: newName.trim() } : grp));
    setEditingGroupId(null);
  };

  const handleDeleteGroup = async (groupId: string) => {
    const ok = await confirmAction({
      title: 'Delete Kickoff Gate Group?',
      message: 'This removes the selected checklist group from the current PO kickoff template.',
      confirmLabel: 'Delete Group',
      tone: 'danger'
    });
    if (ok) {
      setKickoffGateGroups(prev => prev.filter(grp => grp.id !== groupId));
      showToast('Kickoff gate group removed.', 'info');
    }
  };

  const handleAddNewGroup = () => {
    if (!newGroupName.trim()) return;
    const colors = ['#0284c7', '#7c3aed', '#059669', '#d97706', '#dc2626', '#0891b2', '#475569'];
    const assignedColor = colors[kickoffGateGroups.length % colors.length];
    const newGrp: KickoffGateGroup = {
      id: `grp-${Date.now()}`,
      name: newGroupName.trim(),
      color: assignedColor,
      gates: []
    };
    setKickoffGateGroups(prev => [...prev, newGrp]);
    setNewGroupName('');
    setIsAddingGroup(false);
  };

  const handleResetGateGroups = async () => {
    const ok = await confirmAction({
      title: 'Reset Kickoff Gate Templates?',
      message: 'Restore all kickoff gate checklist groups back to standard company default templates?',
      confirmLabel: 'Reset Defaults',
      tone: 'primary'
    });
    if (ok) {
      const defaults = industrialStore.resetKickoffGateGroups();
      setKickoffGateGroups(defaults);
      showToast('Kickoff gate templates reset to company defaults.', 'success');
    }
  };

  // Handler: Open Kickoff / Customer PO Initiation from Quotation
  const handleOpenKickoff = (quote: Quotation) => {
    setPoInitQuote(quote);
    return;
    setSelectedQuoteForKickoff(quote);
    const cleanPrefix = quote.customerName.slice(0, 4).toUpperCase().replace(/[^A-Z]/g, '') || 'PO';
    setPoNumber(`PO/${cleanPrefix}/2026/${Math.floor(Math.random() * 899 + 100)}`);
    const today = new Date().toISOString().split('T')[0];
    setPoDate(today);
    setProjectStartDate(today);
    const w = quote.deliveryWeeks || 6;
    setTargetWeeks(w);
    const end = new Date(today);
    end.setDate(end.getDate() + (w * 7));
    setProjectEndDate(end.toISOString().split('T')[0]);
    setOrderValue(quote.totalAmount);
    setPoPaymentTerms(quote.paymentTerms);

    // Initialize Budgeting (Defaults to 82% subtotal baseline & Whole Project Cap)
    const approvedBudget = Math.round(quote.subtotal * 0.82);
    setKickoffTotalBudget(approvedBudget);
    setKickoffBudgetingMode('Whole Project');
    const defaultStages = generateDefaultStages(quote.vertical, undefined, false, [], approvedBudget);
    setKickoffStages(defaultStages);

    const matchingUnit = industrialStore.getBusinessUnits().find(u => u.name === quote.vertical);
    setKickoffProjectOwner(matchingUnit?.headOfBusiness || 'Kavita Menon (Project Lead)');

    setKickoffGateGroups(industrialStore.getKickoffGateGroups());
    setIsAddingGroup(false);
    setNewGroupName('');
    setEditingGateId(null);
    setEditingGroupId(null);
    setIsKickoffModalOpen(true);
  };

  const handleStageBudgetChange = (stageId: string, val: number) => {
    setKickoffStages(prev => prev.map(s => s.id === stageId ? { ...s, budgetAllocated: Math.max(0, val) } : s));
  };

  const handleNormalizeStageBudgets = () => {
    if (kickoffStages.length === 0 || kickoffTotalBudget <= 0) return;
    const currentSum = kickoffStages.reduce((sum, s) => sum + (s.budgetAllocated || 0), 0);
    if (currentSum === 0) {
      const evenShare = Math.round(kickoffTotalBudget / kickoffStages.length);
      setKickoffStages(prev => prev.map((s, idx) => ({
        ...s,
        budgetAllocated: idx === prev.length - 1 ? kickoffTotalBudget - (evenShare * (prev.length - 1)) : evenShare
      })));
    } else {
      const factor = kickoffTotalBudget / currentSum;
      let running = 0;
      setKickoffStages(prev => prev.map((s, idx) => {
        if (idx === prev.length - 1) {
          return { ...s, budgetAllocated: Math.max(0, kickoffTotalBudget - running) };
        }
        const alloc = Math.round((s.budgetAllocated || 0) * factor);
        running += alloc;
        return { ...s, budgetAllocated: alloc };
      }));
    }
  };

  // Handler: Confirm Kickoff and Launch Project
  const handleConfirmKickoff = () => {
    if (!selectedQuoteForKickoff) return;
    if (!poNumber.trim()) {
      showToast('Please enter a valid Customer PO Number.', 'warning');
      return;
    }

    const allGates = kickoffGateGroups.flatMap(grp => grp.gates);
    const mandatoryGates = allGates.filter(g => g.isRequired);
    const uncheckedMandatory = mandatoryGates.filter(g => !g.checked);

    if (uncheckedMandatory.length > 0) {
      showToast(
        `${uncheckedMandatory.length} mandatory production kickoff gate(s) must be verified before releasing to production.`,
        'warning',
        'Kickoff Gates Required'
      );
      return;
    }

    // Persist current active gate groups configuration
    industrialStore.saveKickoffGateGroups(kickoffGateGroups);

    const differenceFlags: string[] = [];
    const priceDiff = orderValue - selectedQuoteForKickoff.totalAmount;
    if (Math.abs(priceDiff) > 100) {
      differenceFlags.push(
        `PO Value ₹${(orderValue / 100000).toFixed(2)}L vs Quote ₹${(selectedQuoteForKickoff.totalAmount / 100000).toFixed(2)}L (${priceDiff < 0 ? '-' : '+'}₹${Math.abs(priceDiff).toLocaleString()})`
      );
    }
    if (poPaymentTerms.trim().toLowerCase() !== selectedQuoteForKickoff.paymentTerms.trim().toLowerCase()) {
      differenceFlags.push(`Terms changed: Quoted "${selectedQuoteForKickoff.paymentTerms}" vs PO "${poPaymentTerms}"`);
    }

    const finalBudget = kickoffTotalBudget > 0 ? kickoffTotalBudget : Math.round(selectedQuoteForKickoff.subtotal * 0.82);
    const finalStages = kickoffBudgetingMode === 'Stage-Wise' && kickoffStages.length > 0
      ? kickoffStages
      : generateDefaultStages(selectedQuoteForKickoff.vertical, undefined, false, [], finalBudget);

    const newProject = industrialStore.convertPOToProject({
      poNumber,
      quotationNumber: selectedQuoteForKickoff.quotationNumber,
      customerName: selectedQuoteForKickoff.customerName,
      vertical: selectedQuoteForKickoff.vertical,
      projectName: `${selectedQuoteForKickoff.customerName} — ${selectedQuoteForKickoff.vertical} Execution`,
      budgetApproved: finalBudget,
      budgetingMode: kickoffBudgetingMode,
      owner: kickoffProjectOwner || 'Kavita Menon (Project Lead)',
      targetWeeks,
      startDate: projectStartDate,
      targetDate: projectEndDate,
      kickoffGates: kickoffGateGroups,
      kickoffCompletedBy: industrialStore.getCurrentUser()?.name || 'Director',
      leadId: selectedQuoteForKickoff.leadId,
      poValue: orderValue,
      stages: finalStages
    });

    const newCpo: CustomerPO = {
      id: `cpo-${Date.now()}`,
      poNumber,
      quotationId: selectedQuoteForKickoff.id,
      quotationNumber: selectedQuoteForKickoff.quotationNumber,
      customerName: selectedQuoteForKickoff.customerName,
      vertical: selectedQuoteForKickoff.vertical,
      orderValue,
      poDate,
      deliveryDeadline: projectEndDate,
      projectStartDate,
      projectEndDate,
      kickoffGates: kickoffGateGroups,
      paymentTerms: poPaymentTerms,
      differenceFlags,
      status: 'Converted to Project',
      convertedProjectCode: newProject.code,
      leadId: selectedQuoteForKickoff.leadId,
      advanceAmountPaid: Math.round(orderValue * 0.3),
      poFileRef: `PO_Signed_${selectedQuoteForKickoff.customerName.slice(0, 4).toUpperCase()}_2026.pdf`
    };
    industrialStore.addCustomerPO(newCpo);

    refresh();
    setIsKickoffModalOpen(false);
    setLaunchedProjectNotice({
      projectCode: newProject.code,
      customerName: selectedQuoteForKickoff.customerName
    });
    setSelectedQuoteForKickoff(null);
  };

  // Handler: Open Outcome
  const handleOpenOutcome = (quote: Quotation) => {
    setSelectedQuoteForOutcome(quote);
    setOutcomeStatus(quote.status === 'Accepted' ? 'Accepted' : 'Lost');
    setIsOutcomeModalOpen(true);
  };

  // Handler: Save Outcome
  const handleSaveOutcome = () => {
    if (!selectedQuoteForOutcome) return;
    industrialStore.updateQuotationOutcome(selectedQuoteForOutcome.id, outcomeStatus, outcomeReason);
    refresh();
    setIsOutcomeModalOpen(false);
    
    // If accepted/won, offer immediate PO intake!
    if (outcomeStatus === 'Accepted') {
      const q = selectedQuoteForOutcome;
      setSelectedQuoteForOutcome(null);
      setTimeout(() => {
        handleOpenKickoff(q);
      }, 250);
    } else {
      setSelectedQuoteForOutcome(null);
    }
  };

  // Filtered Leads
  const filteredLeads = leads.filter(l => {
    if (stageFilter !== 'All' && l.stage !== stageFilter) return false;
    if (verticalFilter !== 'All' && l.vertical !== verticalFilter) return false;

    const leadTeam = l.assignedTo && l.assignedTo.length > 0 ? l.assignedTo : (l.owner ? [l.owner] : []);

    // Filter by Assigned Person
    if (assigneeFilter === 'Me') {
      const currentUserName = (industrialStore.getCurrentUser()?.name || '').toLowerCase();
      const isAssigned = leadTeam.some(m => m.toLowerCase().includes(currentUserName));
      if (!isAssigned) return false;
    } else if (assigneeFilter !== 'All') {
      if (!leadTeam.includes(assigneeFilter)) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCompany = l.companyName.toLowerCase().includes(q);
      const matchContact = l.contactPerson.toLowerCase().includes(q);
      const matchRfq = (l.rfqNumber || '').toLowerCase().includes(q);
      const matchTitle = (l.rfqTitle || '').toLowerCase().includes(q);
      const matchAssignees = leadTeam.some(m => m.toLowerCase().includes(q));
      return matchCompany || matchContact || matchRfq || matchTitle || matchAssignees;
    }
    return true;
  });

  // Streamlined Row-based Leads List (Inspired by Shrawello CRM reference design)
  // Low cognitive load upfront, with rich deep-dive popup modal on click
  const renderStreamlinedLeadsList = (leadsList: Lead[]) => {
    if (leadsList.length === 0) {
      return (
        <div className="sales-empty-state">
          <div className="sales-empty-icon" aria-hidden="true">
            <Search size={20} />
          </div>
          <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--color-primary-dark)' }}>
            No matching inquiries or RFQs found
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '380px' }}>
            Try adjusting your search query, vertical filter, or stage filter to find active inquiries.
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
            {(searchQuery || verticalFilter !== 'All' || assigneeFilter !== 'All' || stageFilter !== 'All') && (
              <button
                type="button"
                className="btn-secondary sales-pill-btn"
                onClick={() => {
                  setSearchQuery('');
                  setVerticalFilter('All');
                  setAssigneeFilter('All');
                  setStageFilter('All');
                }}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset Filters</span>
              </button>
            )}
            <button
              type="button"
              className="btn-lime sales-pill-btn"
              onClick={handleOpenAddLead}
            >
              <Plus size={13} aria-hidden="true" />
              <span>New Inquiry</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="crm-list-wrapper">
        {/* Floating Bulk Action Bar */}
        {selectedLeadIds.length > 0 && (
          <div style={{
            position: 'sticky',
            top: '8px',
            zIndex: 30,
            background: 'var(--color-primary-dark)',
            color: '#ffffff',
            borderRadius: 'var(--radius-md)',
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            boxShadow: 'var(--shadow-dropdown)',
            border: '1px solid rgba(253, 103, 2, 0.38)',
            animation: 'fadeIn 0.2s ease'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{
                background: '#fd6702',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '11px',
                padding: '2px 9px',
                borderRadius: '9999px'
              }}>
                {selectedLeadIds.length} {selectedLeadIds.length === 1 ? 'Inquiry' : 'Inquiries'} Selected
              </span>
              <span style={{ fontSize: '12px', color: '#f5e6dc' }}>
                Assign team members to all selected RFQs in one step
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="btn-lime"
                style={{ padding: '6px 14px', fontSize: '11.5px' }}
                onClick={() => {
                  setBulkAssignMembers([]);
                  setIsBulkAssignOpen(true);
                }}
              >
                <Users size={13} />
                <span>Assign Team Members</span>
              </button>
              <button
                type="button"
                className="btn-ghost"
                style={{ color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.2)', padding: '5px 12px', fontSize: '11.5px' }}
                onClick={() => setSelectedLeadIds([])}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Table Column Headers */}
        <div className="crm-list-header">
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <input
              type="checkbox"
              aria-label="Select all leads"
              style={{ accentColor: '#059669', width: '15px', height: '15px', borderRadius: '4px', cursor: 'pointer' }}
              checked={selectedLeadIds.length === leadsList.length && leadsList.length > 0}
              onChange={e => {
                if (e.target.checked) {
                  setSelectedLeadIds(leadsList.map(l => l.id));
                } else {
                  setSelectedLeadIds([]);
                }
              }}
              title="Select / Deselect all"
            />
          </div>
          <div></div>
          <div>Lead & RFQ</div>
          <div>Plant & Vertical</div>
          <div>Follow-Up & Target</div>
          <div>Value & Team</div>
          <div style={{ textAlign: 'right', paddingRight: '4px' }}>Stage</div>
        </div>

        {/* Rows */}
        {leadsList.map(lead => {
          const isSelected = selectedLeadIds.includes(lead.id);

          const getStageStyle = (stg: Lead['stage']) => {
            switch (stg) {
              case 'Won':
                return { bg: '#ecfdf5', color: '#059669', border: 'rgba(16, 185, 129, 0.28)', dot: '#10b981' };
              case 'Quotation Sent':
                return { bg: '#fffbeb', color: '#b45309', border: 'rgba(245, 158, 11, 0.28)', dot: '#f59e0b' };
              case 'Negotiation':
                return { bg: '#f0f9ff', color: '#0369a1', border: 'rgba(14, 165, 233, 0.28)', dot: '#0284c7' };
              case 'RFQ Received':
                return { bg: '#f0f9ff', color: '#0284c7', border: 'rgba(14, 165, 233, 0.24)', dot: '#0ea5e9' };
              case 'Contacted':
                return { bg: '#f8fafc', color: '#475569', border: 'rgba(148, 163, 184, 0.3)', dot: '#64748b' };
              case 'Lost':
                return { bg: '#fef2f2', color: '#dc2626', border: 'rgba(239, 68, 68, 0.25)', dot: '#ef4444' };
              case 'New':
              default:
                return { bg: '#f8fafc', color: '#0f172a', border: 'rgba(15, 23, 42, 0.14)', dot: '#0f172a' };
            }
          };

          const stageStyle = getStageStyle(lead.stage);
          const avatarInitial = lead.companyName.trim().charAt(0).toUpperCase() || 'L';
          const plantLocation = lead.location || (
            lead.companyName.includes('Larsen') ? 'Vadodara Heavy Plant' :
            lead.companyName.includes('BEML') ? 'Bengaluru Mining Complex' :
            lead.companyName.includes('Tata') ? 'Jamshedpur Infra Site' :
            lead.companyName.includes('Bharat') ? 'Pune Precision Unit' :
            lead.companyName.includes('HAL') ? 'HAL Bengaluru Engine Div' :
            'Peenya Industrial Works'
          );

          const todayIso = '2026-10-26';
          const isFollowUpOverdue = Boolean(lead.nextActionDate && lead.nextActionDate < todayIso && lead.stage !== 'Won' && lead.stage !== 'Lost');
          const isFollowUpToday = lead.nextActionDate === todayIso;

          return (
            <div
              key={lead.id}
              className={`crm-list-row ${isSelected ? 'is-selected' : ''}`}
              onClick={() => handleOpenLeadManage(lead)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenLeadManage(lead);
                }
              }}
            >
              {/* Checkbox */}
              <div onClick={e => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center' }}>
                <input
                  type="checkbox"
                  aria-label={`Select ${lead.companyName}`}
                  checked={isSelected}
                  onChange={e => {
                    if (e.target.checked) {
                      setSelectedLeadIds([...selectedLeadIds, lead.id]);
                    } else {
                      setSelectedLeadIds(selectedLeadIds.filter(id => id !== lead.id));
                    }
                  }}
                  style={{ accentColor: '#059669', width: '15px', height: '15px', borderRadius: '4px', cursor: 'pointer' }}
                />
              </div>

              {/* Avatar Initial */}
              <div className="crm-col-avatar" style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: '#f8fafc',
                border: '1px solid rgba(15, 23, 42, 0.09)',
                color: 'var(--color-primary-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '13px'
              }}>
                {avatarInitial}
              </div>

              {/* Lead Name & RFQ ID */}
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-main)' }}>
                    {lead.companyName}
                  </span>
                  {lead.priority === 'Critical' && (
                    <span className="status-pill alert" style={{ fontSize: '9px', padding: '1px 6px' }}>
                      CRITICAL
                    </span>
                  )}
                </div>
                <div style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="data-code" style={{ fontSize: '10.5px', color: '#059669', background: '#ecfdf5', fontWeight: 600 }}>
                    {lead.rfqNumber || `LD-${lead.id}`}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {lead.contactPerson}
                  </span>
                </div>
              </div>

              {/* Destination / Plant & Vertical */}
              <div className="crm-col-plant" style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <MapPin size={12} color="var(--text-light)" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {plantLocation}
                  </span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '17px', marginTop: '1px' }}>
                  {lead.vertical}
                </div>
              </div>

              {/* Next Follow Up / Target Date */}
              <div className="crm-col-followup">
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                  <Calendar size={12} color={isFollowUpOverdue ? '#dc2626' : isFollowUpToday ? '#059669' : 'var(--text-light)'} />
                  <span className="kpi-number" style={{ fontSize: '11.5px', fontWeight: 600, color: isFollowUpOverdue ? '#dc2626' : isFollowUpToday ? '#059669' : 'var(--text-secondary)' }}>
                    {lead.nextActionDate || 'No follow-up'}
                  </span>
                  {isFollowUpOverdue && (
                    <span className="status-pill alert" style={{ fontSize: '9px', padding: '1px 5px' }}>Overdue</span>
                  )}
                  {isFollowUpToday && (
                    <span className="status-pill completed" style={{ fontSize: '9px', padding: '1px 5px' }}>Today</span>
                  )}
                </div>
                {lead.targetDeliveryDate && (
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Delivery: {lead.targetDeliveryDate}
                  </div>
                )}
              </div>

              {/* Commercial Value & Multi-Assignee Avatar Stack */}
              <div className="crm-col-value">
                <div className="kpi-number" style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>
                  ₹{(lead.estimatedValue).toLocaleString('en-IN')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {(lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner || 'Unassigned']).slice(0, 3).map((assignee, idx) => {
                      const initials = assignee.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
                      const colors = [
                        { bg: '#ecfdf5', text: '#065f46' },
                        { bg: '#f0f9ff', text: '#0369a1' },
                        { bg: '#f1f5f9', text: '#334155' }
                      ];
                      const c = colors[idx % colors.length];
                      return (
                        <div
                          key={assignee}
                          title={`${assignee}${assignee === lead.owner ? ' (Primary Lead)' : ''}`}
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            background: c.bg,
                            color: c.text,
                            border: '1.5px solid #ffffff',
                            boxShadow: '0 1px 2px rgba(15,23,42,0.08)',
                            fontSize: '8.5px',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginLeft: idx > 0 ? '-6px' : '0',
                            zIndex: 3 - idx
                          }}
                        >
                          {initials}
                        </div>
                      );
                    })}
                    {(lead.assignedTo || []).length > 3 && (
                      <span style={{ fontSize: '9px', color: 'var(--text-muted)', fontWeight: 700, marginLeft: '3px' }}>
                        +{(lead.assignedTo || []).length - 3}
                      </span>
                    )}
                  </div>

                  <span
                    style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '85px' }}
                    title={`Assigned: ${(lead.assignedTo || [lead.owner]).join(', ')}`}
                  >
                    {lead.owner ? lead.owner.split(' ')[0] : 'Unassigned'}
                    {(lead.assignedTo && lead.assignedTo.length > 1) ? ` +${lead.assignedTo.length - 1}` : ''}
                  </span>
                </div>
              </div>

              {/* Status Pill */}
              <div className="crm-col-status" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  justifyContent: 'center',
                  padding: '4px 11px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 600,
                  background: stageStyle.bg,
                  color: stageStyle.color,
                  border: `1px solid ${stageStyle.border}`,
                  minWidth: '94px',
                  whiteSpace: 'nowrap',
                  textAlign: 'center'
                }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: stageStyle.dot }} />
                  <span>{lead.stage}</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="sales-workspace">
      <div className="visually-hidden" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Launched Project Success Toast */}
      {launchedProjectNotice && (
        <div style={{
          background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
          border: '1px solid #86efac',
          borderRadius: 'var(--radius-md)',
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          boxShadow: '0 4px 12px rgba(22, 163, 74, 0.08)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#16a34a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#14532d' }}>
                Customer PO Verified & Execution Project Kickoff Created!
              </div>
              <div style={{ fontSize: '12px', color: '#166534', marginTop: '2px' }}>
                Project <strong>{launchedProjectNotice.projectCode}</strong> for <strong>{launchedProjectNotice.customerName}</strong> has been transferred into Projects Execution.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn-lime"
              style={{ fontSize: '11.5px', padding: '6px 14px' }}
              onClick={() => onNavigateToTab?.({ tab: 'projects', projectCode: launchedProjectNotice.projectCode })}
            >
              <Rocket size={13} />
              <span>Open in Projects Execution →</span>
            </button>
            <button
              className="btn-ghost"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              onClick={() => setLaunchedProjectNotice(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Header & Single-Row Navigation Toolbar */}
      {(() => {
        const currentSection =
          viewMode === 'pipeline'
            ? 'pipeline'
            : viewMode === 'calendar'
              ? 'calendar'
              : activeTab;
        const salesSections: Array<{
          id: 'pipeline' | 'leads' | 'quotes' | 'customer-pos' | 'calendar';
          label: string;
          hint?: string;
          icon?: 'workflow' | 'calendar';
        }> = [
          {
            id: 'pipeline',
            label: 'Pipeline',
            hint: 'See every deal move from inquiry to confirmed order in one view',
            icon: 'workflow',
          },
          { id: 'leads', label: `Inquiries (${leads.length})` },
          { id: 'quotes', label: `Quotes (${quotations.length})` },
          { id: 'customer-pos', label: `Customer Orders (${customerPOs.length})` },
          {
            id: 'calendar',
            label: 'Calendar',
            hint: 'Upcoming follow-ups and target delivery dates',
            icon: 'calendar',
          },
        ];

        const selectSection = (id: typeof salesSections[number]['id']) => {
          if (id === 'pipeline') {
            setViewMode('pipeline');
            setLiveAnnouncement('Showing Sales Pipeline view');
          } else if (id === 'calendar') {
            setViewMode('calendar');
            setLiveAnnouncement('Showing Sales Follow-up Calendar');
          } else {
            setViewMode('stages');
            setActiveTab(id);
            const labelMap = {
              leads: `Inquiries (${leads.length})`,
              quotes: `Commercial Quotations (${quotations.length})`,
              'customer-pos': `Customer Orders (${customerPOs.length})`,
            };
            setLiveAnnouncement(`Showing ${labelMap[id]}`);
          }
          requestAnimationFrame(() => {
            salesTabRefs.current[id]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          });
        };

        const handleSectionKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
          let nextIdx: number | null = null;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % salesSections.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + salesSections.length) % salesSections.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = salesSections.length - 1;
          if (nextIdx === null) return;
          e.preventDefault();
          const target = salesSections[nextIdx];
          selectSection(target.id);
          requestAnimationFrame(() => {
            salesTabRefs.current[target.id]?.focus();
          });
        };

        const isQuotesFocused = currentSection === 'quotes';

        return (
          <div className="apple-toolbar sales-toolbar">
            <div className="apple-toolbar-left">
              <div className="apple-segmented-group" role="tablist" aria-label="Sales sections">
                {salesSections.map((sec, idx) => {
                  const isSelected = currentSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      id={`sales-tab-${sec.id}`}
                      ref={(el) => {
                        salesTabRefs.current[sec.id] = el;
                      }}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      className={`apple-segmented-btn ${isSelected ? 'active' : ''}`}
                      onClick={() => selectSection(sec.id)}
                      onKeyDown={(e) => handleSectionKeyDown(e, idx)}
                      title={sec.hint}
                    >
                      {sec.icon === 'workflow' && <Workflow size={13} aria-hidden="true" />}
                      {sec.icon === 'calendar' && <Calendar size={13} aria-hidden="true" />}
                      <span>{sec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Global Action Buttons — Unified Warm Porcelain Hierarchy */}
            <div className="apple-toolbar-right sales-toolbar-actions" role="group" aria-label="Sales actions">
              {onNavigateToTab && (
                <button
                  type="button"
                  className="btn-ghost sales-pill-btn"
                  style={{ border: '1px solid rgba(94, 32, 4, 0.12)' }}
                  onClick={() => onNavigateToTab('reports')}
                  title="Open Sales Report in Reports"
                >
                  <FileSpreadsheet size={13} color="#c2410c" aria-hidden="true" />
                  <span>Sales Report</span>
                </button>
              )}

              <button
                type="button"
                className="sales-rfq-btn"
                onClick={() => setIsRfqExtractorOpen(true)}
                title="Upload any RFQ PDF, Excel, Word, CSV, TXT or Image to extract fields automatically"
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>Upload Any RFQ</span>
              </button>

              <span className="sales-toolbar-divider" aria-hidden="true" />

              <button
                type="button"
                className={`${isQuotesFocused ? 'btn-secondary' : 'btn-lime'} sales-pill-btn`}
                onClick={handleOpenAddLead}
              >
                <Plus size={14} aria-hidden="true" />
                <span>New Inquiry</span>
              </button>

              <button
                type="button"
                className={`${isQuotesFocused ? 'btn-lime' : 'btn-secondary'} sales-pill-btn`}
                onClick={() => {
                  setQuoteEditorState({
                    open: true,
                    mode: 'create',
                    existingQuote: null,
                    initialLead: null,
                  });
                }}
              >
                <FileText size={13} aria-hidden="true" />
                <span>New Quote</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* VIEW 1: GUIDED PIPELINE JOURNEY (Step-by-Step Integrated Mode) */}
      {viewMode === 'pipeline' && (
        <div role="tabpanel" aria-labelledby="sales-tab-pipeline" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Interactive 3-Step Sales Guide */}
          <div className="sales-pipeline-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <h2 className="sales-ledger-title" style={{ fontSize: '15px' }}>
                How Sales Flows (3 Simple Steps)
              </h2>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Click a step to open its ledger, or click any inquiry row below to manage it.
              </span>
            </div>

            <div className="sales-pipeline-steps">
              <button
                type="button"
                className="sales-step-tile"
                onClick={() => {
                  setViewMode('stages');
                  setActiveTab('leads');
                  setLiveAnnouncement(`Showing Inquiries (${leads.length})`);
                }}
              >
                <span className="sales-step-badge" style={{ background: '#fff4ec', color: '#c2410c', border: '1px solid rgba(253,103,2,0.28)' }}>
                  1
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    Customer Inquiry
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Record what the client needs ({leads.length})
                  </div>
                </div>
                <ChevronRight size={14} color="var(--text-light)" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="sales-step-tile"
                onClick={() => {
                  setViewMode('stages');
                  setActiveTab('quotes');
                  setLiveAnnouncement(`Showing Commercial Quotations (${quotations.length})`);
                }}
              >
                <span className="sales-step-badge" style={{ background: '#fffbeb', color: '#b45309', border: '1px solid rgba(245,158,11,0.3)' }}>
                  2
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    Price Quote
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Check profit margin &amp; send PDF ({quotations.length})
                  </div>
                </div>
                <ChevronRight size={14} color="var(--text-light)" aria-hidden="true" />
              </button>

              <button
                type="button"
                className="sales-step-tile"
                onClick={() => {
                  setViewMode('stages');
                  setActiveTab('customer-pos');
                  setLiveAnnouncement(`Showing Customer Orders (${customerPOs.length})`);
                }}
              >
                <span className="sales-step-badge" style={{ background: '#f0fdf4', color: '#166534', border: '1px solid rgba(34,197,94,0.28)' }}>
                  3
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    Customer Order &amp; Start
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Confirm PO &amp; launch project ({customerPOs.length})
                  </div>
                </div>
                <ChevronRight size={14} color="var(--text-light)" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Search & Filter Row */}
          <div className="sales-card-controls">
            <div className="sales-search-group" style={{ flex: 1 }}>
              <div className="search-pill-container" style={{ width: '100%', maxWidth: '300px' }}>
                <Search size={13} className="search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="search-input"
                  aria-label="Search inquiries by company, RFQ number, or contact person"
                  placeholder="Search company, RFQ#, contact..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear inquiry search"
                    onClick={() => setSearchQuery('')}
                    style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>

              <select
                className="form-select"
                aria-label="Filter inquiries by vertical"
                style={{ width: '175px', fontSize: '12px', padding: '6px 10px' }}
                value={verticalFilter}
                onChange={e => setVerticalFilter(e.target.value as any)}
              >
                <option value="All">All Verticals</option>
                <option value="Civil Construction">Civil Construction</option>
                <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                <option value="Fabrication">Fabrication</option>
                <option value="Machine Shop">Machine Shop</option>
              </select>

              <select
                className="form-select"
                aria-label="Filter inquiries by assigned team member"
                style={{ width: '185px', fontSize: '12px', padding: '6px 10px' }}
                value={assigneeFilter}
                onChange={e => setAssigneeFilter(e.target.value)}
              >
                <option value="All">All Assignees</option>
                <option value="Me">Assigned to Me</option>
                <optgroup label="Team Members">
                  {assigneeOptions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Showing <strong style={{ color: 'var(--text-main)' }}>{filteredLeads.length}</strong> inquiries ·{' '}
                <span style={{ color: 'var(--color-brand-terracotta)', fontWeight: 500 }}>Click any row to manage</span>
              </span>
              {(searchQuery || verticalFilter !== 'All' || assigneeFilter !== 'All' || stageFilter !== 'All') && (
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.12)', borderRadius: 'var(--radius-pill)' }}
                  onClick={() => {
                    setSearchQuery('');
                    setVerticalFilter('All');
                    setAssigneeFilter('All');
                    setStageFilter('All');
                  }}
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Streamlined Leads List (Low Upfront Information, Detailed Modal on Click) */}
          {renderStreamlinedLeadsList(filteredLeads)}
        </div>
      )}

      {/* VIEW 1B: CRM FOLLOW-UP & COMMERCIAL CALENDAR */}
      {viewMode === 'calendar' && (() => {
        const crmEvents: CrmCalendarEvent[] = [
          ...leads.filter(l => l.nextActionDate).map(l => ({
            id: `lead-fu-${l.id}`,
            date: l.nextActionDate,
            title: `Follow-up: ${l.companyName}`,
            subtitle: `${l.rfqNumber || 'Inquiry'} • ${l.contactPerson} (${l.vertical})`,
            category: 'follow-up' as const,
            statusLabel: l.stage,
            owner: l.owner?.split(' ')[0],
            valueLabel: formatCompactInr(l.estimatedValue),
            urgency: (l.stage === 'Won' || l.stage === 'Lost') ? ('done' as const) : undefined,
            payload: { type: 'lead', lead: l }
          })),
          ...leads.filter(l => l.targetDeliveryDate).map(l => ({
            id: `lead-del-${l.id}`,
            date: l.targetDeliveryDate!,
            title: `Target Delivery: ${l.companyName}`,
            subtitle: l.rfqTitle || l.vertical,
            category: 'milestone' as const,
            statusLabel: l.stage,
            owner: l.owner?.split(' ')[0],
            valueLabel: formatCompactInr(l.estimatedValue),
            urgency: (l.stage === 'Won' || l.stage === 'Lost') ? ('done' as const) : undefined,
            payload: { type: 'lead', lead: l }
          })),
          ...quotations.filter(q => q.isCurrent).map(q => ({
            id: `qtn-${q.id}`,
            date: q.date,
            title: `${q.quotationNumber}: ${q.customerName}`,
            subtitle: `Rev ${q.revisionNumber} • ${q.vertical} (${q.grossMarginPercent.toFixed(1)}% Margin)`,
            category: 'quote' as const,
            statusLabel: q.status,
            valueLabel: formatCompactInr(q.totalAmount),
            urgency: q.status === 'Accepted' ? ('done' as const) : undefined,
            payload: { type: 'quote', quote: q }
          }))
        ];

        return (
          <div role="tabpanel" aria-labelledby="sales-tab-calendar">
            <CrmCalendarView
              title="Commercial Follow-Up & Quotation Calendar"
              subtitle="Track client follow-ups, RFQ target delivery dates, and quotation milestones across all verticals"
              events={crmEvents}
              allowedCategories={['follow-up', 'quote', 'milestone']}
              onSelectEvent={(ev) => {
                if (ev.payload?.type === 'lead') {
                  handleOpenLeadManage(ev.payload.lead);
                } else if (ev.payload?.type === 'quote') {
                  setViewMode('stages');
                  setActiveTab('quotes');
                }
              }}
            />
          </div>
        );
      })()}

      {/* VIEW 2: STAGE LEDGER VIEW (Traditional Tabbed Layout with Leads & RFQs First!) */}
      {viewMode === 'stages' && activeTab === 'leads' && (
        <div role="tabpanel" aria-labelledby="sales-tab-leads" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Leads Stage Filter Bar */}
          <div className="sales-card-controls">
            <div className="sales-filter-group" role="group" aria-label="Filter inquiries by stage">
              {(['All', 'New', 'Contacted', 'RFQ Received', 'Quotation Sent', 'Won', 'Lost'] as const).map(stg => (
                <button
                  key={stg}
                  type="button"
                  className={`apple-filter-pill ${stageFilter === stg ? 'active' : ''}`}
                  aria-pressed={stageFilter === stg}
                  onClick={() => setStageFilter(stg as any)}
                >
                  {stg} {stg === 'All' ? `(${leads.length})` : `(${leads.filter(l => l.stage === stg).length})`}
                </button>
              ))}
            </div>

            <div className="sales-search-group">
              <select
                className="form-select"
                aria-label="Filter inquiries by assigned team member"
                style={{ width: '180px', fontSize: '12px', padding: '6px 10px' }}
                value={assigneeFilter}
                onChange={e => setAssigneeFilter(e.target.value)}
              >
                <option value="All">All Assignees</option>
                <option value="Me">Assigned to Me</option>
                <optgroup label="Team Members">
                  {assigneeOptions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </optgroup>
              </select>

              <div className="search-pill-container" style={{ width: '225px' }}>
                <Search size={13} className="search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="search-input"
                  aria-label="Search leads and RFQs"
                  placeholder="Search leads & RFQs..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear inquiry search"
                    onClick={() => setSearchQuery('')}
                    style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Streamlined Leads & RFQs List (Row-based, low upfront noise, detailed modal on click) */}
          {renderStreamlinedLeadsList(filteredLeads)}
        </div>
      )}

      {/* VIEW 2: COMMERCIAL QUOTATIONS TAB */}
      {viewMode === 'stages' && activeTab === 'quotes' && (() => {
        const activeQuotesPool = quotations.filter(q => q.isCurrent !== false);
        const summarySource = activeQuotesPool.length > 0 ? activeQuotesPool : quotations;
        const totalQuotedValue = summarySource.reduce((sum, q) => sum + (Number(q.totalAmount) || 0), 0);
        const pendingApprovalCount = summarySource.filter(q => q.status === 'Pending Approval').length;
        const sentOrAcceptedCount = summarySource.filter(q => q.status === 'Sent' || q.status === 'Approved' || q.status === 'Accepted').length;
        const acceptedCount = summarySource.filter(q => q.status === 'Accepted').length;
        const avgMargin = summarySource.length > 0
          ? summarySource.reduce((sum, q) => sum + (Number(q.grossMarginPercent) || 0), 0) / summarySource.length
          : 0;
        const isAvgMarginHealthy = avgMargin >= marginFloor;
        const supersededCount = quotations.filter(q => q.isCurrent === false).length;
        const quoteBaseList = showSupersededQuotes || supersededCount === 0
          ? quotations
          : activeQuotesPool;
        const statusCandidates: Array<Quotation['status']> = [
          'Pending Approval',
          'Approved',
          'Sent',
          'Accepted',
          'Draft',
          'Rejected',
          'Lost',
        ];
        const visibleQuoteStatuses = statusCandidates.filter(
          (st) => st === quoteStatusFilter || quoteBaseList.some((q) => q.status === st)
        );
        const filteredQuotations = quoteBaseList.filter((q) => {
          if (quoteStatusFilter !== 'All' && q.status !== quoteStatusFilter) return false;
          if (quoteVerticalFilter !== 'All' && q.vertical !== quoteVerticalFilter) return false;
          if (quoteSearchQuery.trim()) {
            const needle = quoteSearchQuery.trim().toLowerCase();
            const haystack = [
              q.versionCode || '',
              q.quotationNumber || '',
              q.customerName || '',
              q.contactPerson || '',
              q.vertical || '',
              q.rfqNumber || '',
              q.projectTitle || '',
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(needle)) return false;
          }
          return true;
        });
        const hasActiveQuoteFilters =
          quoteStatusFilter !== 'All' ||
          quoteVerticalFilter !== 'All' ||
          quoteSearchQuery.trim().length > 0 ||
          showSupersededQuotes;
        const resetQuoteFilters = () => {
          setQuoteStatusFilter('All');
          setQuoteVerticalFilter('All');
          setQuoteSearchQuery('');
          setShowSupersededQuotes(false);
          setLiveAnnouncement('Cleared all quotation filters');
        };

        return (
          <div role="tabpanel" aria-labelledby="sales-tab-quotes" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* 4-Card Balanced Porcelain Summary Strip */}
            <div className="sales-kpi-strip" role="group" aria-label="Quotation summary metrics">
              <button
                type="button"
                className={`sales-kpi-card ${quoteStatusFilter === 'All' ? 'is-active' : ''}`}
                aria-pressed={quoteStatusFilter === 'All'}
                onClick={() => {
                  setQuoteStatusFilter('All');
                  setLiveAnnouncement('Showing all commercial quotations');
                }}
              >
                <div className="sales-kpi-top">
                  <span className="eyebrow-pill">Active Quotes</span>
                  <span className="sales-kpi-icon" style={{ background: '#fff4ec', color: '#c2410c' }} aria-hidden="true">
                    <FileText size={14} />
                  </span>
                </div>
                <div className="sales-kpi-value">{summarySource.length}</div>
                <div className="sales-kpi-sub">
                  Total value: <strong style={{ color: 'var(--text-main)' }}>{formatCompactInr(totalQuotedValue)}</strong>
                </div>
              </button>

              <button
                type="button"
                className={`sales-kpi-card ${quoteStatusFilter === 'Pending Approval' ? 'is-active' : ''}`}
                aria-pressed={quoteStatusFilter === 'Pending Approval'}
                onClick={() => {
                  const next = quoteStatusFilter === 'Pending Approval' ? 'All' : 'Pending Approval';
                  setQuoteStatusFilter(next);
                  setLiveAnnouncement(next === 'Pending Approval' ? 'Filtered to quotes pending approval' : 'Showing all commercial quotations');
                }}
              >
                <div className="sales-kpi-top">
                  <span className="eyebrow-pill">Needs Approval</span>
                  <span
                    className="sales-kpi-icon"
                    style={{
                      background: pendingApprovalCount > 0 ? '#fef2f2' : '#f0fdf4',
                      color: pendingApprovalCount > 0 ? '#b91c1c' : '#166534'
                    }}
                    aria-hidden="true"
                  >
                    {pendingApprovalCount > 0 ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                  </span>
                </div>
                <div
                  className="sales-kpi-value"
                  style={{ color: pendingApprovalCount > 0 ? '#b91c1c' : 'var(--color-primary-dark)' }}
                >
                  {pendingApprovalCount}
                </div>
                <div className="sales-kpi-sub">
                  {pendingApprovalCount > 0 ? 'Click to filter approval queue' : 'No quotes waiting on sign-off'}
                </div>
              </button>

              <button
                type="button"
                className={`sales-kpi-card ${quoteStatusFilter === 'Accepted' ? 'is-active' : ''}`}
                aria-pressed={quoteStatusFilter === 'Accepted'}
                onClick={() => {
                  const next = quoteStatusFilter === 'Accepted' ? 'All' : 'Accepted';
                  setQuoteStatusFilter(next);
                  setLiveAnnouncement(next === 'Accepted' ? 'Filtered to accepted quotes' : 'Showing all commercial quotations');
                }}
              >
                <div className="sales-kpi-top">
                  <span className="eyebrow-pill">Sent &amp; Won</span>
                  <span className="sales-kpi-icon" style={{ background: '#f0fdf4', color: '#166534' }} aria-hidden="true">
                    <CheckCircle size={14} />
                  </span>
                </div>
                <div className="sales-kpi-value">{sentOrAcceptedCount}</div>
                <div className="sales-kpi-sub">
                  {acceptedCount} accepted · ready for PO kickoff
                </div>
              </button>

              <div className="sales-kpi-card" style={{ cursor: 'default' }}>
                <div className="sales-kpi-top">
                  <span className="eyebrow-pill">Avg. Gross Margin</span>
                  <span
                    className="sales-kpi-icon"
                    style={{
                      background: isAvgMarginHealthy ? '#f0fdf4' : '#fffbeb',
                      color: isAvgMarginHealthy ? '#166534' : '#92400e'
                    }}
                    aria-hidden="true"
                  >
                    <PieChart size={14} />
                  </span>
                </div>
                <div
                  className="sales-kpi-value"
                  style={{ color: isAvgMarginHealthy ? '#166534' : '#b45309' }}
                >
                  {avgMargin.toFixed(1)}%
                </div>
                <div className="sales-kpi-sub">
                  {isAvgMarginHealthy ? `Healthy vs ≥${marginFloor}% target` : `Below ${marginFloor}% company target`}
                </div>
              </div>
            </div>

            <div className="bento-card col-12 sales-ledger-card">
              <div className="sales-ledger-head">
                <div>
                  <h2 id="commercial-quotations-heading" className="sales-ledger-title">Commercial Quotations</h2>
                  <p className="sales-ledger-subtitle">
                    Step 2 of 3 · Prepare price quotes, protect profit margins, and launch projects once a client PO arrives.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Showing <strong style={{ color: 'var(--text-main)' }}>{filteredQuotations.length}</strong> of {quoteBaseList.length}
                  </span>
                  {hasActiveQuoteFilters && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.12)', borderRadius: 'var(--radius-pill)' }}
                      onClick={resetQuoteFilters}
                    >
                      <RotateCcw size={11} aria-hidden="true" />
                      <span>Reset Filters</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search, Status Pills & Vertical Filter Bar */}
              <div className="sales-card-controls">
                <div className="sales-filter-group" role="group" aria-label="Filter quotations by status">
                  <button
                    type="button"
                    className={`apple-filter-pill ${quoteStatusFilter === 'All' ? 'active' : ''}`}
                    aria-pressed={quoteStatusFilter === 'All'}
                    onClick={() => setQuoteStatusFilter('All')}
                  >
                    All ({quoteBaseList.length})
                  </button>
                  {visibleQuoteStatuses.map((st) => {
                    const count = quoteBaseList.filter((q) => q.status === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        className={`apple-filter-pill ${quoteStatusFilter === st ? 'active' : ''}`}
                        aria-pressed={quoteStatusFilter === st}
                        onClick={() => setQuoteStatusFilter(st)}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="sales-search-group">
                  <div className="search-pill-container" style={{ width: '235px' }}>
                    <Search size={13} className="search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      className="search-input"
                      aria-label="Search quotations by number, customer, or contact"
                      placeholder="Search quote #, client..."
                      value={quoteSearchQuery}
                      onChange={(e) => setQuoteSearchQuery(e.target.value)}
                    />
                    {quoteSearchQuery && (
                      <button
                        type="button"
                        aria-label="Clear quotation search"
                        onClick={() => setQuoteSearchQuery('')}
                        style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <select
                    className="form-select"
                    aria-label="Filter quotations by vertical"
                    style={{ width: '175px', fontSize: '12px', padding: '6px 10px' }}
                    value={quoteVerticalFilter}
                    onChange={(e) => setQuoteVerticalFilter(e.target.value as 'All' | BusinessVertical)}
                  >
                    <option value="All">All Verticals</option>
                    <option value="Civil Construction">Civil Construction</option>
                    <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                    <option value="Fabrication">Fabrication</option>
                    <option value="Machine Shop">Machine Shop</option>
                  </select>

                  {supersededCount > 0 && (
                    <button
                      type="button"
                      className={`apple-filter-pill ${showSupersededQuotes ? 'active' : ''}`}
                      aria-pressed={showSupersededQuotes}
                      onClick={() => setShowSupersededQuotes((prev) => !prev)}
                      title="Include older superseded quotation revisions"
                    >
                      <History size={12} aria-hidden="true" />
                      <span>Old Revisions ({supersededCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {filteredQuotations.length === 0 ? (
                <div className="sales-empty-state">
                  <div className="sales-empty-icon" aria-hidden="true">
                    <FileText size={20} />
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--color-primary-dark)' }}>
                    {quotations.length === 0 ? 'No commercial quotations created yet' : 'No quotes match your current filters'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '380px' }}>
                    {quotations.length === 0
                      ? 'Prepare your first price quote from an inquiry or start a fresh quotation with live margin protection.'
                      : 'Try clearing your search text or switching back to All statuses to view your quotations.'}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {hasActiveQuoteFilters && (
                      <button type="button" className="btn-secondary sales-pill-btn" onClick={resetQuoteFilters}>
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>Reset Filters</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-lime sales-pill-btn"
                      onClick={() => {
                        setQuoteEditorState({
                          open: true,
                          mode: 'create',
                          existingQuote: null,
                          initialLead: null,
                        });
                      }}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>New Quote</span>
                    </button>
                  </div>
                </div>
              ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="commercial-quotations-heading"
                className="table-container responsive-table-region"
              >
                <table className="modern-table sales-responsive-table">
                  <caption className="visually-hidden">
                    Commercial Quotations ledger showing quote numbers, customers, verticals, total amounts, gross margins, status, and actions
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Quotation No &amp; Rev</th>
                      <th scope="col">Customer &amp; Contact</th>
                      <th scope="col">Vertical</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Total Amount</th>
                      <th scope="col">Gross Margin</th>
                      <th scope="col">Status</th>
                      <th scope="col" style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQuotations.map((q) => {
                      const quoteLabel = q.versionCode || q.quotationNumber;
                      const isLowMargin = q.grossMarginPercent < marginFloor;
                      const statusTone =
                        q.status === 'Accepted' || q.status === 'Approved'
                          ? 'completed'
                          : q.status === 'Pending Approval' || q.status === 'Rejected' || q.status === 'Lost'
                            ? 'alert'
                            : q.status === 'Draft'
                              ? 'neutral'
                              : 'pending';

                      return (
                        <tr key={q.id}>
                          <th scope="row">
                            <button
                              type="button"
                              className="quote-code-btn"
                              onClick={() =>
                                setQuoteEditorState({
                                  open: true,
                                  mode: 'edit',
                                  existingQuote: q,
                                })
                              }
                              title="Click to edit quotation items & costing"
                            >
                              {quoteLabel}
                            </button>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              Rev {q.revisionNumber} · {q.isCurrent !== false ? 'Active' : 'Superseded'}
                              {q.costingVerified === false && (
                                <span style={{ color: '#b45309', marginLeft: '5px', fontWeight: 600 }}>
                                  · Costing Incomplete
                                </span>
                              )}
                            </div>
                            {q.communications && q.communications.length > 0 && (
                              <div style={{ fontSize: '10.5px', color: '#166534', marginTop: '2px', fontWeight: 500 }}>
                                Shared {q.communications.length}× ({q.communications[0].channel})
                              </div>
                            )}
                          </th>

                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{q.customerName}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {q.contactPerson}
                            </div>
                          </td>

                          <td>
                            <span className="status-pill info">{q.vertical}</span>
                          </td>

                          <td className="cell-amount">
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                              {formatCompactInr(q.totalAmount)}
                            </div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {q.totalAmount >= 100000
                                ? `${formatExactInr(q.totalAmount)} · incl. 18% GST`
                                : 'incl. 18% GST'}
                            </div>
                          </td>

                          <td>
                            <div
                              className="kpi-number"
                              style={{
                                fontWeight: 700,
                                color: isLowMargin ? '#b91c1c' : '#166534',
                              }}
                            >
                              {q.grossMarginPercent.toFixed(1)}%
                            </div>
                            <div style={{ fontSize: '10.5px', color: isLowMargin ? '#b91c1c' : 'var(--text-muted)', marginTop: '2px' }}>
                              {isLowMargin
                                ? `Below ${marginFloor}% floor`
                                : q.discountPercent > 0
                                  ? `${q.discountPercent}% discount`
                                  : 'On target'}
                            </div>
                          </td>

                          <td>
                            <span className={`status-pill ${statusTone}`}>
                              <span className="sales-status-dot" aria-hidden="true" />
                              <span>{q.status}</span>
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <QuotationRowActions
                              quotation={q}
                              onEdit={(target) =>
                                setQuoteEditorState({
                                  open: true,
                                  mode: 'edit',
                                  existingQuote: target,
                                })
                              }
                              onShare={(target) => setQuoteShareTarget(target)}
                              onPrint={(target) => {
                                setSelectedQuoteForPrint(target);
                                setIsPrintOpen(true);
                              }}
                              onUploadPo={(target) => handleOpenKickoff(target)}
                              onOutcome={(target) => handleOpenOutcome(target)}
                              onRevise={(target) =>
                                setQuoteEditorState({
                                  open: true,
                                  mode: 'revise',
                                  existingQuote: target,
                                })
                              }
                              onViewVersions={(target) => setQuoteHistoryTarget(target)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* VIEW 3: CUSTOMER PO REGISTRY TAB */}
      {viewMode === 'stages' && activeTab === 'customer-pos' && (() => {
        const matchedCount = customerPOs.filter(po => !po.differenceFlags || po.differenceFlags.length === 0).length;
        const discrepancyCount = customerPOs.length - matchedCount;
        const filteredCustomerPOs = customerPOs.filter(po => {
          const hasDiff = Boolean(po.differenceFlags && po.differenceFlags.length > 0);
          if (poMatchFilter === 'Matched' && hasDiff) return false;
          if (poMatchFilter === 'Discrepancy' && !hasDiff) return false;
          if (poSearchQuery.trim()) {
            const needle = poSearchQuery.trim().toLowerCase();
            const haystack = [
              po.poNumber || '',
              po.customerName || '',
              po.quotationNumber || '',
              po.vertical || '',
              po.convertedProjectCode || '',
            ]
              .join(' ')
              .toLowerCase();
            if (!haystack.includes(needle)) return false;
          }
          return true;
        });
        const hasPoFilters = poMatchFilter !== 'All' || poSearchQuery.trim().length > 0;

        return (
          <div role="tabpanel" aria-labelledby="sales-tab-customer-pos" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="bento-card col-12 sales-ledger-card">
              <div className="sales-ledger-head">
                <div>
                  <h2 id="customer-pos-heading" className="sales-ledger-title">
                    Customer Purchase Orders &amp; Rate Comparison
                  </h2>
                  <p className="sales-ledger-subtitle">
                    Step 3 of 3 · Verify incoming client POs against quoted rates before releasing projects to production.
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Showing <strong style={{ color: 'var(--text-main)' }}>{filteredCustomerPOs.length}</strong> of {customerPOs.length}
                  </span>
                  {hasPoFilters && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(94,32,4,0.12)', borderRadius: 'var(--radius-pill)' }}
                      onClick={() => {
                        setPoMatchFilter('All');
                        setPoSearchQuery('');
                      }}
                    >
                      <RotateCcw size={11} aria-hidden="true" />
                      <span>Reset Filters</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="sales-card-controls">
                <div className="sales-filter-group" role="group" aria-label="Filter customer orders by rate match">
                  <button
                    type="button"
                    className={`apple-filter-pill ${poMatchFilter === 'All' ? 'active' : ''}`}
                    aria-pressed={poMatchFilter === 'All'}
                    onClick={() => setPoMatchFilter('All')}
                  >
                    All Orders ({customerPOs.length})
                  </button>
                  <button
                    type="button"
                    className={`apple-filter-pill ${poMatchFilter === 'Matched' ? 'active' : ''}`}
                    aria-pressed={poMatchFilter === 'Matched'}
                    onClick={() => setPoMatchFilter('Matched')}
                  >
                    100% Matched ({matchedCount})
                  </button>
                  <button
                    type="button"
                    className={`apple-filter-pill ${poMatchFilter === 'Discrepancy' ? 'active' : ''}`}
                    aria-pressed={poMatchFilter === 'Discrepancy'}
                    onClick={() => setPoMatchFilter('Discrepancy')}
                  >
                    Needs Review ({discrepancyCount})
                  </button>
                </div>

                <div className="sales-search-group">
                  <div className="search-pill-container" style={{ width: '240px' }}>
                    <Search size={13} className="search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      className="search-input"
                      aria-label="Search customer purchase orders"
                      placeholder="Search PO #, customer, project..."
                      value={poSearchQuery}
                      onChange={(e) => setPoSearchQuery(e.target.value)}
                    />
                    {poSearchQuery && (
                      <button
                        type="button"
                        aria-label="Clear purchase order search"
                        onClick={() => setPoSearchQuery('')}
                        style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {filteredCustomerPOs.length === 0 ? (
                <div className="sales-empty-state">
                  <div className="sales-empty-icon" aria-hidden="true">
                    <Rocket size={20} />
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--color-primary-dark)' }}>
                    {customerPOs.length === 0 ? 'No customer purchase orders recorded yet' : 'No purchase orders match your filters'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '380px' }}>
                    {customerPOs.length === 0
                      ? 'Open any quotation in the Quotes tab and click "Upload PO & Start" to verify a client order and launch a project.'
                      : 'Reset your search or status filter to view all recorded customer purchase orders.'}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
                    {hasPoFilters && (
                      <button
                        type="button"
                        className="btn-secondary sales-pill-btn"
                        onClick={() => {
                          setPoMatchFilter('All');
                          setPoSearchQuery('');
                        }}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        <span>Reset Filters</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-lime sales-pill-btn"
                      onClick={() => {
                        setViewMode('stages');
                        setActiveTab('quotes');
                      }}
                    >
                      <FileText size={13} aria-hidden="true" />
                      <span>Go to Quotes</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="customer-pos-heading"
                  className="table-container responsive-table-region"
                >
                  <table className="modern-table sales-po-responsive-table">
                    <caption className="visually-hidden">
                      Customer purchase orders ledger comparing order value, timelines, payment terms, discrepancies, and execution project codes
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Customer PO Number</th>
                        <th scope="col">Customer &amp; Vertical</th>
                        <th scope="col">Quotation Ref</th>
                        <th scope="col" style={{ textAlign: 'right' }}>Order Value</th>
                        <th scope="col">PO Date &amp; Timeline</th>
                        <th scope="col">Payment Terms</th>
                        <th scope="col">Discrepancy Check</th>
                        <th scope="col">Execution Project</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCustomerPOs.map(po => (
                        <tr key={po.id}>
                          <th scope="row">
                            <span className="quote-code-nowrap">{po.poNumber}</span>
                          </th>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{po.customerName}</div>
                            <span className="status-pill info" style={{ fontSize: '10px', marginTop: '3px' }}>
                              {po.vertical}
                            </span>
                          </td>
                          <td>
                            <span className="quote-code-nowrap" style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 500 }}>
                              {po.quotationNumber}
                            </span>
                          </td>
                          <td className="cell-amount">
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                              {formatCompactInr(po.orderValue)}
                            </div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                              {po.orderValue >= 100000 ? `${formatExactInr(po.orderValue)} · incl. GST` : 'Gross incl. GST'}
                            </div>
                          </td>
                          <td>
                            <div>{po.poDate}</div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Due: {po.deliveryDeadline}</div>
                          </td>
                          <td>
                            <div style={{ fontSize: '11.5px', maxWidth: '175px', color: 'var(--text-secondary)' }}>
                              {po.paymentTerms}
                            </div>
                          </td>
                          <td>
                            {po.differenceFlags && po.differenceFlags.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                {po.differenceFlags.map((flag, idx) => (
                                  <span key={idx} className="status-pill alert" style={{ fontSize: '10px', whiteSpace: 'normal', maxWidth: '185px' }}>
                                    <span className="sales-status-dot" aria-hidden="true" />
                                    <span>{flag}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="status-pill completed" style={{ fontSize: '10px' }}>
                                <span className="sales-status-dot" aria-hidden="true" />
                                <span>100% Matched</span>
                              </span>
                            )}
                          </td>
                          <td>
                            {po.convertedProjectCode ? (
                              <button
                                type="button"
                                className="btn-primary sales-row-primary-btn"
                                onClick={() => onNavigateToTab?.({ tab: 'projects', projectCode: po.convertedProjectCode })}
                                title="Open in Projects Execution"
                              >
                                <Rocket size={11} aria-hidden="true" />
                                <span>{po.convertedProjectCode} ↗</span>
                              </button>
                            ) : (
                              <span className="status-pill pending" style={{ fontSize: '10.5px' }}>
                                <span className="sales-status-dot" aria-hidden="true" />
                                <span>{po.status}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* MODAL: BULK ASSIGN TEAM MEMBERS (Native <dialog> + Porcelain Light Contrast) */}
      <NativeModalDialog
        open={isBulkAssignOpen}
        onClose={() => {
          setIsBulkAssignOpen(false);
          setBulkAssignMembers([]);
        }}
        ariaLabelledBy="bulk-assign-modal-title"
        style={{ '--pdm-sub-width': '540px' } as React.CSSProperties}
      >
        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 id="bulk-assign-modal-title" style={{ margin: 0, fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} color="#c2410c" aria-hidden="true" />
              <span>Bulk Assign Collaborative Team</span>
            </h3>
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              Add team members to {selectedLeadIds.length} selected {selectedLeadIds.length === 1 ? 'inquiry' : 'inquiries'}
            </span>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close bulk assign dialog"
            onClick={() => {
              setIsBulkAssignOpen(false);
              setBulkAssignMembers([]);
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '16px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="explain-banner">
            <Users size={15} color="#c2410c" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>
              Selected colleagues will be added as collaborators across all {selectedLeadIds.length} inquiries without replacing existing primary owners.
            </span>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span className="form-label" style={{ margin: 0, fontWeight: 600 }}>
                Select Team Members ({bulkAssignMembers.length} selected)
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ color: '#c2410c', fontWeight: 600, padding: '2px 6px', fontSize: '11.5px' }}
                  onClick={() => setBulkAssignMembers(assigneeOptions)}
                >
                  Select All
                </button>
                <span style={{ color: 'var(--text-light)' }} aria-hidden="true">|</span>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ color: 'var(--text-muted)', padding: '2px 6px', fontSize: '11.5px' }}
                  onClick={() => setBulkAssignMembers([])}
                >
                  Clear
                </button>
              </div>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr',
              gap: '6px',
              maxHeight: '260px',
              overflowY: 'auto',
              padding: '2px'
            }}>
              {assigneeOptions.map(person => {
                const isSelected = bulkAssignMembers.includes(person);
                const initials = person.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
                return (
                  <label
                    key={person}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      background: isSelected ? '#fff4ec' : 'var(--bg-card-subtle)',
                      border: isSelected ? '1px solid rgba(253, 103, 2, 0.38)' : '1px solid rgba(94, 32, 4, 0.08)',
                      cursor: 'pointer',
                      transition: 'background-color var(--transition-fast), border-color var(--transition-fast)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <span style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '50%',
                        background: isSelected ? '#c2410c' : '#f1e7e0',
                        color: isSelected ? '#ffffff' : '#5e2004',
                        fontSize: '10.5px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        {initials}
                      </span>
                      <span style={{
                        fontSize: '12.5px',
                        fontWeight: isSelected ? 600 : 500,
                        color: isSelected ? '#5e2004' : 'var(--text-main)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {person}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => {
                        if (isSelected) {
                          setBulkAssignMembers(bulkAssignMembers.filter(p => p !== person));
                        } else {
                          setBulkAssignMembers([...bulkAssignMembers, person]);
                        }
                      }}
                      style={{ cursor: 'pointer', accentColor: '#c2410c', width: '15px', height: '15px', flexShrink: 0 }}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setIsBulkAssignOpen(false);
              setBulkAssignMembers([]);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-lime"
            disabled={bulkAssignMembers.length === 0}
            onClick={handleExecuteBulkAssign}
          >
            <Users size={14} aria-hidden="true" />
            <span>
              Apply to {selectedLeadIds.length} {selectedLeadIds.length === 1 ? 'Inquiry' : 'Inquiries'}
            </span>
          </button>
        </div>
      </NativeModalDialog>

      {/* MODAL 1: ADD LEAD & RFQ SPECIFICATIONS (Native <dialog>) */}
      <NativeModalDialog
        open={isNewLeadOpen}
        onClose={() => setIsNewLeadOpen(false)}
        ariaLabelledBy="new-inquiry-modal-title"
        className="pdm-subdialog po-init-dialog sales-modal-md"
        style={{ padding: 0 }}
      >
        <form
          className="po-dialog-shell"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveLead(false);
          }}
        >
          <div className="po-dialog-header">
            <div className="po-header-lead">
              <div className="po-header-icon">
                <Sparkles size={18} aria-hidden="true" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="po-header-title-row">
                  <h3
                    id="new-inquiry-modal-title"
                    className="modal-title"
                    style={{ margin: 0, fontSize: '16px', color: '#2b1408' }}
                  >
                    New Customer Inquiry
                  </h3>
                  <AiStatusBadge aiStatus={inquiryAiStatus} tone="porcelain" />
                </div>
                <p className="po-header-subtitle">
                  Enter client and requirement details below, or use Auto-Fill to extract from an RFQ file, email, or WhatsApp text.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => resetNewInquiryModalFields(true)}
                disabled={inquiryExtracting}
                title="Clear uploaded file, pasted text, and all inquiry fields"
                style={{
                  fontSize: '11.5px',
                  padding: '5px 11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Clear All</span>
              </button>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close new inquiry dialog"
                onClick={() => setIsNewLeadOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="po-dialog-body">
            <AiDocumentIntakePanel
              mode="compact-tabs"
              accentTone="porcelain"
              collapsible={true}
              defaultCollapsed={true}
              collapsedButtonLabel="Optional: Auto-Fill from Inquiry File, Email, or WhatsApp"
              collapsedSubLabel="Drop a PDF/Excel/Image RFQ or paste customer text to pre-fill boxes below"
              fileTabLabel="Upload Inquiry File"
              pasteTabLabel="Paste Email / WhatsApp"
              fileStepTitle="Upload Customer Inquiry / RFQ File"
              dropzoneTitle="Drop inquiry file here, or browse from computer"
              dropzoneDescription="PDF, Excel, Word, CSV, TXT, or Photo up to 25 MB"
              pasteStepTitle="Paste Email or WhatsApp Inquiry Text"
              pastePlaceholder="Paste customer email, WhatsApp inquiry, or BOQ snippet here..."
              extractButtonLabel="Analyze Inquiry with AI"
              attachedFile={inquiryAttachedFile}
              onFileSelected={handleInquiryFileSelected}
              onClearFile={() => setInquiryAttachedFile(null)}
              rawPasteText={inquiryRawPasteText}
              onPasteTextChange={setInquiryRawPasteText}
              onExtractText={(text, sampleName) =>
                void handleParseInquiryText(text, sampleName || 'Email_or_WhatsApp_Inquiry.txt')
              }
              samples={[
                {
                  label: 'Try extracting a sample informal WhatsApp inquiry',
                  buttonLabel: 'Try WhatsApp Sample',
                  text: `Hi team, this is Ramesh from Kirloskar Chakan Plant (+91 98220 55410, ramesh@kirloskar.in).\nNeed urgent quote for 2 Nos Heavy 5T EOT Crane Box Girder Fabrication (IS 2062 E250BR) + End Carriage CNC Boring.\nApprox budget 18.5L, target delivery 2026-12-20. Ref: KIR-ENQ-2026-88.`,
                },
              ]}
              extracting={inquiryExtracting}
              extractStatusMsg={inquiryExtractStatusMsg}
              progressAriaLabel="Analyzing Customer Inquiry"
              clearedNotice={inquiryClearedNotice}
              diagnostics={
                inquiryExtractionMeta
                  ? {
                      sourceFormat: inquiryExtractionMeta.sourceFormat,
                      sourceFileName: inquiryExtractionMeta.sourceFileName,
                      extractionEngine: inquiryExtractionMeta.extractionEngine,
                      aiModelUsed: inquiryExtractionMeta.aiModelUsed,
                      routingCategory: inquiryExtractionMeta.routingCategory,
                      customerMatchedId: inquiryExtractionMeta.customerMatchedId,
                      extractedFieldsCount: inquiryExtractionMeta.extractedFields.length,
                      lineItemsCount: inquiryExtractionMeta.lineItems.length,
                      missingFields: inquiryExtractionMeta.missingFields,
                      understandingTitle: 'AI Inquiry Understanding:',
                      understandingText:
                        inquiryExtractionMeta.documentUnderstanding ||
                        inquiryExtractionMeta.rfqUnderstanding,
                      clarificationsTitle: 'Suggested Clarifications:',
                      clarificationQuestions: inquiryExtractionMeta.clarificationQuestions,
                      aiNotice: inquiryExtractionMeta.aiNotice,
                    }
                  : null
              }
            />

            {inquiryExtractedLineItems.length > 0 && (
              <div className="po-inline-notice is-info">
                <FileText size={15} color="#c2410c" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
                <div>
                  <strong>
                    {inquiryExtractedLineItems.length} BOQ Line Item(s) Ready for Quotation:
                  </strong>{' '}
                  {inquiryExtractedLineItems
                    .slice(0, 4)
                    .map((it) => `${it.description} (${it.qty} ${it.uom})`)
                    .join(' · ')}
                  {inquiryExtractedLineItems.length > 4
                    ? ` · +${inquiryExtractedLineItems.length - 4} more`
                    : ''}
                </div>
              </div>
            )}

            {leadCompanyName.trim() && leads.some(l => l.companyName.toLowerCase() === leadCompanyName.trim().toLowerCase()) && (
              <div className="po-inline-notice">
                <AlertTriangle size={15} color="#d97706" aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  An active inquiry already exists for <strong>{leadCompanyName.trim()}</strong>. Check before creating a duplicate record.
                </span>
              </div>
            )}

            <section className="po-section-card" aria-labelledby="inq-sec-customer">
              <div className="po-section-header">
                <div className="po-section-title-group">
                  <span className="po-section-num" aria-hidden="true">1</span>
                  <h4 id="inq-sec-customer" className="po-section-title">
                    Customer &amp; Contact Information
                  </h4>
                </div>
                <p className="po-required-note">
                  Fields marked <span className="po-required-star" aria-hidden="true">*</span> are required.
                </p>
              </div>

              <div className="po-form-grid">
                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-preset" className="po-field-label">
                    Quick Pick Existing Customer
                  </label>
                  <select
                    id="new-inq-preset"
                    className="form-select"
                    value={customers.some(c => c.companyName === leadCompanyName) ? leadCompanyName : ''}
                    onChange={e => {
                      const sel = customers.find(c => c.companyName === e.target.value);
                      if (sel) {
                        setLeadCompanyName(sel.companyName);
                        setLeadContactPerson(sel.contactPerson);
                        setLeadPhone(sel.phone);
                        setLeadEmail(sel.email);
                        setLeadVertical(sel.vertical);
                        if (sel.address) {
                          setLeadLocation(sel.address);
                          setInquiryCustomerAddress(sel.address);
                        }
                        if (sel.gstin) setInquiryCustomerGstin(sel.gstin);
                      }
                    }}
                  >
                    <option value="">-- Optional: Select Saved Customer --</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.companyName}>{c.companyName}</option>
                    ))}
                  </select>
                </div>

                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-company" className="po-field-label">
                    Client / Company Name <span className="po-required-star" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="new-inq-company"
                    type="text"
                    required
                    className="form-input"
                    aria-invalid={(inquiryTouched.company || inquirySubmitAttempted) && !leadCompanyName.trim() ? 'true' : 'false'}
                    aria-describedby={(inquiryTouched.company || inquirySubmitAttempted) && !leadCompanyName.trim() ? 'new-inq-company-err' : undefined}
                    placeholder="e.g. Larsen & Toubro Heavy Engineering"
                    value={leadCompanyName}
                    onBlur={() => setInquiryTouched((prev) => ({ ...prev, company: true }))}
                    onChange={e => setLeadCompanyName(e.target.value)}
                  />
                  {(inquiryTouched.company || inquirySubmitAttempted) && !leadCompanyName.trim() && (
                    <span id="new-inq-company-err" className="po-field-error">
                      Enter a client or company name to save this inquiry.
                    </span>
                  )}
                </div>

                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-vertical" className="po-field-label">
                    Business Vertical <span className="po-required-star" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="new-inq-vertical"
                    className="form-select"
                    value={leadVertical}
                    onChange={e => setLeadVertical(e.target.value as any)}
                  >
                    <option value="Civil Construction">Civil Construction</option>
                    <option value="Machine Repair & Selling">Machine Repair &amp; Selling</option>
                    <option value="Fabrication">Fabrication</option>
                    <option value="Machine Shop">Machine Shop</option>
                  </select>
                </div>

                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-location" className="po-field-label">
                    Plant / Location
                  </label>
                  <input
                    id="new-inq-location"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Vadodara Heavy Plant"
                    value={leadLocation}
                    onChange={e => setLeadLocation(e.target.value)}
                  />
                </div>

                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-contact" className="po-field-label">
                    Contact Person
                  </label>
                  <input
                    id="new-inq-contact"
                    type="text"
                    className="form-input"
                    placeholder="e.g. K. Rajasekaran"
                    value={leadContactPerson}
                    onChange={e => setLeadContactPerson(e.target.value)}
                  />
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-phone" className="po-field-label">
                    Direct Phone
                  </label>
                  <input
                    id="new-inq-phone"
                    type="tel"
                    className="form-input"
                    placeholder="+91 98450 12890"
                    value={leadPhone}
                    onChange={e => setLeadPhone(e.target.value)}
                  />
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-email" className="po-field-label">
                    Official Email
                  </label>
                  <input
                    id="new-inq-email"
                    type="email"
                    className="form-input"
                    placeholder="procurement@client.com"
                    value={leadEmail}
                    onChange={e => setLeadEmail(e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className="po-section-card" aria-labelledby="inq-sec-scope">
              <div className="po-section-header">
                <div className="po-section-title-group">
                  <span className="po-section-num" aria-hidden="true">2</span>
                  <h4 id="inq-sec-scope" className="po-section-title">
                    Requirement, Value &amp; Assignment
                  </h4>
                </div>
                <span className="po-section-hint">Technical scope, estimated deal value, and team owner</span>
              </div>

              <div className="po-form-grid">
                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-title" className="po-field-label">
                    RFQ Project Title
                  </label>
                  <ExpandableFieldWrap
                    value={leadRfqTitle}
                    label="RFQ Project Title"
                    minExpandLength={44}
                    onOpenEditor={() =>
                      setInquiryExpandedTarget({
                        id: 'new-inq-title',
                        label: 'RFQ Project Title',
                        subtitle: 'Review or edit the full project title for this customer inquiry.',
                        value: leadRfqTitle,
                        placeholder: 'e.g. 40mm Boiler Shell Rolling & Submerged Arc Welding',
                        onApply: setLeadRfqTitle,
                      })
                    }
                  >
                    <input
                      id="new-inq-title"
                      type="text"
                      className="form-input"
                      placeholder="e.g. 40mm Boiler Shell Rolling & Submerged Arc Welding"
                      value={leadRfqTitle}
                      onChange={e => setLeadRfqTitle(e.target.value)}
                    />
                  </ExpandableFieldWrap>
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-rfq" className="po-field-label">
                    RFQ / Tender No.
                  </label>
                  <input
                    id="new-inq-rfq"
                    type="text"
                    className="form-input"
                    placeholder="e.g. RFQ-LNT-2026-049"
                    value={leadRfqNumber}
                    onChange={e => setLeadRfqNumber(e.target.value)}
                  />
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-priority" className="po-field-label">
                    Priority Level
                  </label>
                  <select
                    id="new-inq-priority"
                    className="form-select"
                    value={leadPriority}
                    onChange={e => setLeadPriority(e.target.value as any)}
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Standard">Standard</option>
                  </select>
                </div>

                <div className="po-field po-span-4">
                  <label htmlFor="new-inq-scope" className="po-field-label">
                    Detailed Technical Scope &amp; Engineering Standards
                  </label>
                  <ExpandableFieldWrap
                    value={leadTechnicalScope}
                    label="Detailed Technical Scope & Engineering Standards"
                    multiline
                    minExpandLength={90}
                    onOpenEditor={() =>
                      setInquiryExpandedTarget({
                        id: 'new-inq-scope',
                        label: 'Detailed Technical Scope & Engineering Standards',
                        subtitle: 'Expand to read, split into bullets, or edit complete specifications and standards.',
                        value: leadTechnicalScope,
                        placeholder: 'e.g. SA-516 Gr 70 boiler plate rolling, ultrasonic testing per ASME Sec VIII Div 1...',
                        multiline: true,
                        onApply: setLeadTechnicalScope,
                      })
                    }
                  >
                    <textarea
                      id="new-inq-scope"
                      className="form-textarea rfq-autofit-textarea"
                      rows={2}
                      placeholder="e.g. SA-516 Gr 70 boiler plate rolling, ultrasonic testing per ASME Sec VIII Div 1, dynamic bench testing..."
                      value={leadTechnicalScope}
                      onChange={e => setLeadTechnicalScope(e.target.value)}
                    />
                  </ExpandableFieldWrap>
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-value" className="po-field-label">
                    Estimated Value (₹)
                  </label>
                  <input
                    id="new-inq-value"
                    type="number"
                    className="form-input po-cell-num"
                    value={leadEstimatedValue}
                    onChange={e => setLeadEstimatedValue(Number(e.target.value))}
                  />
                  <span className="po-field-hint tabular-nums">
                    {formatExactInr(Number(leadEstimatedValue) || 0)}
                  </span>
                </div>

                <div className="po-field po-span-1">
                  <label htmlFor="new-inq-delivery" className="po-field-label">
                    Target Delivery Date
                  </label>
                  <CrmDatePicker
                    id="new-inq-delivery"
                    aria-label="Target Delivery Date"
                    value={leadTargetDeliveryDate}
                    onChange={setLeadTargetDeliveryDate}
                  />
                </div>

                <div className="po-field po-span-2">
                  <label htmlFor="new-inq-owner" className="po-field-label">
                    Person in Charge <span className="po-required-star" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="new-inq-owner"
                    className="form-select"
                    value={leadOwner}
                    onChange={e => {
                      const newLead = e.target.value;
                      setLeadOwner(newLead);
                      if (!leadAssignedTo.includes(newLead)) {
                        setLeadAssignedTo([newLead, ...leadAssignedTo]);
                      }
                    }}
                  >
                    {assigneeOptions.map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <details className="apple-inline-details">
                <summary>Add inquiry source, drawing file &amp; extra team members (Optional)</summary>
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="po-form-grid">
                    <div className="po-field po-span-2">
                      <label htmlFor="new-inq-source" className="po-field-label">
                        How did they reach us?
                      </label>
                      <select
                        id="new-inq-source"
                        className="form-select"
                        value={leadSource}
                        onChange={e => setLeadSource(e.target.value)}
                      >
                        <option value="Direct Enterprise Inbound">Direct Inquiry</option>
                        <option value="Industrial Tender / GeM">Tender / GeM</option>
                        <option value="Existing Client Contract">Repeat Client</option>
                        <option value="Trade Expo Inbound">Trade Expo</option>
                        <option value="Strategic Partner Referral">Partner Referral</option>
                      </select>
                    </div>
                    <div className="po-field po-span-2">
                      <span className="po-field-label">Drawing / Spec File</span>
                      <FileAttachmentPicker
                        value={leadDrawingAttachedFile}
                        onChange={(meta) => {
                          setLeadDrawingAttachedFile(meta);
                          setLeadDrawingRef(meta ? meta.name : '');
                        }}
                        placeholder="Attach CAD / PDF..."
                        allowCamera={true}
                        compact={true}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px 12px',
                      background: '#fdfaf8',
                      borderRadius: '10px',
                      border: '1px solid rgba(94, 32, 4, 0.09)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                        flexWrap: 'wrap',
                        gap: '6px',
                      }}
                    >
                      <span className="po-field-label" style={{ margin: 0 }}>
                        <Users size={13} color="#c2410c" aria-hidden="true" />
                        <span>Team Members Involved ({leadAssignedTo.length})</span>
                      </span>
                      <span style={{ fontSize: '11px', color: '#6f5243' }}>
                        In charge: <strong style={{ color: '#5e2004' }}>{leadOwner}</strong>
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                      {assigneeOptions.map(person => {
                        const isSelected = leadAssignedTo.includes(person);
                        const isPrimary = leadOwner === person;
                        return (
                          <div key={person} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <button
                              type="button"
                              className={`po-team-chip${isPrimary ? ' is-lead' : ''}`}
                              aria-pressed={isSelected}
                              onClick={() => {
                                let updated: string[];
                                if (isSelected) {
                                  if (leadAssignedTo.length === 1) return;
                                  updated = leadAssignedTo.filter(p => p !== person);
                                } else {
                                  updated = [...leadAssignedTo, person];
                                }
                                setLeadAssignedTo(updated);
                                if (!updated.includes(leadOwner)) {
                                  setLeadOwner(updated[0] || 'Unassigned');
                                }
                              }}
                            >
                              {isPrimary && <span aria-hidden="true">★</span>}
                              <span>{person}</span>
                            </button>
                            {isSelected && !isPrimary && (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => setLeadOwner(person)}
                                title={`Make ${person} the lead owner`}
                                style={{
                                  fontSize: '10.5px',
                                  padding: '3px 7px',
                                  color: '#9a3412',
                                  border: '1px solid rgba(194, 65, 12, 0.22)',
                                  borderRadius: '999px',
                                }}
                              >
                                Make Lead
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </details>
            </section>
          </div>

          <div className="po-footer-bar">
            <div className="po-footer-status" role="status" aria-live="polite">
              {!leadCompanyName.trim()
                ? 'Enter Client / Company Name * to save this inquiry.'
                : 'Ready to save inquiry or jump straight to pricing quote.'}
            </div>
            <div className="po-footer-actions">
              <button type="button" className="btn-secondary" onClick={() => setIsNewLeadOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Plus size={14} aria-hidden="true" />
                <span>Save Inquiry</span>
              </button>
              <button
                type="button"
                className="btn-lime"
                onClick={() => handleSaveLead(true)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <span>Save &amp; Prepare Quote</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </form>
      </NativeModalDialog>

      <FieldTextEditorDialog
        target={inquiryExpandedTarget}
        onClose={() => setInquiryExpandedTarget(null)}
      />

      {/* MODAL 2: COMPREHENSIVE LEAD INSPECTION & MANAGEMENT POPUP */}
      {selectedLeadForManage && (() => {
        const lead = selectedLeadForManage;
        const linkedQuote = quotations.find(q => q.id === lead.linkedQuotationId || q.quotationNumber === lead.linkedQuotationNumber || q.customerName.toLowerCase() === lead.companyName.toLowerCase());
        const linkedPo = customerPOs.find(p => p.poNumber === lead.linkedPoNumber || (linkedQuote && p.quotationNumber === linkedQuote.quotationNumber));
        const projectCode = lead.convertedProjectCode || (linkedPo ? linkedPo.convertedProjectCode : undefined);
        const stageOptions: Array<Lead['stage']> = ['New', 'Contacted', 'RFQ Received', 'Quotation Sent', 'Negotiation', 'Won', 'Lost'];

        return (
          <div className="modal-backdrop" onClick={() => setSelectedLeadForManage(null)}>
            <div
              className="modal-card"
              style={{ maxWidth: '820px', maxHeight: '92vh', overflowY: 'auto' }}
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Top Header */}
              {isEditingLead ? (
                <div className="modal-header" style={{ alignItems: 'flex-start', background: '#f8fafc', padding: '16px 20px', borderBottom: '1px solid #93c5fd' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        Editing Lead:
                      </span>
                      <select
                        className="form-select"
                        style={{ padding: '3px 8px', fontSize: '11.5px', height: '28px', width: 'auto', fontWeight: 600 }}
                        value={editVertical}
                        onChange={e => setEditVertical(e.target.value as any)}
                        title="Business Vertical"
                      >
                        <option value="Civil Construction">Civil Construction</option>
                        <option value="Machine Repair & Selling">Machine Repair & Selling</option>
                        <option value="Fabrication">Fabrication</option>
                        <option value="Machine Shop">Machine Shop</option>
                      </select>
                      <input
                        type="text"
                        className="form-input"
                        style={{ padding: '3px 8px', fontSize: '11.5px', height: '28px', width: '150px', fontFamily: 'var(--font-family-mono)', fontWeight: 700 }}
                        placeholder="RFQ Reference Number"
                        value={editRfqNumber}
                        onChange={e => setEditRfqNumber(e.target.value)}
                        title="RFQ Reference Number"
                      />
                      <select
                        className="form-select"
                        style={{ padding: '3px 8px', fontSize: '11.5px', height: '28px', width: 'auto', fontWeight: 600 }}
                        value={editPriority}
                        onChange={e => setEditPriority(e.target.value as any)}
                        title="Priority Level"
                      >
                        <option value="Critical">Critical Priority</option>
                        <option value="High">High Priority</option>
                        <option value="Medium">Medium Priority</option>
                        <option value="Standard">Standard Priority</option>
                      </select>
                    </div>
                    <div>
                      <input
                        type="text"
                        className="form-input"
                        style={{ fontSize: '17px', fontWeight: 700, color: 'var(--color-primary-dark)', padding: '6px 12px', width: '100%' }}
                        placeholder="Company / Client Enterprise Name *"
                        value={editCompanyName}
                        onChange={e => setEditCompanyName(e.target.value)}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '8px', fontSize: '12px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Target Budget: ₹</span>
                        <input
                          type="number"
                          className="form-input"
                          style={{ width: '130px', padding: '3px 8px', fontSize: '12px', height: '28px', fontWeight: 700 }}
                          value={editEstimatedValue}
                          onChange={e => setEditEstimatedValue(Number(e.target.value))}
                        />
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          (≈ ₹{(Number(editEstimatedValue) / 100000).toFixed(2)} Lakh)
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <User size={13} color="var(--color-primary)" />
                        <span style={{ color: 'var(--text-muted)' }}>Assigned To:</span>
                        <select
                          className="form-select"
                          style={{
                            width: 'auto',
                            padding: '3px 8px',
                            fontSize: '11.5px',
                            height: '28px',
                            fontWeight: 600,
                            background: 'var(--color-pill-mint-bg)',
                            borderColor: 'var(--color-pill-mint-border)',
                            color: 'var(--color-pill-mint-text)'
                          }}
                          value={editOwner}
                          onChange={e => setEditOwner(e.target.value)}
                        >
                          {assigneeOptions.map(name => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: '12px' }}>
                    <button
                      className="btn-lime"
                      style={{ padding: '6px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                      onClick={handleSaveLeadEdits}
                    >
                      <Save size={13} />
                      <span>Save Changes</span>
                    </button>
                    <button
                      className="btn-ghost"
                      style={{ padding: '6px 12px', fontSize: '12px', border: '1px solid rgba(15,23,42,0.1)' }}
                      onClick={handleCancelLeadEdits}
                    >
                      Cancel
                    </button>
                    <button className="modal-close-btn" onClick={() => setSelectedLeadForManage(null)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="modal-header" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="status-pill info">{lead.vertical}</span>
                      <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)' }}>
                        {lead.rfqNumber || 'RFQ-2026-SYS'}
                      </span>
                      <span style={{
                        fontSize: '9.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        background: lead.priority === 'Critical' ? '#fee2e2' : lead.priority === 'High' ? '#fef3c7' : '#e2e8f0',
                        color: lead.priority === 'Critical' ? '#991b1b' : lead.priority === 'High' ? '#92400e' : '#475569'
                      }}>
                        {lead.priority || 'Standard'} Priority
                      </span>
                    </div>
                    <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-primary-dark)', margin: '6px 0 2px' }}>
                      {lead.companyName}
                    </h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      <div>
                        Target Budget: <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-family-number)' }}>₹{(lead.estimatedValue / 100000).toFixed(2)} Lakh</strong>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative' }}>
                        <User size={13} color="var(--color-primary)" />
                        <span style={{ color: 'var(--text-muted)' }}>Assigned Team:</span>
                        
                        {/* Interactive Multi-Assignee Avatar Stack Pill */}
                        <button
                          ref={headerAssignTriggerRef}
                          type="button"
                          aria-expanded={isHeaderAssignPopoverOpen}
                          aria-haspopup="dialog"
                          onClick={() => {
                            setIsHeaderAssignPopoverOpen(!isHeaderAssignPopoverOpen);
                            setIsCardAssignPopoverOpen(false);
                          }}
                          style={{
                            ...anchorTriggerStyle(headerAssignAnchor),
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: isHeaderAssignPopoverOpen ? 'var(--color-pill-mint-bg)' : '#ffffff',
                            border: isHeaderAssignPopoverOpen ? '1px solid #fd6702' : '1px solid rgba(94, 32, 4, 0.16)',
                            borderRadius: 'var(--radius-pill)',
                            padding: '3px 10px 3px 6px',
                            cursor: 'pointer',
                            boxShadow: 'var(--shadow-xs)',
                            transition: 'all var(--transition-fast)'
                          }}
                          title="Click to manage assigned team members and set primary lead"
                        >
                          {/* Overlapping Avatar Badges */}
                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            {(lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner || 'Unassigned']).slice(0, 3).map((person, idx) => {
                              const initials = person.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
                              const colors = [
                                { bg: '#fff3eb', text: '#9a3412' },
                                { bg: '#fef3c7', text: '#92400e' },
                                { bg: '#f1e7e0', text: '#5e2004' }
                              ];
                              const c = colors[idx % colors.length];
                              return (
                                <div
                                  key={person}
                                  style={{
                                    width: '18px',
                                    height: '18px',
                                    borderRadius: '50%',
                                    background: c.bg,
                                    color: c.text,
                                    fontSize: '8px',
                                    fontWeight: 800,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginLeft: idx > 0 ? '-5px' : '0',
                                    border: '1.5px solid #ffffff',
                                    zIndex: 3 - idx
                                  }}
                                >
                                  {initials}
                                </div>
                              );
                            })}
                          </div>

                          <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                            {lead.owner ? lead.owner.split('(')[0].trim() : 'Assign Team'}
                            {(lead.assignedTo && lead.assignedTo.length > 1) ? ` +${lead.assignedTo.length - 1}` : ''}
                          </span>

                          <ChevronDown
                            size={12}
                            aria-hidden="true"
                            style={{
                              color: 'var(--text-muted)',
                              transform: isHeaderAssignPopoverOpen ? 'rotate(180deg)' : undefined,
                              transition: 'transform 0.16s ease'
                            }}
                          />
                        </button>

                        {/* Interactive Assignee Popover Dropdown */}
                        <CrmPopover
                          open={isHeaderAssignPopoverOpen}
                          onOpenChange={setIsHeaderAssignPopoverOpen}
                          triggerRef={headerAssignTriggerRef}
                          anchorName={headerAssignAnchor}
                          role="dialog"
                          ariaLabel="Manage assigned team members"
                          style={{
                            width: '330px',
                            padding: '12px',
                            gap: '8px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(94, 32, 4, 0.08)', paddingBottom: '6px' }}>
                            <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '5px' }}>
                              <Users size={12} color="#c2410c" aria-hidden="true" />
                              <span>Assigned Team ({(lead.assignedTo || [lead.owner]).length})</span>
                            </span>
                            <button
                              type="button"
                              className="btn-ghost"
                              aria-label="Close team selector"
                              style={{ padding: '2px 6px', fontSize: '11px', borderRadius: '6px' }}
                              onClick={() => setIsHeaderAssignPopoverOpen(false)}
                            >
                              <X size={12} aria-hidden="true" />
                            </button>
                          </div>

                          <div style={{ position: 'relative' }}>
                            <Search size={12} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }} aria-hidden="true" />
                            <input
                              type="search"
                              className="form-input"
                              aria-label="Filter colleagues"
                              style={{ fontSize: '11.5px', paddingLeft: '28px', height: '30px' }}
                              placeholder="Filter colleagues..."
                              value={assigneeSearchQuery}
                              onChange={e => setAssigneeSearchQuery(e.target.value)}
                            />
                          </div>

                          <div style={{ maxHeight: '210px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            {assigneeOptions
                              .filter(opt => !assigneeSearchQuery || opt.toLowerCase().includes(assigneeSearchQuery.toLowerCase()))
                              .map(person => {
                                const currentList = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
                                const isAssigned = currentList.includes(person);
                                const isPrimary = lead.owner === person;
                                return (
                                  <div
                                    key={person}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '6px 8px',
                                      borderRadius: 'var(--radius-sm)',
                                      background: isAssigned ? 'var(--color-pill-mint-bg)' : 'transparent',
                                      border: isAssigned ? '1px solid var(--color-pill-mint-border)' : '1px solid transparent',
                                      cursor: 'pointer'
                                    }}
                                    onClick={() => handleQuickToggleAssignee(person)}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                                      <input
                                        type="checkbox"
                                        checked={isAssigned}
                                        onChange={() => {}}
                                        style={{ cursor: 'pointer' }}
                                      />
                                      <span style={{ fontSize: '11.5px', fontWeight: isPrimary ? 700 : 500, color: isAssigned ? 'var(--color-pill-mint-text)' : 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {person}
                                      </span>
                                    </div>

                                    {isAssigned && (
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                        {isPrimary ? (
                                          <span style={{ fontSize: '9px', fontWeight: 700, background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '4px' }}>
                                            ★ Primary
                                          </span>
                                        ) : (
                                          <button
                                            type="button"
                                            className="btn-ghost"
                                            style={{ fontSize: '9.5px', padding: '1px 5px', color: '#c2410c', fontWeight: 600 }}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleQuickSetPrimary(person);
                                            }}
                                            title="Set as Primary Lead"
                                          >
                                            Set Primary
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        </CrmPopover>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      className="btn-ghost"
                      style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(15,23,42,0.15)', display: 'flex', alignItems: 'center', gap: '5px' }}
                      onClick={() => setIsEditingLead(true)}
                    >
                      <Edit3 size={13} />
                      <span>Edit All Details</span>
                    </button>
                    <button className="modal-close-btn" onClick={() => setSelectedLeadForManage(null)}>
                      <X size={18} />
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive Stage Progression Stepper Bar */}
              <div style={{
                background: '#f8fafc',
                padding: '12px 18px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px'
              }}>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
                  Deal Stage:
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  {stageOptions.map((stg) => {
                    const isActive = lead.stage === stg;
                    const isWon = stg === 'Won';
                    const isLost = stg === 'Lost';
                    return (
                      <button
                        key={stg}
                        type="button"
                        style={{
                          fontSize: '11px',
                          padding: '4px 10px',
                          borderRadius: '9999px',
                          border: isActive ? '1px solid transparent' : '1px solid rgba(15,23,42,0.1)',
                          background: isActive 
                            ? (isWon ? '#16a34a' : isLost ? '#dc2626' : '#5e2004') 
                            : '#ffffff',
                          color: isActive ? '#ffffff' : 'var(--text-secondary)',
                          fontWeight: isActive ? 700 : 500,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all 0.15s ease'
                        }}
                        onClick={() => handleModalStageChange(stg)}
                        title={`Click to set stage to ${stg}`}
                      >
                        {isActive && <Check size={11} />}
                        <span>{stg}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sub-Tab Navigation inside Modal */}
              <div style={{
                display: 'flex',
                gap: '8px',
                borderBottom: '1px solid var(--border-subtle)',
                padding: '10px 18px',
                background: '#ffffff'
              }}>
                <button
                  className={`segmented-pill ${leadModalTab === 'overview' ? 'active' : ''}`}
                  style={{ fontSize: '12px', padding: '5px 14px' }}
                  onClick={() => setLeadModalTab('overview')}
                >
                  Overview & Engineering Specs
                </button>
                <button
                  className={`segmented-pill ${leadModalTab === 'commercial' ? 'active' : ''}`}
                  style={{ fontSize: '12px', padding: '5px 14px' }}
                  onClick={() => setLeadModalTab('commercial')}
                >
                  Commercial & Linked Journey
                </button>
                <button
                  className={`segmented-pill ${leadModalTab === 'activity' ? 'active' : ''}`}
                  style={{ fontSize: '12px', padding: '5px 14px' }}
                  onClick={() => setLeadModalTab('activity')}
                >
                  Activity Timeline ({lead.activityLogs?.length || 0})
                </button>
              </div>

              {/* Modal Body */}
              <div className="modal-body" style={{ padding: '20px 22px' }}>
                {/* SUB-TAB 1: OVERVIEW & SPECS */}
                {leadModalTab === 'overview' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {isEditingLead ? (
                      /* Comprehensive In-Place Full Editing Form */
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {/* Edit Mode Notice & Quick Actions Header */}
                        <div style={{
                          background: 'linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%)',
                          border: '1px solid #bfdbfe',
                          borderRadius: 'var(--radius-sm)',
                          padding: '12px 16px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '10px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Edit3 size={15} color="#0284c7" />
                            <span style={{ fontSize: '12px', fontWeight: 700, color: '#0369a1' }}>
                              All Lead Information is Editable — Modify specifications, personnel assignment, commercial values, or contact details.
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              className="btn-ghost"
                              style={{ padding: '5px 12px', fontSize: '11.5px', border: '1px solid #cbd5e1' }}
                              onClick={handleCancelLeadEdits}
                            >
                              Discard / Cancel
                            </button>
                            <button
                              className="btn-lime"
                              style={{ padding: '5px 16px', fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '5px' }}
                              onClick={handleSaveLeadEdits}
                            >
                              <Save size={13} />
                              <span>Save All Changes</span>
                            </button>
                          </div>
                        </div>

                        {/* Card 1: Requirement Scope & Technical Specifications */}
                        <div style={{
                          background: '#ffffff',
                          padding: '16px 18px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid #bfdbfe',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '12px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                            <span style={{ fontSize: '11.5px', textTransform: 'uppercase', color: '#0284c7', fontWeight: 700, letterSpacing: '0.04em' }}>
                              1. Requirement Scope & Engineering Tolerances
                            </span>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>Technical Specifications</span>
                          </div>

                          <div className="form-group">
                            <label className="form-label">RFQ Project Title *</label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="e.g. 40mm Boiler Shell Rolling & Submerged Arc Welding"
                              value={editRfqTitle}
                              onChange={e => setEditRfqTitle(e.target.value)}
                            />
                          </div>

                          <div className="form-group">
                            <label className="form-label">Detailed Technical Scope & Engineering Tolerances</label>
                            <textarea
                              className="form-textarea"
                              rows={3}
                              placeholder="e.g. SA-516 Gr 70 boiler plate rolling, ultrasonic testing per ASME Sec VIII Div 1..."
                              value={editTechnicalScope}
                              onChange={e => setEditTechnicalScope(e.target.value)}
                            />
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: '12px' }}>
                            <div className="form-group">
                              <label className="form-label">Drawing / Specification File Attachment</label>
                              <FileAttachmentPicker
                                value={editDrawingAttachedFile}
                                onChange={(meta) => {
                                  setEditDrawingAttachedFile(meta);
                                  setEditDrawingRef(meta ? meta.name : '');
                                }}
                                placeholder="Attach CAD or PDF spec..."
                                allowCamera={true}
                                compact={true}
                              />
                            </div>
                            <div className="form-group">
                              <label className="form-label">Internal Engineering Remarks / Notes</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="Internal customer nuances, machining notes..."
                                value={editNotes}
                                onChange={e => setEditNotes(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Two Column Grid: Client Contacts (Card 2) vs Commercial Parameters (Card 3) */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                          {/* Card 2: Client & Procurement Contacts */}
                          <div style={{
                            background: '#ffffff',
                            padding: '16px 18px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid #bfdbfe',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                              <span style={{ fontSize: '11.5px', textTransform: 'uppercase', color: '#0284c7', fontWeight: 700, letterSpacing: '0.04em' }}>
                                2. Client & Procurement Contacts
                              </span>
                              <User size={13} color="#0284c7" />
                            </div>

                            <div className="form-group">
                              <label className="form-label">Contact Person Name</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="e.g. K. Rajasekaran"
                                value={editContactPerson}
                                onChange={e => setEditContactPerson(e.target.value)}
                              />
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group">
                                <label className="form-label">Direct Phone</label>
                                <input
                                  type="text"
                                  className="form-input"
                                  placeholder="+91 98450 12890"
                                  value={editPhone}
                                  onChange={e => setEditPhone(e.target.value)}
                                />
                              </div>
                              <div className="form-group">
                                <label className="form-label">Official Email</label>
                                <input
                                  type="email"
                                  className="form-input"
                                  placeholder="procurement@client.com"
                                  value={editEmail}
                                  onChange={e => setEditEmail(e.target.value)}
                                />
                              </div>
                            </div>

                            <div className="form-group">
                              <label className="form-label">Plant / Destination Location</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="e.g. Vadodara Heavy Plant"
                                value={editLocation}
                                onChange={e => setEditLocation(e.target.value)}
                              />
                            </div>

                            <div className="form-group">
                              <label className="form-label">Inbound Source</label>
                              <select
                                className="form-select"
                                value={editLeadSource}
                                onChange={e => setEditLeadSource(e.target.value)}
                              >
                                <option value="Direct Enterprise Inbound">Direct Enterprise Inbound</option>
                                <option value="Industrial Tender / GeM">Industrial Tender / GeM</option>
                                <option value="Existing Client Contract">Existing Client Contract</option>
                                <option value="Trade Expo Inbound">Trade Expo Inbound</option>
                                <option value="Strategic Partner Referral">Strategic Partner Referral</option>
                              </select>
                            </div>
                          </div>

                          {/* Card 3: Commercial Parameters & Personnel Assignment */}
                          <div style={{
                            background: '#ffffff',
                            padding: '16px 18px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid #bfdbfe',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                              <span style={{ fontSize: '11.5px', textTransform: 'uppercase', color: '#0284c7', fontWeight: 700, letterSpacing: '0.04em' }}>
                                3. Commercial & Personnel Assignment
                              </span>
                              <Calendar size={13} color="#0284c7" />
                            </div>

                            <div className="form-group">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                <label className="form-label" style={{ fontWeight: 700, color: '#14532d', margin: 0, display: 'flex', alignItems: 'center', gap: '5px' }}>
                                  <Users size={12} color="#15803d" />
                                  <span>Assigned Team Members ({editAssignedTo.length}) *</span>
                                </label>
                                <span style={{ fontSize: '11px', color: '#64748b' }}>
                                  Primary: <strong style={{ color: '#15803d' }}>{editOwner}</strong>
                                </span>
                              </div>

                              {/* Multi-Select Pills in Edit Mode */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', maxHeight: '140px', overflowY: 'auto' }}>
                                {assigneeOptions.map(name => {
                                  const isSelected = editAssignedTo.includes(name);
                                  const isPrimary = editOwner === name;
                                  return (
                                    <div
                                      key={name}
                                      onClick={() => {
                                        let updated: string[];
                                        if (isSelected) {
                                          if (editAssignedTo.length === 1) return;
                                          updated = editAssignedTo.filter(p => p !== name);
                                        } else {
                                          updated = [...editAssignedTo, name];
                                        }
                                        setEditAssignedTo(updated);
                                        if (!updated.includes(editOwner)) {
                                          setEditOwner(updated[0] || 'Unassigned');
                                        }
                                      }}
                                      style={{
                                        padding: '4px 10px',
                                        borderRadius: '9999px',
                                        fontSize: '11px',
                                        fontWeight: isPrimary ? 700 : 500,
                                        background: isSelected ? (isPrimary ? '#dcfce7' : '#f0fdf4') : '#ffffff',
                                        color: isSelected ? (isPrimary ? '#14532d' : '#15803d') : '#64748b',
                                        border: isSelected ? (isPrimary ? '1.5px solid #16a34a' : '1px solid #86efac') : '1px solid #cbd5e1',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '5px'
                                      }}
                                    >
                                      {isPrimary && <span>★</span>}
                                      <span>{name}</span>
                                      {isSelected && !isPrimary && (
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditOwner(name);
                                          }}
                                          title="Designate as Primary Lead"
                                          style={{ color: '#0284c7', fontSize: '9px', textDecoration: 'underline', marginLeft: '3px' }}
                                        >
                                          Set Lead
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group">
                                <label className="form-label">Target Delivery Date</label>
                                <CrmDatePicker
                                  aria-label="Target Delivery Date"
                                  value={editTargetDeliveryDate}
                                  onChange={setEditTargetDeliveryDate}
                                />
                              </div>
                              <div className="form-group">
                                <label className="form-label">Next Action Window</label>
                                <CrmDatePicker
                                  aria-label="Next Action Window"
                                  align="end"
                                  value={editNextActionDate}
                                  onChange={setEditNextActionDate}
                                />
                              </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                              <div className="form-group">
                                <label className="form-label">Target Budget (₹)</label>
                                <input
                                  type="number"
                                  className="form-input"
                                  value={editEstimatedValue}
                                  onChange={e => setEditEstimatedValue(Number(e.target.value))}
                                />
                              </div>
                              <div className="form-group">
                                <label className="form-label">Priority Level</label>
                                <select
                                  className="form-select"
                                  value={editPriority}
                                  onChange={e => setEditPriority(e.target.value as any)}
                                >
                                  <option value="Critical">Critical</option>
                                  <option value="High">High</option>
                                  <option value="Medium">Medium</option>
                                  <option value="Standard">Standard</option>
                                </select>
                              </div>
                            </div>

                            <div className="form-group">
                              <label className="form-label">RFQ Reference Code</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="e.g. RFQ-LNT-2026-042"
                                value={editRfqNumber}
                                onChange={e => setEditRfqNumber(e.target.value)}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Bottom Actions Bar */}
                        <div style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          alignItems: 'center',
                          gap: '10px',
                          paddingTop: '8px',
                          borderTop: '1px solid var(--border-subtle)'
                        }}>
                          <button
                            className="btn-secondary"
                            onClick={handleCancelLeadEdits}
                          >
                            Discard / Cancel
                          </button>
                          <button
                            className="btn-lime"
                            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 18px' }}
                            onClick={handleSaveLeadEdits}
                          >
                            <Save size={13} />
                            <span>Save All Changes</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Read-Only Informational Dossier */
                      <>
                        {/* Technical Scope Highlight Box */}
                        <div style={{
                          background: '#f8fafc',
                          padding: '16px 18px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid rgba(15,23,42,0.06)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px'
                        }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10.5px', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
                              Requirement Scope & Tolerances
                            </span>
                            <button
                              className="btn-ghost"
                              style={{ padding: '3px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(15,23,42,0.08)' }}
                              onClick={() => setIsEditingLead(true)}
                              title="Edit requirement scope and tolerances"
                            >
                              <Edit3 size={11} />
                              <span>Edit Scope</span>
                            </button>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-main)' }}>
                            {lead.rfqTitle || lead.notes}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                            {lead.technicalScope || lead.notes}
                          </div>
                          {lead.drawingRef && (
                            <div
                              onClick={() => setViewingFilePreview({
                                name: lead.drawingRef!,
                                size: lead.drawingSize || 'Drawing Spec',
                                type: lead.drawingType || detectFileType({ name: lead.drawingRef! }),
                                dataUrl: lead.drawingData,
                                uploadedBy: lead.owner,
                                contextTitle: `Lead: ${lead.companyName}`
                              })}
                              style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', color: '#0369a1', fontSize: '11.5px', background: '#f0f9ff', padding: '6px 10px', borderRadius: '4px', width: 'fit-content', cursor: 'pointer', border: '1px solid #bae6fd' }}
                              title="Click to preview or download drawing"
                            >
                              <Paperclip size={13} color="#0284c7" />
                              <span>Drawing / Spec Attachment: <strong>{lead.drawingRef}</strong></span>
                              <span style={{ fontSize: '10px', background: '#e0f2fe', color: '#0369a1', padding: '1px 5px', borderRadius: '4px', fontWeight: 700, marginLeft: '4px' }}>View</span>
                            </div>
                          )}
                          {lead.notes && lead.notes !== lead.technicalScope && lead.notes !== lead.rfqTitle && (
                            <div style={{ fontSize: '11.5px', color: '#64748b', background: '#ffffff', padding: '6px 10px', borderRadius: '4px', border: '1px solid #e2e8f0', marginTop: '2px' }}>
                              <strong>Engineering Notes: </strong>{lead.notes}
                            </div>
                          )}
                        </div>

                        {/* Two Column Grid: Client Contacts vs Commercial Timeline */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                          {/* Client Information */}
                          <div style={{
                            background: '#ffffff',
                            padding: '16px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-subtle)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
                                Client & Procurement Contacts
                              </span>
                              <button
                                className="btn-ghost"
                                style={{ padding: '2px 6px', fontSize: '10.5px', border: '1px solid rgba(15,23,42,0.08)' }}
                                onClick={() => setIsEditingLead(true)}
                              >
                                Edit
                              </button>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <User size={13} color="var(--text-muted)" />
                              <span>Contact: <strong>{lead.contactPerson}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Phone size={13} color="var(--text-muted)" />
                              <span>Phone: <strong>{lead.phone}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Mail size={13} color="var(--text-muted)" />
                              <span>Email: <strong>{lead.email}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <MapPin size={13} color="var(--text-muted)" />
                              <span>Plant / Location: <strong>{lead.location || 'Vadodara Heavy Plant'}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Tag size={13} color="var(--text-muted)" />
                              <span>Inbound Source: <strong>{lead.leadSource || 'Direct Inbound'}</strong></span>
                            </div>
                          </div>

                          {/* Commercial Milestones & Interactive Assignment */}
                          <div style={{
                            background: '#ffffff',
                            padding: '16px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-subtle)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px'
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
                                Commercial Parameters & Assignment
                              </span>
                              <button
                                className="btn-ghost"
                                style={{ padding: '2px 6px', fontSize: '10.5px', border: '1px solid rgba(15,23,42,0.08)' }}
                                onClick={() => setIsEditingLead(true)}
                              >
                                Edit
                              </button>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Calendar size={13} color="var(--text-muted)" />
                              <span>Target Delivery: <strong>{lead.targetDeliveryDate || lead.nextActionDate}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <Users size={13} color="#15803d" />
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Assigned Team ({(lead.assignedTo || [lead.owner]).length}):</span>
                                </div>
                                <button
                                  ref={cardAssignTriggerRef}
                                  type="button"
                                  className="btn-ghost"
                                  aria-expanded={isCardAssignPopoverOpen}
                                  aria-haspopup="dialog"
                                  style={{
                                    ...anchorTriggerStyle(cardAssignAnchor),
                                    padding: '3px 9px',
                                    fontSize: '11px',
                                    color: 'var(--color-pill-mint-text)',
                                    background: isCardAssignPopoverOpen ? 'var(--color-pill-mint-bg)' : '#ffffff',
                                    border: '1px solid var(--color-pill-mint-border)',
                                    borderRadius: 'var(--radius-pill)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px'
                                  }}
                                  onClick={() => {
                                    setIsCardAssignPopoverOpen(!isCardAssignPopoverOpen);
                                    setIsHeaderAssignPopoverOpen(false);
                                  }}
                                >
                                  <Plus size={11} aria-hidden="true" />
                                  <span>Manage Team</span>
                                </button>
                              </div>

                              {/* Team Pills Container */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', position: 'relative' }}>
                                {(lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner || 'Unassigned']).map(member => {
                                  const isPrimary = lead.owner === member;
                                  return (
                                    <div
                                      key={member}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        background: isPrimary ? '#dcfce7' : '#f1f5f9',
                                        border: isPrimary ? '1px solid #86efac' : '1px solid #e2e8f0',
                                        borderRadius: '9999px',
                                        padding: '3px 8px 3px 6px',
                                        fontSize: '11px',
                                        color: isPrimary ? '#14532d' : '#334155'
                                      }}
                                    >
                                      {isPrimary && <span title="Primary Accountable Lead" style={{ color: '#d97706', fontSize: '11px' }}>★</span>}
                                      <span style={{ fontWeight: isPrimary ? 700 : 500 }}>{member}</span>
                                      {(lead.assignedTo && lead.assignedTo.length > 1) && !isPrimary && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleQuickToggleAssignee(member);
                                          }}
                                          style={{
                                            border: 'none',
                                            background: 'none',
                                            cursor: 'pointer',
                                            color: '#94a3b8',
                                            display: 'flex',
                                            alignItems: 'center',
                                            padding: 0
                                          }}
                                          title={`Remove ${member} from lead`}
                                        >
                                          <X size={11} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}

                                {/* Quick Add Popover from Card 3 */}
                                <CrmPopover
                                  open={isCardAssignPopoverOpen}
                                  onOpenChange={setIsCardAssignPopoverOpen}
                                  triggerRef={cardAssignTriggerRef}
                                  anchorName={cardAssignAnchor}
                                  align="end"
                                  role="dialog"
                                  ariaLabel="Add or remove team member"
                                  style={{
                                    width: '290px',
                                    padding: '10px',
                                    gap: '6px'
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(94, 32, 4, 0.08)', paddingBottom: '6px' }}>
                                    <span style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                                      Add / Remove Team Member
                                    </span>
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      aria-label="Close team selector"
                                      style={{ padding: '2px 5px' }}
                                      onClick={() => setIsCardAssignPopoverOpen(false)}
                                    >
                                      <X size={11} aria-hidden="true" />
                                    </button>
                                  </div>
                                  <div style={{ maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                    {assigneeOptions.map(person => {
                                      const currentList = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
                                      const isAssigned = currentList.includes(person);
                                      const isPrimary = lead.owner === person;
                                      return (
                                        <div
                                          key={person}
                                          onClick={() => handleQuickToggleAssignee(person)}
                                          style={{
                                            padding: '5px 8px',
                                            borderRadius: 'var(--radius-sm)',
                                            background: isAssigned ? 'var(--color-pill-mint-bg)' : 'transparent',
                                            border: isAssigned ? '1px solid var(--color-pill-mint-border)' : '1px solid transparent',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            fontSize: '11.5px',
                                            cursor: 'pointer'
                                          }}
                                        >
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <input type="checkbox" checked={isAssigned} onChange={() => {}} />
                                            <span style={{ fontWeight: isPrimary ? 700 : 500, color: isAssigned ? 'var(--color-pill-mint-text)' : 'var(--text-secondary)' }}>
                                              {person}
                                            </span>
                                          </div>
                                          {isAssigned && !isPrimary && (
                                            <button
                                              type="button"
                                              className="btn-ghost"
                                              style={{ fontSize: '9.5px', padding: '1px 5px', color: '#c2410c', fontWeight: 600 }}
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleQuickSetPrimary(person);
                                              }}
                                            >
                                              Make Lead
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </CrmPopover>
                              </div>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Tag size={13} color="var(--text-muted)" />
                              <span>RFQ Reference: <strong>{lead.rfqNumber || 'RFQ-2026-SYS'}</strong></span>
                            </div>
                            <div style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Clock size={13} color="var(--text-muted)" />
                              <span>Next Action Window: <strong>{lead.nextActionDate}</strong></span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* SUB-TAB 2: COMMERCIAL & LINKED JOURNEY */}
                {leadModalTab === 'commercial' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Stage 2 Quotation Box */}
                    <div style={{
                      background: linkedQuote ? '#fefce8' : '#f8fafc',
                      border: `1px solid ${linkedQuote ? '#fef08a' : 'rgba(15,23,42,0.06)'}`,
                      padding: '16px',
                      borderRadius: 'var(--radius-md)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontSize: '10.5px', textTransform: 'uppercase', fontWeight: 700, color: '#b45309' }}>
                            Step 2: Commercial Quotation Status
                          </span>
                          <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '2px 0 0' }}>
                            {linkedQuote ? linkedQuote.quotationNumber : 'No Commercial Quotation Issued Yet'}
                          </h4>
                        </div>
                        {linkedQuote && (
                          <span className={`status-pill ${linkedQuote.status === 'Accepted' ? 'completed' : 'pending'}`}>
                            {linkedQuote.status} (Rev {linkedQuote.revisionNumber})
                          </span>
                        )}
                      </div>

                      {linkedQuote ? (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', fontSize: '12px', background: '#ffffff', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                            <div>
                              <span style={{ color: 'var(--text-muted)' }}>Quoted Total: </span>
                              <strong>₹{(linkedQuote.totalAmount / 100000).toFixed(2)} Lakh</strong>
                            </div>
                            <div>
                              <span style={{ color: 'var(--text-muted)' }}>Gross Margin: </span>
                              <strong style={{ color: linkedQuote.grossMarginPercent < 20 ? '#dc2626' : '#059669' }}>
                                {linkedQuote.grossMarginPercent.toFixed(1)}%
                              </strong>
                            </div>
                            <div>
                              <span style={{ color: 'var(--text-muted)' }}>Discount: </span>
                              <strong>{linkedQuote.discountPercent}%</strong>
                            </div>
                            <div style={{ gridColumn: 'span 3' }}>
                              <span style={{ color: 'var(--text-muted)' }}>Payment Terms: </span>
                              <span>{linkedQuote.paymentTerms}</span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              className="btn-ghost"
                              style={{ padding: '5px 12px', fontSize: '11.5px', border: '1px solid rgba(15,23,42,0.1)', borderRadius: 'var(--radius-sm)' }}
                              onClick={() => {
                                setSelectedQuoteForPrint(linkedQuote);
                                setIsPrintOpen(true);
                              }}
                            >
                              <Printer size={13} />
                              <span>Print / Download PDF Quotation</span>
                            </button>
                            <button
                              className="btn-secondary"
                              style={{ padding: '5px 12px', fontSize: '11.5px' }}
                              onClick={() => handleOpenOutcome(linkedQuote)}
                            >
                              <ThumbsUp size={13} />
                              <span>Record Deal Outcome</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                            You can generate a formal commercial proposal pre-populated with this lead's scope line items and margin checks.
                          </div>
                          <button
                            className="btn-lime"
                            style={{ padding: '6px 16px', fontSize: '12px' }}
                            onClick={() => {
                              setSelectedLeadForManage(null);
                              handlePrepareQuoteFromLead(lead);
                            }}
                          >
                            <FileText size={13} />
                            <span>Prepare Commercial Quotation for this Lead</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Stage 3 Customer PO & Project Handover Box */}
                    <div style={{
                      background: linkedPo || projectCode ? '#f0fdf4' : '#f8fafc',
                      border: `1px solid ${linkedPo || projectCode ? '#bbf7d0' : 'rgba(15,23,42,0.06)'}`,
                      padding: '16px',
                      borderRadius: 'var(--radius-md)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontSize: '10.5px', textTransform: 'uppercase', fontWeight: 700, color: '#15803d' }}>
                            Step 3: Customer PO & Production Project Handover
                          </span>
                          <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '2px 0 0' }}>
                            {projectCode ? `Active Project: ${projectCode}` : linkedPo ? `PO: ${linkedPo.poNumber}` : 'Pending Customer Purchase Order'}
                          </h4>
                        </div>
                        {projectCode && (
                          <span className="status-pill completed">
                            In Execution
                          </span>
                        )}
                      </div>

                      {projectCode ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '12px', borderRadius: 'var(--radius-sm)' }}>
                          <div>
                            <div style={{ fontSize: '12px' }}>
                              <span>Customer PO: </span>
                              <strong style={{ fontFamily: 'var(--font-family-mono)' }}>{linkedPo?.poNumber || lead.linkedPoNumber || 'PO-RECORDED'}</strong>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              Project released to plant shop supervisor & site engineer.
                            </div>
                          </div>
                          <button
                            className="btn-primary"
                            style={{ padding: '6px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => {
                              setSelectedLeadForManage(null);
                              onNavigateToTab?.('projects');
                            }}
                          >
                            <Rocket size={13} />
                            <span>Open in Projects Execution ↗</span>
                          </button>
                        </div>
                      ) : linkedQuote ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            Quotation active. Ready to ingest client PO and perform rate reconciliation check.
                          </div>
                          <button
                            className="btn-lime"
                            style={{ padding: '6px 14px', fontSize: '12px' }}
                            onClick={() => {
                              setSelectedLeadForManage(null);
                              handleOpenKickoff(linkedQuote);
                            }}
                          >
                            <Rocket size={13} />
                            <span>Receive PO & Kickoff Project</span>
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          Quotation must be generated and approved before client PO intake.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 3: ACTIVITY TIMELINE & NOTES */}
                {leadModalTab === 'activity' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {/* Add Activity Note Box */}
                    <div style={{
                      background: '#f8fafc',
                      padding: '14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid rgba(15,23,42,0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <label style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-main)' }}>
                        Add Follow-up Note or Client Activity Log
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <select
                          className="form-select"
                          style={{ width: '140px', fontSize: '11.5px' }}
                          value={newActivityType}
                          onChange={e => setNewActivityType(e.target.value as any)}
                        >
                          <option value="note">📝 Note</option>
                          <option value="call">📞 Phone Call</option>
                          <option value="stage">🔄 Stage Update</option>
                          <option value="quote">📄 Quote Revision</option>
                        </select>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Discussed NDT testing criteria with client chief engineer..."
                          value={newActivityText}
                          onChange={e => setNewActivityText(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleAddActivityLog();
                          }}
                        />
                        <button
                          className="btn-primary"
                          style={{ padding: '6px 14px', fontSize: '11.5px', whiteSpace: 'nowrap' }}
                          onClick={handleAddActivityLog}
                        >
                          Post Note
                        </button>
                      </div>
                    </div>

                    {/* Timeline Feed */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {(lead.activityLogs && lead.activityLogs.length > 0) ? (
                        lead.activityLogs.map((log) => (
                          <div
                            key={log.id}
                            style={{
                              background: '#ffffff',
                              border: '1px solid var(--border-subtle)',
                              padding: '12px 14px',
                              borderRadius: 'var(--radius-sm)',
                              display: 'flex',
                              gap: '12px',
                              alignItems: 'flex-start'
                            }}
                          >
                            <div style={{
                              width: '28px',
                              height: '28px',
                              borderRadius: '50%',
                              background: log.type === 'call' ? '#e0f2fe' : log.type === 'quote' ? '#fef3c7' : '#f1f5f9',
                              color: log.type === 'call' ? '#0369a1' : log.type === 'quote' ? '#b45309' : '#475569',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}>
                              {log.type === 'call' ? <PhoneCall size={13} /> : <MessageSquare size={13} />}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-main)' }}>
                                  {log.user}
                                </span>
                                <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                                  {log.timestamp}
                                </span>
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                                {log.text}
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                          No activity notes logged yet. Use the input above to record meeting notes or follow-ups.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ color: '#dc2626', fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '5px' }}
                  onClick={() => handleDeleteLead(lead.id)}
                >
                  <Trash2 size={13} />
                  <span>Delete Inquiry</span>
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn-secondary" onClick={() => setSelectedLeadForManage(null)}>
                    Close
                  </button>
                  {projectCode ? (
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setSelectedLeadForManage(null);
                        onNavigateToTab?.({ tab: 'projects', projectCode });
                      }}
                    >
                      <Rocket size={13} />
                      <span>Open in Projects Execution ({projectCode}) ↗</span>
                    </button>
                  ) : linkedQuote ? (
                    <button
                      className="btn-lime"
                      onClick={() => {
                        setSelectedLeadForManage(null);
                        handleOpenKickoff(linkedQuote);
                      }}
                    >
                      <Rocket size={13} />
                      <span>Kickoff Project Handover →</span>
                    </button>
                  ) : (
                    <button
                      className="btn-lime"
                      onClick={() => {
                        setSelectedLeadForManage(null);
                        handlePrepareQuoteFromLead(lead);
                      }}
                    >
                      <FileText size={13} />
                      <span>Prepare Commercial Quotation →</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 3: GUIDED QUOTATION BUILDER */}
      {isNewQuoteOpen && (
        <div className="modal-backdrop" onClick={() => setIsNewQuoteOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Create Price Quote</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Add line items and make sure profit stays above our minimum margin
                </span>
              </div>
            </div>

            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Customer Company Name</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      className="form-select"
                      style={{ maxWidth: '160px', fontSize: '12px' }}
                      value={customers.some(c => c.companyName === customerName) ? customerName : ''}
                      onChange={e => {
                        const sel = customers.find(c => c.companyName === e.target.value);
                        if (sel) {
                          setCustomerName(sel.companyName);
                          setContactPerson(sel.contactPerson);
                          setVertical(sel.vertical);
                          setPaymentTerms(sel.paymentTerms);
                        }
                      }}
                    >
                      <option value="">-- Master --</option>
                      {customers.map(c => (
                        <option key={c.id} value={c.companyName}>
                          {c.companyName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Or enter custom name..."
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Business Vertical</label>
                  <select
                    className="form-select"
                    value={vertical}
                    onChange={e => setVertical(e.target.value as any)}
                  >
                    <option value="Civil Construction">Civil Construction</option>
                    <option value="Machine Repair & Selling">Machine Repair & Selling</option>
                    <option value="Fabrication">Fabrication</option>
                    <option value="Machine Shop">Machine Shop</option>
                  </select>
                </div>
              </div>

              {/* Line Items */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>
                    Scope Line Items ({items.length})
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '3px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid rgba(15,23,42,0.1)', borderRadius: 'var(--radius-sm)' }}
                      onClick={() => {
                        const presets = VERTICAL_PRESETS[vertical];
                        if (presets && presets.length > 0) {
                          setItems(presets.map(p => ({ ...p })));
                        }
                      }}
                      title="Load standard line item templates for this vertical"
                    >
                      <Sparkles size={11} color="#0284c7" />
                      <span>Load {vertical.split(' ')[0]} Presets</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '3px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}
                      onClick={() => {
                        setItems([...items, { description: 'New Scope Item', uom: 'Nos', qty: 1, unitCost: 10000, unitPrice: 15000 }]);
                      }}
                    >
                      <Plus size={11} />
                      <span>Add Item</span>
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {items.map((it, idx) => (
                    <div key={idx} style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(15,23,42,0.06)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ flex: 1, marginRight: '8px', fontSize: '12px' }}
                          placeholder="Line item description..."
                          value={it.description}
                          onChange={e => {
                            const updated = [...items];
                            updated[idx].description = e.target.value;
                            setItems(updated);
                          }}
                        />
                        {items.length > 1 && (
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '3px 6px', color: '#dc2626' }}
                            onClick={() => setItems(items.filter((_, i) => i !== idx))}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', fontSize: '11.5px' }}>
                        <div>
                          <label style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Unit Cost (₹)</label>
                          <input
                            type="number"
                            className="form-input"
                            value={it.unitCost}
                            onChange={e => {
                              const updated = [...items];
                              updated[idx].unitCost = Number(e.target.value);
                              setItems(updated);
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Unit Price (₹)</label>
                          <input
                            type="number"
                            className="form-input"
                            value={it.unitPrice}
                            onChange={e => {
                              const updated = [...items];
                              updated[idx].unitPrice = Number(e.target.value);
                              setItems(updated);
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Qty</label>
                          <input
                            type="number"
                            className="form-input"
                            value={it.qty}
                            onChange={e => {
                              const updated = [...items];
                              updated[idx].qty = Number(e.target.value);
                              setItems(updated);
                            }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '10px', color: 'var(--text-muted)' }}>UOM</label>
                          <input
                            type="text"
                            className="form-input"
                            value={it.uom}
                            onChange={e => {
                              const updated = [...items];
                              updated[idx].uom = e.target.value;
                              setItems(updated);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Commercial Terms & Margin Bar */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginTop: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Discount (%)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={discountPercent}
                    onChange={e => setDiscountPercent(Number(e.target.value))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <input
                    type="text"
                    className="form-input"
                    value={paymentTerms}
                    onChange={e => setPaymentTerms(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Delivery Timeline (Weeks)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={deliveryWeeks}
                    onChange={e => setDeliveryWeeks(Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Live Margin Calculation Card */}
              <div style={{
                background: requiresCommercialApproval ? '#fef2f2' : '#f0fdf4',
                border: `1px solid ${requiresCommercialApproval ? 'rgba(239, 68, 68, 0.25)' : 'rgba(34, 197, 94, 0.25)'}`,
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <div style={{ fontSize: '10.5px', color: requiresCommercialApproval ? '#991b1b' : '#166534', fontWeight: 600 }}>
                    Estimated Gross Margin
                  </div>
                  <div style={{ fontSize: '22px', fontWeight: 700, color: requiresCommercialApproval ? '#dc2626' : '#059669', fontFamily: 'var(--font-family-number)' }}>
                    {grossMarginPercent.toFixed(1)}%
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                    Total Quote: <strong>₹{(totalAmount / 100000).toFixed(2)} Lakh</strong> (incl. 18% GST)
                  </div>
                </div>

                <div style={{ textAlign: 'right', maxWidth: '260px' }}>
                  {requiresCommercialApproval ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#dc2626', fontSize: '11px', fontWeight: 500 }}>
                      <AlertTriangle size={15} />
                      <span>Below {marginFloor}% floor or &gt;{maxDiscountAllowed}% discount: Requires Director sign-off</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#059669', fontSize: '11px', fontWeight: 500 }}>
                      <CheckCircle2 size={15} />
                      <span>Compliant Margin (≥{marginFloor}%): Pre-authorized</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setIsNewQuoteOpen(false)}>
                Cancel
              </button>
              <button className="btn-lime" onClick={handleCreateQuote}>
                <FileText size={14} />
                <span>Save & Generate Quote</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: CUSTOMER PO VERIFICATION & KICKOFF GATE MODAL */}
      {isKickoffModalOpen && selectedQuoteForKickoff && (() => {
        const allGates = kickoffGateGroups.flatMap(grp => grp.gates);
        const mandatoryGates = allGates.filter(g => g.isRequired);
        const checkedMandatoryGates = mandatoryGates.filter(g => g.checked);
        const isAllMandatoryCleared = mandatoryGates.length === 0 || checkedMandatoryGates.length === mandatoryGates.length;
        const canLaunch = Boolean(poNumber.trim()) && Boolean(projectStartDate) && Boolean(projectEndDate) && isAllMandatoryCleared;

        return (
          <div className="modal-backdrop" onClick={() => setIsKickoffModalOpen(false)}>
            <div className="modal-card" style={{ width: '100%', maxWidth: '720px', maxHeight: '92vh', overflowY: 'auto', overflowX: 'hidden' }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Rocket size={18} color="#059669" />
                    <h3 style={{ margin: 0 }}>Customer PO Verification & Kickoff Gate</h3>
                  </div>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Quotation <strong>{selectedQuoteForKickoff.quotationNumber}</strong> • {selectedQuoteForKickoff.customerName}
                  </span>
                </div>
              </div>

              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Baseline Comparison Card */}
                <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(15,23,42,0.06)' }}>
                  <div style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.04em' }}>
                    Commercial Baseline Comparison
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', fontSize: '12px' }}>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Quoted Subtotal: </span>
                      <strong style={{ fontFamily: 'var(--font-family-number)' }}>₹{(selectedQuoteForKickoff.subtotal / 100000).toFixed(2)} Lakh</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Quoted +18% GST: </span>
                      <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-family-number)' }}>₹{(selectedQuoteForKickoff.totalAmount / 100000).toFixed(2)} Lakh</strong>
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Quoted Terms: </span>
                      <span style={{ fontWeight: 500 }}>{selectedQuoteForKickoff.paymentTerms}</span>
                    </div>
                  </div>
                </div>

                {/* PO Ingestion & Schedule Inputs */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Client PO Number *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. PO/TATA/PUNE/2026/992"
                      value={poNumber}
                      onChange={e => setPoNumber(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Client PO Date *</label>
                    <CrmDatePicker
                      required
                      align="end"
                      aria-label="Client PO Date"
                      value={poDate}
                      onChange={setPoDate}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Client PO Value (₹ incl. GST) *</label>
                    <input
                      type="number"
                      className="form-input"
                      value={orderValue}
                      onChange={e => setOrderValue(Number(e.target.value))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Delivery Timeline (Weeks)</label>
                    <input
                      type="number"
                      min={1}
                      max={104}
                      className="form-input"
                      value={targetWeeks}
                      onChange={e => handleWeeksChange(Number(e.target.value))}
                    />
                  </div>

                  {/* Project Start Date & Project End Date with Smart Auto-Sync */}
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="form-label">Project Start Date *</label>
                      <span style={{ fontSize: '10px', color: '#059669', fontWeight: 600 }}>Kickoff Day</span>
                    </div>
                    <CrmDatePicker
                      required
                      aria-label="Project Start Date"
                      value={projectStartDate}
                      onChange={handleStartDateChange}
                    />
                  </div>
                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="form-label">Project End Date (Target Handover) *</label>
                      <span style={{ fontSize: '10px', color: '#2563eb', fontWeight: 600 }}>
                        {targetWeeks} wks ({targetWeeks * 7} days)
                      </span>
                    </div>
                    <CrmDatePicker
                      required
                      align="end"
                      aria-label="Project End Date"
                      value={projectEndDate}
                      onChange={handleEndDateChange}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Client PO Payment Terms *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={poPaymentTerms}
                      onChange={e => setPoPaymentTerms(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Assigned Project Lead *</label>
                    <select
                      className="form-select"
                      value={kickoffProjectOwner}
                      onChange={e => setKickoffProjectOwner(e.target.value)}
                    >
                      <option value="Kavita Menon (Heavy Fabrication Lead)">Kavita Menon (Heavy Fabrication Lead)</option>
                      <option value="Naresh G. (Chief Civil Engg)">Naresh G. (Chief Civil Engg)</option>
                      <option value="Deepak Varma (Machinist Lead)">Deepak Varma (Machinist Lead)</option>
                      <option value="Raghavan S. (Shop Lead)">Raghavan S. (Shop Lead)</option>
                      <option value="Andrew Forbat (Director)">Andrew Forbat (Director)</option>
                    </select>
                  </div>
                </div>

                {/* Dynamic Discrepancy Warnings */}
                {Math.abs(orderValue - selectedQuoteForKickoff.totalAmount) > 100 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#fef2f2', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(239,68,68,0.2)' }}>
                    <AlertTriangle size={16} color="#dc2626" />
                    <span style={{ fontSize: '11px', color: '#991b1b', fontWeight: 500 }}>
                      Rate Variance: Customer PO is {orderValue < selectedQuoteForKickoff.totalAmount ? 'lower by' : 'higher by'} ₹{Math.abs(orderValue - selectedQuoteForKickoff.totalAmount).toLocaleString()} compared to approved quote.
                    </span>
                  </div>
                )}

                {/* =========================================================================
                    PROJECT BUDGETING & STAGE-WISE ALLOCATION STRATEGY
                   ========================================================================= */}
                <div style={{
                  background: '#ffffff',
                  padding: '16px 18px',
                  borderRadius: '12px',
                  border: '1.5px solid #cbd5e1',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px'
                }}>
                  {/* Header & Mode Switcher */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#059669' }}></span>
                        <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                          Project Budget Setup
                        </h4>
                        <span style={{ fontSize: '10.5px', background: '#dcfce7', color: '#166534', padding: '1px 7px', borderRadius: '6px', fontWeight: 700 }}>
                          Cost Limit
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                        Keep one total spending limit for the whole job (recommended), or split limits by stage.
                      </div>
                    </div>

                    {/* Mode Toggle Pills */}
                    <div style={{
                      display: 'flex',
                      background: '#f1f5f9',
                      padding: '3px',
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0'
                    }}>
                      <button
                        type="button"
                        onClick={() => setKickoffBudgetingMode('Whole Project')}
                        style={{
                          background: kickoffBudgetingMode === 'Whole Project' ? '#5e2004' : 'transparent',
                          color: kickoffBudgetingMode === 'Whole Project' ? '#fda204' : '#64748b',
                          border: 'none',
                          padding: '5px 12px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <PieChart size={12} />
                        <span>Total Budget (Recommended)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setKickoffBudgetingMode('Stage-Wise')}
                        style={{
                          background: kickoffBudgetingMode === 'Stage-Wise' ? '#5e2004' : 'transparent',
                          color: kickoffBudgetingMode === 'Stage-Wise' ? '#fda204' : '#64748b',
                          border: 'none',
                          padding: '5px 12px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Layers size={12} />
                        <span>Split by Stage</span>
                      </button>
                    </div>
                  </div>

                  {/* Top Row: Total Approved Project Budget & Margin Safeguard */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0'
                  }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="form-label" style={{ marginBottom: '4px', fontSize: '11px' }}>
                          Approved Project Budget (Cost Cap) *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const b = Math.round(selectedQuoteForKickoff.subtotal * 0.82);
                            setKickoffTotalBudget(b);
                            const updated = generateDefaultStages(selectedQuoteForKickoff.vertical, undefined, false, [], b);
                            setKickoffStages(updated);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#059669',
                            fontSize: '10px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: 0
                          }}
                          title="Reset to company standard 82% subtotal baseline"
                        >
                          Reset 82% Baseline
                        </button>
                      </div>
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          className="form-input"
                          value={kickoffTotalBudget}
                          onChange={e => {
                            const val = Number(e.target.value);
                            setKickoffTotalBudget(val);
                          }}
                          style={{ fontWeight: 700, fontSize: '13px' }}
                        />
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '3px' }}>
                        ₹{(kickoffTotalBudget / 100000).toFixed(2)} Lakhs Approved
                      </div>
                    </div>

                    <div>
                      <span className="form-label" style={{ marginBottom: '4px', fontSize: '11px', display: 'block' }}>
                        Planned Gross Margin
                      </span>
                      <div style={{ fontSize: '17px', fontWeight: 800, color: orderValue - kickoffTotalBudget >= 0 ? '#16a34a' : '#dc2626', marginTop: '6px' }}>
                        ₹{((orderValue - kickoffTotalBudget) / 100000).toFixed(2)}L
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b', marginLeft: '6px' }}>
                          ({orderValue > 0 ? (((orderValue - kickoffTotalBudget) / orderValue) * 100).toFixed(1) : 0}%)
                        </span>
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '3px' }}>
                        Contract PO Value: ₹{(orderValue / 100000).toFixed(2)}L
                      </div>
                    </div>

                    <div>
                      <span className="form-label" style={{ marginBottom: '4px', fontSize: '11px', display: 'block' }}>
                        Budgeting Governance
                      </span>
                      <div style={{ fontSize: '12px', color: '#1e293b', fontWeight: 600, marginTop: '6px' }}>
                        {kickoffBudgetingMode === 'Stage-Wise' ? (
                          <span style={{ color: '#047857' }}>
                            ⚡ Phased Milestone Gates Active ({kickoffStages.length} Stages)
                          </span>
                        ) : (
                          <span style={{ color: '#0369a1' }}>
                            🏢 Lump-Sum Centralized Drawdown
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '3px' }}>
                        {kickoffBudgetingMode === 'Stage-Wise'
                          ? 'Each stage enforces its own cost cap before advancement.'
                          : 'Unified budget tracking across all stages.'}
                      </div>
                    </div>
                  </div>

                  {/* Stage-Wise Allocation Cards & Controls */}
                  {kickoffBudgetingMode === 'Stage-Wise' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155' }}>
                          Stage Budget Breakdown ({selectedQuoteForKickoff.vertical} SOP)
                        </span>
                        <button
                          type="button"
                          onClick={handleNormalizeStageBudgets}
                          style={{
                            background: '#f1f5f9',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: '#0f172a',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Reconcile stages so their sum equals the approved project budget exactly"
                        >
                          <Sliders size={11} />
                          <span>Re-balance to Target</span>
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {kickoffStages.map((stage, sIdx) => {
                          const currentAlloc = stage.budgetAllocated || 0;
                          const pct = kickoffTotalBudget > 0 ? ((currentAlloc / kickoffTotalBudget) * 100).toFixed(1) : '0';

                          return (
                            <div
                              key={stage.id || sIdx}
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '75px minmax(0, 1fr) 130px 55px',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                boxSizing: 'border-box'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  background: '#5e2004',
                                  color: '#fda204',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  whiteSpace: 'nowrap'
                                }}>
                                  Stage 0{sIdx + 1}
                                </span>
                              </div>

                              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    color: '#0f172a',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                  }}
                                  title={stage.title}
                                >
                                  {stage.title}
                                </div>
                                {stage.description && (
                                  <div
                                    style={{
                                      fontSize: '10.5px',
                                      color: '#64748b',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap'
                                    }}
                                    title={stage.description}
                                  >
                                    {stage.description}
                                  </div>
                                )}
                              </div>

                              <div style={{ width: '100%', minWidth: 0 }}>
                                <div style={{ position: 'relative', width: '100%' }}>
                                  <span style={{
                                    position: 'absolute',
                                    left: '8px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    fontSize: '11px',
                                    color: '#64748b',
                                    fontWeight: 700,
                                    pointerEvents: 'none',
                                    userSelect: 'none'
                                  }}>
                                    ₹
                                  </span>
                                  <input
                                    type="number"
                                    className="form-input"
                                    value={currentAlloc}
                                    onChange={e => handleStageBudgetChange(stage.id, Number(e.target.value))}
                                    style={{
                                      fontSize: '12px',
                                      padding: '4px 8px 4px 20px',
                                      height: '30px',
                                      fontWeight: 700,
                                      fontFamily: 'var(--font-family-number)',
                                      width: '100%',
                                      boxSizing: 'border-box',
                                      textAlign: 'right'
                                    }}
                                    min={0}
                                    step={1000}
                                  />
                                </div>
                              </div>

                              <div style={{ textAlign: 'right', display: 'flex', justifyContent: 'flex-end' }}>
                                <span style={{
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  color: '#047857',
                                  background: '#ecfdf5',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  border: '1px solid rgba(5, 150, 105, 0.2)',
                                  whiteSpace: 'nowrap',
                                  display: 'inline-block',
                                  minWidth: '40px',
                                  textAlign: 'center'
                                }}>
                                  {pct}%
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Live Reconciliation Summary Bar */}
                      {(() => {
                        const totalAllocated = kickoffStages.reduce((sum, s) => sum + (s.budgetAllocated || 0), 0);
                        const diff = totalAllocated - kickoffTotalBudget;
                        const isBalanced = Math.abs(diff) < 1;

                        return (
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: isBalanced ? '#ecfdf5' : '#fffbeb',
                            border: `1px solid ${isBalanced ? '#a7f3d0' : '#fde68a'}`,
                            marginTop: '2px'
                          }}>
                            <div style={{ fontSize: '11.5px', color: isBalanced ? '#065f46' : '#92400e', fontWeight: 600 }}>
                              Total Allocated: <strong>₹{(totalAllocated / 100000).toFixed(2)}L</strong> of <strong>₹{(kickoffTotalBudget / 100000).toFixed(2)}L</strong> Target
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {isBalanced ? (
                                <span style={{ fontSize: '11px', fontWeight: 700, color: '#047857' }}>
                                  ✓ Exact Match (100% Balanced)
                                </span>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#b45309' }}>
                                    Variance: {diff > 0 ? `+₹${diff.toLocaleString()}` : `-₹${Math.abs(diff).toLocaleString()}`}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={handleNormalizeStageBudgets}
                                    style={{
                                      background: '#d97706',
                                      color: '#ffffff',
                                      border: 'none',
                                      padding: '2px 6px',
                                      borderRadius: '4px',
                                      fontSize: '10px',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    Auto-Fix
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Whole Project Mode Info */}
                  {kickoffBudgetingMode === 'Whole Project' && (
                    <div style={{
                      padding: '12px 14px',
                      borderRadius: '8px',
                      background: 'rgba(59, 130, 246, 0.05)',
                      border: '1px solid rgba(59, 130, 246, 0.2)',
                      fontSize: '11.5px',
                      color: '#1e3a8a',
                      lineHeight: '1.45',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px'
                    }}>
                      <span style={{ fontSize: '14px', lineHeight: 1 }}>🏢</span>
                      <div>
                        <strong>Default Whole Project Cap Active:</strong> A single commercial ceiling of <strong>₹{(kickoffTotalBudget / 100000).toFixed(2)} Lakhs</strong> applies across all phases.
                        <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                          Standard milestone stages are pre-configured in the background. After kickoff, you can flexibly tune or transition this budget into stage-by-stage caps anytime in the <strong>Project Page</strong>.
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Grouped & Editable Mandatory Production Kickoff Gates */}
                <div style={{
                  background: '#f8fafc',
                  padding: '14px',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  {/* Top Header & Status */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>
                        Pre-Start Checklist
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                        Tick off each required item before releasing the job to the workshop
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {isAllMandatoryCleared ? (
                        <span style={{
                          background: '#ecfdf5',
                          color: '#047857',
                          border: '1px solid #a7f3d0',
                          padding: '3px 10px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          <CheckCircle2 size={12} color="#059669" />
                          <span>All {mandatoryGates.length} Mandatory Cleared</span>
                        </span>
                      ) : (
                        <span style={{
                          background: '#fffbeb',
                          color: '#b45309',
                          border: '1px solid #fde68a',
                          padding: '3px 10px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}>
                          <AlertTriangle size={12} color="#d97706" />
                          <span>{checkedMandatoryGates.length}/{mandatoryGates.length} Mandatory Cleared</span>
                        </span>
                      )}

                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                        onClick={() => setIsAddingGroup(true)}
                        title="Add a new custom gate category/group"
                      >
                        <Plus size={12} />
                        <span>Add Group</span>
                      </button>

                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', color: '#64748b' }}
                        onClick={handleResetGateGroups}
                        title="Reset to company standard defaults"
                      >
                        <RotateCcw size={12} />
                        <span>Defaults</span>
                      </button>
                    </div>
                  </div>

                  {/* Add Group Inline Form */}
                  {isAddingGroup && (
                    <div style={{
                      background: '#ffffff',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid #94a3b8',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Enter new Group Name (e.g. Quality & NDT Inspection)"
                        value={newGroupName}
                        autoFocus
                        onChange={e => setNewGroupName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleAddNewGroup();
                          if (e.key === 'Escape') setIsAddingGroup(false);
                        }}
                        style={{ height: '32px', fontSize: '12px' }}
                      />
                      <button className="btn-lime" style={{ padding: '4px 12px', fontSize: '11px' }} onClick={handleAddNewGroup}>
                        Add
                      </button>
                      <button className="btn-secondary" style={{ padding: '4px 10px', fontSize: '11px' }} onClick={() => setIsAddingGroup(false)}>
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Gate Groups List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {kickoffGateGroups.map((group) => {
                      const grpTotal = group.gates.length;
                      const grpChecked = group.gates.filter(g => g.checked).length;
                      const isEditingThisGroup = editingGroupId === group.id;

                      return (
                        <div
                          key={group.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: '10px',
                            border: '1px solid #e2e8f0',
                            overflow: 'hidden',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                          }}
                        >
                          {/* Group Header */}
                          <div style={{
                            background: '#f8fafc',
                            padding: '8px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid #e2e8f0'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: group.color || '#0284c7' }}></span>
                              {isEditingThisGroup ? (
                                <input
                                  type="text"
                                  autoFocus
                                  defaultValue={group.name}
                                  onBlur={e => handleUpdateGroupName(group.id, e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') handleUpdateGroupName(group.id, e.currentTarget.value);
                                    if (e.key === 'Escape') setEditingGroupId(null);
                                  }}
                                  style={{
                                    fontSize: '12px',
                                    fontWeight: 700,
                                    border: '1px solid #3b82f6',
                                    borderRadius: '4px',
                                    padding: '2px 6px',
                                    width: '260px'
                                  }}
                                />
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e293b' }}>
                                    {group.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingGroupId(group.id)}
                                    title="Rename group"
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                                  >
                                    <Edit2 size={11} />
                                  </button>
                                </div>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{
                                fontSize: '10.5px',
                                padding: '2px 7px',
                                borderRadius: '9999px',
                                background: grpChecked === grpTotal && grpTotal > 0 ? '#ecfdf5' : '#f1f5f9',
                                color: grpChecked === grpTotal && grpTotal > 0 ? '#047857' : '#64748b',
                                fontWeight: 600
                              }}>
                                {grpChecked}/{grpTotal} Verified
                              </span>

                              <button
                                type="button"
                                onClick={() => handleDeleteGroup(group.id)}
                                title="Delete this group"
                                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                              >
                                <Trash2 size={12} color="#94a3b8" />
                              </button>
                            </div>
                          </div>

                          {/* Group Gates Items */}
                          <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {group.gates.length === 0 ? (
                              <div style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic', padding: '4px 0' }}>
                                No gates in this group yet. Add one below.
                              </div>
                            ) : (
                              group.gates.map((gate) => {
                                const isEditingThisGate = editingGateId === gate.id;

                                return (
                                  <div
                                    key={gate.id}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '8px',
                                      padding: '5px 8px',
                                      borderRadius: '6px',
                                      background: gate.checked ? '#f0fdf4' : '#ffffff',
                                      border: gate.checked ? '1px solid #bbf7d0' : '1px solid #f1f5f9',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                                      <input
                                        type="checkbox"
                                        checked={gate.checked}
                                        onChange={() => handleToggleGate(group.id, gate.id)}
                                        style={{ accentColor: '#059669', width: '15px', height: '15px', cursor: 'pointer', flexShrink: 0 }}
                                      />

                                      {isEditingThisGate ? (
                                        <input
                                          type="text"
                                          autoFocus
                                          defaultValue={gate.label}
                                          onBlur={e => {
                                            handleUpdateGateLabel(group.id, gate.id, e.target.value);
                                            setEditingGateId(null);
                                          }}
                                          onKeyDown={e => {
                                            if (e.key === 'Enter') {
                                              handleUpdateGateLabel(group.id, gate.id, e.currentTarget.value);
                                              setEditingGateId(null);
                                            }
                                            if (e.key === 'Escape') setEditingGateId(null);
                                          }}
                                          style={{
                                            fontSize: '11.5px',
                                            border: '1px solid #3b82f6',
                                            borderRadius: '4px',
                                            padding: '2px 6px',
                                            width: '100%'
                                          }}
                                        />
                                      ) : (
                                        <span
                                          onClick={() => handleToggleGate(group.id, gate.id)}
                                          style={{
                                            fontSize: '11.5px',
                                            color: gate.checked ? '#0f172a' : '#475569',
                                            cursor: 'pointer',
                                            lineHeight: 1.35,
                                            userSelect: 'none'
                                          }}
                                          title="Click to check / uncheck"
                                        >
                                          {gate.label}
                                        </span>
                                      )}
                                    </div>

                                    {/* Action Buttons */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                      {!isEditingThisGate && (
                                        <button
                                          type="button"
                                          onClick={() => setEditingGateId(gate.id)}
                                          title="Edit gate text"
                                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                                        >
                                          <Edit2 size={11} />
                                        </button>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => handleToggleMandatory(group.id, gate.id)}
                                        title="Click to switch between Required and Optional"
                                        style={{
                                          fontSize: '9.5px',
                                          padding: '2px 6px',
                                          borderRadius: '4px',
                                          cursor: 'pointer',
                                          border: gate.isRequired ? '1px solid #fecaca' : '1px solid #e2e8f0',
                                          background: gate.isRequired ? '#fef2f2' : '#f8fafc',
                                          color: gate.isRequired ? '#b91c1c' : '#64748b',
                                          fontWeight: 600
                                        }}
                                      >
                                        {gate.isRequired ? 'Required' : 'Optional'}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteGate(group.id, gate.id)}
                                        title="Delete gate item"
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#94a3b8' }}
                                      >
                                        <Trash2 size={11} color="#94a3b8" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })
                            )}

                            {/* Add Gate Input Row */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                              <input
                                type="text"
                                className="form-input"
                                placeholder={`+ Add gate item to ${group.name}...`}
                                value={newGateLabelMap[group.id] || ''}
                                onChange={e => setNewGateLabelMap(prev => ({ ...prev, [group.id]: e.target.value }))}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') handleAddGate(group.id);
                                }}
                                style={{ height: '28px', fontSize: '11px', flex: 1 }}
                              />
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{ padding: '3px 8px', fontSize: '10.5px', height: '28px' }}
                                onClick={() => handleAddGate(group.id)}
                              >
                                <Plus size={11} />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {!isAllMandatoryCleared ? (
                    <span style={{ color: '#b91c1c', fontWeight: 500 }}>
                      ⚠️ Clear all mandatory gates to authorize project launch
                    </span>
                  ) : !poNumber.trim() ? (
                    <span style={{ color: '#d97706', fontWeight: 500 }}>
                      ⚠️ Enter Customer PO Number to proceed
                    </span>
                  ) : (
                    <span style={{ color: '#059669', fontWeight: 500 }}>
                      ✓ All pre-flight requirements verified & ready for launch
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button className="btn-secondary" onClick={() => setIsKickoffModalOpen(false)}>
                    Cancel
                  </button>
                  <button
                    className="btn-lime"
                    disabled={!canLaunch}
                    onClick={handleConfirmKickoff}
                    style={{ opacity: canLaunch ? 1 : 0.45, cursor: canLaunch ? 'pointer' : 'not-allowed' }}
                    title={!canLaunch ? 'Please provide PO # and clear all mandatory kickoff gates' : 'Launch Project'}
                  >
                    <Rocket size={14} />
                    <span>Authorize & Launch Project</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL 5: CREATE REVISION (Native <dialog>) */}
      <NativeModalDialog
        open={Boolean(isRevisionOpen && selectedQuoteForRev)}
        onClose={() => setIsRevisionOpen(false)}
        ariaLabelledBy="create-revision-modal-title"
        style={{ '--pdm-sub-width': '500px' } as React.CSSProperties}
      >
        {selectedQuoteForRev && (
          <>
            <div className="modal-header">
              <h3 id="create-revision-modal-title">Create Revision for {selectedQuoteForRev.quotationNumber}</h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close revision dialog"
                onClick={() => setIsRevisionOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="modal-body">
              <div className="explain-banner">
                <span>Creating Rev {selectedQuoteForRev.revisionNumber + 1}. The previous version stays saved in version history.</span>
              </div>

              <div className="form-group">
                <label htmlFor="sales-rev-note" className="form-label">Revision Reason / Change Note</label>
                <textarea
                  id="sales-rev-note"
                  className="form-textarea"
                  rows={3}
                  placeholder="e.g. Revised pricing by -₹50,000 following client negotiation on payment terms"
                  value={revNote}
                  onChange={e => setRevNote(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="sales-rev-adj" className="form-label">Price Adjustment (₹, positive or negative)</label>
                <input
                  id="sales-rev-adj"
                  type="number"
                  className="form-input"
                  value={revPriceAdjustment}
                  onChange={e => setRevPriceAdjustment(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsRevisionOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-lime" onClick={handleCreateRevision}>
                Publish Revision
              </button>
            </div>
          </>
        )}
      </NativeModalDialog>

      {/* Print PDF Quotation Modal */}
      <PrintQuotationModal
        quotation={selectedQuoteForPrint}
        isOpen={isPrintOpen}
        onClose={() => setIsPrintOpen(false)}
      />

      {/* End-to-End RFQ Extractor -> Editable Quotation -> Revision History -> Email/WhatsApp Share -> Customer PO Initiation */}
      <RfqUploadExtractorModal
        open={isRfqExtractorOpen}
        onClose={() => setIsRfqExtractorOpen(false)}
        onLeadSaved={(lead) => {
          refresh();
          showToast(`✓ Lead & RFQ saved for ${lead.companyName}.`, 'success');
        }}
        onSaveAndPrepareQuote={({ lead, extractedItems, paymentTerms }) => {
          refresh();
          setQuoteEditorState({
            open: true,
            mode: 'create',
            existingQuote: null,
            initialLead: lead,
            initialItems: extractedItems,
            initialPaymentTerms: paymentTerms,
          });
        }}
      />

      <EditableQuotationModal
        open={quoteEditorState.open}
        mode={quoteEditorState.mode}
        existingQuote={quoteEditorState.existingQuote}
        initialLead={quoteEditorState.initialLead}
        initialItems={quoteEditorState.initialItems}
        initialPaymentTerms={quoteEditorState.initialPaymentTerms}
        onClose={() => setQuoteEditorState(prev => ({ ...prev, open: false }))}
        onSaved={(savedQuote, openShareAfter) => {
          refresh();
          setViewMode('stages');
          setActiveTab('quotes');
          showToast(
            `✓ Quotation ${savedQuote.versionCode || savedQuote.quotationNumber} saved (${savedQuote.status}).`,
            'success'
          );
          if (openShareAfter) {
            setQuoteShareTarget(savedQuote);
          }
        }}
      />

      <QuotationRevisionHistoryModal
        open={Boolean(quoteHistoryTarget)}
        quotation={quoteHistoryTarget}
        onClose={() => setQuoteHistoryTarget(null)}
        onCreateRevision={(q) =>
          setQuoteEditorState({
            open: true,
            mode: 'revise',
            existingQuote: q,
          })
        }
        onPrintQuote={(q) => {
          setSelectedQuoteForPrint(q);
          setIsPrintOpen(true);
        }}
        onShareQuote={(q) => setQuoteShareTarget(q)}
      />

      <QuotationShareModal
        open={Boolean(quoteShareTarget)}
        quotation={quoteShareTarget}
        onClose={() => setQuoteShareTarget(null)}
        onShared={() => refresh()}
      />

      <CustomerPoInitiationModal
        open={Boolean(poInitQuote)}
        quotation={poInitQuote}
        onClose={() => setPoInitQuote(null)}
        onInitiated={(projectCode, navigateTo, subTab) => {
          refresh();
          setLaunchedProjectNotice({ projectCode, customerName: poInitQuote?.customerName || projectCode });
          if (navigateTo) {
            onNavigateToTab?.({ tab: navigateTo, subTab, projectCode });
          }
        }}
      />

      {/* MODAL 6: QUOTATION OUTCOME TRACKING (Native <dialog>) */}
      <NativeModalDialog
        open={Boolean(isOutcomeModalOpen && selectedQuoteForOutcome)}
        onClose={() => setIsOutcomeModalOpen(false)}
        ariaLabelledBy="outcome-modal-title"
        style={{ '--pdm-sub-width': '500px' } as React.CSSProperties}
      >
        {selectedQuoteForOutcome && (
          <>
            <div className="modal-header">
              <div>
                <h3 id="outcome-modal-title">Record Outcome: {selectedQuoteForOutcome.versionCode || selectedQuoteForOutcome.quotationNumber}</h3>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {selectedQuoteForOutcome.customerName} · {formatCompactInr(selectedQuoteForOutcome.totalAmount)}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close outcome dialog"
                onClick={() => setIsOutcomeModalOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <span className="form-label">Deal Outcome</span>
                <div style={{ display: 'flex', gap: '8px' }} role="group" aria-label="Choose deal outcome">
                  <button
                    type="button"
                    aria-pressed={outcomeStatus === 'Accepted'}
                    className={outcomeStatus === 'Accepted' ? 'btn-primary' : 'btn-secondary'}
                    style={{ flex: 1, padding: '8px', justifyContent: 'center' }}
                    onClick={() => {
                      setOutcomeStatus('Accepted');
                      setOutcomeReason('Superior technical engineering proposal & Bilz vibration isolation guarantee');
                    }}
                  >
                    <ThumbsUp size={13} aria-hidden="true" />
                    <span>Won / Accepted</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={outcomeStatus === 'Lost'}
                    className={outcomeStatus === 'Lost' ? 'btn-danger' : 'btn-secondary'}
                    style={{ flex: 1, padding: '8px', justifyContent: 'center' }}
                    onClick={() => {
                      setOutcomeStatus('Lost');
                      setOutcomeReason('Customer opted for competitor with lower quote');
                    }}
                  >
                    <ThumbsDown size={13} aria-hidden="true" />
                    <span>Lost / Shelved</span>
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="sales-outcome-preset" className="form-label">Reason &amp; Notes</label>
                <select
                  id="sales-outcome-preset"
                  className="form-select"
                  style={{ marginBottom: '6px' }}
                  value={outcomeReason}
                  onChange={e => setOutcomeReason(e.target.value)}
                >
                  {outcomeStatus === 'Accepted' ? (
                    <>
                      <option value="Superior technical engineering proposal & Bilz vibration isolation guarantee">
                        Superior technical engineering proposal &amp; Bilz vibration isolation guarantee
                      </option>
                      <option value="Turnkey capability (Civil + Heavy Machining + Shifting)">
                        Turnkey capability (Civil + Heavy Machining + Shifting)
                      </option>
                      <option value="Competitive commercial pricing with approved margin">
                        Competitive commercial pricing with approved margin
                      </option>
                    </>
                  ) : (
                    <>
                      <option value="Customer opted for competitor with lower quote">
                        Customer opted for competitor with lower quote
                      </option>
                      <option value="Client capital expenditure budget frozen / project shelved">
                        Client capital expenditure budget frozen / project shelved
                      </option>
                      <option value="Delivery lead-time too long for client shutdown window">
                        Delivery lead-time too long for client shutdown window
                      </option>
                    </>
                  )}
                </select>

                <textarea
                  aria-label="Outcome details and notes"
                  className="form-textarea"
                  rows={2}
                  value={outcomeReason}
                  onChange={e => setOutcomeReason(e.target.value)}
                  placeholder="Additional context or notes..."
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsOutcomeModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-lime" onClick={handleSaveOutcome}>
                {outcomeStatus === 'Accepted' ? 'Save & Open Customer PO Gate →' : 'Save Deal Outcome'}
              </button>
            </div>
          </>
        )}
      </NativeModalDialog>

      {/* Universal File & Lightbox Preview Modal */}
      <FilePreviewModal
        file={viewingFilePreview}
        onClose={() => setViewingFilePreview(null)}
      />
    </div>
  );
};
