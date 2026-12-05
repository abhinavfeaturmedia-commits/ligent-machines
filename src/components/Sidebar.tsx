// Sidebar Navigation Component
// Apple macOS / iPadOS inspired translucent sidebar + accessible mobile navigation drawer

import React, { useEffect, useRef, useState } from 'react';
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
  Globe,
  LogOut,
  Sparkles,
  TrendingUp,
  FileSpreadsheet,
  Truck,
  UserPlus,
  X
} from 'lucide-react';
import { industrialStore } from '../services/store';
import {
  canAccessTab,
  filterApprovalsForRole,
  filterNotificationsForRole,
  getRolePolicy
} from '../services/rbac';
import { NavigationTab } from '../types';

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

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenDemoTour: () => void;
  onNavigateToHome?: () => void;
  onLogout?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenDemoTour,
  onNavigateToHome,
  onLogout,
  isMobileOpen = false,
  onCloseMobile
}) => {
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [, setStoreTick] = useState(0);

  useEffect(() => {
    return industrialStore.subscribe(() => setStoreTick(t => t + 1));
  }, []);

  const currentRole = industrialStore.getCurrentRole();
  const policy = getRolePolicy(currentRole);

  const pendingApprovalsCount = filterApprovalsForRole(industrialStore.getApprovals(), currentRole).filter(
    a => a.status === 'Pending'
  ).length;
  const unreadCountForBell = filterNotificationsForRole(industrialStore.getNotifications(), currentRole).filter(
    n => !n.read
  ).length;
  void unreadCountForBell;
  const pendingEinvoiceCount = canAccessTab(currentRole, 'einvoice')
    ? industrialStore.getInvoices().filter(i => i.irnStatus !== 'Generated').length
    : 0;

  useEffect(() => {
    const dlg = drawerRef.current;
    if (!dlg) return;
    if (isMobileOpen) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [isMobileOpen]);

  const allNavGroups = [
    {
      title: 'My Desk',
      items: [
        { id: 'dashboard', label: currentRole === 'Director' ? 'Home Overview' : policy.workspaceLabel, icon: LayoutDashboard },
        { id: 'approvals', label: 'Approvals', icon: ShieldAlert, badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined },
      ]
    },
    {
      title: 'Sales & Work',
      items: [
        { id: 'commercial', label: 'Sales & Quotes', icon: FileText },
        { id: 'projects', label: currentRole === 'Shop Supervisor' ? 'Shop Floor Jobs' : 'Projects & Jobs', icon: Boxes },
        {
          id: 'master-data',
          label: currentRole === 'Sales Lead'
            ? 'Customers'
            : currentRole === 'Procurement Officer'
              ? 'Approved Suppliers'
              : 'Customers & Suppliers',
          icon: Building2
        },
      ]
    },
    {
      title: 'Stock & Money',
      items: [
        { id: 'inventory', label: 'Warehouse Stock', icon: ArrowLeftRight },
        { id: 'procurement', label: currentRole === 'Storekeeper' ? 'Material Requests' : 'Purchases & Orders', icon: Briefcase },
        { id: 'finance', label: 'Bills & Budgets', icon: CreditCard },
        { id: 'einvoice', label: 'GST E-Invoice', icon: Truck, badge: pendingEinvoiceCount > 0 ? pendingEinvoiceCount : undefined },
      ]
    },
    {
      title: 'Insights & Setup',
      items: [
        { id: 'analytics', label: 'Business Insights', icon: TrendingUp },
        { id: 'reports', label: 'Reports', icon: FileSpreadsheet },
        { id: 'staff', label: 'Staff & Logins', icon: UserPlus },
        { id: 'settings', label: 'Settings', icon: Settings }
      ]
    }
  ];

  const navGroups = allNavGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => canAccessTab(currentRole, item.id as NavigationTab))
    }))
    .filter(group => group.items.length > 0);

  const renderNavContent = (isDrawer: boolean) => (
    <>
      {/* Brand Header */}
      <div className="brand-section" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div className="brand-logo-icon" aria-hidden="true">
            <img
              src="/website_images/ligent-mark.png"
              alt=""
              width="30"
              height="30"
            />
          </div>
          <div className="brand-info">
            <span className="brand-title">LIGENT</span>
            <span className="brand-subtitle">MACHINES ERP</span>
          </div>
        </div>
        {isDrawer && onCloseMobile && (
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close navigation menu"
            autoFocus
            onClick={onCloseMobile}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Grouped Navigation Menu */}
      <nav className="nav-menu" aria-label={isDrawer ? 'Mobile workspace' : 'Primary'}>
        {navGroups.map((group, gIdx) => (
          <div key={gIdx} style={{ marginBottom: '6px' }}>
            <div className="nav-section-title">{group.title}</div>
            <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`nav-item-btn ${isActive ? 'active' : ''}`}
                      onClick={() => onSelectTab(item.id as NavTab)}
                      id={isDrawer ? `drawer-nav-btn-${item.id}` : `nav-btn-${item.id}`}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <span className="nav-icon" aria-hidden="true">
                        <Icon size={16} strokeWidth={isActive ? 2.3 : 1.85} />
                      </span>
                      <span className="nav-text">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="nav-badge">{item.badge}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Compact Guided Help & Mobile Quick Links */}
      <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(15, 23, 42, 0.06)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <button
          type="button"
          className="btn-secondary"
          onClick={onOpenDemoTour}
          style={{
            justifyContent: 'flex-start',
            padding: '8px 12px',
            borderRadius: '10px',
            fontSize: '12px',
            fontWeight: 600,
            width: '100%'
          }}
        >
          <Sparkles size={14} color="#c2410c" aria-hidden="true" />
          <span>Workspace Guide</span>
        </button>
        {isDrawer && onNavigateToHome && (
          <button
            type="button"
            className="btn-ghost"
            onClick={onNavigateToHome}
            style={{ justifyContent: 'flex-start', padding: '7px 10px', fontSize: '11.5px', width: '100%' }}
          >
            <Globe size={13} color="#c2410c" aria-hidden="true" />
            <span>Public Website</span>
          </button>
        )}
        {isDrawer && onLogout && (
          <button
            type="button"
            className="btn-danger"
            onClick={onLogout}
            style={{ justifyContent: 'flex-start', padding: '7px 10px', fontSize: '11.5px', width: '100%', background: 'transparent' }}
          >
            <LogOut size={13} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      <aside className="sidebar" aria-label="Workspace navigation">
        {renderNavContent(false)}
      </aside>

      {/* Responsive Mobile Navigation Drawer (<dialog>) */}
      <dialog
        ref={drawerRef}
        className="mobile-drawer-dialog"
        aria-label="Mobile navigation menu"
        onCancel={(e) => {
          e.preventDefault();
          onCloseMobile?.();
        }}
      >
        <div
          className="mobile-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile?.();
          }}
        >
          <div className="mobile-drawer-sheet">
            {renderNavContent(true)}
          </div>
        </div>
      </dialog>
    </>
  );
};
