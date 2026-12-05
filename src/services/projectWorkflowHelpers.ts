import {
  CustomerPO,
  InternalPurchaseRequest,
  PreProjectChecklistItem,
  Project,
  ProjectMilestone,
  ProjectPOLineItem,
  ProjectTask,
} from '../types';

export function generateNextSequentialNumber(
  prefix: string,
  existingCodes: string[],
  padDigits = 3
): string {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rx = new RegExp(`^${escaped}(\\d+)`);
  let maxSeq = 0;
  for (const code of existingCodes) {
    const m = (code || '').match(rx);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = maxSeq + 1;
  return `${prefix}${String(nextSeq).padStart(padDigits, '0')}`;
}

export const STANDARD_PRE_PROJECT_CHECKLIST_TEMPLATES: Array<{
  category: string;
  title: string;
  description: string;
  isRequired: boolean;
  requiresDocument: boolean;
  defaultRoleOwner: string;
}> = [
  {
    category: 'Commercial & Finance Clearance',
    title: 'Signed Customer PO & Advance Payment / BG Verification',
    description: 'Confirm Customer PO PDF is archived and advance / bank guarantee terms are verified with Finance.',
    isRequired: true,
    requiresDocument: true,
    defaultRoleOwner: 'Meera Deshmukh',
  },
  {
    category: 'Engineering & Drawings',
    title: 'General Arrangement (GA) & Fabrication Drawings Signed Off',
    description: 'Upload approved GA / machining / foundation drawings stamped Issued for Construction (IFC).',
    isRequired: true,
    requiresDocument: true,
    defaultRoleOwner: 'Project Lead',
  },
  {
    category: 'Engineering & Drawings',
    title: 'BOM Specifications, Metallurgy Grades & Tolerance Freeze',
    description: 'Confirm raw material grades, NDT standards, and inspection tolerances before procurement.',
    isRequired: true,
    requiresDocument: false,
    defaultRoleOwner: 'Project Lead',
  },
  {
    category: 'Yard, Tooling & Logistics',
    title: 'Peenya Yard Raw Material Check & Shop-Floor Bay Allocation',
    description: 'Verify existing yard inventory reservations and assign CNC / assembly bay crane slots.',
    isRequired: true,
    requiresDocument: false,
    defaultRoleOwner: 'Gururaj P.',
  },
  {
    category: 'Safety & Quality Compliance',
    title: 'Quality Assurance Plan (QAP), Safety Permits & Crew Assignment',
    description: 'Assign shop supervisor, QC inspector, and upload client site PPE / gate clearance.',
    isRequired: true,
    requiresDocument: true,
    defaultRoleOwner: 'Quality Inspector',
  },
];

export function createDefaultChecklistForProject(
  project: Pick<Project, 'owner' | 'startDate' | 'poNumber' | 'status' | 'progressPercent' | 'teamMembers'>
): PreProjectChecklistItem[] {
  const isAlreadyExecuting = project.status === 'Active' || project.status === 'Completed' || project.status === 'Closed';
  const baseDate = project.startDate || new Date().toISOString().split('T')[0];

  return STANDARD_PRE_PROJECT_CHECKLIST_TEMPLATES.map((tpl, idx) => {
    const owner =
      tpl.defaultRoleOwner === 'Project Lead'
        ? project.owner.split('(')[0].trim()
        : tpl.defaultRoleOwner === 'Quality Inspector'
          ? (project.teamMembers?.[1]?.split('(')[0].trim() || project.owner.split('(')[0].trim())
          : tpl.defaultRoleOwner;

    return {
      id: `chk-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
      category: tpl.category,
      title: tpl.title,
      description: tpl.description,
      isRequired: tpl.isRequired,
      requiresDocument: tpl.requiresDocument,
      responsiblePerson: owner,
      dueDate: baseDate,
      status: isAlreadyExecuting ? 'Completed' : 'Pending',
      completedAt: isAlreadyExecuting ? `${baseDate} 10:00` : undefined,
      completedBy: isAlreadyExecuting ? owner : undefined,
      documents: isAlreadyExecuting && tpl.requiresDocument
        ? [
            {
              id: `chk-doc-${idx + 1}`,
              name: `${tpl.title.slice(0, 24).replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`,
              type: 'document',
              uploadedAt: `${baseDate} 10:00`,
              uploadedBy: owner,
              size: '1.4 MB',
            },
          ]
        : [],
    };
  });
}

export function hasCircularTaskDependency(tasks: ProjectTask[]): boolean {
  const adj = new Map<string, string[]>();
  for (const t of tasks) {
    adj.set(t.id, t.dependsOnTaskIds || []);
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const dep of adj.get(id) || []) {
      if (dfs(dep)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  for (const t of tasks) {
    if (dfs(t.id)) return true;
  }
  return false;
}

export interface PlanValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateProjectPlanForApproval(project: Project): PlanValidationResult {
  const errors: string[] = [];

  const checklist = project.preProjectChecklist || [];
  const pendingMandatoryChecklist = checklist.filter(c => c.isRequired && c.status !== 'Completed');
  if (pendingMandatoryChecklist.length > 0) {
    errors.push(
      `${pendingMandatoryChecklist.length} mandatory Pre-Project Checklist item(s) not completed yet (${pendingMandatoryChecklist[0].title}).`
    );
  }
  const missingDocsChecklist = checklist.filter(
    c => c.isRequired && c.requiresDocument && (!c.documents || c.documents.length === 0)
  );
  if (missingDocsChecklist.length > 0) {
    errors.push(
      `Mandatory document upload missing on checklist item: "${missingDocsChecklist[0].title}".`
    );
  }

  const poLines = project.poLineItems || [];
  if (poLines.length === 0) {
    errors.push('At least one PO Line Item must exist in Project Budgeting & Planning.');
  } else {
    poLines.forEach((li, idx) => {
      if (!li.targetBudget || li.targetBudget <= 0) {
        errors.push(`PO Line #${idx + 1} ("${li.description.slice(0, 32)}") needs an internal target budget > ₹0.`);
      }
      if (!li.department?.trim()) {
        errors.push(`PO Line #${idx + 1} is missing an assigned department.`);
      }
      if (!li.responsiblePerson?.trim()) {
        errors.push(`PO Line #${idx + 1} is missing a responsible person.`);
      }
      if (!li.targetCompletionDate) {
        errors.push(`PO Line #${idx + 1} is missing a target completion date.`);
      }
      const lineTasks = (project.planTasks || []).filter(t => t.poLineItemId === li.id);
      const lineMilestones = (project.milestones || []).filter(m => m.poLineItemId === li.id);
      if (lineTasks.length === 0 && lineMilestones.length === 0) {
        errors.push(`PO Line #${idx + 1} needs at least one milestone or task planned under it.`);
      }
    });
  }

  const tasks = project.planTasks || [];
  if (tasks.length === 0) {
    errors.push('Project plan must include at least one scheduled task.');
  } else {
    tasks.forEach(t => {
      if (!t.owner?.trim()) {
        errors.push(`Task "${t.title}" needs a responsible owner.`);
      }
      if (!t.startDate || !t.dueDate) {
        errors.push(`Task "${t.title}" must have start and due dates.`);
      } else if (t.startDate > t.dueDate) {
        errors.push(`Task "${t.title}" has a start date after its due date.`);
      }
    });
    if (hasCircularTaskDependency(tasks)) {
      errors.push('Circular dependency detected between tasks. Remove cyclic predecessors.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function computeDaysDuration(startDate?: string, dueDate?: string): number {
  if (!startDate || !dueDate) return 5;
  const s = new Date(startDate).getTime();
  const e = new Date(dueDate).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 5;
  return Math.max(1, Math.round((e - s) / 86400000) + 1);
}

export function backfillProjectPlanningHierarchy(project: Project, customerPOs: CustomerPO[]): Project {
  const linkedPo = customerPOs.find(
    po => po.id === project.customerPoId || po.poNumber === project.poNumber || po.convertedProjectCode === project.code
  );
  const start = project.startDate || '2026-10-01';
  const end = project.targetDate || '2026-11-30';
  const ownerClean = project.owner.split('(')[0].trim();

  const preProjectChecklist =
    project.preProjectChecklist && project.preProjectChecklist.length > 0
      ? project.preProjectChecklist
      : createDefaultChecklistForProject(project);

  // Build PO Line Items if absent
  let poLineItems: ProjectPOLineItem[] = project.poLineItems || [];
  if (poLineItems.length === 0) {
    if (linkedPo?.items && linkedPo.items.length > 0) {
      const totalContract = linkedPo.items.reduce((s, i) => s + i.totalAmount, 0) || project.poValue || project.budgetApproved;
      poLineItems = linkedPo.items.map((item, idx) => {
        const share = totalContract > 0 ? item.totalAmount / totalContract : 1 / linkedPo.items!.length;
        const targetBudget = Math.round((project.budgetApproved || totalContract * 0.8) * share);
        return {
          id: `pli-${project.id}-${idx + 1}`,
          poLineItemId: item.id,
          lineNumber: idx + 1,
          description: item.description,
          specifications: item.specifications,
          uom: item.uom,
          qty: item.qty,
          contractRate: item.unitPrice,
          contractTotal: item.totalAmount,
          targetBudget,
          department: project.vertical,
          responsiblePerson: project.teamMembers?.[idx % (project.teamMembers.length || 1)]?.split('(')[0].trim() || ownerClean,
          startDate: start,
          targetCompletionDate: end,
          actualCost: Math.round((project.actualCost || 0) * share),
          committedCost: Math.round((project.committedCost || 0) * share),
          progressPercent: project.progressPercent || 0,
        };
      });
    } else if (project.stages && project.stages.length > 0) {
      // Seed realistic PO line items for existing demo projects
      const topStages = project.stages.slice(0, Math.min(3, project.stages.length));
      const totalStageBudget = topStages.reduce((s, st) => s + (st.budgetAllocated || 0), 0) || project.budgetApproved;
      const contractTotal = project.poValue || Math.round(project.budgetApproved * 1.25);
      poLineItems = topStages.map((st, idx) => {
        const share = totalStageBudget > 0 ? (st.budgetAllocated || 0) / totalStageBudget : 1 / topStages.length;
        const targetBudget = Math.round(project.budgetApproved * share);
        return {
          id: `pli-${project.id}-${idx + 1}`,
          lineNumber: idx + 1,
          description: st.title,
          specifications: st.description,
          uom: 'Lot',
          qty: 1,
          contractRate: Math.round(contractTotal * share),
          contractTotal: Math.round(contractTotal * share),
          targetBudget,
          department: project.vertical,
          responsiblePerson: project.teamMembers?.[idx % (project.teamMembers.length || 1)]?.split('(')[0].trim() || ownerClean,
          startDate: start,
          targetCompletionDate: end,
          actualCost: Math.round((project.actualCost || 0) * share),
          committedCost: Math.round((project.committedCost || 0) * share),
          progressPercent: st.status === 'Completed' ? 100 : st.status === 'In Progress' ? 55 : 0,
        };
      });
    } else {
      poLineItems = [
        {
          id: `pli-${project.id}-1`,
          lineNumber: 1,
          description: project.name,
          uom: 'Job',
          qty: 1,
          contractRate: project.poValue || project.budgetApproved,
          contractTotal: project.poValue || project.budgetApproved,
          targetBudget: project.budgetApproved,
          department: project.vertical,
          responsiblePerson: ownerClean,
          startDate: start,
          targetCompletionDate: end,
          actualCost: project.actualCost || 0,
          committedCost: project.committedCost || 0,
          progressPercent: project.progressPercent || 0,
        },
      ];
    }
  }

  // Build Milestones & PlanTasks from stages if absent
  let milestones: ProjectMilestone[] = project.milestones || [];
  let planTasks: ProjectTask[] = project.planTasks || [];

  if (milestones.length === 0 && project.stages && project.stages.length > 0) {
    milestones = project.stages.map((st, sIdx) => {
      const li = poLineItems[sIdx % poLineItems.length];
      const stTasks = st.tasks || [];
      const firstDate = stTasks[0]?.startDate || start;
      const lastDate = stTasks[stTasks.length - 1]?.dueDate || end;
      const completedCount = stTasks.filter(t => t.completed).length;
      const msPct = stTasks.length > 0 ? Math.round((completedCount / stTasks.length) * 100) : st.status === 'Completed' ? 100 : 0;
      return {
        id: `ms-${project.id}-${sIdx + 1}`,
        projectId: project.id,
        poLineItemId: li?.id,
        title: st.title,
        department: li?.department || project.vertical,
        responsiblePerson: li?.responsiblePerson || ownerClean,
        startDate: firstDate,
        targetDate: lastDate,
        completedDate: st.completedAt,
        status: st.status === 'Completed' ? 'Completed' : st.status === 'In Progress' ? 'In Progress' : 'Pending',
        priority: sIdx === 0 ? 'High' : 'Medium',
        targetBudget: st.budgetAllocated || Math.round(project.budgetApproved / project.stages!.length),
        signoffRequired: true,
        signoffBy: st.completedBy,
        progressPercent: msPct,
      };
    });

    const createdTasks: ProjectTask[] = [];
    project.stages.forEach((st, sIdx) => {
      const ms = milestones[sIdx];
      const li = poLineItems[sIdx % poLineItems.length];
      const stTasks = st.tasks || [];
      const perTaskBudget =
        stTasks.length > 0 ? Math.round((ms.targetBudget || 0) / stTasks.length) : 0;

      stTasks.forEach((t, tIdx) => {
        const prevTask = createdTasks[createdTasks.length - 1];
        const tId = `ptask-${project.id}-${sIdx + 1}-${tIdx + 1}`;
        const tStart = t.startDate || start;
        const tDue = t.dueDate || end;
        const isDone = Boolean(t.completed);
        createdTasks.push({
          id: tId,
          projectId: project.id,
          poLineItemId: li?.id,
          milestoneId: ms.id,
          title: t.title,
          department: li?.department || project.vertical,
          owner: (t.assignedTo || ownerClean).split('(')[0].trim(),
          assignees: (t.assignees || [t.assignedTo || ownerClean]).map(a => a.split('(')[0].trim()),
          status: isDone ? 'Completed' : st.status === 'In Progress' && tIdx === 0 ? 'In Progress' : 'Not Started',
          priority: tIdx === 0 ? 'High' : 'Medium',
          startDate: tStart,
          dueDate: tDue,
          durationDays: computeDaysDuration(tStart, tDue),
          dependsOnTaskIds: tIdx > 0 && prevTask ? [prevTask.id] : sIdx > 0 && prevTask ? [prevTask.id] : [],
          targetBudget: perTaskBudget,
          actualCost: isDone ? Math.round(perTaskBudget * 0.92) : 0,
          committedCost: 0,
          actualCompletedDate: isDone ? t.completedAt?.slice(0, 10) : undefined,
          completedAt: t.completedAt,
          completedBy: t.completedBy,
          progressPercent: isDone ? 100 : st.status === 'In Progress' && tIdx === 0 ? 50 : 0,
          proofRequired: t.proofRequired,
          proofAttachments: t.proofAttachments,
          dailyLogs: isDone
            ? [
                {
                  id: `dlog-${tId}-1`,
                  date: (t.completedAt || start).slice(0, 10),
                  updatedBy: t.completedBy || ownerClean,
                  status: 'Completed',
                  progressPercent: 100,
                  workCompleted: `Completed ${t.title} per engineering specification.`,
                },
              ]
            : [],
        });
      });
    });
    planTasks = createdTasks;
  }

  const defaultPlanStatus =
    project.planApprovalStatus ||
    (project.status === 'Planning' ? 'Draft Planning' : 'Approved');

  return {
    ...project,
    planningLinked: project.planningLinked ?? true,
    financeLinked: project.financeLinked ?? true,
    planApprovalStatus: defaultPlanStatus,
    planApprovedAt: project.planApprovedAt || (defaultPlanStatus === 'Approved' ? start : undefined),
    planApprovedBy: project.planApprovedBy || (defaultPlanStatus === 'Approved' ? 'Andrew Forbat (Director)' : undefined),
    preProjectChecklist,
    poLineItems,
    milestones,
    planTasks,
    planChangeRequests: project.planChangeRequests || [],
  };
}

export const INITIAL_IPRS: InternalPurchaseRequest[] = [
  {
    id: 'ipr-1',
    iprNumber: 'LGT-IPR-2026-001',
    projectId: 'proj-1',
    projectCode: 'LGT-FAB-2026-018',
    poLineItemId: 'pli-proj-1-2',
    poLineItemTitle: 'Shell Rolling & SAW Seam Welding',
    milestoneId: 'ms-proj-1-2',
    milestoneTitle: 'Shell Rolling & SAW Seam Welding',
    taskId: 'ptask-proj-1-2-1',
    taskTitle: 'Roll 40mm Boiler Steel Plates & Tack Weld Seam',
    department: 'Fabrication',
    responsiblePerson: 'Kavita Menon',
    category: 'Material',
    description: 'SA-516 Gr 70 Boiler Steel Plates (32mm) & SAW Flux Wire',
    specifications: 'EN 10204 3.1 MTC Certified Boiler Grade',
    qty: 6,
    uom: 'MT',
    estimatedRate: 92000,
    estimatedTotal: 552000,
    requiredDate: '2026-10-29',
    preferredVendor: 'Steel Authority of India Ltd (SAIL)',
    justification: 'Required for completing lower turbine casing shell courses.',
    thresholdBreachJustification: 'Crosses 80% project threshold due to urgent boiler grade batch price lock.',
    budgetSnapshot: {
      projectUtilPct: 86.5,
      triggeredThresholdAlert: true,
      breachedLevels: ['Project "LGT-FAB-2026-018" (86.5% >= 80%)'],
    },
    approvalRule: {
      requiredApproverRole: 'Director',
      reason: 'Exceeds ₹1,00,000 PM limit & triggers 80% threshold alert',
    },
    status: 'Procured - Invoice Pending Verification',
    approvedBy: 'Andrew Forbat (Director)',
    approvedAt: '2026-10-20 11:15',
    procurementRecord: {
      vendorName: 'Steel Authority of India Ltd (SAIL)',
      vendorGstin: '29AAACS1198M1ZR',
      purchaseInvoiceNumber: 'SAIL/INV/2026/8891',
      invoiceDate: '2026-10-24',
      actualCost: 465000,
      taxAmount: 83700,
      totalInvoiceAmount: 548700,
      recordedBy: 'Gopal Iyer (Procurement)',
      recordedAt: '2026-10-25 14:20',
      remarks: 'Delivered to Peenya Bay A with MTC 3.1 attached.',
    },
    createdBy: 'Kavita Menon',
    createdAt: '2026-10-19 09:30',
  },
  {
    id: 'ipr-2',
    iprNumber: 'LGT-IPR-2026-002',
    projectId: 'proj-3',
    projectCode: 'LGT-CIV-2026-009',
    poLineItemId: 'pli-proj-3-1',
    poLineItemTitle: 'Pit Excavation & Shoring',
    milestoneId: 'ms-proj-3-1',
    milestoneTitle: 'Pit Excavation & Shoring',
    department: 'Civil Construction',
    responsiblePerson: 'Naresh G.',
    category: 'Services',
    description: 'Ultrasonic Rebar Testing & Concrete Cube Lab Compression Service',
    qty: 1,
    uom: 'Lot',
    estimatedRate: 48000,
    estimatedTotal: 48000,
    requiredDate: '2026-11-02',
    preferredVendor: 'TUV Rheinland India Pvt. Ltd.',
    justification: 'Mandatory client witness lab certification for M35 foundation pour.',
    approvalRule: {
      requiredApproverRole: 'Project Manager',
      reason: 'Within ₹1,00,000 PM limit & under 80% line-item threshold',
    },
    status: 'Paid',
    approvedBy: 'Naresh G. (Project Manager)',
    approvedAt: '2026-10-21 15:40',
    procurementRecord: {
      vendorName: 'TUV Rheinland India Pvt. Ltd.',
      vendorGstin: '29AAACT4491E1Z5',
      purchaseInvoiceNumber: 'TUV/BLR/26/4021',
      invoiceDate: '2026-10-22',
      actualCost: 40000,
      taxAmount: 7200,
      totalInvoiceAmount: 47200,
      recordedBy: 'Gopal Iyer (Procurement)',
      recordedAt: '2026-10-23 10:15',
    },
    paymentRecord: {
      paidBy: 'Meera Deshmukh (Finance Lead)',
      verifiedBy: 'Meera Deshmukh (Finance Lead)',
      paymentDate: '2026-10-25',
      transactionRef: 'UTR/HDFC/261025/77219',
      paymentMode: 'NEFT',
      paidAmount: 47200,
      remarks: 'Verified against test report & cleared.',
    },
    createdBy: 'Sunil Gowda',
    createdAt: '2026-10-21 10:10',
  },
  {
    id: 'ipr-3',
    iprNumber: 'LGT-IPR-2026-003',
    projectId: 'proj-4',
    projectCode: 'LGT-MCH-2026-077',
    poLineItemId: 'pli-proj-4-2',
    poLineItemTitle: '5-Axis Roughing & Finishing',
    milestoneId: 'ms-proj-4-2',
    milestoneTitle: '5-Axis Roughing & Finishing',
    department: 'Machine Shop',
    responsiblePerson: 'Deepak Varma',
    category: 'Consumables',
    description: 'Synthetic CNC Coolant Concentrate & Ceramic End Mill Inserts',
    qty: 4,
    uom: 'Sets',
    estimatedRate: 21000,
    estimatedTotal: 84000,
    requiredDate: '2026-10-30',
    preferredVendor: 'Sandvik Coromant Cutting Tools India',
    justification: 'Required for continuous 5-axis finishing of Inconel test impellers.',
    thresholdBreachJustification: 'Project utilization crossed 80% due to spindle calibration overhead.',
    budgetSnapshot: {
      projectUtilPct: 97.3,
      triggeredThresholdAlert: true,
      breachedLevels: ['Project "LGT-MCH-2026-077" (101.1% > 100%)'],
    },
    approvalRule: {
      requiredApproverRole: 'Director',
      reason: 'Triggers 80%/100% project budget threshold alert',
      approvalId: 'appr-ipr-init-3',
    },
    status: 'Pending Approval',
    createdBy: 'Deepak Varma',
    createdAt: '2026-10-26 11:00',
  },
];
