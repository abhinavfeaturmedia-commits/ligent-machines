// Role-aware data collector for the 60s Morning & Evening Briefing pop-up.
// 100% live ERP data from industrialStore — zero fake tasks, leads, or targets.

import { industrialStore } from '../../services/store';
import { canAccessTab, canRoleAuthorizeApproval, getRolePolicy } from '../../services/rbac';
import { ApprovalRequest, NavigationIntent, UserProfile, UserRole } from '../../types';
import { isStatutoryTaxInvoice } from '../../utils/documentFormatting';
import { formatSmartInr, pluralize } from '../dashboards/dashboardFormat';
import {
  BriefingMode,
  addDaysIsoLocal,
  getBriefingDailyCounters,
  getBriefingPrefsVersion,
  getMonthlyGoal,
  getTodayIsoLocal,
} from './briefingPrefs';

export interface BriefingTaskItem {
  id: string;
  kind: 'task' | 'lead';
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'alert' | 'warning' | 'info' | 'neutral';
  priorityLabel?: string;
  dueIso: string;
  projectCode?: string;
  taskId?: string;
  leadId?: string;
  phone?: string;
  whatsappUrl?: string;
  targetIntent: NavigationIntent | string;
}

export interface BriefingSalesItem {
  id: string;
  kind: 'lead' | 'quote';
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'alert' | 'warning' | 'info' | 'completed';
  valueText?: string;
  isExpiring?: boolean;
  whatsappUrl?: string;
  targetIntent: NavigationIntent | string;
}

export interface BriefingOpsItem {
  id: string;
  kind: 'blocker' | 'stock' | 'delivery' | 'project-due';
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'alert' | 'warning' | 'info';
  targetIntent: NavigationIntent | string;
}

export interface BriefingMoneyItem {
  id: string;
  kind: 'invoice' | 'approval' | 'locked-po';
  title: string;
  subtitle: string;
  badgeText: string;
  badgeTone: 'alert' | 'warning' | 'completed' | 'info';
  amountText?: string;
  whatsappUrl?: string;
  canQuickApprove?: boolean;
  approval?: ApprovalRequest;
  targetIntent: NavigationIntent | string;
}

export interface BriefingSnapshot {
  user: UserProfile;
  role: UserRole;
  scopeLabel: string;
  todayIso: string;
  tomorrowIso: string;
  capabilities: {
    canSeeFinancials: boolean;
    canSeeSales: boolean;
    canSeeOps: boolean;
    canSeeMoney: boolean;
  };
  tasks: BriefingTaskItem[];
  salesItems: BriefingSalesItem[];
  expiringQuotes: BriefingSalesItem[];
  opsItems: BriefingOpsItem[];
  tomorrowItems: BriefingOpsItem[];
  moneyItems: BriefingMoneyItem[];
  finishedToday: {
    tasksDone: number;
    callsCleared: number;
    quotesSent: number;
    approvalsOrBills: number;
  };
  monthlyGoal: {
    billedThisMonth: number;
    goalAmount: number;
    percent: number;
    wonDealsCount: number;
    activeJobsCount: number;
    openQuotesCount: number;
  };
  counts: {
    morningTotal: number;
    eveningTotal: number;
    tasksCount: number;
    opsCount: number;
    salesCount: number;
    moneyCount: number;
    tomorrowCount: number;
    expiringCount: number;
  };
}

function diffDaysFromToday(targetIso: string | undefined, todayIso: string): number | null {
  if (!targetIso || targetIso.length < 10) return null;
  const [ty, tm, td] = todayIso.slice(0, 10).split('-').map(Number);
  const [y, m, d] = targetIso.slice(0, 10).split('-').map(Number);
  if (!ty || !y) return null;
  const todayMs = new Date(ty, tm - 1, td).getTime();
  const targetMs = new Date(y, m - 1, d).getTime();
  return Math.round((targetMs - todayMs) / 86400000);
}

