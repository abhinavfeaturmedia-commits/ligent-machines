import { metric } from '@vercel/functions';
import { ensureAppSchema, getPool } from '../../server/db.ts';
import {
  AuthenticatedStaffUser,
  buildAvatarInitials,
  jsonResponse,
  normalizeDivision,
  normalizeRole,
  readJsonBody,
  requireStaffSession,
  verifySameOriginMutation,
} from '../../server/security.ts';
import {
  createCleanWorkspaceSnapshot,
  PRODUCTION_EINVOICE_CONFIG,
  PUBLIC_MACHINE_CATALOG,
  type WorkspaceSnapshot,
} from '../../server/workspaceDefaults.ts';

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

function filterSnapshotForUser(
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

  // Strip E-Invoice API secrets for roles outside Finance/Director/Admin
  if (!['Director', 'Admin', 'Finance Lead'].includes(user.role)) {
    base.einvoiceConfig = {
      ...PRODUCTION_EINVOICE_CONFIG,
      gstin: base.systemSettings?.companyGstin || PRODUCTION_EINVOICE_CONFIG.gstin,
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
  projectMap: Map<string, string>
): any[] {
  const preservedOtherDivisions = (existing || []).filter(
    (item) => !itemBelongsToDivision(item, division, projectMap)
  );
  const scopedIncoming = (incoming || []).filter(
    (item) => itemBelongsToDivision(item, division, projectMap) || !item?.vertical
  );
  return [...scopedIncoming, ...preservedOtherDivisions];
}

function mergeWorkspaceChanges(
  existing: WorkspaceSnapshot,
  incoming: Partial<WorkspaceSnapshot>,
  user: AuthenticatedStaffUser
): WorkspaceSnapshot {
  const current = {
    ...createCleanWorkspaceSnapshot(),
    ...existing,
  };

  if (user.role === 'Director' || user.assignedBusiness === 'ALL') {
    const merged: WorkspaceSnapshot = {
      ...current,
      ...incoming,
      machineCatalog:
        incoming.machineCatalog && incoming.machineCatalog.length > 0
          ? incoming.machineCatalog
          : current.machineCatalog,
    };

    // Only Director and Admin can update global governance & numbering settings
    if (!['Director', 'Admin'].includes(user.role)) {
      merged.systemSettings = current.systemSettings;
      merged.kickoffGateGroups = current.kickoffGateGroups;
      merged.defaultIncentivePercentage = current.defaultIncentivePercentage;
    }
    if (!['Director', 'Admin', 'Finance Lead'].includes(user.role)) {
      merged.einvoiceConfig = current.einvoiceConfig;
    }
    return merged;
  }

  // Division-scoped employees only merge records within their own division
  const div = user.assignedBusiness;
  const combinedProjectMap = buildProjectVerticalMap([
    ...(current.projects || []),
    ...(incoming.projects || []),
  ]);

  return {
    ...current,
    leads: incoming.leads
      ? mergeScopedArray(current.leads, incoming.leads, div, combinedProjectMap)
      : current.leads,
    quotations: incoming.quotations
      ? mergeScopedArray(current.quotations, incoming.quotations, div, combinedProjectMap)
      : current.quotations,
    projects: incoming.projects
      ? mergeScopedArray(current.projects, incoming.projects, div, combinedProjectMap)
      : current.projects,
    customerPOs: incoming.customerPOs
      ? mergeScopedArray(current.customerPOs, incoming.customerPOs, div, combinedProjectMap)
      : current.customerPOs,
    purchaseOrders: incoming.purchaseOrders
      ? mergeScopedArray(current.purchaseOrders, incoming.purchaseOrders, div, combinedProjectMap)
      : current.purchaseOrders,
    purchaseRequests: incoming.purchaseRequests
      ? mergeScopedArray(current.purchaseRequests, incoming.purchaseRequests, div, combinedProjectMap)
      : current.purchaseRequests,
    materialRequisitions: incoming.materialRequisitions
      ? mergeScopedArray(
          current.materialRequisitions,
          incoming.materialRequisitions,
          div,
          combinedProjectMap
        )
      : current.materialRequisitions,
    expenses: incoming.expenses
      ? mergeScopedArray(current.expenses, incoming.expenses, div, combinedProjectMap)
      : current.expenses,
    iprs: incoming.iprs
      ? mergeScopedArray(current.iprs, incoming.iprs, div, combinedProjectMap)
      : current.iprs,
    invoices: incoming.invoices
      ? mergeScopedArray(current.invoices, incoming.invoices, div, combinedProjectMap)
      : current.invoices,
    approvals: incoming.approvals
      ? mergeScopedArray(current.approvals, incoming.approvals, div, combinedProjectMap)
      : current.approvals,
    kanbanTasks: incoming.kanbanTasks
      ? mergeScopedArray(current.kanbanTasks, incoming.kanbanTasks, div, combinedProjectMap)
      : current.kanbanTasks,
    changeOrders: incoming.changeOrders
      ? mergeScopedArray(current.changeOrders, incoming.changeOrders, div, combinedProjectMap)
      : current.changeOrders,
    vaultDocs: incoming.vaultDocs
      ? mergeScopedArray(current.vaultDocs, incoming.vaultDocs, div, combinedProjectMap)
      : current.vaultDocs,
    projectNotes: incoming.projectNotes
      ? mergeScopedArray(current.projectNotes, incoming.projectNotes, div, combinedProjectMap)
      : current.projectNotes,
    materialAllocations: incoming.materialAllocations
      ? mergeScopedArray(
          current.materialAllocations,
          incoming.materialAllocations,
          div,
          combinedProjectMap
        )
      : current.materialAllocations,
    standardizedPurchases: incoming.standardizedPurchases
      ? mergeScopedArray(
          current.standardizedPurchases,
          incoming.standardizedPurchases,
          div,
          combinedProjectMap
        )
      : current.standardizedPurchases,
    costSavingIncentiveRecords: incoming.costSavingIncentiveRecords
      ? mergeScopedArray(
          current.costSavingIncentiveRecords,
          incoming.costSavingIncentiveRecords,
          div,
          combinedProjectMap
        )
      : current.costSavingIncentiveRecords,
    ewayBills: incoming.ewayBills
      ? mergeScopedArray(current.ewayBills, incoming.ewayBills, div, combinedProjectMap)
      : current.ewayBills,
    threeWayMatches: incoming.threeWayMatches
      ? mergeScopedArray(current.threeWayMatches, incoming.threeWayMatches, div, combinedProjectMap)
      : current.threeWayMatches,
    inventory: incoming.inventory ?? current.inventory,
    stockMovements: incoming.stockMovements ?? current.stockMovements,
    grns: incoming.grns ?? current.grns,
    customers: incoming.customers ?? current.customers,
    suppliers: incoming.suppliers ?? current.suppliers,
    notifications: incoming.notifications ?? current.notifications,
  };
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

    let rowRes = await pool.query<{
      data: WorkspaceSnapshot;
      version: number;
      updated_at: string;
      updated_by: string | null;
    }>(`SELECT data, version, updated_at, updated_by FROM erp_workspace_state WHERE id = 'main'`);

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
    const directory = await fetchSafeStaffDirectory();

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

    const body = await readJsonBody<{ state?: Partial<WorkspaceSnapshot> }>(request);
    if (!body) {
      outcome = 'invalid';
      return jsonResponse({ error: 'Invalid JSON request body' }, 400);
    }

    if (!body?.state || typeof body.state !== 'object') {
      outcome = 'invalid';
      return jsonResponse({ error: 'Missing workspace state payload' }, 400);
    }

    await ensureAppSchema();
    const pool = getPool();
    const client = await pool.connect();

    let nextVersion = 1;
    try {
      await client.query('BEGIN');
      const existingRes = await client.query<{
        data: WorkspaceSnapshot;
        version: number;
      }>(`SELECT data, version FROM erp_workspace_state WHERE id = 'main' FOR UPDATE`);

      const currentSnapshot = existingRes.rows[0]?.data || createCleanWorkspaceSnapshot();
      nextVersion = (existingRes.rows[0]?.version || 0) + 1;

      const merged = mergeWorkspaceChanges(
        currentSnapshot,
        body.state,
        sessionCheck.user
      );

      await client.query(
        `INSERT INTO erp_workspace_state (id, data, version, updated_by, updated_at)
         VALUES ('main', $1::jsonb, $2, $3, NOW())
         ON CONFLICT (id)
         DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [JSON.stringify(merged), nextVersion, sessionCheck.user.email]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    } finally {
      client.release();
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
