import { metric } from '@vercel/functions';
import { ensureAppSchema, getPool } from '../../server/db.js';
import {
  AuthenticatedStaffUser,
  buildAvatarInitials,
  getSafeClientIp,
  jsonResponse,
  logAuditEvent,
  normalizeDivision,
  normalizeRole,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from '../../server/security.js';
import {
  createCleanWorkspaceSnapshot,
  PRODUCTION_EINVOICE_CONFIG,
  PUBLIC_MACHINE_CATALOG,
  type WorkspaceSnapshot,
} from '../../server/workspaceDefaults.js';

function inferVerticalFromCode(code?: string): string | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  if (upper.startsWith('LGT-CIV-')) return 'Civil Construction';
  if (upper.startsWith('LGT-FAB-')) return 'Fabrication';
  if (upper.startsWith('LGT-MCH-')) return 'Machine Shop';
  if (upper.startsWith('LGT-REP-')) return 'Machine Repair & Selling';
  return undefined;
}

function buildProjectVerticalMap(projects: any[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of projects || []) {
    if (p?.code && p?.vertical) map.set(p.code, p.vertical);
    if (p?.id && p?.vertical) map.set(p.id, p.vertical);
  }
  return map;
}

function itemBelongsToDivision(
  item: any,
  division: string,
  projectVerticals: Map<string, string>
): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.vertical) return item.vertical === division;
  if (item.metadata?.vertical) return item.metadata.vertical === division;
  if (item.projectCode && projectVerticals.has(item.projectCode)) {
    return projectVerticals.get(item.projectCode) === division;
  }
  if (item.projectId && projectVerticals.has(item.projectId)) {
    return projectVerticals.get(item.projectId) === division;
  }
  if (item.metadata?.projectCode && projectVerticals.has(item.metadata.projectCode)) {
    return projectVerticals.get(item.metadata.projectCode) === division;
  }
  const inferred = inferVerticalFromCode(
    item.projectCode || item.code || item.metadata?.projectCode
  );
  if (inferred) return inferred === division;
  if (typeof item.department === 'string' && item.department.includes(division)) {
    return true;
  }
  return false;
}

function mergeArrayById<T extends { id?: string }>(
  existing: T[] = [],
  incoming: T[] | undefined,
  deletedSet?: Set<string>
): T[] {
  if (!Array.isArray(incoming)) return existing;
  const existingMap = new Map<string, T>();
  for (const item of existing) {
    if (item && typeof item === 'object' && item.id) {
      if (!deletedSet?.has(item.id)) {
        existingMap.set(item.id, item);
      }
    }
  }
  const seenIds = new Set<string>();
  const result: T[] = [];
  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    if (item.id) {
      seenIds.add(item.id);
    }
    result.push(item);
  }
  for (const oldItem of existing) {
    if (!oldItem || typeof oldItem !== 'object') continue;
    if (oldItem.id) {
      if (!seenIds.has(oldItem.id) && !deletedSet?.has(oldItem.id)) {
        result.push(oldItem);
      }
    }
  }
  return result;
}

function canUserAuthorizeApprovalOnServer(
  user: AuthenticatedStaffUser,
  appr: any
): boolean {
  if (user.role === 'Director') return true;
  if (appr?.requester && appr.requester === user.name) return false;
  if (appr?.metadata?.requesterName && appr.metadata.requesterName === user.name) return false;
  if (user.role === 'Project Manager') {
    if (appr?.type === 'Internal Purchase Request (IPR)') {
      return appr?.metadata?.requiredApproverRole !== 'Director';
    }
    return appr?.type === 'Material Allocation' || appr?.type === 'Project Purchase Request';
  }
  return false;
}

