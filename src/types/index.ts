// Ligent Machines CRM & ERP — Type Definitions

export type UserRole = 
  | 'Director'
  | 'Project Manager'
  | 'Shop Supervisor'
  | 'Procurement Officer'
  | 'Storekeeper'
  | 'Finance Lead'
  | 'Sales Lead'
  | 'Admin';

export type BusinessVertical = 
  | 'Civil Construction'
  | 'Machine Repair & Selling'
  | 'Fabrication'
  | 'Machine Shop';

export type BusinessScope = 'ALL' | BusinessVertical;

export interface BusinessUnit {
  id: string; // 'civil', 'machine-shop', 'fabrication', 'repair'
  name: BusinessVertical;
  code: string;
  tagline: string;
  color: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  headOfBusiness: string;
  activeEmployeeCount: number;
}

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  assignedBusiness: BusinessScope;
  email: string;
  avatar: string;
  designation: string;
}

// Sales & CRM
export interface LeadActivityLog {
  id: string;
  timestamp: string;
  user: string;
  text: string;
  type: 'note' | 'call' | 'stage' | 'quote' | 'po';
}

export interface Lead {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  vertical: BusinessVertical;
  estimatedValue: number;
  stage: 'New' | 'Contacted' | 'RFQ Received' | 'Quotation Sent' | 'Negotiation' | 'Won' | 'Lost';
  owner: string; // Primary Lead / Accountable Owner (maintains 100% backward compatibility)
  assignedTo?: string[]; // Collaborative multi-person assigned team (e.g. Sales Lead + Civil/CNC Engineer + Estimator)
  nextActionDate: string;
  notes: string;
  potentialDuplicate?: boolean;
  rfqNumber?: string;
  rfqTitle?: string;
  technicalScope?: string;
  targetDeliveryDate?: string;
  priority?: 'Critical' | 'High' | 'Medium' | 'Standard';
  leadSource?: string;
  drawingRef?: string;
  drawingData?: string;
  drawingSize?: string;
  drawingType?: string;
  location?: string;
  linkedQuotationId?: string;
  linkedQuotationNumber?: string;
  linkedPoNumber?: string;
  convertedProjectCode?: string;
  activityLogs?: LeadActivityLog[];
  customerGstin?: string;
  customerAddress?: string;
  rfqFileName?: string;
  rfqFileData?: string;
  rfqFileType?: string;
  extractedRfqSummary?: string;
  rfqLineItems?: QuotationLineItem[];
  missingInfoFlags?: string[];
  paymentTerms?: string;
}

export interface QuotationLineItem {
  id: string;
  itemCode?: string;
  description: string;
  specifications?: string;
  hsnSac?: string;
  uom: string;
  qty: number;
  unitCost: number;
  unitPrice: number;
  discountPercent?: number;
  totalCost: number;
  totalPrice: number;
  marginPercent: number;
  taxRate: number; // e.g. 18 for 18% GST
  costingNotes?: string;
}

export interface DocumentTermRow {
  term: string;
  condition: string;
}

export interface CommunicationLog {
  id: string;
  channel: 'Email' | 'WhatsApp';
  recipient: string;
  recipientContact: string;
  subject?: string;
  messagePreview: string;
  attachments: string[];
  quotationVersion: string;
  sentBy: string;
  sentAt: string;
  status: 'Sent' | 'Logged' | 'Follow-up Scheduled';
}

export interface Quotation {
  id: string;
  quotationNumber: string; // e.g. LGT-QT-2026-042
  baseQuotationNumber?: string; // e.g. LGT-QT-2026-042
  versionCode?: string; // e.g. LGT-QT-2026-042-R1
  parentQuotationId?: string;
  leadId?: string;
  projectTitle?: string;
  customerName: string;
  contactPerson: string;
  customerEmail?: string;
  customerPhone?: string;
  customerGstin?: string;
  customerAddress?: string;
  customerStateCode?: string;
  customerStateName?: string;
  vertical: BusinessVertical;
  revisionNumber: number; // 1, 2, 3
  isCurrent: boolean;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Sent' | 'Accepted' | 'Rejected' | 'Lost';
  date: string;
  validityDays: number;
  items: QuotationLineItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  totalCost: number;
  grossMarginPercent: number;
  discountPercent: number;
  paymentTerms: string;
  deliveryWeeks: number;
  deliveryBasis?: string;
  approvalReason?: string;
  requiresCommercialApproval: boolean;
  sentAt?: string;
  changeNote?: string;
  rfqNumber?: string;
  rfqDate?: string;
  rfqFileName?: string;
  rfqSpecifications?: string;
  termsAndConditions?: string;
  termsList?: DocumentTermRow[];
  exclusions?: string;
  internalCostingNotes?: string;
  costingVerified?: boolean;
  communications?: CommunicationLog[];
  linkedPoId?: string;
  linkedPoNumber?: string;
}

export interface KickoffGateItem {
  id: string;
  label: string;
  isRequired: boolean;
  checked: boolean;
}

export interface KickoffGateGroup {
  id: string;
  name: string;
  color?: string;
  gates: KickoffGateItem[];
}

export interface CustomerPOLineItem {
  id: string;
  lineNumber: number;
  description: string;
  specifications?: string;
  hsnSac?: string;
  uom: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  totalAmount: number;
  matchedQuoteItemId?: string;
  matchStatus: 'Matched' | 'Qty Changed' | 'Price Changed' | 'Modified' | 'Added in PO';
  varianceNote?: string;
}

