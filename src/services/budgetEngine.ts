import {
  BudgetLevelNode,
  InternalPurchaseRequest,
  MultiLevelBudgetSummary,
  Project,
  ProjectExpense,
  PurchaseOrder,
  SystemSettings,
} from '../types';

function buildNode(
  level: BudgetLevelNode['level'],
  key: string,
  label: string,
  allocated: number,
  actual: number,
  committed: number,
  warningThresholdPct: number,
  lockThresholdPct: number
): BudgetLevelNode {
  const safeAllocated = Math.max(0, allocated);
  const totalUsed = Math.max(0, actual) + Math.max(0, committed);
  const available = safeAllocated - totalUsed;
  const utilizationPct =
    safeAllocated > 0 ? Number(((totalUsed / safeAllocated) * 100).toFixed(1)) : totalUsed > 0 ? 100 : 0;

  let status: BudgetLevelNode['status'] = 'Healthy';
  if (utilizationPct > lockThresholdPct || (safeAllocated > 0 && totalUsed > safeAllocated)) {
    status = 'Breached (>100%)';
  } else if (utilizationPct >= warningThresholdPct) {
    status = 'Warning (>=80%)';
  }

  return {
    level,
    key,
    label,
    allocated: safeAllocated,
    actual: Math.max(0, actual),
    committed: Math.max(0, committed),
    totalUsed,
    available,
    utilizationPct,
    status,
  };
}