function enforceEntityGovernance(
  current: WorkspaceSnapshot,
  candidate: WorkspaceSnapshot,
  user: AuthenticatedStaffUser,
  auditEvents: Array<{ action: string; details: Record<string, unknown> }>
): WorkspaceSnapshot {
  const result = { ...candidate };

  // 1. Protect Approvals from unauthorized status changes or self-approval
  const existingApprovalsMap = new Map<string, any>();
  for (const a of current.approvals || []) {
    if (a?.id) existingApprovalsMap.set(a.id, a);
  }
  result.approvals = (result.approvals || []).map((incomingAppr: any) => {
    const prev = incomingAppr?.id ? existingApprovalsMap.get(incomingAppr.id) : undefined;
    if (!prev) {
      if (
        incomingAppr?.status &&
        incomingAppr.status !== 'Pending' &&
        !canUserAuthorizeApprovalOnServer(user, incomingAppr)
      ) {
        auditEvents.push({
          action: 'unauthorized_approval_blocked',
          details: { approvalId: incomingAppr?.id, type: incomingAppr?.type },
        });
        return { ...incomingAppr, status: 'Pending', reviewedBy: undefined, reviewComment: undefined };
      }
      return incomingAppr;
    }
    if (prev.status !== incomingAppr.status && (incomingAppr.status === 'Approved' || incomingAppr.status === 'Rejected')) {
      if (!canUserAuthorizeApprovalOnServer(user, incomingAppr)) {
        auditEvents.push({
          action: 'unauthorized_approval_blocked',
          details: { approvalId: incomingAppr.id, type: incomingAppr.type, attemptedStatus: incomingAppr.status },
        });
        return prev;
      }
      auditEvents.push({
        action: 'approval_resolved',
        details: {
          approvalId: incomingAppr.id,
          type: incomingAppr.type,
          decision: incomingAppr.status,
          projectCode: incomingAppr.projectCode || incomingAppr.metadata?.projectCode || null,
          amount: incomingAppr.amount || 0,
        },
      });
    }
    return incomingAppr;
  });

  // 2. Protect Quotations: only Director can mark a quotation Approved or skip costing approval
  const existingQuotesMap = new Map<string, any>();
  for (const q of current.quotations || []) {
    if (q?.id) existingQuotesMap.set(q.id, q);
  }
  const marginFloor = Number(current.systemSettings?.marginFloor ?? 20);
  const maxDiscount = Number(current.systemSettings?.maxDiscountWithoutApproval ?? 10);

  result.quotations = (result.quotations || []).map((incomingQ: any) => {
    const prev = incomingQ?.id ? existingQuotesMap.get(incomingQ.id) : undefined;
    const isLowMargin = Number(incomingQ?.grossMarginPercent ?? 100) < marginFloor;
    const isHighDiscount = Number(incomingQ?.discountPercent ?? 0) > maxDiscount;
    const needsDirectorCheck = isLowMargin || isHighDiscount || incomingQ?.costingVerified === false;

    if (user.role !== 'Director') {
      if (incomingQ?.status === 'Approved' && prev?.status !== 'Approved') {
        auditEvents.push({
          action: 'unauthorized_quote_approval_blocked',
          details: { quotationId: incomingQ.id, quotationNumber: incomingQ.quotationNumber },
        });
        return { ...(prev || incomingQ), status: prev?.status || 'Pending Approval' };
      }
      if (needsDirectorCheck && incomingQ?.status === 'Sent' && prev?.status !== 'Approved' && prev?.status !== 'Sent') {
        return { ...incomingQ, status: 'Pending Approval', costingVerified: false };
      }
    } else if (prev && prev.status !== 'Approved' && incomingQ?.status === 'Approved') {
      auditEvents.push({
        action: 'quotation_approved',
        details: { quotationId: incomingQ.id, quotationNumber: incomingQ.quotationNumber },
      });
    }
    return incomingQ;
  });

  // 3. Protect Project Budgets & Incentive Disbursements from non-Director increases/overrides
  if (user.role !== 'Director') {
    const existingProjMap = new Map<string, any>();
    for (const p of current.projects || []) {
      if (p?.id) existingProjMap.set(p.id, p);
    }
    const approvedCapIncreaseProjects = new Set<string>();
    for (const a of result.approvals || []) {
      if (
        a?.status === 'Approved' &&
        (a.type === 'Budget Cap Increase Request' || a.type === 'Budget Overrun Lock' || a.type === 'Project Plan Approval')
      ) {
        if (a.projectCode) approvedCapIncreaseProjects.add(a.projectCode);
        if (a.metadata?.projectCode) approvedCapIncreaseProjects.add(a.metadata.projectCode);
      }
    }
    result.projects = (result.projects || []).map((incomingP: any) => {
      const prev = incomingP?.id ? existingProjMap.get(incomingP.id) : undefined;
      if (!prev) return incomingP;
      const guarded = { ...incomingP };
      if (
        Number(guarded.budgetApproved || 0) > Number(prev.budgetApproved || 0) &&
        !approvedCapIncreaseProjects.has(guarded.code)
      ) {
        auditEvents.push({
          action: 'unauthorized_budget_increase_blocked',
          details: { projectCode: guarded.code, prevBudget: prev.budgetApproved, attempted: guarded.budgetApproved },
        });
        guarded.budgetApproved = prev.budgetApproved;
        guarded.expenseLimit = prev.expenseLimit;
      }
      if (guarded.incentiveStatus === 'Director Approved' && prev.incentiveStatus !== 'Director Approved') {
        guarded.incentiveStatus = prev.incentiveStatus;
      }
      if (guarded.status === 'Closed' && prev.status !== 'Closed' && !['Director', 'Project Manager'].includes(user.role)) {
        guarded.status = prev.status;
      }
      return guarded;
    });
  } else {
    const existingProjMap = new Map<string, any>();
    for (const p of current.projects || []) {
      if (p?.id) existingProjMap.set(p.id, p);
    }
    for (const incomingP of result.projects || []) {
      const prev = incomingP?.id ? existingProjMap.get(incomingP.id) : undefined;
      if (prev && Number(incomingP.budgetApproved || 0) !== Number(prev.budgetApproved || 0)) {
        auditEvents.push({
          action: 'project_budget_updated',
          details: {
            projectCode: incomingP.code,
            prevBudget: prev.budgetApproved,
            newBudget: incomingP.budgetApproved,
          },
        });
      }
      if (prev && incomingP.status === 'Closed' && prev.status !== 'Closed') {
        auditEvents.push({
          action: 'project_closed',
          details: { projectCode: incomingP.code },
        });
      }
    }
  }

  return result;
}

