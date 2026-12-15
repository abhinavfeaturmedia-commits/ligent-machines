import type {
  EInvoiceApiConfig,
  KickoffGateGroup,
  MachineInventoryItem,
  SystemSettings,
} from '../src/types/index.js';

export const PRODUCTION_SYSTEM_SETTINGS: SystemSettings = {
  marginFloor: 20,
  maxDiscountWithoutApproval: 10,
  budgetWarningThreshold: 80,
  budgetLockThreshold: 100,
  pmIprApprovalLimit: 100000,
  qtnPrefix: 'LGT-QT-2026-',
  poPrefix: 'LGT-SPO-2026-',
  projPrefix: 'LGT-PRJ-2026-',
  piPrefix: 'LGT-PI-2026-',
  invPrefix: 'LGT-INV-2026-',
  iprPrefix: 'LGT-IPR-2026-',
  companyName: 'Ligent Machines Pvt. Ltd.',
  companyGstin: '27AACCL8889K1ZN',
  companyPan: 'AACCL8889K',
  companyAddress:
    'Ground floor, Gat No. 463, Nighoje Road, Moi. Near Bhosale ESSAR petrol pump, Pune - 410501, Maharashtra',
  companyEmail: 'ligent.machines@gmail.com',
  companyPhone: '+91 97638 18003',
};

export const PRODUCTION_EINVOICE_CONFIG: EInvoiceApiConfig = {
  provider: 'nic_sandbox',
  environment: 'sandbox',
  gstin: '27AACCL8889K1ZN',
  clientId: '',
  clientSecret: '',
  username: '',
  authKey: '',
  isActive: false,
  autoGenerateEwayBill: true,
  defaultDistanceKm: 150,
  defaultTransporterId: '',
  defaultTransporterName: '',
  autoSendWhatsappPdf: false,
  plantAddress:
    'Ground floor, Gat No. 463, Nighoje Road, Moi. Near Bhosale ESSAR petrol pump, Pune - 410501, Maharashtra',
};

export const PRODUCTION_KICKOFF_GATE_GROUPS: KickoffGateGroup[] = [
  {
    id: 'grp-commercial',
    name: 'Commercial & Finance Clearance',
    color: '#0284c7',
    gates: [
      {
        id: 'gate-advance',
        label: 'Advance payment received / Bank Guarantee (BG) verified with accounts',
        isRequired: true,
        checked: false,
      },
      {
        id: 'gate-po-match',
        label: 'Customer PO commercial terms & payment milestones matched with approved quote',
        isRequired: true,
        checked: false,
      },
    ],
  },
  {
    id: 'grp-engineering',
    name: 'Engineering Drawings & Technical Freeze',
    color: '#7c3aed',
    gates: [
      {
        id: 'gate-drawing',
        label: 'General Arrangement (GA) and fabrication drawings signed off by client engineer',
        isRequired: true,
        checked: false,
      },
      {
        id: 'gate-bom-spec',
        label: 'BOM specifications, metallurgy grades & machining tolerance sheets locked',
        isRequired: true,
        checked: false,
      },
    ],
  },
  {
    id: 'grp-logistics',
    name: 'Yard, Raw Materials & Tooling Logistics',
    color: '#059669',
    gates: [
      {
        id: 'gate-material',
        label: 'Bilz vibration isolation barriers & raw materials availability checked in Yard',
        isRequired: true,
        checked: false,
      },
      {
        id: 'gate-bay-crane',
        label: 'Shop-floor bay allocation, CNC machine time & overhead crane capacity scheduled',
        isRequired: false,
        checked: false,
      },
    ],
  },
  {
    id: 'grp-safety',
    name: 'Site Safety, Crew & Regulatory Compliance',
    color: '#d97706',
    gates: [
      {
        id: 'gate-engineer',
        label: 'Lead site supervisor, quality inspector and safety engineer assigned to project',
        isRequired: true,
        checked: false,
      },
      {
        id: 'gate-permits',
        label: 'Client site gate passes, safety induction protocol & PPE clearance in place',
        isRequired: false,
        checked: false,
      },
    ],
  },
];