export function computeMultiLevelBudgetSummary(
  project: Project,
  iprs: InternalPurchaseRequest[],
  pos: PurchaseOrder[],
  expenses: ProjectExpense[],
  settings: SystemSettings
): MultiLevelBudgetSummary {
  const warningThresholdPct = settings.budgetWarningThreshold ?? 80;
  const lockThresholdPct = settings.budgetLockThreshold ?? 100;

  const projectIprs = iprs.filter(r => r.projectCode === project.code && r.status !== 'Rejected');
  const projectPos = pos.filter(p => p.projectCode === project.code && p.status !== 'Locked: Overrun');
  const projectExpenses = expenses.filter(e => e.projectCode === project.code);

  // Sum IPR actuals & commitments per key
  const iprActualByLine = new Map<string, number>();
  const iprCommitByLine = new Map<string, number>();
  const iprActualByMilestone = new Map<string, number>();
  const iprCommitByMilestone = new Map<string, number>();
  const iprActualByTask = new Map<string, number>();
  const iprCommitByTask = new Map<string, number>();
  const iprActualByDept = new Map<string, number>();
  const iprCommitByDept = new Map<string, number>();
  const iprActualByPerson = new Map<string, number>();
  const iprCommitByPerson = new Map<string, number>();

  for (const r of projectIprs) {
    const isActual =
      r.status === 'Procured - Invoice Pending Verification' ||
      r.status === 'Verified - Ready for Payment' ||
      r.status === 'Paid';
    const isCommit = r.status === 'Approved';
    const amt = isActual
      ? r.procurementRecord?.totalInvoiceAmount ?? r.procurementRecord?.actualCost ?? r.estimatedTotal
      : r.estimatedTotal;

    const addTo = (map: Map<string, number>, key?: string) => {
      if (!key) return;
      map.set(key, (map.get(key) || 0) + amt);
    };

    if (isActual) {
      addTo(iprActualByLine, r.poLineItemId);
      addTo(iprActualByMilestone, r.milestoneId);
      addTo(iprActualByTask, r.taskId);
      addTo(iprActualByDept, r.department);
      addTo(iprActualByPerson, r.responsiblePerson);
    } else if (isCommit) {
      addTo(iprCommitByLine, r.poLineItemId);
      addTo(iprCommitByMilestone, r.milestoneId);
      addTo(iprCommitByTask, r.taskId);
      addTo(iprCommitByDept, r.department);
      addTo(iprCommitByPerson, r.responsiblePerson);
    }
  }

  // 1. Overall Project Node
  const overall = buildNode(
    'Project',
    project.code,
    `${project.code} — ${project.name}`,
    project.budgetApproved,
    project.actualCost,
    project.committedCost,
    warningThresholdPct,
    lockThresholdPct
  );

  // 2. PO Line Items
  const poLineItems: BudgetLevelNode[] = (project.poLineItems || []).map(li => {
    const actual = Math.max(li.actualCost || 0, iprActualByLine.get(li.id) || 0);
    const committed = Math.max(li.committedCost || 0, iprCommitByLine.get(li.id) || 0);
    return buildNode(
      'PO Line Item',
      li.id,
      `#${li.lineNumber} ${li.description}`,
      li.targetBudget || 0,
      actual,
      committed,
      warningThresholdPct,
      lockThresholdPct
    );
  });

  // 3. Milestones (combine explicit plan milestones + legacy stages if no plan milestones)
  const milestonesSource =
    project.milestones && project.milestones.length > 0
      ? project.milestones.map(m => ({
          id: m.id,
          title: m.title,
          allocated: m.targetBudget || 0,
          actual: iprActualByMilestone.get(m.id) || 0,
          committed: iprCommitByMilestone.get(m.id) || 0,
        }))
      : (project.stages || []).map(st => ({
          id: st.id,
          title: st.title,
          allocated: st.budgetAllocated || 0,
          actual: Math.max(st.actualCost || 0, iprActualByMilestone.get(st.id) || 0),
          committed: Math.max(st.committedCost || 0, iprCommitByMilestone.get(st.id) || 0),
        }));

  const milestones: BudgetLevelNode[] = milestonesSource.map(m =>
    buildNode('Milestone', m.id, m.title, m.allocated, m.actual, m.committed, warningThresholdPct, lockThresholdPct)
  );

  // 4. Tasks
  const tasks: BudgetLevelNode[] = (project.planTasks || [])
    .filter(t => (t.targetBudget || 0) > 0 || (iprActualByTask.get(t.id) || 0) > 0 || (iprCommitByTask.get(t.id) || 0) > 0)
    .map(t =>
      buildNode(
        'Task',
        t.id,
        t.title,
        t.targetBudget || 0,
        Math.max(t.actualCost || 0, iprActualByTask.get(t.id) || 0),
        Math.max(t.committedCost || 0, iprCommitByTask.get(t.id) || 0),
        warningThresholdPct,
        lockThresholdPct
      )
    );

  // 5. Departments
  const deptAllocMap = new Map<string, number>();
  for (const li of project.poLineItems || []) {
    if (li.department) {
      deptAllocMap.set(li.department, (deptAllocMap.get(li.department) || 0) + (li.targetBudget || 0));
    }
  }
  if (deptAllocMap.size === 0) {
    deptAllocMap.set(project.vertical, project.budgetApproved);
  }
  const allDeptKeys = new Set([
    ...deptAllocMap.keys(),
    ...iprActualByDept.keys(),
    ...iprCommitByDept.keys(),
  ]);
  const departments: BudgetLevelNode[] = Array.from(allDeptKeys).map(dept => {
    const allocated = deptAllocMap.get(dept) || project.budgetApproved;
    const actual = iprActualByDept.get(dept) || (dept === project.vertical ? project.actualCost : 0);
    const committed = iprCommitByDept.get(dept) || (dept === project.vertical ? project.committedCost : 0);
    return buildNode('Department', dept, dept, allocated, actual, committed, warningThresholdPct, lockThresholdPct);
  });

  // 6. Responsible Persons
  const personAllocMap = new Map<string, number>();
  for (const li of project.poLineItems || []) {
    if (li.responsiblePerson) {
      personAllocMap.set(li.responsiblePerson, (personAllocMap.get(li.responsiblePerson) || 0) + (li.targetBudget || 0));
    }
  }
  if (personAllocMap.size === 0 && project.owner) {
    personAllocMap.set(project.owner, project.budgetApproved);
  }
  const allPersonKeys = new Set([
    ...personAllocMap.keys(),
    ...iprActualByPerson.keys(),
    ...iprCommitByPerson.keys(),
  ]);
  const responsiblePersons: BudgetLevelNode[] = Array.from(allPersonKeys).map(person => {
    const allocated = personAllocMap.get(person) || 0;
    const actual = iprActualByPerson.get(person) || (person === project.owner ? projectExpenses.reduce((s, e) => s + e.amount, 0) : 0);
    const committed = iprCommitByPerson.get(person) || (person === project.owner && projectPos.length > 0 && projectIprs.length === 0 ? project.committedCost : 0);
    return buildNode('Responsible Person', person, person, allocated, actual, committed, warningThresholdPct, lockThresholdPct);
  });

  const alerts: MultiLevelBudgetSummary['alerts'] = [];
  const allNodes = [overall, ...poLineItems, ...milestones, ...tasks, ...departments, ...responsiblePersons];
  for (const node of allNodes) {
    if (node.allocated > 0 && node.utilizationPct > lockThresholdPct) {
      alerts.push({
        level: node.level,
        label: node.label,
        utilizationPct: node.utilizationPct,
        severity: 'critical',
        message: `${node.level} "${node.label}" reached ${node.utilizationPct}% (exceeds ${lockThresholdPct}% cap).`,
      });
    } else if (node.allocated > 0 && node.utilizationPct >= warningThresholdPct) {
      alerts.push({
        level: node.level,
        label: node.label,
        utilizationPct: node.utilizationPct,
        severity: 'warning',
        message: `${node.level} "${node.label}" reached ${node.utilizationPct}% (>= ${warningThresholdPct}% alert threshold).`,
      });
    }
  }

  return {
    projectCode: project.code,
    warningThresholdPct,
    lockThresholdPct,
    overall,
    poLineItems,
    milestones,
    tasks,
    departments,
    responsiblePersons,
    alerts,
  };
}