export function filterSnapshotForUser(
  snapshot: WorkspaceSnapshot,
  user: AuthenticatedStaffUser
): WorkspaceSnapshot {
  const base = {
    ...createCleanWorkspaceSnapshot(),
    ...snapshot,
    machineCatalog:
      snapshot.machineCatalog && snapshot.machineCatalog.length > 0
        ? snapshot.machineCatalog
        : PUBLIC_MACHINE_CATALOG,
  };

  // Strip E-Invoice API secrets for roles outside Director / Finance Lead
  if (!['Director', 'Finance Lead'].includes(user.role)) {
    base.einvoiceConfig = {
      ...PRODUCTION_EINVOICE_CONFIG,
      gstin: base.systemSettings?.companyGstin || PRODUCTION_EINVOICE_CONFIG.gstin,
      plantAddress: base.systemSettings?.companyAddress || PRODUCTION_EINVOICE_CONFIG.plantAddress,
    };
  }

  if (user.role === 'Director' || user.assignedBusiness === 'ALL') {
    return base;
  }

  const div = user.assignedBusiness;
  const projectMap = buildProjectVerticalMap(base.projects);
  const keepDiv = (arr: any[]) =>
    (arr || []).filter((item) => itemBelongsToDivision(item, div, projectMap));

  return {
    ...base,
    leads: keepDiv(base.leads),
    quotations: keepDiv(base.quotations),
    projects: keepDiv(base.projects),
    customerPOs: keepDiv(base.customerPOs),
    purchaseOrders: keepDiv(base.purchaseOrders),
    purchaseRequests: keepDiv(base.purchaseRequests),
    materialRequisitions: keepDiv(base.materialRequisitions),
    expenses: keepDiv(base.expenses),
    iprs: keepDiv(base.iprs),
    invoices: keepDiv(base.invoices),
    approvals: keepDiv(base.approvals),
    kanbanTasks: keepDiv(base.kanbanTasks),
    changeOrders: keepDiv(base.changeOrders),
    vaultDocs: keepDiv(base.vaultDocs),
    projectNotes: keepDiv(base.projectNotes),
    materialAllocations: keepDiv(base.materialAllocations),
    standardizedPurchases: keepDiv(base.standardizedPurchases),
    costSavingIncentiveRecords: keepDiv(base.costSavingIncentiveRecords),
    ewayBills: keepDiv(base.ewayBills),
    threeWayMatches: keepDiv(base.threeWayMatches),
    supplierQuotes: keepDiv(base.supplierQuotes || []),
    notifications: (base.notifications || []).filter((n) => {
      if (n?.recipientRole === 'Director') return false;
      const resolved = n?.metadata?.vertical || inferVerticalFromCode(n?.metadata?.projectCode);
      return !resolved || resolved === div;
    }),
  };
}