export interface CustomerPO {
  id: string;
  poNumber: string; // e.g. PO-TATA-2026-992
  quotationId: string;
  quotationNumber: string;
  customerName: string;
  contactPerson?: string;
  customerGstin?: string;
  customerAddress?: string;
  vertical: BusinessVertical;
  orderValue: number;
  subtotal?: number;
  taxAmount?: number;
  poDate: string;
  deliveryDeadline: string;
  projectStartDate?: string;
  projectEndDate?: string;
  kickoffGates?: KickoffGateGroup[];
  paymentTerms: string;
  differenceFlags: string[];
  items?: CustomerPOLineItem[];
  extractedSummary?: string;
  status: 'Received' | 'Converted to Project' | 'Review Needed';
  convertedProjectCode?: string;
  convertedProjectId?: string;
  leadId?: string;
  advanceAmountPaid?: number;
  poFileRef?: string;
  poFileData?: string;
  poFileType?: string;
}

export interface PurchaseRequisition {
  id: string;
  prNumber: string; // e.g. PR-2026-081
  projectCode: string;
  requester: string;
  itemName: string;
  qtyRequired: number;
  uom: string;
  dateRequired: string;
  status: 'Draft' | 'Yard Stock Reserved' | 'PO Issued' | 'Fulfilled';
  stockAvailability: {
    availableInYard: number;
    deficitQty: number;
    yardLocation: string;
  };
  linkedPoNumber?: string;
  notes?: string;
}


// Project Execution
export interface ProjectMilestone {
  id: string;
  projectId: string;
  poLineItemId?: string;
  title: string;
  department?: string;
  responsiblePerson?: string;
  startDate?: string;
  targetDate: string;
  completedDate?: string;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Delayed';
  priority?: 'Critical' | 'High' | 'Medium' | 'Low';
  targetBudget?: number;
  dependsOnMilestoneIds?: string[];
  signoffRequired: boolean;
  signoffBy?: string;
  progressPercent?: number;
}

export interface DailyProgressLog {
  id: string;
  date: string;
  updatedBy: string;
  status: 'Not Started' | 'In Progress' | 'Blocked' | 'Under Review' | 'Completed' | 'Cancelled';
  progressPercent: number;
  workCompleted: string;
  delayDays?: number;
  delayReason?: string;
  remarks?: string;
  documents?: TaskProofAttachment[];
}

export interface ProjectTask {
  id: string;
  projectId: string;
  poLineItemId?: string;
  milestoneId: string;
  title: string;
  description?: string;
  department?: string;
  owner: string;
  assignees?: string[];
  status: 'Not Started' | 'In Progress' | 'Blocked' | 'Under Review' | 'Completed' | 'Cancelled';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  startDate: string;
  dueDate: string;
  durationDays?: number;
  dependsOnTaskIds?: string[];
  targetBudget?: number;
  actualCost?: number;
  committedCost?: number;
  actualCompletedDate?: string;
  completedAt?: string;
  completedBy?: string;
  blockerReason?: string;
  remarks?: string;
  evidenceUrls?: string[];
  progressPercent: number;
  proofRequired?: boolean;
  proofAttachments?: TaskProofAttachment[];
  dailyLogs?: DailyProgressLog[];
}

export interface PreProjectChecklistItem {
  id: string;
  category: string;
  title: string;
  description?: string;
  isRequired: boolean;
  requiresDocument: boolean;
  responsiblePerson: string;
  dueDate?: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  completedAt?: string;
  completedBy?: string;
  remarks?: string;
  documents: TaskProofAttachment[];
}

export interface ProjectPOLineItem {
  id: string;
  poLineItemId?: string;
  lineNumber: number;
  description: string;
  specifications?: string;
  uom: string;
  qty: number;
  contractRate: number;
  contractTotal: number;
  targetBudget: number;
  department: string;
  responsiblePerson: string;
  startDate: string;
  targetCompletionDate: string;
  actualCompletionDate?: string;
  executionNotes?: string;
  actualCost: number;
  committedCost: number;
  progressPercent: number;
}

export interface PlanChangeRequest {
  id: string;
  projectId: string;
  projectCode: string;
  requestedBy: string;
  requestedAt: string;
  impactType: 'Budget' | 'Timeline' | 'Scope' | 'Assignment';
  summary: string;
  previousValueSummary: string;
  proposedValueSummary: string;
  reason: string;
  proposedPatch: {
    budgetApproved?: number;
    targetDate?: string;
    poLineItemId?: string;
    poLineItemBudget?: number;
    poLineItemTargetDate?: string;
    taskId?: string;
    taskDueDate?: string;
    taskBudget?: number;
  };
  status: 'Pending' | 'Approved' | 'Rejected';
  approvalId: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewComment?: string;
}

export interface TaskProofAttachment {
  id: string;
  name: string;
  url?: string;
  type: 'image' | 'document' | 'report';
  uploadedAt: string;
  uploadedBy: string;
  size?: string;
  fileData?: string;
}

export interface ProjectStageTask {
  id: string;
  title: string;
  group?: string; // Logical group e.g. 'Quality Check', 'Assembly & Fitment', 'Documentation'
  assignedTo: string; // Primary assignee
  assignees?: string[]; // Multiple assignees for squad execution
  startDate?: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  completed: boolean;
  completedBy?: string;
  completedAt?: string;
  proofRequired?: boolean; // When true, completion requires at least 1 photo/document proof
  proofAttachments?: TaskProofAttachment[];
  notes?: string;
}

export interface StageBudgetBreakdown {
  rawMaterials: number;
  machiningSubcontract: number;
  directLabor: number;
  consumablesAndRentals: number;
  qualityAndTesting: number;
  contingency: number;
}

export interface ProjectStage {
  id: string;
  title: string;
  description?: string;
  order: number;
  status: 'Pending' | 'In Progress' | 'Completed';
  completedAt?: string;
  completedBy?: string;
  taskGroups?: string[];
  tasks: ProjectStageTask[];
  // Phased Stage Budgeting Fields
  budgetAllocated?: number; // Target budget allocated to this stage (e.g. ₹15,00,000)
  actualCost?: number; // Actual incurred cost charged specifically to this stage
  committedCost?: number; // Open PO commitments charged to this stage
  categoryBreakdown?: Partial<StageBudgetBreakdown>;
  budgetNotes?: string;
}

