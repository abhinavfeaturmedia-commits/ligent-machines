// Shared lazy module loaders & hover/idle prefetch helpers for instant ERP tab switching.
// Each dynamic import is cached by Vite/ES module registry and deduplicated here so repeated hovers are zero-cost.

import type { NavTab } from './navigationConfig';
import { canAccessTab } from '../services/rbac';
import type { NavigationTab, UserRole } from '../types';

export const moduleLoaders = {
  dashboard: () => import('../modules/DashboardView'),
  analytics: () => import('../modules/AnalyticsModule'),
  commercial: () => import('../modules/SalesModule'),
  projects: () => import('../modules/ProjectsModule'),
  inventory: () => import('../modules/InventoryModule'),
  procurement: () => import('../modules/ProcurementModule'),
  finance: () => import('../modules/FinanceModule'),
  einvoice: () => import('../modules/EInvoiceModule'),
  approvals: () => import('../modules/ApprovalsModule'),
  inbox: () => import('../modules/InboxModule'),
  reports: () => import('../modules/ReportsModule'),
  'master-data': () => import('../modules/MasterDataModule'),
  staff: () => import('../modules/StaffManagementModule'),
  settings: () => import('../modules/SettingsModule'),
  briefing: () => import('./DirectorBriefingModal'),
} as const;

const startedPreloads = new Set<NavTab>();

export function preloadModuleForTab(tab: NavTab): void {
  if (startedPreloads.has(tab)) return;
  const loader = moduleLoaders[tab];
  if (!loader) return;
  startedPreloads.add(tab);
  void loader().catch(() => {
    startedPreloads.delete(tab);
  });
}

// Quietly warm up the highest-traffic allowed modules once the browser is idle.
export function scheduleIdleModulePrefetch(role: UserRole): () => void {
  if (typeof window === 'undefined') return () => {};
  const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  if (nav.connection?.saveData) return () => {};

  const candidates: NavTab[] = ['commercial', 'projects', 'finance', 'approvals', 'inventory'];
  const allowed = candidates.filter(tab => canAccessTab(role, tab as NavigationTab)).slice(0, 3);
  if (allowed.length === 0) return () => {};

  let cancelled = false;
  const run = () => {
    if (cancelled) return;
    allowed.forEach((tab, idx) => {
      window.setTimeout(() => {
        if (!cancelled) preloadModuleForTab(tab);
      }, idx * 450);
    });
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof w.requestIdleCallback === 'function') {
    const idleId = w.requestIdleCallback(run, { timeout: 2500 });
    return () => {
      cancelled = true;
      w.cancelIdleCallback?.(idleId);
    };
  }

  const timerId = window.setTimeout(run, 1800);
  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
  };
}
