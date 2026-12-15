import {
  CustomerInvoice,
  CustomerPO,
  EngineeringDocument,
  InternalPurchaseRequest,
  Project,
  ProjectClosureReport,
  ProjectExpense,
  PurchaseOrder,
  Quotation,
  ScopeChangeOrder,
  ThreeWayMatchRecord,
} from '../types';

function daysBetween(startStr?: string, endStr?: string): number {
  if (!startStr || !endStr) return 0;
  const s = new Date(startStr).getTime();
  const e = new Date(endStr).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 0;
  return Math.round((e - s) / 86400000);
}

export function buildProjectClosureReport(params: {
  project: Project;
  quotations: Quotation[];
  customerPOs: CustomerPO[];
  iprs: InternalPurchaseRequest[];
  expenses: ProjectExpense[];
  invoices: CustomerInvoice[];
  changeOrders: ScopeChangeOrder[];
  documents: EngineeringDocument[];
  purchaseOrders?: PurchaseOrder[];
  threeWayMatches?: ThreeWayMatchRecord[];
  lessonsLearned?: string;
  deviationsSummary?: string;
}): ProjectClosureReport {
  const {
    project,
    quotations,
    customerPOs,
    iprs,
    expenses,
    invoices,
    changeOrders,
    documents,
    purchaseOrders = [],
    threeWayMatches = [],
    lessonsLearned,
    deviationsSummary,
  } = params;

  const today = new Date().toISOString().split('T')[0];
  const linkedPo = customerPOs.find(
    po => po.id === project.customerPoId || po.poNumber === project.poNumber || po.convertedProjectCode === project.code
  );
  const linkedQuote = quotations.find(
    q => q.id === project.quotationId || q.quotationNumber === project.quotationNumber || q.quotationNumber === linkedPo?.quotationNumber
  );

  const projectIprs = iprs.filter(r => r.projectCode === project.code && r.status !== 'Rejected');
  const projectExpenses = expenses.filter(e => e.projectCode === project.code);
  const projectInvoices = invoices.filter(i => i.projectCode === project.code);
  const projectChangeOrders = changeOrders.filter(c => c.projectCode === project.code);
  const projectDocs = documents.filter(d => d.projectCode === project.code);

  // Timelines
  const plannedStartDate = project.startDate || today;
  const plannedEndDate = project.targetDate || today;
  const actualClosureDate = project.closureRecord?.closedAt?.slice(0, 10) || today;
  const plannedDurationDays = Math.max(1, daysBetween(plannedStartDate, plannedEndDate));
  const actualDurationDays = Math.max(1, daysBetween(plannedStartDate, actualClosureDate));
  const scheduleVarianceDays = daysBetween(plannedEndDate, actualClosureDate);
  const onTimeStatus = scheduleVarianceDays <= 0 ? 'On Time / Early' : 'Delayed';

  // Commercial & Cost metrics
  const contractPoValue = project.poValue || linkedPo?.orderValue || project.budgetApproved;
  const quotedValue = linkedQuote?.totalAmount;
  const approvedBudget = project.budgetApproved || 0;

  const iprActualTotal = projectIprs
    .filter(r => r.procurementRecord)
    .reduce((sum, r) => sum + (r.procurementRecord?.totalInvoiceAmount ?? r.procurementRecord?.actualCost ?? 0), 0);

  const directExpensesTotal = projectExpenses.reduce((sum, e) => sum + e.amount, 0);
  const actualExpensesTotal = Math.max(project.actualCost, iprActualTotal + directExpensesTotal);
  const openCommitmentsTotal = project.committedCost || 0;

  const budgetVarianceAmount = approvedBudget - actualExpensesTotal;
  const budgetVariancePct = approvedBudget > 0 ? Number(((budgetVarianceAmount / approvedBudget) * 100).toFixed(1)) : 0;

  const grossProfit = contractPoValue - actualExpensesTotal;
  const grossMarginPct = contractPoValue > 0 ? Number(((grossProfit / contractPoValue) * 100).toFixed(1)) : 0;
  const plannedMarginPct =
    contractPoValue > 0 ? Number((((contractPoValue - approvedBudget) / contractPoValue) * 100).toFixed(1)) : 0;

  // Customer Billing & Collections (exclude un-converted draft PIs from billed total, or track tax/final invoices cleanly)
  const taxAndFinalInvoices = projectInvoices.filter(i => i.invoiceType !== 'Proforma Invoice');
  const billingInvoices = taxAndFinalInvoices.length > 0 ? taxAndFinalInvoices : projectInvoices;
  const totalInvoiced = billingInvoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalCollected = billingInvoices.reduce((s, i) => s + i.amountPaid, 0);
  const outstandingCustomerBalance = Math.max(0, totalInvoiced - totalCollected);
  const collectionPct = totalInvoiced > 0 ? Number(((totalCollected / totalInvoiced) * 100).toFixed(1)) : 0;

  // Vendor Payables & Settlements (from IPR procurement records)
  const vendorMap = new Map<
    string,
    { vendorName: string; totalBilled: number; totalPaid: number; pendingLiability: number; transactionsCount: number }
  >();

  for (const r of projectIprs) {
    if (!r.procurementRecord) continue;
    const vName = r.procurementRecord.vendorName || r.preferredVendor || 'General Vendor';
    const billed = r.procurementRecord.totalInvoiceAmount ?? r.procurementRecord.actualCost;
    const paid = r.status === 'Paid' ? r.paymentRecord?.paidAmount ?? billed : 0;
    const entry = vendorMap.get(vName) || {
      vendorName: vName,
      totalBilled: 0,
      totalPaid: 0,
      pendingLiability: 0,
      transactionsCount: 0,
    };
    entry.totalBilled += billed;
    entry.totalPaid += paid;
    entry.pendingLiability += Math.max(0, billed - paid);
    entry.transactionsCount += 1;
    vendorMap.set(vName, entry);
  }

  for (const exp of projectExpenses) {
    const vName = exp.vendorName || 'Site Vendor';
    const entry = vendorMap.get(vName) || {
      vendorName: vName,
      totalBilled: 0,
      totalPaid: 0,
      pendingLiability: 0,
      transactionsCount: 0,
    };
    entry.totalBilled += exp.amount;
    entry.totalPaid += exp.amount;
    entry.transactionsCount += 1;
    vendorMap.set(vName, entry);
  }

  // Standard Procurement Purchase Orders & 3-Way Match vendor liabilities
  const projectPurchaseOrders = purchaseOrders.filter(
    po => po.projectCode === project.code && po.status !== 'Locked: Overrun'
  );
  const iprInvoiceRefs = new Set(
    projectIprs.map(r => r.procurementRecord?.purchaseInvoiceNumber?.trim().toLowerCase()).filter(Boolean)
  );
  const projectMatches = threeWayMatches.filter(m => m.projectCode === project.code);

  for (const po of projectPurchaseOrders) {
    const vName = po.supplierName || 'Vendor';
    const linkedMatches = projectMatches.filter(m => m.poNumber === po.poNumber);
    const invoicedMatches = linkedMatches.filter(
      m => m.supplierInvoiceNumber && !iprInvoiceRefs.has(m.supplierInvoiceNumber.trim().toLowerCase())
    );
    const billed = invoicedMatches.length > 0
      ? invoicedMatches.reduce((s, m) => s + (m.totalBilledAmount || po.totalAmount || 0), 0)
      : (po.status === 'Completed' || po.status === 'Issued' || po.status === 'Approved'
          ? po.totalAmount || 0
          : 0);
    if (billed <= 0) continue;
    const paid = invoicedMatches
      .filter(m => m.status === 'Payment Settled')
      .reduce((s, m) => s + (m.totalBilledAmount || 0), 0);
    const entry = vendorMap.get(vName) || {
      vendorName: vName,
      totalBilled: 0,
      totalPaid: 0,
      pendingLiability: 0,
      transactionsCount: 0,
    };
    entry.totalBilled += billed;
    entry.totalPaid += paid;
    entry.pendingLiability += Math.max(0, billed - paid);
    entry.transactionsCount += 1;
    vendorMap.set(vName, entry);
  }

  const vendorBreakdown = Array.from(vendorMap.values());
  const vendorPayablesTotal = vendorBreakdown.reduce((s, v) => s + v.totalBilled, 0);
  const vendorPaidTotal = vendorBreakdown.reduce((s, v) => s + v.totalPaid, 0);
  const vendorOutstandingLiabilities = vendorBreakdown.reduce((s, v) => s + v.pendingLiability, 0);

  // Tasks & Timeline Audit
  const planTasks = project.planTasks || [];
  const stageTasks = (project.stages || []).flatMap(s =>
    s.tasks.map(t => ({
      taskTitle: t.title,
      milestoneTitle: s.title,
      owner: t.assignedTo,
      plannedDue: t.dueDate || plannedEndDate,
      actualDone: t.completedAt?.slice(0, 10),
      status: (t.completed ? 'Completed' : 'In Progress') as string,
      delayDays: t.completedAt && t.dueDate ? Math.max(0, daysBetween(t.dueDate, t.completedAt.slice(0, 10))) : 0,
      delayReason: undefined as string | undefined,
    }))
  );

  const planTimeline = planTasks.map(t => {
    const ms = (project.milestones || []).find(m => m.id === t.milestoneId);
    const lastDelayLog = [...(t.dailyLogs || [])].reverse().find(l => (l.delayDays || 0) > 0 || l.delayReason);
    const dateDelay =
      t.actualCompletedDate && t.dueDate ? Math.max(0, daysBetween(t.dueDate, t.actualCompletedDate)) : 0;
    const loggedDelay = (t.dailyLogs || []).reduce((max, l) => Math.max(max, l.delayDays || 0), 0);
    return {
      taskTitle: t.title,
      milestoneTitle: ms?.title || 'Project Milestone',
      owner: t.owner,
      plannedDue: t.dueDate,
      actualDone: t.actualCompletedDate || t.completedAt?.slice(0, 10),
      delayDays: Math.max(dateDelay, loggedDelay),
      delayReason: lastDelayLog?.delayReason || t.blockerReason,
      status: t.status,
    };
  });
  const planTitleKeys = new Set(planTimeline.map(p => p.taskTitle.trim().toLowerCase()));
  const extraStageTasks = stageTasks.filter(st => !planTitleKeys.has(st.taskTitle.trim().toLowerCase()));
  const timelineAndDelays = planTimeline.length > 0 ? [...planTimeline, ...extraStageTasks] : stageTasks;

  const totalTasks = timelineAndDelays.length;
  const completedTasks = timelineAndDelays.filter(t => t.status === 'Completed').length;
  const delayedTasksCount = timelineAndDelays.filter(t => t.delayDays > 0).length;
  const taskCompletionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : project.progressPercent;

  // PO Line Item breakdown
  const poLineItemBreakdown = (project.poLineItems || []).map(li => {
    const lineIprSpend = projectIprs
      .filter(r => r.poLineItemId === li.id && r.procurementRecord)
      .reduce((s, r) => s + (r.procurementRecord?.totalInvoiceAmount ?? r.procurementRecord?.actualCost ?? 0), 0);
    const actualSpend = Math.max(li.actualCost || 0, lineIprSpend);
    return {
      lineNumber: li.lineNumber,
      description: li.description,
      contractValue: li.contractTotal,
      targetBudget: li.targetBudget,
      actualSpend,
      variance: li.targetBudget - actualSpend,
      department: li.department,
      responsiblePerson: li.responsiblePerson,
      completionPct: li.progressPercent || 0,
    };
  });

  // Checklist & Scope Changes
  const checklist = project.preProjectChecklist || [];
  const checklistCompleted = checklist.filter(c => c.status === 'Completed').length;
  const scopeChangeNetCost = projectChangeOrders.reduce((s, c) => s + c.costImpact, 0);

  const deviationsAndLessons: string[] = [];
  if (linkedPo?.differenceFlags && linkedPo.differenceFlags.length > 0) {
    deviationsAndLessons.push(...linkedPo.differenceFlags.map(f => `PO vs Quote Variance: ${f}`));
  }
  if (scheduleVarianceDays > 0) {
    deviationsAndLessons.push(`Schedule slipped by ${scheduleVarianceDays} day(s) beyond target ${plannedEndDate}.`);
  }
  if (budgetVarianceAmount < 0) {
    deviationsAndLessons.push(`Budget overrun of ₹${Math.abs(budgetVarianceAmount).toLocaleString('en-IN')} against approved baseline.`);
  } else if (budgetVarianceAmount > 0) {
    deviationsAndLessons.push(`Cost savings of ₹${budgetVarianceAmount.toLocaleString('en-IN')} achieved below approved baseline.`);
  }
  if (outstandingCustomerBalance > 0) {
    deviationsAndLessons.push(`Outstanding customer balance: ₹${outstandingCustomerBalance.toLocaleString('en-IN')}.`);
  }
  if (vendorOutstandingLiabilities > 0) {
    deviationsAndLessons.push(`Pending vendor payable liabilities: ₹${vendorOutstandingLiabilities.toLocaleString('en-IN')}.`);
  }
  if (deviationsSummary?.trim()) {
    deviationsAndLessons.push(deviationsSummary.trim());
  }
  if (lessonsLearned?.trim()) {
    deviationsAndLessons.push(`Lessons Learned: ${lessonsLearned.trim()}`);
  }

  return {
    generatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    projectCode: project.code,
    projectName: project.name,
    vertical: project.vertical,
    customerName: project.customerName,
    owner: project.owner,
    poNumber: project.poNumber,
    quotationNumber: project.quotationNumber || linkedPo?.quotationNumber,
    plannedStartDate,
    plannedEndDate,
    actualClosureDate,
    plannedDurationDays,
    actualDurationDays,
    scheduleVarianceDays,
    onTimeStatus,
    contractPoValue,
    quotedValue,
    approvedBudget,
    actualExpensesTotal,
    iprActualTotal,
    directExpensesTotal,
    openCommitmentsTotal,
    budgetVarianceAmount,
    budgetVariancePct,
    grossProfit,
    grossMarginPct,
    plannedMarginPct,
    totalInvoiced,
    totalCollected,
    outstandingCustomerBalance,
    collectionPct,
    vendorPayablesTotal,
    vendorPaidTotal,
    vendorOutstandingLiabilities,
    totalTasks,
    completedTasks,
    delayedTasksCount,
    taskCompletionPct,
    checklistCompleted,
    checklistTotal: checklist.length,
    documentsCount: projectDocs.length,
    scopeChangeCount: projectChangeOrders.length,
    scopeChangeNetCost,
    poLineItemBreakdown,
    vendorBreakdown,
    timelineAndDelays,
    deviationsAndLessons,
  };
}