export interface VerticalStageTemplateDef {
  id: string;
  title: string;
  description: string;
  budgetWeight?: number; // relative weight or percentage (e.g. 20 for 20%)
  taskGroups: string[];
  tasks: {
    title: string;
    group: string;
    assigneeRole?: string; // 'Lead Engineer' | 'Quality Inspector' | 'Assembly Tech'
    proofRequired?: boolean;
    durationDays?: number;
  }[];
}

export interface StageCostAnalyticsItem {
  stageId: string;
  order: number;
  title: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  budgetAllocated: number;
  actualCost: number;
  committedCost: number;
  variance: number; // budgetAllocated - actualCost (positive = saved, negative = over)
  savings: number; // max(0, variance)
  overrun: number; // max(0, -variance)
  burnPercent: number; // (actual / budget) * 100
  savingsPercent: number; // (savings / budget) * 100
  overrunPercent: number; // (overrun / budget) * 100
  shareOfTotalSpend: number; // (actual / totalActual) * 100
  isTopSaver: boolean;
  isHeaviestSpend: boolean;
  isOverBudget: boolean;
}

export interface StageCostAnalyticsSummary {
  stages: StageCostAnalyticsItem[];
  totalBudget: number;
  totalActual: number;
  totalSavings: number;
  totalOverrun: number;
  netVariance: number;
  topSaverStage: StageCostAnalyticsItem | null;
  heaviestSpendStage: StageCostAnalyticsItem | null;
  worstOverrunStage: StageCostAnalyticsItem | null;
  overrunCount: number;
  underBudgetCount: number;
  onTrackCount: number;
}

export interface Project {
  id: string;
  code: string; // e.g. LGT-FAB-2026-018
  name: string;
  vertical: BusinessVertical;
  customerName: string;
  poNumber: string;
  poValue?: number; // Customer PO value (e.g. ₹10 Lakh)
  owner: string;
  status: 'Planning' | 'Active' | 'At Risk' | 'Under Review' | 'Completed' | 'Closed';
  startDate: string;
  targetDate: string;
  budgetApproved: number; // Baseline / Total budget approved
  budgetingMode?: 'Whole Project' | 'Stage-Wise'; // Budgeting methodology chosen at kickoff
  categoryBudgetCap?: Partial<StageBudgetBreakdown>; // Optional category-wise split
  contingencyBuffer?: number; // Dedicated reserve buffer
  expenseLimit?: number; // Director-mandated expense cap/target (e.g. ₹8 Lakh)
  incentivePercentage?: number; // Director-mandated incentive share % on savings (e.g. 20%)
  incentiveStatus?: 'Draft' | 'Eligible' | 'Claimed' | 'Director Approved' | 'Disbursed' | 'Forfeited';
  incentiveDisbursedAmount?: number;
  incentiveApprovedBy?: string;
  incentiveApprovalDate?: string;
  incentiveDistribution?: IncentiveDistributionItem[];
  actualCost: number;
  committedCost: number;
  forecastCost: number;
  progressPercent: number;
  currentMilestone: string;
  mainBlocker?: string;
  teamMembers: string[];
  kickoffGates?: KickoffGateGroup[];
  kickoffCompletedAt?: string;
  kickoffCompletedBy?: string;
  stages?: ProjectStage[];
  quotationId?: string;
  quotationNumber?: string;
  customerPoId?: string;
  planApprovalStatus?: 'Draft Planning' | 'Pending Director Approval' | 'Approved' | 'Changes Requested' | 'Revision Pending Approval';
  planSubmittedAt?: string;
  planSubmittedBy?: string;
  planApprovedAt?: string;
  planApprovedBy?: string;
  planApprovalComment?: string;
  planningLinked?: boolean;
  financeLinked?: boolean;
  preProjectChecklist?: PreProjectChecklistItem[];
  poLineItems?: ProjectPOLineItem[];
  milestones?: ProjectMilestone[];
  planTasks?: ProjectTask[];
  planChangeRequests?: PlanChangeRequest[];
  closureRecord?: ProjectClosureRecord;
}

export interface ProjectNote {
  id: string;
  projectId: string;
  projectCode: string;
  author: string;
  authorRole: string;
  category: 'Site Progress' | 'Engineering Remark' | 'Client Discussion' | 'Quality & Inspection' | 'General';
  content: string;
  timestamp: string;
  attachmentName?: string;
  attachmentUrl?: string;
  attachmentType?: 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other';
  attachmentSize?: string;
  attachmentData?: string;
}

// Inventory & Procurement
export interface InventoryItem {
  id: string;
  code: string; // e.g. MAT-STL-002
  name: string;
  vertical?: BusinessVertical;
  category: 'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical';
  uom: string; // Nos, Kg, Meters, Sets
  onHand: number;
  reserved: number;
  available: number;
  minThreshold: number;
  reorderQty: number;
  unitCost: number;
  warehouseLocation: string; // e.g. Peenya Yard - Bay A, Rack 2
}

export interface StockMovement {
  id: string;
  timestamp: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  movementType: 'Receipt (GRN)' | 'Reservation' | 'Issue to Project' | 'Transfer' | 'Return' | 'Adjustment';
  qty: number;
  uom: string;
  projectCode: string;
  referenceNo: string;
  user: string;
  remarks: string;
}

export interface PurchaseRequest {
  id: string;
  requestNumber: string; // PR-2026-081
  projectId: string;
  projectCode: string;
  itemName: string;
  itemId: string;
  qty: number;
  uom: string;
  needByDate: string;
  purpose: string;
  stockCheck: {
    inStock: boolean;
    availableQty: number;
    location: string;
    suggestedAction: 'Reserve existing stock' | 'Send to procurement';
  };
  status: 'Draft' | 'Stock Reserved' | 'Pending Purchase Approval' | 'PO Issued' | 'Rejected';
  requester: string;
}

