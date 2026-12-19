// Unified Floating Capsule Top Navigation Header Component
// Inspired by clean pill-capsule navbars: Brand + 4 Big Folders + 2-Line Division + Circle Tools + Primary CTA

import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import {
  Search,
  Bell,
  ChevronDown,
  Check,
  Sparkles,
  Globe,
  Building2,
  Lock,
  LogOut,
  Menu,
  KeyRound,
  UserPlus,
  ArrowRight,
  Sun,
  Moon,
  Eye
} from 'lucide-react';
import { UserRole, BusinessScope } from '../types';
import { industrialStore } from '../services/store';
import { filterNotificationsForRole } from '../services/rbac';
import { getDefaultBriefingMode } from './briefing/briefingPrefs';
import { getBriefingBadgeCount } from './briefing/briefingHelpers';
import { CrmPopover } from './ui/CrmPopover';
import { buildSafeAnchorName, anchorTriggerStyle } from '../utils/popoverPosition';
import { buildNavFoldersForRole, NavTab } from './navigationConfig';
import { TopNavFolders } from './TopNavFolders';
import { OptimizedPicture } from './ui/OptimizedPicture';

interface TopHeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenDemoTour: () => void;
  onSearch: (query: string) => void;
  onOpenNotifications: () => void;
  onOpenBriefing?: () => void;
  onOpenQuickAction: () => void;
  onOpenSearchPalette?: () => void;
  onOpenStaffManagement?: () => void;
  onOpenChangePassword?: () => void;
  onNavigateToHome?: () => void;
  onLogout?: () => void;
  onOpenMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
  isPreviewMode?: boolean;
  onTogglePreviewMode?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onSelectTab,
  onOpenDemoTour,
  onSearch,
  onOpenNotifications,
  onOpenBriefing,
  onOpenQuickAction,
  onOpenSearchPalette,
  onOpenStaffManagement,
  onOpenChangePassword,
  onNavigateToHome,
  onLogout,
  onOpenMobileMenu,
  isMobileMenuOpen = false,
  isPreviewMode = false,
  onTogglePreviewMode
}) => {
  const [currentUser, setCurrentUser] = useState(() => industrialStore.getCurrentUser());
  const [currentRole, setCurrentRole] = useState<UserRole>(() => industrialStore.getCurrentRole());
  const [businessScope, setBusinessScope] = useState<BusinessScope>(() => industrialStore.getBusinessScope());
  const [dataRevision, setDataRevision] = useState<number>(() => industrialStore.getDataRevision());
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isBusinessDropdownOpen, setIsBusinessDropdownOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');
  const [isNavCollapsed, setIsNavCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 960 : false
  );

  const capsuleRef = useRef<HTMLDivElement>(null);
  const requiredWideWidthRef = useRef<number>(0);

  const businessReactId = useId();
  const roleReactId = useId();
  const businessAnchor = useMemo(() => buildSafeAnchorName('hdr-biz', businessReactId), [businessReactId]);
  const roleAnchor = useMemo(() => buildSafeAnchorName('hdr-role', roleReactId), [roleReactId]);

  const businessTriggerRef = useRef<HTMLButtonElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);

  const unreadCount = useMemo(
    () =>
      filterNotificationsForRole(industrialStore.getNotifications(), currentRole).filter(
        n => !n.read
      ).length,
    [currentRole, dataRevision]
  );
  const briefingMode = getDefaultBriefingMode();
  const hasBriefingTrigger = Boolean(onOpenBriefing);
  const briefingCount = useMemo(
    () => (hasBriefingTrigger ? getBriefingBadgeCount(briefingMode) : 0),
    [hasBriefingTrigger, briefingMode, dataRevision, currentRole, businessScope]
  );
  const businessUnits = industrialStore.getBusinessUnits();
  const isDirector = currentRole === 'Director';
  const canSwitchDivision = isDirector || currentUser.assignedBusiness === 'ALL';
  const navFolders = useMemo(
    () => buildNavFoldersForRole(currentRole),
    [currentRole, dataRevision]
  );

  useEffect(() => {
    const unsubscribe = industrialStore.subscribe(() => {
      const nextUser = industrialStore.getCurrentUser();
      const nextRole = industrialStore.getCurrentRole();
      const nextScope = industrialStore.getBusinessScope();
      const nextRevision = industrialStore.getDataRevision();
      setCurrentUser(prev =>
        prev.id === nextUser.id &&
        prev.name === nextUser.name &&
        prev.role === nextUser.role &&
        prev.assignedBusiness === nextUser.assignedBusiness &&
        prev.avatar === nextUser.avatar &&
        prev.designation === nextUser.designation &&
        prev.email === nextUser.email
          ? prev
          : nextUser
      );
      setCurrentRole(prev => (prev === nextRole ? prev : nextRole));
      setBusinessScope(prev => (prev === nextScope ? prev : nextScope));
      setDataRevision(prev => (prev === nextRevision ? prev : nextRevision));
    });
    return unsubscribe;
  }, []);

  // Re-evaluate inline horizontal fit when role changes
  useEffect(() => {
    requiredWideWidthRef.current = 0;
    if (typeof window !== 'undefined' && window.innerWidth > 960) {
      setIsNavCollapsed(false);
    }
  }, [currentRole]);

  // Adaptive ResizeObserver safeguard on the floating capsule: collapses folders if space gets tight
  useEffect(() => {
    const capsuleEl = capsuleRef.current;
    if (!capsuleEl || typeof ResizeObserver === 'undefined') return;

    const evaluateFit = () => {
      if (window.innerWidth <= 960) {
        setIsNavCollapsed(true);
        return;
      }
      if (!isNavCollapsed) {
        if (capsuleEl.scrollWidth > capsuleEl.clientWidth + 2) {
          requiredWideWidthRef.current = capsuleEl.scrollWidth;
          setIsNavCollapsed(true);
        } else {
          requiredWideWidthRef.current = capsuleEl.scrollWidth;
        }
      } else {
        const needed = requiredWideWidthRef.current;
        if (needed === 0 || capsuleEl.clientWidth >= needed + 16) {
          setIsNavCollapsed(false);
        }
      }
    };

    const rafId = requestAnimationFrame(evaluateFit);
    const observer = new ResizeObserver(() => evaluateFit());
    observer.observe(capsuleEl);
    window.addEventListener('resize', evaluateFit);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', evaluateFit);
    };
  }, [isNavCollapsed, currentRole]);

  const handleScopeChange = (scope: BusinessScope) => {
    industrialStore.setBusinessScope(scope);
    setIsBusinessDropdownOpen(false);
  };

  const activeUnit = businessUnits.find(u => u.name === businessScope);

  return (
    <header className={`top-header ${isNavCollapsed ? 'is-nav-collapsed' : ''}`}>
      <div ref={capsuleRef} className="top-capsule-bar">
        {/* Left: Mobile Drawer Button + Brand */}
        <div className="top-navbar-left">
          {onOpenMobileMenu && (
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={isMobileMenuOpen}
              onClick={onOpenMobileMenu}
            >
              <Menu size={16} />
            </button>
          )}

          <button
            type="button"
            className="top-brand-trigger"
            onClick={() => onSelectTab('dashboard')}
            aria-label="Go to Home Overview"
          >
            <div className="brand-logo-icon top-brand-mark" aria-hidden="true">
              <OptimizedPicture
                src="/website_images/ligent-mark.png"
                alt=""
                width={24}
                height={24}
              />
            </div>
            <div className="brand-info">
              <span className="brand-title">LIGENT</span>
              <span className="brand-subtitle">MACHINES ERP</span>
            </div>
          </button>
        </div>

        {/* Center: Clean Horizontal 4 Big Folders */}
        {!isNavCollapsed && (
          <TopNavFolders
            folders={navFolders}
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            onOpenDemoTour={onOpenDemoTour}
            isCollapsed={isNavCollapsed}
          />
        )}

        {/* Right: 2-Line Division + Circle Tools (Search, Alerts, Profile) + Primary Quick Add CTA */}
        <div className="header-actions-group top-capsule-actions">
          {/* 1. COMPACT 2-LINE DIVISION SWITCHER */}
          {canSwitchDivision ? (
            <div style={{ position: 'relative' }}>
              <button
                ref={businessTriggerRef}
                type="button"
                className="top-division-inline"
                aria-expanded={isBusinessDropdownOpen}
                aria-haspopup="menu"
                style={anchorTriggerStyle(businessAnchor)}
                onClick={() => {
                  setIsRoleDropdownOpen(false);
                  setIsBusinessDropdownOpen(prev => !prev);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown' && !isBusinessDropdownOpen) {
                    e.preventDefault();
                    setIsRoleDropdownOpen(false);
                    setIsBusinessDropdownOpen(true);
                  }
                }}
              >
                <span className="top-division-icon" aria-hidden="true">
                  {businessScope === 'ALL' ? <Globe size={14} /> : <Building2 size={14} />}
                </span>

                <span className="business-scope-text-meta">
                  <span className="business-scope-label">Division</span>
                  <span className="business-scope-value">
                    {businessScope === 'ALL' ? 'All Divisions' : businessScope}
                  </span>
                </span>

                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="top-division-chevron"
                  style={{
                    transform: isBusinessDropdownOpen ? 'rotate(180deg)' : undefined
                  }}
                />
              </button>

              <CrmPopover
                open={isBusinessDropdownOpen}
                onOpenChange={setIsBusinessDropdownOpen}
                triggerRef={businessTriggerRef}
                anchorName={businessAnchor}
                align="end"
                role="menu"
                ariaLabel="Switch division"
                className="business-dropdown-menu"
              >
                <div className="business-dropdown-header">Filter by Division</div>

                <button
                  type="button"
                  role="menuitem"
                  className={`business-dropdown-item ${businessScope === 'ALL' ? 'active-business' : ''}`}
                  onClick={() => handleScopeChange('ALL')}
                >
                  <div
                    className="business-scope-icon-wrap"
                    style={{ background: '#fff3eb', color: '#c2410c', width: '22px', height: '22px' }}
                  >
                    <Globe size={13} aria-hidden="true" />
                  </div>
                  <div className="business-dropdown-text-group">
                    <span className="business-dropdown-name">All Divisions Combined</span>
                    <span className="business-dropdown-desc">See numbers across all 4 units</span>
                  </div>
                  {businessScope === 'ALL' && <Check size={13} color="#c2410c" aria-hidden="true" />}
                </button>

                <div style={{ height: '1px', background: 'rgba(94, 32, 4, 0.08)', margin: '4px 0' }} />

                {businessUnits.map((unit) => {
                  const isActive = businessScope === unit.name;
                  return (
                    <button
                      type="button"
                      role="menuitem"
                      key={unit.id}
                      className={`business-dropdown-item ${isActive ? 'active-business' : ''}`}
                      onClick={() => handleScopeChange(unit.name)}
                    >
                      <div
                        className="business-dropdown-dot"
                        style={{ background: unit.color }}
                      />
                      <div className="business-dropdown-text-group">
                        <span className="business-dropdown-name">{unit.name}</span>
                        <span className="business-dropdown-desc">{unit.tagline}</span>
                      </div>
                      {isActive && <Check size={13} color={unit.color} aria-hidden="true" />}
                    </button>
                  );
                })}
              </CrmPopover>
            </div>
          ) : (
            <div
              className="top-division-inline is-locked"
              aria-label={`Assigned division: ${currentUser.assignedBusiness}`}
            >
              <span className="top-division-icon is-locked" aria-hidden="true">
                <Lock size={12} />
              </span>
              <span className="business-scope-text-meta">
                <span className="business-scope-label">Division</span>
                <span className="business-scope-value">{currentUser.assignedBusiness}</span>
              </span>
            </div>
          )}

          <span className="top-capsule-divider" aria-hidden="true" />

          {/* 2. UNIFIED UTILITY TOOL TRAY (Search, 60s Briefing, Alerts) */}
          <div className="top-tool-tray" role="group" aria-label="Workspace tools">
            {onOpenSearchPalette ? (
              <button
                type="button"
                className="top-circle-btn top-circle-search"
                onClick={onOpenSearchPalette}
                aria-label="Search anything (Ctrl+K)"
                title="Search anything (Ctrl+K)"
              >
                <Search size={15} strokeWidth={2.1} aria-hidden="true" />
              </button>
            ) : (
              <search>
                <div className="search-pill-container top-search-btn">
                  <Search size={14} className="search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="search-input"
                    aria-label="Search workspace"
                    placeholder="Search anything..."
                    value={searchVal}
                    onChange={(e) => {
                      setSearchVal(e.target.value);
                      onSearch(e.target.value);
                    }}
                  />
                </div>
              </search>
            )}

            {onOpenBriefing && (
              <button
                type="button"
                className={`top-circle-btn top-briefing-btn ${briefingMode === 'morning' ? 'is-morning' : 'is-evening'}`}
                onClick={onOpenBriefing}
                aria-label={`Open 60s ${briefingMode === 'morning' ? 'Morning' : 'Evening'} Briefing (${briefingCount} items)`}
                title={`60s ${briefingMode === 'morning' ? 'Morning' : 'Evening'} Briefing (${briefingCount})`}
                id="btn-topbar-briefing"
              >
                {briefingMode === 'morning' ? (
                  <Sun size={15} strokeWidth={2.15} aria-hidden="true" />
                ) : (
                  <Moon size={14} strokeWidth={2.15} aria-hidden="true" />
                )}
                {briefingCount > 0 && (
                  <span className="top-briefing-badge" aria-hidden="true">
                    {briefingCount > 99 ? '99+' : briefingCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              className="top-circle-btn top-circle-bell"
              onClick={onOpenNotifications}
              aria-label={`Alerts & Inbox (${unreadCount} unread)`}
              title={`Alerts & Inbox (${unreadCount} unread)`}
              id="btn-topbar-notifications"
            >
              <Bell size={15} strokeWidth={2.1} aria-hidden="true" />
              {unreadCount > 0 && <span className="alert-dot" />}
            </button>
          </div>

          {/* 4. CIRCULAR STAFF PROFILE AVATAR */}
          <div style={{ position: 'relative' }}>
            <button
              ref={roleTriggerRef}
              type="button"
              className="top-circle-btn top-circle-avatar"
              aria-expanded={isRoleDropdownOpen}
              aria-haspopup="menu"
              aria-label={`${currentUser.name} (${currentUser.role}) — Open account menu`}
              title={`${currentUser.name} • ${currentUser.role}`}
              style={anchorTriggerStyle(roleAnchor)}
              onClick={() => {
                setIsBusinessDropdownOpen(false);
                setIsRoleDropdownOpen(prev => !prev);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && !isRoleDropdownOpen) {
                  e.preventDefault();
                  setIsBusinessDropdownOpen(false);
                  setIsRoleDropdownOpen(true);
                }
              }}
            >
              <span aria-hidden="true">{currentUser.avatar}</span>
            </button>

            <CrmPopover
              open={isRoleDropdownOpen}
              onOpenChange={setIsRoleDropdownOpen}
              triggerRef={roleTriggerRef}
              anchorName={roleAnchor}
              align="end"
              role="menu"
              ariaLabel="Signed-in staff profile"
              className="role-dropdown-menu"
            >
              <div className="role-dropdown-header">Signed-In Staff Session</div>
              <div style={{ padding: '8px 10px 10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    background: currentUser.role === 'Director' ? '#5e2004' : '#f1e7e0',
                    color: currentUser.role === 'Director' ? '#fda204' : '#5c3a28',
                    fontSize: '12px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {currentUser.avatar}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, textAlign: 'left' }}>
                  <span style={{ fontWeight: 700, fontSize: '12.5px', color: 'var(--text-main)' }}>
                    {currentUser.name}
                  </span>
                  <span style={{ fontSize: '11px', color: '#785542' }}>
                    {currentUser.designation}
                  </span>
                  <span style={{ fontSize: '10.5px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {currentUser.email}
                  </span>
                  <span style={{ fontSize: '10px', color: '#c2410c', fontWeight: 600, marginTop: '2px' }}>
                    {currentUser.role} &bull; {currentUser.assignedBusiness === 'ALL' ? 'All Divisions' : currentUser.assignedBusiness}
                  </span>
                </div>
              </div>
              <div style={{ height: '1px', background: 'rgba(94, 32, 4, 0.08)', margin: '4px 0' }} />
              {onOpenStaffManagement && (currentUser.role === 'Director' || currentUser.role === 'Admin') && (
                <button
                  type="button"
                  role="menuitem"
                  className="role-dropdown-item"
                  onClick={() => {
                    setIsRoleDropdownOpen(false);
                    onOpenStaffManagement();
                  }}
                  style={{ color: '#5e2004', fontWeight: 700, padding: '7px 8px', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <UserPlus size={13} aria-hidden="true" />
                  <span>Staff &amp; Logins</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                className="role-dropdown-item"
                onClick={() => {
                  setIsRoleDropdownOpen(false);
                  onOpenDemoTour();
                }}
                style={{ color: 'var(--text-main)', fontWeight: 600, padding: '7px 8px', gap: '8px', justifyContent: 'flex-start' }}
              >
                <Sparkles size={13} color="#c2410c" aria-hidden="true" />
                <span>Workspace Guide</span>
              </button>
              {onTogglePreviewMode && (
                <button
                  type="button"
                  role="menuitem"
                  id="menu-toggle-preview-mode"
                  className="role-dropdown-item"
                  onClick={() => {
                    setIsRoleDropdownOpen(false);
                    onTogglePreviewMode();
                  }}
                  style={{
                    color: isPreviewMode ? '#92400e' : '#0369a1',
                    fontWeight: 600,
                    padding: '7px 8px',
                    gap: '8px',
                    justifyContent: 'flex-start'
                  }}
                >
                  <Eye size={13} aria-hidden="true" />
                  <span>{isPreviewMode ? 'Exit Sample Preview' : 'Preview Sample Data'}</span>
                </button>
              )}
              {onOpenChangePassword && (
                <button
                  type="button"
                  role="menuitem"
                  className="role-dropdown-item"
                  onClick={() => {
                    setIsRoleDropdownOpen(false);
                    onOpenChangePassword();
                  }}
                  style={{ color: 'var(--text-main)', fontWeight: 600, padding: '7px 8px', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <KeyRound size={13} aria-hidden="true" />
                  <span>Change Password</span>
                </button>
              )}
              {onNavigateToHome && (
                <button
                  type="button"
                  role="menuitem"
                  className="role-dropdown-item"
                  onClick={() => {
                    setIsRoleDropdownOpen(false);
                    onNavigateToHome();
                  }}
                  style={{ color: '#c2410c', fontWeight: 600, padding: '7px 8px', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <Globe size={13} aria-hidden="true" />
                  <span>Public Customer Website</span>
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  role="menuitem"
                  className="role-dropdown-item"
                  onClick={() => {
                    setIsRoleDropdownOpen(false);
                    onLogout();
                  }}
                  style={{ color: '#dc2626', fontWeight: 500, padding: '7px 8px', gap: '8px', justifyContent: 'flex-start' }}
                >
                  <LogOut size={13} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              )}
            </CrmPopover>
          </div>

          {/* 5. FAR-RIGHT PRIMARY PILL CTA */}
          <button
            type="button"
            className="top-capsule-cta"
            onClick={onOpenQuickAction}
          >
            <span>Quick Add</span>
            <ArrowRight size={14} strokeWidth={2.3} aria-hidden="true" className="top-capsule-cta-arrow" />
          </button>
        </div>
      </div>
    </header>
  );
};
