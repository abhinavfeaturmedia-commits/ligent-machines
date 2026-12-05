// Centralized Role-Based Access Control (RBAC) Policy Engine
// Single source of truth for allowed screens, sub-tabs, notifications, approvals, search scopes, and action capabilities.

import { AppNotification, ApprovalRequest, NavigationTab, UserRole } from '../types';

export type SearchableEntity =
  | 'projects'
  | 'quotes'
  | 'leads'
  | 'customers'
  | 'suppliers'
  | 'pos'
  | 'invoices'
  | 'inventory'
  | 'analytics'
  | 'reports'
  | 'einvoice';

export type QuickActionId =
  | 'create_quote'
  | 'stock_check'
  | 'simulate_overrun'
  | 'project_kickoff'
  | 'einvoice_hub'
  | 'reports_center'
  | 'receive_grn'
  | 'log_expense'
  | 'raise_pr';

export interface RoleCapabilities {
  canViewFinancialMargins: boolean;
  canViewAllDivisions: boolean;
  canManageCommercial: boolean;
  canManageProcurementPO: boolean;
  canManageInventoryGRN: boolean;
  canManageFinance: boolean;
  canManageSettings: boolean;
  canApproveCommercial: boolean;
  canApproveTeamMaterial: boolean;
  canEditProjects: boolean;
  canShowCostSavingGainsharing: boolean;
}

export interface RolePolicy {
  role: UserRole;
  workspaceLabel: string;
  badgeTone: { bg: string; text: string; border: string };
  dashboardTitle: string;
  dashboardSubtitle: string;
  defaultTab: NavigationTab;
  allowedTabs: NavigationTab[];
  allowedSubTabs?: Partial<Record<NavigationTab, string[]>>;
  allowedReportCategories: string[];
  allowedNotificationTypes: AppNotification['type'][];
  searchableEntities: SearchableEntity[];
  quickActions: QuickActionId[];
  capabilities: RoleCapabilities;
}