export interface SupplierQuote {
  supplierName: string;
  unitPrice: number;
  totalPrice: number;
  deliveryDays: number;
  paymentTerms: string;
  warranty: string;
  isRecommended?: boolean;
}

export interface PurchaseProofAttachment {
  name: string;
  size: string;
  type: 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other';
  dataUrl?: string;
  uploadedAt: string;
  uploadedBy: string;
  notes?: string;
}

export interface PurchaseOrderLineItem {
  itemId: string;
  itemName: string;
  specifications?: string;
  hsnSac?: string;
  uom?: string;
  qty: number;
  unitPrice: number;
  discountPercent?: number;
  taxRate?: number;
  taxAmount?: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string; // e.g. LGT-SPO-2026-112 or 0015
  supplierName: string;
  vendorCode?: string;
  vendorAddress?: string;
  vendorGstin?: string;
  vendorPan?: string;
  vendorStateCode?: string;
  vendorStateName?: string;
  deliveryAddress?: string;
  refNo?: string;
  refDate?: string;
  kindAttn?: string;
  paymentTerms?: string;
  validity?: string;
  transport?: string;
  projectId: string;
  projectCode: string;
  stageId?: string; // Target milestone stage
  stageTitle?: string;
  vertical?: BusinessVertical;
  linkedPrNumber?: string;
  subtotal?: number;
  discountTotal?: number;
  taxAmount?: number;
  totalAmount: number;
  status: 'Draft' | 'Locked: Overrun' | 'Pending Approval' | 'Approved' | 'Issued' | 'Completed';
  issueDate: string;
  expectedDelivery: string;
  items: PurchaseOrderLineItem[];
  termsList?: DocumentTermRow[];
  specialInstruction?: string;
  rejections?: string;
  jurisdiction?: string;
  budgetCheck: {
    approvedBudget: number;
    currentSpentAndCommitted: number;
    resultingUtilization: number;
    isOverBudget: boolean;
    overrideApprovedBy?: string;
  };
  proofAttachment?: PurchaseProofAttachment;
}

export interface GoodsReceiptNote {
  id: string;
  grnNumber: string; // GRN-2026-094
  poNumber: string;
  supplierName: string;
  challanNumber: string;
  receiptDate: string;
  receivedBy: string;
  warehouseLocation: string;
  items: {
    itemName: string;
    orderedQty: number;
    receivedQty: number;
    acceptedQty: number;
    rejectedQty: number;
    discrepancyNote?: string;
  }[];
}

export interface ProjectExpense {
  id: string;
  expenseNumber: string; // EXP-2026-081
  projectId: string;
  projectCode: string;
  stageId?: string; // Target milestone stage
  stageTitle?: string;
  vertical?: BusinessVertical;
  category: 'Crane & Rigging Rental' | 'Fuel & Diesel' | 'Welding Gas & Consumables' | 'Site Travel & Food' | 'Emergency Hardware' | 'Civil Grouting';
  amount: number;
  vendorName: string;
  billNumber: string;
  date: string;
  receiptUrl?: string;
  receiptData?: string;
  receiptSize?: string;
  receiptType?: string;
  approvedBy: string;
  notes: string;
}

// Finance & Billing
export interface InvoiceLineItem {
  id: string;
  poLineItemId?: string;
  description: string;
  hsnSac: string;
  uom: string;
  qty: number;
  rate: number;
  discountPercent?: number;
  taxRate: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
}

export interface CustomerPaymentRecord {
  id: string;
  paymentDate: string;
  amount: number;
  paymentMode: 'NEFT' | 'RTGS' | 'UPI' | 'Cheque' | 'Card' | 'Bank Transfer';
  transactionRef: string;
  tdsDeducted?: number;
  recordedBy: string;
  notes?: string;
}

export interface CustomerInvoice {
  id: string;
  invoiceNumber: string; // LGT-INV-2026-061 or LM-0100/26-27
  invoiceType?: 'Proforma Invoice' | 'Tax Invoice' | 'Final Invoice';
  copyLabel?: 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER';
  projectId: string;
  projectCode: string;
  poNumber?: string;
  poDate?: string;
  vertical?: BusinessVertical;
  customerName: string;
  customerGstin?: string;
  customerPan?: string;
  customerRegType?: 'Registered' | 'Unregistered' | 'Composition' | 'SEZ';
  customerAddress?: string;
  customerStateCode?: string;
  customerStateName?: string;
  consigneeName?: string;
  consigneeAddress?: string;
  consigneeGstin?: string;
  consigneePan?: string;
  consigneeRegType?: 'Registered' | 'Unregistered' | 'Composition' | 'SEZ';
  consigneeStateCode?: string;
  consigneeStateName?: string;
  deliveryDetails?: string;
  kindAttn?: string;
  issuedTimestamp?: string;
  paymentTerms?: string;
  milestoneTitle: string;
  lineItems?: InvoiceLineItem[];
  adjustmentsAmount?: number;
  adjustmentNote?: string;
  convertedFromPiId?: string;
  convertedFromPiNumber?: string;
  convertedToTaxInvId?: string;
  convertedToTaxInvNumber?: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  issueDate: string;
  dueDate: string;
  status: 'Draft' | 'Sent' | 'Partially Paid' | 'Paid' | 'Overdue' | 'Converted';
  amountPaid: number;
  balanceDue: number;
  paymentHistory?: CustomerPaymentRecord[];
  // Factory Gate Delivery Challan (DC) Linkage
  challanNo?: string;
  challanDate?: string;
  // Statutory E-Invoice & E-Way Bill Fields (Rule 48(4) & Rule 138)
  irn?: string;
  irnStatus?: 'Not Generated' | 'Generated' | 'Cancelled' | 'Failed';
  ackNo?: string;
  ackDate?: string;
  signedQrCode?: string;
  ewbNumber?: string;
  ewbStatus?: 'Active' | 'Cancelled' | 'Expired';
  ewbValidUpto?: string;
  transporterId?: string;
  transporterName?: string;
  vehicleNumber?: string;
  dispatchFrom?: string;
  dispatchTo?: string;
  hsnCode?: string;
  distanceKm?: number;
  generatedVia?: EInvoiceApiProvider;
}

