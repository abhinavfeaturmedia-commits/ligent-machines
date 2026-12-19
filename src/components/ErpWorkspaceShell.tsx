import React, { useState, useEffect, useCallback, useTransition, lazy, Suspense } from 'react';
import { Eye, X } from 'lucide-react';
import '../styles/components.css';
import '../styles/printDocuments.css';
import { Sidebar, NavTab } from './Sidebar';
import { TopHeader } from './TopHeader';
import { ToastProvider } from './ui/ToastContext';
import { LigentLoader } from './ui/LigentLoader';
import { industrialStore } from '../services/store';
import { canAccessTab, getRolePolicy } from '../services/rbac';
import { fetchWorkspaceState, signOutStaff, type WorkspaceLoadResponse } from '../services/authClient';
import { appEnv } from '../config/env';
import { NavigationIntent, NavigationTab, UserProfile, UserRole } from '../types';
import { getDefaultBriefingMode, shouldAutoOpenBriefing } from './briefing/briefingPrefs';
import { moduleLoaders, scheduleIdleModulePrefetch } from './modulePreloaders';

const DashboardView = lazy(() =>
  moduleLoaders.dashboard().then(m => ({ default: m.DashboardView }))
);
const AnalyticsModule = lazy(() =>
  moduleLoaders.analytics().then(m => ({ default: m.AnalyticsModule }))
);
const SalesModule = lazy(() =>
  moduleLoaders.commercial().then(m => ({ default: m.SalesModule }))
);
const ProjectsModule = lazy(() =>
  moduleLoaders.projects().then(m => ({ default: m.ProjectsModule }))
);
const InventoryModule = lazy(() =>
  moduleLoaders.inventory().then(m => ({ default: m.InventoryModule }))
);
const ProcurementModule = lazy(() =>
  moduleLoaders.procurement().then(m => ({ default: m.ProcurementModule }))
);
const FinanceModule = lazy(() =>
  moduleLoaders.finance().then(m => ({ default: m.FinanceModule }))
);
const EInvoiceModule = lazy(() =>
  moduleLoaders.einvoice().then(m => ({ default: m.EInvoiceModule }))
);
const ApprovalsModule = lazy(() =>
  moduleLoaders.approvals().then(m => ({ default: m.ApprovalsModule }))
);
const InboxModule = lazy(() =>
  moduleLoaders.inbox().then(m => ({ default: m.InboxModule }))
);
const ReportsModule = lazy(() =>
  moduleLoaders.reports().then(m => ({ default: m.ReportsModule }))
);
const MasterDataModule = lazy(() =>
  moduleLoaders['master-data']().then(m => ({ default: m.MasterDataModule }))
);
const StaffManagementModule = lazy(() =>
  moduleLoaders.staff().then(m => ({ default: m.StaffManagementModule }))
);
const SettingsModule = lazy(() =>
  moduleLoaders.settings().then(m => ({ default: m.SettingsModule }))
);
const DirectorBriefingModal = lazy(() =>
  moduleLoaders.briefing().then(m => ({ default: m.DirectorBriefingModal }))
);
const DemoTourModal = lazy(() =>
  import('./DemoTourModal').then(m => ({ default: m.DemoTourModal }))
);
const QuickActionsModal = lazy(() =>
  import('./QuickActionsModal').then(m => ({ default: m.QuickActionsModal }))
);
const GrnReceivingModal = lazy(() =>
  import('./GrnReceivingModal').then(m => ({ default: m.GrnReceivingModal }))
);
const SiteExpenseModal = lazy(() =>
  import('./SiteExpenseModal').then(m => ({ default: m.SiteExpenseModal }))
);
const CommandPaletteModal = lazy(() =>
  import('./CommandPaletteModal').then(m => ({ default: m.CommandPaletteModal }))
);
const ChangePasswordModal = lazy(() =>
  import('./ChangePasswordModal').then(m => ({ default: m.ChangePasswordModal }))
);