export const ROLE_POLICIES: Record<UserRole, RolePolicy> = {
  Director: {
    role: 'Director',
    workspaceLabel: 'Home Overview',
    badgeTone: { bg: '#ecfdf5', text: '#047857', border: 'rgba(16, 185, 129, 0.3)' },
    dashboardTitle: 'Executive Overview',
    dashboardSubtitle: 'Today’s priorities, cashflow, and active jobs across your company',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'analytics',
      'commercial',
      'projects',
      'inventory',
      'procurement',
      'finance',
      'einvoice',
      'approvals',
      'inbox',
      'master-data',
      'staff',
      'reports',
      'briefing',
      'settings',
    ],
    allowedReportCategories: [
      'overview',
      'commercial',
      'projects',
      'financials',
      'receivables',
      'procurement',
      'inventory',
      'approvals',
      'incentives',
    ],
    allowedNotificationTypes: ['budget', 'approval', 'blocker', 'stock', 'invoice', 'milestone'],
    searchableEntities: [
      'analytics',
      'reports',
      'einvoice',
      'projects',
      'quotes',
      'leads',
      'customers',
      'suppliers',
      'pos',
      'invoices',
      'inventory',
    ],
    quickActions: [
      'create_quote',
      'project_kickoff',
      'einvoice_hub',
      'reports_center',
    ],
    capabilities: {
      canViewFinancialMargins: true,
      canViewAllDivisions: true,
      canManageCommercial: true,
      canManageProcurementPO: true,
      canManageInventoryGRN: true,
      canManageFinance: true,
      canManageSettings: true,
      canApproveCommercial: true,
      canApproveTeamMaterial: true,
      canEditProjects: true,
      canShowCostSavingGainsharing: true,
    },
  },

  'Project Manager': {
    role: 'Project Manager',
    workspaceLabel: 'My Projects Home',
    badgeTone: { bg: '#ecfeff', text: '#0e7490', border: 'rgba(6, 182, 212, 0.3)' },
    dashboardTitle: 'Projects & Jobs Overview',
    dashboardSubtitle: 'Track job progress, budgets, material requests, and team approvals',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'commercial',
      'projects',
      'inventory',
      'procurement',
      'finance',
      'master-data',
      'approvals',
      'inbox',
      'reports',
    ],
    allowedSubTabs: {
      procurement: ['iprs', 'requisitions', 'pos'],
      finance: ['budget', 'invoices'],
      'master-data': ['customers', 'suppliers'],
    },
    allowedReportCategories: ['commercial', 'projects', 'financials', 'inventory', 'incentives'],
    allowedNotificationTypes: ['budget', 'blocker', 'milestone', 'stock', 'approval', 'invoice'],
    searchableEntities: ['reports', 'leads', 'quotes', 'customers', 'projects', 'pos', 'inventory', 'invoices'],
    quickActions: ['create_quote', 'project_kickoff', 'log_expense', 'raise_pr', 'stock_check', 'reports_center'],
    capabilities: {
      canViewFinancialMargins: true,
      canViewAllDivisions: false,
      canManageCommercial: true,
      canManageProcurementPO: false,
      canManageInventoryGRN: false,
      canManageFinance: false,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: true,
      canEditProjects: true,
      canShowCostSavingGainsharing: true,
    },
  },

  'Shop Supervisor': {
    role: 'Shop Supervisor',
    workspaceLabel: 'Shop Floor Home',
    badgeTone: { bg: '#ecfdf5', text: '#047857', border: 'rgba(16, 185, 129, 0.28)' },
    dashboardTitle: 'Shop Floor Today',
    dashboardSubtitle: 'Today’s floor tasks, photo check-offs, and problem alerts',
    defaultTab: 'dashboard',
    allowedTabs: ['dashboard', 'projects', 'procurement', 'inventory', 'inbox'],
    allowedSubTabs: {
      projects: ['cockpit', 'gantt', 'kanban', 'calendar', 'vault'],
      procurement: ['iprs', 'requisitions'],
    },
    allowedReportCategories: [],
    allowedNotificationTypes: ['blocker', 'milestone', 'stock', 'approval'],
    searchableEntities: ['projects', 'inventory'],
    quickActions: ['project_kickoff', 'raise_pr', 'log_expense', 'stock_check'],
    capabilities: {
      canViewFinancialMargins: false,
      canViewAllDivisions: false,
      canManageCommercial: false,
      canManageProcurementPO: false,
      canManageInventoryGRN: false,
      canManageFinance: false,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: true,
      canShowCostSavingGainsharing: false,
    },
  },

  'Procurement Officer': {
    role: 'Procurement Officer',
    workspaceLabel: 'Buying Home',
    badgeTone: { bg: '#fff7ed', text: '#c2410c', border: 'rgba(249, 115, 22, 0.28)' },
    dashboardTitle: 'Buying & Suppliers',
    dashboardSubtitle: 'Material requests, supplier quotes, and orders on the way',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'procurement',
      'inventory',
      'master-data',
      'approvals',
      'inbox',
      'reports',
    ],
    allowedSubTabs: {
      procurement: ['iprs', 'pos', 'requisitions', 'comparison'],
      'master-data': ['suppliers'],
    },
    allowedReportCategories: ['procurement', 'inventory'],
    allowedNotificationTypes: ['stock', 'budget', 'approval'],
    searchableEntities: ['reports', 'pos', 'suppliers', 'inventory', 'projects'],
    quickActions: ['raise_pr', 'stock_check', 'reports_center'],
    capabilities: {
      canViewFinancialMargins: false,
      canViewAllDivisions: false,
      canManageCommercial: false,
      canManageProcurementPO: true,
      canManageInventoryGRN: false,
      canManageFinance: false,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: false,
      canShowCostSavingGainsharing: false,
    },
  },

  Storekeeper: {
    role: 'Storekeeper',
    workspaceLabel: 'Warehouse Home',
    badgeTone: { bg: '#f0fdfa', text: '#0f766e', border: 'rgba(20, 184, 166, 0.28)' },
    dashboardTitle: 'Warehouse & Receiving',
    dashboardSubtitle: 'Incoming deliveries, shelf stock levels, and low-stock reorders',
    defaultTab: 'dashboard',
    allowedTabs: ['dashboard', 'inventory', 'procurement', 'inbox'],
    allowedSubTabs: {
      procurement: ['requisitions'],
    },
    allowedReportCategories: [],
    allowedNotificationTypes: ['stock', 'approval'],
    searchableEntities: ['inventory', 'pos'],
    quickActions: ['receive_grn', 'stock_check', 'raise_pr'],
    capabilities: {
      canViewFinancialMargins: false,
      canViewAllDivisions: false,
      canManageCommercial: false,
      canManageProcurementPO: false,
      canManageInventoryGRN: true,
      canManageFinance: false,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: false,
      canShowCostSavingGainsharing: false,
    },
  },

  'Finance Lead': {
    role: 'Finance Lead',
    workspaceLabel: 'Finance Home',
    badgeTone: { bg: '#f5f3ff', text: '#6d28d9', border: 'rgba(139, 92, 246, 0.28)' },
    dashboardTitle: 'Finance & Billing',
    dashboardSubtitle: 'Customer bills, overdue payments, supplier bill checks, and GST e-invoicing',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'finance',
      'einvoice',
      'approvals',
      'master-data',
      'staff',
      'reports',
      'inbox',
    ],
    allowedSubTabs: {
      'master-data': ['customers', 'suppliers'],
    },
    allowedReportCategories: ['overview', 'financials', 'receivables', 'procurement', 'incentives'],
    allowedNotificationTypes: ['invoice', 'budget', 'approval', 'milestone'],
    searchableEntities: ['reports', 'einvoice', 'invoices', 'pos', 'customers', 'suppliers', 'projects'],
    quickActions: ['einvoice_hub', 'reports_center', 'log_expense'],
    capabilities: {
      canViewFinancialMargins: true,
      canViewAllDivisions: true,
      canManageCommercial: false,
      canManageProcurementPO: false,
      canManageInventoryGRN: false,
      canManageFinance: true,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: false,
      canShowCostSavingGainsharing: true,
    },
  },

  'Sales Lead': {
    role: 'Sales Lead',
    workspaceLabel: 'Sales Home',
    badgeTone: { bg: '#fefce8', text: '#a16207', border: 'rgba(234, 179, 8, 0.3)' },
    dashboardTitle: 'Sales & Quotes Overview',
    dashboardSubtitle: 'Customer inquiries, follow-ups, price quotes, and confirmed orders',
    defaultTab: 'dashboard',
    allowedTabs: [
      'dashboard',
      'commercial',
      'master-data',
      'approvals',
      'inbox',
      'reports',
    ],
    allowedSubTabs: {
      'master-data': ['customers'],
    },
    allowedReportCategories: ['commercial'],
    allowedNotificationTypes: ['approval', 'milestone'],
    searchableEntities: ['reports', 'leads', 'quotes', 'customers'],
    quickActions: ['create_quote', 'reports_center'],
    capabilities: {
      canViewFinancialMargins: true,
      canViewAllDivisions: true,
      canManageCommercial: true,
      canManageProcurementPO: false,
      canManageInventoryGRN: false,
      canManageFinance: false,
      canManageSettings: false,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: false,
      canShowCostSavingGainsharing: false,
    },
  },

  Admin: {
    role: 'Admin',
    workspaceLabel: 'Admin Home',
    badgeTone: { bg: '#f1f5f9', text: '#334155', border: 'rgba(15, 23, 42, 0.16)' },
    dashboardTitle: 'System & Team Setup',
    dashboardSubtitle: 'Staff accounts, approval rules, GST setup, and backups',
    defaultTab: 'dashboard',
    allowedTabs: ['dashboard', 'master-data', 'staff', 'settings', 'inbox', 'reports'],
    allowedReportCategories: ['overview', 'approvals'],
    allowedNotificationTypes: ['budget', 'approval', 'blocker', 'stock', 'invoice', 'milestone'],
    searchableEntities: ['reports', 'customers', 'suppliers', 'projects'],
    quickActions: ['reports_center'],
    capabilities: {
      canViewFinancialMargins: false,
      canViewAllDivisions: true,
      canManageCommercial: false,
      canManageProcurementPO: false,
      canManageInventoryGRN: false,
      canManageFinance: false,
      canManageSettings: true,
      canApproveCommercial: false,
      canApproveTeamMaterial: false,
      canEditProjects: false,
      canShowCostSavingGainsharing: false,
    },
  },
};