export function buildWhatsappUrl(phone?: string, message?: string): string | undefined {
  if (!phone) return undefined;
  const digits = phone.replace(/\D+/g, '');
  if (digits.length < 8) return undefined;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const textParam = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${normalized}${textParam}`;
}

let cachedBriefingKey = '';
let cachedBriefingSnapshot: BriefingSnapshot | null = null;

export function buildBriefingSnapshot(now?: Date): BriefingSnapshot {
  const effectiveNow = now ?? new Date();
  const user = industrialStore.getCurrentUser();
  const role = industrialStore.getCurrentRole();
  const scope = industrialStore.getEffectiveScope();
  const todayIso = getTodayIsoLocal(effectiveNow);
  const cacheKey = `${industrialStore.getDataRevision()}|${getBriefingPrefsVersion()}|${user.id}|${role}|${scope || 'ALL'}|${todayIso}`;

  if (!now && cachedBriefingKey === cacheKey && cachedBriefingSnapshot) {
    return cachedBriefingSnapshot;
  }

  const policy = getRolePolicy(role);
  const scopeLabel = !scope || scope === 'ALL' ? 'All Divisions' : scope;
  const tomorrowIso = addDaysIsoLocal(todayIso, 1);
  const monthPrefix = todayIso.slice(0, 7);

  const canSeeSales = canAccessTab(role, 'commercial');
  const canSeeProjects = canAccessTab(role, 'projects');
  const canSeeInventory = canAccessTab(role, 'inventory');
  const canSeeProcurement = canAccessTab(role, 'procurement');
  const canSeeFinance = canAccessTab(role, 'finance');
  const canSeeApprovals = canAccessTab(role, 'approvals');
  const canSeeFinancials = policy.capabilities.canViewFinancialMargins || canSeeFinance;
  const canSeeOps = canSeeProjects || canSeeInventory || canSeeProcurement;
  const canSeeMoney = canSeeFinance || canSeeApprovals || canSeeProcurement;

  const projects = canSeeProjects || canSeeFinance || canSeeProcurement ? industrialStore.getProjects() : [];
  const leads = canSeeSales ? industrialStore.getLeads() : [];
  const quotations = canSeeSales ? industrialStore.getQuotations().filter(q => q.isCurrent) : [];
  const inventory = canSeeInventory ? industrialStore.getInventory() : [];
  const purchaseOrders = canSeeProcurement || canSeeInventory || canSeeFinance ? industrialStore.getPurchaseOrders() : [];
  const invoices = canSeeFinance ? industrialStore.getInvoices().filter(isStatutoryTaxInvoice) : [];
  const approvals = canSeeApprovals ? industrialStore.getApprovals() : [];
  const customers = industrialStore.getCustomers();

  const customerPhoneByName = new Map<string, string>();
  customers.forEach(c => {
    if (c.companyName && c.phone) {
      customerPhoneByName.set(c.companyName.trim().toLowerCase(), c.phone);
    }
  });

  // 1. TODAY'S TASKS & FOLLOW-UP CALLS
  const tasks: BriefingTaskItem[] = [];
  const tomorrowItems: BriefingOpsItem[] = [];

  if (canSeeProjects) {
    const userTaskRows =
      role === 'Director'
        ? industrialStore.getTasksForUser('', true)
        : industrialStore.getTasksForUser(user.name, false);

    userTaskRows.forEach(({ project, task }) => {
      if (task.status === 'Completed' || task.status === 'Cancelled') return;
      const daysUntil = diffDaysFromToday(task.dueDate, todayIso);
      if (task.status === 'Blocked' || (daysUntil !== null && daysUntil <= 0)) {
        const isOverdue = daysUntil !== null && daysUntil < 0;
        tasks.push({
          id: `task-${project.id}-${task.id}`,
          kind: 'task',
          title: task.title,
          subtitle: `${project.code} · ${project.name}`,
          badgeText:
            task.status === 'Blocked'
              ? 'Blocked'
              : isOverdue
                ? `Overdue ${Math.abs(daysUntil!)}d`
                : 'Due Today',
          badgeTone: task.status === 'Blocked' || isOverdue ? 'alert' : 'warning',
          priorityLabel: task.priority,
          dueIso: task.dueDate || todayIso,
          projectCode: project.code,
          taskId: task.id,
          targetIntent: { tab: 'projects', projectCode: project.code },
        });
      } else if (daysUntil === 1) {
        tomorrowItems.push({
          id: `tmr-task-${project.id}-${task.id}`,
          kind: 'project-due',
          title: task.title,
          subtitle: `${project.code} · Assigned: ${task.owner}`,
          badgeText: 'Due Tomorrow',
          badgeTone: 'info',
          targetIntent: { tab: 'projects', projectCode: project.code },
        });
      }
    });
  }

  if (canSeeSales) {
    leads.forEach(lead => {
      if (lead.stage === 'Won' || lead.stage === 'Lost') return;
      const daysUntil = diffDaysFromToday(lead.nextActionDate, todayIso);
      if (daysUntil !== null && daysUntil <= 0) {
        const isOverdue = daysUntil < 0;
        const msg = `Hi ${lead.contactPerson || 'there'}, following up regarding your inquiry with Ligent Machines${lead.rfqTitle ? ` for ${lead.rfqTitle}` : ''}.`;
        tasks.push({
          id: `lead-call-${lead.id}`,
          kind: 'lead',
          title: `Follow up: ${lead.companyName}`,
          subtitle: `${lead.contactPerson || 'Customer'} · ${lead.stage}${lead.rfqTitle ? ` · ${lead.rfqTitle}` : ''}`,
          badgeText: isOverdue ? `Overdue ${Math.abs(daysUntil)}d` : 'Due Today',
          badgeTone: isOverdue ? 'alert' : 'warning',
          priorityLabel: lead.priority || undefined,
          dueIso: lead.nextActionDate || todayIso,
          leadId: lead.id,
          phone: lead.phone,
          whatsappUrl: buildWhatsappUrl(lead.phone, msg),
          targetIntent: { tab: 'commercial', subTab: 'leads' },
        });
      } else if (daysUntil === 1) {
        tomorrowItems.push({
          id: `tmr-lead-${lead.id}`,
          kind: 'project-due',
          title: `Follow up: ${lead.companyName}`,
          subtitle: `${lead.contactPerson || 'Customer'} · ${lead.stage}`,
          badgeText: 'Tomorrow Call',
          badgeTone: 'info',
          targetIntent: { tab: 'commercial', subTab: 'leads' },
        });
      }
    });
  }

  // 2. HOT LEADS, WAITING QUOTES & EXPIRING QUOTES
  const salesItems: BriefingSalesItem[] = [];
  const expiringQuotes: BriefingSalesItem[] = [];

  if (canSeeSales) {
    leads
      .filter(l => l.stage !== 'Won' && l.stage !== 'Lost' && !l.linkedQuotationId)
      .slice(0, 6)
      .forEach(lead => {
        const msg = `Hi ${lead.contactPerson || 'there'}, we are preparing your quote at Ligent Machines${lead.rfqTitle ? ` for ${lead.rfqTitle}` : ''}. Please share any quick updates.`;
        salesItems.push({
          id: `hot-lead-${lead.id}`,
          kind: 'lead',
          title: lead.companyName,
          subtitle: `${lead.rfqTitle || lead.notes?.slice(0, 60) || lead.vertical} · Needs quote`,
          badgeText: lead.priority === 'Critical' || lead.priority === 'High' ? 'Hot · No Quote' : 'Needs Quote',
          badgeTone: lead.priority === 'Critical' || lead.priority === 'High' ? 'alert' : 'warning',
          valueText: lead.estimatedValue > 0 ? formatSmartInr(lead.estimatedValue) : undefined,
          whatsappUrl: buildWhatsappUrl(lead.phone, msg),
          targetIntent: { tab: 'commercial', subTab: 'leads' },
        });
      });

    quotations.forEach(q => {
      const qCode = q.versionCode || q.quotationNumber;
      const phone = q.customerPhone || customerPhoneByName.get(q.customerName.trim().toLowerCase());
      const msg = `Hi ${q.contactPerson || 'there'}, checking in on Ligent Machines quotation ${qCode} for ${formatSmartInr(q.totalAmount)}. Let us know if you need any revision.`;

      if (q.status === 'Draft' || q.status === 'Pending Approval') {
        salesItems.push({
          id: `q-wait-${q.id}`,
          kind: 'quote',
          title: `${q.customerName} — ${qCode}`,
          subtitle: q.status === 'Pending Approval' ? 'Waiting margin/discount approval' : 'Draft quote ready to finish & send',
          badgeText: q.status === 'Pending Approval' ? 'Needs Approval' : 'Draft',
          badgeTone: q.status === 'Pending Approval' ? 'warning' : 'info',
          valueText: formatSmartInr(q.totalAmount),
          whatsappUrl: buildWhatsappUrl(phone, msg),
          targetIntent: { tab: 'commercial', subTab: 'quotes' },
        });
      }

      if ((q.status === 'Sent' || q.status === 'Approved') && q.date && q.validityDays > 0) {
        const expiryIso = addDaysIsoLocal(q.date.slice(0, 10), q.validityDays);
        const daysLeft = diffDaysFromToday(expiryIso, todayIso);
        if (daysLeft !== null && daysLeft <= 7) {
          expiringQuotes.push({
            id: `q-exp-${q.id}`,
            kind: 'quote',
            title: `${q.customerName} — ${qCode}`,
            subtitle:
              daysLeft < 0
                ? `Validity ended ${Math.abs(daysLeft)} ${pluralize(Math.abs(daysLeft), 'day')} ago`
                : daysLeft === 0
                  ? 'Quote expires today'
                  : `Quote expires in ${daysLeft} ${pluralize(daysLeft, 'day')}`,
            badgeText: daysLeft <= 0 ? 'Expired' : `Expires ${daysLeft}d`,
            badgeTone: daysLeft <= 0 ? 'alert' : 'warning',
            valueText: formatSmartInr(q.totalAmount),
            isExpiring: true,
            whatsappUrl: buildWhatsappUrl(phone, msg),
            targetIntent: { tab: 'commercial', subTab: 'quotes' },
          });
        }
      }
    });
  }

  // 3. JOBS, BLOCKERS, WAREHOUSE STOCK & INCOMING DELIVERIES
  const opsItems: BriefingOpsItem[] = [];

  if (canSeeProjects) {
    projects.forEach(p => {
      const overBudget = p.budgetApproved > 0 && p.actualCost + p.committedCost > p.budgetApproved;
      if (p.mainBlocker || p.status === 'At Risk' || overBudget) {
        opsItems.push({
          id: `proj-risk-${p.id}`,
          kind: 'blocker',
          title: `${p.code} — ${p.name}`,
          subtitle: p.mainBlocker || (overBudget ? 'Spending has passed approved budget' : 'Marked At Risk — check progress'),
          badgeText: overBudget ? 'Over Budget' : p.mainBlocker ? 'Blocked' : 'At Risk',
          badgeTone: 'alert',
          targetIntent: { tab: 'projects', projectCode: p.code },
        });
      }

      const daysToTarget = diffDaysFromToday(p.targetDate, todayIso);
      if (daysToTarget === 1 && p.status !== 'Completed' && p.status !== 'Closed') {
        tomorrowItems.push({
          id: `tmr-proj-${p.id}`,
          kind: 'project-due',
          title: `${p.code} — ${p.name}`,
          subtitle: `Target delivery tomorrow · ${p.progressPercent}% done`,
          badgeText: 'Target Tomorrow',
          badgeTone: p.progressPercent < 80 ? 'warning' : 'info',
          targetIntent: { tab: 'projects', projectCode: p.code },
        });
      }
    });
  }

  if (canSeeInventory) {
    inventory
      .filter(it => it.available <= it.minThreshold)
      .slice(0, 6)
      .forEach(item => {
        opsItems.push({
          id: `stock-low-${item.id}`,
          kind: 'stock',
          title: item.name,
          subtitle: `${item.available} ${item.uom} left (min ${item.minThreshold}) · ${item.warehouseLocation}`,
          badgeText: item.available === 0 ? 'Out of Stock' : 'Low Stock',
          badgeTone: item.available === 0 ? 'alert' : 'warning',
          targetIntent: { tab: 'inventory', statusFilter: 'low' },
        });
      });
  }

  if (canSeeInventory || canSeeProcurement) {
    const incomingPos = purchaseOrders.filter(po => po.status === 'Approved' || po.status === 'Issued');
    incomingPos.slice(0, 4).forEach(po => {
      opsItems.push({
        id: `po-in-${po.id}`,
        kind: 'delivery',
        title: `Incoming: ${po.poNumber}`,
        subtitle: `${po.supplierName} · Waiting GRN / receipt`,
        badgeText: 'Awaiting Delivery',
        badgeTone: 'info',
        targetIntent: canSeeProcurement ? { tab: 'procurement', subTab: 'pos' } : 'inventory',
      });
      if (role === 'Storekeeper' || role === 'Procurement Officer') {
        tomorrowItems.push({
          id: `tmr-po-${po.id}`,
          kind: 'delivery',
          title: `Check delivery: ${po.poNumber}`,
          subtitle: `${po.supplierName}`,
          badgeText: 'Receive Ready',
          badgeTone: 'info',
          targetIntent: 'inventory',
        });
      }
    });
  }

  // 4. PAYMENTS, LOCKED POs & PENDING APPROVALS
  const moneyItems: BriefingMoneyItem[] = [];

  if (canSeeApprovals) {
    approvals
      .filter(a => a.status === 'Pending')
      .forEach(appr => {
        const canApprove = canRoleAuthorizeApproval(role, appr);
        moneyItems.push({
          id: `appr-${appr.id}`,
          kind: 'approval',
          title: appr.title,
          subtitle: appr.triggeredRule || `Requested by ${appr.requester}`,
          badgeText: 'Needs Yes/No',
          badgeTone: appr.type === 'Budget Overrun Lock' ? 'alert' : appr.type === 'Cost-Saving Incentive Award' ? 'completed' : 'warning',
          amountText: appr.amount ? formatSmartInr(appr.amount) : undefined,
          canQuickApprove: canApprove,
          approval: appr,
          targetIntent: 'approvals',
        });
      });
  }

  if (canSeeFinance) {
    invoices
      .filter(inv => inv.balanceDue > 0 && inv.status !== 'Paid')
      .forEach(inv => {
        const daysLeft = diffDaysFromToday(inv.dueDate, todayIso);
        if (inv.status === 'Overdue' || (daysLeft !== null && daysLeft <= 7)) {
          const isOverdue = inv.status === 'Overdue' || (daysLeft !== null && daysLeft < 0);
          const phone = customerPhoneByName.get(inv.customerName.trim().toLowerCase());
          const msg = `Hi ${inv.customerName} team, gentle reminder regarding invoice ${inv.invoiceNumber} (${formatSmartInr(inv.balanceDue)} balance due${inv.dueDate ? `, due ${inv.dueDate}` : ''}) from Ligent Machines.`;
          moneyItems.push({
            id: `inv-${inv.id}`,
            kind: 'invoice',
            title: `Client Bill: ${inv.customerName}`,
            subtitle: `${inv.invoiceNumber}${inv.projectCode ? ` · ${inv.projectCode}` : ''}`,
            badgeText: isOverdue
              ? daysLeft !== null && daysLeft < 0
                ? `Overdue ${Math.abs(daysLeft)}d`
                : 'Overdue'
              : daysLeft === 0
                ? 'Due Today'
                : `Due in ${daysLeft}d`,
            badgeTone: isOverdue ? 'alert' : 'warning',
            amountText: formatSmartInr(inv.balanceDue),
            whatsappUrl: buildWhatsappUrl(phone, msg),
            targetIntent: { tab: 'finance', subTab: 'invoices', statusFilter: isOverdue ? 'overdue' : 'sent' },
          });
        }
      });
  }

  if (canSeeProcurement) {
    purchaseOrders
      .filter(po => po.status === 'Locked: Overrun')
      .forEach(po => {
        moneyItems.push({
          id: `locked-po-${po.id}`,
          kind: 'locked-po',
          title: `Locked PO: ${po.poNumber}`,
          subtitle: `${po.supplierName} · Over budget lock`,
          badgeText: 'Budget Lock',
          badgeTone: 'alert',
          amountText: formatSmartInr(po.totalAmount),
          targetIntent: { tab: 'procurement', subTab: 'pos' },
        });
      });
  }

  // 5. EVENING "WHAT GOT FINISHED TODAY" (100% real today dates + local session bumps)
  const counters = getBriefingDailyCounters(user.id);
  const completedTasksToday = industrialStore
    .getAllProjects()
    .flatMap(p => p.planTasks || [])
    .filter(t => t.status === 'Completed' && (t.actualCompletedDate || t.completedAt || '').startsWith(todayIso)).length;

  const quotesSentToday = quotations.filter(
    q => (q.date || '').startsWith(todayIso) && q.status !== 'Draft'
  ).length;

  const approvalsResolvedToday = approvals.filter(
    a => a.status !== 'Pending' && (a.timestamp || '').startsWith(todayIso)
  ).length;

  const billsCreatedToday = invoices.filter(inv => (inv.issueDate || '').startsWith(todayIso)).length;

  const finishedToday = {
    tasksDone: Math.max(completedTasksToday, counters.tasksDone),
    callsCleared: counters.callsCleared,
    quotesSent: quotesSentToday,
    approvalsOrBills: Math.max(approvalsResolvedToday + billsCreatedToday, counters.approvalsCleared),
  };

  // 6. MORNING HERO: MONTHLY GOAL PROGRESS (Zero fake goal — user sets it!)
  const billedThisMonth = invoices
    .filter(inv => (inv.issueDate || '').startsWith(monthPrefix))
    .reduce((s, inv) => s + inv.totalAmount, 0);
  const goalAmount = getMonthlyGoal(user.id);
  const wonDealsCount = leads.filter(l => l.stage === 'Won').length;
  const activeJobsCount = projects.filter(p => p.status === 'Active' || p.status === 'At Risk' || p.status === 'Planning').length;
  const openQuotesCount = quotations.filter(q => q.status === 'Draft' || q.status === 'Sent' || q.status === 'Pending Approval').length;

  const morningTotal = tasks.length + salesItems.length + opsItems.length + moneyItems.length;
  const eveningTotal = tasks.length + tomorrowItems.length + expiringQuotes.length + moneyItems.length;

  const snapshot: BriefingSnapshot = {
    user,
    role,
    scopeLabel,
    todayIso,
    tomorrowIso,
    capabilities: {
      canSeeFinancials,
      canSeeSales,
      canSeeOps,
      canSeeMoney,
    },
    tasks,
    salesItems,
    expiringQuotes,
    opsItems,
    tomorrowItems,
    moneyItems,
    finishedToday,
    monthlyGoal: {
      billedThisMonth,
      goalAmount,
      percent: goalAmount > 0 ? Math.min(100, Math.round((billedThisMonth / goalAmount) * 100)) : 0,
      wonDealsCount,
      activeJobsCount,
      openQuotesCount,
    },
    counts: {
      morningTotal,
      eveningTotal,
      tasksCount: tasks.length,
      opsCount: opsItems.length,
      salesCount: salesItems.length,
      moneyCount: moneyItems.length,
      tomorrowCount: tomorrowItems.length,
      expiringCount: expiringQuotes.length,
    },
  };

  if (!now) {
    cachedBriefingKey = cacheKey;
    cachedBriefingSnapshot = snapshot;
  }

  return snapshot;
}

export function getBriefingBadgeCount(mode: BriefingMode): number {
  const snap = buildBriefingSnapshot();
  return mode === 'morning' ? snap.counts.morningTotal : snap.counts.eveningTotal;
}