let hasInjectedMonoFont = false;
function ensureErpMonoFont(): void {
  if (hasInjectedMonoFont || typeof document === 'undefined') return;
  hasInjectedMonoFont = true;
  if (document.querySelector('link[data-erp-mono-font="true"]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.dataset.erpMonoFont = 'true';
  link.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&display=swap';
  document.head.appendChild(link);
}

interface ErpWorkspaceShellProps {
  authenticatedUser: UserProfile;
  initialWorkspace?: WorkspaceLoadResponse | null;
  onNavigateToHome: () => void;
  onLoggedOut: () => void;
}

export const ErpWorkspaceShell: React.FC<ErpWorkspaceShellProps> = ({
  authenticatedUser,
  initialWorkspace,
  onNavigateToHome,
  onLoggedOut
}) => {
  const [workspaceReady, setWorkspaceReady] = useState<boolean>(() => {
    const existing = industrialStore.getCurrentUser();
    return Boolean(existing.id && existing.id === authenticatedUser.id);
  });
  const [workspaceError, setWorkspaceError] = useState('');
  const [currentRole, setCurrentRole] = useState<UserRole>(authenticatedUser.role);
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    const policy = getRolePolicy(authenticatedUser.role);
    return policy.defaultTab as NavTab;
  });
  const [navIntent, setNavIntent] = useState<NavigationIntent | null>(null);
  const [isDirectorBriefingOpen, setIsDirectorBriefingOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isDemoTourOpen, setIsDemoTourOpen] = useState(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [grnPreSelectedPo, setGrnPreSelectedPo] = useState<string | undefined>(undefined);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isSearchPaletteOpen, setIsSearchPaletteOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => industrialStore.isPreviewModeActive());
  const [isPreviewSwitching, setIsPreviewSwitching] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    ensureErpMonoFont();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      try {
        const snapshot = initialWorkspace ?? await fetchWorkspaceState();
        if (cancelled) return;
        industrialStore.hydrateAuthenticatedWorkspace(authenticatedUser, snapshot);
        setCurrentRole(authenticatedUser.role);
        setActiveTab(prevTab => {
          if (!canAccessTab(authenticatedUser.role, prevTab as NavigationTab)) {
            return getRolePolicy(authenticatedUser.role).defaultTab as NavTab;
          }
          return prevTab;
        });
        setWorkspaceError('');
        setWorkspaceReady(true);
      } catch (err: any) {
        if (cancelled) return;
        setWorkspaceError(err?.message || 'Unable to load workspace state.');
      }
    };

    const existing = industrialStore.getCurrentUser();
    if (existing.id === authenticatedUser.id && initialWorkspace) {
      industrialStore.hydrateAuthenticatedWorkspace(authenticatedUser, initialWorkspace);
      setWorkspaceReady(true);
      return;
    }

    if (existing.id !== authenticatedUser.id) {
      void hydrate();
    } else {
      setWorkspaceReady(true);
    }

    return () => {
      cancelled = true;
    };
  }, [authenticatedUser, initialWorkspace]);

  // Flush pending Neon Postgres saves when closing or hiding tab
  useEffect(() => {
    const handlePageHide = () => {
      void industrialStore.flushWorkspaceSave(true);
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  // Auto-subscribe to role updates & Ctrl+K shortcut
  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      const nextPreview = industrialStore.isPreviewModeActive();
      setCurrentRole(prev => (prev === nextRole ? prev : nextRole));
      setIsPreviewMode(prev => (prev === nextPreview ? prev : nextPreview));
      setActiveTab(prevTab => {
        if (!canAccessTab(nextRole, prevTab as NavigationTab)) {
          setNavIntent(null);
          return getRolePolicy(nextRole).defaultTab as NavTab;
        }
        return prevTab;
      });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unsub();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Smart auto-open 60s Morning (< 4 PM) or Evening (>= 4 PM) Briefing once per user/period
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const modeNow = getDefaultBriefingMode();
    if (!shouldAutoOpenBriefing(authenticatedUser.id, modeNow)) return;
    const timer = window.setTimeout(() => {
      if (shouldAutoOpenBriefing(authenticatedUser.id, getDefaultBriefingMode())) {
        setIsDirectorBriefingOpen(true);
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [authenticatedUser.id]);

  // Quietly prefetch high-traffic modules during idle time once the dashboard settles
  useEffect(() => {
    if (!workspaceReady) return;
    return scheduleIdleModulePrefetch(currentRole);
  }, [workspaceReady, currentRole]);

  const policy = getRolePolicy(currentRole);

  const handleNavigate = useCallback((target: NavTab | NavigationIntent) => {
    const roleNow = industrialStore.getCurrentRole();
    const rolePolicy = getRolePolicy(roleNow);
    const targetTab = (typeof target === 'string' ? target : target.tab) as NavigationTab;

    if (targetTab === 'briefing') {
      setNavIntent(null);
      setIsDirectorBriefingOpen(true);
      return;
    }

    if (!canAccessTab(roleNow, targetTab)) {
      startTransition(() => {
        setNavIntent(null);
        setActiveTab(rolePolicy.defaultTab as NavTab);
      });
      return;
    }

    startTransition(() => {
      if (typeof target === 'string') {
        setNavIntent(null);
        setActiveTab(target);
      } else {
        setNavIntent(target);
        setActiveTab(target.tab as NavTab);
      }
    });
  }, []);

  const handleOpenBriefing = useCallback(() => {
    setIsDirectorBriefingOpen(true);
  }, []);

  const handleOpenGrnModal = useCallback((poNumber?: string) => {
    setGrnPreSelectedPo(poNumber);
    setIsGrnModalOpen(true);
  }, []);

  const handleOpenSiteExpenseModal = useCallback(() => {
    setIsExpenseModalOpen(true);
  }, []);

  const handleTogglePreviewMode = useCallback(async () => {
    if (isPreviewSwitching) return;
    if (industrialStore.isPreviewModeActive()) {
      industrialStore.exitPreviewMode();
      setIsPreviewMode(false);
      return;
    }
    setIsPreviewSwitching(true);
    try {
      const { buildSamplePreviewSnapshot } = await import('../data/samplePreviewData');
      const snapshot = buildSamplePreviewSnapshot({
        systemSettings: industrialStore.getSystemSettings(),
        actorName: industrialStore.getCurrentUser().name
      });
      await industrialStore.enterPreviewMode(snapshot);
      setIsPreviewMode(true);
    } finally {
      setIsPreviewSwitching(false);
    }
  }, [isPreviewSwitching]);

  const handleLogout = async () => {
    await industrialStore.flushWorkspaceSave(true);
    await signOutStaff();
    industrialStore.clearSessionAndReset();
    setIsChangePasswordOpen(false);
    setIsDirectorBriefingOpen(false);
    onLoggedOut();
  };

  const tabMeta: Record<NavTab, { title: React.ReactNode; subtitle: string }> = {
    dashboard: {
      title: policy.dashboardTitle,
      subtitle: policy.dashboardSubtitle
    },
    analytics: {
      title: 'Business Insights',
      subtitle: 'Clear view of profit trends, top customers, and payment health'
    },
    commercial: {
      title: 'Sales & Quotes',
      subtitle: 'Track customer inquiries, prepare price quotes, and convert orders'
    },
    projects: {
      title: 'Projects & Jobs',
      subtitle: 'Follow daily progress, milestones, site photos, and blockers'
    },
    inventory: {
      title: 'Warehouse Stock',
      subtitle: 'Check what is on the shelf, reserve materials, and avoid duplicate buying'
    },
    procurement: {
      title: 'Purchases & POs',
      subtitle: 'Review material requests, compare suppliers, and keep spending within budget'
    },
    finance: {
      title: 'Bills & Budgets',
      subtitle: 'Track project budgets, customer bills, payments due, and supplier bills'
    },
    einvoice: {
      title: 'E-Invoice & E-Way Bill',
      subtitle: 'Generate GST e-invoices and truck transit slips in one click'
    },
    approvals: {
      title: 'Approvals',
      subtitle: 'Review discount requests, material needs, and over-budget orders'
    },
    inbox: {
      title: 'Alerts & Inbox',
      subtitle: 'Important updates, overdue alerts, and project blockers'
    },
    reports: {
      title: 'Reports',
      subtitle: 'Download clean summaries for sales, projects, stock, and accounts'
    },
    briefing: {
      title: 'Director Briefing',
      subtitle: 'Quick daily summary of risks, cashflow, and decisions needed'
    },
    'master-data': {
      title: 'Customers & Vendors',
      subtitle: 'Client contacts, approved suppliers, tax IDs, and team directory'
    },
    staff: {
      title: 'Staff & Logins',
      subtitle: 'Add staff members, allocate login emails and passwords, and manage division access'
    },
    settings: {
      title: 'Settings',
      subtitle: 'Company profile, approval limits, document numbering, and backups'
    }
  };

  const currentMeta = tabMeta[activeTab] || tabMeta.dashboard;

  useEffect(() => {
    if (typeof currentMeta.title === 'string') {
      document.title = `${currentMeta.title} | Ligent Machines ERP`;
    }
  }, [currentMeta.title]);

  if (workspaceError) {
    return (
      <div className="lm-loader lm-loader-fullscreen">
        <p className="lm-loader-label" style={{ color: '#991b1b', fontWeight: 700 }}>{workspaceError}</p>
        <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
          Retry Loading Workspace
        </button>
      </div>
    );
  }

  if (!workspaceReady) {
    return <LigentLoader label="Syncing live operations workspace..." variant="fullscreen" />;
  }

  return (
    <ToastProvider>
      <div className="app-container" data-app-env={appEnv.environment}>
        <a href="#main-workspace" className="skip-link">
          Skip to main content
        </a>

        <TopHeader
          activeTab={activeTab}
          onSelectTab={(tab) => {
            handleNavigate(tab);
            setIsMobileMenuOpen(false);
          }}
          onOpenDemoTour={() => {
            setIsMobileMenuOpen(false);
            setIsDemoTourOpen(true);
          }}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          isMobileMenuOpen={isMobileMenuOpen}
          isPreviewMode={isPreviewMode}
          onTogglePreviewMode={() => {
            void handleTogglePreviewMode();
          }}
          onSearch={(query) => {
            if (query.trim().length > 0 && activeTab === 'dashboard') {
              handleNavigate('inventory');
            }
          }}
          onOpenSearchPalette={() => setIsSearchPaletteOpen(true)}
          onOpenBriefing={handleOpenBriefing}
          onOpenNotifications={() => handleNavigate('inbox')}
          onOpenQuickAction={() => setIsQuickActionOpen(true)}
          onOpenStaffManagement={canAccessTab(currentRole, 'staff') ? () => handleNavigate('staff') : undefined}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onNavigateToHome={onNavigateToHome}
          onLogout={() => {
            void handleLogout();
          }}
        />

        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            handleNavigate(tab);
            setIsMobileMenuOpen(false);
          }}
          onOpenDemoTour={() => {
            setIsMobileMenuOpen(false);
            setIsDemoTourOpen(true);
          }}
          onNavigateToHome={onNavigateToHome}
          onLogout={() => {
            void handleLogout();
          }}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <main id="main-workspace" className="main-content" tabIndex={-1}>
          {isPreviewMode && (
            <div className="preview-mode-banner" role="status" aria-live="polite">
              <div className="preview-mode-banner-copy">
                <span className="preview-mode-pill">
                  <Eye size={12} aria-hidden="true" />
                  <span>Preview Mode</span>
                </span>
                <span>
                  Showing realistic sample entries across all 4 divisions. Nothing you change is saved to your live database.
                </span>
              </div>
              <button
                type="button"
                id="btn-exit-preview-mode"
                className="preview-mode-exit-btn"
                onClick={() => {
                  industrialStore.exitPreviewMode();
                  setIsPreviewMode(false);
                }}
              >
                <X size={13} aria-hidden="true" />
                <span>Exit Preview</span>
              </button>
            </div>
          )}

          <div className="workspace-page-header">
            <div className="page-heading-group">
              <h1 className="page-title">{currentMeta.title}</h1>
              <span className="page-subheading">{currentMeta.subtitle}</span>
            </div>
          </div>

          <Suspense fallback={<LigentLoader label="Loading module..." variant="panel" showBrandTitle={false} />}>
            {(activeTab === 'dashboard' || !canAccessTab(currentRole, activeTab as NavigationTab)) && (
              <DashboardView
                onOpenDirectorBriefing={handleOpenBriefing}
                onNavigateToTab={handleNavigate}
                onOpenGrnModal={handleOpenGrnModal}
                onOpenSiteExpenseModal={handleOpenSiteExpenseModal}
              />
            )}

            {activeTab === 'analytics' && canAccessTab(currentRole, 'analytics') && (
              <AnalyticsModule onNavigateToTab={handleNavigate} />
            )}

            {activeTab === 'commercial' && canAccessTab(currentRole, 'commercial') && (
              <SalesModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'commercial' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'projects' && canAccessTab(currentRole, 'projects') && (
              <ProjectsModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'projects' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'inventory' && canAccessTab(currentRole, 'inventory') && (
              <InventoryModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'inventory' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'procurement' && canAccessTab(currentRole, 'procurement') && (
              <ProcurementModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'procurement' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'finance' && canAccessTab(currentRole, 'finance') && (
              <FinanceModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'finance' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'einvoice' && canAccessTab(currentRole, 'einvoice') && (
              <EInvoiceModule
                onNavigateToTab={handleNavigate}
                preSelectedInvoiceId={navIntent?.tab === 'einvoice' ? navIntent.invoiceId : undefined}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'approvals' && canAccessTab(currentRole, 'approvals') && (
              <ApprovalsModule onNavigateToTab={handleNavigate} />
            )}
            {activeTab === 'inbox' && canAccessTab(currentRole, 'inbox') && (
              <InboxModule onNavigateToTab={handleNavigate} />
            )}
            {activeTab === 'reports' && canAccessTab(currentRole, 'reports') && (
              <ReportsModule onNavigateToTab={handleNavigate} />
            )}
            {activeTab === 'master-data' && canAccessTab(currentRole, 'master-data') && (
              <MasterDataModule
                onNavigateToTab={handleNavigate}
                navIntent={navIntent?.tab === 'master-data' ? navIntent : null}
                onClearIntent={() => setNavIntent(null)}
              />
            )}
            {activeTab === 'staff' && canAccessTab(currentRole, 'staff') && (
              <StaffManagementModule />
            )}
            {activeTab === 'settings' && canAccessTab(currentRole, 'settings') && (
              <SettingsModule onNavigateToTab={handleNavigate} />
            )}
          </Suspense>
        </main>

        <Suspense fallback={null}>
          {isSearchPaletteOpen && (
            <CommandPaletteModal
              isOpen={isSearchPaletteOpen}
              onClose={() => setIsSearchPaletteOpen(false)}
              onNavigateTo={handleNavigate}
            />
          )}

          {isDirectorBriefingOpen && (
            <DirectorBriefingModal
              isOpen={isDirectorBriefingOpen}
              onClose={() => setIsDirectorBriefingOpen(false)}
              onNavigateToApprovals={() => {
                setIsDirectorBriefingOpen(false);
                handleNavigate('approvals');
              }}
              onNavigateToTab={handleNavigate}
            />
          )}

          {isDemoTourOpen && (
            <DemoTourModal
              isOpen={isDemoTourOpen}
              onClose={() => setIsDemoTourOpen(false)}
              onNavigateToTab={handleNavigate}
            />
          )}

          {isQuickActionOpen && (
            <QuickActionsModal
              isOpen={isQuickActionOpen}
              onClose={() => setIsQuickActionOpen(false)}
              onNavigateTo={handleNavigate}
              onOpenQuotationWizard={() => handleNavigate({ tab: 'commercial', subTab: 'quotes', openCreateModal: true })}
              onOpenStockCheck={() => handleNavigate('inventory')}
              onOpenGrnModal={() => {
                setGrnPreSelectedPo(undefined);
                setIsGrnModalOpen(true);
              }}
              onOpenSiteExpenseModal={() => setIsExpenseModalOpen(true)}
            />
          )}

          {isGrnModalOpen && (
            <GrnReceivingModal
              isOpen={isGrnModalOpen}
              initialPoNumber={grnPreSelectedPo}
              onClose={() => {
                setIsGrnModalOpen(false);
                setGrnPreSelectedPo(undefined);
              }}
            />
          )}

          {isExpenseModalOpen && (
            <SiteExpenseModal
              isOpen={isExpenseModalOpen}
              onClose={() => setIsExpenseModalOpen(false)}
            />
          )}

          {isChangePasswordOpen && (
            <ChangePasswordModal
              isOpen={isChangePasswordOpen}
              onClose={() => setIsChangePasswordOpen(false)}
              userEmail={industrialStore.getCurrentUser().email}
            />
          )}
        </Suspense>
      </div>
    </ToastProvider>
  );
};