function mergeScopedArray(
  existing: any[],
  incoming: any[],
  division: string,
  projectMap: Map<string, string>,
  deletedSet?: Set<string>,
  autoTagVertical = false
): any[] {
  const preservedOtherDivisions = (existing || []).filter(
    (item) => !itemBelongsToDivision(item, division, projectMap) && !(item?.id && deletedSet?.has(item.id))
  );
  const existingMap = new Map<string, any>();
  for (const item of existing || []) {
    if (item?.id) existingMap.set(item.id, item);
  }

  const seenScopedIds = new Set<string>();
  const scopedIncoming: any[] = [];
  for (const rawItem of incoming || []) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    let item = rawItem;
    const belongs = itemBelongsToDivision(item, division, projectMap);
    // Reject attempts by scoped users to inject items explicitly assigned to a different vertical
    if (!belongs && item.vertical && item.vertical !== division) {
      continue;
    }
    if (!belongs && autoTagVertical && !item.vertical) {
      item = { ...item, vertical: division };
    }
    if (itemBelongsToDivision(item, division, projectMap)) {
      if (item.id) seenScopedIds.add(item.id);
      scopedIncoming.push(item);
    }
  }

  return [...scopedIncoming, ...preservedOtherDivisions];
}

function mergeNotificationsForScopedUser(
  existing: any[] = [],
  incoming: any[] | undefined,
  division: string
): any[] {
  if (!Array.isArray(incoming)) return existing;
  const incomingById = new Map<string, any>();
  const additions: any[] = [];
  for (const n of incoming) {
    if (!n || typeof n !== 'object') continue;
    if (n.id) incomingById.set(n.id, n);
  }

  const existingIds = new Set<string>();
  const merged = existing.map((oldN: any) => {
    if (!oldN || typeof oldN !== 'object') return oldN;
    if (oldN.id) existingIds.add(oldN.id);
    // Never let a division-scoped client delete or alter Director-only or other-division alerts
    if (oldN.recipientRole === 'Director') return oldN;
    const resolved = oldN.metadata?.vertical || inferVerticalFromCode(oldN.metadata?.projectCode);
    if (resolved && resolved !== division) return oldN;
    const updated = oldN.id ? incomingById.get(oldN.id) : undefined;
    return updated ? { ...oldN, ...updated } : oldN;
  });

  for (const n of incoming) {
    if (n?.id && !existingIds.has(n.id)) {
      additions.push(n);
    }
  }
  return [...additions, ...merged];
}