export type EInvoiceApiProvider = 
  | 'simulation'
  | 'nic_direct'
  | 'nic_sandbox'
  | 'cleartax'
  | 'masters_india'
  | 'sandbox_co';

export interface EInvoiceApiConfig {
  provider: EInvoiceApiProvider;
  environment: 'sandbox' | 'production';
  gstin: string;
  clientId: string;
  clientSecret: string;
  username: string;
  authKey?: string;
  isActive: boolean;
  autoGenerateEwayBill: boolean;
  defaultDistanceKm: number;
  defaultTransporterId: string;
  defaultTransporterName: string;
  autoSendWhatsappPdf: boolean;
  plantAddress?: string;
}

export interface EWayBillRecord {
  id: string;
  ewbNumber: string; // 12-digit statutory e-way bill number
  ewbDate: string;
  validUpto: string;
  invoiceId: string;
  invoiceNumber: string;
  irn?: string;
  projectCode: string;
  customerName: string;
  customerGstin: string;
  supplierGstin: string;
  dispatchFromAddress: string;
  dispatchFromPincode: string;
  shipToAddress: string;
  shipToPincode: string;
  supplyType: 'Outward - Supply' | 'Outward - Job Work' | 'Inward - Purchase';
  subType: 'Supply' | 'Export' | 'Job Work' | 'Line Sales' | 'SKD/CKD';
  docType: 'Tax Invoice' | 'Delivery Challan' | 'Bill of Supply';
  hsnCode: string;
  itemDescription: string;
  totalInvoiceValue: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  transportMode: 'Road' | 'Rail' | 'Air' | 'Ship';
  vehicleType: 'Regular' | 'Over Dimensional Cargo (ODC)';
  vehicleNumber: string;
  transporterId: string;
  transporterName: string;
  transporterDocNo?: string;
  transporterDocDate?: string;
  distanceKm: number;
  status: 'ACTIVE' | 'CANCELLED' | 'EXPIRED';
  cancelReason?: string;
  cancelDate?: string;
  generatedVia: EInvoiceApiProvider;
}

// Approvals & Governance
export interface ApprovalRequest {
  id: string;
  type:
    | 'Discount & Margin'
    | 'Budget Overrun Lock'
    | 'High-Value PO'
    | 'Project Scope Change'
    | 'Material Allocation'
    | 'Project Purchase Request'
    | 'Cost-Saving Incentive Award'
    | 'Budget Cap Increase Request'
    | 'Project Plan Approval'
    | 'Plan Change Request'
    | 'Internal Purchase Request (IPR)';
  title: string;
  requester: string;
  department: string;
  projectCode?: string;
  amount: number;
  triggeredRule: string;
  details: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  timestamp: string;
  reviewedBy?: string;
  reviewComment?: string;
  metadata?: {
    type: 'allocation' | 'purchase' | 'incentive' | 'plan' | 'plan_change' | 'ipr' | 'scope_change' | 'quotation';
    projectId?: string;
    projectCode?: string;
    iprId?: string;
    iprNumber?: string;
    planChangeId?: string;
    scoId?: string;
    quotationId?: string;
    versionCode?: string;
    requiredApproverRole?: 'Project Manager' | 'Director';
    itemId?: string;
    itemCode?: string;
    itemName?: string;
    category?: string;
    partNo?: string;
    material?: string;
    qty?: number;
    uom?: string;
    rate?: number;
    gstNumber?: string;
    taxAmount?: number;
    totalCost?: number;
    supplierName?: string;
    purpose?: string;
    // Incentive award metadata
    poValue?: number;
    expenseLimit?: number;
    actualCost?: number;
    savingsAchieved?: number;
    incentivePercentage?: number;
    incentiveAmount?: number;
    retainedGain?: number;
    plantHead?: string;
    projectManager?: string;
  };
}

// Cost-Saving Gainsharing Ledger Record
export interface CostSavingIncentiveRecord {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  vertical: BusinessVertical;
  poNumber: string;
  poValue: number;
  expenseLimit: number;
  actualCost: number;
  savingsAchieved: number;
  incentivePercentage: number;
  incentiveAmount: number;
  retainedCompanyGain: number;
  status: 'Eligible' | 'Claimed' | 'Director Approved' | 'Disbursed';
  claimedBy: string;
  claimDate: string;
  approvedBy?: string;
  approvalDate?: string;
  disbursementVoucher?: string;
  distribution: IncentiveDistributionItem[];
}

export interface IncentiveDistributionItem {
  id?: string;
  role: string;
  name: string;
  sharePercent: number;
  amount: number;
}

export interface MaterialAllocationRecord {
  id: string;
  projectCode: string;
  itemId: string;
  itemCode: string; // Part No
  itemName: string;
  category: string;
  qty: number;
  uom: string;
  unitCost: number;
  totalCost: number;
  requester: string;
  approverRole: 'Plant Head' | 'Project Head';
  status: 'Pending Approval' | 'Approved & Issued' | 'Rejected';
  requestDate: string;
  approvalId: string;
  purpose: string;
}

