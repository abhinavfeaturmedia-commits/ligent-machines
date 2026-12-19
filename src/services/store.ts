// Ligent Machines CRM & ERP — Production State Store (Postgres-Synced)
// Encapsulates business rules, budget overrun calculation, and audit ledgers

import {
  UserRole,
  BusinessVertical,
  BusinessScope,
  BusinessUnit,
  UserProfile,
  Lead,
  Quotation,
  CustomerPO,
  PurchaseRequisition,
  Project,
  ProjectMilestone,
  ProjectTask,
  InventoryItem,
  StockMovement,
  PurchaseRequest,
  PurchaseOrder,
  GoodsReceiptNote,
  CustomerInvoice,
  ProjectExpense,
  ApprovalRequest,
  MaterialAllocationRecord,
  StandardizedPurchaseItem,
  PurchaseProofAttachment,
  PurchaseOrderLineItem,
  DocumentTermRow,
  AppNotification,
  CustomerRecord,
  SupplierRecord,
  KanbanTask,
  ScopeChangeOrder,
  EngineeringDocument,
  MachineInventoryItem,
  ProjectNote,
  AnalyticsTimeframe,
  ExecutiveAnalyticsData,
  ExecutiveKpis,
  TrajectoryPoint,
  VerticalAnalytics,
  ClientPareto,
  MarginLeakage,
  ReceivablesAging,
  ConversionFunnelStage,
  StrategicRecommendation,
  CostSavingIncentiveRecord,
  IncentiveDistributionItem,
  StageCostAnalyticsItem,
  StageCostAnalyticsSummary,
  KickoffGateGroup,
  KickoffGateItem,
  ProjectStage,
  ProjectStageTask,
  TaskProofAttachment,
  VerticalStageTemplateDef,
  EInvoiceApiProvider,
  EInvoiceApiConfig,
  EWayBillRecord,
  SystemSettings,
  ThreeWayMatchRecord,
  CommunicationLog,
  CustomerPOLineItem,
  CustomerPaymentRecord,
  DailyProgressLog,
  InternalPurchaseRequest,
  InvoiceLineItem,
  MultiLevelBudgetSummary,
  PlanChangeRequest,
  PreProjectChecklistItem,
  ProjectClosureReport,
  ProjectPOLineItem,
  QuotationLineItem,
  SupplierQuoteRecord
} from '../types';
import {
  backfillProjectPlanningHierarchy,
  computeDaysDuration,
  createDefaultChecklistForProject,
  generateNextSequentialNumber,
  hasCircularTaskDependency,
  validateProjectPlanForApproval
} from './projectWorkflowHelpers';
import { computeMultiLevelBudgetSummary, evaluateSpendImpact } from './budgetEngine';
import { buildProjectClosureReport } from './closureReportEngine';
import { canRoleAuthorizeApproval } from './rbac';
import { saveWorkspaceState, type WorkspaceLoadResponse } from './authClient';
import { PUBLIC_MACHINE_CATALOG, setPublicMachineCatalog } from '../data/machineCatalog';
import {
  computeDocumentTaxSummary,
  extractPanFromGstin,
  formatTimestampDDMMYYYYHHMMSS,
  isStatutoryTaxInvoice,
  resolveGstStateInfo
} from '../utils/documentFormatting';
import {
  addDaysToIso,
  getTodayIso,
  MONTH_NAMES_SHORT,
  shiftYearMonth
} from '../utils/plainDate';

export const DEFAULT_KICKOFF_GATE_GROUPS: KickoffGateGroup[] = [
  {
    id: 'grp-commercial',
    name: 'Commercial & Finance Clearance',
    color: '#0284c7',
    gates: [
      {
        id: 'gate-advance',
        label: 'Advance payment received / Bank Guarantee (BG) verified with accounts',
        isRequired: true,
        checked: true
      },
      {
        id: 'gate-po-match',
        label: 'Customer PO commercial terms & payment milestones matched with approved quote',
        isRequired: true,
        checked: true
      }
    ]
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
        checked: true
      },
      {
        id: 'gate-bom-spec',
        label: 'BOM specifications, metallurgy grades & machining tolerance sheets locked',
        isRequired: true,
        checked: true
      }
    ]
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
        checked: true
      },
      {
        id: 'gate-bay-crane',
        label: 'Shop-floor bay allocation, CNC machine time & overhead crane capacity scheduled',
        isRequired: false,
        checked: true
      }
    ]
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
        checked: true
      },
      {
        id: 'gate-permits',
        label: 'Client site gate passes, safety induction protocol & PPE clearance in place',
        isRequired: false,
        checked: true
      }
    ]
  }
];

export const BUSINESS_UNITS: BusinessUnit[] = [
  {
    id: 'civil',
    name: 'Civil Construction',
    code: 'CIV',
    tagline: 'Heavy Machine Foundations, Vibrational Pits & Industrial Infra',
    color: '#0284c7',
    badgeBg: '#f0f9ff',
    badgeBorder: '#bae6fd',
    badgeText: '#0369a1',
    headOfBusiness: 'Naresh G. (Chief Civil Engg)',
    activeEmployeeCount: 8
  },
  {
    id: 'machine-shop',
    name: 'Machine Shop',
    code: 'MCH',
    tagline: '5-Axis CNC Precision Milling & Aerospace Batch Machining',
    color: '#16a34a',
    badgeBg: '#f0fdf4',
    badgeBorder: '#bbf7d0',
    badgeText: '#15803d',
    headOfBusiness: 'Deepak Varma (Machinist Lead)',
    activeEmployeeCount: 14
  },
  {
    id: 'fabrication',
    name: 'Fabrication',
    code: 'FAB',
    tagline: 'Boiler Shell Rolling, Structural Beams & Certified Weldments',
    color: '#d97706',
    badgeBg: '#fffbeb',
    badgeBorder: '#fde68a',
    badgeText: '#b45309',
    headOfBusiness: 'Kavita Menon (Project Lead)',
    activeEmployeeCount: 19
  },
  {
    id: 'repair',
    name: 'Machine Repair & Selling',
    code: 'REP',
    tagline: 'Heavy Earthmoving Transmission Overhaul & Dynamic Balancing',
    color: '#9333ea',
    badgeBg: '#faf5ff',
    badgeBorder: '#e9d5ff',
    badgeText: '#7e22ce',
    headOfBusiness: 'Raghavan S. (Shop Lead)',
    activeEmployeeCount: 11
  }
];

export const DEFAULT_VERTICAL_STAGE_TEMPLATES: Record<BusinessVertical, VerticalStageTemplateDef[]> = {
  'Fabrication': [
    {
      id: 'tmpl-fab-1',
      title: 'Engineering Drawing Sign-off',
      description: 'ASME Sec VIII drawing sign-off, weld joint details, and client QA approval',
      budgetWeight: 5,
      taskGroups: ['Engineering Review', 'Client Clearance'],
      tasks: [
        { title: 'Review GA & fabrication drawings against ASME Sec VIII standards', group: 'Engineering Review', assigneeRole: 'Quality Inspector' },
        { title: 'Finalize weld joint bevel geometry & weld procedure specifications (WPS)', group: 'Engineering Review', assigneeRole: 'Lead Engineer' },
        { title: 'Secure client QA engineer drawing approval stamp & freeze revision', group: 'Client Clearance', assigneeRole: 'Lead Engineer' }
      ]
    },
    {
      id: 'tmpl-fab-2',
      title: 'Material Cutting & Rolling',
      description: 'Raw plate thickness verification, CNC plasma cutting, and 3-roll cylindrical rolling',
      budgetWeight: 40,
      taskGroups: ['Material Verification', 'Plate Processing'],
      tasks: [
        { title: 'Verify SA-516 Gr 70 boiler plate thickness & mill test certificates', group: 'Material Verification', assigneeRole: 'Quality Inspector' },
        { title: 'CNC plasma profile cutting of shell wrapper plates & nozzle cutouts', group: 'Plate Processing', assigneeRole: 'Assembly Tech' },
        { title: '3-Roll hydraulic rolling to outer shell cylindrical radius within ±1mm', group: 'Plate Processing', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-fab-3',
      title: 'Weld Assembly & Fitment',
      description: 'Longitudinal seam fitment, Submerged Arc Welding, and nozzle flange integration',
      budgetWeight: 27,
      taskGroups: ['Fitment & Tack', 'Welding & Assembly'],
      tasks: [
        { title: 'Tack welding of longitudinal seams on heavy roller fixture', group: 'Fitment & Tack', assigneeRole: 'Assembly Tech' },
        { title: 'Submerged Arc Welding (SAW) of inner and outer seam passes', group: 'Welding & Assembly', assigneeRole: 'Quality Inspector' },
        { title: 'Fitment & circumferential welding of heavy ANSI class flanges and nozzles', group: 'Welding & Assembly', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-fab-4',
      title: 'NDT Weld Inspection & Stress Relieving',
      description: 'Radiographic/MPI weld examination and Post-Weld Heat Treatment soak cycle',
      budgetWeight: 18,
      taskGroups: ['NDT Quality Inspection', 'Thermal Relieving'],
      tasks: [
        { title: '100% Radiographic Testing (RT) on all longitudinal & circumferential seams', group: 'NDT Quality Inspection', assigneeRole: 'Quality Inspector' },
        { title: 'Magnetic Particle Inspection (MPI) on nozzle weld root fillets', group: 'NDT Quality Inspection', assigneeRole: 'Quality Inspector' },
        { title: 'Post-Weld Heat Treatment (PWHT) soak cycle at 620°C in industrial furnace', group: 'Thermal Relieving', assigneeRole: 'Lead Engineer' },
        { title: 'Hardness survey (HV10) & dimensional circularity verification sign-off', group: 'Thermal Relieving', assigneeRole: 'Quality Inspector' }
      ]
    },
    {
      id: 'tmpl-fab-5',
      title: 'Hydro-Testing & Final Handover',
      description: '1.5x design pressure hydrostatic hold, painting, and dispatch documentation',
      budgetWeight: 10,
      taskGroups: ['Hydrostatic Testing', 'Finishing & Shipping'],
      tasks: [
        { title: 'Install blind flanges & hold 1.5x design pressure for 4 hours with chart recorder', group: 'Hydrostatic Testing', assigneeRole: 'Lead Engineer' },
        { title: 'Third-party inspection agency (TUV/Lloyds) witnessing & test endorsement', group: 'Hydrostatic Testing', assigneeRole: 'Quality Inspector' },
        { title: 'Internal sandblasting (Sa 2.5) & high-temperature epoxy protective coating', group: 'Finishing & Shipping', assigneeRole: 'Assembly Tech' },
        { title: 'Compile final manufacturing data report (MDR), MTCs & dispatch clearance', group: 'Finishing & Shipping', assigneeRole: 'Lead Engineer' }
      ]
    }
  ],
  'Machine Repair & Selling': [
    {
      id: 'tmpl-rep-1',
      title: 'Teardown & Dimensional Inspection',
      description: 'Complete mechanical disassembly, ultrasonic cleaning, and micrometer wear analysis',
      budgetWeight: 15,
      taskGroups: ['Teardown & Wash', 'Metrology & NDT'],
      tasks: [
        { title: 'Safe teardown of heavy gearbox housing, planetary carriers, and shaft stacks', group: 'Teardown & Wash', assigneeRole: 'Assembly Tech' },
        { title: 'High-pressure solvent degreasing and ultrasonic cleaning of all gears', group: 'Teardown & Wash', assigneeRole: 'Assembly Tech' },
        { title: 'Micrometer and bore gauge dimensional wear analysis against OEM limits', group: 'Metrology & NDT', assigneeRole: 'Quality Inspector' }
      ]
    },
    {
      id: 'tmpl-rep-2',
      title: 'Spares Procurement & Machining',
      description: 'Procurement of OEM bearings, Hardox liners, and CNC spline shaft remanufacturing',
      budgetWeight: 50,
      taskGroups: ['Spares & Yard Logistics', 'Precision Machining'],
      tasks: [
        { title: 'Order matched SKF/Timken heavy roller bearings & viton seal kits', group: 'Spares & Yard Logistics', assigneeRole: 'Lead Engineer' },
        { title: 'CNC finish grinding and hard-chrome plating on worn pinion shafts', group: 'Precision Machining', assigneeRole: 'Quality Inspector' },
        { title: 'Fabricate Hardox 450 replacement wear strips & laser cut shims', group: 'Precision Machining', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-rep-3',
      title: 'Reassembly & Torque Verification',
      description: 'Precision bearing preloading, backlash calibration, and hydraulic torquing',
      budgetWeight: 20,
      taskGroups: ['Precision Assembly', 'Torque & Backlash'],
      tasks: [
        { title: 'Induction heating & thermal fitment of heavy planetary bearings', group: 'Precision Assembly', assigneeRole: 'Assembly Tech' },
        { title: 'Calibrate gear tooth backlash & contact pattern using Prussian blue', group: 'Torque & Backlash', assigneeRole: 'Quality Inspector' },
        { title: 'Hydraulic torquing of casing through-bolts to OEM specified ft-lbs', group: 'Torque & Backlash', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-rep-4',
      title: 'Dyno Testing & Load Run-in',
      description: 'Full-load dynamometer testing, vibration spectrum analysis, and thermal logging',
      budgetWeight: 10,
      taskGroups: ['Bench Run-in', 'Diagnostics & Logging'],
      tasks: [
        { title: 'Continuous 4-hour dynamometer test run-in under varying load steps', group: 'Bench Run-in', assigneeRole: 'Lead Engineer' },
        { title: 'FFT vibration spectrum analysis on input and output bearing housings', group: 'Diagnostics & Logging', assigneeRole: 'Quality Inspector' },
        { title: 'Verify lube oil temperature stabilization and zero external weeping', group: 'Diagnostics & Logging', assigneeRole: 'Quality Inspector' }
      ]
    },
    {
      id: 'tmpl-rep-5',
      title: 'Commissioning & Final Dispatch',
      description: 'Final protective painting, preservation oil flushing, and client sign-off handover',
      budgetWeight: 5,
      taskGroups: ['Preservation & Paint', 'Dispatch Handover'],
      tasks: [
        { title: 'Drain test oil, flush with VCI rust inhibitor & seal all ports', group: 'Preservation & Paint', assigneeRole: 'Assembly Tech' },
        { title: 'Industrial polyurethane yellow topcoat application & nameplate stamping', group: 'Preservation & Paint', assigneeRole: 'Assembly Tech' },
        { title: 'Execute customer factory acceptance test (FAT) sign-off protocol', group: 'Dispatch Handover', assigneeRole: 'Lead Engineer' },
        { title: 'Secure client warranty certificate & release dispatch gate pass', group: 'Dispatch Handover', assigneeRole: 'Lead Engineer' }
      ]
    }
  ],
  'Civil Construction': [
    {
      id: 'tmpl-civ-1',
      title: 'Soil Testing & Excavation',
      description: 'Standard penetration tests, borehole logging, and deep pit foundation excavation',
      budgetWeight: 10,
      taskGroups: ['Geotechnical Survey', 'Earthwork'],
      tasks: [
        { title: 'Conduct borehole standard penetration tests (SPT) & safe bearing capacity check', group: 'Geotechnical Survey', assigneeRole: 'Quality Inspector' },
        { title: 'Total station topographical grid survey & foundation corner demarcation', group: 'Geotechnical Survey', assigneeRole: 'Lead Engineer' },
        { title: 'Heavy excavator pit digging down to sound bed stratum (-4.5m level)', group: 'Earthwork', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-civ-2',
      title: 'Reinforcement & Shuttering',
      description: 'Fe500D TMT reinforcement rebar cage binding, sleeve placement, and shuttering',
      budgetWeight: 25,
      taskGroups: ['Steel Reinforcement', 'Formwork & Sleeves'],
      tasks: [
        { title: 'Fabricate and tie Fe500D high-yield TMT steel rebar mat cage', group: 'Steel Reinforcement', assigneeRole: 'Assembly Tech' },
        { title: 'Position heavy anchor bolt template sleeves with optical alignment', group: 'Formwork & Sleeves', assigneeRole: 'Quality Inspector' },
        { title: 'Erect waterproof ply formwork with heavy steel waler supports', group: 'Formwork & Sleeves', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-civ-3',
      title: 'High-Grade Concrete Pour',
      description: 'M35 ready-mix concrete batching, continuous monolithic pour, and needle compaction',
      budgetWeight: 30,
      taskGroups: ['Concrete Batching', 'Pour & Compaction'],
      tasks: [
        { title: 'Inspect batch plant mix design & aggregate sieve analysis certificates', group: 'Concrete Batching', assigneeRole: 'Quality Inspector' },
        { title: 'Continuous monolithic pour using boom placers with zero cold joints', group: 'Pour & Compaction', assigneeRole: 'Assembly Tech' },
        { title: 'Continuous high-frequency needle vibration & surface laser levelling', group: 'Pour & Compaction', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-civ-4',
      title: 'Curing & Vibrational Pad Mounting',
      description: '28-day water curing ponding, cube compressive testing, and Bilz isolator pads',
      budgetWeight: 25,
      taskGroups: ['Curing & Testing', 'Vibrational Isolation'],
      tasks: [
        { title: 'Maintain ponding water curing and wet hessian wraps for 14 days minimum', group: 'Curing & Testing', assigneeRole: 'Assembly Tech' },
        { title: 'Test 7-day and 28-day concrete cube specimens for specified M35 strength', group: 'Curing & Testing', assigneeRole: 'Quality Inspector' },
        { title: 'Install Bilz vibration isolation elastomer pads & precision level plates', group: 'Vibrational Isolation', assigneeRole: 'Lead Engineer' }
      ]
    },
    {
      id: 'tmpl-civ-5',
      title: 'Load Bearing Sign-off',
      description: 'Dynamic load settlement monitoring, anchor grouting, and final handover',
      budgetWeight: 10,
      taskGroups: ['Non-Shrink Grouting', 'Final Handover'],
      tasks: [
        { title: 'Pour high-strength non-shrink epoxy grout beneath baseplate assemblies', group: 'Non-Shrink Grouting', assigneeRole: 'Assembly Tech' },
        { title: 'Conduct optical leveling settlement check under trial machinery weight', group: 'Final Handover', assigneeRole: 'Quality Inspector' },
        { title: 'Handover structural stability certificate & client civil acceptance memo', group: 'Final Handover', assigneeRole: 'Lead Engineer' }
      ]
    }
  ],
  'Machine Shop': [
    {
      id: 'tmpl-ms-1',
      title: 'CAD Model CAM Programming',
      description: 'Mastercam 5-axis toolpath generation, collision simulation, and tooling selection',
      budgetWeight: 10,
      taskGroups: ['CAD / CAM Setup', 'Tooling Allocation'],
      tasks: [
        { title: 'Import 3D CAD step model & program 5-axis multi-flute impeller toolpaths', group: 'CAD / CAM Setup', assigneeRole: 'Lead Engineer' },
        { title: 'Run Vericut machine collision simulation & verify clearance limits', group: 'CAD / CAM Setup', assigneeRole: 'Lead Engineer' },
        { title: 'Set up solid carbide ball end-mills & shrink-fit tool holders in tool magazine', group: 'Tooling Allocation', assigneeRole: 'Assembly Tech' }
      ]
    },
    {
      id: 'tmpl-ms-2',
      title: '5-Axis Rough Machining',
      description: 'Raw billet clamping, dynamic trochoidal roughing, and bulk material evacuation',
      budgetWeight: 45,
      taskGroups: ['Workholding & Fixturing', 'Rough Milling'],
      tasks: [
        { title: 'Zero-point pneumatic chuck alignment on rotary 5-axis table', group: 'Workholding & Fixturing', assigneeRole: 'Assembly Tech' },
        { title: 'Execute high-speed dynamic trochoidal roughing passes', group: 'Rough Milling', assigneeRole: 'Quality Inspector' },
        { title: 'Probe intermediate stock envelope and check roughing tool wear', group: 'Rough Milling', assigneeRole: 'Quality Inspector' }
      ]
    },
    {
      id: 'tmpl-ms-3',
      title: 'Precision Finish Profiling',
      description: 'Fine stepover contour profiling, vane aerodynamic blend, and Ra 0.4 finish',
      budgetWeight: 25,
      taskGroups: ['Blade Finishing', 'Surface Refinement'],
      tasks: [
        { title: 'Continuous 5-axis simultaneous blade profile finishing with nano-lubrication', group: 'Blade Finishing', assigneeRole: 'Quality Inspector' },
        { title: 'Under-root fillet blend machining with micro ball endmills', group: 'Blade Finishing', assigneeRole: 'Quality Inspector' },
        { title: 'Surface roughness Ra verification (target < 0.4um) on all flow channels', group: 'Surface Refinement', assigneeRole: 'Lead Engineer' }
      ]
    },
    {
      id: 'tmpl-ms-4',
      title: 'CMM Tolerance Inspection',
      description: 'Coordinate Measuring Machine point cloud inspection against CAD nominals',
      budgetWeight: 15,
      taskGroups: ['CMM Metrology', 'AS9100 Quality Record'],
      tasks: [
        { title: 'Inspect complete profile on Zeiss CMM using ruby contact probe', group: 'CMM Metrology', assigneeRole: 'Quality Inspector' },
        { title: 'Generate color-map deviation report comparing physical part to CAD nominal', group: 'CMM Metrology', assigneeRole: 'Quality Inspector' },
        { title: 'Verify concentricity, runout, and pitch tolerances within ±0.008mm', group: 'AS9100 Quality Record', assigneeRole: 'Lead Engineer' }
      ]
    },
    {
      id: 'tmpl-ms-5',
      title: 'Surface Coating & Dispatch',
      description: 'Passivation, dynamic balancing, vacuum barrier packaging, and certificate pack',
      budgetWeight: 5,
      taskGroups: ['Passivation & Balance', 'Packaging & Gate Pass'],
      tasks: [
        { title: 'Chemical passivation bath & dynamic balancing to ISO G1.0 balance grade', group: 'Passivation & Balance', assigneeRole: 'Assembly Tech' },
        { title: 'Vapor corrosion inhibitor (VCI) vacuum sealing and padded wooden crating', group: 'Packaging & Gate Pass', assigneeRole: 'Assembly Tech' },
        { title: 'Sign off AS9100 first article inspection report (FAIR) & dispatch pack', group: 'Packaging & Gate Pass', assigneeRole: 'Lead Engineer' }
      ]
    }
  ]
};

export const VERTICAL_TEMPLATES_STORAGE_KEY = 'ligent_vertical_stage_templates_v2';

let inMemoryVerticalStageTemplates: Record<BusinessVertical, VerticalStageTemplateDef[]> = {
  ...DEFAULT_VERTICAL_STAGE_TEMPLATES,
};

export function hydrateVerticalStageTemplatesSnapshot(
  templates?: Partial<Record<BusinessVertical, VerticalStageTemplateDef[]>> | null
): void {
  inMemoryVerticalStageTemplates = {
    ...DEFAULT_VERTICAL_STAGE_TEMPLATES,
    ...(templates || {}),
  };
}

export function getAllVerticalStageTemplatesSnapshot(): Record<BusinessVertical, VerticalStageTemplateDef[]> {
  return { ...inMemoryVerticalStageTemplates };
}

export function getStoredVerticalStageTemplates(vertical?: BusinessVertical): Record<BusinessVertical, VerticalStageTemplateDef[]> | VerticalStageTemplateDef[] {
  if (vertical) {
    return inMemoryVerticalStageTemplates[vertical] || DEFAULT_VERTICAL_STAGE_TEMPLATES[vertical] || [];
  }
  return { ...inMemoryVerticalStageTemplates };
}

export function saveStoredVerticalStageTemplates(vertical: BusinessVertical, templates: VerticalStageTemplateDef[]): void {
  inMemoryVerticalStageTemplates = {
    ...inMemoryVerticalStageTemplates,
    [vertical]: templates,
  };
  industrialStore.saveVerticalStageTemplatesToWorkspace(inMemoryVerticalStageTemplates);
}

export function resetStoredVerticalStageTemplates(vertical?: BusinessVertical): void {
  if (vertical) {
    inMemoryVerticalStageTemplates = {
      ...inMemoryVerticalStageTemplates,
      [vertical]: DEFAULT_VERTICAL_STAGE_TEMPLATES[vertical],
    };
  } else {
    inMemoryVerticalStageTemplates = { ...DEFAULT_VERTICAL_STAGE_TEMPLATES };
  }
  industrialStore.saveVerticalStageTemplatesToWorkspace(inMemoryVerticalStageTemplates);
}

export function generateDefaultStages(
  vertical: BusinessVertical,
  currentMilestone?: string,
  isCompleted?: boolean,
  teamMembers: string[] = [],
  totalBudget: number = 3800000
): ProjectStage[] {
  const tm1 = teamMembers[0] || 'Lead Engineer';
  const tm2 = teamMembers[1] || 'Quality Inspector';
  const tm3 = teamMembers[2] || 'Assembly Tech';

  const roleMap: Record<string, string> = {
    'Lead Engineer': tm1,
    'Quality Inspector': tm2,
    'Assembly Tech': tm3
  };

  const rawTemplates = (getStoredVerticalStageTemplates(vertical) as VerticalStageTemplateDef[]) || DEFAULT_VERTICAL_STAGE_TEMPLATES[vertical] || [];
  const templates = rawTemplates.length > 0 ? rawTemplates : (DEFAULT_VERTICAL_STAGE_TEMPLATES[vertical] || []);

  let activeIdx = -1;
  if (isCompleted) {
    activeIdx = templates.length;
  } else if (currentMilestone) {
    const foundIdx = templates.findIndex(s => s.title.toLowerCase().trim() === currentMilestone.toLowerCase().trim());
    if (foundIdx >= 0) {
      activeIdx = foundIdx;
    }
  }

  const totalWeight = templates.reduce((acc, t) => acc + (t.budgetWeight || 20), 0) || 100;

  return templates.map((sd, sIdx) => {
    const isPassed = Boolean(isCompleted) || (activeIdx >= 0 && sIdx < activeIdx);
    const isActive = !isCompleted && activeIdx >= 0 && sIdx === activeIdx;
    const stageStatus: 'Pending' | 'In Progress' | 'Completed' = isPassed ? 'Completed' : (isActive ? 'In Progress' : 'Pending');

    const weight = (sd.budgetWeight || 20) / totalWeight;
    let stageBudget = Math.round(totalBudget * weight);
    if (sIdx === templates.length - 1) {
      const priorAllocated = templates.slice(0, sIdx).reduce((sum, t) => sum + Math.round(totalBudget * ((t.budgetWeight || 20) / totalWeight)), 0);
      stageBudget = Math.max(0, totalBudget - priorAllocated);
    }

    const stageActual = 0;
    const stageCommitted = 0;

    const tasks: ProjectStageTask[] = sd.tasks.map((t, tIdx) => {
      const taskAssignee = t.assigneeRole ? (roleMap[t.assigneeRole] || tm1) : ((t as any).assignee || tm1);
      const completed = isPassed;
      const completedBy = isPassed ? taskAssignee : undefined;
      const completedAt = isPassed ? '2026-10-15 14:00' : undefined;

      // Squad assignees: pair primary assignee with secondary team member
      const secondaryAssignee = taskAssignee === tm1 ? tm2 : (taskAssignee === tm2 ? tm3 : tm1);
      const squad = tIdx % 2 === 0 ? [taskAssignee, secondaryAssignee] : [taskAssignee];

      // Honest pending schedule dates and explicit proof requirements (zero fake proof files)
      const startDate = '2026-12-01';
      const dueDate = '2026-12-08';
      const proofRequired = (tIdx % 2 === 0) || isPassed;
      const proofAttachments: TaskProofAttachment[] | undefined = undefined;

      return {
        id: `pst-${sIdx + 1}-${tIdx + 1}-${Math.floor(Math.random() * 1000)}`,
        title: t.title,
        group: t.group,
        assignedTo: taskAssignee,
        assignees: squad,
        startDate,
        dueDate,
        proofRequired,
        proofAttachments,
        completed,
        completedBy,
        completedAt
      };
    });

    return {
      id: `stage-${sIdx + 1}`,
      title: sd.title,
      description: sd.description,
      order: sIdx + 1,
      status: stageStatus,
      completedAt: isPassed ? '2026-10-15' : undefined,
      completedBy: isPassed ? (sd.tasks[0]?.assigneeRole ? (roleMap[sd.tasks[0].assigneeRole] || tm1) : 'Project Lead') : undefined,
      taskGroups: sd.taskGroups,
      budgetAllocated: stageBudget,
      actualCost: stageActual,
      committedCost: stageCommitted,
      tasks
    };
  });
}

export const DEFAULT_EINVOICE_CONFIG: EInvoiceApiConfig = {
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
  autoSendWhatsappPdf: true,
  plantAddress: 'Ground floor, Gat No. 463, Nighoje Road, Moi. Near Bhosale ESSAR petrol pump, Pune - 410501, Maharashtra'
};

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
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
  invFySuffix: '',
  companyName: 'LIGENT MACHINES Pvt. Ltd.',
  companyGstin: '27AACCL8889K1ZN',
  companyPan: 'AACCL8889K',
  companyAddress: 'Ground floor, Gat No. 463, Nighoje Road, Moi. Near Bhosale ESSAR petrol pump, Pune 410501',
  companyEmail: 'ligent.machines@gmail.com',
  companyPhone: '9763818003',
  gstWefDate: '01/07/2017',
  stateCode: '27',
  stateName: 'Maharashtra',
  jurisdiction: 'Subject to Pune Jurisdiction',
  bankName: 'HDFC Bank',
  bankAccountName: 'LIGENT MACHINES Pvt. Ltd.',
  bankBranch: 'Dehu-Alandi Road, Chikhali.',
  bankAccountNumber: '99999999036999',
  bankAccountType: 'CURRENT',
  bankIfsc: 'HDFC0007692',
  defaultQuotationIntro:
    'We acknowledge with thanks the receipt of your above enquiry and have great pleasure in submitting our lowest quotation, subject to the conditions printed below.',
  defaultInvoiceDeclaration:
    'I / we certify that our registration certificate under the GST Act, 2017 is in force on the date on which the supply of goods specified in this Tax Invoice is made by me/us & the transaction of supply covered by this Tax Invoice had been effected by me/us & it shall be accounted for in the turnover of supplies while filing of return & the due tax if any payable on the supplies has been paid or shall be paid. Further certified that the particulars given above are true and correct & the amount indicated represents the prices actually charged and that there is no flow of additional consideration directly or indirectly from the buyer. Interest @ 18% p.a. charged on all outstanding more than one month after invoice has been rendered.'
};

export const INITIAL_MACHINE_CATALOG: MachineInventoryItem[] = PUBLIC_MACHINE_CATALOG;

const UNAUTHENTICATED_PROFILE: UserProfile = {
  id: '',
  name: 'Staff Sign-In Required',
  role: 'Sales Lead',
  assignedBusiness: 'ALL',
  email: '',
  avatar: '--',
  designation: 'Staff Portal'
};

// In-Memory & Postgres-backed reactive state manager (clean slate until authenticated)
class IndustrialStore {
  private leads: Lead[] = [];
  private quotations: Quotation[] = [];
  private projects: Project[] = [];
  private inventory: InventoryItem[] = [];
  private stockMovements: StockMovement[] = [];
  private purchaseRequests: PurchaseRequest[] = [];
  private purchaseOrders: PurchaseOrder[] = [];
  private grns: GoodsReceiptNote[] = [];
  private expenses: ProjectExpense[] = [];
  private approvals: ApprovalRequest[] = [];
  private invoices: CustomerInvoice[] = [];
  private notifications: AppNotification[] = [];
  private customers: CustomerRecord[] = [];
  private suppliers: SupplierRecord[] = [];
  private kanbanTasks: KanbanTask[] = [];
  private changeOrders: ScopeChangeOrder[] = [];
  private vaultDocs: EngineeringDocument[] = [];
  private machineCatalog: MachineInventoryItem[] = [...INITIAL_MACHINE_CATALOG];
  private customerPOs: CustomerPO[] = [];
  private materialRequisitions: PurchaseRequisition[] = [];
  private projectNotes: ProjectNote[] = [];
  private materialAllocations: MaterialAllocationRecord[] = [];
  private standardizedPurchases: StandardizedPurchaseItem[] = [];
  private costSavingIncentiveRecords: CostSavingIncentiveRecord[] = [];
  private defaultIncentivePercentage: number = 20;
  private kickoffGateGroups: KickoffGateGroup[] = [...DEFAULT_KICKOFF_GATE_GROUPS];
  private ewayBills: EWayBillRecord[] = [];
  private einvoiceConfig: EInvoiceApiConfig = { ...DEFAULT_EINVOICE_CONFIG };
  private systemSettings: SystemSettings = { ...DEFAULT_SYSTEM_SETTINGS };
  private threeWayMatches: ThreeWayMatchRecord[] = [];
  private iprs: InternalPurchaseRequest[] = [];
  private supplierQuotes: SupplierQuoteRecord[] = [];
  private currentRole: UserRole = 'Sales Lead';
  private currentUserId: string = '';
  private businessScope: BusinessScope = 'ALL';
  private users: UserProfile[] = [];
  private authenticatedUser: UserProfile | null = null;
  private isAuthenticatedSession = false;
  private isHydratingSnapshot = false;
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private syncStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
  private syncErrorMessage: string | null = null;
  private deletedIds: Record<string, string[]> = {};
  private workspaceVersion = 0;
  private lastSavedAt: string | null = null;
  private listeners: (() => void)[] = [];
  private syncMetaListeners: (() => void)[] = [];
  private dataRevision = 0;
  private computedCache = new Map<string, unknown>();
  private isPreviewMode = false;
  private savedLiveSnapshot: Record<string, any> | null = null;
  private savedLiveDeletedIds: Record<string, string[]> = {};
  private savedLiveWorkspaceVersion = 0;
  private savedLiveLastSavedAt: string | null = null;
  private savedLiveSyncStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
  private savedLiveSyncErrorMessage: string | null = null;
  private savedLiveHadPendingSave = false;

  constructor() {
    this.clearLegacyLocalStorage();
  }

  private clearLegacyLocalStorage() {
    if (typeof window === 'undefined') return;
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith('ligent_')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Storage inaccessible
    }
  }

  private saveToStorage() {
    if (!this.isAuthenticatedSession || this.isHydratingSnapshot || this.isPreviewMode) {
      this.notify();
      return;
    }
    this.syncStatus = 'saving';
    this.notify();
    this.notifySyncMeta();
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
    }
    this.syncTimer = setTimeout(() => {
      void this.flushWorkspaceSave();
    }, 450);
  }

  public getSyncMeta(): {
    status: 'idle' | 'saving' | 'saved' | 'error';
    version: number;
    lastSavedAt: string | null;
    errorMessage: string | null;
  } {
    return {
      status: this.syncStatus,
      version: this.workspaceVersion,
      lastSavedAt: this.lastSavedAt,
      errorMessage: this.syncErrorMessage
    };
  }

  private trackDeletedId(collection: string, id?: string) {
    if (!id) return;
    const prev = this.deletedIds[collection] || [];
    if (!prev.includes(id)) {
      this.deletedIds[collection] = [...prev, id];
    }
  }

  public saveVerticalStageTemplatesToWorkspace(
    templates: Record<BusinessVertical, VerticalStageTemplateDef[]>
  ): void {
    hydrateVerticalStageTemplatesSnapshot(templates);
    this.saveToStorage();
  }

  public async flushWorkspaceSave(
    keepalive = false,
    options?: { mode?: 'sync' | 'restore'; strictVersion?: boolean }
  ): Promise<boolean> {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    if (this.isPreviewMode) return false;
    if (!this.isAuthenticatedSession) return false;
    const deletedSnapshot = { ...this.deletedIds };
    try {
      const res = await saveWorkspaceState(this.getWorkspaceSnapshot(), {
        keepalive,
        baseVersion: this.workspaceVersion,
        mode: options?.mode,
        strictVersion: options?.strictVersion,
        deletedIds: deletedSnapshot
      });
      this.workspaceVersion = res.version;
      this.lastSavedAt = new Date().toISOString();
      this.syncStatus = 'saved';
      this.syncErrorMessage = null;
      this.deletedIds = {};
      this.notifySyncMeta();
      return true;
    } catch (err: any) {
      console.error('Failed to persist workspace state to Neon Postgres:', err);
      this.syncStatus = 'error';
      this.syncErrorMessage = err?.message || 'Unable to save workspace changes';
      this.notifySyncMeta();
      return false;
    }
  }

  public async saveWorkspaceStateNow(): Promise<{ ok: boolean; error?: string }> {
    if (this.isPreviewMode) {
      return { ok: true };
    }
    if (!this.isAuthenticatedSession) {
      return { ok: true };
    }
    const ok = await this.flushWorkspaceSave(false);
    return {
      ok,
      error: ok ? undefined : (this.syncErrorMessage || 'Failed to persist changes to Neon Postgres.')
    };
  }

  public getWorkspaceSnapshot(): Record<string, any> {
    return {
      leads: this.leads,
      quotations: this.quotations,
      projects: this.projects,
      inventory: this.inventory,
      stockMovements: this.stockMovements,
      purchaseRequests: this.purchaseRequests,
      purchaseOrders: this.purchaseOrders,
      grns: this.grns,
      expenses: this.expenses,
      approvals: this.approvals,
      invoices: this.invoices,
      notifications: this.notifications,
      customers: this.customers,
      suppliers: this.suppliers,
      kanbanTasks: this.kanbanTasks,
      changeOrders: this.changeOrders,
      vaultDocs: this.vaultDocs,
      machineCatalog: this.machineCatalog,
      customerPOs: this.customerPOs,
      materialRequisitions: this.materialRequisitions,
      projectNotes: this.projectNotes,
      materialAllocations: this.materialAllocations,
      standardizedPurchases: this.standardizedPurchases,
      costSavingIncentiveRecords: this.costSavingIncentiveRecords,
      defaultIncentivePercentage: this.defaultIncentivePercentage,
      kickoffGateGroups: this.kickoffGateGroups,
      ewayBills: this.ewayBills,
      einvoiceConfig: this.einvoiceConfig,
      systemSettings: this.systemSettings,
      threeWayMatches: this.threeWayMatches,
      iprs: this.iprs,
      supplierQuotes: this.supplierQuotes,
      verticalStageTemplates: getAllVerticalStageTemplatesSnapshot()
    };
  }

  private normalizeProjects(rawProjects: Project[]): Project[] {
    return (rawProjects || []).map(p => {
      const defaultExpenseLimit = p.expenseLimit !== undefined ? p.expenseLimit : p.budgetApproved;
      const defaultPoValue = p.poValue !== undefined ? p.poValue : Math.round(defaultExpenseLimit * 1.25);
      const defaultPct = p.incentivePercentage !== undefined ? p.incentivePercentage : this.defaultIncentivePercentage;
      const defaultStatus = p.incentiveStatus || (p.progressPercent === 100 ? 'Eligible' : 'Draft');
      const defaultBudgetingMode = p.budgetingMode || 'Stage-Wise';

      let defaultStages = (p.stages && p.stages.length > 0)
        ? p.stages
        : generateDefaultStages(p.vertical, p.currentMilestone, p.status === 'Completed', p.teamMembers, p.budgetApproved);

      const verticalWeights: Record<string, number[]> = {
        'Fabrication': [0.05, 0.40, 0.27, 0.18, 0.10],
        'Machine Repair & Selling': [0.15, 0.50, 0.20, 0.15],
        'Civil Construction': [0.10, 0.25, 0.30, 0.25, 0.10],
        'Machine Shop': [0.10, 0.45, 0.30, 0.15]
      };
      const weights = verticalWeights[p.vertical] || defaultStages.map(() => 1 / Math.max(defaultStages.length, 1));

      defaultStages = defaultStages.map((stg, sIdx) => {
        let bAlloc = stg.budgetAllocated;
        if (bAlloc === undefined || bAlloc === 0) {
          bAlloc = Math.round(p.budgetApproved * (weights[sIdx] ?? (1 / Math.max(defaultStages.length, 1))));
        }
        let actCost = stg.actualCost;
        let comCost = stg.committedCost;
        if (actCost === undefined) {
          actCost = 0;
          comCost = comCost !== undefined ? comCost : 0;
        }
        return {
          ...stg,
          budgetAllocated: bAlloc,
          actualCost: actCost,
          committedCost: comCost !== undefined ? comCost : 0
        };
      });

      return backfillProjectPlanningHierarchy({
        ...p,
        poValue: defaultPoValue,
        expenseLimit: defaultExpenseLimit,
        incentivePercentage: defaultPct,
        incentiveStatus: defaultStatus,
        budgetingMode: defaultBudgetingMode,
        stages: defaultStages
      }, this.customerPOs);
    });
  }

  private applyWorkspaceSnapshot(snapshot: Record<string, any>) {
    const s = snapshot || {};
    this.leads = Array.isArray(s.leads)
      ? s.leads.map((l: Lead) => ({
          ...l,
          assignedTo: l.assignedTo && l.assignedTo.length > 0 ? l.assignedTo : (l.owner ? [l.owner] : ['Unassigned'])
        }))
      : [];
    this.quotations = Array.isArray(s.quotations) ? s.quotations : [];
    this.customerPOs = Array.isArray(s.customerPOs) ? s.customerPOs : [];
    this.inventory = Array.isArray(s.inventory) ? s.inventory : [];
    this.stockMovements = Array.isArray(s.stockMovements) ? s.stockMovements : [];
    this.purchaseRequests = Array.isArray(s.purchaseRequests) ? s.purchaseRequests : [];
    this.purchaseOrders = Array.isArray(s.purchaseOrders) ? s.purchaseOrders : [];
    this.grns = Array.isArray(s.grns) ? s.grns : [];
    this.expenses = Array.isArray(s.expenses) ? s.expenses : [];
    this.approvals = Array.isArray(s.approvals) ? s.approvals : [];
    this.invoices = Array.isArray(s.invoices) ? s.invoices : [];
    this.customers = Array.isArray(s.customers) ? s.customers : [];
    this.suppliers = Array.isArray(s.suppliers) ? s.suppliers : [];
    this.kanbanTasks = Array.isArray(s.kanbanTasks) ? s.kanbanTasks : [];
    this.changeOrders = Array.isArray(s.changeOrders) ? s.changeOrders : [];
    this.vaultDocs = Array.isArray(s.vaultDocs) ? s.vaultDocs : [];
    this.machineCatalog = Array.isArray(s.machineCatalog) && s.machineCatalog.length > 0
      ? s.machineCatalog
      : [...INITIAL_MACHINE_CATALOG];
    setPublicMachineCatalog(this.machineCatalog);
    this.materialRequisitions = Array.isArray(s.materialRequisitions) ? s.materialRequisitions : [];
    this.projectNotes = Array.isArray(s.projectNotes) ? s.projectNotes : [];
    this.materialAllocations = Array.isArray(s.materialAllocations) ? s.materialAllocations : [];
    this.standardizedPurchases = Array.isArray(s.standardizedPurchases) ? s.standardizedPurchases : [];
    this.costSavingIncentiveRecords = Array.isArray(s.costSavingIncentiveRecords)
      ? s.costSavingIncentiveRecords
      : (Array.isArray(s.incentiveRecords) ? s.incentiveRecords : []);
    this.defaultIncentivePercentage = Number(s.defaultIncentivePercentage) || 20;
    this.kickoffGateGroups = Array.isArray(s.kickoffGateGroups) && s.kickoffGateGroups.length > 0
      ? s.kickoffGateGroups
      : [...DEFAULT_KICKOFF_GATE_GROUPS];
    this.ewayBills = Array.isArray(s.ewayBills) ? s.ewayBills : [];
    this.einvoiceConfig = s.einvoiceConfig
      ? { ...DEFAULT_EINVOICE_CONFIG, ...s.einvoiceConfig }
      : { ...DEFAULT_EINVOICE_CONFIG };
    this.systemSettings = s.systemSettings
      ? { ...DEFAULT_SYSTEM_SETTINGS, ...s.systemSettings }
      : { ...DEFAULT_SYSTEM_SETTINGS };
    this.threeWayMatches = Array.isArray(s.threeWayMatches) ? s.threeWayMatches : [];
    this.iprs = Array.isArray(s.iprs) ? s.iprs : [];
    this.supplierQuotes = Array.isArray(s.supplierQuotes) ? s.supplierQuotes : [];
    hydrateVerticalStageTemplatesSnapshot(s.verticalStageTemplates || null);

    this.projects = this.normalizeProjects(Array.isArray(s.projects) ? s.projects : []);
    this.notifications = Array.isArray(s.notifications)
      ? s.notifications.map((n: AppNotification) => this.normalizeNotification(n))
      : [];
  }

  public hydrateAuthenticatedWorkspace(user: UserProfile, workspace: WorkspaceLoadResponse): void {
    this.clearLegacyLocalStorage();
    this.isHydratingSnapshot = true;
    try {
      this.authenticatedUser = { ...user };
      this.users = workspace.directory && workspace.directory.length > 0
        ? [...workspace.directory]
        : [{ ...user }];
      this.currentUserId = user.id;
      this.currentRole = user.role;
      this.businessScope = (user.role === 'Director' || user.role === 'Admin' || user.assignedBusiness === 'ALL')
        ? 'ALL'
        : user.assignedBusiness;

      this.applyWorkspaceSnapshot(workspace.state || {});
      this.workspaceVersion = workspace.version || 0;
      this.lastSavedAt = workspace.updatedAt || null;
      this.isAuthenticatedSession = true;
      this.syncStatus = 'saved';
      this.isPreviewMode = false;
      this.savedLiveSnapshot = null;
      this.savedLiveHadPendingSave = false;
    } finally {
      this.isHydratingSnapshot = false;
    }
    this.notify();
    this.notifySyncMeta();
  }

  public setStaffDirectory(directory: UserProfile[]): void {
    this.users = [...directory];
    if (this.authenticatedUser) {
      const updatedSelf = this.users.find(u => u.id === this.authenticatedUser?.id);
      if (updatedSelf) {
        this.authenticatedUser = { ...updatedSelf };
        this.currentRole = updatedSelf.role;
        if (updatedSelf.role !== 'Director' && updatedSelf.role !== 'Admin' && updatedSelf.assignedBusiness !== 'ALL') {
          this.businessScope = updatedSelf.assignedBusiness;
        }
      }
    }
    this.notify();
  }

  public async restoreWorkspaceSnapshot(snapshot: Record<string, any>): Promise<void> {
    if (this.isPreviewMode) {
      throw new Error('Exit Sample Data Preview before restoring a live workspace backup.');
    }
    if (!this.isAuthenticatedSession) {
      throw new Error('Authentication required to restore workspace data.');
    }
    if (this.currentRole !== 'Director') {
      throw new Error('Only the Managing Director can restore workspace backups.');
    }
    const previousSnapshot = this.getWorkspaceSnapshot();
    this.isHydratingSnapshot = true;
    try {
      this.applyWorkspaceSnapshot(snapshot);
    } finally {
      this.isHydratingSnapshot = false;
    }
    this.notify();
    const ok = await this.flushWorkspaceSave(false, { mode: 'restore', strictVersion: true });
    if (!ok) {
      this.isHydratingSnapshot = true;
      try {
        this.applyWorkspaceSnapshot(previousSnapshot);
      } finally {
        this.isHydratingSnapshot = false;
      }
      this.notify();
      throw new Error(this.syncErrorMessage || 'Workspace restore was rejected by the server.');
    }
  }

  public isPreviewModeActive(): boolean {
    return this.isPreviewMode;
  }

  public async enterPreviewMode(sampleSnapshot: Record<string, any>): Promise<void> {
    if (!this.isPreviewMode) {
      let hadUnsavedChanges = this.syncTimer !== null;
      if (hadUnsavedChanges && this.isAuthenticatedSession) {
        const flushed = await this.flushWorkspaceSave(false);
        hadUnsavedChanges = !flushed;
      }
      // Deep-clone once so in-place edits during preview can never mutate live memory
      this.savedLiveSnapshot = JSON.parse(JSON.stringify(this.getWorkspaceSnapshot()));
      this.savedLiveDeletedIds = JSON.parse(JSON.stringify(this.deletedIds));
      this.savedLiveWorkspaceVersion = this.workspaceVersion;
      this.savedLiveLastSavedAt = this.lastSavedAt;
      this.savedLiveSyncStatus = this.syncStatus;
      this.savedLiveSyncErrorMessage = this.syncErrorMessage;
      this.savedLiveHadPendingSave = hadUnsavedChanges;
      this.isPreviewMode = true;
      this.deletedIds = {};
      if (this.syncTimer) {
        clearTimeout(this.syncTimer);
        this.syncTimer = null;
      }
    }

    this.isHydratingSnapshot = true;
    try {
      this.applyWorkspaceSnapshot(JSON.parse(JSON.stringify(sampleSnapshot)));
    } finally {
      this.isHydratingSnapshot = false;
    }
    this.notify();
    this.notifySyncMeta();
  }

  public exitPreviewMode(): void {
    if (!this.isPreviewMode) return;
    const liveSnapshot = this.savedLiveSnapshot;
    const liveDeletedIds = this.savedLiveDeletedIds;
    const liveVersion = this.savedLiveWorkspaceVersion;
    const liveLastSavedAt = this.savedLiveLastSavedAt;
    const liveSyncStatus = this.savedLiveSyncStatus;
    const liveSyncError = this.savedLiveSyncErrorMessage;
    const shouldRescheduleSave = this.savedLiveHadPendingSave;

    this.isPreviewMode = false;
    this.savedLiveSnapshot = null;
    this.savedLiveDeletedIds = {};
    this.savedLiveHadPendingSave = false;

    this.isHydratingSnapshot = true;
    try {
      this.applyWorkspaceSnapshot(liveSnapshot || {});
      this.deletedIds = liveDeletedIds;
      this.workspaceVersion = liveVersion;
      this.lastSavedAt = liveLastSavedAt;
      this.syncStatus = liveSyncStatus;
      this.syncErrorMessage = liveSyncError;
    } finally {
      this.isHydratingSnapshot = false;
    }

    if (shouldRescheduleSave && this.isAuthenticatedSession) {
      this.syncTimer = setTimeout(() => {
        void this.flushWorkspaceSave();
      }, 450);
    }

    this.notify();
    this.notifySyncMeta();
  }

  public clearSessionAndReset(): void {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    this.isPreviewMode = false;
    this.savedLiveSnapshot = null;
    this.savedLiveDeletedIds = {};
    this.savedLiveHadPendingSave = false;
    this.clearLegacyLocalStorage();
    this.isAuthenticatedSession = false;
    this.isHydratingSnapshot = false;
    this.authenticatedUser = null;
    this.users = [];
    this.currentUserId = '';
    this.currentRole = 'Sales Lead';
    this.businessScope = 'ALL';
    this.workspaceVersion = 0;
    this.lastSavedAt = null;
    this.syncStatus = 'idle';
    this.syncErrorMessage = null;
    this.deletedIds = {};
    this.applyWorkspaceSnapshot({});
    this.notify();
    this.notifySyncMeta();
  }

  private cleanNotificationTimestamp(raw: string): string {
    const trimmed = (raw || '').trim();
    if (!trimmed) {
      return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    const broken24hMatch = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (broken24hMatch) {
      const hr = Number(broken24hMatch[1]);
      const min = broken24hMatch[2];
      if (hr >= 13 && hr <= 23) {
        return `${hr - 12}:${min} PM`;
      }
      if (hr === 0) {
        return `12:${min} AM`;
      }
      return `${hr}:${min} ${broken24hMatch[3].toUpperCase()}`;
    }
    const pure24hMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (pure24hMatch) {
      const hr = Number(pure24hMatch[1]);
      const min = pure24hMatch[2];
      if (hr >= 13 && hr <= 23) return `${hr - 12}:${min} PM`;
      if (hr === 12) return `12:${min} PM`;
      if (hr === 0) return `12:${min} AM`;
      return `${hr}:${min} AM`;
    }
    return trimmed;
  }

  private stripDecorativeEmojis(text: string): string {
    return (text || '').replace(/^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]+\s*)+/gu, '').trim();
  }

  private inferVerticalFromCode(code?: string): BusinessVertical | undefined {
    if (!code) return undefined;
    const upper = code.toUpperCase();
    if (upper.startsWith('LGT-CIV-')) return 'Civil Construction';
    if (upper.startsWith('LGT-FAB-')) return 'Fabrication';
    if (upper.startsWith('LGT-MCH-')) return 'Machine Shop';
    if (upper.startsWith('LGT-REP-')) return 'Machine Repair & Selling';
    return undefined;
  }

  resolveNotificationVertical(notif: AppNotification): BusinessVertical | undefined {
    const explicit = notif.metadata?.vertical;
    if (
      explicit === 'Civil Construction' ||
      explicit === 'Fabrication' ||
      explicit === 'Machine Shop' ||
      explicit === 'Machine Repair & Selling'
    ) {
      return explicit;
    }

    const combined = `${notif.title} ${notif.message}`;
    const projCode =
      notif.metadata?.projectCode ||
      combined.match(/\b(LGT-(?:CIV|FAB|MCH|REP)-\d{4}-\d+)\b/i)?.[1];
    if (projCode) {
      const proj = this.projects.find(p => p.code.toUpperCase() === projCode.toUpperCase());
      if (proj) return proj.vertical;
      const byPrefix = this.inferVerticalFromCode(projCode);
      if (byPrefix) return byPrefix;
    }

    const quoteCode =
      notif.metadata?.quotationNumber ||
      combined.match(/\b(LGT-QT-\d{4}-\d+)\b/i)?.[1];
    if (quoteCode) {
      const quote = this.quotations.find(q => q.quotationNumber.toUpperCase() === quoteCode.toUpperCase());
      if (quote) return quote.vertical;
    }

    const invCode =
      notif.metadata?.invoiceNumber ||
      combined.match(/\b(LGT-INV-\d{4}-\d+)\b/i)?.[1];
    if (invCode) {
      const inv = this.invoices.find(i => i.invoiceNumber.toUpperCase() === invCode.toUpperCase());
      if (inv?.vertical) return inv.vertical;
      if (inv?.projectCode) {
        const invProj = this.projects.find(p => p.code === inv.projectCode);
        if (invProj) return invProj.vertical;
        const byPrefix = this.inferVerticalFromCode(inv.projectCode);
        if (byPrefix) return byPrefix;
      }
    }

    const poCode =
      notif.metadata?.poNumber ||
      combined.match(/\b(LGT-SPO-\d{4}-\d+)\b/i)?.[1];
    if (poCode) {
      const po = this.purchaseOrders.find(p => p.poNumber.toUpperCase() === poCode.toUpperCase());
      if (po?.vertical) return po.vertical;
      if (po?.projectCode) {
        const poProj = this.projects.find(p => p.code === po.projectCode);
        if (poProj) return poProj.vertical;
        const byPrefix = this.inferVerticalFromCode(po.projectCode);
        if (byPrefix) return byPrefix;
      }
    }

    const projMatch = this.projects.find(p =>
      combined.toLowerCase().includes(p.name.toLowerCase()) ||
      combined.toLowerCase().includes(p.customerName.toLowerCase())
    );
    if (projMatch) return projMatch.vertical;

    return undefined;
  }

  private normalizeNotification(notif: AppNotification): AppNotification {
    const cleanTitle = this.stripDecorativeEmojis(notif.title);
    const combined = `${cleanTitle} ${notif.message}`;
    const extractedCode =
      notif.metadata?.projectCode ||
      combined.match(/\b(LGT-(?:CIV|FAB|MCH|REP)-\d{4}-\d+)\b/i)?.[1]?.toUpperCase();
    const extractedQuote =
      notif.metadata?.quotationNumber ||
      combined.match(/\b(LGT-QT-\d{4}-\d+)\b/i)?.[1]?.toUpperCase();
    const extractedInvoice =
      notif.metadata?.invoiceNumber ||
      combined.match(/\b(LGT-INV-\d{4}-\d+)\b/i)?.[1]?.toUpperCase();
    const extractedPo =
      notif.metadata?.poNumber ||
      combined.match(/\b(LGT-SPO-\d{4}-\d+)\b/i)?.[1]?.toUpperCase();

    let normalizedType = notif.type;
    let subCategory = notif.metadata?.subCategory;
    let progressPercent = notif.metadata?.progressPercent;

    if (/^Lead Assigned:/i.test(cleanTitle)) {
      normalizedType = 'approval';
      subCategory = subCategory || 'lead_assigned';
    } else if (/^Budget Mode Updated:/i.test(cleanTitle)) {
      normalizedType = 'budget';
      subCategory = subCategory || 'budget_update';
    } else if (/^Project Kickoff:/i.test(cleanTitle)) {
      subCategory = subCategory || 'project_kickoff';
    } else if (/milestone\s+(completed|advanced)/i.test(cleanTitle)) {
      normalizedType = 'milestone';
      subCategory = subCategory || 'milestone_completed';
      if (progressPercent === undefined) {
        const pctMatch = notif.message.match(/(\d{1,3})%/);
        if (pctMatch) progressPercent = Number(pctMatch[1]);
      }
    } else if (/purchase authorization/i.test(cleanTitle)) {
      normalizedType = 'approval';
      subCategory = subCategory || 'purchase_request';
    } else if (/material allocation/i.test(cleanTitle)) {
      normalizedType = 'approval';
      subCategory = subCategory || 'material_allocation';
    } else if (/budget breach|po (?:auto-)?locked/i.test(cleanTitle)) {
      normalizedType = 'budget';
      subCategory = subCategory || 'budget_lock';
    } else if (/budget warning|budget increase|stage budget/i.test(cleanTitle)) {
      normalizedType = 'budget';
      subCategory = subCategory || 'budget_warning';
    } else if (/commercial approval|revision approval|approval (?:approved|rejected)/i.test(cleanTitle)) {
      normalizedType = 'approval';
      subCategory = subCategory || 'commercial_approval';
    } else if (/cost-saving incentive/i.test(cleanTitle)) {
      normalizedType = 'approval';
      subCategory = subCategory || 'incentive_claim';
    } else if (/scope change/i.test(cleanTitle)) {
      subCategory = subCategory || 'scope_change';
    } else if (/purchase order issued|proof of purchase/i.test(cleanTitle)) {
      subCategory = subCategory || 'po_issued';
    } else if (/invoice overdue/i.test(cleanTitle)) {
      normalizedType = 'invoice';
      subCategory = subCategory || 'invoice_overdue';
    } else if (/tax invoice issued|expense logged/i.test(cleanTitle)) {
      subCategory = subCategory || 'invoice_issued';
    } else if (/payment received/i.test(cleanTitle)) {
      subCategory = subCategory || 'payment_received';
    } else if (/3-way|credit note/i.test(cleanTitle)) {
      subCategory = subCategory || 'three_way_match';
    } else if (/goods receipt/i.test(cleanTitle)) {
      normalizedType = 'stock';
      subCategory = subCategory || 'grn_receipt';
    } else if (/blocker/i.test(cleanTitle)) {
      normalizedType = 'blocker';
      subCategory = subCategory || 'site_blocker';
    } else if (/web rfq/i.test(cleanTitle)) {
      subCategory = subCategory || 'web_rfq';
    }

    const enrichedInput: AppNotification = {
      ...notif,
      type: normalizedType,
      title: cleanTitle,
      timestamp: this.cleanNotificationTimestamp(notif.timestamp),
      metadata: {
        ...notif.metadata,
        ...(subCategory ? { subCategory } : {}),
        ...(extractedCode ? { projectCode: extractedCode } : {}),
        ...(extractedQuote ? { quotationNumber: extractedQuote } : {}),
        ...(extractedInvoice ? { invoiceNumber: extractedInvoice } : {}),
        ...(extractedPo ? { poNumber: extractedPo } : {}),
        ...(progressPercent !== undefined ? { progressPercent } : {})
      }
    };

    const resolvedVertical = this.resolveNotificationVertical(enrichedInput);
    if (resolvedVertical && enrichedInput.metadata) {
      enrichedInput.metadata.vertical = resolvedVertical;
    }

    return enrichedInput;
  }

  subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  subscribeSyncMeta(listener: () => void) {
    this.syncMetaListeners.push(listener);
    return () => {
      this.syncMetaListeners = this.syncMetaListeners.filter(l => l !== listener);
    };
  }

  private bumpDataRevision() {
    this.dataRevision += 1;
    this.computedCache.clear();
  }

  public getDataRevision(): number {
    return this.dataRevision;
  }

  private getCachedComputed<T>(key: string, compute: () => T): T {
    const cacheKey = `${this.dataRevision}:${key}`;
    if (this.computedCache.has(cacheKey)) {
      return this.computedCache.get(cacheKey) as T;
    }
    const value = compute();
    this.computedCache.set(cacheKey, value);
    return value;
  }

  private getLookupIndexes() {
    return this.getCachedComputed('lookupIndexes', () => {
      const projectById = new Map<string, Project>();
      const projectByCode = new Map<string, Project>();
      for (const p of this.projects) {
        projectById.set(p.id, p);
        projectByCode.set(p.code, p);
      }
      const poByNumber = new Map<string, PurchaseOrder>();
      for (const po of this.purchaseOrders) {
        poByNumber.set(po.poNumber, po);
      }
      const invoiceById = new Map<string, CustomerInvoice>();
      for (const inv of this.invoices) {
        invoiceById.set(inv.id, inv);
      }
      const inventoryById = new Map<string, InventoryItem>();
      for (const item of this.inventory) {
        inventoryById.set(item.id, item);
      }
      const quoteByNumber = new Map<string, Quotation>();
      for (const q of this.quotations) {
        quoteByNumber.set(q.quotationNumber, q);
      }
      return {
        projectById,
        projectByCode,
        poByNumber,
        invoiceById,
        inventoryById,
        quoteByNumber,
      };
    });
  }

  private notify() {
    this.bumpDataRevision();
    this.listeners.forEach(l => l());
  }

  private notifySyncMeta() {
    this.syncMetaListeners.forEach(l => l());
  }

  // Multi-Business & User Scoping Management
  getBusinessUnits(): BusinessUnit[] {
    return BUSINESS_UNITS;
  }

  getUsers(): UserProfile[] {
    return [...this.users];
  }

  getCurrentUser(): UserProfile {
    return this.users.find(u => u.id === this.currentUserId) || this.authenticatedUser || UNAUTHENTICATED_PROFILE;
  }

  setCurrentUser(userId: string) {
    // Client-side user impersonation is disabled in production; only server-hydrated session sets active user.
    if (this.authenticatedUser && this.authenticatedUser.id === userId) {
      this.currentUserId = this.authenticatedUser.id;
      this.currentRole = this.authenticatedUser.role;
      this.notify();
    }
  }

  getEffectiveScope(): BusinessScope {
    const user = this.getCurrentUser();
    if (user.role !== 'Director' && user.role !== 'Admin' && user.assignedBusiness !== 'ALL') {
      return user.assignedBusiness;
    }
    return this.businessScope;
  }

  getBusinessScope(): BusinessScope {
    return this.getEffectiveScope();
  }

  setBusinessScope(scope: BusinessScope) {
    const user = this.getCurrentUser();
    // Only Director / Admin / global ALL users can switch the viewed business division scope
    if (user.role === 'Director' || user.role === 'Admin' || user.assignedBusiness === 'ALL') {
      this.businessScope = scope;
      this.notify();
    }
  }

  isDirector(): boolean {
    return this.currentRole === 'Director';
  }

  getCurrentRole(): UserRole {
    return this.currentRole;
  }

  setRole(_role: UserRole) {
    // Role switching in client memory is disabled in production; roles are managed server-side via Master Data.
  }

  // Scoped Data Getters (defaults to current active scope, returns all if 'ALL')
  getProjects(scope?: BusinessScope): Project[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.projects];
    }
    return this.projects.filter(p => p.vertical === targetScope);
  }
  getAllProjects(): Project[] {
    return [...this.projects];
  }

  getLeads(scope?: BusinessScope): Lead[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.leads];
    }
    return this.leads.filter(l => l.vertical === targetScope);
  }
  getAllLeads(): Lead[] {
    return [...this.leads];
  }

  getQuotations(scope?: BusinessScope): Quotation[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.quotations];
    }
    return this.quotations.filter(q => q.vertical === targetScope);
  }
  getAllQuotations(): Quotation[] {
    return [...this.quotations];
  }

  getInventory(scope?: BusinessScope): InventoryItem[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.inventory];
    }
    return this.inventory.filter(i => !i.vertical || i.vertical === targetScope);
  }
  getAllInventory(): InventoryItem[] {
    return [...this.inventory];
  }

  getPurchaseRequests(scope?: BusinessScope): PurchaseRequest[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.purchaseRequests];
    }
    const { projectByCode, projectById } = this.getLookupIndexes();
    return this.purchaseRequests.filter(pr => {
      const proj = (pr.projectCode ? projectByCode.get(pr.projectCode) : undefined)
        ?? (pr.projectId ? projectById.get(pr.projectId) : undefined);
      return proj?.vertical === targetScope;
    });
  }

  getPurchaseOrders(scope?: BusinessScope): PurchaseOrder[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.purchaseOrders];
    }
    const { projectByCode, projectById } = this.getLookupIndexes();
    return this.purchaseOrders.filter(po => {
      if (po.vertical) return po.vertical === targetScope;
      const proj = (po.projectCode ? projectByCode.get(po.projectCode) : undefined)
        ?? (po.projectId ? projectById.get(po.projectId) : undefined);
      return proj?.vertical === targetScope;
    });
  }
  getAllPurchaseOrders(): PurchaseOrder[] {
    return [...this.purchaseOrders];
  }

  getGoodsReceiptNotes(scope?: BusinessScope): GoodsReceiptNote[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.grns];
    }
    const { poByNumber, projectByCode } = this.getLookupIndexes();
    return this.grns.filter(grn => {
      const po = poByNumber.get(grn.poNumber);
      if (po && po.vertical) return po.vertical === targetScope;
      const proj = po?.projectCode ? projectByCode.get(po.projectCode) : undefined;
      return proj?.vertical === targetScope;
    });
  }

  getProjectExpenses(scope?: BusinessScope): ProjectExpense[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.expenses];
    }
    const { projectByCode, projectById } = this.getLookupIndexes();
    return this.expenses.filter(exp => {
      if (exp.vertical) return exp.vertical === targetScope;
      const proj = (exp.projectCode ? projectByCode.get(exp.projectCode) : undefined)
        ?? (exp.projectId ? projectById.get(exp.projectId) : undefined);
      return proj?.vertical === targetScope;
    });
  }
  getAllProjectExpenses(): ProjectExpense[] {
    return [...this.expenses];
  }
  getExpenses(): ProjectExpense[] {
    return [...this.expenses];
  }

  getApprovals(scope?: BusinessScope): ApprovalRequest[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.approvals];
    }
    const { projectByCode, quoteByNumber } = this.getLookupIndexes();
    return this.approvals.filter(appr => {
      if (!appr.projectCode) return true;
      const proj = projectByCode.get(appr.projectCode);
      if (proj) return proj.vertical === targetScope;
      const quote = quoteByNumber.get(appr.projectCode);
      if (quote) return quote.vertical === targetScope;
      return true;
    });
  }

  getInvoices(scope?: BusinessScope): CustomerInvoice[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.invoices];
    }
    const { projectByCode, projectById } = this.getLookupIndexes();
    return this.invoices.filter(inv => {
      if (inv.vertical) return inv.vertical === targetScope;
      const proj = (inv.projectCode ? projectByCode.get(inv.projectCode) : undefined)
        ?? (inv.projectId ? projectById.get(inv.projectId) : undefined);
      return proj?.vertical === targetScope;
    });
  }
  getAllInvoices(): CustomerInvoice[] {
    return [...this.invoices];
  }

  getEWayBills(scope?: BusinessScope): EWayBillRecord[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.ewayBills];
    }
    const { invoiceById, projectByCode } = this.getLookupIndexes();
    return this.ewayBills.filter(ewb => {
      const inv = invoiceById.get(ewb.invoiceId);
      if (inv?.vertical) return inv.vertical === targetScope;
      const proj = ewb.projectCode ? projectByCode.get(ewb.projectCode) : undefined;
      return proj?.vertical === targetScope;
    });
  }

  getAllEWayBills(): EWayBillRecord[] {
    return [...this.ewayBills];
  }

  addEWayBill(bill: EWayBillRecord) {
    this.ewayBills.unshift(bill);
    // Link to invoice if matching
    const matchingInvIndex = this.invoices.findIndex(i => i.id === bill.invoiceId || i.invoiceNumber === bill.invoiceNumber);
    if (matchingInvIndex !== -1) {
      this.invoices[matchingInvIndex] = {
        ...this.invoices[matchingInvIndex],
        ewbNumber: bill.ewbNumber,
        ewbStatus: 'Active',
        ewbValidUpto: bill.validUpto,
        transporterId: bill.transporterId,
        transporterName: bill.transporterName,
        vehicleNumber: bill.vehicleNumber,
        distanceKm: bill.distanceKm,
        dispatchFrom: bill.dispatchFromAddress,
        dispatchTo: bill.shipToAddress,
        hsnCode: bill.hsnCode,
        generatedVia: bill.generatedVia
      };
    }
    this.saveToStorage();
  }

  updateEWayBill(id: string, updates: Partial<EWayBillRecord>) {
    const idx = this.ewayBills.findIndex(b => b.id === id);
    if (idx !== -1) {
      this.ewayBills[idx] = { ...this.ewayBills[idx], ...updates };
      if (updates.vehicleNumber) {
        const invIdx = this.invoices.findIndex(i => i.id === this.ewayBills[idx].invoiceId);
        if (invIdx !== -1) {
          this.invoices[invIdx] = { ...this.invoices[invIdx], vehicleNumber: updates.vehicleNumber };
        }
      }
      this.saveToStorage();
    }
  }

  cancelEWayBill(id: string, cancelReason: string) {
    const idx = this.ewayBills.findIndex(b => b.id === id);
    if (idx !== -1) {
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      this.ewayBills[idx] = {
        ...this.ewayBills[idx],
        status: 'CANCELLED',
        cancelReason,
        cancelDate: now
      };
      const invIdx = this.invoices.findIndex(i => i.id === this.ewayBills[idx].invoiceId);
      if (invIdx !== -1) {
        this.invoices[invIdx] = {
          ...this.invoices[invIdx],
          ewbStatus: 'Cancelled'
        };
      }
      this.saveToStorage();
    }
  }

  getEInvoiceConfig(): EInvoiceApiConfig {
    return { ...this.einvoiceConfig };
  }

  updateEInvoiceConfig(updates: Partial<EInvoiceApiConfig>) {
    this.einvoiceConfig = { ...this.einvoiceConfig, ...updates };
    this.saveToStorage();
  }

  getSystemSettings(): SystemSettings {
    return { ...this.systemSettings };
  }

  updateSystemSettings(updates: Partial<SystemSettings>): SystemSettings {
    this.systemSettings = { ...this.systemSettings, ...updates };
    if (updates.companyGstin) {
      this.einvoiceConfig = { ...this.einvoiceConfig, gstin: updates.companyGstin };
    }
    if (updates.companyAddress) {
      this.einvoiceConfig = { ...this.einvoiceConfig, plantAddress: updates.companyAddress };
    }
    this.saveToStorage();
    return { ...this.systemSettings };
  }

  getSupplierQuotes(): SupplierQuoteRecord[] {
    return [...this.supplierQuotes];
  }

  addSupplierQuote(input: {
    requisitionNumber?: string;
    projectCode?: string;
    itemName: string;
    uom: string;
    qty: number;
    vendorName: string;
    vendorRating?: number;
    unitPrice: number;
    leadTimeDays: number;
    paymentTerms: string;
    gstComplianceVerified?: boolean;
    warrantyTerms?: string;
  }): { success: boolean; quote?: SupplierQuoteRecord; error?: string } {
    if (!['Director', 'Procurement Officer', 'Project Manager', 'Admin'].includes(this.currentRole)) {
      return { success: false, error: 'Unauthorized to record supplier quotes.' };
    }
    if (!input.itemName.trim() || !input.vendorName.trim() || input.qty <= 0 || input.unitPrice <= 0 || input.leadTimeDays < 0) {
      return { success: false, error: 'Item name, Vendor name, Qty > 0, and Unit Price > 0 are required.' };
    }
    const newQuote: SupplierQuoteRecord = {
      id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requisitionNumber: input.requisitionNumber?.trim() || undefined,
      projectCode: input.projectCode?.trim() || undefined,
      itemName: input.itemName.trim(),
      uom: input.uom.trim() || 'Nos',
      qty: Number(input.qty),
      vendorName: input.vendorName.trim(),
      vendorRating: Number.isFinite(Number(input.vendorRating)) ? Math.min(5, Math.max(1, Number(input.vendorRating))) : 4.5,
      unitPrice: Number(input.unitPrice),
      leadTimeDays: Number(input.leadTimeDays),
      paymentTerms: input.paymentTerms.trim() || '30 Days Net',
      gstComplianceVerified: input.gstComplianceVerified ?? true,
      warrantyTerms: input.warrantyTerms?.trim() || undefined,
      quotedDate: new Date().toISOString().split('T')[0],
      status: 'Active'
    };
    this.supplierQuotes.unshift(newQuote);
    this.saveToStorage();
    return { success: true, quote: newQuote };
  }

  awardSupplierQuote(quoteId: string, awardedPoNumber?: string): { success: boolean; quote?: SupplierQuoteRecord; error?: string } {
    if (!['Director', 'Procurement Officer', 'Project Manager'].includes(this.currentRole)) {
      return { success: false, error: 'Unauthorized to award supplier quotes.' };
    }
    const target = this.supplierQuotes.find(q => q.id === quoteId);
    if (!target) return { success: false, error: 'Supplier quote not found.' };
    this.supplierQuotes = this.supplierQuotes.map(q => {
      if (q.id === quoteId) {
        return { ...q, status: 'Awarded' as const, awardedPoNumber: awardedPoNumber || q.awardedPoNumber };
      }
      if (
        q.itemName.toLowerCase() === target.itemName.toLowerCase() &&
        (q.projectCode || '') === (target.projectCode || '') &&
        q.status === 'Active'
      ) {
        return { ...q, status: 'Archived' as const };
      }
      return q;
    });
    this.saveToStorage();
    return { success: true, quote: this.supplierQuotes.find(q => q.id === quoteId) };
  }

  archiveSupplierQuote(quoteId: string): boolean {
    if (!['Director', 'Procurement Officer', 'Project Manager', 'Admin'].includes(this.currentRole)) {
      return false;
    }
    this.supplierQuotes = this.supplierQuotes.map(q => (q.id === quoteId ? { ...q, status: 'Archived' as const } : q));
    this.saveToStorage();
    return true;
  }

  getThreeWayMatches(): ThreeWayMatchRecord[] {
    return [...this.threeWayMatches];
  }

  recordVendorBillForThreeWayMatch(
    matchId: string,
    input: {
      supplierInvoiceNumber: string;
      supplierBillDate?: string;
      invoiceBilledQty: number;
      invoiceBilledRate: number;
    }
  ): { success: boolean; record?: ThreeWayMatchRecord; message: string } {
    if (!['Director', 'Finance Lead', 'Procurement Officer'].includes(this.currentRole)) {
      return { success: false, message: 'Only Finance Lead, Procurement Officer, or Managing Director can log vendor invoices.' };
    }
    const target = this.threeWayMatches.find(m => m.id === matchId);
    if (!target) return { success: false, message: '3-Way Match record not found.' };
    if (target.status === 'Payment Settled') {
      return { success: false, message: 'Cannot edit a 3-Way Match record that is already Payment Settled.' };
    }
    if (!input.supplierInvoiceNumber.trim() || input.invoiceBilledQty < 0 || input.invoiceBilledRate <= 0) {
      return { success: false, message: 'Valid supplier invoice number, billed quantity >= 0, and billed rate > 0 are required.' };
    }

    const billedQty = Number(input.invoiceBilledQty);
    const billedRate = Number(input.invoiceBilledRate);
    const varianceQty = Number((billedQty - target.grnAcceptedQty).toFixed(2));
    const varianceRate = Number((billedRate - target.poRate).toFixed(2));
    const totalBilledAmount = Number((billedQty * billedRate).toFixed(2));

    const discrepancyParts: string[] = [];
    if (varianceQty !== 0) {
      discrepancyParts.push(`Qty Mismatch: Invoice billed ${billedQty} vs GRN accepted ${target.grnAcceptedQty} ${target.uom || 'Nos'}.`);
    }
    if (varianceRate !== 0) {
      discrepancyParts.push(`Rate Variance: Invoice rate ₹${billedRate.toLocaleString('en-IN')} vs PO rate ₹${target.poRate.toLocaleString('en-IN')}.`);
    }
    const hasDiscrepancy = discrepancyParts.length > 0;

    const updatedRecord: ThreeWayMatchRecord = {
      ...target,
      supplierInvoiceNumber: input.supplierInvoiceNumber.trim(),
      supplierBillDate: input.supplierBillDate || target.supplierBillDate || new Date().toISOString().split('T')[0],
      invoiceBilledQty: billedQty,
      invoiceBilledRate: billedRate,
      totalBilledAmount,
      varianceQty,
      varianceRate,
      verifiedBy: this.getCurrentUser()?.name || this.currentRole,
      status: hasDiscrepancy ? 'Discrepancy Flagged' : 'Matched - Approved',
      discrepancyReason: hasDiscrepancy ? discrepancyParts.join(' ') : undefined
    };

    this.threeWayMatches = this.threeWayMatches.map(m => (m.id === matchId ? updatedRecord : m));
    this.saveToStorage();
    return {
      success: true,
      record: updatedRecord,
      message: hasDiscrepancy
        ? `Vendor bill logged with discrepancy hold (${discrepancyParts.join(' ')})`
        : `✓ Vendor bill #${updatedRecord.supplierInvoiceNumber} matched 100% against PO & GRN.`
    };
  }

  applyThreeWayCreditNote(matchId: string): { success: boolean; message: string } {
    if (!['Director', 'Finance Lead'].includes(this.currentRole)) {
      return { success: false, message: 'Only Finance Lead or Managing Director can apply a 3-Way Match Credit Note.' };
    }
    const target = this.threeWayMatches.find(m => m.id === matchId);
    if (!target) return { success: false, message: '3-Way Match record not found.' };
    if (target.status === 'Payment Settled') {
      return { success: false, message: 'Cannot apply Credit Note after payment is settled.' };
    }

    const reconciledRate = Math.min(target.invoiceBilledRate, target.poRate > 0 ? target.poRate : target.invoiceBilledRate);
    const adjustedTotal = Number((target.grnAcceptedQty * reconciledRate).toFixed(2));
    this.threeWayMatches = this.threeWayMatches.map(m => {
      if (m.id === matchId) {
        return {
          ...m,
          invoiceBilledQty: m.grnAcceptedQty,
          invoiceBilledRate: reconciledRate,
          totalBilledAmount: adjustedTotal,
          varianceQty: 0,
          varianceRate: 0,
          verifiedBy: this.getCurrentUser()?.name || this.currentRole,
          status: 'Matched - Approved' as const,
          discrepancyReason: `Adjusted: Credit Note applied (${m.varianceQty !== 0 ? `${m.varianceQty} qty` : ''}${m.varianceQty !== 0 && m.varianceRate !== 0 ? ' & ' : ''}${m.varianceRate !== 0 ? `rate ₹${m.varianceRate}` : ''}) against ${m.grnNumber}.`
        };
      }
      return m;
    });
    this.addNotification({
      type: 'invoice',
      title: 'Credit Note Applied to Vendor Bill',
      message: `Variance reconciled against ${target.grnNumber}. Bill is now 3-Way Matched and ready for payment clearance.`,
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'three_way_match',
        projectCode: target.projectCode,
        poNumber: target.poNumber
      }
    });
    this.saveToStorage();
    return { success: true, message: `✓ Credit Note applied against ${target.grnNumber}. Ready for RTGS settlement.` };
  }

  approveThreeWayMatchPayment(matchId: string): { success: boolean; message: string } {
    if (!['Director', 'Finance Lead'].includes(this.currentRole)) {
      return { success: false, message: 'Only Finance Lead or Managing Director can approve 3-Way Match vendor settlement.' };
    }
    const target = this.threeWayMatches.find(m => m.id === matchId);
    if (!target) return { success: false, message: '3-Way Match record not found.' };
    if (target.status === 'Discrepancy Flagged') {
      return { success: false, message: 'Payment blocked: Apply Vendor Credit Note or resolve invoice discrepancy first.' };
    }
    if (target.status === 'Payment Settled') {
      return { success: false, message: 'Vendor bill is already Payment Settled.' };
    }
    const linkedPo = this.purchaseOrders.find(p => p.poNumber === target.poNumber);
    const paymentRef = `UTR/SBI/${Date.now().toString().slice(-8)}`;
    this.threeWayMatches = this.threeWayMatches.map(m => {
      if (m.id === matchId) {
        return {
          ...m,
          status: 'Payment Settled' as const,
          verifiedBy: this.getCurrentUser()?.name || this.currentRole,
          paymentRef
        };
      }
      return m;
    });
    this.addNotification({
      type: 'approval',
      title: `Vendor Bill 3-Way Matched & Disbursed (${target.poNumber})`,
      message: 'Approved for electronic RTGS payment following 3-way quantity & rate verification.',
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'three_way_match',
        projectCode: linkedPo?.projectCode || target.projectCode,
        poNumber: target.poNumber,
        vertical: linkedPo?.vertical,
        amount: target.totalBilledAmount
      }
    });
    this.saveToStorage();
    return { success: true, message: `✓ Settlement approved for ${target.poNumber} (${paymentRef}).` };
  }

  updateInvoiceEInvoiceDetails(invoiceId: string, details: Partial<CustomerInvoice>) {
    const idx = this.invoices.findIndex(i => i.id === invoiceId || i.invoiceNumber === invoiceId);
    if (idx !== -1) {
      this.invoices[idx] = { ...this.invoices[idx], ...details };
      this.saveToStorage();
    }
  }

  addInvoice(invoice: CustomerInvoice): CustomerInvoice {
    this.invoices.unshift(invoice);
    this.addNotification({
      type: 'invoice',
      title: `Tax Invoice Issued: ${invoice.invoiceNumber}`,
      message: `${invoice.customerName} billed for ₹${(invoice.totalAmount / 100000).toFixed(2)}L [${invoice.milestoneTitle}].`,
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'invoice_issued',
        projectId: invoice.projectId,
        projectCode: invoice.projectCode,
        vertical: invoice.vertical,
        customerName: invoice.customerName,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.totalAmount
      }
    });
    this.saveToStorage();
    return invoice;
  }

  deleteInvoice(invoiceId: string): boolean {
    const target = this.invoices.find(i => i.id === invoiceId || i.invoiceNumber === invoiceId);
    if (target) {
      this.trackDeletedId('invoices', target.id);
      this.invoices = this.invoices.filter(i => i.id !== target.id);
      this.saveToStorage();
      return true;
    }
    return false;
  }

  markInvoicePaid(invoiceId: string, paymentRef?: string): boolean {
    const inv = this.invoices.find(i => i.id === invoiceId || i.invoiceNumber === invoiceId);
    if (!inv || inv.invoiceType === 'Proforma Invoice' || inv.status === 'Converted' || inv.status === 'Paid') {
      return false;
    }
    const remaining = inv.balanceDue > 0 ? inv.balanceDue : Math.max(0, Number((inv.totalAmount - inv.amountPaid).toFixed(2)));
    const actor = this.getCurrentUser()?.name || this.currentRole;
    if (remaining > 0) {
      const rec: CustomerPaymentRecord = {
        id: `pay-${Date.now()}`,
        paymentDate: new Date().toISOString().split('T')[0],
        amount: remaining,
        paymentMode: 'Bank Transfer',
        transactionRef: (paymentRef || '').trim() || `SETTLED-${inv.invoiceNumber}`,
        recordedBy: actor,
        notes: 'Full invoice settlement'
      };
      inv.paymentHistory = [rec, ...(inv.paymentHistory || [])];
    }
    inv.amountPaid = inv.totalAmount;
    inv.balanceDue = 0;
    inv.status = 'Paid';
    this.addNotification({
      type: 'invoice',
      title: `Payment Received: ${inv.invoiceNumber}`,
      message: `Full settlement of ₹${(inv.totalAmount / 100000).toFixed(2)}L recorded for ${inv.customerName}${paymentRef ? ` (Ref: ${paymentRef})` : ''}.`,
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'payment_received',
        projectId: inv.projectId,
        projectCode: inv.projectCode,
        vertical: inv.vertical,
        customerName: inv.customerName,
        invoiceNumber: inv.invoiceNumber,
        amount: inv.totalAmount
      }
    });
    this.saveToStorage();
    return true;
  }

  getStockMovements(scope?: BusinessScope): StockMovement[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.stockMovements];
    }
    const { projectByCode, inventoryById } = this.getLookupIndexes();
    return this.stockMovements.filter(sm => {
      const proj = sm.projectCode ? projectByCode.get(sm.projectCode) : undefined;
      if (proj) return proj.vertical === targetScope;
      const item = inventoryById.get(sm.itemId);
      return item?.vertical === targetScope;
    });
  }

  getNotifications(scope?: BusinessScope): AppNotification[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.notifications];
    }
    return this.notifications.filter(n => {
      const vertical = this.resolveNotificationVertical(n);
      if (!vertical) return true;
      return vertical === targetScope;
    });
  }

  getAllNotifications(): AppNotification[] {
    return [...this.notifications];
  }

  // Multi-Business Executive Analytics Summary
  getBusinessMetricsSummary() {
    return this.getCachedComputed('businessMetricsSummary', () => {
      const units = this.getBusinessUnits();
      const { projectByCode } = this.getLookupIndexes();

      const verticalSummaries = units.map(unit => {
        const projects = this.projects.filter(p => p.vertical === unit.name);
        const quotes = this.quotations.filter(q => q.vertical === unit.name && q.isCurrent);
        const leads = this.leads.filter(l => l.vertical === unit.name);
        const invoices = this.invoices.filter(i => {
          if (!isStatutoryTaxInvoice(i)) return false;
          if (i.vertical) return i.vertical === unit.name;
          return projectByCode.get(i.projectCode)?.vertical === unit.name;
        });
        const pos = this.purchaseOrders.filter(po => {
          if (po.vertical) return po.vertical === unit.name;
          return projectByCode.get(po.projectCode)?.vertical === unit.name;
        });
        const exps = this.expenses.filter(e => {
          if (e.vertical) return e.vertical === unit.name;
          return projectByCode.get(e.projectCode)?.vertical === unit.name;
        });

        const invoicedRevenue = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
        const totalCosts = pos.reduce((sum, po) => sum + po.totalAmount, 0) + exps.reduce((sum, e) => sum + e.amount, 0);
        const netProfit = invoicedRevenue - totalCosts;
        const marginPercent = invoicedRevenue > 0 ? (netProfit / invoicedRevenue) * 100 : 0;

        const activeProjects = projects.filter(p => p.status === 'Active' || p.status === 'At Risk');
        const blockers = projects.filter(p => Boolean(p.mainBlocker));
        const marginFloor = this.systemSettings.marginFloor ?? 20;
        const status: 'Healthy' | 'At Risk' | 'On Track' = blockers.length > 0 ? 'At Risk' : (marginPercent >= marginFloor ? 'Healthy' : 'On Track');

        return {
          unit,
          invoicedRevenue,
          totalCosts,
          netProfit,
          marginPercent: Number(marginPercent.toFixed(1)),
          activeProjectsCount: activeProjects.length,
          quotationsCount: quotes.length,
          leadsCount: leads.length,
          blockersCount: blockers.length,
          status
        };
      });

      const totalGroupIncome = verticalSummaries.reduce((sum, v) => sum + v.invoicedRevenue, 0);
      const totalGroupExpense = verticalSummaries.reduce((sum, v) => sum + v.totalCosts, 0);
      const totalGroupProfit = totalGroupIncome - totalGroupExpense;
      const avgGroupMargin = totalGroupIncome > 0 ? (totalGroupProfit / totalGroupIncome) * 100 : 0;
      const totalActiveProjects = verticalSummaries.reduce((sum, v) => sum + v.activeProjectsCount, 0);
      const totalBlockers = verticalSummaries.reduce((sum, v) => sum + v.blockersCount, 0);

      return {
        group: {
          totalIncome: totalGroupIncome,
          totalExpense: totalGroupExpense,
          netProfit: totalGroupProfit,
          avgMarginPercent: Number(avgGroupMargin.toFixed(1)),
          totalActiveProjects,
          totalBlockers
        },
        verticals: verticalSummaries
      };
    });
  }

  // Goods Receipt Note (GRN) Creation, Stock Receiving & Tax-Matched PO Commitment Reconciliation
  createGoodsReceiptNote(input: {
    poNumber: string;
    supplierName: string;
    challanNumber: string;
    warehouseLocation: string;
    receivedBy: string;
    photoAttachment?: TaskProofAttachment;
    items: {
      itemName: string;
      orderedQty: number;
      receivedQty: number;
      acceptedQty: number;
      rejectedQty: number;
      discrepancyNote?: string;
    }[];
  }): { success: boolean; grn?: GoodsReceiptNote; error?: string } {
    if (!input.challanNumber.trim() || !input.receivedBy.trim() || input.items.length === 0) {
      return { success: false, error: 'Challan number, Receiver name, and at least one item row are required.' };
    }

    const po = this.purchaseOrders.find(p => p.poNumber === input.poNumber);
    if (!po) {
      return { success: false, error: `Purchase Order "${input.poNumber}" was not found.` };
    }
    if (po.status === 'Locked: Overrun' || po.status === 'Pending Approval') {
      return { success: false, error: `PO ${po.poNumber} is locked (${po.status}) and cannot receive deliveries yet.` };
    }

    const normalizedChallan = input.challanNumber.trim().toLowerCase();
    if (this.grns.some(g => g.poNumber === po.poNumber && g.challanNumber.trim().toLowerCase() === normalizedChallan)) {
      return { success: false, error: `Duplicate challan "${input.challanNumber.trim()}" is already recorded against PO ${po.poNumber}.` };
    }

    const priorAcceptedByItem = new Map<string, number>();
    this.grns
      .filter(g => g.poNumber === po.poNumber)
      .forEach(g => {
        g.items.forEach(gi => {
          const key = gi.itemName.trim().toLowerCase();
          priorAcceptedByItem.set(key, (priorAcceptedByItem.get(key) || 0) + (gi.acceptedQty || 0));
        });
      });

    for (const it of input.items) {
      if (it.receivedQty < 0 || it.acceptedQty < 0 || it.rejectedQty < 0) {
        return { success: false, error: `Quantities for "${it.itemName}" cannot be negative.` };
      }
      if (it.acceptedQty + it.rejectedQty > it.receivedQty) {
        return { success: false, error: `Accepted + Rejected qty (${it.acceptedQty + it.rejectedQty}) cannot exceed Delivered qty (${it.receivedQty}) for "${it.itemName}".` };
      }
      if (it.rejectedQty > 0 && !it.discrepancyNote?.trim()) {
        return { success: false, error: `Discrepancy reason is required when rejecting ${it.rejectedQty} unit(s) of "${it.itemName}".` };
      }
      const priorAccepted = priorAcceptedByItem.get(it.itemName.trim().toLowerCase()) || 0;
      if (priorAccepted + it.acceptedQty > it.orderedQty + 0.0001) {
        return {
          success: false,
          error: `Cumulative accepted quantity (${priorAccepted + it.acceptedQty}) exceeds PO ordered quantity (${it.orderedQty}) for "${it.itemName}".`
        };
      }
    }

    const grnNumber = `GRN-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
    const newGRN: GoodsReceiptNote = {
      id: `grn-${Date.now()}`,
      grnNumber,
      poNumber: input.poNumber,
      supplierName: input.supplierName,
      challanNumber: input.challanNumber.trim(),
      receiptDate: new Date().toISOString().split('T')[0],
      receivedBy: input.receivedBy.trim(),
      warehouseLocation: input.warehouseLocation,
      items: input.items
    };

    const targetProjectCode = po.projectCode || 'GENERAL-STORES';

    const findPoLine = (itemName: string) =>
      po.items.find(pi =>
        pi.itemName.toLowerCase() === itemName.toLowerCase() ||
        pi.itemName.toLowerCase().includes(itemName.toLowerCase()) ||
        itemName.toLowerCase().includes(pi.itemName.toLowerCase())
      );

    // Update inventory for accepted items at net-of-GST unit value & record stock movement
    input.items.forEach(it => {
      const poItem = findPoLine(it.itemName);
      const netLineUnitCost = poItem
        ? Number(((poItem.total > 0 ? poItem.total : poItem.qty * poItem.unitPrice) / Math.max(1, poItem.qty)).toFixed(2))
        : 0;
      const itemUom = poItem?.uom || 'Nos';

      if (it.acceptedQty > 0) {
        let invItem = this.inventory.find(i =>
          i.name.toLowerCase() === it.itemName.toLowerCase() ||
          i.name.toLowerCase().includes(it.itemName.toLowerCase()) ||
          it.itemName.toLowerCase().includes(i.name.toLowerCase())
        );

        if (invItem) {
          invItem.onHand += it.acceptedQty;
          invItem.available = invItem.onHand - invItem.reserved;
        } else {
          const newInv: InventoryItem = {
            id: `inv-${Date.now()}-${Math.floor(Math.random() * 100)}`,
            code: `MAT-${String(this.inventory.length + 1).padStart(3, '0')}`,
            name: it.itemName,
            vertical: po.vertical,
            category: 'Raw Material',
            uom: itemUom,
            onHand: it.acceptedQty,
            reserved: 0,
            available: it.acceptedQty,
            minThreshold: 2,
            reorderQty: 5,
            unitCost: netLineUnitCost,
            warehouseLocation: input.warehouseLocation
          };
          this.inventory.unshift(newInv);
          invItem = newInv;
        }

        this.stockMovements.unshift({
          id: `sm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
          itemId: invItem ? invItem.id : 'mat-ext',
          itemCode: invItem ? invItem.code : 'GRN-MAT',
          itemName: it.itemName,
          movementType: 'Receipt (GRN)',
          qty: it.acceptedQty,
          uom: invItem ? invItem.uom : itemUom,
          projectCode: targetProjectCode,
          referenceNo: grnNumber,
          user: input.receivedBy.trim(),
          remarks: `Received against PO ${input.poNumber}. DC: ${input.challanNumber.trim()}. Location: ${input.warehouseLocation}`
        });
      }
    });

    // Compute exact tax-inclusive PO line value so PO commitment release matches actualCost debit down to GST
    const acceptedGrossValue = Number(
      input.items.reduce((sum, it) => {
        if (it.acceptedQty <= 0) return sum;
        const matchedLine = findPoLine(it.itemName);
        if (!matchedLine) {
          const fallbackUnitGross = po.totalAmount / Math.max(1, it.orderedQty);
          return sum + (it.acceptedQty * fallbackUnitGross);
        }
        const lineBasic = matchedLine.total > 0
          ? matchedLine.total
          : matchedLine.qty * matchedLine.unitPrice * (1 - (matchedLine.discountPercent || 0) / 100);
        const taxRate = matchedLine.taxRate ?? 18;
        const lineGross = lineBasic * (1 + taxRate / 100);
        const unitGrossRate = lineGross / Math.max(1, matchedLine.qty);
        return sum + (it.acceptedQty * unitGrossRate);
      }, 0).toFixed(2)
    );

    const nextAcceptedByItem = new Map(priorAcceptedByItem);
    input.items.forEach(it => {
      const k = it.itemName.trim().toLowerCase();
      nextAcceptedByItem.set(k, (nextAcceptedByItem.get(k) || 0) + (it.acceptedQty || 0));
    });
    const allLinesFullyAccepted = po.items.every(pi => {
      const totalAcc = nextAcceptedByItem.get(pi.itemName.trim().toLowerCase()) || 0;
      return totalAcc >= pi.qty;
    });

    const wasOpen = po.status === 'Approved' || po.status === 'Issued';
    po.status = allLinesFullyAccepted ? 'Completed' : 'Approved';

    if (wasOpen && acceptedGrossValue > 0) {
      const project = this.projects.find(p => p.code === po.projectCode || p.id === po.projectId);
      if (project) {
        const commitmentToRelease = Math.min(project.committedCost, acceptedGrossValue);
        project.committedCost = Math.max(0, Number((project.committedCost - commitmentToRelease).toFixed(2)));
        project.actualCost = Number((project.actualCost + acceptedGrossValue).toFixed(2));

        if (po.stageId && project.stages) {
          const targetStage = project.stages.find(s => s.id === po.stageId);
          if (targetStage) {
            const stageRelease = Math.min(targetStage.committedCost || 0, commitmentToRelease);
            targetStage.committedCost = Math.max(0, Number(((targetStage.committedCost || 0) - stageRelease).toFixed(2)));
            targetStage.actualCost = Number(((targetStage.actualCost || 0) + acceptedGrossValue).toFixed(2));
          }
        }
      }
    }

    // Generate 3-Way Match entry in Finance Engine for each received item with actual UOM
    input.items.forEach((it, idx) => {
      const matchedLine = findPoLine(it.itemName);
      const rate = matchedLine ? matchedLine.unitPrice : 0;
      const varianceQty = Number((it.receivedQty - it.acceptedQty).toFixed(2));
      const isDiscrepant = varianceQty !== 0 || it.rejectedQty > 0;

      this.threeWayMatches.unshift({
        id: `match-${Date.now()}-${idx}`,
        poNumber: po.poNumber,
        grnNumber,
        supplierInvoiceNumber: input.challanNumber.trim(),
        supplierName: input.supplierName,
        projectCode: po.projectCode,
        itemName: it.itemName,
        uom: matchedLine?.uom || 'Nos',
        poQty: it.orderedQty,
        poRate: rate,
        grnAcceptedQty: it.acceptedQty,
        grnRejectedQty: it.rejectedQty,
        invoiceBilledQty: it.receivedQty,
        invoiceBilledRate: rate,
        totalBilledAmount: Number((it.receivedQty * rate).toFixed(2)),
        varianceQty,
        varianceRate: 0,
        status: isDiscrepant ? 'Discrepancy Flagged' : 'Matched - Approved',
        discrepancyReason: isDiscrepant
          ? (it.discrepancyNote || `GRN accepted ${it.acceptedQty} of ${it.receivedQty} delivered (${it.rejectedQty} rejected). Log vendor invoice or apply Credit Note.`)
          : undefined
      });
    });

    if (input.photoAttachment?.fileData && po.projectCode) {
      this.addVaultDoc({
        projectCode: po.projectCode,
        title: `GRN Inspection Proof (${grnNumber} — ${input.challanNumber.trim()})`,
        category: 'Customer Acceptance',
        revision: 'R0',
        uploadedBy: input.receivedBy.trim(),
        fileSize: input.photoAttachment.size || '1.0 MB',
        fileData: input.photoAttachment.fileData,
        fileType: input.photoAttachment.type === 'image' ? 'image' : 'pdf'
      });
    }

    this.grns.unshift(newGRN);

    this.addNotification({
      type: 'stock',
      title: `Goods Receipt Completed: ${grnNumber}`,
      message: `Received shipment from ${input.supplierName} under challan ${input.challanNumber.trim()} (PO ${po.poNumber} reconciled in Finance & Inventory).`,
      urgency: 'info',
      actionRoute: 'inventory',
      metadata: {
        subCategory: 'grn_receipt',
        projectCode: po.projectCode,
        poNumber: po.poNumber,
        vertical: po.vertical
      }
    });

    this.saveToStorage();
    return { success: true, grn: newGRN };
  }

  // Project Blocker Persistence
  logProjectBlocker(projectIdOrCode: string, blockerText: string, evidenceName?: string, actor?: string): boolean {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project || !blockerText.trim()) return false;

    project.status = 'At Risk';
    project.mainBlocker = blockerText.trim();

    this.addProjectNote({
      projectId: project.id,
      projectCode: project.code,
      author: actor || this.getCurrentUser()?.name || 'Site Supervisor',
      authorRole: this.getCurrentUser()?.role || 'Shop Supervisor',
      category: 'Site Progress',
      content: `Blocker logged: ${blockerText.trim()}`,
      attachmentName: evidenceName || undefined
    });

    this.addNotification({
      type: 'blocker',
      title: `Blocker Logged on ${project.code}`,
      message: `${blockerText.trim()}${evidenceName ? ` (Evidence: ${evidenceName})` : ''}`,
      urgency: 'warning',
      actionRoute: 'projects',
      metadata: {
        subCategory: 'site_blocker',
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        vertical: project.vertical,
        customerName: project.customerName
      }
    });

    this.saveToStorage();
    return true;
  }

  clearProjectBlocker(projectIdOrCode: string, actor?: string): boolean {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return false;

    project.mainBlocker = undefined;
    project.status = project.progressPercent === 100 ? 'Completed' : 'Active';

    this.addProjectNote({
      projectId: project.id,
      projectCode: project.code,
      author: actor || this.getCurrentUser()?.name || 'Project Lead',
      authorRole: this.getCurrentUser()?.role || 'Project Manager',
      category: 'Site Progress',
      content: 'Site/production blocker resolved and cleared.'
    });

    this.saveToStorage();
    return true;
  }

  // Site Expense Logging & Real-Time Project Actuals Debiting with Budget Cap & Duplicate Bill Guard
  addProjectExpense(input: {
    projectCode: string;
    stageId?: string;
    stageTitle?: string;
    category: ProjectExpense['category'];
    amount: number;
    vendorName: string;
    billNumber: string;
    notes: string;
    receiptUrl?: string;
    receiptData?: string;
    receiptSize?: string;
    approvedBy?: string;
  }): { success: boolean; expense?: ProjectExpense; error?: string } {
    if (!input.amount || input.amount <= 0) {
      return { success: false, error: 'Expense amount must be greater than zero.' };
    }
    if (!input.vendorName?.trim() || !input.billNumber?.trim()) {
      return { success: false, error: 'Vendor / Payee name and Bill Number are required.' };
    }
    const cleanReceiptUrl = (input.receiptUrl || '').trim();
    if (!cleanReceiptUrl || cleanReceiptUrl === 'Receipt_Doc_Captured.pdf' || cleanReceiptUrl === 'Receipt_Scan_Oct26.pdf') {
      return { success: false, error: 'Genuine receipt / bill attachment is required for site expense claims.' };
    }

    const dupExpense = this.expenses.find(
      ex =>
        ex.projectCode === input.projectCode &&
        ex.vendorName.trim().toLowerCase() === input.vendorName.trim().toLowerCase() &&
        ex.billNumber.trim().toLowerCase() === input.billNumber.trim().toLowerCase()
    );
    if (dupExpense) {
      return { success: false, error: `Duplicate bill "${input.billNumber.trim()}" for ${input.vendorName.trim()} already logged on ${input.projectCode}.` };
    }

    const project = this.projects.find(p => p.code === input.projectCode);
    if (project && project.budgetApproved > 0) {
      const lockThreshold = this.systemSettings.budgetLockThreshold || 100;
      const projectedUtil = ((project.actualCost + project.committedCost + input.amount) / project.budgetApproved) * 100;
      if (projectedUtil > lockThreshold && this.currentRole !== 'Director') {
        return {
          success: false,
          error: `Expense breaches ${project.code}'s approved budget limit (${projectedUtil.toFixed(1)}% vs ${lockThreshold}% cap). Director budget update required.`
        };
      }
    }

    const expenseNumber = `EXP-2026-${String(Math.floor(Math.random() * 900) + 100)}`;

    const newExpense: ProjectExpense = {
      id: `exp-${Date.now()}`,
      expenseNumber,
      projectId: project ? project.id : 'proj-gen',
      projectCode: input.projectCode,
      stageId: input.stageId,
      stageTitle: input.stageTitle,
      vertical: project?.vertical,
      category: input.category,
      amount: input.amount,
      vendorName: input.vendorName.trim(),
      billNumber: input.billNumber.trim(),
      date: new Date().toISOString().split('T')[0],
      receiptUrl: cleanReceiptUrl,
      receiptData: input.receiptData,
      receiptSize: input.receiptSize,
      approvedBy: input.approvedBy || this.getCurrentUser()?.name || 'Site Engineer',
      notes: input.notes
    };

    // Debit project actual cost & stage actual cost
    if (project) {
      project.actualCost += input.amount;

      if (input.stageId && project.stages) {
        const targetStage = project.stages.find(s => s.id === input.stageId);
        if (targetStage) {
          targetStage.actualCost = (targetStage.actualCost || 0) + input.amount;
          newExpense.stageTitle = targetStage.title;
          
          if (targetStage.budgetAllocated && targetStage.actualCost > targetStage.budgetAllocated) {
            this.addNotification({
              type: 'budget',
              title: `Stage Budget Overrun: ${targetStage.title}`,
              message: `Stage cost (₹${(targetStage.actualCost / 100000).toFixed(2)}L) exceeded allocated cap (₹${(targetStage.budgetAllocated / 100000).toFixed(2)}L) on ${project.code}.`,
              urgency: 'warning',
              actionRoute: 'projects',
              metadata: {
                subCategory: 'budget_warning',
                projectId: project.id,
                projectCode: project.code,
                projectName: project.name,
                stageId: targetStage.id,
                stageTitle: targetStage.title,
                vertical: project.vertical
              }
            });
          }
        }
      }

      const totalUtil = ((project.actualCost + project.committedCost) / project.budgetApproved) * 100;
      const lockThreshold = this.systemSettings.budgetLockThreshold || 100;
      
      if (totalUtil > lockThreshold) {
        this.addNotification({
          type: 'budget',
          title: `Project Budget Breach: ${project.code}`,
          message: `Expense ${expenseNumber} pushes total utilization to ${totalUtil.toFixed(1)}%.`,
          urgency: 'critical',
          actionRoute: 'finance',
          metadata: {
            subCategory: 'budget_lock',
            projectId: project.id,
            projectCode: project.code,
            projectName: project.name,
            vertical: project.vertical
          }
        });
      } else if (totalUtil > 75) {
        this.addNotification({
          type: 'budget',
          title: `75% Budget Warning: ${project.code}`,
          message: `Project has reached ${totalUtil.toFixed(1)}% of approved budget.`,
          urgency: 'warning',
          actionRoute: 'finance',
          metadata: {
            subCategory: 'budget_warning',
            projectId: project.id,
            projectCode: project.code,
            projectName: project.name,
            vertical: project.vertical
          }
        });
      }
    }

    this.expenses.unshift(newExpense);

    this.addNotification({
      type: 'invoice',
      title: `Expense Logged: ₹${input.amount.toLocaleString('en-IN')}`,
      message: `${input.category} (${input.vendorName}) debited to ${input.projectCode}${newExpense.stageTitle ? ` [${newExpense.stageTitle}]` : ''}.`,
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'invoice_issued',
        projectId: project?.id,
        projectCode: input.projectCode,
        projectName: project?.name,
        vertical: project?.vertical,
        amount: input.amount
      }
    });

    this.saveToStorage();
    return { success: true, expense: newExpense };
  }

  // Lead & RFQ Actions
  addLead(lead: Omit<Lead, 'id'>) {
    const cleanCompanyPrefix = lead.companyName.slice(0, 4).toUpperCase().replace(/[^A-Z]/g, '') || 'IND';
    const rfqNumber = lead.rfqNumber || `RFQ-${cleanCompanyPrefix}-2026-${String(Math.floor(Math.random() * 900) + 100)}`;
    const assignedTo = lead.assignedTo && lead.assignedTo.length > 0 
      ? Array.from(new Set(lead.assignedTo)) 
      : (lead.owner ? [lead.owner] : ['Unassigned']);
    const primaryOwner = lead.owner || assignedTo[0] || 'Unassigned';

    const newLead: Lead = {
      ...lead,
      rfqNumber,
      owner: primaryOwner,
      assignedTo,
      id: `lead-${Date.now()}`
    };
    this.leads.unshift(newLead);
    this.saveToStorage();
    return newLead;
  }

  updateLead(leadId: string, updates: Partial<Lead>) {
    this.leads = this.leads.map(l => {
      if (l.id === leadId) {
        const merged = { ...l, ...updates };
        if (updates.assignedTo && !updates.owner) {
          merged.owner = updates.assignedTo[0] || merged.owner || 'Unassigned';
        } else if (updates.owner && !updates.assignedTo) {
          const curr = merged.assignedTo || [];
          if (!curr.includes(updates.owner)) {
            merged.assignedTo = [updates.owner, ...curr];
          }
        }
        return merged;
      }
      return l;
    });
    this.saveToStorage();
  }

  assignTeamToLead(leadId: string, assignees: string[], primaryOwner?: string, actor?: string) {
    const lead = this.leads.find(l => l.id === leadId);
    if (!lead) return;

    const oldAssignees = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
    const cleanAssignees = Array.from(new Set(assignees.filter(Boolean)));
    const finalPrimary = primaryOwner && cleanAssignees.includes(primaryOwner)
      ? primaryOwner
      : (cleanAssignees[0] || lead.owner || 'Unassigned');

    this.leads = this.leads.map(l => {
      if (l.id === leadId) {
        return {
          ...l,
          owner: finalPrimary,
          assignedTo: cleanAssignees
        };
      }
      return l;
    });

    const newlyAdded = cleanAssignees.filter(m => !oldAssignees.includes(m));
    const removed = oldAssignees.filter(m => !cleanAssignees.includes(m));

    let auditText = '';
    if (newlyAdded.length > 0 && removed.length > 0) {
      auditText = `Assigned team updated: Added ${newlyAdded.join(', ')} | Removed ${removed.join(', ')} (Primary: ${finalPrimary}).`;
    } else if (newlyAdded.length > 0) {
      auditText = `Assigned ${newlyAdded.join(', ')} to inquiry team (Primary: ${finalPrimary}).`;
    } else if (removed.length > 0) {
      auditText = `Removed ${removed.join(', ')} from inquiry team (Primary: ${finalPrimary}).`;
    } else if (finalPrimary !== lead.owner) {
      auditText = `Primary lead owner updated to "${finalPrimary}".`;
    }

    if (auditText) {
      this.addLeadActivityLog(leadId, {
        user: actor || this.getCurrentUser()?.name || this.users[0]?.name || 'System User',
        text: auditText,
        type: 'note'
      });
    }

    // Trigger Operational Inbox alerts for newly assigned colleagues
    newlyAdded.forEach(person => {
      this.addNotification({
        title: `Lead Assigned: ${lead.companyName}`,
        message: `${person} assigned to inquiry ${lead.rfqNumber || lead.companyName} (${lead.vertical}) with target budget ₹${(lead.estimatedValue / 100000).toFixed(2)} Lakh.`,
        type: 'approval',
        urgency: 'info',
        actionRoute: 'commercial',
        metadata: {
          subCategory: 'lead_assigned',
          vertical: lead.vertical,
          customerName: lead.companyName,
          amount: lead.estimatedValue
        }
      });
    });

    this.saveToStorage();
  }

  addLeadAssignee(leadId: string, memberName: string, actor?: string) {
    const lead = this.leads.find(l => l.id === leadId);
    if (!lead || !memberName) return;
    const current = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
    if (current.includes(memberName)) return;
    this.assignTeamToLead(leadId, [...current, memberName], lead.owner, actor);
  }

  removeLeadAssignee(leadId: string, memberName: string, actor?: string) {
    const lead = this.leads.find(l => l.id === leadId);
    if (!lead || !memberName) return;
    const current = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
    const filtered = current.filter(m => m !== memberName);
    const newPrimary = lead.owner === memberName ? (filtered[0] || 'Unassigned') : lead.owner;
    this.assignTeamToLead(leadId, filtered.length > 0 ? filtered : [newPrimary], newPrimary, actor);
  }

  setPrimaryLeadAssignee(leadId: string, primaryOwner: string, actor?: string) {
    const lead = this.leads.find(l => l.id === leadId);
    if (!lead || !primaryOwner) return;
    const current = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
    const list = [primaryOwner, ...current.filter(m => m !== primaryOwner)];
    this.assignTeamToLead(leadId, list, primaryOwner, actor);
  }

  deleteLead(leadId: string) {
    this.trackDeletedId('leads', leadId);
    this.leads = this.leads.filter(l => l.id !== leadId);
    this.saveToStorage();
  }

  updateLeadStage(leadId: string, stage: Lead['stage']) {
    this.leads = this.leads.map(l => l.id === leadId ? { ...l, stage } : l);
    this.saveToStorage();
  }

  addLeadActivityLog(leadId: string, log: { user: string; text: string; type: 'note' | 'call' | 'stage' | 'quote' | 'po' }) {
    const newLog = {
      id: `act-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      ...log
    };
    this.leads = this.leads.map(l => {
      if (l.id === leadId) {
        return {
          ...l,
          activityLogs: [newLog, ...(l.activityLogs || [])]
        };
      }
      return l;
    });
    this.saveToStorage();
    return newLog;
  }

  // Quotation Actions (Immutable Revision History)
  // Quotation Actions (Sequential Numbering, Mandatory Costing, Immutable Revision History & Comms)
  private hasCompleteQuotationCosting(items: QuotationLineItem[]): boolean {
    if (!items || items.length === 0) return false;
    return items.every(
      it => Boolean(it.description?.trim()) && Number(it.qty) > 0 && Number(it.unitCost) > 0 && Number(it.unitPrice) > 0
    );
  }

  private recomputeQuotationTotals(
    items: QuotationLineItem[],
    discountPercent: number
  ): {
    normalizedItems: QuotationLineItem[];
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    totalCost: number;
    grossMarginPercent: number;
  } {
    const normalizedItems = items.map((it, idx) => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const unitCost = Math.max(0, Number(it.unitCost) || 0);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const lineDisc = Math.max(0, Math.min(100, Number(it.discountPercent) || 0));
      const totalCost = Math.round(qty * unitCost);
      const totalPrice = Number((qty * unitPrice * (1 - lineDisc / 100)).toFixed(2));
      const marginPercent = totalPrice > 0 ? Number((((totalPrice - totalCost) / totalPrice) * 100).toFixed(1)) : 0;
      const taxRate = Number(it.taxRate) >= 0 ? Number(it.taxRate) : 18;
      return {
        ...it,
        id: it.id || `li-${Date.now()}-${idx}`,
        qty,
        unitCost,
        unitPrice,
        discountPercent: lineDisc,
        totalCost,
        totalPrice,
        marginPercent,
        taxRate
      };
    });

    const totalCost = normalizedItems.reduce((sum, it) => sum + it.totalCost, 0);
    const grossPrice = normalizedItems.reduce((sum, it) => sum + it.totalPrice, 0);
    const discPct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
    const subtotal = Number((grossPrice * (1 - discPct / 100)).toFixed(2));
    const taxAmount = Number(
      normalizedItems
        .reduce((sum, it) => sum + it.totalPrice * (1 - discPct / 100) * (it.taxRate / 100), 0)
        .toFixed(2)
    );
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));
    const grossMarginPercent = subtotal > 0 ? Number((((subtotal - totalCost) / subtotal) * 100).toFixed(1)) : 0;

    return { normalizedItems, subtotal, taxAmount, totalAmount, totalCost, grossMarginPercent };
  }

  createQuotation(quoteData: Omit<Quotation, 'id' | 'quotationNumber' | 'revisionNumber' | 'isCurrent'>): Quotation {
    const prefix = this.systemSettings.qtnPrefix || 'LGT-QT-2026-';
    const baseNumber = generateNextSequentialNumber(
      prefix,
      this.quotations.map(q => q.baseQuotationNumber || q.quotationNumber),
      3
    );
    const costingVerified = this.hasCompleteQuotationCosting(quoteData.items);
    const totals = this.recomputeQuotationTotals(quoteData.items, quoteData.discountPercent);
    const marginFloor = this.systemSettings.marginFloor ?? 20;
    const maxDiscount = this.systemSettings.maxDiscountWithoutApproval ?? 10;
    const targetStatus = !costingVerified ? 'Draft' : quoteData.status;
    const needsApproval =
      targetStatus !== 'Draft' &&
      (quoteData.requiresCommercialApproval ||
        totals.grossMarginPercent < marginFloor ||
        quoteData.discountPercent > maxDiscount);

    const newQuote: Quotation = {
      ...quoteData,
      items: totals.normalizedItems,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      totalCost: totals.totalCost,
      grossMarginPercent: totals.grossMarginPercent,
      costingVerified,
      requiresCommercialApproval: needsApproval,
      status: !costingVerified ? 'Draft' : needsApproval ? 'Pending Approval' : targetStatus,
      approvalReason:
        quoteData.approvalReason ||
        (needsApproval
          ? `Margin ${totals.grossMarginPercent.toFixed(1)}% vs ${marginFloor}% floor or ${quoteData.discountPercent}% discount > ${maxDiscount}% limit.`
          : undefined),
      id: `qt-${Date.now()}`,
      quotationNumber: baseNumber,
      baseQuotationNumber: baseNumber,
      versionCode: `${baseNumber}-R1`,
      revisionNumber: 1,
      isCurrent: true,
      communications: quoteData.communications || []
    };
    this.quotations.unshift(newQuote);

    // Bi-directional linkage: Link to Lead and advance stage if not draft
    let matchedLeadId: string | undefined;
    this.leads = this.leads.map(l => {
      if (
        (newQuote.leadId && l.id === newQuote.leadId) ||
        (!newQuote.leadId && l.companyName.toLowerCase() === newQuote.customerName.toLowerCase() && !l.linkedQuotationNumber)
      ) {
        matchedLeadId = l.id;
        return {
          ...l,
          stage: (newQuote.status === 'Sent' || newQuote.status === 'Approved') ? ('Quotation Sent' as const) : l.stage,
          linkedQuotationId: newQuote.id,
          linkedQuotationNumber: newQuote.quotationNumber
        };
      }
      return l;
    });

    if (matchedLeadId) {
      this.addLeadActivityLog(matchedLeadId, {
        user: this.getCurrentUser()?.name || 'Project Manager',
        text: `Quotation ${newQuote.quotationNumber} (${newQuote.versionCode}) saved as ${newQuote.status} (₹${(newQuote.totalAmount / 100000).toFixed(2)}L, ${newQuote.grossMarginPercent.toFixed(1)}% margin).`,
        type: 'quote'
      });
    }

    if (newQuote.requiresCommercialApproval) {
      this.approvals.unshift({
        id: `appr-${Date.now()}`,
        type: 'Discount & Margin',
        title: `Commercial Approval for ${newQuote.customerName} (${newQuote.versionCode || newQuote.quotationNumber})`,
        requester: this.getCurrentUser()?.name || 'Sales Team',
        department: 'Sales & Commercial',
        projectCode: newQuote.quotationNumber,
        amount: newQuote.totalAmount,
        triggeredRule: `Gross margin is ${newQuote.grossMarginPercent.toFixed(1)}% (Threshold ${marginFloor}%) with ${newQuote.discountPercent}% discount (Limit ${maxDiscount}%).`,
        details: newQuote.approvalReason || 'Approval requested for competitive bid pricing.',
        status: 'Pending',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          type: 'quotation',
          quotationId: newQuote.id,
          versionCode: newQuote.versionCode,
          requiredApproverRole: 'Director'
        }
      });
      this.addNotification({
        type: 'approval',
        title: 'New Commercial Approval Needed',
        message: `Quotation ${newQuote.quotationNumber} requires discount/margin authorization.`,
        urgency: 'warning',
        actionRoute: 'approvals'
      });
    }

    this.saveToStorage();
    return newQuote;
  }

  updateQuotation(
    quoteId: string,
    updates: Partial<Quotation>,
    proceedToNextStage: boolean = false
  ): { success: boolean; message: string; quotation?: Quotation } {
    const idx = this.quotations.findIndex(q => q.id === quoteId);
    if (idx === -1) return { success: false, message: 'Quotation not found.' };

    const existing = this.quotations[idx];
    const mergedItems = updates.items || existing.items;
    const mergedDiscount = updates.discountPercent ?? existing.discountPercent;
    const costingVerified = this.hasCompleteQuotationCosting(mergedItems);

    if (proceedToNextStage && !costingVerified) {
      return {
        success: false,
        message: 'Costing details (Qty > 0, Unit Purchase Cost > ₹0, Selling Rate > ₹0) are compulsory for every line item before proceeding to the next stage.'
      };
    }

    const totals = this.recomputeQuotationTotals(mergedItems, mergedDiscount);
    const marginFloor = this.systemSettings.marginFloor ?? 20;
    const maxDiscount = this.systemSettings.maxDiscountWithoutApproval ?? 10;
    const needsApproval =
      totals.grossMarginPercent < marginFloor || mergedDiscount > maxDiscount;

    let nextStatus = updates.status || existing.status;
    if (proceedToNextStage) {
      nextStatus = needsApproval ? 'Pending Approval' : 'Sent';
    } else if (!costingVerified && nextStatus !== 'Draft') {
      nextStatus = 'Draft';
    } else if (nextStatus !== 'Draft' && needsApproval) {
      nextStatus = 'Pending Approval';
    }

    const updatedQuote: Quotation = {
      ...existing,
      ...updates,
      items: totals.normalizedItems,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      totalCost: totals.totalCost,
      grossMarginPercent: totals.grossMarginPercent,
      discountPercent: mergedDiscount,
      costingVerified,
      requiresCommercialApproval: needsApproval,
      status: nextStatus,
      approvalReason: needsApproval
        ? `Margin ${totals.grossMarginPercent.toFixed(1)}% vs ${marginFloor}% floor or ${mergedDiscount}% discount > ${maxDiscount}% limit.`
        : updates.approvalReason
    };

    this.quotations[idx] = updatedQuote;

    if (updatedQuote.status === 'Sent' || updatedQuote.status === 'Approved') {
      this.leads = this.leads.map(l => {
        if (l.id === updatedQuote.leadId || l.linkedQuotationId === updatedQuote.id) {
          return {
            ...l,
            stage: (l.stage === 'New' || l.stage === 'Contacted' || l.stage === 'RFQ Received') ? ('Quotation Sent' as const) : l.stage,
            linkedQuotationId: updatedQuote.id,
            linkedQuotationNumber: updatedQuote.quotationNumber
          };
        }
        return l;
      });
    }

    const needsPendingApprovalRecord = updatedQuote.status === 'Pending Approval' && needsApproval;
    const alreadyPending = this.approvals.some(
      a => a.status === 'Pending' && a.metadata?.quotationId === updatedQuote.id
    );
    if (needsPendingApprovalRecord && !alreadyPending) {
      this.approvals.unshift({
        id: `appr-${Date.now()}`,
        type: 'Discount & Margin',
        title: `Commercial Approval for ${updatedQuote.customerName} (${updatedQuote.versionCode || updatedQuote.quotationNumber})`,
        requester: this.getCurrentUser()?.name || 'Project Manager',
        department: 'Sales & Commercial',
        projectCode: updatedQuote.quotationNumber,
        amount: updatedQuote.totalAmount,
        triggeredRule: `Gross margin is ${updatedQuote.grossMarginPercent.toFixed(1)}% (Threshold ${marginFloor}%) with ${updatedQuote.discountPercent}% discount (Limit ${maxDiscount}%).`,
        details: updatedQuote.approvalReason || 'Approval requested for bid pricing.',
        status: 'Pending',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          type: 'quotation',
          quotationId: updatedQuote.id,
          versionCode: updatedQuote.versionCode,
          requiredApproverRole: 'Director'
        }
      });
      this.addNotification({
        type: 'approval',
        title: `Commercial Approval Needed: ${updatedQuote.quotationNumber}`,
        message: `Quotation ${updatedQuote.versionCode || updatedQuote.quotationNumber} requires margin/discount sign-off.`,
        urgency: 'warning',
        actionRoute: 'approvals'
      });
    }

    this.saveToStorage();
    return {
      success: true,
      message: proceedToNextStage
        ? `Quotation ${updatedQuote.versionCode || updatedQuote.quotationNumber} finalized (${updatedQuote.status}).`
        : `Quotation ${updatedQuote.versionCode || updatedQuote.quotationNumber} saved.`,
      quotation: updatedQuote
    };
  }

  getQuotationVersionHistory(quotationNumberOrId: string): Quotation[] {
    const ref = this.quotations.find(
      q => q.id === quotationNumberOrId || q.quotationNumber === quotationNumberOrId || q.baseQuotationNumber === quotationNumberOrId
    );
    const baseNum = ref?.baseQuotationNumber || ref?.quotationNumber || quotationNumberOrId;
    return this.quotations
      .filter(q => (q.baseQuotationNumber || q.quotationNumber) === baseNum)
      .sort((a, b) => a.revisionNumber - b.revisionNumber);
  }

  createQuotationRevision(oldQuoteId: string, changes: Partial<Quotation>, changeNote: string) {
    const oldQuote = this.quotations.find(q => q.id === oldQuoteId);
    if (!oldQuote) return null;

    const baseNum = oldQuote.baseQuotationNumber || oldQuote.quotationNumber;
    const siblingRevs = this.quotations.filter(q => (q.baseQuotationNumber || q.quotationNumber) === baseNum);
    const highestRev = siblingRevs.reduce((max, q) => Math.max(max, q.revisionNumber || 1), oldQuote.revisionNumber || 1);
    const newRevNumber = highestRev + 1;

    const revisedItems = changes.items || oldQuote.items;
    const revisedDiscount = changes.discountPercent ?? oldQuote.discountPercent;
    const costingVerified = this.hasCompleteQuotationCosting(revisedItems);
    const totals = this.recomputeQuotationTotals(revisedItems, revisedDiscount);

    // Preserve previous versions untouched in history; only flip isCurrent
    this.quotations = this.quotations.map(q =>
      (q.baseQuotationNumber || q.quotationNumber) === baseNum ? { ...q, isCurrent: false } : q
    );

    const marginFloor = this.systemSettings.marginFloor ?? 20;
    const maxDiscount = this.systemSettings.maxDiscountWithoutApproval ?? 10;
    const needsApproval = totals.grossMarginPercent < marginFloor || revisedDiscount > maxDiscount;
    const versionCode = `${baseNum}-R${newRevNumber}`;

    const newRevision: Quotation = {
      ...oldQuote,
      ...changes,
      items: totals.normalizedItems,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      totalCost: totals.totalCost,
      grossMarginPercent: totals.grossMarginPercent,
      discountPercent: revisedDiscount,
      costingVerified,
      baseQuotationNumber: baseNum,
      quotationNumber: baseNum,
      versionCode,
      parentQuotationId: oldQuote.id,
      requiresCommercialApproval: needsApproval,
      status: !costingVerified ? 'Draft' : needsApproval ? 'Pending Approval' : (changes.status || 'Sent'),
      approvalReason: needsApproval
        ? `Rev ${newRevNumber}: Margin ${totals.grossMarginPercent.toFixed(1)}% (floor ${marginFloor}%) / Discount ${revisedDiscount}% requires commercial approval.`
        : changes.approvalReason,
      id: `qt-${Date.now()}`,
      revisionNumber: newRevNumber,
      isCurrent: true,
      changeNote: `Rev ${newRevNumber} (${versionCode}): ${changeNote}`,
      date: new Date().toISOString().split('T')[0],
      communications: oldQuote.communications ? [...oldQuote.communications] : []
    };

    this.quotations.unshift(newRevision);

    // Sync linked lead & log revision
    const linkedLead = this.leads.find(
      l => l.id === newRevision.leadId || l.linkedQuotationNumber === baseNum
    );
    if (linkedLead) {
      linkedLead.linkedQuotationId = newRevision.id;
      linkedLead.linkedQuotationNumber = baseNum;
      if ((newRevision.status === 'Sent' || newRevision.status === 'Approved') && (linkedLead.stage === 'New' || linkedLead.stage === 'Contacted' || linkedLead.stage === 'RFQ Received')) {
        linkedLead.stage = 'Quotation Sent';
      }
      this.addLeadActivityLog(linkedLead.id, {
        user: this.getCurrentUser()?.name || 'Project Manager',
        text: `Quotation revised to ${versionCode}: ${changeNote} (₹${(newRevision.totalAmount / 100000).toFixed(2)}L).`,
        type: 'quote'
      });
    }

    if (needsApproval && costingVerified) {
      this.approvals.unshift({
        id: `appr-rev-${Date.now()}`,
        type: 'Discount & Margin',
        title: `Commercial Approval for ${newRevision.customerName} (${versionCode})`,
        requester: this.getCurrentUser()?.name || 'Project Manager',
        department: 'Sales & Commercial',
        projectCode: baseNum,
        amount: newRevision.totalAmount,
        triggeredRule: `Revised margin is ${newRevision.grossMarginPercent.toFixed(1)}% (Floor ${marginFloor}%) with ${newRevision.discountPercent}% discount.`,
        details: newRevision.changeNote || 'Approval requested for revised commercial quotation.',
        status: 'Pending',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        metadata: {
          type: 'quotation',
          quotationId: newRevision.id,
          versionCode,
          requiredApproverRole: 'Director'
        }
      });
      this.addNotification({
        type: 'approval',
        title: `Revision Approval Needed: ${versionCode}`,
        message: `${versionCode} requires commercial approval due to margin/discount threshold.`,
        urgency: 'warning',
        actionRoute: 'approvals'
      });
    }

    this.saveToStorage();
    return newRevision;
  }

  logQuotationCommunication(
    quoteId: string,
    comm: Omit<CommunicationLog, 'id' | 'sentAt' | 'sentBy'> & { sentBy?: string }
  ): CommunicationLog | null {
    const q = this.quotations.find(qt => qt.id === quoteId);
    if (!q) return null;
    if (q.status === 'Pending Approval' || q.status === 'Rejected' || q.costingVerified === false) {
      return null;
    }

    if (q.status === 'Draft') {
      const marginFloor = this.systemSettings.marginFloor ?? 20;
      const maxDiscount = this.systemSettings.maxDiscountWithoutApproval ?? 10;
      const totals = this.recomputeQuotationTotals(q.items, q.discountPercent);
      const needsApproval =
        !this.hasCompleteQuotationCosting(q.items) ||
        totals.grossMarginPercent < marginFloor ||
        (q.discountPercent || 0) > maxDiscount;
      if (needsApproval) {
        if (this.hasCompleteQuotationCosting(q.items)) {
          q.status = 'Pending Approval';
          q.requiresCommercialApproval = true;
          const alreadyPending = this.approvals.some(
            a => a.status === 'Pending' && a.metadata?.quotationId === q.id
          );
          if (!alreadyPending) {
            this.approvals.unshift({
              id: `appr-${Date.now()}`,
              type: 'Discount & Margin',
              title: `Commercial Approval for ${q.customerName} (${q.versionCode || q.quotationNumber})`,
              requester: this.getCurrentUser()?.name || 'Sales Team',
              department: 'Sales & Commercial',
              projectCode: q.quotationNumber,
              amount: q.totalAmount,
              triggeredRule: `Gross margin is ${totals.grossMarginPercent.toFixed(1)}% (Threshold ${marginFloor}%) with ${q.discountPercent}% discount (Limit ${maxDiscount}%).`,
              details: q.approvalReason || 'Sharing blocked until Director approves margin/discount exception.',
              status: 'Pending',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              metadata: {
                type: 'quotation',
                quotationId: q.id,
                versionCode: q.versionCode,
                requiredApproverRole: 'Director'
              }
            });
          }
          this.saveToStorage();
        }
        return null;
      }
      q.status = 'Sent';
    } else if (q.status === 'Approved') {
      q.status = 'Sent';
    }

    const entry: CommunicationLog = {
      ...comm,
      id: `comm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sentBy: comm.sentBy || this.getCurrentUser()?.name || 'Project Manager',
      sentAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    q.communications = [entry, ...(q.communications || [])];
    q.sentAt = entry.sentAt;

    const baseNum = (q.baseQuotationNumber || q.quotationNumber || '').replace(/-R\d+$/i, '');
    const linkedLead = this.leads.find(
      l =>
        (q.leadId && l.id === q.leadId) ||
        l.linkedQuotationId === q.id ||
        (baseNum && l.linkedQuotationNumber === baseNum)
    );
    if (linkedLead) {
      if (linkedLead.stage === 'New' || linkedLead.stage === 'Contacted' || linkedLead.stage === 'RFQ Received') {
        linkedLead.stage = 'Quotation Sent';
      }
      this.addLeadActivityLog(linkedLead.id, {
        user: entry.sentBy,
        text: `Shared ${q.versionCode || q.quotationNumber} via ${entry.channel} to ${entry.recipient} (${entry.recipientContact}).`,
        type: 'quote'
      });
    }

    this.saveToStorage();
    return entry;
  }

  // Formal Project Initiation from Customer PO (Sequential ID, Contractual PO Items, Planning + Finance Linkage)
  convertPOToProject(poData: {
    poNumber: string;
    quotationId?: string;
    quotationNumber: string;
    customerPoId?: string;
    customerName: string;
    contactPerson?: string;
    customerGstin?: string;
    customerAddress?: string;
    vertical: BusinessVertical;
    projectName: string;
    budgetApproved: number;
    budgetingMode?: 'Whole Project' | 'Stage-Wise';
    owner: string;
    targetWeeks: number;
    leadId?: string;
    poValue?: number;
    startDate?: string;
    targetDate?: string;
    kickoffGates?: KickoffGateGroup[];
    kickoffCompletedBy?: string;
    stages?: ProjectStage[];
    poItems?: CustomerPOLineItem[];
    poFileRef?: string;
    poFileData?: string;
    poFileType?: string;
  }) {
    const verticalPrefix =
      poData.vertical === 'Civil Construction'
        ? 'CIV'
        : poData.vertical === 'Machine Repair & Selling'
          ? 'REP'
          : poData.vertical === 'Fabrication'
            ? 'FAB'
            : 'MCH';

    const prefix = `LGT-${verticalPrefix}-2026-`;
    const projectCode = generateNextSequentialNumber(
      prefix,
      this.projects.map(p => p.code),
      3
    );

    const sDate = poData.startDate || new Date().toISOString().split('T')[0];
    let tDate = poData.targetDate;
    if (!tDate) {
      const calculatedTarget = new Date(sDate);
      calculatedTarget.setDate(calculatedTarget.getDate() + poData.targetWeeks * 7);
      tDate = calculatedTarget.toISOString().split('T')[0];
    }

    const parentLead = poData.leadId ? this.leads.find(l => l.id === poData.leadId) : null;
    const leadTeam =
      parentLead?.assignedTo && parentLead.assignedTo.length > 0
        ? parentLead.assignedTo
        : parentLead?.owner
          ? [parentLead.owner]
          : [];
    const team = Array.from(new Set([poData.owner, ...leadTeam, 'Site Supervisor', 'Quality Inspector']));
    const projectStages =
      poData.stages && poData.stages.length > 0
        ? poData.stages
        : generateDefaultStages(poData.vertical, undefined, false, team, poData.budgetApproved);

    const projId = `proj-${Date.now()}`;
    const ownerClean = poData.owner.split('(')[0].trim();

    // Build contractual PO Line Items (without forcing a match to original quote)
    const poLineItems: ProjectPOLineItem[] =
      poData.poItems && poData.poItems.length > 0
        ? poData.poItems.map((item, idx) => {
            const totalContract = poData.poItems!.reduce((s, i) => s + i.totalAmount, 0) || poData.poValue || poData.budgetApproved;
            const share = totalContract > 0 ? item.totalAmount / totalContract : 1 / poData.poItems!.length;
            return {
              id: `pli-${projId}-${idx + 1}`,
              poLineItemId: item.id,
              lineNumber: idx + 1,
              description: item.description,
              specifications: item.specifications,
              uom: item.uom,
              qty: item.qty,
              contractRate: item.unitPrice,
              contractTotal: item.totalAmount,
              targetBudget: Math.round(poData.budgetApproved * share),
              department: poData.vertical,
              responsiblePerson: ownerClean,
              startDate: sDate,
              targetCompletionDate: tDate!,
              actualCost: 0,
              committedCost: 0,
              progressPercent: 0
            };
          })
        : [
            {
              id: `pli-${projId}-1`,
              lineNumber: 1,
              description: poData.projectName,
              uom: 'Job',
              qty: 1,
              contractRate: poData.poValue || poData.budgetApproved,
              contractTotal: poData.poValue || poData.budgetApproved,
              targetBudget: poData.budgetApproved,
              department: poData.vertical,
              responsiblePerson: ownerClean,
              startDate: sDate,
              targetCompletionDate: tDate,
              actualCost: 0,
              committedCost: 0,
              progressPercent: 0
            }
          ];

    const checklist = createDefaultChecklistForProject({
      owner: poData.owner,
      startDate: sDate,
      poNumber: poData.poNumber,
      status: 'Planning',
      progressPercent: 0,
      teamMembers: team
    });

    // Attach uploaded PO PDF to the Commercial PO checklist row & Engineering Document Vault
    if (poData.poFileRef) {
      const firstCommercial = checklist[0];
      if (firstCommercial) {
        firstCommercial.status = 'Completed';
        firstCommercial.completedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
        firstCommercial.completedBy = poData.kickoffCompletedBy || ownerClean;
        firstCommercial.documents = [
          {
            id: `chk-po-${Date.now()}`,
            name: poData.poFileRef,
            type: 'document',
            uploadedAt: firstCommercial.completedAt,
            uploadedBy: firstCommercial.completedBy,
            size: 'PDF',
            fileData: poData.poFileData
          }
        ];
      }
      this.vaultDocs.unshift({
        id: `doc-po-${Date.now()}`,
        docCode: `CPO-${projectCode.slice(-3)}`,
        projectCode,
        title: `Customer Purchase Order (${poData.poNumber}) — ${poData.poFileRef}`,
        category: 'Customer Acceptance',
        revision: 'Final Contractual PO',
        uploadedBy: poData.kickoffCompletedBy || ownerClean,
        date: new Date().toISOString().split('T')[0],
        fileSize: 'Contractual PDF',
        fileData: poData.poFileData,
        fileType: (poData.poFileType as any) || 'pdf'
      });
    }

    const resolvedPoNumber = poData.poNumber.trim();
    const baseQuoteNum = (poData.quotationNumber || '').replace(/-R\d+$/i, '');
    const linkedQuote = this.quotations.find(
      q => (poData.quotationId && q.id === poData.quotationId) || (baseQuoteNum && (q.quotationNumber === baseQuoteNum || q.versionCode === poData.quotationNumber))
    );
    if (poData.customerName.trim()) {
      const resolvedGstin = (poData.customerGstin || linkedQuote?.customerGstin || '').trim().toUpperCase();
      this.addCustomer({
        companyName: poData.customerName.trim(),
        contactPerson: poData.contactPerson || linkedQuote?.contactPerson || parentLead?.contactPerson || '',
        phone: linkedQuote?.customerPhone || parentLead?.phone || '',
        email: linkedQuote?.customerEmail || parentLead?.email || '',
        gstin: resolvedGstin,
        pan: extractPanFromGstin(resolvedGstin),
        address: (poData.customerAddress || linkedQuote?.customerAddress || parentLead?.customerAddress || parentLead?.location || '').trim(),
        stateCode: resolvedGstin ? resolvedGstin.slice(0, 2) : undefined,
        vertical: poData.vertical,
        paymentTerms: linkedQuote?.paymentTerms || parentLead?.paymentTerms || 'Net 30 Days',
        creditLimit: Math.max(0, poData.poValue || 0)
      });
    }

    let cpoId = poData.customerPoId;
    if (!cpoId || !this.customerPOs.some(c => c.id === cpoId)) {
      const createdCpo: CustomerPO = {
        id: cpoId || `cpo-${Date.now()}`,
        poNumber: resolvedPoNumber,
        quotationId: poData.quotationId || linkedQuote?.id || '',
        quotationNumber: baseQuoteNum || poData.quotationNumber,
        customerName: poData.customerName,
        contactPerson: poData.contactPerson || linkedQuote?.contactPerson,
        customerGstin: poData.customerGstin || linkedQuote?.customerGstin,
        customerAddress: poData.customerAddress || linkedQuote?.customerAddress,
        vertical: poData.vertical,
        orderValue: poData.poValue || poLineItems.reduce((s, li) => s + li.contractTotal, 0) || Math.round(poData.budgetApproved / 0.82),
        poDate: sDate,
        deliveryDeadline: tDate!,
        projectStartDate: sDate,
        projectEndDate: tDate,
        kickoffGates: poData.kickoffGates,
        paymentTerms: linkedQuote?.paymentTerms || 'Net 30 Days',
        differenceFlags: [],
        items: poData.poItems,
        status: 'Converted to Project',
        convertedProjectCode: projectCode,
        convertedProjectId: projId,
        leadId: poData.leadId || linkedQuote?.leadId,
        poFileRef: poData.poFileRef,
        poFileData: poData.poFileData,
        poFileType: poData.poFileType
      };
      this.addCustomerPO(createdCpo);
      cpoId = createdCpo.id;
    }

    const newProject: Project = {
      id: projId,
      code: projectCode,
      name: poData.projectName,
      vertical: poData.vertical,
      customerName: poData.customerName,
      poNumber: poData.poNumber,
      poValue: poData.poValue || poLineItems.reduce((s, li) => s + li.contractTotal, 0) || Math.round(poData.budgetApproved / 0.82),
      owner: poData.owner,
      status: 'Planning',
      startDate: sDate,
      targetDate: tDate,
      budgetApproved: poData.budgetApproved,
      budgetingMode: poData.budgetingMode || 'Stage-Wise',
      expenseLimit: poData.budgetApproved,
      actualCost: 0,
      committedCost: 0,
      forecastCost: poData.budgetApproved,
      progressPercent: 0,
      currentMilestone: 'Pre-Project Checklist & Budgeting',
      teamMembers: team,
      kickoffGates: poData.kickoffGates,
      kickoffCompletedAt: new Date().toISOString(),
      kickoffCompletedBy: poData.kickoffCompletedBy || poData.owner,
      stages: projectStages,
      quotationId: poData.quotationId,
      quotationNumber: poData.quotationNumber,
      customerPoId: cpoId,
      planApprovalStatus: 'Draft Planning',
      planningLinked: true,
      financeLinked: true,
      preProjectChecklist: checklist,
      poLineItems,
      milestones: [],
      planTasks: [],
      planChangeRequests: []
    };

    const hydrated = backfillProjectPlanningHierarchy(newProject, this.customerPOs);
    hydrated.planApprovalStatus = 'Draft Planning';
    hydrated.status = 'Planning';
    hydrated.planApprovedAt = undefined;
    hydrated.planApprovedBy = undefined;

    this.projects.unshift(hydrated);

    // Update associated quotation status & PO linkage
    this.quotations = this.quotations.map(q =>
      (poData.quotationId && q.id === poData.quotationId) ||
      (baseQuoteNum && (q.quotationNumber === baseQuoteNum || q.baseQuotationNumber === baseQuoteNum))
        ? { ...q, status: 'Accepted', linkedPoId: cpoId, linkedPoNumber: resolvedPoNumber }
        : q
    );

    // Bi-directional Linkage: Update parent lead status to Won and record the Project Code and Customer PO #
    let matchedLeadId: string | undefined;
    this.leads = this.leads.map(l => {
      const leadQuoteClean = (l.linkedQuotationNumber || '').replace(/-R\d+$/i, '');
      if (
        (poData.leadId && l.id === poData.leadId) ||
        (poData.quotationId && l.linkedQuotationId === poData.quotationId) ||
        (baseQuoteNum && leadQuoteClean === baseQuoteNum) ||
        (l.companyName.toLowerCase().trim() === poData.customerName.toLowerCase().trim() && l.stage !== 'Won')
      ) {
        matchedLeadId = l.id;
        return {
          ...l,
          stage: 'Won' as const,
          linkedPoNumber: resolvedPoNumber,
          convertedProjectCode: hydrated.code
        };
      }
      return l;
    });

    if (matchedLeadId) {
      this.addLeadActivityLog(matchedLeadId, {
        user: poData.kickoffCompletedBy || poData.owner,
        text: `Customer PO ${poData.poNumber} uploaded and formally initiated Project ${hydrated.code}. Planning & Finance modules linked.`,
        type: 'po'
      });
    }

    // Customer record already created/deduplicated safely above via this.addCustomer(...)

    this.addNotification({
      type: 'milestone',
      title: `Project Initiated: ${hydrated.code}`,
      message: `Project ${hydrated.code} initiated under PO ${poData.poNumber}. Planning & Finance linked. Complete Pre-Project Checklist & Budgeting to submit plan to Director.`,
      urgency: 'info',
      actionRoute: 'projects',
      metadata: {
        subCategory: 'project_kickoff',
        projectId: hydrated.id,
        projectCode: hydrated.code,
        projectName: hydrated.name,
        vertical: hydrated.vertical,
        customerName: hydrated.customerName,
        poNumber: poData.poNumber,
        amount: hydrated.budgetApproved
      }
    });

    this.saveToStorage();
    return hydrated;
  }

  // Inventory & Stock Check Logic
  checkStockAvailability(itemId: string, requestedQty: number) {
    const item = this.inventory.find(i => i.id === itemId || i.name.toLowerCase().includes(itemId.toLowerCase()));
    if (!item) {
      return {
        found: false,
        inStock: false,
        availableQty: 0,
        suggestedAction: 'Send to procurement' as const
      };
    }
    const inStock = item.available >= requestedQty;
    return {
      found: true,
      item,
      inStock,
      availableQty: item.available,
      location: item.warehouseLocation,
      suggestedAction: inStock ? 'Reserve existing stock' as const : 'Send to procurement' as const
    };
  }

  // Reserve Stock for Project
  reserveStock(itemId: string, qty: number, projectCode: string, requester: string) {
    const item = this.inventory.find(i => i.id === itemId);
    if (!item || item.available < qty) return false;

    item.reserved += qty;
    item.available = item.onHand - item.reserved;

    // Record in immutable stock movement ledger
    this.stockMovements.unshift({
      id: `sm-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      movementType: 'Reservation',
      qty,
      uom: item.uom,
      projectCode,
      referenceNo: `RES-${Date.now().toString().slice(-4)}`,
      user: requester,
      remarks: `Material allocated for ${projectCode}`
    });

    this.saveToStorage();
    return true;
  }

  // Issue Stock to Project
  issueStock(itemId: string, qty: number, projectCode: string, user: string) {
    const item = this.inventory.find(i => i.id === itemId);
    if (!item || item.onHand < qty) return false;

    item.onHand -= qty;
    if (item.reserved >= qty) {
      item.reserved -= qty;
    } else {
      item.reserved = 0;
    }
    item.available = item.onHand - item.reserved;

    // Add cost to project actuals
    const costAddition = qty * item.unitCost;
    this.projects = this.projects.map(p => {
      if (p.code === projectCode) {
        return {
          ...p,
          actualCost: p.actualCost + costAddition
        };
      }
      return p;
    });

    this.stockMovements.unshift({
      id: `sm-${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      movementType: 'Issue to Project',
      qty,
      uom: item.uom,
      projectCode,
      referenceNo: `ISS-${Date.now().toString().slice(-4)}`,
      user,
      remarks: `Consumption debited to ${projectCode}. Cost: ₹${costAddition.toLocaleString('en-IN')}`
    });

    this.saveToStorage();
    return true;
  }

  // Create Purchase Order with Deterministic Budget Overrun Checking & Full GST Breakdown
  createPurchaseOrder(poInput: {
    supplierName: string;
    projectCode: string;
    stageId?: string;
    stageTitle?: string;
    prId?: string;
    linkedPrNumber?: string;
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
    issueDate?: string;
    expectedDelivery?: string;
    termsList?: DocumentTermRow[];
    specialInstruction?: string;
    rejections?: string;
    jurisdiction?: string;
    items: PurchaseOrderLineItem[];
  }) {
    const matchedSupplier = this.suppliers.find(
      s => s.vendorName.toLowerCase() === poInput.supplierName.toLowerCase() ||
        poInput.supplierName.toLowerCase().includes(s.vendorName.toLowerCase())
    );
    const sellerState = resolveGstStateInfo(this.systemSettings.companyGstin, this.systemSettings.stateCode, this.systemSettings.stateName, '27');
    const vendorGstin = poInput.vendorGstin || matchedSupplier?.gstin || '';
    const vendorState = resolveGstStateInfo(
      vendorGstin,
      poInput.vendorStateCode || matchedSupplier?.stateCode,
      poInput.vendorStateName || matchedSupplier?.stateName,
      sellerState.code
    );

    const normalizedItems: PurchaseOrderLineItem[] = poInput.items.map((it) => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const discPct = Math.max(0, Math.min(100, Number(it.discountPercent) || 0));
      const taxRate = Number.isFinite(Number(it.taxRate)) ? Math.max(0, Number(it.taxRate)) : 18;
      const lineBasic = Number((qty * unitPrice * (1 - discPct / 100)).toFixed(2));
      const lineTax = Number(((lineBasic * taxRate) / 100).toFixed(2));
      return {
        ...it,
        uom: it.uom || 'Nos',
        hsnSac: it.hsnSac || '',
        taxRate,
        discountPercent: discPct,
        taxAmount: lineTax,
        total: lineBasic
      };
    });

    const taxSummary = computeDocumentTaxSummary(
      normalizedItems.map(it => ({
        qty: it.qty,
        rate: it.unitPrice,
        discountPercent: it.discountPercent,
        taxRate: it.taxRate
      })),
      sellerState.code,
      vendorState.code
    );
    const totalAmount = taxSummary.grandTotal > 0
      ? taxSummary.grandTotal
      : normalizedItems.reduce((sum, item) => sum + item.total, 0);

    const project = this.projects.find(p => p.code === poInput.projectCode);
    const lockThreshold = this.systemSettings.budgetLockThreshold || 100;

    let isOverBudget = false;
    let resultingUtilization = 0;
    let approvedBudget = 0;
    let currentSpentAndCommitted = 0;

    if (project) {
      approvedBudget = project.budgetApproved;
      currentSpentAndCommitted = project.actualCost + project.committedCost;
      const projectedSpent = currentSpentAndCommitted + totalAmount;
      resultingUtilization = Number(((projectedSpent / approvedBudget) * 100).toFixed(1));
      
      // Automatic Blocking Rule: configured threshold (default 100%)
      if (resultingUtilization > lockThreshold) {
        isOverBudget = true;
      }
    }

    const poPrefix = this.systemSettings.poPrefix || 'LGT-SPO-2026-';
    const poNumber = generateNextSequentialNumber(
      poPrefix,
      this.purchaseOrders.map(p => p.poNumber),
      3
    );
    const newPO: PurchaseOrder = {
      id: `po-${Date.now()}`,
      poNumber,
      supplierName: poInput.supplierName,
      vendorCode: poInput.vendorCode || matchedSupplier?.vendorCode || '',
      vendorAddress: poInput.vendorAddress || matchedSupplier?.address || '',
      vendorGstin,
      vendorPan: poInput.vendorPan || matchedSupplier?.pan || extractPanFromGstin(vendorGstin),
      vendorStateCode: vendorState.code,
      vendorStateName: vendorState.name,
      deliveryAddress: poInput.deliveryAddress || this.systemSettings.companyAddress,
      refNo: poInput.refNo || '',
      refDate: poInput.refDate || '',
      kindAttn: poInput.kindAttn || matchedSupplier?.contactPerson || '',
      paymentTerms: poInput.paymentTerms || matchedSupplier?.paymentTerms || 'Net 30 Days',
      validity: poInput.validity || '',
      transport: poInput.transport || '',
      projectId: project ? project.id : 'general',
      projectCode: poInput.projectCode,
      stageId: poInput.stageId,
      stageTitle: poInput.stageTitle,
      vertical: project?.vertical,
      linkedPrNumber: poInput.linkedPrNumber,
      subtotal: taxSummary.taxableSubtotal,
      discountTotal: taxSummary.discountTotal,
      taxAmount: taxSummary.totalTax,
      totalAmount,
      status: isOverBudget ? 'Locked: Overrun' : 'Approved',
      issueDate: poInput.issueDate || new Date().toISOString().split('T')[0],
      expectedDelivery: poInput.expectedDelivery || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      items: normalizedItems,
      termsList: poInput.termsList && poInput.termsList.length > 0
        ? poInput.termsList
        : [{ term: 'Taxes', condition: 'As Applicable' }],
      specialInstruction: poInput.specialInstruction || '',
      rejections: poInput.rejections || '',
      jurisdiction: poInput.jurisdiction || this.systemSettings.jurisdiction || 'Subject to Pune Jurisdiction',
      budgetCheck: {
        approvedBudget,
        currentSpentAndCommitted,
        resultingUtilization,
        isOverBudget
      }
    };

    // Link originating Purchase Requisition if provided
    if (poInput.prId || poInput.linkedPrNumber) {
      this.materialRequisitions = this.materialRequisitions.map(pr => {
        if ((poInput.prId && pr.id === poInput.prId) || (poInput.linkedPrNumber && pr.prNumber === poInput.linkedPrNumber)) {
          return {
            ...pr,
            status: 'PO Issued' as const,
            linkedPoNumber: newPO.poNumber
          };
        }
        return pr;
      });
    }

    if (poInput.stageId && project && project.stages) {
      const targetStage = project.stages.find(s => s.id === poInput.stageId);
      if (targetStage) {
        newPO.stageTitle = targetStage.title;
        if (!isOverBudget) {
          targetStage.committedCost = (targetStage.committedCost || 0) + totalAmount;
        }
      }
    }

    if (isOverBudget) {
      // Trigger approval request & critical alert
      this.approvals.unshift({
        id: `appr-${Date.now()}`,
        type: 'Budget Overrun Lock',
        title: `Budget Breach Lock (${resultingUtilization}%) — PO for ${newPO.projectCode}`,
        requester: 'Procurement Officer',
        department: 'Projects & Procurement',
        projectCode: newPO.projectCode,
        amount: totalAmount,
        triggeredRule: `Proposed PO (₹${(totalAmount / 100000).toFixed(2)}L) pushes utilization to ${resultingUtilization}% of approved budget (₹${(approvedBudget / 100000).toFixed(2)}L).`,
        details: 'Purchase order creation blocked automatically by system policy. Requires Director override.',
        status: 'Pending',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });

      this.addNotification({
        type: 'budget',
        title: `PO Locked: Budget Breach (${resultingUtilization}%)`,
        message: `PO ${newPO.poNumber} on project ${newPO.projectCode} exceeds budget. Awaiting Director approval.`,
        urgency: 'critical',
        actionRoute: 'approvals',
        metadata: {
          subCategory: 'budget_lock',
          projectId: project?.id,
          projectCode: newPO.projectCode,
          projectName: project?.name,
          vertical: project?.vertical,
          poNumber: newPO.poNumber,
          amount: totalAmount
        }
      });
    } else {
      // Add to committed cost
      if (project) {
        project.committedCost += totalAmount;
      }
      this.addNotification({
        type: 'approval',
        title: `Purchase Order Issued: ${newPO.poNumber}`,
        message: `PO issued to ${newPO.supplierName} for ₹${(totalAmount / 100000).toFixed(2)} Lakh${newPO.stageTitle ? ` [${newPO.stageTitle}]` : ''}.`,
        urgency: 'info',
        actionRoute: 'procurement',
        metadata: {
          subCategory: 'po_issued',
          projectId: project?.id,
          projectCode: newPO.projectCode,
          projectName: project?.name,
          vertical: project?.vertical,
          poNumber: newPO.poNumber,
          amount: totalAmount
        }
      });
    }

    this.purchaseOrders.unshift(newPO);
    this.saveToStorage();
    return newPO;
  }

  // Approvals Resolution
  resolveApproval(approvalId: string, decision: 'Approved' | 'Rejected', comment: string, reviewer: string): { success: boolean; message: string } {
    const appr = this.approvals.find(a => a.id === approvalId);
    if (!appr) return { success: false, message: 'Approval request not found.' };

    const activeUser = this.getCurrentUser();
    if (!canRoleAuthorizeApproval(this.currentRole, appr)) {
      return { success: false, message: `Role "${this.currentRole}" is not authorized to sign off "${appr.type}".` };
    }
    if (this.currentRole !== 'Director' && activeUser?.name && appr.requester === activeUser.name) {
      return { success: false, message: 'Segregation of duties: You cannot approve your own request.' };
    }

    appr.status = decision;
    appr.reviewedBy = reviewer;
    appr.reviewComment = comment;

    if (decision === 'Approved') {
      // If it was a Budget Overrun lock, unlock the purchase order
      if (appr.type === 'Budget Overrun Lock' && appr.projectCode) {
        const po = this.purchaseOrders.find(p => p.projectCode === appr.projectCode && p.status === 'Locked: Overrun');
        if (po) {
          po.status = 'Approved';
          po.budgetCheck.overrideApprovedBy = reviewer;
          // commit the cost on project and stage
          const proj = this.projects.find(p => p.code === po.projectCode);
          if (proj) {
            proj.committedCost += po.totalAmount;
            if (po.stageId && proj.stages) {
              const targetStage = proj.stages.find(s => s.id === po.stageId);
              if (targetStage) {
                targetStage.committedCost = (targetStage.committedCost || 0) + po.totalAmount;
              }
            }
          }
        }
      }

      // If it was a quotation discount approval, update exact quotation revision & advance early lead
      if (appr.type === 'Discount & Margin') {
        const quote = this.quotations.find(
          q =>
            (appr.metadata?.quotationId && q.id === appr.metadata.quotationId) ||
            (appr.metadata?.versionCode && q.versionCode === appr.metadata.versionCode)
        ) || this.quotations.find(q => q.isCurrent && (appr.title.includes(q.quotationNumber) || appr.projectCode === q.quotationNumber));
        if (quote) {
          quote.status = 'Approved';
          quote.requiresCommercialApproval = false;
          this.leads = this.leads.map(l => {
            if (l.id === quote.leadId || l.linkedQuotationId === quote.id) {
              return {
                ...l,
                stage: (l.stage === 'New' || l.stage === 'Contacted' || l.stage === 'RFQ Received') ? ('Quotation Sent' as const) : l.stage
              };
            }
            return l;
          });
        }
      }

      // Material Allocation Approval: execute stock deduction & movement
      if (appr.type === 'Material Allocation' && appr.metadata) {
        const { itemId, qty, projectCode } = appr.metadata;
        if (itemId && qty && projectCode) {
          this.issueStock(itemId, qty, projectCode, reviewer || 'Plant Head');
          this.materialAllocations = this.materialAllocations.map(ma =>
            ma.approvalId === appr.id ? { ...ma, status: 'Approved & Issued' } : ma
          );
        }
      }

      // Project Purchase Request Approval: create authorized PO
      if (appr.type === 'Project Purchase Request' && appr.metadata) {
        const { category, material, partNo, qty, rate, gstNumber, totalCost, supplierName, projectCode } = appr.metadata;
        const generatedPO = this.createPurchaseOrder({
          supplierName: supplierName || 'Industrial Supplier',
          projectCode: projectCode || appr.projectCode || this.projects[0]?.code || 'GENERAL-STORES',
          items: [
            {
              itemId: partNo || `PRT-${Date.now().toString().slice(-4)}`,
              itemName: `${material} (${category}) [GSTIN: ${gstNumber || 'NA'}]`,
              qty: qty || 1,
              unitPrice: rate || (totalCost ? totalCost / (qty || 1) : 0),
              total: totalCost || (rate ? rate * (qty || 1) : 0)
            }
          ]
        });
        this.standardizedPurchases = this.standardizedPurchases.map(sp =>
          sp.approvalId === appr.id ? { ...sp, status: 'Approved', generatedPoNumber: generatedPO.poNumber } : sp
        );
      }

      // Budget Cap Increase Request Approval: update project budget
      if (appr.type === 'Budget Cap Increase Request' && appr.projectCode) {
        const proposed = appr.metadata?.totalCost || (appr.amount + (this.projects.find(p => p.code === appr.projectCode)?.budgetApproved || 0));
        if (proposed > 0) {
          this.updateProjectBudget(appr.projectCode, proposed, appr.reviewComment || 'Director authorized budget cap increase', reviewer);
        }
      }

      // Cost-Saving Incentive Award Approval: Disburse award & update project records
      if (appr.type === 'Cost-Saving Incentive Award') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.code === pCode);
        const incAmount = appr.metadata?.incentiveAmount || appr.amount;
        if (proj) {
          proj.incentiveStatus = 'Director Approved';
          proj.incentiveDisbursedAmount = incAmount;
          proj.incentiveApprovedBy = reviewer;
          proj.incentiveApprovalDate = new Date().toISOString().split('T')[0];
        }
        const incRec = this.costSavingIncentiveRecords.find(r => r.projectCode === pCode);
        if (incRec) {
          incRec.status = 'Director Approved';
          incRec.approvedBy = reviewer;
          incRec.approvalDate = new Date().toISOString().split('T')[0];
          incRec.disbursementVoucher = `VCH-INC-${String(Math.floor(Math.random() * 900) + 100)}`;
        }
      }

      // Project Plan Approval: Publish approved plan, budgets & tasks to employee dashboards
      if (appr.type === 'Project Plan Approval') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.id === appr.metadata?.projectId || p.code === pCode);
        if (proj) {
          const todayStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
          proj.planApprovalStatus = 'Approved';
          proj.planApprovedAt = todayStamp;
          proj.planApprovedBy = reviewer;
          proj.planApprovalComment = comment;
          if (proj.status === 'Planning') {
            proj.status = 'Active';
          }
          if (proj.poLineItems && proj.poLineItems.length > 0) {
            const totalLineBudget = proj.poLineItems.reduce((sum, li) => sum + (li.targetBudget || 0), 0);
            if (totalLineBudget > 0) {
              proj.budgetApproved = totalLineBudget;
            }
          }
          this.addNotification({
            type: 'milestone',
            title: `Project Plan Approved: ${proj.code}`,
            message: `Director ${reviewer} approved execution baseline (₹${(proj.budgetApproved / 100000).toFixed(2)}L budget, ${(proj.planTasks || []).length} tasks). Tasks & budgets are now live on assigned employee dashboards.`,
            urgency: 'info',
            actionRoute: 'projects',
            recipientRole: 'All',
            metadata: {
              subCategory: 'plan_approved',
              projectId: proj.id,
              projectCode: proj.code,
              projectName: proj.name,
              vertical: proj.vertical,
              customerName: proj.customerName
            }
          });
        }
      }

      // Controlled Plan Change Request Approval: Apply approved deltas to locked plan baseline
      if (appr.type === 'Plan Change Request') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.id === appr.metadata?.projectId || p.code === pCode);
        const crId = appr.metadata?.planChangeId;
        const cr = proj?.planChangeRequests?.find(c => c.id === crId);
        if (proj && cr) {
          const todayStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
          cr.status = 'Approved';
          cr.reviewedBy = reviewer;
          cr.reviewedAt = todayStamp;
          cr.reviewComment = comment;
          proj.planApprovalStatus = 'Approved';

          if (cr.proposedPatch.budgetApproved !== undefined) {
            proj.budgetApproved = cr.proposedPatch.budgetApproved;
          }
          if (cr.proposedPatch.targetDate) {
            proj.targetDate = cr.proposedPatch.targetDate;
          }
          if (cr.proposedPatch.poLineItemId) {
            const line = proj.poLineItems?.find(li => li.id === cr.proposedPatch.poLineItemId);
            if (line) {
              if (cr.proposedPatch.poLineItemBudget !== undefined) line.targetBudget = cr.proposedPatch.poLineItemBudget;
              if (cr.proposedPatch.poLineItemTargetDate) line.targetCompletionDate = cr.proposedPatch.poLineItemTargetDate;
            }
            if (proj.poLineItems && proj.poLineItems.length > 0 && cr.proposedPatch.budgetApproved === undefined) {
              proj.budgetApproved = proj.poLineItems.reduce((s, li) => s + (li.targetBudget || 0), 0);
            }
          }
          if (cr.proposedPatch.taskId) {
            const t = proj.planTasks?.find(tk => tk.id === cr.proposedPatch.taskId);
            if (t) {
              if (cr.proposedPatch.taskDueDate) {
                t.dueDate = cr.proposedPatch.taskDueDate;
                t.durationDays = computeDaysDuration(t.startDate, t.dueDate);
              }
              if (cr.proposedPatch.taskBudget !== undefined) t.targetBudget = cr.proposedPatch.taskBudget;
            }
          }

          this.addNotification({
            type: 'milestone',
            title: `Plan Revision Approved: ${proj.code}`,
            message: `${cr.impactType} revision (${cr.summary}) approved by ${reviewer}. Team schedules updated.`,
            urgency: 'info',
            actionRoute: 'projects',
            recipientRole: 'All',
            metadata: {
              subCategory: 'plan_change',
              projectId: proj.id,
              projectCode: proj.code,
              projectName: proj.name
            }
          });
        }
      }

      // Structured IPR Approval: Commit spend across Project, PO Line Item, Milestone & Task
      if (appr.type === 'Internal Purchase Request (IPR)') {
        const iprId = appr.metadata?.iprId;
        const ipr = this.iprs.find(r => r.id === iprId || r.approvalRule.approvalId === appr.id);
        if (ipr) {
          const todayStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
          ipr.status = 'Approved';
          ipr.approvedBy = reviewer;
          ipr.approvedAt = todayStamp;

          const proj = this.projects.find(p => p.id === ipr.projectId || p.code === ipr.projectCode);
          if (proj) {
            proj.committedCost = (proj.committedCost || 0) + ipr.estimatedTotal;
            if (ipr.poLineItemId) {
              const li = proj.poLineItems?.find(l => l.id === ipr.poLineItemId);
              if (li) li.committedCost = (li.committedCost || 0) + ipr.estimatedTotal;
            }
            if (ipr.taskId) {
              const tk = proj.planTasks?.find(t => t.id === ipr.taskId);
              if (tk) tk.committedCost = (tk.committedCost || 0) + ipr.estimatedTotal;
            }
          }

          this.addNotification({
            type: 'approval',
            title: `IPR Approved: ${ipr.iprNumber}`,
            message: `${ipr.description} (₹${ipr.estimatedTotal.toLocaleString('en-IN')}) approved by ${reviewer}. Ready for procurement & invoice upload.`,
            urgency: 'info',
            actionRoute: 'procurement',
            recipientRole: 'All',
            metadata: {
              subCategory: 'ipr_approved',
              projectId: ipr.projectId,
              projectCode: ipr.projectCode,
              amount: ipr.estimatedTotal,
              requester: ipr.createdBy
            }
          });
        }
      }

      // Project Scope Change Approval: expand baseline budget, expense limit & shift target date
      if (appr.type === 'Project Scope Change') {
        const sco = this.changeOrders.find(
          s =>
            (appr.metadata?.scoId && s.id === appr.metadata.scoId) ||
            (s.projectCode === appr.projectCode && appr.title.includes(s.title.slice(0, 20)))
        );
        if (sco) {
          sco.status = 'Approved & Applied';
          const proj = this.projects.find(p => p.code === sco.projectCode || p.code === appr.projectCode);
          if (proj) {
            proj.budgetApproved += sco.costImpact;
            if (proj.expenseLimit !== undefined) {
              proj.expenseLimit += sco.costImpact;
            }
            if (sco.scheduleDaysImpact && proj.targetDate) {
              const dt = new Date(`${proj.targetDate}T00:00:00`);
              if (!Number.isNaN(dt.getTime())) {
                dt.setDate(dt.getDate() + sco.scheduleDaysImpact);
                proj.targetDate = dt.toISOString().split('T')[0];
              }
            }
          }
        }
      }
    } else if (decision === 'Rejected') {
      if (appr.type === 'Project Scope Change') {
        const sco = this.changeOrders.find(
          s =>
            (appr.metadata?.scoId && s.id === appr.metadata.scoId) ||
            (s.projectCode === appr.projectCode && appr.title.includes(s.title.slice(0, 20)))
        );
        if (sco) {
          sco.status = 'Rejected';
        }
      }
      if (appr.type === 'Discount & Margin') {
        const quote = this.quotations.find(
          q =>
            (appr.metadata?.quotationId && q.id === appr.metadata.quotationId) ||
            (appr.metadata?.versionCode && q.versionCode === appr.metadata.versionCode)
        ) || this.quotations.find(q => q.isCurrent && (appr.title.includes(q.quotationNumber) || appr.projectCode === q.quotationNumber));
        if (quote) {
          quote.status = 'Rejected';
        }
      }
      if (appr.type === 'Material Allocation') {
        this.materialAllocations = this.materialAllocations.map(ma =>
          ma.approvalId === appr.id ? { ...ma, status: 'Rejected' } : ma
        );
      }
      if (appr.type === 'Project Purchase Request') {
        this.standardizedPurchases = this.standardizedPurchases.map(sp =>
          sp.approvalId === appr.id ? { ...sp, status: 'Rejected' } : sp
        );
      }
      if (appr.type === 'Cost-Saving Incentive Award') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.code === pCode);
        if (proj) {
          proj.incentiveStatus = 'Forfeited';
        }
      }
      if (appr.type === 'Project Plan Approval') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.id === appr.metadata?.projectId || p.code === pCode);
        if (proj) {
          proj.planApprovalStatus = 'Changes Requested';
          proj.planApprovalComment = comment;
        }
      }
      if (appr.type === 'Plan Change Request') {
        const pCode = appr.metadata?.projectCode || appr.projectCode;
        const proj = this.projects.find(p => p.id === appr.metadata?.projectId || p.code === pCode);
        const cr = proj?.planChangeRequests?.find(c => c.id === appr.metadata?.planChangeId);
        if (proj && cr) {
          cr.status = 'Rejected';
          cr.reviewedBy = reviewer;
          cr.reviewedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
          cr.reviewComment = comment;
          proj.planApprovalStatus = 'Approved';
        }
      }
      if (appr.type === 'Internal Purchase Request (IPR)') {
        const ipr = this.iprs.find(r => r.id === appr.metadata?.iprId || r.approvalRule.approvalId === appr.id);
        if (ipr) {
          ipr.status = 'Rejected';
          ipr.rejectionReason = comment || 'Rejected during authorization review';
        }
      }
    }

    this.addNotification({
      type: 'approval',
      title: `Approval ${decision}: ${appr.title.slice(0, 30)}...`,
      message: `Signed off by ${reviewer}: "${comment}"`,
      urgency: decision === 'Approved' ? 'info' : 'warning',
      actionRoute: 'approvals'
    });

    this.saveToStorage();
    return { success: true, message: `Approval ${decision.toLowerCase()}.` };
  }

  // Notifications
  addNotification(n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) {
    const now = new Date();
    const raw: AppNotification = {
      ...n,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      createdAt: now.toISOString(),
      read: false
    };
    this.notifications.unshift(this.normalizeNotification(raw));
    this.saveToStorage();
  }

  markAllNotificationsRead() {
    this.notifications = this.notifications.map(n => ({ ...n, read: true }));
    this.saveToStorage();
  }

  markNotificationRead(notificationId: string) {
    this.notifications = this.notifications.map(n => n.id === notificationId ? { ...n, read: true } : n);
    this.saveToStorage();
  }

  toggleNotificationRead(notificationId: string) {
    this.notifications = this.notifications.map(n => n.id === notificationId ? { ...n, read: !n.read } : n);
    this.saveToStorage();
  }

  // Material Allocation Methods (Master Stock Yard -> Project)
  requestMaterialAllocation(data: {
    projectCode: string;
    itemId: string;
    qty: number;
    purpose: string;
    requester?: string;
  }): { success: boolean; isOverBudget?: boolean; message: string; allocation?: MaterialAllocationRecord } {
    const item = this.inventory.find(i => i.id === data.itemId);
    if (!item) {
      return { success: false, message: 'Selected item not found in Master Stock Yard directory.' };
    }
    if (item.available < data.qty) {
      return { 
        success: false, 
        message: `Insufficient stock in yard. Requested ${data.qty} ${item.uom}, but only ${item.available} ${item.uom} available.` 
      };
    }

    const totalCost = data.qty * item.unitCost;
    const project = this.projects.find(p => p.code === data.projectCode);
    if (project) {
      const currentSpent = project.actualCost + project.committedCost;
      if (currentSpent >= project.budgetApproved || (currentSpent + totalCost) > project.budgetApproved) {
        return {
          success: false,
          isOverBudget: true,
          message: `Budget Cap Exceeded: Allocating ₹${totalCost.toLocaleString('en-IN')} pushes project spend to ₹${(currentSpent + totalCost).toLocaleString('en-IN')}, exceeding approved budget cap of ₹${project.budgetApproved.toLocaleString('en-IN')}. Director permission and budget cap update required.`
        };
      }
    }

    const user = data.requester || this.getCurrentUser().name;
    const approvalId = `appr-alloc-${Date.now()}`;
    const allocId = `alloc-${Date.now()}`;

    // 1. Create Approval Request routed to Plant Head / Project Head
    this.approvals.unshift({
      id: approvalId,
      type: 'Material Allocation',
      title: `Material Allocation: ${data.qty} ${item.uom} of ${item.name} for ${data.projectCode}`,
      requester: user,
      department: `${project?.vertical || 'Plant'} Operations`,
      projectCode: data.projectCode,
      amount: totalCost,
      triggeredRule: 'Mandatory Plant Head / Project Head authorization before yard stock consumption.',
      details: `Category: ${item.category} | Part No: ${item.code} | Qty: ${data.qty} ${item.uom} | Rate: ₹${item.unitCost} | Total: ₹${totalCost.toLocaleString('en-IN')} | Purpose: ${data.purpose}`,
      status: 'Pending',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      metadata: {
        type: 'allocation',
        itemId: item.id,
        itemCode: item.code,
        itemName: item.name,
        category: item.category,
        partNo: item.code,
        qty: data.qty,
        uom: item.uom,
        rate: item.unitCost,
        totalCost,
        purpose: data.purpose
      }
    });

    // 2. Track record in Material Allocations
    const newRecord: MaterialAllocationRecord = {
      id: allocId,
      projectCode: data.projectCode,
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      category: item.category,
      qty: data.qty,
      uom: item.uom,
      unitCost: item.unitCost,
      totalCost,
      requester: user,
      approverRole: 'Plant Head',
      status: 'Pending Approval',
      requestDate: new Date().toISOString().split('T')[0],
      approvalId,
      purpose: data.purpose
    };
    this.materialAllocations.unshift(newRecord);

    // 3. Issue in-app notification
    this.addNotification({
      type: 'approval',
      title: `Material Allocation Request (${data.projectCode})`,
      message: `${data.qty} ${item.uom} of ${item.name} requested by ${user}. Awaiting Plant Head sign-off.`,
      urgency: 'info',
      actionRoute: 'approvals'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `Material allocation request submitted for Plant Head sign-off (Approval Ref: ${approvalId}).`,
      allocation: newRecord
    };
  }

  // Standardized Project Purchase Request Method
  requestStandardizedPurchase(data: {
    projectCode: string;
    category: 'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical' | 'Hardware';
    material: string;
    partNo: string;
    qty: number;
    uom?: string;
    rate: number;
    gstNumber: string;
    supplierName: string;
    requester?: string;
  }): { success: boolean; isOverBudget?: boolean; message: string; purchase?: StandardizedPurchaseItem } {
    if (!data.material.trim() || !data.partNo.trim()) {
      return { success: false, message: 'Material description and Part No. are mandatory.' };
    }
    if (data.qty <= 0 || data.rate <= 0) {
      return { success: false, message: 'Quantity and Rate must be greater than zero.' };
    }
    if (!data.gstNumber.trim()) {
      return { success: false, message: 'Vendor GST Number is mandatory for industrial purchase tax compliance.' };
    }

    const uom = data.uom || 'Nos';
    const subtotal = data.qty * data.rate;
    const taxRate = 18;
    const taxAmount = Math.round(subtotal * (taxRate / 100));
    const totalCost = subtotal + taxAmount;
    const project = this.projects.find(p => p.code === data.projectCode);
    if (project) {
      const currentSpent = project.actualCost + project.committedCost;
      if (currentSpent >= project.budgetApproved || (currentSpent + totalCost) > project.budgetApproved) {
        return {
          success: false,
          isOverBudget: true,
          message: `Budget Cap Exceeded: Purchase requisition of ₹${totalCost.toLocaleString('en-IN')} pushes project spend to ₹${(currentSpent + totalCost).toLocaleString('en-IN')}, exceeding approved budget cap of ₹${project.budgetApproved.toLocaleString('en-IN')}. Director permission and budget cap update required.`
        };
      }
    }

    const user = data.requester || this.getCurrentUser().name;
    const approvalId = `appr-purch-${Date.now()}`;
    const purId = `pur-${Date.now()}`;

    // 1. Create Approval Request routed to Plant Head / Project Head
    this.approvals.unshift({
      id: approvalId,
      type: 'Project Purchase Request',
      title: `Project Purchase: ${data.material} (Part No: ${data.partNo}) for ${data.projectCode}`,
      requester: user,
      department: `${project?.vertical || 'Plant'} Procurement`,
      projectCode: data.projectCode,
      amount: totalCost,
      triggeredRule: 'Plant Head / Project Head approval required for project purchase authorization.',
      details: `Category: ${data.category} | Material: ${data.material} | Part No: ${data.partNo} | Qty: ${data.qty} ${uom} | Rate: ₹${data.rate} | GSTIN: ${data.gstNumber} | Tax (18%): ₹${taxAmount.toLocaleString('en-IN')} | Total: ₹${totalCost.toLocaleString('en-IN')} | Supplier: ${data.supplierName}`,
      status: 'Pending',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      metadata: {
        type: 'purchase',
        category: data.category,
        material: data.material,
        partNo: data.partNo,
        qty: data.qty,
        uom,
        rate: data.rate,
        gstNumber: data.gstNumber,
        taxAmount,
        totalCost,
        supplierName: data.supplierName,
        projectCode: data.projectCode
      }
    });

    // 2. Track record in Standardized Purchases
    const newPurchase: StandardizedPurchaseItem = {
      id: purId,
      projectCode: data.projectCode,
      category: data.category,
      material: data.material,
      partNo: data.partNo,
      qty: data.qty,
      uom,
      rate: data.rate,
      gstNumber: data.gstNumber,
      taxRate,
      taxAmount,
      totalCost,
      supplierName: data.supplierName,
      requester: user,
      status: 'Pending Plant Head Approval',
      requestDate: new Date().toISOString().split('T')[0],
      approvalId
    };
    this.standardizedPurchases.unshift(newPurchase);

    // 3. Issue in-app notification
    this.addNotification({
      type: 'approval',
      title: `Purchase Authorization Request (${data.projectCode})`,
      message: `${data.material} (Part No: ${data.partNo}) for ₹${totalCost.toLocaleString('en-IN')} requested by ${user}. Awaiting Plant Head sign-off.`,
      urgency: 'info',
      actionRoute: 'approvals'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `Purchase request logged in standardized format and routed to Plant Head (Approval Ref: ${approvalId}).`,
      purchase: newPurchase
    };
  }

  // Update Project Budget Cap (Director Authorization Workflow)
  updateProjectBudget(
    projectIdOrCode: string,
    newBudget: number,
    justification?: string,
    approvedBy?: string
  ): { success: boolean; message: string; project?: Project } {
    if (newBudget <= 0) {
      return { success: false, message: 'Approved budget must be greater than zero.' };
    }
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) {
      return { success: false, message: `Project ${projectIdOrCode} not found in directory.` };
    }

    const previousBudget = project.budgetApproved;
    project.budgetApproved = newBudget;
    if (project.expenseLimit && project.expenseLimit === previousBudget) {
      project.expenseLimit = newBudget;
    }

    // Check if any purchase orders were locked due to overrun and can now be unlocked
    let unlockedCount = 0;
    const currentSpent = project.actualCost + project.committedCost;
    let availableBuffer = Math.max(0, newBudget - currentSpent);

    this.purchaseOrders = this.purchaseOrders.map(po => {
      if (po.projectCode === project.code && po.status === 'Locked: Overrun') {
        if (po.totalAmount <= availableBuffer) {
          unlockedCount++;
          availableBuffer -= po.totalAmount;
          project.committedCost += po.totalAmount;
          return {
            ...po,
            status: 'Approved',
            budgetCheck: {
              ...po.budgetCheck,
              approvedBudget: newBudget,
              isOverBudget: false,
              resultingUtilization: Number((((project.actualCost + project.committedCost) / newBudget) * 100).toFixed(1)),
              overrideApprovedBy: approvedBy || 'Managing Director'
            }
          };
        }
      }
      return po;
    });

    const actor = approvedBy || this.getCurrentUser()?.name || 'Managing Director';
    this.addNotification({
      type: 'budget',
      title: `Project Budget Cap Updated (${project.code})`,
      message: `Budget cap increased from ₹${(previousBudget / 100000).toFixed(2)}L to ₹${(newBudget / 100000).toFixed(2)}L by ${actor}.${justification ? ` Reason: ${justification}` : ''}${unlockedCount > 0 ? ` Automatically unlocked ${unlockedCount} POs.` : ''}`,
      urgency: 'info',
      actionRoute: 'projects'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `Project budget cap updated to ₹${(newBudget / 100000).toFixed(2)}L. ${unlockedCount > 0 ? `${unlockedCount} locked purchase orders released.` : 'Project unlocked.'}`,
      project
    };
  }

  // Request Director Budget Increase (Non-Director Workflow)
  requestDirectorBudgetIncrease(data: {
    projectCode: string;
    currentBudget: number;
    proposedBudget: number;
    reason: string;
    requester?: string;
  }): { success: boolean; message: string; approvalId?: string } {
    const project = this.projects.find(p => p.code === data.projectCode);
    const user = data.requester || this.getCurrentUser()?.name || 'Project Manager';
    const approvalId = `appr-budg-${Date.now()}`;
    const increaseAmount = Math.max(0, data.proposedBudget - data.currentBudget);

    this.approvals.unshift({
      id: approvalId,
      type: 'Budget Cap Increase Request',
      title: `Director Budget Cap Increase for ${data.projectCode}: ₹${(data.currentBudget / 100000).toFixed(2)}L ➔ ₹${(data.proposedBudget / 100000).toFixed(2)}L`,
      requester: user,
      department: `${project?.vertical || 'Industrial'} Execution`,
      projectCode: data.projectCode,
      amount: increaseAmount,
      triggeredRule: 'Mandatory Director authorization required to expand approved project budget cap.',
      details: `Project: ${project?.name || data.projectCode} | Current Cap: ₹${data.currentBudget.toLocaleString('en-IN')} | Requested Cap: ₹${data.proposedBudget.toLocaleString('en-IN')} (+₹${increaseAmount.toLocaleString('en-IN')}) | Justification: ${data.reason}`,
      status: 'Pending',
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      metadata: {
        type: 'purchase',
        projectCode: data.projectCode,
        totalCost: data.proposedBudget,
        purpose: data.reason
      }
    });

    this.addNotification({
      type: 'budget',
      title: `Director Budget Increase Requested (${data.projectCode})`,
      message: `${user} requested budget expansion to ₹${(data.proposedBudget / 100000).toFixed(2)}L (+₹${(increaseAmount / 100000).toFixed(2)}L). Reason: ${data.reason}`,
      urgency: 'warning',
      actionRoute: 'approvals',
      recipientRole: 'Director'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `Budget increase request submitted to Director (Approval Ref: ${approvalId}).`,
      approvalId
    };
  }

  // Attach Proof of Purchase to Approved PO (Transparency Feature)
  attachPurchaseProof(
    poIdOrNumber: string,
    proof: PurchaseProofAttachment
  ): { success: boolean; message: string; po?: PurchaseOrder } {
    const po = this.purchaseOrders.find(p => p.id === poIdOrNumber || p.poNumber === poIdOrNumber);
    if (!po) {
      return { success: false, message: `Purchase order ${poIdOrNumber} not found.` };
    }

    po.proofAttachment = proof;

    // Also link to standardized purchase record if matching
    this.standardizedPurchases = this.standardizedPurchases.map(sp => {
      if (sp.generatedPoNumber === po.poNumber) {
        return { ...sp, proofAttachment: proof };
      }
      return sp;
    });

    this.addNotification({
      type: 'approval',
      title: `Proof of Purchase Uploaded (${po.poNumber})`,
      message: `${proof.name} (${proof.size}) attached for ${po.supplierName} by ${proof.uploadedBy || 'Team Member'}.`,
      urgency: 'info',
      actionRoute: 'procurement'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `Proof of purchase (${proof.name}) attached successfully for transparency.`,
      po
    };
  }

  getMaterialAllocations(projectCode?: string): MaterialAllocationRecord[] {
    if (projectCode) {
      return this.materialAllocations.filter(ma => ma.projectCode === projectCode);
    }
    return [...this.materialAllocations];
  }

  getStandardizedPurchases(projectCode?: string): StandardizedPurchaseItem[] {
    if (projectCode) {
      return this.standardizedPurchases.filter(sp => sp.projectCode === projectCode);
    }
    return [...this.standardizedPurchases];
  }

  // ============================================================================
  // Project Cost-Saving Incentive Engine (Gainsharing USP Feature)
  // ============================================================================

  calculateProjectSavings(project: Project) {
    const poValue = project.poValue !== undefined ? project.poValue : Math.round(project.budgetApproved * 1.25);
    const expenseLimit = project.expenseLimit !== undefined ? project.expenseLimit : project.budgetApproved;
    const actualCost = project.actualCost || 0;
    const savingsAchieved = Math.max(0, expenseLimit - actualCost);
    const incentiveRate = project.incentivePercentage !== undefined ? project.incentivePercentage : this.defaultIncentivePercentage;
    const incentiveAmount = Math.round(savingsAchieved * (incentiveRate / 100));
    const retainedGain = savingsAchieved - incentiveAmount;
    
    const plannedProfit = poValue - expenseLimit;
    const plannedMarginPercent = poValue > 0 ? Number(((plannedProfit / poValue) * 100).toFixed(1)) : 0;
    
    const realizedProfit = poValue - actualCost;
    const realizedMarginPercent = poValue > 0 ? Number(((realizedProfit / poValue) * 100).toFixed(1)) : 0;
    const marginExpansion = Number((realizedMarginPercent - plannedMarginPercent).toFixed(1));
    
    // Linked project customer Tax/Final invoices & receivables (exclude Proforma & Converted drafts)
    const projectInvoices = this.invoices.filter(
      i => (i.projectId === project.id || i.projectCode === project.code) && isStatutoryTaxInvoice(i)
    );
    const totalInvoiced = projectInvoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = projectInvoices.reduce((s, i) => s + (i.amountPaid || 0), 0);
    const pendingReceivablesAmount = projectInvoices.reduce((s, i) => s + (i.balanceDue || 0), 0);
    const unpaidInvoicesCount = projectInvoices.filter(i => i.status !== 'Paid' || (i.balanceDue || 0) > 0).length;

    // 4 Strict Statutory Gates
    // Gate 1: Project is officially finished (100% progress and Completed or Closed status)
    const isOfficiallyDone = project.progressPercent === 100 && (project.status === 'Completed' || project.status === 'Closed');

    // Gate 2: All customer milestone payments have been completed
    const arePaymentsCompleted = projectInvoices.length > 0 && unpaidInvoicesCount === 0 && pendingReceivablesAmount === 0;

    // Gate 3: All open PO commitments reconciled
    const areCommitmentsCleared = (project.committedCost || 0) === 0;

    // Gate 4: Total actual expenses strictly less than Director's set expense limit
    const hasSavings = actualCost < expenseLimit && savingsAchieved > 0;

    // Cost-Saving Winner strictly requires:
    // 1. Project officially completed (100% progress & Completed status)
    // 2. All customer milestone invoices fully collected/paid
    // 3. Open commitments zero
    // 4. Actual expenses less than expense limit (positive savings achieved)
    const isCostSavingApplied = isOfficiallyDone && arePaymentsCompleted && areCommitmentsCleared && hasSavings;
    const isEligible = isCostSavingApplied;

    // Gate verification status message
    let gateStatusMessage = 'Officially Verified: 100% milestone completion & customer payments fully settled.';
    if (!isOfficiallyDone) {
      gateStatusMessage = `Project is in-flight (${project.progressPercent}% - ${project.status}). Cost-saving gainsharing applies only after 100% official completion.`;
    } else if (!arePaymentsCompleted) {
      gateStatusMessage = `Customer payments pending settlement: ₹${(pendingReceivablesAmount / 100000).toFixed(2)}L outstanding across ${unpaidInvoicesCount} invoice(s).`;
    } else if (!areCommitmentsCleared) {
      gateStatusMessage = `Open vendor commitments pending: ₹${((project.committedCost || 0) / 100000).toFixed(2)}L in purchase orders must be closed.`;
    } else if (!hasSavings) {
      gateStatusMessage = `Actual expenses (₹${(actualCost / 100000).toFixed(2)}L) equal or exceed Director limit (₹${(expenseLimit / 100000).toFixed(2)}L). No savings achieved.`;
    }

    return {
      poValue,
      expenseLimit,
      actualCost,
      savingsAchieved,
      incentiveRate,
      incentiveAmount,
      retainedGain,
      plannedProfit,
      plannedMarginPercent,
      realizedProfit,
      realizedMarginPercent,
      marginExpansion,
      // Dynamic distribution: use project's custom distribution if present, otherwise default
      distribution: (project.incentiveDistribution && project.incentiveDistribution.length > 0)
        ? project.incentiveDistribution.map(d => ({
            role: d.role,
            name: d.name,
            sharePercent: d.sharePercent,
            amount: Math.round(incentiveAmount * (d.sharePercent / 100))
          }))
        : [
            { role: 'Plant Head / Workshop Head', name: project.owner || 'Plant Head', sharePercent: 40, amount: Math.round(incentiveAmount * 0.4) },
            { role: 'Project Manager / Lead', name: project.teamMembers[0] || 'Project Lead', sharePercent: 30, amount: Math.round(incentiveAmount * 0.3) },
            { role: 'Shop-Floor Technicians & Fitters', name: project.teamMembers.slice(1).join(', ') || 'Assembly Crew', sharePercent: 30, amount: Math.round(incentiveAmount * 0.3) }
          ],
      // Statutory Gate Verification Breakdown
      isOfficiallyDone,
      arePaymentsCompleted,
      areCommitmentsCleared,
      hasSavings,
      isCostSavingApplied,
      isEligible,
      unpaidInvoicesCount,
      pendingReceivablesAmount,
      totalInvoiced,
      totalPaid,
      projectInvoicesCount: projectInvoices.length,
      gateStatusMessage
    };
  }

  getCostSavingIncentiveRecords(scope?: BusinessScope): CostSavingIncentiveRecord[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.costSavingIncentiveRecords];
    }
    return this.costSavingIncentiveRecords.filter(r => r.vertical === targetScope);
  }

  getAllCostSavingIncentiveRecords(): CostSavingIncentiveRecord[] {
    return [...this.costSavingIncentiveRecords];
  }

  getDefaultIncentivePercentage(): number {
    return this.defaultIncentivePercentage;
  }

  setDefaultIncentivePercentage(percentage: number) {
    this.defaultIncentivePercentage = percentage;
    this.saveToStorage();
  }

  updateProjectIncentiveConfig(
    projectId: string,
    config: { expenseLimit?: number; incentivePercentage?: number; poValue?: number }
  ) {
    const proj = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!proj) return { success: false, message: 'Project not found.' };

    if (config.expenseLimit !== undefined) {
      proj.expenseLimit = Number(config.expenseLimit);
    }
    if (config.incentivePercentage !== undefined) {
      proj.incentivePercentage = Number(config.incentivePercentage);
    }
    if (config.poValue !== undefined) {
      proj.poValue = Number(config.poValue);
    }

    this.saveToStorage();
    const expLmt = proj.expenseLimit !== undefined ? proj.expenseLimit : proj.budgetApproved;
    return {
      success: true,
      message: `Incentive parameters updated for ${proj.code}. Expense Limit: ₹${(expLmt / 100000).toFixed(2)}L, Incentive Share: ${proj.incentivePercentage || 20}%.`
    };
  }

  updateProjectIncentiveDistribution(
    projectId: string,
    distribution: IncentiveDistributionItem[]
  ): { success: boolean; message: string } {
    const proj = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!proj) return { success: false, message: 'Project not found.' };

    const totalPct = distribution.reduce((sum, item) => sum + (Number(item.sharePercent) || 0), 0);
    // Tolerance for float precision (must sum to 100%)
    if (Math.abs(totalPct - 100) > 0.1 && distribution.length > 0) {
      return {
        success: false,
        message: `Share percentages must sum to 100.0%. Current total: ${totalPct.toFixed(1)}%.`
      };
    }

    const calc = this.calculateProjectSavings(proj);
    const updatedDist: IncentiveDistributionItem[] = distribution.map(d => ({
      id: d.id || `dist-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      role: (d.role || '').trim() || 'Team Member',
      name: (d.name || '').trim() || 'Designated Personnel',
      sharePercent: Number(d.sharePercent),
      amount: Math.round(calc.incentiveAmount * (Number(d.sharePercent) / 100))
    }));

    proj.incentiveDistribution = updatedDist;

    // Sync to linked CostSavingIncentiveRecord if exists
    const recIdx = this.costSavingIncentiveRecords.findIndex(r => r.projectCode === proj.code);
    if (recIdx >= 0) {
      this.costSavingIncentiveRecords[recIdx].distribution = updatedDist;
    }

    this.saveToStorage();
    return {
      success: true,
      message: `Incentive distribution updated for ${proj.code} across ${updatedDist.length} recipients.`
    };
  }

  claimCostSavingIncentive(projectId: string, requester: string) {
    const proj = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!proj) return { success: false, message: 'Project not found.' };

    const calc = this.calculateProjectSavings(proj);
    if (!calc.isCostSavingApplied) {
      return {
        success: false,
        message: `🚫 Cost-Saving Incentive Locked:\n\n${calc.gateStatusMessage}`
      };
    }

    // Use project's custom distribution if configured, otherwise standard default
    const dist: IncentiveDistributionItem[] = (proj.incentiveDistribution && proj.incentiveDistribution.length > 0)
      ? proj.incentiveDistribution.map(d => ({
          ...d,
          amount: Math.round(calc.incentiveAmount * (d.sharePercent / 100))
        }))
      : [
          { role: 'Plant Head / Workshop Head', name: proj.owner || 'Workshop Head', sharePercent: 40, amount: Math.round(calc.incentiveAmount * 0.4) },
          { role: 'Project Manager / Lead', name: proj.teamMembers[0] || 'Project Lead', sharePercent: 30, amount: Math.round(calc.incentiveAmount * 0.3) },
          { role: 'Shop-Floor Technicians & Fitters', name: proj.teamMembers.slice(1).join(', ') || 'Shop Technicians', sharePercent: 30, amount: Math.round(calc.incentiveAmount * 0.3) }
        ];

    proj.incentiveStatus = 'Claimed';
    proj.incentiveDistribution = dist;

    // Check if an existing pending approval request exists
    let approval = this.approvals.find(a => a.type === 'Cost-Saving Incentive Award' && a.projectCode === proj.code && a.status === 'Pending');
    if (!approval) {
      approval = {
        id: `appr-inc-${Date.now()}`,
        type: 'Cost-Saving Incentive Award',
        title: `Cost-Saving Incentive Award (₹${calc.incentiveAmount.toLocaleString('en-IN')} on ₹${calc.savingsAchieved.toLocaleString('en-IN')} Savings) — ${proj.code}`,
        requester: requester || proj.owner,
        department: `${proj.vertical} Workshop`,
        projectCode: proj.code,
        amount: calc.incentiveAmount,
        triggeredRule: `Project executed at ₹${(calc.actualCost / 100000).toFixed(2)}L against ₹${(calc.expenseLimit / 100000).toFixed(2)}L limit (+₹${calc.savingsAchieved.toLocaleString('en-IN')} saved). Director ${calc.incentiveRate}% gainsharing rate.`,
        details: `Customer PO: ₹${(calc.poValue / 100000).toFixed(2)}L | Director Limit: ₹${(calc.expenseLimit / 100000).toFixed(2)}L | Incurred Cost: ₹${(calc.actualCost / 100000).toFixed(2)}L | Cost Savings: ₹${calc.savingsAchieved.toLocaleString('en-IN')} | Realized Margin: ${calc.realizedMarginPercent}% (+${calc.marginExpansion}%) | Incentive Award: ₹${calc.incentiveAmount.toLocaleString('en-IN')} | Retained Company Profit: ₹${calc.retainedGain.toLocaleString('en-IN')}`,
        status: 'Pending',
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
        metadata: {
          type: 'incentive',
          projectCode: proj.code,
          poValue: calc.poValue,
          expenseLimit: calc.expenseLimit,
          actualCost: calc.actualCost,
          savingsAchieved: calc.savingsAchieved,
          incentivePercentage: calc.incentiveRate,
          incentiveAmount: calc.incentiveAmount,
          retainedGain: calc.retainedGain,
          plantHead: proj.owner,
          projectManager: proj.teamMembers[0]
        }
      };
      this.approvals.unshift(approval);
    }

    // Upsert record in costSavingIncentiveRecords
    const existingRecIdx = this.costSavingIncentiveRecords.findIndex(r => r.projectCode === proj.code);
    const recData: CostSavingIncentiveRecord = {
      id: existingRecIdx >= 0 ? this.costSavingIncentiveRecords[existingRecIdx].id : `inc-rec-${Date.now()}`,
      projectId: proj.id,
      projectCode: proj.code,
      projectName: proj.name,
      vertical: proj.vertical,
      poNumber: proj.poNumber,
      poValue: calc.poValue,
      expenseLimit: calc.expenseLimit,
      actualCost: calc.actualCost,
      savingsAchieved: calc.savingsAchieved,
      incentivePercentage: calc.incentiveRate,
      incentiveAmount: calc.incentiveAmount,
      retainedCompanyGain: calc.retainedGain,
      status: 'Claimed',
      claimedBy: requester || proj.owner,
      claimDate: new Date().toISOString().split('T')[0],
      distribution: dist
    };

    if (existingRecIdx >= 0) {
      this.costSavingIncentiveRecords[existingRecIdx] = recData;
    } else {
      this.costSavingIncentiveRecords.unshift(recData);
    }

    this.addNotification({
      type: 'approval',
      title: `Cost-Saving Incentive Claim: ${proj.code}`,
      message: `Team achieved ₹${calc.savingsAchieved.toLocaleString('en-IN')} savings on ${proj.code}. Incentive claim of ₹${calc.incentiveAmount.toLocaleString('en-IN')} routed to Director.`,
      urgency: 'info',
      actionRoute: 'approvals'
    });

    this.saveToStorage();
    return {
      success: true,
      message: `✓ Cost-Saving Incentive claim for ₹${calc.incentiveAmount.toLocaleString('en-IN')} submitted to Director Andrew Forbat for formal sign-off!`
    };
  }

  getTotalCostSavingsSummary() {
    return this.getCachedComputed('totalCostSavingsSummary', () => {
      let totalSavings = 0;
      let totalIncentivesDisbursed = 0;
      let totalRetainedGain = 0;
      let eligibleCount = 0;

      this.projects.forEach(p => {
        const calc = this.calculateProjectSavings(p);
        if (calc.isCostSavingApplied) {
          totalSavings += calc.savingsAchieved;
          eligibleCount++;
          if (p.incentiveStatus === 'Director Approved' || p.incentiveStatus === 'Disbursed') {
            totalIncentivesDisbursed += calc.incentiveAmount;
            totalRetainedGain += calc.retainedGain;
          } else {
            totalRetainedGain += calc.retainedGain;
          }
        }
      });

      return {
        totalSavings,
        totalIncentivesDisbursed,
        totalRetainedGain,
        eligibleCount
      };
    });
  }

  // Master Data Methods (PRD FR-003)
  getCustomers(scope?: BusinessScope): CustomerRecord[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') {
      return [...this.customers];
    }
    return this.customers.filter(c => c.vertical === targetScope);
  }

  addCustomer(cust: Omit<CustomerRecord, 'id'>): CustomerRecord {
    const normGstin = (cust.gstin || '').trim().toUpperCase();
    const normName = cust.companyName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const existing = this.customers.find(c => {
      const cGstin = (c.gstin || '').trim().toUpperCase();
      if (normGstin && normGstin.length >= 15 && cGstin === normGstin) return true;
      return normName !== '' && c.companyName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === normName;
    });
    if (existing) {
      existing.contactPerson = existing.contactPerson || cust.contactPerson;
      existing.email = existing.email || cust.email;
      existing.phone = existing.phone || cust.phone;
      existing.gstin = existing.gstin || cust.gstin;
      existing.address = existing.address || cust.address;
      existing.stateCode = existing.stateCode || cust.stateCode;
      existing.stateName = existing.stateName || cust.stateName;
      this.saveToStorage();
      return existing;
    }
    const created: CustomerRecord = {
      ...cust,
      id: `cust-${Date.now()}`
    };
    this.customers.unshift(created);
    this.saveToStorage();
    return created;
  }

  updateCustomer(id: string, updates: Partial<CustomerRecord>): CustomerRecord | null {
    const idx = this.customers.findIndex(c => c.id === id);
    if (idx === -1) return null;
    this.customers[idx] = { ...this.customers[idx], ...updates };
    this.saveToStorage();
    return this.customers[idx];
  }

  getSuppliers(): SupplierRecord[] {
    return [...this.suppliers];
  }

  addSupplier(sup: Omit<SupplierRecord, 'id'>): SupplierRecord {
    const created: SupplierRecord = {
      ...sup,
      id: `sup-${Date.now()}`
    };
    this.suppliers.unshift(created);
    this.saveToStorage();
    return created;
  }

  updateSupplier(id: string, updates: Partial<SupplierRecord>): SupplierRecord | null {
    const idx = this.suppliers.findIndex(s => s.id === id);
    if (idx === -1) return null;
    this.suppliers[idx] = { ...this.suppliers[idx], ...updates };
    this.saveToStorage();
    return this.suppliers[idx];
  }

  // Kanban Tasks Methods (PRD FR-012)
  getKanbanTasks(projectCode?: string): KanbanTask[] {
    if (projectCode) {
      return this.kanbanTasks.filter(t => t.projectCode === projectCode);
    }
    return [...this.kanbanTasks];
  }

  addKanbanTask(taskInput: Omit<KanbanTask, 'id' | 'taskCode'>): KanbanTask {
    const taskCode = `TSK-${Math.floor(Math.random() * 800) + 200}`;
    const newTask: KanbanTask = {
      ...taskInput,
      id: `tsk-${Date.now()}`,
      taskCode
    };
    this.kanbanTasks.push(newTask);
    this.saveToStorage();
    return newTask;
  }

  updateKanbanTaskStatus(taskId: string, column: KanbanTask['column'], blockerNote?: string) {
    let changedTask: KanbanTask | null = null;
    this.kanbanTasks = this.kanbanTasks.map(t => {
      if (t.id === taskId) {
        changedTask = {
          ...t,
          column,
          blockerNote: column === 'Blocked' ? (blockerNote || t.blockerNote || 'Pending clearance') : undefined
        };
        return changedTask;
      }
      return t;
    });
    if (changedTask) {
      const kTask: KanbanTask = changedTask;
      const proj = this.projects.find(p => p.code === kTask.projectCode);
      if (proj && proj.planTasks) {
        const matchPt = proj.planTasks.find(
          pt => pt.id === kTask.id || pt.title.trim().toLowerCase() === kTask.title.trim().toLowerCase()
        );
        if (matchPt) {
          matchPt.status =
            column === 'Completed'
              ? 'Completed'
              : column === 'Blocked'
                ? 'Blocked'
                : column === 'In Progress'
                  ? 'In Progress'
                  : 'Not Started';
          matchPt.progressPercent = column === 'Completed' ? 100 : column === 'In Progress' ? Math.max(25, matchPt.progressPercent || 25) : 0;
          matchPt.blockerReason = column === 'Blocked' ? (blockerNote || kTask.blockerNote) : undefined;
          if (column === 'Completed') {
            matchPt.actualCompletedDate = new Date().toISOString().split('T')[0];
            matchPt.completedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
          }
          this.recalculateProjectPlanProgress(proj);
        }
      }
    }
    this.saveToStorage();
  }

  updateProjectBlocker(projectIdOrCode: string, blockerText: string | undefined) {
    const clean = blockerText?.trim() || undefined;
    this.projects = this.projects.map(p => {
      if (p.id !== projectIdOrCode && p.code !== projectIdOrCode) return p;
      const isDone = p.status === 'Completed' || p.status === 'Closed';
      const restoredStatus: Project['status'] = isDone
        ? p.status
        : clean
          ? 'At Risk'
          : p.progressPercent === 0 && p.planApprovalStatus !== 'Approved'
            ? 'Planning'
            : 'Active';
      return {
        ...p,
        mainBlocker: clean,
        status: restoredStatus
      };
    });
    this.saveToStorage();
  }

  // Scope Change Orders (PRD FR-014)
  getScopeChangeOrders(projectCode?: string): ScopeChangeOrder[] {
    if (projectCode) {
      return this.changeOrders.filter(sco => sco.projectCode === projectCode);
    }
    return [...this.changeOrders];
  }

  addScopeChangeOrder(scoInput: {
    projectCode: string;
    title: string;
    customerApprovalRef: string;
    costImpact: number;
    scheduleDaysImpact: number;
    submittedBy: string;
  }): ScopeChangeOrder {
    const isDirectorActor = this.currentRole === 'Director';
    const scoNumber = `LGT-SCO-2026-${String(this.changeOrders.length + 1).padStart(3, '0')}`;
    const newSco: ScopeChangeOrder = {
      id: `sco-${Date.now()}`,
      scoNumber,
      projectCode: scoInput.projectCode,
      title: scoInput.title,
      customerApprovalRef: scoInput.customerApprovalRef,
      costImpact: scoInput.costImpact,
      scheduleDaysImpact: scoInput.scheduleDaysImpact,
      submittedBy: scoInput.submittedBy,
      status: isDirectorActor ? 'Approved & Applied' : 'Pending Review',
      date: new Date().toISOString().split('T')[0]
    };

    this.changeOrders.unshift(newSco);
    const proj = this.projects.find(p => p.code === scoInput.projectCode);

    if (isDirectorActor && proj) {
      proj.budgetApproved += scoInput.costImpact;
      if (proj.expenseLimit !== undefined) {
        proj.expenseLimit += scoInput.costImpact;
      }
      if (scoInput.scheduleDaysImpact && proj.targetDate) {
        const dt = new Date(`${proj.targetDate}T00:00:00`);
        if (!Number.isNaN(dt.getTime())) {
          dt.setDate(dt.getDate() + scoInput.scheduleDaysImpact);
          proj.targetDate = dt.toISOString().split('T')[0];
        }
      }
      this.addNotification({
        type: 'approval',
        title: `Scope Change Order Approved: ${newSco.scoNumber}`,
        message: `Budget baseline for ${scoInput.projectCode} adjusted by +₹${(scoInput.costImpact / 100000).toFixed(2)} Lakh (Ref: ${scoInput.customerApprovalRef}).`,
        urgency: 'info',
        actionRoute: 'projects'
      });
    } else {
      this.approvals.unshift({
        id: `appr-sco-${Date.now()}`,
        type: 'Project Scope Change',
        title: `Scope Change Order (${newSco.scoNumber}) — ${scoInput.title}`,
        requester: scoInput.submittedBy,
        department: proj?.vertical || 'Operations',
        projectCode: scoInput.projectCode,
        amount: Math.abs(scoInput.costImpact),
        triggeredRule: 'Customer Scope Change Order requires Director authorization before altering baseline budget or target handover.',
        details: `${scoInput.title} (+₹${(scoInput.costImpact / 100000).toFixed(2)}L, +${scoInput.scheduleDaysImpact}d) | Ref: ${scoInput.customerApprovalRef}`,
        status: 'Pending',
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
        metadata: {
          type: 'scope_change',
          scoId: newSco.id,
          projectId: proj?.id,
          projectCode: scoInput.projectCode,
          requiredApproverRole: 'Director'
        }
      });
      this.addNotification({
        type: 'approval',
        title: `Scope Change Submitted: ${newSco.scoNumber}`,
        message: `${scoInput.submittedBy} raised ${newSco.scoNumber} on ${scoInput.projectCode} (+₹${(scoInput.costImpact / 100000).toFixed(2)}L) awaiting Director sign-off.`,
        urgency: 'warning',
        actionRoute: 'approvals',
        recipientRole: 'Director'
      });
    }

    this.saveToStorage();
    return newSco;
  }

  // Engineering Document Vault (PRD FR-029)
  getVaultDocs(projectCode?: string): EngineeringDocument[] {
    if (projectCode) {
      return this.vaultDocs.filter(d => d.projectCode === projectCode);
    }
    return [...this.vaultDocs];
  }

  addVaultDoc(docInput: Omit<EngineeringDocument, 'id' | 'docCode' | 'date'>): EngineeringDocument {
    const docCode = `DOC-${Math.floor(Math.random() * 900) + 100}`;
    const newDoc: EngineeringDocument = {
      ...docInput,
      id: `doc-${Date.now()}`,
      docCode,
      date: new Date().toISOString().split('T')[0]
    };
    this.vaultDocs.unshift(newDoc);
    this.saveToStorage();
    return newDoc;
  }

  // Project Notes & Field Logs
  getProjectNotes(projectCode?: string): ProjectNote[] {
    if (projectCode) {
      return this.projectNotes.filter(n => n.projectCode === projectCode);
    }
    return [...this.projectNotes];
  }

  addProjectNote(noteInput: Omit<ProjectNote, 'id' | 'timestamp'>): ProjectNote {
    const newNote: ProjectNote = {
      ...noteInput,
      id: `note-${Date.now()}`,
      timestamp: new Date().toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    };
    this.projectNotes.unshift(newNote);
    this.saveToStorage();
    return newNote;
  }

  // Machine Repair & Selling: Used / Rebuilt Machine Catalog
  getMachineCatalog(): MachineInventoryItem[] {
    return [...this.machineCatalog];
  }

  // Dynamic Cashflow & Expense Analytics for Dashboard (100% Live Ledger Driven, Zero Fake Baselines)
  getDynamicCashflow(period: '7d' | '30d' | 'fy' = '7d', scope?: BusinessScope) {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    const todayIso = getTodayIso();
    return this.getCachedComputed(`cashflow:${targetScope || 'ALL'}:${period}:${todayIso}`, () => {
    const scopedInvoices = this.getInvoices(targetScope).filter(isStatutoryTaxInvoice);
    const scopedPOs = this.getPurchaseOrders(targetScope).filter(
      po => po.status === 'Approved' || po.status === 'Completed' || po.status === 'Issued'
    );
    const scopedExpenses = this.getProjectExpenses(targetScope);
    const scopedIprs = this.iprs.filter(ipr => {
      if (ipr.status !== 'Paid' && ipr.status !== 'Procured - Invoice Pending Verification') return false;
      if (!targetScope || targetScope === 'ALL') return true;
      return ipr.department === targetScope;
    });

    const totalIncome = scopedInvoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0);
    const totalExpenses =
      scopedExpenses.reduce((sum, e) => sum + e.amount, 0) +
      scopedPOs.reduce((sum, p) => sum + p.totalAmount, 0) +
      scopedIprs.reduce((sum, r) => sum + (r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0), 0);

    const netBalance = totalIncome - totalExpenses;
    const scopeLabel = !targetScope || targetScope === 'ALL' ? 'All Divisions' : targetScope;

    const incomeEvents: Array<{ date: string; amount: number }> = [];
    scopedInvoices.forEach(inv => {
      if (inv.paymentHistory && inv.paymentHistory.length > 0) {
        inv.paymentHistory.forEach(ph => {
          incomeEvents.push({ date: (ph.paymentDate || inv.issueDate).slice(0, 10), amount: ph.amount + (ph.tdsDeducted || 0) });
        });
      } else if ((inv.amountPaid || 0) > 0) {
        incomeEvents.push({ date: (inv.issueDate || todayIso).slice(0, 10), amount: inv.amountPaid });
      }
    });

    const expenseEvents: Array<{ date: string; amount: number }> = [
      ...scopedExpenses.map(e => ({ date: (e.date || todayIso).slice(0, 10), amount: e.amount })),
      ...scopedPOs.map(po => ({ date: (po.issueDate || todayIso).slice(0, 10), amount: po.totalAmount })),
      ...scopedIprs.map(r => ({
        date: (r.paymentRecord?.paymentDate || r.procurementRecord?.invoiceDate || todayIso).slice(0, 10),
        amount: r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0
      }))
    ];

    const sumRange = (events: Array<{ date: string; amount: number }>, startIso: string, endIso: string) =>
      Math.round(events.filter(ev => ev.date >= startIso && ev.date <= endIso).reduce((s, ev) => s + ev.amount, 0) / 1000);

    if (period === '30d') {
      const points = [0, 1, 2, 3].map(idx => {
        const startIso = addDaysToIso(todayIso, -(27 - idx * 7));
        const endIso = addDaysToIso(todayIso, -(21 - idx * 7));
        return {
          day: `Wk ${idx + 1}`,
          income: sumRange(incomeEvents, startIso, endIso),
          expense: sumRange(expenseEvents, startIso, endIso),
          note: `${scopeLabel}: ${startIso} to ${endIso}`
        };
      });
      return { totalBalance: netBalance, scopeLabel, points };
    }

    if (period === 'fy') {
      const [curYearStr, curMonthStr] = todayIso.split('-');
      const curYear = Number(curYearStr);
      const curMonth = Number(curMonthStr);
      const fyStartYear = curMonth >= 4 ? curYear : curYear - 1;
      const quarters = [
        { day: 'Q1 (Apr-Jun)', start: `${fyStartYear}-04-01`, end: `${fyStartYear}-06-30` },
        { day: 'Q2 (Jul-Sep)', start: `${fyStartYear}-07-01`, end: `${fyStartYear}-09-30` },
        { day: 'Q3 (Oct-Dec)', start: `${fyStartYear}-10-01`, end: `${fyStartYear}-12-31` },
        { day: 'Q4 (Jan-Mar)', start: `${fyStartYear + 1}-01-01`, end: `${fyStartYear + 1}-03-31` }
      ];
      const points = quarters.map(q => ({
        day: q.day,
        income: sumRange(incomeEvents, q.start, q.end),
        expense: sumRange(expenseEvents, q.start, q.end),
        note: `${scopeLabel}: ${q.day}`
      }));
      return { totalBalance: netBalance, scopeLabel, points };
    }

    // 7-day rolling window ending today
    const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const points = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysToIso(todayIso, -(6 - i));
      const [y, m, d] = iso.split('-').map(Number);
      const label = weekdayNames[new Date(y, m - 1, d).getDay()];
      return {
        day: label,
        income: sumRange(incomeEvents, iso, iso),
        expense: sumRange(expenseEvents, iso, iso),
        note: `${scopeLabel}: ${iso}`
      };
    });
    return { totalBalance: netBalance, scopeLabel, points };
    });
  }

  getDynamicExpenseBreakdown(period: 'Today' | 'Week' | 'Month' = 'Month', scope?: BusinessScope) {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    const todayIso = getTodayIso();
    return this.getCachedComputed(`expenseBreakdown:${targetScope || 'ALL'}:${period}:${todayIso}`, () => {
    const startIso = period === 'Today' ? todayIso : period === 'Week' ? addDaysToIso(todayIso, -6) : addDaysToIso(todayIso, -29);

    const scopedPOs = this.getPurchaseOrders(targetScope).filter(po => {
      const d = (po.issueDate || todayIso).slice(0, 10);
      return d >= startIso && d <= todayIso;
    });
    const scopedExpenses = this.getProjectExpenses(targetScope).filter(ex => {
      const d = (ex.date || todayIso).slice(0, 10);
      return d >= startIso && d <= todayIso;
    });
    const scopedIprs = this.iprs.filter(ipr => {
      if (ipr.status !== 'Paid' && ipr.status !== 'Procured - Invoice Pending Verification') return false;
      if (targetScope && targetScope !== 'ALL' && ipr.department !== targetScope) return false;
      const d = (ipr.paymentRecord?.paymentDate || ipr.procurementRecord?.invoiceDate || todayIso).slice(0, 10);
      return d >= startIso && d <= todayIso;
    });

    const poMaterials =
      scopedPOs
        .filter(po => po.vertical !== 'Machine Repair & Selling' && po.vertical !== 'Machine Shop')
        .reduce((s, p) => s + p.totalAmount, 0) +
      scopedIprs
        .filter(r => r.category === 'Material')
        .reduce((s, r) => s + (r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0), 0);

    const sparesTooling =
      scopedPOs
        .filter(po => po.vertical === 'Machine Repair & Selling' || po.vertical === 'Machine Shop')
        .reduce((s, p) => s + p.totalAmount, 0) +
      scopedIprs
        .filter(r => r.category === 'Consumables')
        .reduce((s, r) => s + (r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0), 0);

    const siteWorkshopCosts =
      scopedExpenses.reduce((s, e) => s + e.amount, 0) +
      scopedIprs
        .filter(r => r.category !== 'Material' && r.category !== 'Consumables')
        .reduce((s, r) => s + (r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0), 0);

    const totalExpense = Math.round(poMaterials + sparesTooling + siteWorkshopCosts);
    const matPct = totalExpense > 0 ? Math.round((poMaterials / totalExpense) * 100) : 0;
    const sparesPct = totalExpense > 0 ? Math.round((sparesTooling / totalExpense) * 100) : 0;
    const sitePct = totalExpense > 0 ? Math.max(0, 100 - matPct - sparesPct) : 0;

    return {
      totalExpense,
      scopeLabel: !targetScope || targetScope === 'ALL' ? 'All Divisions' : targetScope,
      categories: [
        {
          name: 'Materials & Steel Orders',
          amount: `₹${(poMaterials / 100000).toFixed(2)} Lakh`,
          rawAmount: poMaterials,
          percent: matPct,
          color: '#5e2004',
          dotClass: 'dark'
        },
        {
          name: 'Machine Parts & Tooling',
          amount: `₹${(sparesTooling / 100000).toFixed(2)} Lakh`,
          rawAmount: sparesTooling,
          percent: sparesPct,
          color: '#fd6702',
          dotClass: 'mint'
        },
        {
          name: 'Site Work & Cranes',
          amount: `₹${(siteWorkshopCosts / 100000).toFixed(2)} Lakh`,
          rawAmount: siteWorkshopCosts,
          percent: sitePct,
          color: '#fda204',
          dotClass: 'lime'
        }
      ]
    };
    });
  }

  // ============================================================================
  // Executive Business Analytics & Intelligence Engine (100% Live ERP Ledgers)
  // ============================================================================
  getExecutiveAnalytics(
    timeframe: AnalyticsTimeframe = 'fy',
    scope?: BusinessScope
  ): ExecutiveAnalyticsData {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    const todayIso = getTodayIso();
    return this.getCachedComputed(`executiveAnalytics:${targetScope || 'ALL'}:${timeframe}:${todayIso}`, () => {
    const { projectByCode } = this.getLookupIndexes();
    const isAll = !targetScope || targetScope === 'ALL';
    const [curYearStr, curMonthStr] = todayIso.split('-');
    const curYear = Number(curYearStr);
    const curMonth = Number(curMonthStr);
    const fyStartYear = curMonth >= 4 ? curYear : curYear - 1;

    const rangeStartIso =
      timeframe === '30d'
        ? addDaysToIso(todayIso, -29)
        : timeframe === '90d'
          ? addDaysToIso(todayIso, -89)
          : timeframe === 'fy'
            ? `${fyStartYear}-04-01`
            : '1970-01-01';
    const rangeEndIso = timeframe === 'fy' ? `${fyStartYear + 1}-03-31` : todayIso;
    const inPeriod = (dateStr?: string) => {
      if (timeframe === 'all') return true;
      if (!dateStr) return false;
      const d = dateStr.slice(0, 10);
      return d >= rangeStartIso && d <= rangeEndIso;
    };

    const scopedProjects = isAll ? this.projects : this.projects.filter(p => p.vertical === targetScope);
    const scopedQuotesAll = isAll
      ? this.quotations.filter(q => q.isCurrent)
      : this.quotations.filter(q => q.isCurrent && q.vertical === targetScope);
    const scopedQuotes = scopedQuotesAll.filter(q => inPeriod(q.date));

    const statutoryInvoices = this.invoices.filter(isStatutoryTaxInvoice);
    const scopedInvoicesAll = isAll
      ? statutoryInvoices
      : statutoryInvoices.filter(inv => {
          if (inv.vertical) return inv.vertical === targetScope;
          return projectByCode.get(inv.projectCode)?.vertical === targetScope;
        });
    const scopedInvoices = scopedInvoicesAll.filter(inv => inPeriod(inv.issueDate));

    const scopedPOsAll = isAll
      ? this.purchaseOrders
      : this.purchaseOrders.filter(po => {
          if (po.vertical) return po.vertical === targetScope;
          return projectByCode.get(po.projectCode)?.vertical === targetScope;
        });
    const scopedPOs = scopedPOsAll.filter(po => inPeriod(po.issueDate));

    const scopedExpensesAll = isAll
      ? this.expenses
      : this.expenses.filter(e => {
          if (e.vertical) return e.vertical === targetScope;
          return projectByCode.get(e.projectCode)?.vertical === targetScope;
        });
    const scopedExpenses = scopedExpensesAll.filter(e => inPeriod(e.date));

    const scopedIprs = this.iprs.filter(ipr => {
      if (ipr.status !== 'Paid' && ipr.status !== 'Procured - Invoice Pending Verification') return false;
      if (!isAll && ipr.department !== targetScope) return false;
      return inPeriod(ipr.paymentRecord?.paymentDate || ipr.procurementRecord?.invoiceDate || ipr.createdAt);
    });
    const scopedLeads = (isAll ? this.leads : this.leads.filter(l => l.vertical === targetScope)).filter(l =>
      inPeriod(l.nextActionDate || l.targetDeliveryDate || todayIso)
    );

    // 100% Real Financial Aggregates
    const totalInvoicedRevenue = Math.round(scopedInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0));
    const validPOs = scopedPOs.filter(po => po.status === 'Approved' || po.status === 'Completed' || po.status === 'Issued');
    const totalCosts = Math.round(
      validPOs.reduce((sum, po) => sum + po.totalAmount, 0) +
      scopedExpenses.reduce((sum, e) => sum + e.amount, 0) +
      scopedIprs.reduce((sum, r) => sum + (r.paymentRecord?.paidAmount ?? r.procurementRecord?.totalInvoiceAmount ?? 0), 0)
    );
    const netProfit = totalInvoicedRevenue - totalCosts;
    const netMarginPercent = totalInvoicedRevenue > 0 ? Number(((netProfit / totalInvoicedRevenue) * 100).toFixed(1)) : 0;
    const targetMargin = this.systemSettings.marginFloor ?? 20;
    const marginDeltaVsTarget = Number((netMarginPercent - targetMargin).toFixed(1));

    // Compare against prior FY or prior window when available
    const priorFyInvoices = statutoryInvoices.filter(inv => {
      if (!isAll) {
        if ((inv.vertical || projectByCode.get(inv.projectCode)?.vertical) !== targetScope) return false;
      }
      const d = (inv.issueDate || '').slice(0, 10);
      const prevStart = `${fyStartYear - 1}-04-01`;
      const prevEnd = `${fyStartYear}-03-31`;
      return d >= prevStart && d <= prevEnd;
    });
    const priorRev = priorFyInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
    const revenueGrowthYoY = priorRev > 0 ? Number((((totalInvoicedRevenue - priorRev) / priorRev) * 100).toFixed(1)) : 0;

    // Live Pipeline & Quote Conversion
    const activePipelineValue = Math.round(
      scopedLeads.filter(l => l.stage !== 'Won' && l.stage !== 'Lost').reduce((s, l) => s + l.estimatedValue, 0) +
      scopedQuotesAll.filter(q => q.status === 'Sent' || q.status === 'Approved' || q.status === 'Pending Approval').reduce((s, q) => s + q.totalAmount, 0)
    );

    const acceptedQuotes = scopedQuotes.filter(q => q.status === 'Accepted' || q.status === 'Approved');
    const decidedQuotes = scopedQuotes.filter(q => q.status === 'Accepted' || q.status === 'Approved' || q.status === 'Lost' || q.status === 'Rejected');
    const quoteWinRatePercent = decidedQuotes.length > 0
      ? Number(((acceptedQuotes.length / decidedQuotes.length) * 100).toFixed(1))
      : 0;

    const wonTotalAmount = acceptedQuotes.reduce((sum, q) => sum + q.totalAmount, 0);
    const averageDealSize = acceptedQuotes.length > 0 ? Math.round(wonTotalAmount / acceptedQuotes.length) : 0;

    const totalCollected = scopedInvoices.reduce((s, inv) => s + (inv.amountPaid || 0), 0);
    const cashBalance = Math.round(totalCollected - totalCosts);

    // Real DSO from actual invoice issue -> payment / today wait
    const dsoSamples = scopedInvoicesAll.map(inv => {
      const startParts = inv.issueDate.split('-').map(Number);
      if (startParts.length !== 3) return 0;
      const startMs = new Date(startParts[0], startParts[1] - 1, startParts[2]).getTime();
      const endIso =
        inv.status === 'Paid' && inv.paymentHistory && inv.paymentHistory.length > 0
          ? inv.paymentHistory[0].paymentDate
          : todayIso;
      const endParts = endIso.split('-').map(Number);
      const endMs = endParts.length === 3 ? new Date(endParts[0], endParts[1] - 1, endParts[2]).getTime() : startMs;
      return Math.max(0, Math.round((endMs - startMs) / 86400000));
    });
    const avgDsoDays = dsoSamples.length > 0 ? Math.round(dsoSamples.reduce((a, b) => a + b, 0) / dsoSamples.length) : 0;
    const dsoHealth = avgDsoDays === 0 ? 'Excellent' : avgDsoDays <= 30 ? 'Excellent' : avgDsoDays <= 45 ? 'Good' : avgDsoDays <= 60 ? 'Attention' : 'Critical';

    // 1. Live Monthly Revenue & Quote Forecast Trajectory (6 rolling calendar months ending today)
    const trajectory: TrajectoryPoint[] = Array.from({ length: 6 }, (_, i) => {
      const { year, month } = shiftYearMonth(curYear, curMonth, -(5 - i));
      const ymPrefix = `${year}-${String(month).padStart(2, '0')}`;
      const label = `${MONTH_NAMES_SHORT[month - 1]} ${String(year).slice(-2)}`;
      const mInvoices = scopedInvoicesAll.filter(inv => (inv.issueDate || '').startsWith(ymPrefix));
      const mQuotes = scopedQuotesAll.filter(q => (q.date || '').startsWith(ymPrefix) && q.status !== 'Rejected' && q.status !== 'Lost');
      const mPOs = validPOs.filter(po => (po.issueDate || '').startsWith(ymPrefix));
      const mExps = scopedExpensesAll.filter(ex => (ex.date || '').startsWith(ymPrefix));

      const actualRevLakhs = Number((mInvoices.reduce((s, inv) => s + inv.totalAmount, 0) / 100000).toFixed(2));
      const forecastRevLakhs = Number((mQuotes.reduce((s, q) => s + q.totalAmount, 0) / 100000).toFixed(2));
      const mCostsLakhs = (mPOs.reduce((s, po) => s + po.totalAmount, 0) + mExps.reduce((s, e) => s + e.amount, 0)) / 100000;
      const mNetProfit = Number((actualRevLakhs - mCostsLakhs).toFixed(2));
      const actualMarginPct = actualRevLakhs > 0 ? Number(((mNetProfit / actualRevLakhs) * 100).toFixed(1)) : targetMargin;

      return {
        periodLabel: label,
        actualRevenue: actualRevLakhs,
        forecastRevenue: forecastRevLakhs > 0 ? forecastRevLakhs : actualRevLakhs,
        netProfit: mNetProfit,
        targetMargin: actualMarginPct
      };
    });

    // 2. Verticals Leaderboard (100% real data per vertical, 0 when empty)
    const units = this.getBusinessUnits();
    const verticals: VerticalAnalytics[] = units.map(unit => {
      const vProjs = this.projects.filter(p => p.vertical === unit.name);
      const vInvs = statutoryInvoices.filter(i => {
        if (!inPeriod(i.issueDate)) return false;
        if (i.vertical) return i.vertical === unit.name;
        return projectByCode.get(i.projectCode)?.vertical === unit.name;
      });
      const vPOs = this.purchaseOrders.filter(po => {
        if (!inPeriod(po.issueDate)) return false;
        if (po.status !== 'Approved' && po.status !== 'Completed' && po.status !== 'Issued') return false;
        if (po.vertical) return po.vertical === unit.name;
        return projectByCode.get(po.projectCode)?.vertical === unit.name;
      });
      const vExps = this.expenses.filter(e => {
        if (!inPeriod(e.date)) return false;
        if (e.vertical) return e.vertical === unit.name;
        return projectByCode.get(e.projectCode)?.vertical === unit.name;
      });

      const rev = vInvs.reduce((sum, inv) => sum + inv.totalAmount, 0);
      const costs = vPOs.reduce((sum, po) => sum + po.totalAmount, 0) + vExps.reduce((sum, e) => sum + e.amount, 0);
      const profit = rev - costs;
      const margin = rev > 0 ? (profit / rev) * 100 : 0;

      const delayed = vProjs.filter(p => p.status === 'At Risk' || Boolean(p.mainBlocker)).length;
      const onTimeRate = vProjs.length > 0 ? Math.round(((vProjs.length - delayed) / vProjs.length) * 100) : 100;

      let status: VerticalAnalytics['status'] = 'High Volume';
      if (rev === 0 && vProjs.length === 0) status = 'High Volume';
      else if (margin >= 34) status = 'High Margin';
      else if (margin >= targetMargin && rev >= 5000000) status = 'Star Engine';
      else if (margin < targetMargin || onTimeRate < 80) status = 'Needs Optimization';

      return {
        vertical: unit.name,
        code: unit.code,
        color: unit.color,
        revenue: Math.round(rev),
        revenueSharePercent: 0,
        totalCosts: Math.round(costs),
        netProfit: Math.round(profit),
        marginPercent: Number(margin.toFixed(1)),
        activeProjectsCount: vProjs.filter(p => p.status === 'Active' || p.status === 'At Risk').length,
        onTimeDeliveryRate: onTimeRate,
        rank: 1,
        roiScore: costs > 0 ? Number(((profit / costs) * 100).toFixed(1)) : 0,
        status
      };
    });

    const sumVertRev = verticals.reduce((s, v) => s + v.revenue, 0);
    verticals.forEach(v => {
      v.revenueSharePercent = sumVertRev > 0 ? Number(((v.revenue / sumVertRev) * 100).toFixed(1)) : 0;
    });
    verticals.sort((a, b) => b.netProfit - a.netProfit);
    verticals.forEach((v, idx) => { v.rank = idx + 1; });

    // 3. Real Client Pareto (0 hardcoded fallback companies)
    const clientMap = new Map<string, {
      customerName: string;
      vertical: BusinessVertical;
      totalRevenue: number;
      totalCost: number;
      projectsCount: number;
      onTimePayments: number;
      totalInvoices: number;
      outstandingAmount: number;
    }>();

    scopedInvoices.forEach(inv => {
      const existing = clientMap.get(inv.customerName) || {
        customerName: inv.customerName,
        vertical: inv.vertical || 'Fabrication',
        totalRevenue: 0,
        totalCost: 0,
        projectsCount: 0,
        onTimePayments: 0,
        totalInvoices: 0,
        outstandingAmount: 0
      };
      existing.totalRevenue += inv.totalAmount;
      existing.totalInvoices += 1;
      if (inv.status === 'Paid') existing.onTimePayments += 1;
      if (inv.balanceDue > 0) existing.outstandingAmount += inv.balanceDue;
      clientMap.set(inv.customerName, existing);
    });

    scopedProjects.forEach(p => {
      const entry = clientMap.get(p.customerName);
      if (entry) {
        entry.projectsCount += 1;
        entry.totalCost += p.actualCost;
      }
    });

    const topClients: ClientPareto[] = Array.from(clientMap.values()).map(c => {
      const grossMargin = c.totalRevenue > 0 ? ((c.totalRevenue - c.totalCost) / c.totalRevenue) * 100 : 0;
      const punctuality = c.totalInvoices > 0 ? Math.round((c.onTimePayments / c.totalInvoices) * 100) : 0;
      return {
        customerName: c.customerName,
        vertical: c.vertical,
        totalRevenue: Math.round(c.totalRevenue),
        revenueSharePercent: totalInvoicedRevenue > 0 ? Number(((c.totalRevenue / totalInvoicedRevenue) * 100).toFixed(1)) : 0,
        grossMarginPercent: Number(grossMargin.toFixed(1)),
        totalProjectsCount: c.projectsCount,
        paymentPunctualityScore: punctuality,
        avgPaymentDays: avgDsoDays,
        outstandingAmount: Math.round(c.outstandingAmount),
        isTopTier: false
      };
    });

    topClients.sort((a, b) => b.totalRevenue - a.totalRevenue);
    topClients.slice(0, 3).forEach(c => { c.isTopTier = true; });
    const topClientsSharePercent = totalInvoicedRevenue > 0
      ? Number(topClients.slice(0, 3).reduce((s, c) => s + c.revenueSharePercent, 0).toFixed(1))
      : 0;

    // 4. Real Margin Leakage Analysis
    const quotesWithDiscount = scopedQuotes.filter(q => q.discountPercent > 0);
    const totalDiscountGiven = Math.round(quotesWithDiscount.reduce((sum, q) => sum + (q.subtotal * (q.discountPercent / 100)), 0));
    const lowMarginQuotes = scopedQuotes.filter(q => q.grossMarginPercent < targetMargin);
    const poBreaches = scopedPOs.filter(po => po.budgetCheck?.isOverBudget || po.status === 'Locked: Overrun');
    const estimatedMoneyLost = totalDiscountGiven;

    const marginLeakage: MarginLeakage = {
      totalDiscountGiven,
      discountErosionPercent: totalInvoicedRevenue > 0 ? Number(((totalDiscountGiven / totalInvoicedRevenue) * 100).toFixed(1)) : 0,
      lowMarginQuotesCount: lowMarginQuotes.length,
      poBudgetBreachesCount: poBreaches.length,
      estimatedMoneyLost
    };

    // 5. Real Receivables Aging & High Risk Invoices from due dates vs today
    const [tY, tM, tD] = todayIso.split('-').map(Number);
    const todayMs = new Date(tY, tM - 1, tD).getTime();
    const unpaidInvoices = scopedInvoicesAll.filter(inv => inv.balanceDue > 0 && inv.status !== 'Paid');
    let currentUnder30Days = 0;
    let aging31To60Days = 0;
    let overdue60PlusDays = 0;
    const overdueDetailed: Array<{ invoiceNumber: string; customerName: string; amount: number; daysOverdue: number; projectCode: string }> = [];

    unpaidInvoices.forEach(inv => {
      const dueParts = (inv.dueDate || todayIso).split('-').map(Number);
      const dueMs = dueParts.length === 3 ? new Date(dueParts[0], dueParts[1] - 1, dueParts[2]).getTime() : todayMs;
      const daysOverdue = Math.max(0, Math.round((todayMs - dueMs) / 86400000));
      if (daysOverdue > 60) {
        overdue60PlusDays += inv.balanceDue;
      } else if (daysOverdue >= 31) {
        aging31To60Days += inv.balanceDue;
      } else {
        currentUnder30Days += inv.balanceDue;
      }
      if (daysOverdue > 0 || inv.status === 'Overdue') {
        overdueDetailed.push({
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customerName,
          amount: inv.balanceDue,
          daysOverdue,
          projectCode: inv.projectCode
        });
      }
    });
    overdueDetailed.sort((a, b) => b.daysOverdue - a.daysOverdue || b.amount - a.amount);
    const totalReceivables = Math.round(currentUnder30Days + aging31To60Days + overdue60PlusDays);

    const receivablesAging: ReceivablesAging = {
      currentUnder30Days: Math.round(currentUnder30Days),
      aging31To60Days: Math.round(aging31To60Days),
      overdue60PlusDays: Math.round(overdue60PlusDays),
      totalReceivables,
      highRiskInvoices: overdueDetailed.slice(0, 5)
    };

    // 6. Real Conversion Funnel from Leads -> Quotes -> Customer POs -> Invoices
    const rfqLeads = scopedLeads.filter(l => l.stage !== 'New');
    const sentQuotes = scopedQuotes.filter(q => q.status !== 'Draft');
    const wonLeads = scopedLeads.filter(l => l.stage === 'Won');
    const scopedCustPos = this.customerPOs.filter(po => inPeriod(po.poDate));

    const leadsVal = Math.round(scopedLeads.reduce((s, l) => s + l.estimatedValue, 0));
    const rfqVal = Math.round(rfqLeads.reduce((s, l) => s + l.estimatedValue, 0));
    const sentQVal = Math.round(sentQuotes.reduce((s, q) => s + q.totalAmount, 0));
    const poVal = scopedCustPos.length > 0
      ? Math.round(scopedCustPos.reduce((s, p) => s + p.orderValue, 0))
      : Math.round(wonLeads.reduce((s, l) => s + l.estimatedValue, 0));
    const poCount = scopedCustPos.length > 0 ? scopedCustPos.length : wonLeads.length;

    const funnel: ConversionFunnelStage[] = [
      { stage: 'Inquiries & Leads', count: scopedLeads.length, value: leadsVal, conversionRate: scopedLeads.length > 0 ? 100 : 0 },
      { stage: 'Technical RFQs Received', count: rfqLeads.length, value: rfqVal, conversionRate: scopedLeads.length > 0 ? Number(((rfqLeads.length / scopedLeads.length) * 100).toFixed(1)) : 0 },
      { stage: 'Commercial Quotations Sent', count: sentQuotes.length, value: sentQVal, conversionRate: scopedLeads.length > 0 ? Number(((sentQuotes.length / scopedLeads.length) * 100).toFixed(1)) : 0 },
      { stage: 'Customer POs Won', count: poCount, value: poVal, conversionRate: sentQuotes.length > 0 ? Number(((poCount / sentQuotes.length) * 100).toFixed(1)) : 0 },
      { stage: 'Invoiced & Realized', count: scopedInvoices.length, value: totalInvoicedRevenue, conversionRate: poCount > 0 ? Number(((scopedInvoices.length / poCount) * 100).toFixed(1)) : 0 }
    ];

    // 7. Real Dormant Yard Stock (zero fake fallback amounts or item counts)
    const dormantItems = this.inventory.filter(i => i.onHand > 0 && i.reserved === 0 && (isAll || !i.vertical || i.vertical === targetScope));
    const dormantYardStockValue = Math.round(dormantItems.reduce((sum, item) => sum + (item.onHand * item.unitCost), 0));
    const dormantItemsList = dormantItems
      .map(item => ({
        name: item.name,
        qtyLabel: `${item.available} ${item.uom}`,
        location: item.warehouseLocation,
        value: Math.round(item.available * item.unitCost)
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3);

    // 8. Data-Driven Dynamic Strategic Recommendations
    const recommendations: StrategicRecommendation[] = [];
    const bestVertical = [...verticals].filter(v => v.revenue > 0).sort((a, b) => b.marginPercent - a.marginPercent)[0];
    if (bestVertical) {
      recommendations.push({
        id: 'rec-top-vert',
        type: 'growth',
        impact: 'High',
        title: `${bestVertical.vertical} Leads With ${bestVertical.marginPercent}% Margin`,
        description: `${bestVertical.activeProjectsCount} active job(s) generated ₹${(bestVertical.revenue / 100000).toFixed(1)}L in billings with ${bestVertical.onTimeDeliveryRate}% on-time tracking.`,
        potentialGain: `₹${(bestVertical.netProfit / 100000).toFixed(1)}L Net Profit`,
        actionRoute: 'projects',
        actionLabel: 'Inspect Active Jobs'
      });
    }
    if (overdueDetailed.length > 0) {
      const topOverdue = overdueDetailed[0];
      recommendations.push({
        id: 'rec-overdue',
        type: 'cashflow',
        impact: 'Critical',
        title: `Follow Up Overdue Bill ${topOverdue.invoiceNumber}`,
        description: `${topOverdue.customerName} owes ₹${(topOverdue.amount / 100000).toFixed(1)}L (${topOverdue.daysOverdue} days overdue on ${topOverdue.projectCode}).`,
        potentialGain: `₹${(topOverdue.amount / 100000).toFixed(1)}L Cash Flow`,
        actionRoute: 'finance',
        actionLabel: 'Open Accounts Receivable'
      });
    }
    if (lowMarginQuotes.length > 0 || poBreaches.length > 0) {
      recommendations.push({
        id: 'rec-margin-risk',
        type: 'risk',
        impact: 'High',
        title: `Review ${lowMarginQuotes.length} Low-Margin Quotes & ${poBreaches.length} Locked POs`,
        description: `${lowMarginQuotes.length} quote(s) dipped below the ${targetMargin}% margin floor and ${poBreaches.length} PO(s) triggered budget overrun locks.`,
        potentialGain: `Protect ≥${targetMargin}% Floor`,
        actionRoute: 'approvals',
        actionLabel: 'Review Approvals Queue'
      });
    }
    if (dormantItems.length > 0) {
      const leadStock = dormantItemsList[0];
      recommendations.push({
        id: 'rec-dormant',
        type: 'efficiency',
        impact: 'Medium',
        title: `Allocate ${dormantItems.length} Unreserved Stock Lot(s) in Yard`,
        description: `${leadStock.name} (${leadStock.qtyLabel} at ${leadStock.location}) and ${Math.max(0, dormantItems.length - 1)} other items hold ₹${(dormantYardStockValue / 100000).toFixed(2)}L in unreserved inventory.`,
        potentialGain: `₹${(dormantYardStockValue / 100000).toFixed(1)}L Stock Value`,
        actionRoute: 'inventory',
        actionLabel: 'Inspect Warehouse Stock'
      });
    }

    const savingsSummary = this.getTotalCostSavingsSummary();

    return {
      timeframe,
      scope: targetScope || 'ALL',
      kpis: {
        totalInvoicedRevenue,
        revenueGrowthYoY,
        netProfit,
        netMarginPercent,
        marginDeltaVsTarget,
        activePipelineValue,
        quoteWinRatePercent,
        averageDealSize,
        cashBalance,
        avgDsoDays,
        dsoHealth,
        totalCostSavingsAchieved: savingsSummary.totalSavings,
        totalIncentivesDisbursed: savingsSummary.totalIncentivesDisbursed,
        netRetainedSavings: savingsSummary.totalRetainedGain
      },
      trajectory,
      verticals,
      topClients,
      topClientsSharePercent,
      targetMargin,
      marginLeakage,
      receivablesAging,
      funnel,
      dormantYardStockValue,
      dormantItemsCount: dormantItems.length,
      dormantItemsList,
      recommendations
    };
    });
  }

  getCustomerPOs(): CustomerPO[] {
    return this.customerPOs;
  }

  addCustomerPO(po: CustomerPO) {
    const normPoNum = (po.poNumber || '').trim().toLowerCase();
    const existingIdx = this.customerPOs.findIndex(
      p => p.id === po.id || (normPoNum !== '' && (p.poNumber || '').trim().toLowerCase() === normPoNum)
    );
    if (existingIdx >= 0) {
      this.customerPOs[existingIdx] = { ...this.customerPOs[existingIdx], ...po };
    } else {
      this.customerPOs.unshift(po);
    }
    this.saveToStorage();
  }

  getKickoffGateGroups(): KickoffGateGroup[] {
    return JSON.parse(JSON.stringify(this.kickoffGateGroups));
  }

  saveKickoffGateGroups(groups: KickoffGateGroup[]): void {
    this.kickoffGateGroups = groups;
    this.saveToStorage();
  }

  resetKickoffGateGroups(): KickoffGateGroup[] {
    this.kickoffGateGroups = JSON.parse(JSON.stringify(DEFAULT_KICKOFF_GATE_GROUPS));
    this.saveToStorage();
    return this.getKickoffGateGroups();
  }

  getRequisitions(): PurchaseRequisition[] {
    return this.materialRequisitions;
  }

  createRequisition(data: {
    projectCode: string;
    requester: string;
    itemName: string;
    qtyRequired: number;
    uom: string;
    dateRequired: string;
    notes?: string;
  }): PurchaseRequisition {
    const stockCheck = this.checkStockAvailability(data.itemName, data.qtyRequired);
    const deficit = stockCheck.inStock ? 0 : Math.max(0, data.qtyRequired - stockCheck.availableQty);

    const newPr: PurchaseRequisition = {
      id: `pr-${Date.now()}`,
      prNumber: `PR-2026-${String(Math.floor(Math.random() * 900) + 100)}`,
      projectCode: data.projectCode,
      requester: data.requester,
      itemName: data.itemName,
      qtyRequired: data.qtyRequired,
      uom: data.uom,
      dateRequired: data.dateRequired,
      status: stockCheck.inStock ? 'Yard Stock Reserved' : 'Draft',
      stockAvailability: {
        availableInYard: stockCheck.availableQty,
        deficitQty: deficit,
        yardLocation: stockCheck.location || 'Peenya Central Yard'
      },
      notes: data.notes
    };

    if (stockCheck.inStock && stockCheck.item) {
      this.reserveStock(stockCheck.item.id, data.qtyRequired, data.projectCode, data.requester);
    }

    this.materialRequisitions.unshift(newPr);
    this.saveToStorage();
    return newPr;
  }

  reserveRequisitionStock(prId: string, user: string): boolean {
    const pr = this.materialRequisitions.find(p => p.id === prId);
    if (!pr) return false;

    const stockCheck = this.checkStockAvailability(pr.itemName, pr.qtyRequired);
    if (!stockCheck.inStock || !stockCheck.item) return false;

    this.reserveStock(stockCheck.item.id, pr.qtyRequired, pr.projectCode, user);
    pr.status = 'Yard Stock Reserved';
    pr.stockAvailability.availableInYard = stockCheck.availableQty;
    pr.stockAvailability.deficitQty = 0;
    this.saveToStorage();
    return true;
  }

  updateQuotationOutcome(quoteId: string, outcome: 'Accepted' | 'Lost', reason?: string) {
    let targetQuote: Quotation | undefined;
    this.quotations = this.quotations.map(q => {
      if (q.id === quoteId) {
        targetQuote = {
          ...q,
          status: outcome,
          approvalReason: reason ? `Outcome: ${outcome} — ${reason}` : q.approvalReason
        };
        return targetQuote;
      }
      return q;
    });

    if (targetQuote) {
      const qRef = targetQuote;
      const linkedLead = this.leads.find(
        l => (qRef.leadId && l.id === qRef.leadId) || l.linkedQuotationNumber === qRef.quotationNumber
      );
      if (linkedLead) {
        linkedLead.stage = outcome === 'Accepted' ? 'Won' : 'Lost';
        this.addLeadActivityLog(linkedLead.id, {
          user: this.getCurrentUser()?.name || 'Sales Lead',
          text: `Quotation ${qRef.quotationNumber} marked "${outcome}"${reason ? ` (${reason})` : ''}.`,
          type: 'stage'
        });
      }
    }

    this.saveToStorage();
  }

  // ============================================================================
  // Project Stages & Stage Tasks Management (PRD FR-012 Phased SOP Execution)
  // ============================================================================
  getProjectStages(projectIdOrCode: string): ProjectStage[] {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return [];
    if (!project.stages || project.stages.length === 0) {
      project.stages = generateDefaultStages(
        project.vertical,
        project.currentMilestone,
        project.status === 'Completed',
        project.teamMembers
      );
      this.saveToStorage();
    } else {
      // Data Normalizer & Migration: Ensure all existing tasks have assignees array, start/due dates, and proof flags
      let modified = false;
      project.stages.forEach((stage, sIdx) => {
        if (stage.tasks) {
          stage.tasks.forEach((task, tIdx) => {
            if (!task.assignees || task.assignees.length === 0) {
              const tm1 = project.teamMembers[0] || project.owner;
              const tm2 = project.teamMembers[1] || 'Quality Inspector';
              task.assignees = task.assignedTo
                ? (tIdx % 2 === 0 && project.teamMembers.length > 1 ? [task.assignedTo, task.assignedTo === tm1 ? tm2 : tm1] : [task.assignedTo])
                : [tm1];
              modified = true;
            }
            if (!task.startDate) {
              task.startDate = project.startDate || new Date().toISOString().split('T')[0];
              modified = true;
            }
            if (!task.dueDate) {
              task.dueDate = project.targetDate || task.startDate;
              modified = true;
            }
            if (task.proofRequired === undefined) {
              task.proofRequired = (tIdx % 2 === 0);
              modified = true;
            }
          });
        }
      });
      if (modified) {
        this.saveToStorage();
      }
    }
    return project.stages;
  }

  addProjectStage(
    projectId: string,
    title: string,
    description?: string,
    budgetAllocated?: number
  ): { success: boolean; stage?: ProjectStage; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const assignedBudget = budgetAllocated !== undefined ? budgetAllocated : Math.round(project.budgetApproved * 0.15);

    const newStage: ProjectStage = {
      id: `stage-${Date.now()}`,
      title: title.trim(),
      description: description?.trim() || undefined,
      order: stages.length + 1,
      status: 'Pending',
      budgetAllocated: assignedBudget,
      actualCost: 0,
      committedCost: 0,
      taskGroups: ['General Tasks'],
      tasks: []
    };

    stages.push(newStage);
    project.stages = stages;

    // In Stage-Wise mode, keep total budget in sync
    if (project.budgetingMode === 'Stage-Wise') {
      project.budgetApproved = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
    }

    this.saveToStorage();
    return { success: true, stage: newStage, message: `✓ Added new stage "${newStage.title}" with allocated budget ₹${(assignedBudget / 100000).toFixed(2)} Lakh.` };
  }

  updateStageBudget(
    projectId: string,
    stageId: string,
    budgetAllocated: number
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    stage.budgetAllocated = Math.max(0, budgetAllocated);

    if (project.budgetingMode === 'Stage-Wise') {
      project.budgetApproved = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
    }

    this.saveToStorage();
    return { success: true, message: `✓ Budget for "${stage.title}" updated to ₹${(stage.budgetAllocated / 100000).toFixed(2)} Lakh.` };
  }

  reallocateStageBudgets(
    projectId: string,
    allocations: { stageId: string; budgetAllocated: number }[]
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    allocations.forEach(alloc => {
      const st = stages.find(s => s.id === alloc.stageId);
      if (st) {
        st.budgetAllocated = Math.max(0, alloc.budgetAllocated);
      }
    });

    if (project.budgetingMode === 'Stage-Wise') {
      project.budgetApproved = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
    }

    this.saveToStorage();
    return { success: true, message: `✓ Stage budgets reallocated. Total project approved budget is ₹${(project.budgetApproved / 100000).toFixed(2)} Lakh.` };
  }

  setProjectBudgetingMode(
    projectId: string,
    mode: 'Whole Project' | 'Stage-Wise',
    newTotalBudget?: number,
    actor?: string
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const oldMode = project.budgetingMode || 'Whole Project';
    project.budgetingMode = mode;
    if (newTotalBudget && newTotalBudget > 0) {
      project.budgetApproved = newTotalBudget;
      project.expenseLimit = newTotalBudget;
    }

    const stages = this.getProjectStages(project.id);
    if (mode === 'Stage-Wise' && stages.length > 0) {
      // Re-normalize stage budgets to sum to project.budgetApproved if not yet allocated
      const totalAllocated = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
      if (totalAllocated === 0) {
        const evenShare = Math.round(project.budgetApproved / stages.length);
        stages.forEach((s, idx) => {
          s.budgetAllocated = idx === stages.length - 1 ? project.budgetApproved - (evenShare * (stages.length - 1)) : evenShare;
        });
      }
    }

    // Record audit note to project history
    this.addProjectNote({
      projectId: project.id,
      projectCode: project.code,
      author: actor || this.getCurrentUser()?.name || 'Project Lead',
      authorRole: 'Project Manager',
      category: 'Engineering Remark',
      content: `Budgeting governance switched from "${oldMode}" to "${mode}". Approved total ceiling: ₹${(project.budgetApproved / 100000).toFixed(2)} Lakh.`
    });

    this.addNotification({
      title: `Budget Mode Updated: ${project.code}`,
      message: `${project.name} switched to "${mode}" budgeting (Cap: ₹${(project.budgetApproved / 100000).toFixed(2)}L).`,
      type: 'budget',
      urgency: 'info',
      actionRoute: 'projects',
      metadata: {
        subCategory: 'budget_update',
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        vertical: project.vertical,
        amount: project.budgetApproved
      }
    });

    this.saveToStorage();
    return { success: true, message: `✓ Project budgeting mode switched to "${mode}".` };
  }

  // =========================================================================
  // STAGE-BY-STAGE COST SAVINGS & EXPENDITURE ANALYTICS ENGINE
  // =========================================================================

  calculateStageCostAnalytics(project: Project): StageCostAnalyticsSummary {
    const rawStages = this.getProjectStages(project.id);
    const stagesList = rawStages && rawStages.length > 0
      ? rawStages
      : generateDefaultStages(
          project.vertical,
          project.currentMilestone,
          project.status === 'Completed',
          project.teamMembers,
          project.budgetApproved
        );

    const totalBudget = stagesList.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
    const totalActual = stagesList.reduce((acc, s) => acc + (s.actualCost || 0), 0);

    // Initial stage mapping
    const analyzedStages: StageCostAnalyticsItem[] = stagesList.map((stg, idx) => {
      const budget = stg.budgetAllocated !== undefined ? stg.budgetAllocated : 0;
      const actual = stg.actualCost !== undefined ? stg.actualCost : 0;
      const committed = stg.committedCost !== undefined ? stg.committedCost : 0;
      const variance = budget - actual; // Positive = Saved, Negative = Overrun
      const savings = Math.max(0, variance);
      const overrun = Math.max(0, -variance);
      const burnPercent = budget > 0 ? Number(((actual / budget) * 100).toFixed(1)) : 0;
      const savingsPercent = budget > 0 ? Number(((savings / budget) * 100).toFixed(1)) : 0;
      const overrunPercent = budget > 0 ? Number(((overrun / budget) * 100).toFixed(1)) : 0;
      const shareOfTotalSpend = totalActual > 0 ? Number(((actual / totalActual) * 100).toFixed(1)) : 0;

      return {
        stageId: stg.id || `stg-${idx}`,
        order: stg.order || (idx + 1),
        title: stg.title || `Stage ${idx + 1}`,
        status: stg.status,
        budgetAllocated: budget,
        actualCost: actual,
        committedCost: committed,
        variance,
        savings,
        overrun,
        burnPercent,
        savingsPercent,
        overrunPercent,
        shareOfTotalSpend,
        isTopSaver: false,
        isHeaviestSpend: false,
        isOverBudget: variance < 0
      };
    });

    // Determine Top Saver Stage (highest positive savings)
    let topSaverStage: StageCostAnalyticsItem | null = null;
    let maxSavings = 0;
    for (const s of analyzedStages) {
      if (s.savings > maxSavings) {
        maxSavings = s.savings;
        topSaverStage = s;
      }
    }
    if (topSaverStage) {
      (topSaverStage as StageCostAnalyticsItem).isTopSaver = true;
    }

    // Determine Heaviest Spend Stage (highest actual expenditure)
    let heaviestSpendStage: StageCostAnalyticsItem | null = null;
    let maxSpend = 0;
    for (const s of analyzedStages) {
      if (s.actualCost > maxSpend) {
        maxSpend = s.actualCost;
        heaviestSpendStage = s;
      }
    }
    if (heaviestSpendStage) {
      (heaviestSpendStage as StageCostAnalyticsItem).isHeaviestSpend = true;
    }

    // Determine Worst Overrun Stage (highest overrun amount > 0)
    let worstOverrunStage: StageCostAnalyticsItem | null = null;
    let maxOverrun = 0;
    for (const s of analyzedStages) {
      if (s.overrun > maxOverrun) {
        maxOverrun = s.overrun;
        worstOverrunStage = s;
      }
    }

    const totalSavings = analyzedStages.reduce((sum, s) => sum + s.savings, 0);
    const totalOverrun = analyzedStages.reduce((sum, s) => sum + s.overrun, 0);
    const netVariance = totalBudget - totalActual;
    const overrunCount = analyzedStages.filter(s => s.isOverBudget).length;
    const underBudgetCount = analyzedStages.filter(s => s.variance > 0).length;
    const onTrackCount = analyzedStages.filter(s => s.variance === 0).length;

    return {
      stages: analyzedStages,
      totalBudget,
      totalActual,
      totalSavings,
      totalOverrun,
      netVariance,
      topSaverStage,
      heaviestSpendStage,
      worstOverrunStage,
      overrunCount,
      underBudgetCount,
      onTrackCount
    };
  }

  updateProjectStageCosts(
    projectId: string,
    stageUpdates: { stageId: string; budgetAllocated?: number; actualCost?: number }[]
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    stageUpdates.forEach(update => {
      const st = stages.find(s => s.id === update.stageId);
      if (st) {
        if (update.budgetAllocated !== undefined) {
          st.budgetAllocated = Math.max(0, Number(update.budgetAllocated));
        }
        if (update.actualCost !== undefined) {
          st.actualCost = Math.max(0, Number(update.actualCost));
        }
      }
    });

    // Reconcile project-level total actualCost
    const sumActual = stages.reduce((acc, s) => acc + (s.actualCost || 0), 0);
    if (sumActual > 0) {
      project.actualCost = sumActual;
    }

    if (project.budgetingMode === 'Stage-Wise') {
      project.budgetApproved = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
      project.expenseLimit = project.budgetApproved;
    }

    this.saveToStorage();
    return {
      success: true,
      message: `Stage budget and costs updated for ${project.code}.`
    };
  }

  // =========================================================================
  // VERTICAL STAGE TEMPLATES & FULL STAGE LIFECYCLE MANAGEMENT
  // =========================================================================

  getVerticalStageTemplates(vertical?: BusinessVertical): Record<BusinessVertical, VerticalStageTemplateDef[]> | VerticalStageTemplateDef[] {
    return getStoredVerticalStageTemplates(vertical);
  }

  saveVerticalStageTemplates(vertical: BusinessVertical, templates: VerticalStageTemplateDef[]): { success: boolean; message: string } {
    saveStoredVerticalStageTemplates(vertical, templates);
    return { success: true, message: `✓ Default stage templates for "${vertical}" saved as company standard.` };
  }

  resetVerticalStageTemplates(vertical?: BusinessVertical): { success: boolean; message: string } {
    resetStoredVerticalStageTemplates(vertical);
    return { success: true, message: `✓ Factory SOP default stage templates restored.` };
  }

  applyVerticalTemplateToProject(
    projectId: string,
    vertical: BusinessVertical
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    project.vertical = vertical;
    const generated = generateDefaultStages(
      vertical,
      undefined,
      false,
      project.teamMembers,
      project.budgetApproved
    );
    project.stages = generated;
    project.currentMilestone = generated[0]?.title || 'Stage 01';

    this.saveToStorage();
    return {
      success: true,
      message: `✓ Applied "${vertical}" SOP template (${generated.length} stages) to ${project.code}.`
    };
  }

  updateProjectStage(
    projectId: string,
    stageId: string,
    updates: {
      title?: string;
      description?: string;
      budgetAllocated?: number;
      status?: 'Pending' | 'In Progress' | 'Completed';
      order?: number;
    }
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    if (updates.title !== undefined && updates.title.trim()) {
      stage.title = updates.title.trim();
    }
    if (updates.description !== undefined) {
      stage.description = updates.description.trim() || undefined;
    }
    if (updates.budgetAllocated !== undefined) {
      stage.budgetAllocated = Math.max(0, updates.budgetAllocated);
      if (project.budgetingMode === 'Stage-Wise') {
        project.budgetApproved = stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
      }
    }
    if (updates.status !== undefined) {
      stage.status = updates.status;
      if (updates.status === 'Completed' && !stage.completedAt) {
        stage.completedAt = new Date().toISOString().slice(0, 10);
        stage.completedBy = this.getCurrentUser()?.name || project.owner;
      }
    }
    if (updates.order !== undefined) {
      stage.order = updates.order;
    }

    this.saveToStorage();
    return { success: true, message: `✓ Stage "${stage.title}" updated successfully.` };
  }

  reorderProjectStages(
    projectId: string,
    stageId: string,
    direction: 'up' | 'down'
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const idx = stages.findIndex(s => s.id === stageId);
    if (idx === -1) return { success: false, message: 'Stage not found.' };

    if (direction === 'up' && idx > 0) {
      const temp = stages[idx];
      stages[idx] = stages[idx - 1];
      stages[idx - 1] = temp;
    } else if (direction === 'down' && idx < stages.length - 1) {
      const temp = stages[idx];
      stages[idx] = stages[idx + 1];
      stages[idx + 1] = temp;
    } else {
      return { success: false, message: 'Stage is already at boundary.' };
    }

    stages.forEach((s, i) => { s.order = i + 1; });
    project.stages = stages;
    this.saveToStorage();
    return { success: true, message: '✓ Stage sequence reordered successfully.' };
  }

  deleteProjectStage(projectId: string, stageId: string): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    if (stages.length <= 1) {
      return { success: false, message: 'Project must retain at least one stage.' };
    }

    const removedStage = stages.find(s => s.id === stageId);
    project.stages = stages.filter(s => s.id !== stageId).map((s, idx) => ({ ...s, order: idx + 1 }));

    if (project.budgetingMode === 'Stage-Wise') {
      project.budgetApproved = project.stages.reduce((acc, s) => acc + (s.budgetAllocated || 0), 0);
    }

    this.saveToStorage();
    return { success: true, message: `✓ Stage "${removedStage?.title || 'Stage'}" removed successfully.` };
  }

  addStageTask(
    projectId: string,
    stageId: string,
    taskData: {
      title: string;
      group?: string;
      assignedTo?: string;
      assignees?: string[];
      startDate?: string;
      dueDate?: string;
      proofRequired?: boolean;
      notes?: string;
    }
  ): { success: boolean; task?: ProjectStageTask; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    const groupName = taskData.group?.trim() || 'General Tasks';
    if (!stage.taskGroups) stage.taskGroups = [];
    if (!stage.taskGroups.includes(groupName)) {
      stage.taskGroups.push(groupName);
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const defaultDue = new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().split('T')[0];
    const assignedPersonnel = taskData.assignees && taskData.assignees.length > 0
      ? taskData.assignees
      : (taskData.assignedTo ? [taskData.assignedTo] : [project.teamMembers[0] || project.owner]);

    const newTask: ProjectStageTask = {
      id: `pst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: taskData.title.trim(),
      group: groupName,
      assignedTo: assignedPersonnel[0] || project.owner || 'Project Lead',
      assignees: assignedPersonnel,
      startDate: taskData.startDate || todayStr,
      dueDate: taskData.dueDate || defaultDue,
      proofRequired: Boolean(taskData.proofRequired),
      proofAttachments: [],
      notes: taskData.notes?.trim() || undefined,
      completed: false
    };

    stage.tasks.push(newTask);
    if (stage.status === 'Completed') {
      stage.status = 'In Progress';
      stage.completedAt = undefined;
      stage.completedBy = undefined;
    }

    this.saveToStorage();
    return { success: true, task: newTask, message: `✓ Added task "${newTask.title}".` };
  }

  updateStageTask(
    projectId: string,
    stageId: string,
    taskId: string,
    updates: Partial<ProjectStageTask>
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    const task = stage.tasks.find(t => t.id === taskId);
    if (!task) return { success: false, message: 'Task not found.' };

    Object.assign(task, updates);
    if (updates.assignees && updates.assignees.length > 0) {
      task.assignedTo = updates.assignees[0];
    }
    this.saveToStorage();
    return { success: true, message: '✓ Task updated successfully.' };
  }

  addStageTaskProof(
    projectId: string,
    stageId: string,
    taskId: string,
    proofData: {
      name: string;
      url?: string;
      type: 'image' | 'document' | 'report';
      size?: string;
      uploadedBy?: string;
      alsoSignOff?: boolean;
      fileData?: string;
    }
  ): { success: boolean; attachment?: TaskProofAttachment; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    const task = stage.tasks.find(t => t.id === taskId);
    if (!task) return { success: false, message: 'Task not found.' };

    const actor = proofData.uploadedBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const attachment: TaskProofAttachment = {
      id: `proof-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: proofData.name,
      url: proofData.url,
      type: proofData.type,
      size: proofData.size || '1.8 MB',
      uploadedAt: nowStamp,
      uploadedBy: actor,
      fileData: proofData.fileData
    };

    if (!task.proofAttachments) task.proofAttachments = [];
    task.proofAttachments.push(attachment);

    // Cross-link into Document Vault for complete CRM traceability
    this.addVaultDoc({
      projectCode: project.code,
      title: `${task.title} — ${proofData.name}`,
      category: 'Inspection & Site Proof',
      revision: 'Rev-01',
      uploadedBy: actor,
      fileSize: proofData.size || '1.8 MB',
      fileData: proofData.fileData
    });

    if (proofData.alsoSignOff && !task.completed) {
      this.toggleStageTask(projectId, stageId, taskId, actor, true);
    } else {
      this.saveToStorage();
    }

    return { success: true, attachment, message: `✓ Proof "${proofData.name}" attached successfully.` };
  }

  toggleStageTask(
    projectId: string,
    stageId: string,
    taskId: string,
    completedBy?: string,
    bypassProofCheck: boolean = false
  ): { success: boolean; stageCompleted: boolean; requiresProof?: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, stageCompleted: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, stageCompleted: false, message: 'Stage not found.' };

    const task = stage.tasks.find(t => t.id === taskId);
    if (!task) return { success: false, stageCompleted: false, message: 'Task not found.' };

    // Gate: Check if proof is required before allowing completion
    if (!task.completed && task.proofRequired && (!task.proofAttachments || task.proofAttachments.length === 0) && !bypassProofCheck) {
      return {
        success: false,
        stageCompleted: false,
        requiresProof: true,
        message: '⚠️ Proof of completion (Photo/Document) is mandatory for this task before sign-off.'
      };
    }

    const actor = completedBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    task.completed = !task.completed;
    if (task.completed) {
      task.completedBy = actor;
      task.completedAt = nowStamp;
    } else {
      task.completedBy = undefined;
      task.completedAt = undefined;
    }

    // Check if ALL tasks in this stage are completed
    const allCompleted = stage.tasks.length > 0 && stage.tasks.every(t => t.completed);
    let stageJustCompleted = false;

    if (allCompleted) {
      stage.status = 'Completed';
      stage.completedBy = actor;
      stage.completedAt = nowStamp;
      stageJustCompleted = true;

      // Update overall progress & keep milestones/planTasks synchronized
      this.syncStagesAndPlan(project, 'stages');

      // Dispatch executive milestone notification to Director
      this.addNotification({
        type: 'milestone',
        title: `Milestone Completed: ${stage.title} (${project.code})`,
        message: `Executive Directorial Update: Stage "${stage.title}" on ${project.code} (${project.name}) has reached 100% completion. All tasks verified & signed off by ${actor} on ${nowStamp}. Overall project progress is now ${project.progressPercent}%. Ready for commercial review.`,
        urgency: 'info',
        actionRoute: 'projects',
        recipientRole: 'Director',
        metadata: {
          subCategory: 'milestone_completed',
          projectId: project.id,
          projectCode: project.code,
          projectName: project.name,
          stageId: stage.id,
          stageTitle: stage.title,
          completedBy: actor,
          completedAt: nowStamp,
          progressPercent: project.progressPercent,
          vertical: project.vertical,
          customerName: project.customerName
        }
      });
    } else {
      // Revert if unfinished tasks remain
      stage.status = 'In Progress';
      stage.completedBy = undefined;
      stage.completedAt = undefined;
      this.syncStagesAndPlan(project, 'stages');
    }

    this.saveToStorage();
    return {
      success: true,
      stageCompleted: stageJustCompleted,
      message: task.completed ? `✓ Task "${task.title}" signed off by ${actor}.` : `Task "${task.title}" marked incomplete.`
    };
  }

  deleteStageTask(projectId: string, stageId: string, taskId: string): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const stage = stages.find(s => s.id === stageId);
    if (!stage) return { success: false, message: 'Stage not found.' };

    stage.tasks = stage.tasks.filter(t => t.id !== taskId);
    if (stage.tasks.length > 0 && stage.tasks.every(t => t.completed)) {
      stage.status = 'Completed';
      stage.completedBy = stage.completedBy || this.getCurrentUser()?.name || project.owner;
      stage.completedAt = stage.completedAt || new Date().toISOString().replace('T', ' ').substring(0, 16);
    }

    this.syncStagesAndPlan(project, 'stages');
    this.saveToStorage();
    return { success: true, message: '✓ Task removed.' };
  }

  advanceProjectStage(
    projectId: string,
    signedOffBy?: string,
    bypassProofCheck: boolean = false
  ): { success: boolean; newMilestone: string; progress: number; requiresProof?: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectId || p.code === projectId);
    if (!project) return { success: false, newMilestone: '', progress: 0, message: 'Project not found.' };

    const stages = this.getProjectStages(project.id);
    const actor = signedOffBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const currentIdx = stages.findIndex(s => s.status === 'In Progress');
    const targetIdx = currentIdx >= 0 ? currentIdx : stages.findIndex(s => s.status === 'Pending');

    if (targetIdx >= 0) {
      const currentStage = stages[targetIdx];
      const missingProofTasks = currentStage.tasks.filter(
        t => !t.completed && t.proofRequired && (!t.proofAttachments || t.proofAttachments.length === 0)
      );
      if (missingProofTasks.length > 0 && !bypassProofCheck) {
        return {
          success: false,
          newMilestone: project.currentMilestone,
          progress: project.progressPercent,
          requiresProof: true,
          message: `⚠️ Upload mandatory proof for "${missingProofTasks[0].title}" (or obtain Director authorization) before advancing "${currentStage.title}".`
        };
      }

      currentStage.status = 'Completed';
      currentStage.completedBy = actor;
      currentStage.completedAt = nowStamp;
      currentStage.tasks.forEach(t => {
        if (!t.completed) {
          t.completed = true;
          t.completedBy = actor;
          t.completedAt = nowStamp;
        }
      });

      const nextIdx = targetIdx + 1;
      if (nextIdx < stages.length) {
        stages[nextIdx].status = 'In Progress';
        project.currentMilestone = stages[nextIdx].title;
      } else {
        project.status = 'Completed';
        project.currentMilestone = currentStage.title;
      }

      this.syncStagesAndPlan(project, 'stages');
      project.mainBlocker = undefined;

      if (project.progressPercent === 100 && project.status !== 'Closed') {
        project.status = 'Completed';
      }

      this.addNotification({
        type: 'milestone',
        title: `Milestone Completed: ${currentStage.title} (${project.code})`,
        message: `Executive Directorial Update: Stage "${currentStage.title}" on ${project.code} (${project.name} - ${project.vertical}) signed off by ${actor} on ${nowStamp}. Overall project progress advanced to ${project.progressPercent}%. Next active phase: "${project.currentMilestone}".`,
        urgency: 'info',
        actionRoute: 'projects',
        recipientRole: 'Director',
        metadata: {
          subCategory: 'milestone_completed',
          projectId: project.id,
          projectCode: project.code,
          projectName: project.name,
          stageId: currentStage.id,
          stageTitle: currentStage.title,
          completedBy: actor,
          completedAt: nowStamp,
          progressPercent: project.progressPercent,
          vertical: project.vertical,
          customerName: project.customerName
        }
      });
    }

    this.saveToStorage();
    return {
      success: true,
      newMilestone: project.currentMilestone,
      progress: project.progressPercent,
      message: `✓ Stage advanced to "${project.currentMilestone}" (${project.progressPercent}% complete). Notification sent to Managing Director.`
    };
  }

  private syncStagesAndPlan(project: Project, source: 'stages' | 'plan') {
    const stages = project.stages || [];
    const milestones = project.milestones || [];
    const planTasks = project.planTasks || [];
    const today = new Date().toISOString().split('T')[0];

    if (source === 'stages') {
      stages.forEach((st, sIdx) => {
        const ms = milestones.find(
          m => m.id === st.id || m.id === `ms-${project.id}-${sIdx + 1}` || m.title.trim().toLowerCase() === st.title.trim().toLowerCase()
        );
        if (ms) {
          const allDone = st.tasks.length > 0 && st.tasks.every(t => t.completed);
          const anyDone = st.tasks.some(t => t.completed);
          ms.status = allDone || st.status === 'Completed' ? 'Completed' : anyDone || st.status === 'In Progress' ? 'In Progress' : 'Pending';
          ms.progressPercent = st.tasks.length > 0 ? Math.round((st.tasks.filter(t => t.completed).length / st.tasks.length) * 100) : (st.status === 'Completed' ? 100 : 0);
          if (ms.status === 'Completed') ms.completedDate = ms.completedDate || today;
        }
        st.tasks.forEach((stTask, tIdx) => {
          const pt = planTasks.find(
            t =>
              t.id === stTask.id ||
              t.id === `ptask-${project.id}-${sIdx + 1}-${tIdx + 1}` ||
              (t.title.trim().toLowerCase() === stTask.title.trim().toLowerCase() && (!ms || t.milestoneId === ms.id))
          );
          if (pt) {
            pt.status = stTask.completed ? 'Completed' : pt.status === 'Completed' ? 'Not Started' : pt.status;
            pt.progressPercent = stTask.completed ? 100 : pt.status === 'Completed' ? 0 : pt.progressPercent;
            pt.completedAt = stTask.completed ? stTask.completedAt : undefined;
            pt.completedBy = stTask.completed ? stTask.completedBy : undefined;
            pt.actualCompletedDate = stTask.completed ? (stTask.completedAt?.slice(0, 10) || today) : undefined;
            pt.proofAttachments = stTask.proofAttachments;
          }
        });
      });
    } else {
      stages.forEach((st, sIdx) => {
        const ms = milestones.find(
          m => m.id === st.id || m.id === `ms-${project.id}-${sIdx + 1}` || m.title.trim().toLowerCase() === st.title.trim().toLowerCase()
        );
        st.tasks.forEach((stTask, tIdx) => {
          const pt = planTasks.find(
            t =>
              t.id === stTask.id ||
              t.id === `ptask-${project.id}-${sIdx + 1}-${tIdx + 1}` ||
              (t.title.trim().toLowerCase() === stTask.title.trim().toLowerCase() && (!ms || t.milestoneId === ms.id))
          );
          if (pt) {
            stTask.completed = pt.status === 'Completed';
            stTask.completedAt = pt.completedAt;
            stTask.completedBy = pt.completedBy;
            stTask.startDate = pt.startDate || stTask.startDate;
            stTask.dueDate = pt.dueDate || stTask.dueDate;
            stTask.proofAttachments = pt.proofAttachments;
          }
        });
        const allDone = st.tasks.length > 0 && st.tasks.every(t => t.completed);
        const anyStarted =
          st.tasks.some(t => t.completed) ||
          (ms ? ms.status === 'In Progress' || ms.status === 'Delayed' : false);
        st.status = allDone ? 'Completed' : anyStarted ? 'In Progress' : 'Pending';
        if (allDone) {
          st.completedAt = st.completedAt || today;
        } else {
          st.completedAt = undefined;
          st.completedBy = undefined;
        }
        if (ms) {
          const msTasks = planTasks.filter(t => t.milestoneId === ms.id);
          const taskActual = msTasks.reduce((s, t) => s + (t.actualCost || 0), 0);
          const taskCommit = msTasks.reduce((s, t) => s + (t.committedCost || 0), 0);
          if (taskActual > (st.actualCost || 0)) st.actualCost = taskActual;
          if (taskCommit > (st.committedCost || 0)) st.committedCost = taskCommit;
        }
      });
    }

    // Recompute single-source completion percentage across tasks & stages cleanly
    if (planTasks.length > 0) {
      const avgPct = Math.round(
        planTasks.reduce((s, t) => s + (t.status === 'Completed' ? 100 : t.progressPercent || 0), 0) / planTasks.length
      );
      project.progressPercent = Math.max(0, Math.min(100, avgPct));
    } else if (stages.length > 0) {
      const completedStagesCount = stages.filter(s => s.status === 'Completed').length;
      project.progressPercent = Math.min(100, Math.round((completedStagesCount / stages.length) * 100));
    }

    // Mirror status updates into project Kanban cards
    if (this.kanbanTasks.length > 0 && planTasks.length > 0) {
      this.kanbanTasks = this.kanbanTasks.map(kt => {
        if (kt.projectCode !== project.code) return kt;
        const matchPt = planTasks.find(
          pt => pt.id === kt.id || pt.title.trim().toLowerCase() === kt.title.trim().toLowerCase()
        );
        if (!matchPt) return kt;
        const mappedCol: KanbanTask['column'] =
          matchPt.status === 'Completed'
            ? 'Completed'
            : matchPt.status === 'Blocked'
              ? 'Blocked'
              : matchPt.status === 'In Progress' || matchPt.status === 'Under Review'
                ? 'In Progress'
                : 'Not Started';
        return {
          ...kt,
          column: mappedCol,
          blockerNote: mappedCol === 'Blocked' ? matchPt.blockerReason || kt.blockerNote : undefined
        };
      });
    }
  }

  // ============================================================================
  // END-TO-END WORKFLOW: CHECKLIST, PO LINE BUDGETING, PLANNING, GANTT & PROGRESS
  // ============================================================================

  private recalculateProjectPlanProgress(project: Project) {
    const tasks = project.planTasks || [];
    const milestones = project.milestones || [];
    const poLines = project.poLineItems || [];
    const today = new Date().toISOString().split('T')[0];

    milestones.forEach(ms => {
      const msTasks = tasks.filter(t => t.milestoneId === ms.id);
      if (msTasks.length > 0) {
        const avgPct = Math.round(msTasks.reduce((s, t) => s + (t.status === 'Completed' ? 100 : t.progressPercent || 0), 0) / msTasks.length);
        ms.progressPercent = avgPct;
        if (msTasks.every(t => t.status === 'Completed')) {
          ms.status = 'Completed';
          ms.completedDate = ms.completedDate || today;
        } else if (ms.targetDate && ms.targetDate < today) {
          ms.status = 'Delayed';
        } else if (msTasks.some(t => t.status === 'In Progress' || t.status === 'Completed' || t.status === 'Under Review' || t.status === 'Blocked')) {
          ms.status = 'In Progress';
        } else {
          ms.status = 'Pending';
        }
      }
    });

    poLines.forEach(li => {
      const lineTasks = tasks.filter(t => t.poLineItemId === li.id);
      if (lineTasks.length > 0) {
        li.progressPercent = Math.round(
          lineTasks.reduce((s, t) => s + (t.status === 'Completed' ? 100 : t.progressPercent || 0), 0) / lineTasks.length
        );
        if (lineTasks.every(t => t.status === 'Completed')) {
          li.actualCompletionDate = li.actualCompletionDate || today;
        }
      } else {
        const lineMs = milestones.filter(m => m.poLineItemId === li.id);
        if (lineMs.length > 0) {
          li.progressPercent = Math.round(
            lineMs.reduce((s, m) => s + (m.status === 'Completed' ? 100 : m.progressPercent || 0), 0) / lineMs.length
          );
        }
      }
    });

    if (tasks.length > 0) {
      const totalPct = Math.round(tasks.reduce((s, t) => s + (t.status === 'Completed' ? 100 : t.progressPercent || 0), 0) / tasks.length);
      project.progressPercent = totalPct;

      const activeMs = milestones.find(m => m.status !== 'Completed') || milestones[milestones.length - 1];
      if (activeMs) {
        project.currentMilestone = activeMs.title;
      }

      const blockedTask = tasks.find(t => t.status === 'Blocked');
      project.mainBlocker = blockedTask ? (blockedTask.blockerReason || `Blocked on "${blockedTask.title}"`) : undefined;

      if (totalPct === 100 && project.status === 'Active') {
        project.status = 'Completed';
      }
    }

    // Keep total approved budget synchronized when budgeting across PO line items
    if (poLines.length > 0 && project.planApprovalStatus !== 'Approved') {
      const sumTarget = poLines.reduce((s, l) => s + (l.targetBudget || 0), 0);
      if (sumTarget > 0) {
        project.budgetApproved = sumTarget;
      }
    }

    this.syncStagesAndPlan(project, 'plan');
  }

  getProjectChecklist(projectIdOrCode: string): PreProjectChecklistItem[] {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return [];
    if (!project.preProjectChecklist || project.preProjectChecklist.length === 0) {
      project.preProjectChecklist = createDefaultChecklistForProject(project);
      this.saveToStorage();
    }
    return project.preProjectChecklist;
  }

  updateChecklistItem(
    projectIdOrCode: string,
    itemId: string,
    updates: Partial<PreProjectChecklistItem>,
    actor?: string
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    const list = this.getProjectChecklist(project.id);
    const item = list.find(c => c.id === itemId);
    if (!item) return { success: false, message: 'Checklist item not found.' };

    const user = actor || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    if (updates.status === 'Completed' && item.requiresDocument && (updates.documents ?? item.documents).length === 0) {
      return { success: false, message: 'Please upload the required supporting document before marking this checklist item complete.' };
    }

    Object.assign(item, updates);
    if (updates.status === 'Completed') {
      item.completedAt = nowStamp;
      item.completedBy = user;
    } else if (updates.status) {
      item.completedAt = undefined;
      item.completedBy = undefined;
    }

    this.saveToStorage();
    return { success: true, message: '✓ Pre-project checklist updated.' };
  }

  addChecklistItem(
    projectIdOrCode: string,
    itemInput: Omit<PreProjectChecklistItem, 'id' | 'documents'>
  ): { success: boolean; item?: PreProjectChecklistItem } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false };
    const list = this.getProjectChecklist(project.id);
    const newItem: PreProjectChecklistItem = {
      ...itemInput,
      id: `chk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      documents: []
    };
    list.push(newItem);
    this.saveToStorage();
    return { success: true, item: newItem };
  }

  deleteChecklistItem(projectIdOrCode: string, itemId: string): boolean {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project || !project.preProjectChecklist) return false;
    const prev = project.preProjectChecklist.length;
    project.preProjectChecklist = project.preProjectChecklist.filter(c => c.id !== itemId);
    if (project.preProjectChecklist.length !== prev) {
      this.saveToStorage();
      return true;
    }
    return false;
  }

  addChecklistDocument(
    projectIdOrCode: string,
    itemId: string,
    docInput: Omit<TaskProofAttachment, 'id' | 'uploadedAt'>
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    const list = this.getProjectChecklist(project.id);
    const item = list.find(c => c.id === itemId);
    if (!item) return { success: false, message: 'Checklist item not found.' };

    const attachment: TaskProofAttachment = {
      ...docInput,
      id: `chk-doc-${Date.now()}`,
      uploadedAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    item.documents = [...(item.documents || []), attachment];
    this.addVaultDoc({
      projectCode: project.code,
      title: `Checklist: ${item.title} (${docInput.name})`,
      category: 'Customer Acceptance',
      revision: 'R0',
      uploadedBy: docInput.uploadedBy,
      fileSize: docInput.size || '1.0 MB',
      fileData: docInput.fileData,
      fileType: docInput.type === 'image' ? 'image' : 'pdf'
    });
    this.saveToStorage();
    return { success: true, message: `✓ Document "${docInput.name}" attached to checklist & synced to Document Vault.` };
  }

  updateProjectPoLineItem(
    projectIdOrCode: string,
    lineItemId: string,
    updates: Partial<ProjectPOLineItem>
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project || !project.poLineItems) return { success: false, message: 'Project or PO line item not found.' };
    if (project.planApprovalStatus === 'Approved') {
      return { success: false, message: 'Plan is already Director-approved. Submit a Controlled Plan Change Request to modify budgets or dates.' };
    }
    const line = project.poLineItems.find(l => l.id === lineItemId);
    if (!line) return { success: false, message: 'PO line item not found.' };

    Object.assign(line, updates);
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return { success: true, message: `✓ PO Line #${line.lineNumber} baseline saved.` };
  }

  addPlanMilestone(
    projectIdOrCode: string,
    msInput: Omit<ProjectMilestone, 'id' | 'projectId'>
  ): { success: boolean; milestone?: ProjectMilestone; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    if (project.planApprovalStatus === 'Approved') {
      return { success: false, message: 'Plan is already approved. Use Controlled Plan Change Request to alter baseline milestones.' };
    }

    const ms: ProjectMilestone = {
      ...msInput,
      id: `ms-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      projectId: project.id,
      progressPercent: msInput.progressPercent ?? 0
    };
    project.milestones = [...(project.milestones || []), ms];
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return { success: true, milestone: ms, message: `✓ Milestone "${ms.title}" added.` };
  }

  updatePlanMilestone(
    projectIdOrCode: string,
    milestoneId: string,
    updates: Partial<ProjectMilestone>
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    const ms = project.milestones?.find(m => m.id === milestoneId);
    if (!ms) return { success: false, message: 'Milestone not found.' };
    Object.assign(ms, updates);
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return { success: true, message: '✓ Milestone updated.' };
  }

  deletePlanMilestone(projectIdOrCode: string, milestoneId: string): boolean {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project || !project.milestones) return false;
    if (project.planApprovalStatus === 'Approved') return false;
    project.milestones = project.milestones.filter(m => m.id !== milestoneId);
    project.planTasks = (project.planTasks || []).filter(t => t.milestoneId !== milestoneId);
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return true;
  }

  addPlanTask(
    projectIdOrCode: string,
    taskInput: Omit<ProjectTask, 'id' | 'projectId' | 'durationDays'>
  ): { success: boolean; task?: ProjectTask; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    if (project.planApprovalStatus === 'Approved') {
      return { success: false, message: 'Plan is already Director-approved. Submit a Controlled Plan Change Request to add/alter tasks.' };
    }

    const durationDays = computeDaysDuration(taskInput.startDate, taskInput.dueDate);
    const newTask: ProjectTask = {
      ...taskInput,
      id: `tsk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      projectId: project.id,
      durationDays,
      actualCost: taskInput.actualCost ?? 0,
      committedCost: taskInput.committedCost ?? 0,
      dailyLogs: taskInput.dailyLogs || []
    };
    const nextTasks = [...(project.planTasks || []), newTask];
    if (hasCircularTaskDependency(nextTasks)) {
      return { success: false, message: 'Circular dependency detected! Cannot add this predecessor link.' };
    }
    project.planTasks = nextTasks;
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return { success: true, task: newTask, message: `✓ Task "${newTask.title}" scheduled (${durationDays}d).` };
  }

  updatePlanTask(
    projectIdOrCode: string,
    taskId: string,
    updates: Partial<ProjectTask>
  ): { success: boolean; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    const task = project.planTasks?.find(t => t.id === taskId);
    if (!task) return { success: false, message: 'Task not found.' };

    const candidate = {
      ...task,
      ...updates,
      durationDays: computeDaysDuration(updates.startDate ?? task.startDate, updates.dueDate ?? task.dueDate)
    };
    const nextTasks = (project.planTasks || []).map(t => (t.id === taskId ? candidate : t));
    if (hasCircularTaskDependency(nextTasks)) {
      return { success: false, message: 'Circular dependency detected between tasks.' };
    }
    project.planTasks = nextTasks;
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return { success: true, message: '✓ Task schedule updated on live Gantt.' };
  }

  deletePlanTask(projectIdOrCode: string, taskId: string): boolean {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project || !project.planTasks || project.planApprovalStatus === 'Approved') return false;
    project.planTasks = project.planTasks
      .filter(t => t.id !== taskId)
      .map(t => ({
        ...t,
        dependsOnTaskIds: (t.dependsOnTaskIds || []).filter(dep => dep !== taskId)
      }));
    this.recalculateProjectPlanProgress(project);
    this.saveToStorage();
    return true;
  }

  submitProjectPlanForApproval(
    projectIdOrCode: string,
    submittedBy?: string
  ): { success: boolean; errors: string[]; approvalId?: string; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, errors: ['Project not found.'], message: 'Project not found.' };

    const validation = validateProjectPlanForApproval(project);
    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors,
        message: `Cannot submit plan yet (${validation.errors.length} mandatory check${validation.errors.length > 1 ? 's' : ''} remaining).`
      };
    }

    const actor = submittedBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const totalLineBudget = (project.poLineItems || []).reduce((s, l) => s + (l.targetBudget || 0), 0);
    if (totalLineBudget > 0) {
      project.budgetApproved = totalLineBudget;
    }
    project.planApprovalStatus = 'Pending Director Approval';
    project.planSubmittedAt = nowStamp;
    project.planSubmittedBy = actor;

    const approvalId = `appr-plan-${Date.now()}`;
    this.approvals.unshift({
      id: approvalId,
      type: 'Project Plan Approval',
      title: `Project Plan & Budget Sign-off: ${project.code} (${project.name})`,
      requester: actor,
      department: project.vertical,
      projectCode: project.code,
      amount: project.budgetApproved,
      triggeredRule: 'Mandatory Director Authorization before Publishing Baseline to Employees',
      details: `${(project.poLineItems || []).length} PO Line Item budgets totaling ₹${(project.budgetApproved / 100000).toFixed(2)}L (against PO ₹${((project.poValue || project.budgetApproved) / 100000).toFixed(2)}L), ${(project.milestones || []).length} milestones & ${(project.planTasks || []).length} scheduled tasks validated.`,
      status: 'Pending',
      timestamp: nowStamp,
      metadata: {
        type: 'plan',
        projectId: project.id,
        projectCode: project.code,
        requiredApproverRole: 'Director'
      }
    });

    this.addNotification({
      type: 'approval',
      title: `Project Plan Submitted: ${project.code}`,
      message: `${actor} submitted the complete Project Plan, PO-line budgets (₹${(project.budgetApproved / 100000).toFixed(2)}L) & Gantt schedule for Director approval.`,
      urgency: 'warning',
      actionRoute: 'approvals',
      recipientRole: 'Director',
      metadata: {
        subCategory: 'plan_submitted',
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        amount: project.budgetApproved,
        requester: actor
      }
    });

    this.saveToStorage();
    return {
      success: true,
      errors: [],
      approvalId,
      message: '✓ Complete Project Plan & Budget Baseline submitted for Director Approval.'
    };
  }

  submitPlanChangeRequest(
    projectIdOrCode: string,
    input: {
      impactType: PlanChangeRequest['impactType'];
      summary: string;
      previousValueSummary: string;
      proposedValueSummary: string;
      reason: string;
      proposedPatch: PlanChangeRequest['proposedPatch'];
      requestedBy?: string;
    }
  ): { success: boolean; changeRequest?: PlanChangeRequest; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    if (!input.summary.trim() || !input.reason.trim()) {
      return { success: false, message: 'Summary and change justification reason are required.' };
    }

    const actor = input.requestedBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const crId = `pcr-${Date.now()}`;
    const approvalId = `appr-pcr-${Date.now()}`;

    const cr: PlanChangeRequest = {
      id: crId,
      projectId: project.id,
      projectCode: project.code,
      requestedBy: actor,
      requestedAt: nowStamp,
      impactType: input.impactType,
      summary: input.summary,
      previousValueSummary: input.previousValueSummary,
      proposedValueSummary: input.proposedValueSummary,
      reason: input.reason,
      proposedPatch: input.proposedPatch,
      status: 'Pending',
      approvalId
    };

    project.planChangeRequests = [cr, ...(project.planChangeRequests || [])];
    project.planApprovalStatus = 'Revision Pending Approval';

    this.approvals.unshift({
      id: approvalId,
      type: 'Plan Change Request',
      title: `Controlled Plan Revision (${input.impactType}): ${project.code}`,
      requester: actor,
      department: project.vertical,
      projectCode: project.code,
      amount: input.proposedPatch.budgetApproved ?? input.proposedPatch.poLineItemBudget ?? input.proposedPatch.taskBudget ?? project.budgetApproved,
      triggeredRule: 'Post-Approval Baseline Change Control',
      details: `${input.summary} | Before: ${input.previousValueSummary} → Proposed: ${input.proposedValueSummary}. Reason: ${input.reason}`,
      status: 'Pending',
      timestamp: nowStamp,
      metadata: {
        type: 'plan_change',
        projectId: project.id,
        projectCode: project.code,
        planChangeId: crId,
        requiredApproverRole: 'Director'
      }
    });

    this.addNotification({
      type: 'approval',
      title: `Plan Revision Requested: ${project.code}`,
      message: `${actor} requested ${input.impactType} revision ("${input.summary}") awaiting Director sign-off.`,
      urgency: 'warning',
      actionRoute: 'approvals',
      recipientRole: 'Director',
      metadata: {
        subCategory: 'plan_change',
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        requester: actor
      }
    });

    this.saveToStorage();
    return { success: true, changeRequest: cr, message: '✓ Controlled Plan Change Request sent for Director approval.' };
  }

  logDailyTaskProgress(
    projectIdOrCode: string,
    taskId: string,
    input: {
      status: ProjectTask['status'];
      progressPercent: number;
      workCompleted: string;
      delayDays?: number;
      delayReason?: string;
      remarks?: string;
      documents?: Omit<TaskProofAttachment, 'id' | 'uploadedAt'>[];
      updatedBy?: string;
    }
  ): { success: boolean; message: string; projectProgress?: number } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    const task = project.planTasks?.find(t => t.id === taskId);
    if (!task) return { success: false, message: 'Assigned task not found.' };
    if (!input.workCompleted.trim()) {
      return { success: false, message: 'Please enter a short description of daily work completed.' };
    }

    const actor = input.updatedBy || this.getCurrentUser()?.name || task.owner;
    const today = new Date().toISOString().split('T')[0];
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    const normalizedStatus = input.progressPercent >= 100 ? 'Completed' : input.status;
    const normalizedPct = normalizedStatus === 'Completed' ? 100 : Math.max(0, Math.min(99, input.progressPercent));

    const docs: TaskProofAttachment[] = (input.documents || []).map((d, idx) => ({
      ...d,
      id: `dlog-doc-${Date.now()}-${idx}`,
      uploadedAt: nowStamp
    }));

    const logEntry: DailyProgressLog = {
      id: `dlog-${Date.now()}`,
      date: today,
      updatedBy: actor,
      status: normalizedStatus,
      progressPercent: normalizedPct,
      workCompleted: input.workCompleted,
      delayDays: input.delayDays || 0,
      delayReason: input.delayReason,
      remarks: input.remarks,
      documents: docs
    };

    task.status = normalizedStatus;
    task.progressPercent = normalizedPct;
    task.remarks = input.remarks || input.workCompleted;
    if (normalizedStatus === 'Blocked') {
      task.blockerReason = input.delayReason || input.remarks || 'Blocked during daily site update';
    } else {
      task.blockerReason = undefined;
    }
    if (normalizedStatus === 'Completed') {
      task.actualCompletedDate = today;
      task.completedAt = nowStamp;
      task.completedBy = actor;
    }
    task.dailyLogs = [logEntry, ...(task.dailyLogs || [])];

    // Also add any attached proof docs into the Project Document Vault
    docs.forEach(doc => {
      this.addVaultDoc({
        projectCode: project.code,
        title: `Task Evidence (${task.title}): ${doc.name}`,
        category: 'Inspection & Site Proof',
        revision: 'R0',
        uploadedBy: actor,
        fileSize: doc.size || '1.2 MB',
        fileData: doc.fileData,
        fileType: doc.type === 'image' ? 'image' : 'pdf'
      });
    });

    this.recalculateProjectPlanProgress(project);

    if (normalizedStatus === 'Completed') {
      this.addNotification({
        type: 'milestone',
        title: `Task Completed [Green]: ${task.title}`,
        message: `${actor} completed "${task.title}" on ${project.code}. Gantt chart & overall completion synced (${project.progressPercent}%).`,
        urgency: 'info',
        actionRoute: 'projects',
        recipientRole: 'All',
        metadata: {
          subCategory: 'task_completed',
          projectId: project.id,
          projectCode: project.code,
          projectName: project.name,
          completedBy: actor,
          completedAt: nowStamp,
          progressPercent: project.progressPercent
        }
      });
    }

    this.saveToStorage();
    return {
      success: true,
      projectProgress: project.progressPercent,
      message: normalizedStatus === 'Completed'
        ? `✓ Task marked Completed/Green & synced across Gantt and dashboards (${project.progressPercent}% overall).`
        : `✓ Daily progress logged (${normalizedPct}% on task, ${project.progressPercent}% overall project).`
    };
  }

  getTasksForUser(userName?: string, includeUnapproved = false): Array<{ project: Project; task: ProjectTask; milestone?: ProjectMilestone; poLineItem?: ProjectPOLineItem }> {
    const targetName = (userName || this.getCurrentUser()?.name || '').toLowerCase();
    const firstToken = targetName.split('(')[0].trim().split(' ')[0];
    const effectiveScope = this.getEffectiveScope();

    const results: Array<{ project: Project; task: ProjectTask; milestone?: ProjectMilestone; poLineItem?: ProjectPOLineItem }> = [];
    for (const proj of this.projects) {
      if (effectiveScope !== 'ALL' && proj.vertical !== effectiveScope) continue;
      if (!includeUnapproved && proj.planApprovalStatus !== 'Approved') continue;

      for (const task of proj.planTasks || []) {
        const ownerLower = (task.owner || '').toLowerCase();
        const assigneesLower = (task.assignees || []).map(a => a.toLowerCase());
        const matchesUser =
          !targetName ||
          ownerLower.includes(firstToken) ||
          targetName.includes(ownerLower.split('(')[0].trim()) ||
          assigneesLower.some(a => a.includes(firstToken));
        if (matchesUser) {
          results.push({
            project: proj,
            task,
            milestone: proj.milestones?.find(m => m.id === task.milestoneId),
            poLineItem: proj.poLineItems?.find(l => l.id === task.poLineItemId)
          });
        }
      }
    }
    return results;
  }

  // ============================================================================
  // STRUCTURED INTERNAL PURCHASE REQUEST (IPR) & 6-LEVEL BUDGET TRACKING ENGINE
  // ============================================================================

  getAllIprs(): InternalPurchaseRequest[] {
    return [...this.iprs];
  }

  getIprs(scope?: BusinessScope): InternalPurchaseRequest[] {
    const targetScope = scope !== undefined ? scope : this.getEffectiveScope();
    if (!targetScope || targetScope === 'ALL') return [...this.iprs];
    const allowedCodes = new Set(this.projects.filter(p => p.vertical === targetScope).map(p => p.code));
    return this.iprs.filter(r => allowedCodes.has(r.projectCode));
  }

  getProjectIprs(projectIdOrCode: string): InternalPurchaseRequest[] {
    return this.iprs.filter(r => r.projectId === projectIdOrCode || r.projectCode === projectIdOrCode);
  }

  getProjectMultiLevelBudget(projectIdOrCode: string): MultiLevelBudgetSummary | null {
    const { projectById, projectByCode } = this.getLookupIndexes();
    const project = projectById.get(projectIdOrCode) ?? projectByCode.get(projectIdOrCode);
    if (!project) return null;
    return this.getCachedComputed(`projectBudget:${project.id}`, () =>
      computeMultiLevelBudgetSummary(project, this.iprs, this.purchaseOrders, this.expenses, this.systemSettings)
    );
  }

  evaluateIprSpendImpact(input: {
    projectIdOrCode: string;
    estimatedTotal: number;
    poLineItemId?: string;
    milestoneId?: string;
    taskId?: string;
    department?: string;
    responsiblePerson?: string;
  }) {
    const project = this.projects.find(p => p.id === input.projectIdOrCode || p.code === input.projectIdOrCode);
    if (!project) return null;
    return evaluateSpendImpact({
      project,
      newAmount: input.estimatedTotal,
      poLineItemId: input.poLineItemId,
      milestoneId: input.milestoneId,
      taskId: input.taskId,
      department: input.department,
      responsiblePerson: input.responsiblePerson,
      iprs: this.iprs,
      pos: this.purchaseOrders,
      expenses: this.expenses,
      settings: this.systemSettings
    });
  }

  createIpr(input: {
    projectIdOrCode: string;
    poLineItemId?: string;
    milestoneId?: string;
    taskId?: string;
    department: string;
    responsiblePerson: string;
    category: InternalPurchaseRequest['category'];
    description: string;
    specifications?: string;
    qty: number;
    uom: string;
    estimatedRate: number;
    requiredDate: string;
    preferredVendor?: string;
    justification: string;
    thresholdBreachJustification?: string;
    createdBy?: string;
  }): { success: boolean; ipr?: InternalPurchaseRequest; requiresJustification?: boolean; error?: string } {
    const project = this.projects.find(p => p.id === input.projectIdOrCode || p.code === input.projectIdOrCode);
    if (!project) return { success: false, error: 'Project not found.' };
    if (!input.description.trim() || input.qty <= 0 || input.estimatedRate <= 0 || !input.justification.trim()) {
      return { success: false, error: 'Description, Qty > 0, Estimated Rate > 0, and Justification are required.' };
    }

    const estimatedTotal = Number((input.qty * input.estimatedRate).toFixed(2));
    const impact = this.evaluateIprSpendImpact({
      projectIdOrCode: project.id,
      estimatedTotal,
      poLineItemId: input.poLineItemId,
      milestoneId: input.milestoneId,
      taskId: input.taskId,
      department: input.department,
      responsiblePerson: input.responsiblePerson
    });

    if (impact?.requiresJustification && !input.thresholdBreachJustification?.trim()) {
      return {
        success: false,
        requiresJustification: true,
        error: `Budget threshold (${this.systemSettings.budgetWarningThreshold ?? 80}%) reached across: ${impact.breachedLevels.join(', ')}. Additional spending justification is required.`
      };
    }

    const actor = input.createdBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const prefix = this.systemSettings.iprPrefix || 'LGT-IPR-2026-';
    const iprNumber = generateNextSequentialNumber(prefix, this.iprs.map(r => r.iprNumber), 3);

    const poLine = project.poLineItems?.find(l => l.id === input.poLineItemId);
    const milestone = project.milestones?.find(m => m.id === input.milestoneId);
    const task = project.planTasks?.find(t => t.id === input.taskId);

    const iprId = `ipr-${Date.now()}`;
    const approvalId = `appr-ipr-${Date.now()}`;
    const requiredRole = impact?.requiredApproverRole || 'Director';

    const newIpr: InternalPurchaseRequest = {
      id: iprId,
      iprNumber,
      projectId: project.id,
      projectCode: project.code,
      poLineItemId: poLine?.id,
      poLineItemTitle: poLine ? `#${poLine.lineNumber} ${poLine.description}` : undefined,
      milestoneId: milestone?.id,
      milestoneTitle: milestone?.title,
      taskId: task?.id,
      taskTitle: task?.title,
      department: input.department,
      responsiblePerson: input.responsiblePerson,
      category: input.category,
      description: input.description,
      specifications: input.specifications,
      qty: input.qty,
      uom: input.uom,
      estimatedRate: input.estimatedRate,
      estimatedTotal,
      requiredDate: input.requiredDate,
      preferredVendor: input.preferredVendor,
      justification: input.justification,
      thresholdBreachJustification: input.thresholdBreachJustification,
      budgetSnapshot: impact
        ? {
            projectUtilPct: impact.projectedProjectUtilPct,
            lineItemUtilPct: impact.projectedLineItemUtilPct,
            milestoneUtilPct: impact.projectedMilestoneUtilPct,
            taskUtilPct: impact.projectedTaskUtilPct,
            departmentUtilPct: impact.projectedDepartmentUtilPct,
            personUtilPct: impact.projectedPersonUtilPct,
            triggeredThresholdAlert: impact.triggeredThresholdAlert,
            breachedLevels: impact.breachedLevels
          }
        : undefined,
      approvalRule: {
        requiredApproverRole: requiredRole,
        reason: impact?.routingReason || 'Standard IPR authorization review',
        approvalId
      },
      status: 'Pending Approval',
      createdBy: actor,
      createdAt: nowStamp
    };

    this.iprs.unshift(newIpr);

    this.approvals.unshift({
      id: approvalId,
      type: 'Internal Purchase Request (IPR)',
      title: `${iprNumber}: ${input.description.slice(0, 40)} (${project.code})`,
      requester: actor,
      department: input.department,
      projectCode: project.code,
      amount: estimatedTotal,
      triggeredRule: impact?.routingReason || `Requires ${requiredRole} authorization`,
      details: `${input.category} · ${input.qty} ${input.uom} @ ₹${input.estimatedRate.toLocaleString('en-IN')}. PO Line: ${poLine?.description || 'General'} | Task: ${task?.title || 'General'}. Justification: ${input.justification}${input.thresholdBreachJustification ? ` | Threshold Reason: ${input.thresholdBreachJustification}` : ''}`,
      status: 'Pending',
      timestamp: nowStamp,
      metadata: {
        type: 'ipr',
        projectId: project.id,
        projectCode: project.code,
        iprId,
        iprNumber,
        requiredApproverRole: requiredRole,
        category: input.category,
        qty: input.qty,
        uom: input.uom,
        rate: input.estimatedRate,
        totalCost: estimatedTotal,
        supplierName: input.preferredVendor,
        purpose: input.justification
      }
    });

    if (impact?.triggeredThresholdAlert) {
      this.addNotification({
        type: 'budget',
        title: `Budget Alert (${impact.projectedProjectUtilPct}%): ${iprNumber}`,
        message: `${iprNumber} on ${project.code} crosses the ${this.systemSettings.budgetWarningThreshold ?? 80}% budget threshold (${impact.breachedLevels.join(', ')}). Routed to ${requiredRole}.`,
        urgency: impact.isOverLimit ? 'critical' : 'warning',
        actionRoute: 'approvals',
        recipientRole: 'Director',
        metadata: {
          subCategory: 'budget_warning',
          projectId: project.id,
          projectCode: project.code,
          amount: estimatedTotal,
          requester: actor
        }
      });
    } else {
      this.addNotification({
        type: 'approval',
        title: `New IPR Raised: ${iprNumber}`,
        message: `${actor} requested ₹${estimatedTotal.toLocaleString('en-IN')} (${input.category}) for ${project.code}. Routed to ${requiredRole}.`,
        urgency: 'info',
        actionRoute: 'approvals',
        recipientRole: requiredRole === 'Director' ? 'Director' : 'All',
        metadata: {
          subCategory: 'ipr_raised',
          projectId: project.id,
          projectCode: project.code,
          amount: estimatedTotal,
          requester: actor
        }
      });
    }

    this.saveToStorage();
    return { success: true, ipr: newIpr };
  }

  recordIprProcurementInvoice(
    iprId: string,
    input: {
      vendorName: string;
      vendorGstin?: string;
      purchaseInvoiceNumber: string;
      invoiceDate: string;
      actualCost: number;
      taxAmount: number;
      totalInvoiceAmount: number;
      invoiceAttachment?: TaskProofAttachment;
      recordedBy?: string;
      remarks?: string;
    }
  ): { success: boolean; message: string } {
    if (!['Director', 'Procurement Officer', 'Project Manager', 'Finance Lead'].includes(this.currentRole)) {
      return { success: false, message: 'Only Procurement Officer, Project Manager, Finance Lead, or Managing Director can log purchase invoices.' };
    }
    const ipr = this.iprs.find(r => r.id === iprId || r.iprNumber === iprId);
    if (!ipr) return { success: false, message: 'IPR not found.' };
    if (ipr.status !== 'Approved') {
      return { success: false, message: `IPR must be Approved before recording procurement invoice (currently "${ipr.status}").` };
    }
    if (!input.vendorName.trim() || !input.purchaseInvoiceNumber.trim() || input.actualCost <= 0 || input.taxAmount < 0 || input.totalInvoiceAmount <= 0) {
      return { success: false, message: 'Vendor name, Invoice number, Taxable Cost > 0, and Total Invoice Amount > 0 are required.' };
    }

    const proj = this.projects.find(p => p.id === ipr.projectId || p.code === ipr.projectCode);
    if (proj && input.totalInvoiceAmount > ipr.estimatedTotal && proj.budgetApproved > 0) {
      const variance = input.totalInvoiceAmount - ipr.estimatedTotal;
      const lockThreshold = this.systemSettings.budgetLockThreshold || 100;
      const projectedUtil = (((proj.actualCost || 0) + (proj.committedCost || 0) + variance) / proj.budgetApproved) * 100;
      if (projectedUtil > lockThreshold && this.currentRole !== 'Director') {
        return {
          success: false,
          message: `Actual invoice ₹${input.totalInvoiceAmount.toLocaleString('en-IN')} exceeds estimated IPR ₹${ipr.estimatedTotal.toLocaleString('en-IN')} and breaches ${proj.code}'s ${lockThreshold}% budget lock (${projectedUtil.toFixed(1)}%). Director override required.`
        };
      }
    }

    const actor = input.recordedBy || this.getCurrentUser()?.name || 'Procurement Officer';
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    ipr.procurementRecord = {
      vendorName: input.vendorName.trim(),
      vendorGstin: input.vendorGstin?.trim() || undefined,
      purchaseInvoiceNumber: input.purchaseInvoiceNumber.trim(),
      invoiceDate: input.invoiceDate,
      actualCost: Number(input.actualCost),
      taxAmount: Number(input.taxAmount),
      totalInvoiceAmount: Number(input.totalInvoiceAmount),
      invoiceAttachment: input.invoiceAttachment,
      recordedBy: actor,
      recordedAt: nowStamp,
      remarks: input.remarks
    };
    ipr.status = 'Procured - Invoice Pending Verification';

    if (proj) {
      // Shift from estimated commitment -> actual recorded invoice cost across project & hierarchy
      proj.committedCost = Math.max(0, Number(((proj.committedCost || 0) - ipr.estimatedTotal).toFixed(2)));
      proj.actualCost = Number(((proj.actualCost || 0) + Number(input.totalInvoiceAmount)).toFixed(2));

      if (ipr.poLineItemId) {
        const li = proj.poLineItems?.find(l => l.id === ipr.poLineItemId);
        if (li) {
          li.committedCost = Math.max(0, Number(((li.committedCost || 0) - ipr.estimatedTotal).toFixed(2)));
          li.actualCost = Number(((li.actualCost || 0) + Number(input.totalInvoiceAmount)).toFixed(2));
        }
      }
      if (ipr.taskId) {
        const tk = proj.planTasks?.find(t => t.id === ipr.taskId);
        if (tk) {
          tk.committedCost = Math.max(0, Number(((tk.committedCost || 0) - ipr.estimatedTotal).toFixed(2)));
          tk.actualCost = Number(((tk.actualCost || 0) + Number(input.totalInvoiceAmount)).toFixed(2));
        }
      } else if (ipr.milestoneId) {
        const st = proj.stages?.find(s => s.id === ipr.milestoneId);
        if (st) {
          st.committedCost = Math.max(0, Number(((st.committedCost || 0) - ipr.estimatedTotal).toFixed(2)));
          st.actualCost = Number(((st.actualCost || 0) + Number(input.totalInvoiceAmount)).toFixed(2));
        }
      }
      this.syncStagesAndPlan(proj, 'plan');
    }

    if (input.invoiceAttachment) {
      this.addVaultDoc({
        projectCode: ipr.projectCode,
        title: `Vendor Invoice (${ipr.iprNumber} — ${input.purchaseInvoiceNumber})`,
        category: 'Customer Acceptance',
        revision: 'R0',
        uploadedBy: actor,
        fileSize: input.invoiceAttachment.size || '1.0 MB',
        fileData: input.invoiceAttachment.fileData,
        fileType: input.invoiceAttachment.type === 'image' ? 'image' : 'pdf'
      });
    }

    this.addNotification({
      type: 'invoice',
      title: `IPR Invoice Recorded: ${ipr.iprNumber}`,
      message: `Procurement logged ${input.vendorName} Inv #${input.purchaseInvoiceNumber} (₹${input.totalInvoiceAmount.toLocaleString('en-IN')}). Ready for Finance verification & payment.`,
      urgency: 'info',
      actionRoute: 'finance',
      recipientRole: 'All',
      metadata: {
        subCategory: 'ipr_raised',
        projectId: ipr.projectId,
        projectCode: ipr.projectCode,
        amount: input.totalInvoiceAmount
      }
    });

    this.saveToStorage();
    return { success: true, message: `✓ Purchase Invoice #${input.purchaseInvoiceNumber} linked to ${ipr.iprNumber} and sent to Finance.` };
  }

  verifyAndPayIpr(
    iprId: string,
    input: {
      paymentDate: string;
      transactionRef: string;
      paymentMode: NonNullable<InternalPurchaseRequest['paymentRecord']>['paymentMode'];
      paidAmount?: number;
      remarks?: string;
      verifiedBy?: string;
    }
  ): { success: boolean; message: string } {
    if (!['Director', 'Finance Lead'].includes(this.currentRole)) {
      return { success: false, message: 'Only Finance Lead or Managing Director can verify and settle IPR vendor payments.' };
    }
    const ipr = this.iprs.find(r => r.id === iprId || r.iprNumber === iprId);
    if (!ipr) return { success: false, message: 'IPR not found.' };
    if (ipr.status !== 'Procured - Invoice Pending Verification' && ipr.status !== 'Verified - Ready for Payment') {
      return { success: false, message: `IPR invoice must be recorded before payment settlement (currently "${ipr.status}").` };
    }
    if (!input.transactionRef.trim()) {
      return { success: false, message: 'Transaction / UTR reference number is required to mark IPR Paid.' };
    }

    const expectedInvoiceTotal = ipr.procurementRecord?.totalInvoiceAmount ?? ipr.estimatedTotal;
    const paidAmount = Number(input.paidAmount ?? expectedInvoiceTotal);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0 || paidAmount > expectedInvoiceTotal + 0.01) {
      return {
        success: false,
        message: `Paid amount must be between ₹1 and invoice total ₹${expectedInvoiceTotal.toLocaleString('en-IN')}.`
      };
    }

    const actor = input.verifiedBy || this.getCurrentUser()?.name || 'Finance Lead';

    ipr.paymentRecord = {
      paidBy: actor,
      verifiedBy: actor,
      paymentDate: input.paymentDate,
      transactionRef: input.transactionRef,
      paymentMode: input.paymentMode,
      paidAmount,
      remarks: input.remarks
    };
    ipr.status = 'Paid';

    this.addNotification({
      type: 'invoice',
      title: `IPR Vendor Paid: ${ipr.iprNumber}`,
      message: `Finance verified invoice #${ipr.procurementRecord?.purchaseInvoiceNumber || 'NA'} and processed ₹${paidAmount.toLocaleString('en-IN')} via ${input.paymentMode} (${input.transactionRef}).`,
      urgency: 'info',
      actionRoute: 'finance',
      recipientRole: 'All',
      metadata: {
        subCategory: 'ipr_paid',
        projectId: ipr.projectId,
        projectCode: ipr.projectCode,
        amount: paidAmount
      }
    });

    this.saveToStorage();
    return { success: true, message: `✓ ${ipr.iprNumber} marked Paid (${input.transactionRef}). Reports & project financials updated.` };
  }

  // ============================================================================
  // FINANCE: PROFORMA INVOICES, TAX INVOICES, FINAL INVOICE & RECONCILIATION
  // ============================================================================

  createCustomerInvoice(input: {
    projectIdOrCode: string;
    invoiceType: 'Proforma Invoice' | 'Tax Invoice' | 'Final Invoice';
    copyLabel?: 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER';
    milestoneTitle: string;
    lineItems: Array<Omit<InvoiceLineItem, 'id' | 'taxableAmount' | 'taxAmount' | 'totalAmount'>>;
    issueDate: string;
    dueDate: string;
    adjustmentsAmount?: number;
    adjustmentNote?: string;
    paymentTerms?: string;
    poNumber?: string;
    poDate?: string;
    challanNo?: string;
    challanDate?: string;
    deliveryDetails?: string;
    kindAttn?: string;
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
  }): { success: boolean; invoice?: CustomerInvoice; message: string } {
    const project = this.projects.find(p => p.id === input.projectIdOrCode || p.code === input.projectIdOrCode);
    if (!project) return { success: false, message: 'Project not found.' };
    if (!input.lineItems || input.lineItems.length === 0) {
      return { success: false, message: 'At least one invoice line item is required.' };
    }

    const customer = this.customers.find(
      c => c.companyName.toLowerCase() === project.customerName.toLowerCase() || project.customerName.toLowerCase().includes(c.companyName.toLowerCase())
    );
    const linkedPo = this.customerPOs.find(po => po.id === project.customerPoId || po.poNumber === project.poNumber);

    const sellerState = resolveGstStateInfo(this.systemSettings.companyGstin, this.systemSettings.stateCode, this.systemSettings.stateName, '27');
    const buyerGstin = (input.customerGstin ?? customer?.gstin ?? linkedPo?.customerGstin ?? '').trim().toUpperCase();
    const buyerAddress = input.customerAddress || customer?.address || linkedPo?.customerAddress || '';
    const buyerState = resolveGstStateInfo(
      buyerGstin,
      input.customerStateCode || customer?.stateCode,
      input.customerStateName || customer?.stateName,
      sellerState.code,
      buyerAddress
    );
    const buyerPan = input.customerPan || customer?.pan || extractPanFromGstin(buyerGstin);
    const buyerRegType = input.customerRegType || customer?.regType || (buyerGstin ? 'Registered' : 'Unregistered');

    const consigneeName = (input.consigneeName || project.customerName).trim();
    const consigneeAddress = input.consigneeAddress || customer?.shippingAddress || buyerAddress;
    const consigneeGstin = (input.consigneeGstin || buyerGstin).trim().toUpperCase();
    const consigneeState = resolveGstStateInfo(
      consigneeGstin,
      input.consigneeStateCode || buyerState.code,
      input.consigneeStateName || buyerState.name,
      buyerState.code,
      consigneeAddress
    );
    const consigneePan = input.consigneePan || extractPanFromGstin(consigneeGstin) || buyerPan;
    const consigneeRegType = input.consigneeRegType || buyerRegType;

    const computedLines: InvoiceLineItem[] = input.lineItems.map((li, idx) => {
      const qty = Math.max(0, Number(li.qty) || 0);
      const rate = Math.max(0, Number(li.rate) || 0);
      const discPct = Math.max(0, Math.min(100, Number(li.discountPercent) || 0));
      const taxRate = Number.isFinite(Number(li.taxRate)) ? Math.max(0, Number(li.taxRate)) : 18;
      const taxableAmount = Number((qty * rate * (1 - discPct / 100)).toFixed(2));
      const taxAmount = Number(((taxableAmount * taxRate) / 100).toFixed(2));
      return {
        ...li,
        discountPercent: discPct,
        taxRate,
        id: `invli-${Date.now()}-${idx}`,
        taxableAmount,
        taxAmount,
        totalAmount: Number((taxableAmount + taxAmount).toFixed(2))
      };
    });

    const adjustment = input.adjustmentsAmount || 0;
    const taxSummary = computeDocumentTaxSummary(
      computedLines.map(li => ({
        qty: li.qty,
        rate: li.rate,
        discountPercent: li.discountPercent,
        taxRate: li.taxRate
      })),
      sellerState.code,
      buyerState.code,
      0,
      adjustment
    );

    const amount = taxSummary.taxableSubtotal;
    const taxAmount = taxSummary.totalTax;
    const totalAmount = taxSummary.grandTotal;

    const isPi = input.invoiceType === 'Proforma Invoice';
    if (!isPi && project.poValue && project.poValue > 0 && this.currentRole !== 'Director') {
      const priorStatutoryGross = this.invoices
        .filter(i => (i.projectId === project.id || i.projectCode === project.code) && isStatutoryTaxInvoice(i))
        .reduce((s, i) => s + i.totalAmount, 0);
      const highestLineTaxPct = Math.max(18, ...computedLines.map(l => l.taxRate || 18));
      const contractGrossCap = project.poValue * (1 + highestLineTaxPct / 100) + 1;
      if (priorStatutoryGross + totalAmount > contractGrossCap) {
        return {
          success: false,
          message: `Over-billing blocked: cumulative Tax/Final invoices (₹${(priorStatutoryGross + totalAmount).toLocaleString('en-IN')}) exceed contract PO value ceiling (₹${Math.round(contractGrossCap).toLocaleString('en-IN')}). Only Managing Director can authorize excess billing.`
        };
      }
    }

    const prefix = isPi ? (this.systemSettings.piPrefix || 'LGT-PI-2026-') : (this.systemSettings.invPrefix || 'LGT-INV-2026-');
    const baseInvoiceNumber = generateNextSequentialNumber(
      prefix,
      this.invoices.map(i => i.invoiceNumber),
      prefix.endsWith('-') ? 3 : 4
    );
    const fySuffix = !isPi && this.systemSettings.invFySuffix ? this.systemSettings.invFySuffix.trim() : '';
    const invoiceNumber = fySuffix && !baseInvoiceNumber.endsWith(fySuffix)
      ? `${baseInvoiceNumber}${fySuffix}`
      : baseInvoiceNumber;

    const inv: CustomerInvoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber,
      invoiceType: input.invoiceType,
      copyLabel: input.copyLabel || 'ORIGINAL FOR RECIPIENT',
      projectId: project.id,
      projectCode: project.code,
      poNumber: input.poNumber ?? project.poNumber,
      poDate: input.poDate ?? linkedPo?.poDate,
      vertical: project.vertical,
      customerName: project.customerName,
      customerGstin: buyerGstin,
      customerPan: buyerPan,
      customerRegType: buyerRegType,
      customerAddress: buyerAddress,
      customerStateCode: buyerState.code,
      customerStateName: buyerState.name,
      consigneeName,
      consigneeAddress,
      consigneeGstin,
      consigneePan,
      consigneeRegType,
      consigneeStateCode: consigneeState.code,
      consigneeStateName: consigneeState.name,
      deliveryDetails: input.deliveryDetails || '',
      kindAttn: input.kindAttn || customer?.contactPerson || linkedPo?.contactPerson || '',
      issuedTimestamp: formatTimestampDDMMYYYYHHMMSS(),
      paymentTerms: input.paymentTerms || linkedPo?.paymentTerms || customer?.paymentTerms || 'Net 30 Days',
      milestoneTitle: input.milestoneTitle,
      lineItems: computedLines,
      adjustmentsAmount: adjustment,
      adjustmentNote: input.adjustmentNote,
      amount,
      taxAmount,
      totalAmount,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      status: 'Sent',
      amountPaid: 0,
      balanceDue: totalAmount,
      paymentHistory: [],
      challanNo: input.challanNo,
      challanDate: input.challanDate,
      irnStatus: 'Not Generated'
    };

    this.addInvoice(inv);
    return {
      success: true,
      invoice: inv,
      message: `✓ ${input.invoiceType} ${invoiceNumber} issued for ₹${totalAmount.toLocaleString('en-IN')}.`
    };
  }

  convertProformaToTaxInvoice(piId: string): { success: boolean; invoice?: CustomerInvoice; message: string } {
    const pi = this.invoices.find(i => i.id === piId || i.invoiceNumber === piId);
    if (!pi) return { success: false, message: 'Proforma Invoice not found.' };
    if (pi.invoiceType !== 'Proforma Invoice') {
      return { success: false, message: `${pi.invoiceNumber} is already a statutory ${pi.invoiceType || 'Tax Invoice'}.` };
    }
    if (pi.status === 'Converted' || pi.convertedToTaxInvId) {
      return { success: false, message: `${pi.invoiceNumber} has already been converted to ${pi.convertedToTaxInvNumber || 'a Tax Invoice'}.` };
    }

    const prefix = this.systemSettings.invPrefix || 'LGT-INV-2026-';
    const baseInvoiceNumber = generateNextSequentialNumber(
      prefix,
      this.invoices.map(i => i.invoiceNumber),
      prefix.endsWith('-') ? 3 : 4
    );
    const fySuffix = this.systemSettings.invFySuffix ? this.systemSettings.invFySuffix.trim() : '';
    const invoiceNumber = fySuffix && !baseInvoiceNumber.endsWith(fySuffix)
      ? `${baseInvoiceNumber}${fySuffix}`
      : baseInvoiceNumber;

    const today = new Date().toISOString().split('T')[0];
    const taxInv: CustomerInvoice = {
      ...pi,
      id: `inv-${Date.now()}`,
      invoiceNumber,
      invoiceType: 'Tax Invoice',
      convertedFromPiId: pi.id,
      convertedFromPiNumber: pi.invoiceNumber,
      issueDate: today,
      balanceDue: Math.max(0, Number((pi.totalAmount - pi.amountPaid).toFixed(2))),
      status: pi.amountPaid >= pi.totalAmount ? 'Paid' : pi.amountPaid > 0 ? 'Partially Paid' : 'Sent',
      irn: undefined,
      irnStatus: 'Not Generated',
      ackNo: undefined,
      ackDate: undefined,
      signedQrCode: undefined,
      ewbNumber: undefined,
      ewbStatus: undefined,
      ewbValidUpto: undefined
    };

    // Mark source Proforma as Converted with zero open balance so receivables never double-count
    pi.status = 'Converted';
    pi.balanceDue = 0;
    pi.convertedToTaxInvId = taxInv.id;
    pi.convertedToTaxInvNumber = taxInv.invoiceNumber;

    this.addInvoice(taxInv);
    return { success: true, invoice: taxInv, message: `✓ Converted ${pi.invoiceNumber} → Tax Invoice ${invoiceNumber}.` };
  }

  recordCustomerInvoicePayment(
    invoiceId: string,
    payment: Omit<CustomerPaymentRecord, 'id' | 'recordedBy'> & { recordedBy?: string }
  ): { success: boolean; message: string } {
    const inv = this.invoices.find(i => i.id === invoiceId || i.invoiceNumber === invoiceId);
    if (!inv) return { success: false, message: 'Invoice not found.' };
    if (inv.status === 'Converted') {
      return { success: false, message: `Proforma ${inv.invoiceNumber} was converted to ${inv.convertedToTaxInvNumber}. Record collections on the Tax Invoice instead.` };
    }
    if (inv.status === 'Paid' || inv.balanceDue <= 0) {
      return { success: false, message: `${inv.invoiceNumber} is already 100% settled.` };
    }
    const tdsDeducted = Math.max(0, Number(payment.tdsDeducted) || 0);
    const cashAmount = Number(payment.amount) || 0;
    if (cashAmount <= 0 && tdsDeducted <= 0) {
      return { success: false, message: 'Payment amount must be greater than ₹0.' };
    }
    const totalSettledNow = Number((cashAmount + tdsDeducted).toFixed(2));
    if (totalSettledNow > inv.balanceDue + 0.5) {
      return {
        success: false,
        message: `Collection + TDS (₹${totalSettledNow.toLocaleString('en-IN')}) exceeds remaining balance due (₹${inv.balanceDue.toLocaleString('en-IN')}).`
      };
    }

    const actor = payment.recordedBy || this.getCurrentUser()?.name || 'Finance Lead';
    const rec: CustomerPaymentRecord = {
      id: `pay-${Date.now()}`,
      paymentDate: payment.paymentDate,
      amount: cashAmount,
      tdsDeducted: tdsDeducted > 0 ? tdsDeducted : undefined,
      paymentMode: payment.paymentMode,
      transactionRef: payment.transactionRef,
      recordedBy: actor,
      notes: payment.notes
    };

    inv.paymentHistory = [rec, ...(inv.paymentHistory || [])];
    inv.amountPaid = Number((inv.amountPaid + totalSettledNow).toFixed(2));
    inv.balanceDue = Math.max(0, Number((inv.totalAmount - inv.amountPaid).toFixed(2)));
    inv.status = inv.balanceDue <= 0.5 ? 'Paid' : 'Partially Paid';
    if (inv.balanceDue <= 0.5) inv.balanceDue = 0;

    this.addNotification({
      type: 'invoice',
      title: `Collection Logged: ${inv.invoiceNumber}`,
      message: `₹${payment.amount.toLocaleString('en-IN')} (${payment.paymentMode} / ${payment.transactionRef}) received from ${inv.customerName}. Balance: ₹${inv.balanceDue.toLocaleString('en-IN')}.`,
      urgency: 'info',
      actionRoute: 'finance',
      metadata: {
        subCategory: 'payment_received',
        projectId: inv.projectId,
        projectCode: inv.projectCode,
        customerName: inv.customerName,
        invoiceNumber: inv.invoiceNumber,
        amount: payment.amount
      }
    });

    this.saveToStorage();
    return {
      success: true,
      message: inv.balanceDue === 0 ? `✓ ${inv.invoiceNumber} 100% settled!` : `✓ Partial payment recorded. Balance due: ₹${inv.balanceDue.toLocaleString('en-IN')}.`
    };
  }

  // ============================================================================
  // PROJECT CLOSURE & AUTOMATED PROJECT CLOSURE REPORT (#21)
  // ============================================================================

  getProjectClosureReport(
    projectIdOrCode: string,
    overrides?: { lessonsLearned?: string; deviationsSummary?: string }
  ): ProjectClosureReport | null {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return null;
    if (project.closureRecord?.reportSnapshot && !overrides) {
      return project.closureRecord.reportSnapshot;
    }
    return buildProjectClosureReport({
      project,
      quotations: this.quotations,
      customerPOs: this.customerPOs,
      iprs: this.iprs,
      expenses: this.expenses,
      invoices: this.invoices,
      changeOrders: this.changeOrders,
      documents: this.vaultDocs,
      purchaseOrders: this.purchaseOrders,
      threeWayMatches: this.threeWayMatches,
      lessonsLearned: overrides?.lessonsLearned ?? project.closureRecord?.lessonsLearned,
      deviationsSummary: overrides?.deviationsSummary ?? project.closureRecord?.deviationsSummary
    });
  }

  closeProject(
    projectIdOrCode: string,
    input: {
      clientSignOffRef?: string;
      handoverCertificate?: TaskProofAttachment;
      lessonsLearned: string;
      deviationsSummary: string;
      overrideIncompleteGate?: boolean;
      closedBy?: string;
    }
  ): { success: boolean; warnings: string[]; report?: ProjectClosureReport; message: string } {
    const project = this.projects.find(p => p.id === projectIdOrCode || p.code === projectIdOrCode);
    if (!project) return { success: false, warnings: ['Project not found.'], message: 'Project not found.' };

    if (input.overrideIncompleteGate && this.currentRole !== 'Director') {
      return {
        success: false,
        warnings: ['Director authorization is required to override project closure gates.'],
        message: 'Only Managing Director can override incomplete closure gates.'
      };
    }

    const warnings: string[] = [];
    const incompleteMandatoryChecklist = (project.preProjectChecklist || []).filter(
      c => c.isRequired && c.status !== 'Completed'
    );
    if (incompleteMandatoryChecklist.length > 0) {
      warnings.push(`${incompleteMandatoryChecklist.length} mandatory Pre-Project Checklist item(s) remain incomplete.`);
    }

    const incompletePlanTasks = (project.planTasks || []).filter(t => t.status !== 'Completed');
    const incompleteStageTasks = (project.stages || []).flatMap(s => s.tasks || []).filter(t => !t.completed);
    if (incompletePlanTasks.length > 0 || incompleteStageTasks.length > 0) {
      warnings.push(`${Math.max(incompletePlanTasks.length, incompleteStageTasks.length)} execution task(s) are not yet Marked Completed.`);
    }

    const openIprs = this.iprs.filter(
      r => r.projectCode === project.code && r.status !== 'Paid' && r.status !== 'Rejected'
    );
    if (openIprs.length > 0) {
      warnings.push(`${openIprs.length} IPR(s) have unsettled procurement/payment status.`);
    }

    const openPurchaseOrders = this.purchaseOrders.filter(
      po => po.projectCode === project.code && (po.status === 'Issued' || po.status === 'Approved' || po.status === 'Pending Approval' || po.status === 'Locked: Overrun')
    );
    if (openPurchaseOrders.length > 0) {
      warnings.push(`${openPurchaseOrders.length} vendor Purchase Order(s) remain open or unreceived.`);
    }

    const pendingAllocations = this.materialAllocations.filter(
      a => a.projectCode === project.code && a.status === 'Pending Approval'
    );
    const pendingStdPurchases = this.standardizedPurchases.filter(
      sp => sp.projectCode === project.code && sp.status === 'Pending Plant Head Approval'
    );
    if (pendingAllocations.length + pendingStdPurchases.length > 0) {
      warnings.push(`${pendingAllocations.length + pendingStdPurchases.length} pending material allocation/purchase approval(s) remain open.`);
    }

    if ((project.committedCost || 0) > 0) {
      warnings.push(`₹${(project.committedCost || 0).toLocaleString('en-IN')} committed cost must be settled or released before closure.`);
    }

    if (!input.clientSignOffRef?.trim()) {
      warnings.push('Customer handover / sign-off reference is missing.');
    }

    const previewReport = buildProjectClosureReport({
      project,
      quotations: this.quotations,
      customerPOs: this.customerPOs,
      iprs: this.iprs,
      expenses: this.expenses,
      invoices: this.invoices,
      changeOrders: this.changeOrders,
      documents: this.vaultDocs,
      purchaseOrders: this.purchaseOrders,
      threeWayMatches: this.threeWayMatches,
      lessonsLearned: input.lessonsLearned,
      deviationsSummary: input.deviationsSummary
    });

    if (previewReport.outstandingCustomerBalance > 0) {
      warnings.push(`Customer has ₹${previewReport.outstandingCustomerBalance.toLocaleString('en-IN')} outstanding invoice balance.`);
    }
    if (previewReport.vendorOutstandingLiabilities > 0) {
      warnings.push(`₹${previewReport.vendorOutstandingLiabilities.toLocaleString('en-IN')} vendor liabilities remain unpaid.`);
    }

    if (warnings.length > 0 && !input.overrideIncompleteGate) {
      return {
        success: false,
        warnings,
        report: previewReport,
        message: 'Closure pre-flight warnings detected. Settle open items or confirm Director closure override with remarks.'
      };
    }

    const actor = input.closedBy || this.getCurrentUser()?.name || project.owner;
    const nowStamp = new Date().toISOString().replace('T', ' ').substring(0, 16);

    if (input.handoverCertificate) {
      this.addVaultDoc({
        projectCode: project.code,
        title: `Project Handover & Sign-off (${input.clientSignOffRef || 'Final'})`,
        category: 'Customer Acceptance',
        revision: 'FINAL',
        uploadedBy: actor,
        fileSize: input.handoverCertificate.size || '1.0 MB',
        fileData: input.handoverCertificate.fileData,
        fileType: input.handoverCertificate.type === 'image' ? 'image' : 'pdf'
      });
    }

    const checklist = project.preProjectChecklist || [];
    project.status = 'Closed';
    project.progressPercent = 100;
    project.closureRecord = {
      closedAt: nowStamp,
      closedBy: actor,
      clientSignOffRef: input.clientSignOffRef,
      handoverCertificate: input.handoverCertificate,
      lessonsLearned: input.lessonsLearned,
      deviationsSummary: input.deviationsSummary,
      checklistCompletedCount: checklist.filter(c => c.status === 'Completed').length,
      checklistTotalCount: checklist.length,
      reportSnapshot: previewReport
    };

    this.addNotification({
      type: 'milestone',
      title: `Project Formally Closed: ${project.code}`,
      message: `${project.name} closed by ${actor}. Gross Margin: ${previewReport.grossMarginPct}% | Collections: ${previewReport.collectionPct}%. Full Closure Report archived.`,
      urgency: 'info',
      actionRoute: 'projects',
      recipientRole: 'All',
      metadata: {
        subCategory: 'project_closed',
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        completedBy: actor,
        completedAt: nowStamp,
        progressPercent: 100
      }
    });

    this.saveToStorage();
    return {
      success: true,
      warnings,
      report: previewReport,
      message: `✓ Project ${project.code} formally closed & Project Closure Report generated.`
    };
  }

  // Sample data reset is disabled in production mode
  resetDemoData() {
    // Intentionally disabled in production
  }
}

export const industrialStore = new IndustrialStore();