export interface SpendImpactEvaluation {
  summary: MultiLevelBudgetSummary;
  projectedProjectUtilPct: number;
  projectedLineItemUtilPct?: number;
  projectedMilestoneUtilPct?: number;
  projectedTaskUtilPct?: number;
  projectedDepartmentUtilPct?: number;
  projectedPersonUtilPct?: number;
  triggeredThresholdAlert: boolean;
  requiresJustification: boolean;
  isOverLimit: boolean;
  breachedLevels: string[];
  requiredApproverRole: 'Project Manager' | 'Director';
  routingReason: string;
}

export function evaluateSpendImpact(params: {
  project: Project;
  newAmount: number;
  poLineItemId?: string;
  milestoneId?: string;
  taskId?: string;
  department?: string;
  responsiblePerson?: string;
  iprs: InternalPurchaseRequest[];
  pos: PurchaseOrder[];
  expenses: ProjectExpense[];
  settings: SystemSettings;
}): SpendImpactEvaluation {
  const {
    project,
    newAmount,
    poLineItemId,
    milestoneId,
    taskId,
    department,
    responsiblePerson,
    iprs,
    pos,
    expenses,
    settings,
  } = params;

  const summary = computeMultiLevelBudgetSummary(project, iprs, pos, expenses, settings);
  const warningPct = summary.warningThresholdPct;
  const lockPct = summary.lockThresholdPct;
  const pmLimit = settings.pmIprApprovalLimit ?? 100000;

  const breachedLevels: string[] = [];
  let isOverLimit = false;
  let triggeredThresholdAlert = false;

  const checkNode = (node: BudgetLevelNode | undefined, labelPrefix: string): number | undefined => {
    if (!node || node.allocated <= 0) return undefined;
    const projectedPct = Number((((node.totalUsed + newAmount) / node.allocated) * 100).toFixed(1));
    if (projectedPct > lockPct) {
      isOverLimit = true;
      triggeredThresholdAlert = true;
      breachedLevels.push(`${labelPrefix} "${node.label}" (${projectedPct}% > ${lockPct}%)`);
    } else if (projectedPct >= warningPct) {
      triggeredThresholdAlert = true;
      breachedLevels.push(`${labelPrefix} "${node.label}" (${projectedPct}% >= ${warningPct}%)`);
    }
    return projectedPct;
  };

  const projectedProjectUtilPct = checkNode(summary.overall, 'Project') ?? 0;
  const projectedLineItemUtilPct = checkNode(
    summary.poLineItems.find(n => n.key === poLineItemId),
    'PO Line Item'
  );
  const projectedMilestoneUtilPct = checkNode(
    summary.milestones.find(n => n.key === milestoneId),
    'Milestone'
  );
  const projectedTaskUtilPct = checkNode(
    summary.tasks.find(n => n.key === taskId),
    'Task'
  );
  const projectedDepartmentUtilPct = checkNode(
    summary.departments.find(n => n.key === department),
    'Department'
  );
  const projectedPersonUtilPct = checkNode(
    summary.responsiblePersons.find(n => n.key === responsiblePerson),
    'Responsible Person'
  );

  const exceedsPmLimit = newAmount > pmLimit;
  const requiredApproverRole: 'Project Manager' | 'Director' =
    isOverLimit || exceedsPmLimit || triggeredThresholdAlert ? 'Director' : 'Project Manager';

  let routingReason = `Within Project Manager approval authority (<= ₹${pmLimit.toLocaleString('en-IN')}) and under ${warningPct}% budget alert threshold.`;
  if (isOverLimit) {
    routingReason = `Director approval required: Expenditure pushes budget beyond ${lockPct}% limit (${breachedLevels.join('; ')}).`;
  } else if (exceedsPmLimit) {
    routingReason = `Director approval required: Requested amount ₹${newAmount.toLocaleString('en-IN')} exceeds PM authorization limit of ₹${pmLimit.toLocaleString('en-IN')}.`;
  } else if (triggeredThresholdAlert) {
    routingReason = `Director review triggered: Spend crosses ${warningPct}% warning threshold (${breachedLevels.join('; ')}). Justification required.`;
  }

  return {
    summary,
    projectedProjectUtilPct,
    projectedLineItemUtilPct,
    projectedMilestoneUtilPct,
    projectedTaskUtilPct,
    projectedDepartmentUtilPct,
    projectedPersonUtilPct,
    triggeredThresholdAlert,
    requiresJustification: triggeredThresholdAlert,
    isOverLimit,
    breachedLevels,
    requiredApproverRole,
    routingReason,
  };
}
