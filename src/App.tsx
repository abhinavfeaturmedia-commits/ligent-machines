// Ligent Machines Full-Stack Industrial CRM & Operations ERP
// Lightweight Root Router Shell: Public Landing loads standalone; Login and ERP load lazily on demand.

import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { LandingPage } from './modules/LandingPage';
import { LigentLoader } from './components/ui/LigentLoader';
import { fetchSessionStatus } from './services/publicApi';
import type { WorkspaceLoadResponse } from './services/authClient';
import type { UserProfile } from './types';

const loadStaffLoginPage = () => import('./modules/StaffLoginPage');
const loadErpWorkspaceShell = () => import('./components/ErpWorkspaceShell');

const StaffLoginPage = lazy(() =>
  loadStaffLoginPage().then(m => ({ default: m.StaffLoginPage }))
);
const ErpWorkspaceShell = lazy(() =>
  loadErpWorkspaceShell().then(m => ({ default: m.ErpWorkspaceShell }))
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

export const App: React.FC = () => {
  const [view, setView] = useState<AppView>(resolveViewFromLocation);
  const [authState, setAuthState] = useState<'checking' | 'authenticated' | 'unauthenticated'>('checking');
  const [authenticatedUser, setAuthenticatedUser] = useState<UserProfile | null>(null);
  const [initialWorkspace, setInitialWorkspace] = useState<WorkspaceLoadResponse | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const sessionCheckStartedRef = useRef(false);
  const checkedSetupRef = useRef(false);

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

  const syncSession = useCallback(async (options?: {
    enterErpOnSuccess?: boolean;
    includeSetup?: boolean;
    preloadWorkspaceData?: boolean;
  }) => {
    sessionCheckStartedRef.current = true;
    try {
      const session = await fetchSessionStatus({ includeSetup: options?.includeSetup });
      if (options?.includeSetup) {
        checkedSetupRef.current = true;
      }
      setNeedsSetup(session.needsSetup);

      if (session.authenticated && session.user) {
        setAuthenticatedUser(session.user);
        setAuthState('authenticated');

        const currentRoute = resolveViewFromLocation();
        if (options?.enterErpOnSuccess || currentRoute === 'erp' || currentRoute === 'login') {
          if (options?.preloadWorkspaceData) {
            const [, workspace] = await Promise.all([
              loadErpWorkspaceShell(),
              import('./services/authClient').then(m => m.fetchWorkspaceState()),
            ]);
            setInitialWorkspace(workspace);
          } else {
            void loadErpWorkspaceShell();
          }
          if (options?.enterErpOnSuccess || currentRoute === 'login') {
            navigateToView('erp');
          }
        } else {
          // Quietly warm ERP chunk only if user is already signed in
          void loadErpWorkspaceShell();
        }
      } else {
        setAuthenticatedUser(null);
        setInitialWorkspace(null);
        setAuthState('unauthenticated');
        if (resolveViewFromLocation() === 'erp') {
          navigateToView('login');
        }
      }
    } catch {
      setAuthenticatedUser(null);
      setInitialWorkspace(null);
      setAuthState('unauthenticated');
      if (resolveViewFromLocation() === 'erp') {
        navigateToView('login');
      }
    }
  }, [navigateToView]);

  // Immediate session check on /login or /app; deferred until idle on public / homepage so LCP is uncontested
  useEffect(() => {
    if (view === 'login') {
      if (authState === 'checking' || !checkedSetupRef.current) {
        void syncSession({
          includeSetup: true,
          preloadWorkspaceData: false,
        });
      }
      return;
    }

    if (view === 'erp') {
      if (authState !== 'authenticated' || !initialWorkspace) {
        void syncSession({
          includeSetup: false,
          preloadWorkspaceData: true,
        });
      }
      return;
    }

    if (sessionCheckStartedRef.current) return;

    let idleId: number | undefined;
    let fallbackTimer: number | undefined;

    const runIdleSessionCheck = () => {
      if (!sessionCheckStartedRef.current) {
        void syncSession({ includeSetup: false, preloadWorkspaceData: false });
      }
    };

    const win =
      typeof window !== 'undefined'
        ? (window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
          })
        : undefined;

    if (win?.requestIdleCallback) {
      idleId = win.requestIdleCallback(runIdleSessionCheck, { timeout: 1400 });
    } else if (win) {
      fallbackTimer = win.setTimeout(runIdleSessionCheck, 900);
    }

    return () => {
      if (idleId !== undefined && win?.cancelIdleCallback) {
        win.cancelIdleCallback(idleId);
      }
      if (fallbackTimer !== undefined && win) {
        win.clearTimeout(fallbackTimer);
      }
    };
  }, [view, authState, initialWorkspace, syncSession]);

  // Enforce strict route guard if an unauthenticated browser attempts /app
  useEffect(() => {
    if (authState === 'unauthenticated' && view === 'erp') {
      navigateToView('login');
    } else if (authState === 'authenticated' && view === 'login') {
      navigateToView('erp');
    }
  }, [authState, view, navigateToView]);

  // Document title sync for public & login views (ERP shell sets per-tab titles when mounted)
  useEffect(() => {
    if (view === 'login') {
      document.title = 'Staff Portal Sign In | Ligent Machines';
    } else if (view === 'landing') {
      document.title = 'Ligent Machines — Heavy Machine Foundations, 5-Axis CNC Modernization & Certified Machinery';
    }
  }, [view]);

  const handlePrefetchStaffPortal = useCallback(() => {
    if (authState === 'authenticated') {
      void loadErpWorkspaceShell();
    } else {
      void loadStaffLoginPage();
      if (!sessionCheckStartedRef.current) {
        void syncSession({ includeSetup: true });
      }
    }
  }, [authState, syncSession]);

  if (view === 'landing') {
    return (
      <LandingPage
        onPrefetchLogin={handlePrefetchStaffPortal}
        onNavigateToLogin={() => navigateToView(authState === 'authenticated' ? 'erp' : 'login')}
      />
    );
  }

  if (view === 'login' || authState !== 'authenticated' || !authenticatedUser) {
    if (authState === 'checking') {
      return <LigentLoader label="Verifying secure workspace session..." variant="fullscreen" />;
    }
    return (
      <Suspense fallback={<LigentLoader label="Opening Staff Portal..." variant="fullscreen" />}>
        <StaffLoginPage
          needsSetup={needsSetup}
          onLoginSuccess={() =>
            syncSession({
              enterErpOnSuccess: true,
              preloadWorkspaceData: true,
            })
          }
          onNavigateToHome={() => navigateToView('landing')}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<LigentLoader label="Loading operations workspace..." variant="fullscreen" />}>
      <ErpWorkspaceShell
        authenticatedUser={authenticatedUser}
        initialWorkspace={initialWorkspace}
        onNavigateToHome={() => navigateToView('landing')}
        onLoggedOut={() => {
          setAuthenticatedUser(null);
          setInitialWorkspace(null);
          setAuthState('unauthenticated');
          navigateToView('login');
        }}
      />
    </Suspense>
  );
};