export interface StandardizedPurchaseItem {
  id: string;
  projectCode: string;
  category: 'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical' | 'Hardware';
  material: string;
  partNo: string;
  qty: number;
  uom: string;
  rate: number;
  gstNumber: string;
  taxRate: number; // e.g. 18
  taxAmount: number;
  totalCost: number;
  supplierName: string;
  requester: string;
  status: 'Pending Plant Head Approval' | 'Approved' | 'Rejected';
  requestDate: string;
  approvalId: string;
  generatedPoNumber?: string;
  proofAttachment?: PurchaseProofAttachment;
}

// System Alerts
export type NotificationSubCategory =
  | 'project_kickoff'
  | 'milestone_completed'
  | 'budget_lock'
  | 'budget_warning'
  | 'budget_update'
  | 'purchase_request'
  | 'material_allocation'
  | 'commercial_approval'
  | 'po_issued'
  | 'incentive_claim'
  | 'scope_change'
  | 'invoice_overdue'
  | 'invoice_issued'
  | 'payment_received'
  | 'three_way_match'
  | 'grn_receipt'
  | 'site_blocker'
  | 'lead_assigned'
  | 'web_rfq'
  | 'plan_submitted'
  | 'plan_approved'
  | 'plan_change'
  | 'ipr_raised'
  | 'ipr_approved'
  | 'ipr_paid'
  | 'project_closed'
  | 'task_completed';

export interface AppNotification {
  id: string;
  type: 'budget' | 'approval' | 'blocker' | 'stock' | 'invoice' | 'milestone';
  title: string;
  message: string;
  urgency: 'info' | 'warning' | 'critical';
  timestamp: string;
  createdAt?: string;
  read: boolean;
  actionRoute?: string;
  recipientRole?: 'Director' | 'All';
  metadata?: {
    subCategory?: NotificationSubCategory;
    projectId?: string;
    projectCode?: string;
    projectName?: string;
    stageId?: string;
    stageTitle?: string;
    completedBy?: string;
    completedAt?: string;
    progressPercent?: number;
    vertical?: BusinessVertical | string;
    customerName?: string;
    amount?: number;
    poNumber?: string;
    invoiceNumber?: string;
    invoiceId?: string;
    quotationNumber?: string;
    quotationId?: string;
    leadId?: string;
    subTab?: string;
    requester?: string;
  };
}

// Master Data Directory (PRD FR-003)
export interface CustomerRecord {
  id: string;
  companyName: string;
  vertical: BusinessVertical;
  gstin: string;
  pan: string;
  regType?: 'Registered' | 'Unregistered' | 'Composition' | 'SEZ';
  stateCode?: string;
  stateName?: string;
  address: string;
  shippingAddress?: string;
  paymentTerms: string;
  contactPerson: string;
  phone: string;
  email: string;
  creditLimit: number;
}

export interface SupplierRecord {
  id: string;
  vendorCode?: string;
  vendorName: string;
  category: string;
  gstin: string;
  pan?: string;
  regType?: 'Registered' | 'Unregistered' | 'Composition';
  stateCode?: string;
  stateName?: string;
  address?: string;
  email?: string;
  paymentTerms?: string;
  msmeRegistration: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  leadTimeDays: number;
  rating: number; // 1-5
  contactPerson: string;
  phone: string;
}

// Kanban Tasks (PRD FR-012)
export interface KanbanTask {
  id: string;
  taskCode: string;
  projectCode: string;
  title: string;
  column: 'Not Started' | 'In Progress' | 'Blocked' | 'Completed';
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  owner: string;
  dueDate: string;
  predecessorTaskCode?: string;
  blockerNote?: string;
}

// Scope Change Orders (PRD FR-014)
export interface ScopeChangeOrder {
  id: string;
  scoNumber: string;
  projectCode: string;
  title: string;
  customerApprovalRef: string;
  costImpact: number;
  scheduleDaysImpact: number;
  submittedBy: string;
  status: 'Approved & Applied' | 'Pending Review' | 'Rejected';
  date: string;
}

// Engineering Document Vault (PRD FR-029)
export interface EngineeringDocument {
  id: string;
  docCode: string;
  projectCode: string;
  title: string;
  category: 'CAD Drawing' | 'Mill Test Certificate' | 'NDT Report' | 'FAT Certificate' | 'Customer Acceptance' | 'Inspection & Site Proof';
  revision: string;
  uploadedBy: string;
  date: string;
  fileSize: string;
  fileData?: string;
  fileType?: 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other';
  mimeType?: string;
}

// Machine Repair & Selling: Used / Rebuilt Machine Catalog Item
export interface MachineInventoryItem {
  id: string;
  name: string;
  category: 'Horizontal Boring Machine' | '5-Axis VMC' | 'Heavy CNC Lathe' | 'Gear Hobbing Machine' | 'Surface Grinder';
  year: number;
  origin: string;
  condition: 'Fully Rebuilt & Laser Calibrated' | 'Retrofit In-Progress' | 'Pre-Owned Checked';
  spindleDia?: string;
  tableSize?: string;
  travels?: string;
  controller: string; // e.g. Fanuc 0i-MF Plus, Siemens 828D
  laserAccuracy: string; // e.g. < 0.012mm deviation
  location: string;
  priceLakhs: number;
  image: string;
  availableForTrial: boolean;
}

// ============================================================================
// Executive Business Analytics & Intelligence Engine (The Business Owner's Goldmine)
// ============================================================================

export type AnalyticsTimeframe = '30d' | '90d' | 'fy' | 'all';

export interface ExecutiveKpis {
  totalInvoicedRevenue: number;
  revenueGrowthYoY: number; // e.g. 28.4
  netProfit: number;
  netMarginPercent: number;
  marginDeltaVsTarget: number; // e.g. +4.8%
  activePipelineValue: number;
  quoteWinRatePercent: number;
  averageDealSize: number;
  cashBalance: number;
  avgDsoDays: number; // Days Sales Outstanding
  dsoHealth: 'Excellent' | 'Good' | 'Attention' | 'Critical';
  totalCostSavingsAchieved?: number; // Total ₹ savings generated under Director budget limits
  totalIncentivesDisbursed?: number; // Total ₹ gainsharing bonuses paid out to engineering teams
  netRetainedSavings?: number; // Total extra net cash profit retained by the company
}

