// Top Navigation Header Component
// Apple macOS / iPadOS inspired top toolbar with unified spotlight search, role switcher, and corporate scope

import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import { Search, Bell, ChevronDown, Check, Sparkles, Globe, Building2, Lock, LogOut, Menu, KeyRound, UserPlus } from 'lucide-react';
import { UserRole, BusinessScope } from '../types';
import { industrialStore } from '../services/store';
import { filterNotificationsForRole } from '../services/rbac';
import { CrmPopover } from './ui/CrmPopover';
import { buildSafeAnchorName, anchorTriggerStyle } from '../utils/popoverPosition';

interface TopHeaderProps {
  pageTitle: React.ReactNode;
  pageSubtitle: string;
  onSearch: (query: string) => void;
  onOpenNotifications: () => void;
  onOpenQuickAction: () => void;
  onOpenSearchPalette?: () => void;
  onOpenStaffManagement?: () => void;
  onOpenChangePassword?: () => void;
  onNavigateToHome?: () => void;
  onLogout?: () => void;
  onOpenMobileMenu?: () => void;
  isMobileMenuOpen?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  pageTitle,
  pageSubtitle,
  onSearch,
  onOpenNotifications,
  onOpenQuickAction,
  onOpenSearchPalette,
  onOpenStaffManagement,
  onOpenChangePassword,
  onNavigateToHome,
  onLogout,
  onOpenMobileMenu,
  isMobileMenuOpen = false
}) => {
  const [currentUser, setCurrentUser] = useState(industrialStore.getCurrentUser());
  const [currentRole, setCurrentRole] = useState<UserRole>(industrialStore.getCurrentRole());
  const [businessScope, setBusinessScope] = useState<BusinessScope>(industrialStore.getBusinessScope());
  const [, setStoreTick] = useState(0);
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isBusinessDropdownOpen, setIsBusinessDropdownOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');

  const businessReactId = useId();
  const roleReactId = useId();
  const businessAnchor = useMemo(() => buildSafeAnchorName('hdr-biz', businessReactId), [businessReactId]);
  const roleAnchor = useMemo(() => buildSafeAnchorName('hdr-role', roleReactId), [roleReactId]);

  const businessTriggerRef = useRef<HTMLButtonElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);

  const unreadCount = filterNotificationsForRole(industrialStore.getNotifications(), currentRole).filter(
    n => !n.read
  ).length;
  const businessUnits = industrialStore.getBusinessUnits();
  const isDirector = industrialStore.isDirector();

  useEffect(() => {
    const unsubscribe = industrialStore.subscribe(() => {
      setCurrentUser(industrialStore.getCurrentUser());
      setCurrentRole(industrialStore.getCurrentRole());
      setBusinessScope(industrialStore.getBusinessScope());
      setStoreTick(t => t + 1);
    });
    return unsubscribe;
  }, []);

  const handleScopeChange = (scope: BusinessScope) => {
    industrialStore.setBusinessScope(scope);
    setIsBusinessDropdownOpen(false);
  };

  const activeUnit = businessUnits.find(u => u.name === businessScope);

  return (
    <header className="top-header">
      {/* Title & Subheading */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        {onOpenMobileMenu && (
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Open navigation menu"
            aria-expanded={isMobileMenuOpen}
            onClick={onOpenMobileMenu}
          >
            <Menu size={17} />
          </button>
        )}
        <div className="page-heading-group">
          <h1 className="page-title">{pageTitle}</h1>
          <span className="page-subheading">{pageSubtitle}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="header-actions-group">
        {/* Quick Actions Button */}
        <button
          type="button"
          className="btn-lime"
          onClick={onOpenQuickAction}
          style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '9999px' }}
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>Quick Add</span>
        </button>

        {/* Spotlight Search Pill with ⌘K shortcut */}
        {onOpenSearchPalette ? (
          <button
            type="button"
            className="search-pill-container"
            onClick={onOpenSearchPalette}
            aria-label="Search customers, projects, quotes, and items (Ctrl+K)"
            style={{ width: '215px', justifyContent: 'space-between' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-light)', fontSize: '12.5px' }}>
              <Search size={14} className="search-icon" aria-hidden="true" />
              <span>Search anything...</span>
            </span>
            <span className="search-shortcut-badge">⌘K</span>
          </button>
        ) : (
          <search>
            <div className="search-pill-container">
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

        {/* Notification Bell */}
        <button
          type="button"
          className="icon-action-btn"
          onClick={onOpenNotifications}
          aria-label={`Alerts & Inbox (${unreadCount} unread)`}
          id="btn-topbar-notifications"
        >
          <Bell size={16} aria-hidden="true" />
          {unreadCount > 0 && <span className="alert-dot" />}
        </button>

        {/* 1. MULTI-BUSINESS SCOPE SWITCHER PILL */}
        {isDirector ? (
          <div style={{ position: 'relative' }}>
            <button
              ref={businessTriggerRef}
              type="button"
              className="business-scope-pill"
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
              <div
                className="business-scope-icon-wrap"
                style={{
                  background: businessScope === 'ALL' ? '#fff3eb' : activeUnit?.badgeBg || '#faf6f3',
                  color: businessScope === 'ALL' ? '#c2410c' : activeUnit?.color || '#5e2004'
                }}
              >
                {businessScope === 'ALL' ? <Globe size={13} aria-hidden="true" /> : <Building2 size={13} aria-hidden="true" />}
              </div>

              <div className="business-scope-text-meta">
                <span className="business-scope-label">Division</span>
                <span className="business-scope-value">
                  {businessScope === 'ALL' ? 'All Divisions' : businessScope}
                </span>
              </div>

              <ChevronDown
                size={13}
                aria-hidden="true"
                style={{
                  color: 'var(--text-muted)',
                  transform: isBusinessDropdownOpen ? 'rotate(180deg)' : undefined,
                  transition: 'transform 0.16s ease'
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
          /* Locked Scoped Badge for Employees */
          <div
            className="business-scope-pill locked-scope"
            aria-label={`Assigned division: ${currentUser.assignedBusiness}`}
          >
            <div
              className="business-scope-icon-wrap"
              style={{ background: 'rgba(94, 32, 4, 0.07)', color: 'var(--text-muted)' }}
            >
              <Lock size={12} aria-hidden="true" />
            </div>
            <div className="business-scope-text-meta">
              <span className="business-scope-label">Division</span>
              <span className="business-scope-value">{currentUser.assignedBusiness}</span>
            </div>
          </div>
        )}

        {/* 2. USER PROFILE SWITCHER */}
        <div style={{ position: 'relative' }}>
          <button
            ref={roleTriggerRef}
            type="button"
            className="role-badge-container"
            aria-expanded={isRoleDropdownOpen}
            aria-haspopup="menu"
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
            <div className="role-avatar" aria-hidden="true">{currentUser.avatar}</div>
            <div className="role-text-meta">
              <span className="role-user-name">{currentUser.name}</span>
              <span className="role-title-tag">
                {currentUser.role}
              </span>
            </div>
            <ChevronDown
              size={13}
              aria-hidden="true"
              style={{
                color: 'var(--text-muted)',
                transform: isRoleDropdownOpen ? 'rotate(180deg)' : undefined,
                transition: 'transform 0.16s ease'
              }}
            />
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
      </div>
    </header>
  );
};