export function mergeWorkspaceChanges(
  existing: WorkspaceSnapshot,
  incoming: Partial<WorkspaceSnapshot>,
  user: AuthenticatedStaffUser,
  options?: {
    mode?: 'sync' | 'restore';
    deletedIds?: Record<string, string[]>;
    auditEvents?: Array<{ action: string; details: Record<string, unknown> }>;
  }
): WorkspaceSnapshot {
  const current = {
    ...createCleanWorkspaceSnapshot(),
    ...existing,
  };
  const auditEvents = options?.auditEvents || [];
  const mode = options?.mode || 'sync';
  const delMap = options?.deletedIds || {};
  const delSet = (key: string) => new Set(Array.isArray(delMap[key]) ? delMap[key] : []);

  // Full restore path (Director verified by caller)
  if (mode === 'restore' && user.role === 'Director') {
    return {
      ...createCleanWorkspaceSnapshot(),
      ...incoming,
      machineCatalog:
        incoming.machineCatalog && incoming.machineCatalog.length > 0
          ? incoming.machineCatalog
          : current.machineCatalog,
    };
  }

  if (user.role === 'Director' || user.assignedBusiness === 'ALL') {
    const merged: WorkspaceSnapshot = {
      ...current,
      leads: mergeArrayById(current.leads, incoming.leads, delSet('leads')),
      quotations: mergeArrayById(current.quotations, incoming.quotations, delSet('quotations')),
      projects: mergeArrayById(current.projects, incoming.projects, delSet('projects')),
      customerPOs: mergeArrayById(current.customerPOs, incoming.customerPOs, delSet('customerPOs')),
      purchaseOrders: mergeArrayById(current.purchaseOrders, incoming.purchaseOrders, delSet('purchaseOrders')),
      purchaseRequests: mergeArrayById(current.purchaseRequests, incoming.purchaseRequests, delSet('purchaseRequests')),
      materialRequisitions: mergeArrayById(current.materialRequisitions, incoming.materialRequisitions, delSet('materialRequisitions')),
      expenses: mergeArrayById(current.expenses, incoming.expenses, delSet('expenses')),
      iprs: mergeArrayById(current.iprs, incoming.iprs, delSet('iprs')),
      invoices: mergeArrayById(current.invoices, incoming.invoices, delSet('invoices')),
      approvals: mergeArrayById(current.approvals, incoming.approvals, delSet('approvals')),
      kanbanTasks: mergeArrayById(current.kanbanTasks, incoming.kanbanTasks, delSet('kanbanTasks')),
      changeOrders: mergeArrayById(current.changeOrders, incoming.changeOrders, delSet('changeOrders')),
      vaultDocs: mergeArrayById(current.vaultDocs, incoming.vaultDocs, delSet('vaultDocs')),
      projectNotes: mergeArrayById(current.projectNotes, incoming.projectNotes, delSet('projectNotes')),
      materialAllocations: mergeArrayById(current.materialAllocations, incoming.materialAllocations, delSet('materialAllocations')),
      standardizedPurchases: mergeArrayById(current.standardizedPurchases, incoming.standardizedPurchases, delSet('standardizedPurchases')),
      costSavingIncentiveRecords: mergeArrayById(current.costSavingIncentiveRecords, incoming.costSavingIncentiveRecords, delSet('costSavingIncentiveRecords')),
      ewayBills: mergeArrayById(current.ewayBills, incoming.ewayBills, delSet('ewayBills')),
      threeWayMatches: mergeArrayById(current.threeWayMatches, incoming.threeWayMatches, delSet('threeWayMatches')),
      inventory: mergeArrayById(current.inventory, incoming.inventory, delSet('inventory')),
      stockMovements: mergeArrayById(current.stockMovements, incoming.stockMovements, delSet('stockMovements')),
      grns: mergeArrayById(current.grns, incoming.grns, delSet('grns')),
      customers: mergeArrayById(current.customers, incoming.customers, delSet('customers')),
      suppliers: mergeArrayById(current.suppliers, incoming.suppliers, delSet('suppliers')),
      notifications: mergeArrayById(current.notifications, incoming.notifications, delSet('notifications')),
      supplierQuotes: mergeArrayById(current.supplierQuotes || [], incoming.supplierQuotes || [], delSet('supplierQuotes')),
      verticalStageTemplates: incoming.verticalStageTemplates ?? current.verticalStageTemplates,
      machineCatalog:
        incoming.machineCatalog && incoming.machineCatalog.length > 0
          ? incoming.machineCatalog
          : current.machineCatalog,
      systemSettings: current.systemSettings,
      kickoffGateGroups: current.kickoffGateGroups,
      defaultIncentivePercentage: current.defaultIncentivePercentage,
      einvoiceConfig: current.einvoiceConfig,
    };

    // Only Director can modify financial governance thresholds, incentive rate, and kickoff gates.
    // Admin can update non-financial company profile, document wording & numbering formats.
    if (user.role === 'Director') {
      if (incoming.systemSettings) {
        merged.systemSettings = { ...current.systemSettings, ...incoming.systemSettings };
        auditEvents.push({ action: 'governance_settings_updated', details: { by: user.email } });
      }
      if (incoming.kickoffGateGroups) merged.kickoffGateGroups = incoming.kickoffGateGroups;
      if (incoming.defaultIncentivePercentage !== undefined) {
        merged.defaultIncentivePercentage = incoming.defaultIncentivePercentage;
      }
    } else if (user.role === 'Admin' && incoming.systemSettings) {
      merged.systemSettings = {
        ...current.systemSettings,
        ...incoming.systemSettings,
        // Preserve Director-only financial governance thresholds
        marginFloor: current.systemSettings.marginFloor,
        maxDiscountWithoutApproval: current.systemSettings.maxDiscountWithoutApproval,
        budgetWarningThreshold: current.systemSettings.budgetWarningThreshold,
        budgetLockThreshold: current.systemSettings.budgetLockThreshold,
        pmIprApprovalLimit: current.systemSettings.pmIprApprovalLimit,
      };
      auditEvents.push({ action: 'system_profile_updated', details: { by: user.email } });
    }

    if (['Director', 'Finance Lead'].includes(user.role) && incoming.einvoiceConfig) {
      merged.einvoiceConfig = { ...current.einvoiceConfig, ...incoming.einvoiceConfig };
    }

    return enforceEntityGovernance(current, merged, user, auditEvents);
  }

  // Division-scoped employees only merge records within their own division and never wipe global or other-division data
  const div = user.assignedBusiness;
  const combinedProjectMap = buildProjectVerticalMap([
    ...(current.projects || []),
    ...(incoming.projects || []),
  ]);

  const scopedCandidate: WorkspaceSnapshot = {
    ...current,
    leads: incoming.leads
      ? mergeScopedArray(current.leads, incoming.leads, div, combinedProjectMap, delSet('leads'), true)
      : current.leads,
    quotations: incoming.quotations
      ? mergeScopedArray(current.quotations, incoming.quotations, div, combinedProjectMap, delSet('quotations'), true)
      : current.quotations,
    projects: incoming.projects
      ? mergeScopedArray(current.projects, incoming.projects, div, combinedProjectMap, delSet('projects'), true)
      : current.projects,
    customerPOs: incoming.customerPOs
      ? mergeScopedArray(current.customerPOs, incoming.customerPOs, div, combinedProjectMap, delSet('customerPOs'), true)
      : current.customerPOs,
    purchaseOrders: incoming.purchaseOrders
      ? mergeScopedArray(current.purchaseOrders, incoming.purchaseOrders, div, combinedProjectMap, delSet('purchaseOrders'), false)
      : current.purchaseOrders,
    purchaseRequests: incoming.purchaseRequests
      ? mergeScopedArray(current.purchaseRequests, incoming.purchaseRequests, div, combinedProjectMap, delSet('purchaseRequests'), false)
      : current.purchaseRequests,
    materialRequisitions: incoming.materialRequisitions
      ? mergeScopedArray(current.materialRequisitions, incoming.materialRequisitions, div, combinedProjectMap, delSet('materialRequisitions'), false)
      : current.materialRequisitions,
    expenses: incoming.expenses
      ? mergeScopedArray(current.expenses, incoming.expenses, div, combinedProjectMap, delSet('expenses'), false)
      : current.expenses,
    iprs: incoming.iprs
      ? mergeScopedArray(current.iprs, incoming.iprs, div, combinedProjectMap, delSet('iprs'), false)
      : current.iprs,
    invoices: incoming.invoices
      ? mergeScopedArray(current.invoices, incoming.invoices, div, combinedProjectMap, delSet('invoices'), false)
      : current.invoices,
    approvals: incoming.approvals
      ? mergeScopedArray(current.approvals, incoming.approvals, div, combinedProjectMap, delSet('approvals'), false)
      : current.approvals,
    kanbanTasks: incoming.kanbanTasks
      ? mergeScopedArray(current.kanbanTasks, incoming.kanbanTasks, div, combinedProjectMap, delSet('kanbanTasks'), false)
      : current.kanbanTasks,
    changeOrders: incoming.changeOrders
      ? mergeScopedArray(current.changeOrders, incoming.changeOrders, div, combinedProjectMap, delSet('changeOrders'), false)
      : current.changeOrders,
    vaultDocs: incoming.vaultDocs
      ? mergeScopedArray(current.vaultDocs, incoming.vaultDocs, div, combinedProjectMap, delSet('vaultDocs'), false)
      : current.vaultDocs,
    projectNotes: incoming.projectNotes
      ? mergeScopedArray(current.projectNotes, incoming.projectNotes, div, combinedProjectMap, delSet('projectNotes'), false)
      : current.projectNotes,
    materialAllocations: incoming.materialAllocations
      ? mergeScopedArray(current.materialAllocations, incoming.materialAllocations, div, combinedProjectMap, delSet('materialAllocations'), false)
      : current.materialAllocations,
    standardizedPurchases: incoming.standardizedPurchases
      ? mergeScopedArray(current.standardizedPurchases, incoming.standardizedPurchases, div, combinedProjectMap, delSet('standardizedPurchases'), false)
      : current.standardizedPurchases,
    costSavingIncentiveRecords: incoming.costSavingIncentiveRecords
      ? mergeScopedArray(current.costSavingIncentiveRecords, incoming.costSavingIncentiveRecords, div, combinedProjectMap, delSet('costSavingIncentiveRecords'), false)
      : current.costSavingIncentiveRecords,
    ewayBills: incoming.ewayBills
      ? mergeScopedArray(current.ewayBills, incoming.ewayBills, div, combinedProjectMap, delSet('ewayBills'), false)
      : current.ewayBills,
    threeWayMatches: incoming.threeWayMatches
      ? mergeScopedArray(current.threeWayMatches, incoming.threeWayMatches, div, combinedProjectMap, delSet('threeWayMatches'), false)
      : current.threeWayMatches,
    inventory: mergeArrayById(current.inventory, incoming.inventory, delSet('inventory')),
    stockMovements: mergeArrayById(current.stockMovements, incoming.stockMovements, delSet('stockMovements')),
    grns: mergeArrayById(current.grns, incoming.grns, delSet('grns')),
    customers: mergeArrayById(current.customers, incoming.customers, delSet('customers')),
    suppliers: mergeArrayById(current.suppliers, incoming.suppliers, delSet('suppliers')),
    supplierQuotes: incoming.supplierQuotes
      ? mergeScopedArray(current.supplierQuotes || [], incoming.supplierQuotes, div, combinedProjectMap, delSet('supplierQuotes'), true)
      : (current.supplierQuotes || []),
    notifications: mergeNotificationsForScopedUser(current.notifications, incoming.notifications, div),
  };

  return enforceEntityGovernance(current, scopedCandidate, user, auditEvents);
}