export const PUBLIC_MACHINE_CATALOG: MachineInventoryItem[] = [
  {
    id: 'mach-1',
    name: 'HBM-3 Heavy 4-Axis CNC Horizontal Boring Machine',
    category: 'Horizontal Boring Machine',
    year: 2024,
    origin: 'Skoda / Rebuilt at Pune Works',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: '110 mm',
    tableSize: '1600 x 1400 mm (Rotary B-Axis)',
    travels: 'X: 2500 mm, Y: 1800 mm, Z: 1250 mm',
    controller: 'Fanuc 0i-MF Plus Dual-Bus',
    laserAccuracy: '< 0.012mm Renishaw Ballbar Verified',
    location: 'Pune Workshop Bay #2',
    priceLakhs: 48.5,
    image: '/website_images/HBM-3.1-960x647-1-600x500.jpeg',
    availableForTrial: true,
  },
  {
    id: 'mach-2',
    name: 'VMC-850 High Precision 5-Axis Vertical Machining Center',
    category: '5-Axis VMC',
    year: 2025,
    origin: 'DMG Mori Retrofit / Certified',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: 'ISO 40 Direct Drive 12,000 RPM',
    tableSize: '1000 x 600 mm + Tilting Rotary Table',
    travels: 'X: 850 mm, Y: 550 mm, Z: 500 mm',
    controller: 'Siemens Sinumerik 828D PPU',
    laserAccuracy: '±0.005mm Absolute Linear Scale',
    location: 'Peenya Yard Machine Shop #1',
    priceLakhs: 36.0,
    image: '/website_images/IMGP1268-scaled-600x500.jpg',
    availableForTrial: true,
  },
  {
    id: 'mach-3',
    name: 'Heavy Duty Gap Bed CNC Lathe (3000mm Center)',
    category: 'Heavy CNC Lathe',
    year: 2023,
    origin: 'HMT Rebuilt / Hardened Bedways',
    condition: 'Pre-Owned Checked',
    spindleDia: '130 mm Bore (A2-11)',
    tableSize: 'Swing over bed: 800 mm, Over cross slide: 510 mm',
    travels: 'Z-Axis Travel: 3,000 mm Between Centers',
    controller: 'Fanuc 0i-TF Turn Mate i',
    laserAccuracy: '< 0.015mm Cylindrical Runout',
    location: 'Pune Workshop Bay #1',
    priceLakhs: 27.5,
    image: '/website_images/Duplex-machine-foundation-1-600x500.jpg',
    availableForTrial: true,
  },
  {
    id: 'mach-4',
    name: 'Liebherr L400 Heavy Production Gear Hobbing Machine',
    category: 'Gear Hobbing Machine',
    year: 2024,
    origin: 'Germany / Rebuilt Mechanicals',
    condition: 'Fully Rebuilt & Laser Calibrated',
    spindleDia: 'Direct Drive C-Axis Hob Head',
    tableSize: 'Max Gear Dia: 400 mm, Module 8 Capacity',
    travels: 'Axial Travel: 450 mm',
    controller: 'Heidenhain / Delta CNC Integration',
    laserAccuracy: 'DIN Class 6 Gear Profile Verified',
    location: 'Peenya Yard Toolroom',
    priceLakhs: 42.0,
    image: '/website_images/Machine-foundation-work-600x500.jpg',
    availableForTrial: false,
  },
];

export interface WorkspaceSnapshot {
  leads: any[];
  quotations: any[];
  projects: any[];
  inventory: any[];
  stockMovements: any[];
  purchaseRequests: any[];
  purchaseOrders: any[];
  grns: any[];
  expenses: any[];
  approvals: any[];
  invoices: any[];
  notifications: any[];
  customers: any[];
  suppliers: any[];
  kanbanTasks: any[];
  changeOrders: any[];
  vaultDocs: any[];
  machineCatalog: MachineInventoryItem[];
  customerPOs: any[];
  materialRequisitions: any[];
  projectNotes: any[];
  materialAllocations: any[];
  standardizedPurchases: any[];
  costSavingIncentiveRecords: any[];
  defaultIncentivePercentage: number;
  kickoffGateGroups: KickoffGateGroup[];
  ewayBills: any[];
  einvoiceConfig: EInvoiceApiConfig;
  systemSettings: SystemSettings;
  threeWayMatches: any[];
  iprs: any[];
  supplierQuotes?: any[];
  verticalStageTemplates?: Record<string, any>;
}

export function createCleanWorkspaceSnapshot(): WorkspaceSnapshot {
  return {
    leads: [],
    quotations: [],
    projects: [],
    inventory: [],
    stockMovements: [],
    purchaseRequests: [],
    purchaseOrders: [],
    grns: [],
    expenses: [],
    approvals: [],
    invoices: [],
    notifications: [],
    customers: [],
    suppliers: [],
    kanbanTasks: [],
    changeOrders: [],
    vaultDocs: [],
    machineCatalog: PUBLIC_MACHINE_CATALOG,
    customerPOs: [],
    materialRequisitions: [],
    projectNotes: [],
    materialAllocations: [],
    standardizedPurchases: [],
    costSavingIncentiveRecords: [],
    defaultIncentivePercentage: 20,
    kickoffGateGroups: PRODUCTION_KICKOFF_GATE_GROUPS,
    ewayBills: [],
    einvoiceConfig: PRODUCTION_EINVOICE_CONFIG,
    systemSettings: PRODUCTION_SYSTEM_SETTINGS,
    threeWayMatches: [],
    iprs: [],
    supplierQuotes: [],
  };
}
