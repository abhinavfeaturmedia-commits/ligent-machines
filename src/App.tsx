// Ligent Machines Full-Stack Industrial CRM & Operations ERP
// Assembles all modules with 3-Layer Architecture, Design Tokens, and Non-Technical Safeguards

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { LandingPage } from './modules/LandingPage';
import { ToastProvider } from './components/ui/ToastContext';
import { LigentLoader } from './components/ui/LigentLoader';
import { industrialStore } from './services/store';
import { canAccessTab, getRolePolicy } from './services/rbac';
import { fetchSessionStatus, fetchWorkspaceState, signOutStaff } from './services/authClient';
import { appEnv } from './config/env';
import { NavigationIntent, NavigationTab, UserRole } from './types';

const StaffLoginPage = lazy(() =>
  import('./modules/StaffLoginPage').then(m => ({ default: m.StaffLoginPage }))
);
const DashboardView = lazy(() =>
  import('./modules/DashboardView').then(m => ({ default: m.DashboardView }))
);
const AnalyticsModule = lazy(() =>
  import('./modules/AnalyticsModule').then(m => ({ default: m.AnalyticsModule }))
);
const SalesModule = lazy(() =>
  import('./modules/SalesModule').then(m => ({ default: m.SalesModule }))
);
const ProjectsModule = lazy(() =>
  import('./modules/ProjectsModule').then(m => ({ default: m.ProjectsModule }))
);
const InventoryModule = lazy(() =>
  import('./modules/InventoryModule').then(m => ({ default: m.InventoryModule }))
);
const ProcurementModule = lazy(() =>
  import('./modules/ProcurementModule').then(m => ({ default: m.ProcurementModule }))
);
const FinanceModule = lazy(() =>
  import('./modules/FinanceModule').then(m => ({ default: m.FinanceModule }))
);
const EInvoiceModule = lazy(() =>
  import('./modules/EInvoiceModule').then(m => ({ default: m.EInvoiceModule }))
);
const ApprovalsModule = lazy(() =>
  import('./modules/ApprovalsModule').then(m => ({ default: m.ApprovalsModule }))
);
const InboxModule = lazy(() =>
  import('./modules/InboxModule').then(m => ({ default: m.InboxModule }))
);
const ReportsModule = lazy(() =>
  import('./modules/ReportsModule').then(m => ({ default: m.ReportsModule }))
);
const MasterDataModule = lazy(() =>
  import('./modules/MasterDataModule').then(m => ({ default: m.MasterDataModule }))
);
const StaffManagementModule = lazy(() =>
  import('./modules/StaffManagementModule').then(m => ({ default: m.StaffManagementModule }))
);
const SettingsModule = lazy(() =>
  import('./modules/SettingsModule').then(m => ({ default: m.SettingsModule }))
);
const DirectorBriefingModal = lazy(() =>
  import('./components/DirectorBriefingModal').then(m => ({ default: m.DirectorBriefingModal }))
);
const DemoTourModal = lazy(() =>
  import('./components/DemoTourModal').then(m => ({ default: m.DemoTourModal }))
);
const QuickActionsModal = lazy(() =>
  import('./components/QuickActionsModal').then(m => ({ default: m.QuickActionsModal }))
);
const GrnReceivingModal = lazy(() =>
  import('./components/GrnReceivingModal').then(m => ({ default: m.GrnReceivingModal }))
);
const SiteExpenseModal = lazy(() =>
  import('./components/SiteExpenseModal').then(m => ({ default: m.SiteExpenseModal }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/CommandPaletteModal').then(m => ({ default: m.CommandPaletteModal }))
);
const ChangePasswordModal = lazy(() =>
  import('./components/ChangePasswordModal').then(m => ({ default: m.ChangePasswordModal }))
);

export type AppView = 'landing' | 'login' | 'erp';

function resolveViewFromLocation(): AppView {
  const hash = window.location.hash.toLowerCase();
  if (hash === '#login' || hash === '#portal') return 'login';
  if (hash === '#app' || hash === '#erp' || hash === '#dashboard') return 'erp';
  if (hash === '#home') return 'landing';

  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/login' || path === '/portal') return 'login';
  if (path === '/app' || path === '/erp' || path === '/dashboard') return 'erp';
  return 'landing';
}

const WorkspaceFallback: React.FC<{
  label?: string;
  variant?: 'fullscreen' | 'panel';
  showBrandTitle?: boolean;
}> = ({ label = 'Loading workspace...', variant = 'fullscreen', showBrandTitle }) => (
  <LigentLoader label={label} variant={variant} showBrandTitle={showBrandTitle} />
);

export const App: React.FC = () => {
  const [view, setView] = useState<AppView>(resolveViewFromLocation);
  const [authState, setAuthState] = useState<'checking' | 'authenticated' | 'unauthenticated'>('checking');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [currentRole, setCurrentRole] = useState<UserRole>(industrialStore.getCurrentRole());
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [navIntent, setNavIntent] = useState<NavigationIntent | null>(null);
  const [isDirectorBriefingOpen, setIsDirectorBriefingOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const policy = getRolePolicy(currentRole);

  const handleNavigate = (target: NavTab | NavigationIntent) => {
    const roleNow = industrialStore.getCurrentRole();
    const rolePolicy = getRolePolicy(roleNow);
    const targetTab = (typeof target === 'string' ? target : target.tab) as NavigationTab;

    if (!canAccessTab(roleNow, targetTab)) {
      setNavIntent(null);
      setActiveTab(rolePolicy.defaultTab as NavTab);
      return;
    }

    if (typeof target === 'string') {
      if (target === 'briefing') {
        setIsDirectorBriefingOpen(true);
        return;
      }
      setNavIntent(null);
      setActiveTab(target);
    } else {
      if (target.tab === 'briefing') {
        setIsDirectorBriefingOpen(true);
        return;
      }
      setNavIntent(target);
      setActiveTab(target.tab as NavTab);
    }
  };
  const [isDemoTourOpen, setIsDemoTourOpen] = useState(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [grnPreSelectedPo, setGrnPreSelectedPo] = useState<string | undefined>(undefined);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isSearchPaletteOpen, setIsSearchPaletteOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync clean URL path and legacy hash route changes
  useEffect(() => {
    const syncViewFromLocation = () => {
      setView(resolveViewFromLocation());
    };
    window.addEventListener('hashchange', syncViewFromLocation);
    window.addEventListener('popstate', syncViewFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncViewFromLocation);
      window.removeEventListener('popstate', syncViewFromLocation);
    };
  }, []);

  const navigateToView = useCallback((newView: AppView) => {
    setView(newView);
    const targetPath = newView === 'login' ? '/login' : newView === 'erp' ? '/app' : '/';
    if (window.location.protocol !== 'file:' && (window.location.pathname !== targetPath || window.location.hash)) {
      window.history.pushState(null, '', targetPath);
    }
    if (newView === 'landing' || newView === 'login') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const syncAuthenticatedWorkspace = useCallback(async (enterErpOnSuccess = false) => {
    try {
      const session = await fetchSessionStatus();
      setNeedsSetup(session.needsSetup);

      if (session.authenticated && session.user) {
        const workspace = await fetchWorkspaceState();
        industrialStore.hydrateAuthenticatedWorkspace(session.user, workspace);
        setAuthState('authenticated');
        setCurrentRole(session.user.role);
        setActiveTab(prevTab => {
          if (!canAccessTab(session.user!.role, prevTab as NavigationTab)) {
            return getRolePolicy(session.user!.role).defaultTab as NavTab;
          }
          return prevTab;
        });
        if (enterErpOnSuccess || resolveViewFromLocation() === 'login') {
          navigateToView('erp');
        }
      } else {
        industrialStore.clearSessionAndReset();
        setAuthState('unauthenticated');
        if (resolveViewFromLocation() === 'erp') {
          navigateToView('login');
        }
      }
    } catch {
      industrialStore.clearSessionAndReset();
      setAuthState('unauthenticated');
      if (resolveViewFromLocation() === 'erp') {
        navigateToView('login');
      }
    }
  }, [navigateToView]);

  useEffect(() => {
    void syncAuthenticatedWorkspace(false);
  }, [syncAuthenticatedWorkspace]);

  // Flush pending Neon Postgres saves when closing or hiding tab
  useEffect(() => {
    const handlePageHide = () => {
      if (authState === 'authenticated') {
        void industrialStore.flushWorkspaceSave(true);
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [authState]);

  // Enforce strict route guard if an unauthenticated browser attempts /app
  useEffect(() => {
    if (authState === 'unauthenticated' && view === 'erp') {
      navigateToView('login');
    } else if (authState === 'authenticated' && view === 'login') {
      navigateToView('erp');
    }
  }, [authState, view, navigateToView]);

  const handleLogout = async () => {
    await industrialStore.flushWorkspaceSave(true);
    await signOutStaff();
    industrialStore.clearSessionAndReset();
    setAuthState('unauthenticated');
    setIsChangePasswordOpen(false);
    setIsDirectorBriefingOpen(false);
    navigateToView('login');
  };

  // Auto-subscribe to state changes, enforce RBAC route guard on role switches & Ctrl+K shortcut
  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      setCurrentRole(nextRole);
      setActiveTab(prevTab => {
        if (!canAccessTab(nextRole, prevTab as NavigationTab)) {
          setNavIntent(null);
          return getRolePolicy(nextRole).defaultTab as NavTab;
        }
        return prevTab;
      });
      if (!canAccessTab(nextRole, 'briefing')) {
        setIsDirectorBriefingOpen(false);
      }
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
    if (view === 'erp' && typeof currentMeta.title === 'string') {
      document.title = `${currentMeta.title} | Ligent Machines ERP`;
    } else if (view === 'login') {
      document.title = 'Staff Portal Sign In | Ligent Machines';
    } else {
      document.title = 'Ligent Machines — Heavy Machine Foundations, 5-Axis CNC Modernization & Certified Machinery';
    }
  }, [view, currentMeta.title]);

  if (view === 'landing') {
    return (
      <LandingPage
        onNavigateToLogin={() => navigateToView(authState === 'authenticated' ? 'erp' : 'login')}
      />
    );
  }

  if (view === 'login' || authState !== 'authenticated') {
    if (authState === 'checking') {
      return <WorkspaceFallback label="Verifying secure workspace session..." />;
    }
    return (
      <Suspense fallback={<WorkspaceFallback label="Opening Staff Portal..." />}>
        <StaffLoginPage
          needsSetup={needsSetup}
          onLoginSuccess={() => syncAuthenticatedWorkspace(true)}
          onNavigateToHome={() => navigateToView('landing')}
        />
      </Suspense>
    );
  }

  return (
    <ToastProvider>
      <div className="app-container" data-app-env={appEnv.environment}>
        <a href="#main-workspace" className="skip-link">
          Skip to main content
        </a>

        {/* Unified Top Navigation Bar (Brand + 4 Big Folders + Tools) */}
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
          onSearch={(query) => {
            if (query.trim().length > 0 && activeTab === 'dashboard') {
              handleNavigate('inventory');
            }
          }}
          onOpenSearchPalette={() => setIsSearchPaletteOpen(true)}
          onOpenNotifications={() => handleNavigate('inbox')}
          onOpenQuickAction={() => setIsQuickActionOpen(true)}
          onOpenStaffManagement={canAccessTab(currentRole, 'staff') ? () => handleNavigate('staff') : undefined}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onNavigateToHome={() => navigateToView('landing')}
          onLogout={() => {
            void handleLogout();
          }}
        />

        {/* Accessible Mobile Navigation Drawer (<dialog>) */}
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
          onNavigateToHome={() => navigateToView('landing')}
          onLogout={() => {
            void handleLogout();
          }}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Main Content Workspace */}
        <main id="main-workspace" className="main-content" tabIndex={-1}>
          {/* Page Title & Subtitle Strip */}
          <div className="workspace-page-header">
            <div className="page-heading-group">
              <h1 className="page-title">{currentMeta.title}</h1>
              <span className="page-subheading">{currentMeta.subtitle}</span>
            </div>
          </div>

          {/* Dynamic View Display (Strictly Guarded by Role Policy & Lazy-Loaded) */}
          <Suspense fallback={<WorkspaceFallback label="Loading module..." variant="panel" showBrandTitle={false} />}>
            {(activeTab === 'dashboard' || !canAccessTab(currentRole, activeTab as NavigationTab)) && (
              <DashboardView
                onOpenDirectorBriefing={() => {
                  if (canAccessTab(currentRole, 'briefing')) {
                    setIsDirectorBriefingOpen(true);
                  }
                }}
                onNavigateToTab={handleNavigate}
                onOpenGrnModal={(poNumber) => {
                  setGrnPreSelectedPo(poNumber);
                  setIsGrnModalOpen(true);
                }}
                onOpenSiteExpenseModal={() => setIsExpenseModalOpen(true)}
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

        {/* Lazy-Loaded Modals & Wizards */}
        <Suspense fallback={null}>
          {isSearchPaletteOpen && (
            <CommandPaletteModal
              isOpen={isSearchPaletteOpen}
              onClose={() => setIsSearchPaletteOpen(false)}
              onNavigateTo={handleNavigate}
            />
          )}

          {canAccessTab(currentRole, 'briefing') && isDirectorBriefingOpen && (
            <DirectorBriefingModal
              isOpen={isDirectorBriefingOpen}
              onClose={() => setIsDirectorBriefingOpen(false)}
              onNavigateToApprovals={() => {
                setIsDirectorBriefingOpen(false);
                handleNavigate('approvals');
              }}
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
