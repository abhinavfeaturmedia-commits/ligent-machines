// Accessible Mobile Navigation Drawer Component (<dialog>)
// Shares role-aware folder data with the horizontal TopNavFolders bar and preserves NavTab exports.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, LogOut, Sparkles, X } from 'lucide-react';
import { industrialStore } from '../services/store';
import { buildNavFoldersForRole, NavTab } from './navigationConfig';
import { OptimizedPicture } from './ui/OptimizedPicture';

export type { NavTab };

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
  const [dataRevision, setDataRevision] = useState<number>(() => industrialStore.getDataRevision());

  // Stay asleep on desktop when the mobile drawer is closed
  useEffect(() => {
    if (!isMobileOpen) return;
    setDataRevision(industrialStore.getDataRevision());
    return industrialStore.subscribe(() => {
      const nextRev = industrialStore.getDataRevision();
      setDataRevision(prev => (prev === nextRev ? prev : nextRev));
    });
  }, [isMobileOpen]);

  const currentRole = industrialStore.getCurrentRole();
  const navGroups = useMemo(
    () => (isMobileOpen ? buildNavFoldersForRole(currentRole) : []),
    [isMobileOpen, currentRole, dataRevision]
  );

  useEffect(() => {
    const dlg = drawerRef.current;
    if (!dlg) return;
    if (isMobileOpen) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [isMobileOpen]);

  return (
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
          {/* Brand Header */}
          <div className="brand-section" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="brand-logo-icon" aria-hidden="true">
                <OptimizedPicture
                  src="/website_images/ligent-mark.png"
                  alt=""
                  width={30}
                  height={30}
                />
              </div>
              <div className="brand-info">
                <span className="brand-title">LIGENT</span>
                <span className="brand-subtitle">MACHINES ERP</span>
              </div>
            </div>
            {onCloseMobile && (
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
          <nav className="nav-menu" aria-label="Mobile workspace">
            {navGroups.map((group) => (
              <div key={group.id} style={{ marginBottom: '6px' }}>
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
                          onClick={() => onSelectTab(item.id)}
                          id={`drawer-nav-btn-${item.id}`}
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
            {onNavigateToHome && (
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
            {onLogout && (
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
        </div>
      </div>
    </dialog>
  );
};