async function fetchSafeStaffDirectory() {
  const { rows } = await getPool().query<{
    id: string;
    name: string;
    email: string;
    role: string;
    assignedBusiness: string;
    designation: string;
    avatar: string;
  }>(
    `SELECT id, name, email, role, "assignedBusiness", designation, avatar
     FROM "user"
     WHERE "isActive" = TRUE
     ORDER BY "createdAt" ASC`
  );
  return rows.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: normalizeRole(u.role),
    assignedBusiness: normalizeDivision(u.assignedBusiness),
    designation: u.designation || 'Operations Staff',
    avatar: u.avatar || buildAvatarInitials(u.name),
  }));
}

async function handleGet(request: Request): Promise<Response> {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const sessionCheck = await requireStaffSession(request);
    if ('errorResponse' in sessionCheck) {
      outcome = 'unauthorized';
      return sessionCheck.errorResponse;
    }

    await ensureAppSchema();
    const pool = getPool();

    let [rowRes, directory] = await Promise.all([
      pool.query<{
        data: WorkspaceSnapshot;
        version: number;
        updated_at: string;
        updated_by: string | null;
      }>(`SELECT data, version, updated_at, updated_by FROM erp_workspace_state WHERE id = 'main'`),
      fetchSafeStaffDirectory(),
    ]);

    if (!rowRes.rows[0]) {
      const clean = createCleanWorkspaceSnapshot();
      await pool.query(
        `INSERT INTO erp_workspace_state (id, data, version, updated_by)
         VALUES ('main', $1::jsonb, 1, $2)
         ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(clean), sessionCheck.user.email]
      );
      rowRes = await pool.query(
        `SELECT data, version, updated_at, updated_by FROM erp_workspace_state WHERE id = 'main'`
      );
    }

    const row = rowRes.rows[0];

    return jsonResponse({
      version: row.version,
      updatedAt: row.updated_at,
      updatedBy: row.updated_by,
      state: filterSnapshotForUser(row.data, sessionCheck.user),
      directory,
    });
  } catch (err) {
    outcome = 'error';
    console.error('[Workspace GET] Failed:', err);
    return jsonResponse({ error: 'Unable to load workspace state' }, 500);
  } finally {
    metric('workspace.loaded', 1, { outcome });
    metric('workspace.load_duration_ms', performance.now() - startedAt, { outcome });
  }
}

async function handlePut(request: Request): Promise<Response> {
  const startedAt = performance.now();
  let outcome = 'success';

  try {
    const originError = verifySameOriginMutation(request);
    if (originError) {
      outcome = 'rejected';
      return originError;
    }

    const sessionCheck = await requireStaffSession(request);
    if ('errorResponse' in sessionCheck) {
      outcome = 'unauthorized';
      return sessionCheck.errorResponse;
    }

    const body = await readJsonBody<{
      state?: Partial<WorkspaceSnapshot>;
      baseVersion?: number;
      strictVersion?: boolean;
      mode?: 'sync' | 'restore';
      deletedIds?: Record<string, string[]>;
    }>(request);

    if (!body) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    if (!body?.state || typeof body.state !== 'object' || Array.isArray(body.state)) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Missing workspace state payload' }, 400);
    }

    const mode = body.mode === 'restore' ? 'restore' : 'sync';
    if (mode === 'restore') {
      if (sessionCheck.user.role !== 'Director') {
        outcome = 'forbidden';
        return jsonResponse(
          { error: 'Only the Managing Director can restore full workspace backups' },
          403
        );
      }
      const requiredArrays = ['leads', 'quotations', 'projects', 'invoices', 'customers', 'suppliers'];
      const hasValidSchema = requiredArrays.every((k) =>
        Array.isArray((body.state as Record<string, unknown>)[k])
      );
      if (!hasValidSchema) {
        outcome = 'invalid';
        return jsonResponse(
          { error: 'Invalid backup schema: expected core ERP record collections.' },
          400
        );
      }
    }

    await ensureAppSchema();
    const pool = getPool();
    const client = await pool.connect();

    let nextVersion = 1;
    let conflictVersion: number | null = null;
    const auditEvents: Array<{ action: string; details: Record<string, unknown> }> = [];

    try {
      await client.query('BEGIN');
      const existingRes = await client.query<{
        data: WorkspaceSnapshot;
        version: number;
      }>(`SELECT data, version FROM erp_workspace_state WHERE id = 'main' FOR UPDATE`);

      const currentVersion = existingRes.rows[0]?.version || 0;
      const currentSnapshot = existingRes.rows[0]?.data || createCleanWorkspaceSnapshot();

      if (
        (mode === 'restore' || body.strictVersion) &&
        typeof body.baseVersion === 'number' &&
        body.baseVersion > 0 &&
        currentVersion > 0 &&
        currentVersion !== body.baseVersion
      ) {
        conflictVersion = currentVersion;
        await client.query('ROLLBACK');
      } else {
        nextVersion = currentVersion + 1;
        const merged = mergeWorkspaceChanges(currentSnapshot, body.state, sessionCheck.user, {
          mode,
          deletedIds: body.deletedIds,
          auditEvents,
        });

        await client.query(
          `INSERT INTO erp_workspace_state (id, data, version, updated_by, updated_at)
           VALUES ('main', $1::jsonb, $2, $3, NOW())
           ON CONFLICT (id)
           DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
          [JSON.stringify(merged), nextVersion, sessionCheck.user.email]
        );

        await client.query('COMMIT');
      }
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
    }

    if (conflictVersion !== null) {
      outcome = 'conflict';
      return jsonResponse(
        {
          error: `Workspace was updated by another user (server version ${conflictVersion}). Please reload the latest workspace state first.`,
          version: conflictVersion,
          conflict: true,
        },
        409
      );
    }

    if (mode === 'restore') {
      auditEvents.push({
        action: 'workspace_backup_restored',
        details: { version: nextVersion },
      });
    }

    const clientIp = getSafeClientIp(request);
    for (const evt of auditEvents.slice(0, 10)) {
      await logAuditEvent({
        actorId: sessionCheck.user.id,
        actorEmail: sessionCheck.user.email,
        actorRole: sessionCheck.user.role,
        action: evt.action,
        details: evt.details,
        ipAddress: clientIp,
      });
    }

    return jsonResponse({
      ok: true,
      version: nextVersion,
      updatedBy: sessionCheck.user.email,
    });
  } catch (err) {
    outcome = 'error';
    console.error('[Workspace PUT] Failed:', err);
    return jsonResponse({ error: 'Unable to save workspace state' }, 500);
  } finally {
    metric('workspace.saved', 1, { outcome });
    metric('workspace.save_duration_ms', performance.now() - startedAt, { outcome });
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'GET') return handleGet(request);
    if (request.method === 'PUT') return handlePut(request);
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'GET, PUT' },
    });
  },
};