export function getRolePolicy(role: UserRole): RolePolicy {
  return ROLE_POLICIES[role] || ROLE_POLICIES.Director;
}

export function canAccessTab(role: UserRole, tab: NavigationTab): boolean {
  const policy = getRolePolicy(role);
  return policy.allowedTabs.includes(tab);
}

export function getAllowedSubTabs(role: UserRole, tab: NavigationTab): string[] | undefined {
  const policy = getRolePolicy(role);
  return policy.allowedSubTabs?.[tab];
}

export function canAccessSubTab(role: UserRole, tab: NavigationTab, subTab: string): boolean {
  const allowed = getAllowedSubTabs(role, tab);
  if (!allowed) return true;
  return allowed.includes(subTab);
}

export function filterNotificationsForRole(
  notifications: AppNotification[],
  role: UserRole
): AppNotification[] {
  if (role === 'Director' || role === 'Admin') {
    return notifications;
  }

  const policy = getRolePolicy(role);
  return notifications.filter(n => {
    if (n.recipientRole === 'Director') return false;
    return policy.allowedNotificationTypes.includes(n.type);
  });
}

export function filterApprovalsForRole(
  approvals: ApprovalRequest[],
  role: UserRole
): ApprovalRequest[] {
  if (role === 'Director') return approvals;

  if (role === 'Project Manager') {
    return approvals.filter(
      a =>
        a.type === 'Material Allocation' ||
        a.type === 'Project Purchase Request' ||
        a.type === 'Internal Purchase Request (IPR)' ||
        a.type === 'Project Plan Approval' ||
        a.type === 'Plan Change Request' ||
        a.type === 'Project Scope Change' ||
        a.type === 'Budget Cap Increase Request' ||
        a.type === 'Cost-Saving Incentive Award' ||
        a.department.includes('Projects')
    );
  }

  if (role === 'Procurement Officer') {
    return approvals.filter(
      a =>
        a.type === 'Budget Overrun Lock' ||
        a.type === 'High-Value PO' ||
        a.type === 'Project Purchase Request' ||
        a.type === 'Internal Purchase Request (IPR)' ||
        a.department.includes('Procurement')
    );
  }

  if (role === 'Sales Lead') {
    return approvals.filter(
      a => a.type === 'Discount & Margin' || a.department.includes('Sales')
    );
  }

  if (role === 'Finance Lead') {
    return approvals.filter(
      a =>
        a.type === 'Budget Overrun Lock' ||
        a.type === 'High-Value PO' ||
        a.type === 'Discount & Margin' ||
        a.type === 'Budget Cap Increase Request' ||
        a.type === 'Cost-Saving Incentive Award' ||
        a.type === 'Internal Purchase Request (IPR)' ||
        a.type === 'Project Plan Approval'
    );
  }

  return [];
}

export function canRoleAuthorizeApproval(role: UserRole, appr: ApprovalRequest): boolean {
  if (role === 'Director') return true;
  if (role === 'Project Manager') {
    if (appr.type === 'Internal Purchase Request (IPR)') {
      return appr.metadata?.requiredApproverRole !== 'Director';
    }
    return appr.type === 'Material Allocation' || appr.type === 'Project Purchase Request';
  }
  return false;
}
