// Shared Role-Aware Navigation Configuration for Ligent Machines ERP
// Single source of truth used by both the horizontal top folder bar and mobile slide-over drawer.

import {
  LayoutDashboard,
  CreditCard,
  ArrowLeftRight,
  FileText,
  Boxes,
  Briefcase,
  ShieldAlert,
  Building2,
  Settings,
  TrendingUp,
  FileSpreadsheet,
  Truck,
  UserPlus,
  Compass,
  SlidersHorizontal,
  type LucideIcon
} from 'lucide-react';
import { canAccessTab, filterApprovalsForRole, getRolePolicy } from '../services/rbac';
import { industrialStore } from '../services/store';
import { isStatutoryTaxInvoice } from '../utils/documentFormatting';
import { NavigationTab, UserRole } from '../types';

export type NavTab =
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

export type NavFolderId = 'desk' | 'sales-work' | 'stock-money' | 'insights-setup';

export interface NavMenuItemConfig {
  id: NavTab;
  label: string;
  description: string;
  icon: LucideIcon;
  badge?: number;
}

export interface NavFolderGroupConfig {
  id: NavFolderId;
  title: string;
  icon: LucideIcon;
  items: NavMenuItemConfig[];
  totalBadge: number;
}

export function buildNavFoldersForRole(currentRole: UserRole): NavFolderGroupConfig[] {
  const policy = getRolePolicy(currentRole);

  const pendingApprovalsCount = filterApprovalsForRole(industrialStore.getApprovals(), currentRole).filter(
    a => a.status === 'Pending'
  ).length;

  const pendingEinvoiceCount = canAccessTab(currentRole, 'einvoice')
    ? industrialStore.getInvoices().filter(i => isStatutoryTaxInvoice(i) && i.irnStatus !== 'Generated').length
    : 0;

  const allGroups: Array<{
    id: NavFolderId;
    title: string;
    icon: LucideIcon;
    items: NavMenuItemConfig[];
  }> = [
    {
      id: 'desk',
      title: 'My Desk',
      icon: Compass,
      items: [
        {
          id: 'dashboard',
          label: currentRole === 'Director' ? 'Home Overview' : policy.workspaceLabel,
          description: 'Today’s priorities, cashflow & live work',
          icon: LayoutDashboard
        },
        {
          id: 'approvals',
          label: 'Approvals',
          description: 'Pending yes/no decisions & locks',
          icon: ShieldAlert,
          badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined
        }
      ]
    },
    {
      id: 'sales-work',
      title: 'Sales & Work',
      icon: Briefcase,
      items: [
        {
          id: 'commercial',
          label: 'Sales & Quotes',
          description: 'Inquiries, quotes & order conversions',
          icon: FileText
        },
        {
          id: 'projects',
          label: currentRole === 'Shop Supervisor' ? 'Shop Floor Jobs' : 'Projects & Jobs',
          description: 'Milestones, floor updates & blockers',
          icon: Boxes
        },
        {
          id: 'master-data',
          label: currentRole === 'Sales Lead'
            ? 'Customers'
            : currentRole === 'Procurement Officer'
              ? 'Approved Suppliers'
              : 'Customers & Suppliers',
          description: 'Client contacts, vendors & GST IDs',
          icon: Building2
        }
      ]
    },
    {
      id: 'stock-money',
      title: 'Stock & Money',
      icon: CreditCard,
      items: [
        {
          id: 'inventory',
          label: 'Warehouse Stock',
          description: 'Shelf stock, reserves & low-stock alerts',
          icon: ArrowLeftRight
        },
        {
          id: 'procurement',
          label: currentRole === 'Storekeeper' ? 'Material Requests' : 'Purchases & Orders',
          description: 'Material requests, supplier quotes & POs',
          icon: Briefcase
        },
        {
          id: 'finance',
          label: 'Bills & Budgets',
          description: 'Budgets, customer bills & payables',
          icon: CreditCard
        },
        {
          id: 'einvoice',
          label: 'GST E-Invoice',
          description: 'IRN e-invoices & e-way transit slips',
          icon: Truck,
          badge: pendingEinvoiceCount > 0 ? pendingEinvoiceCount : undefined
        }
      ]
    },
    {
      id: 'insights-setup',
      title: 'Insights & Setup',
      icon: SlidersHorizontal,
      items: [
        {
          id: 'analytics',
          label: 'Business Insights',
          description: 'Profit trends, top clients & receivables',
          icon: TrendingUp
        },
        {
          id: 'reports',
          label: 'Reports',
          description: 'Downloadable sales, stock & account summaries',
          icon: FileSpreadsheet
        },
        {
          id: 'staff',
          label: 'Staff & Logins',
          description: 'User accounts, roles & division access',
          icon: UserPlus
        },
        {
          id: 'settings',
          label: 'Settings',
          description: 'Company profile, rules & backups',
          icon: Settings
        }
      ]
    }
  ];

  return allGroups
    .map(group => {
      const visibleItems = group.items.filter(item => canAccessTab(currentRole, item.id as NavigationTab));
      const totalBadge = visibleItems.reduce((sum, item) => sum + (item.badge ?? 0), 0);
      return {
        ...group,
        items: visibleItems,
        totalBadge
      };
    })
    .filter(group => group.items.length > 0);
}