export interface TrajectoryPoint {
  periodLabel: string;
  actualRevenue: number; // in ₹ Lakhs
  forecastRevenue: number; // in ₹ Lakhs
  netProfit: number; // in ₹ Lakhs
  targetMargin: number; // %
}

export interface VerticalAnalytics {
  vertical: BusinessVertical;
  code: string;
  color: string;
  revenue: number;
  revenueSharePercent: number;
  totalCosts: number;
  netProfit: number;
  marginPercent: number;
  activeProjectsCount: number;
  onTimeDeliveryRate: number; // %
  rank: number;
  roiScore: number;
  status: 'Star Engine' | 'High Margin' | 'High Volume' | 'Needs Optimization';
}

export interface ClientPareto {
  customerName: string;
  vertical: BusinessVertical;
  totalRevenue: number;
  revenueSharePercent: number;
  grossMarginPercent: number;
  totalProjectsCount: number;
  paymentPunctualityScore: number; // %
  avgPaymentDays: number;
  outstandingAmount: number;
  isTopTier: boolean; // Top 20%
}

export interface MarginLeakage {
  totalDiscountGiven: number;
  discountErosionPercent: number;
  lowMarginQuotesCount: number;
  poBudgetBreachesCount: number;
  estimatedMoneyLost: number;
}

export interface ReceivablesAging {
  currentUnder30Days: number;
  aging31To60Days: number;
  overdue60PlusDays: number;
  totalReceivables: number;
  highRiskInvoices: {
    invoiceNumber: string;
    customerName: string;
    amount: number;
    daysOverdue: number;
    projectCode: string;
  }[];
}

export interface ConversionFunnelStage {
  stage: string;
  count: number;
  value: number;
  conversionRate: number;
}

export interface StrategicRecommendation {
  id: string;
  type: 'growth' | 'risk' | 'cashflow' | 'efficiency';
  impact: 'High' | 'Medium' | 'Critical';
  title: string;
  description: string;
  potentialGain: string;
  actionRoute: string;
  actionLabel: string;
}

export interface ExecutiveAnalyticsData {
  timeframe: AnalyticsTimeframe;
  scope: BusinessScope;
  kpis: ExecutiveKpis;
  trajectory: TrajectoryPoint[];
  verticals: VerticalAnalytics[];
  topClients: ClientPareto[];
  marginLeakage: MarginLeakage;
  receivablesAging: ReceivablesAging;
  funnel: ConversionFunnelStage[];
  dormantYardStockValue: number;
  dormantItemsCount: number;
  dormantItemsList?: Array<{ name: string; qtyLabel: string; location: string; value: number }>;
  topClientsSharePercent?: number;
  targetMargin?: number;
  recommendations: StrategicRecommendation[];
}

// Live System Settings & Governance Thresholds (PRD FR-035)
export interface SystemSettings {
  marginFloor: number;
  maxDiscountWithoutApproval: number;
  budgetWarningThreshold?: number;
  budgetLockThreshold: number;
  pmIprApprovalLimit?: number;
  qtnPrefix: string;
  poPrefix: string;
  projPrefix: string;
  piPrefix?: string;
  invPrefix?: string;
  iprPrefix?: string;
  invFySuffix?: string;
  companyName: string;
  companyGstin: string;
  companyPan: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  gstWefDate?: string;
  stateCode?: string;
  stateName?: string;
  jurisdiction?: string;
  bankName?: string;
  bankAccountName?: string;
  bankBranch?: string;
  bankAccountNumber?: string;
  bankAccountType?: string;
  bankIfsc?: string;
  defaultQuotationIntro?: string;
  defaultInvoiceDeclaration?: string;
}

// Structured Internal Purchase Request (IPR) & Multi-Level Budget Tracking
export type IprCategory = 'Material' | 'Consumables' | 'Services' | 'Manpower' | 'Other Project Expense';

export type IprStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Procured - Invoice Pending Verification'
  | 'Verified - Ready for Payment'
  | 'Paid';

export interface InternalPurchaseRequest {
  id: string;
  iprNumber: string; // e.g. LGT-IPR-2026-001
  projectId: string;
  projectCode: string;
  poLineItemId?: string;
  poLineItemTitle?: string;
  milestoneId?: string;
  milestoneTitle?: string;
  taskId?: string;
  taskTitle?: string;
  department: string;
  responsiblePerson: string;
  category: IprCategory;
  description: string;
  specifications?: string;
  qty: number;
  uom: string;
  estimatedRate: number;
  estimatedTotal: number;
  requiredDate: string;
  preferredVendor?: string;
  justification: string;
  thresholdBreachJustification?: string;
  budgetSnapshot?: {
    projectUtilPct: number;
    lineItemUtilPct?: number;
    milestoneUtilPct?: number;
    taskUtilPct?: number;
    departmentUtilPct?: number;
    personUtilPct?: number;
    triggeredThresholdAlert: boolean;
    breachedLevels: string[];
  };
  approvalRule: {
    requiredApproverRole: 'Project Manager' | 'Director';
    reason: string;
    approvalId?: string;
  };
  status: IprStatus;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  procurementRecord?: {
    vendorName: string;
    vendorGstin?: string;
    purchaseInvoiceNumber: string;
    invoiceDate: string;
    actualCost: number;
    taxAmount: number;
    totalInvoiceAmount: number;
    invoiceAttachment?: TaskProofAttachment;
    recordedBy: string;
    recordedAt: string;
    remarks?: string;
  };
  paymentRecord?: {
    paidBy: string;
    verifiedBy: string;
    paymentDate: string;
    transactionRef: string;
    paymentMode: 'NEFT' | 'RTGS' | 'UPI' | 'Cheque' | 'Corporate Card' | 'Cash';
    paidAmount: number;
    remarks?: string;
  };
  createdBy: string;
  createdAt: string;
}

export interface BudgetLevelNode {
  level: 'Project' | 'PO Line Item' | 'Milestone' | 'Task' | 'Department' | 'Responsible Person';
  key: string;
  label: string;
  allocated: number;
  actual: number;
  committed: number;
  totalUsed: number;
  available: number;
  utilizationPct: number;
  status: 'Healthy' | 'Warning (>=80%)' | 'Breached (>100%)';
}

export interface MultiLevelBudgetSummary {
  projectCode: string;
  warningThresholdPct: number;
  lockThresholdPct: number;
  overall: BudgetLevelNode;
  poLineItems: BudgetLevelNode[];
  milestones: BudgetLevelNode[];
  tasks: BudgetLevelNode[];
  departments: BudgetLevelNode[];
  responsiblePersons: BudgetLevelNode[];
  alerts: {
    level: BudgetLevelNode['level'];
    label: string;
    utilizationPct: number;
    severity: 'warning' | 'critical';
    message: string;
  }[];
}

export interface ProjectClosureReport {
  generatedAt: string;
  projectCode: string;
  projectName: string;
  vertical: BusinessVertical;
  customerName: string;
  owner: string;
  poNumber: string;
  quotationNumber?: string;
  plannedStartDate: string;
  plannedEndDate: string;
  actualClosureDate: string;
  plannedDurationDays: number;
  actualDurationDays: number;
  scheduleVarianceDays: number;
  onTimeStatus: 'On Time / Early' | 'Delayed';
  contractPoValue: number;
  quotedValue?: number;
  approvedBudget: number;
  actualExpensesTotal: number;
  iprActualTotal: number;
  directExpensesTotal: number;
  openCommitmentsTotal: number;
  budgetVarianceAmount: number;
  budgetVariancePct: number;
  grossProfit: number;
  grossMarginPct: number;
  plannedMarginPct: number;
  totalInvoiced: number;
  totalCollected: number;
  outstandingCustomerBalance: number;
  collectionPct: number;
  vendorPayablesTotal: number;
  vendorPaidTotal: number;
  vendorOutstandingLiabilities: number;
  totalTasks: number;
  completedTasks: number;
  delayedTasksCount: number;
  taskCompletionPct: number;
  checklistCompleted: number;
  checklistTotal: number;
  documentsCount: number;
  scopeChangeCount: number;
  scopeChangeNetCost: number;
  poLineItemBreakdown: {
    lineNumber: number;
    description: string;
    contractValue: number;
    targetBudget: number;
    actualSpend: number;
    variance: number;
    department: string;
    responsiblePerson: string;
    completionPct: number;
  }[];
  vendorBreakdown: {
    vendorName: string;
    totalBilled: number;
    totalPaid: number;
    pendingLiability: number;
    transactionsCount: number;
  }[];
  timelineAndDelays: {
    taskTitle: string;
    milestoneTitle: string;
    owner: string;
    plannedDue: string;
    actualDone?: string;
    delayDays: number;
    delayReason?: string;
    status: string;
  }[];
  deviationsAndLessons: string[];
}

export interface ProjectClosureRecord {
  closedAt: string;
  closedBy: string;
  clientSignOffRef?: string;
  handoverCertificate?: TaskProofAttachment;
  lessonsLearned: string;
  deviationsSummary: string;
  checklistCompletedCount: number;
  checklistTotalCount: number;
  reportSnapshot: ProjectClosureReport;
}

// 3-Way Supplier Invoice Reconciliation Record (PRD FR-023)
export interface ThreeWayMatchRecord {
  id: string;
  poNumber: string;
  grnNumber: string;
  supplierInvoiceNumber: string;
  supplierName: string;
  projectCode?: string;
  itemName: string;
  poQty: number;
  poRate: number;
  grnAcceptedQty: number;
  grnRejectedQty: number;
  invoiceBilledQty: number;
  invoiceBilledRate: number;
  totalBilledAmount: number;
  varianceQty: number;
  varianceRate: number;
  status: 'Matched - Approved' | 'Discrepancy Flagged' | 'Payment Settled';
  uom?: string;
  supplierBillDate?: string;
  verifiedBy?: string;
  discrepancyReason?: string;
  paymentRef?: string;
}

export interface SupplierQuoteRecord {
  id: string;
  requisitionNumber?: string;
  projectCode?: string;
  itemName: string;
  uom: string;
  qty: number;
  vendorName: string;
  vendorRating: number;
  unitPrice: number;
  leadTimeDays: number;
  paymentTerms: string;
  gstComplianceVerified: boolean;
  warrantyTerms?: string;
  quotedDate: string;
  status: 'Active' | 'Awarded' | 'Archived';
  awardedPoNumber?: string;
}

// Cross-Module Deep-Linking Navigation Intent
export type NavigationTab =
  | 'dashboard'
  | 'analytics'
  | 'commercial'
  | 'projects'
  | 'inventory'
  | 'procurement'
  | 'finance'
  | 'einvoice'
  | 'approvals'
  | 'inbox'
  | 'reports'
  | 'briefing'
  | 'master-data'
  | 'staff'
  | 'settings';

export interface NavigationIntent {
  tab: NavigationTab;
  subTab?: string;
  modalTab?: 'overview' | 'work' | 'materials' | 'files' | 'incentive' | 'billing';
  statusFilter?: string;
  projectCode?: string;
  leadId?: string;
  quotationId?: string;
  invoiceId?: string;
  poNumber?: string;
  prItemName?: string;
  prQty?: number;
  prUom?: string;
  openCreateModal?: boolean;
}

