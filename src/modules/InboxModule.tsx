// Alerts & Inbox Module
// Actionable system notifications, budget alerts, approvals, and project milestones per PRD FR-028

import React, { useState, useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  Bell,
  CheckCheck,
  Check,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Award,
  Search,
  ClipboardCheck,
  Boxes,
  ShoppingCart,
  Receipt,
  Rocket,
  PackageCheck,
  Wallet,
  Building2,
  Globe,
  MailOpen,
  Briefcase,
  Layers,
  Trophy,
  X,
  type LucideProps
} from 'lucide-react';
import { AppNotification, BusinessScope, NavigationIntent, NavigationTab } from '../types';
import { industrialStore } from '../services/store';
import { canAccessTab, filterNotificationsForRole } from '../services/rbac';
import { useToast } from '../components/ui/ToastContext';

interface InboxModuleProps {
  onNavigateToTab: (target: NavigationTab | NavigationIntent) => void;
}

type InboxFilterTab = 'all' | 'unread' | 'approvals' | 'milestones' | 'critical';

interface NotificationVisualConfig {
  categoryLabel: string;
  actionLabel: string;
  rowTone: 'is-critical' | 'is-warning' | 'is-approval' | 'is-default';
  iconBg: string;
  iconColor: string;
  iconBorder: string;
  pillBg: string;
  pillColor: string;
  pillBorder: string;
  Icon: React.ComponentType<LucideProps>;
}

const getNotificationVisuals = (notif: AppNotification): NotificationVisualConfig => {
  const sub = notif.metadata?.subCategory;
  const titleLower = notif.title.toLowerCase();

  // 1. Project Kickoff
  if (sub === 'project_kickoff' || titleLower.startsWith('project kickoff')) {
    return {
      categoryLabel: 'Project Kickoff',
      actionLabel: 'Open Project',
      rowTone: 'is-default',
      iconBg: '#ecfdf5',
      iconColor: '#059669',
      iconBorder: 'rgba(16, 185, 129, 0.22)',
      pillBg: '#ecfdf5',
      pillColor: '#065f46',
      pillBorder: 'rgba(16, 185, 129, 0.25)',
      Icon: Rocket
    };
  }

  // 2. Milestone Sign-off
  if (notif.type === 'milestone' || sub === 'milestone_completed') {
    return {
      categoryLabel: 'Milestone Update',
      actionLabel: 'Open Project',
      rowTone: 'is-default',
      iconBg: '#ecfdf5',
      iconColor: '#047857',
      iconBorder: 'rgba(5, 150, 105, 0.24)',
      pillBg: '#ecfdf5',
      pillColor: '#065f46',
      pillBorder: 'rgba(16, 185, 129, 0.25)',
      Icon: Award
    };
  }

  // 3. Critical Budget Lock / Breach
  if (notif.urgency === 'critical' || sub === 'budget_lock') {
    return {
      categoryLabel: 'Budget Breach Lock',
      actionLabel: notif.actionRoute === 'finance' ? 'Open Billing' : 'Review Override',
      rowTone: 'is-critical',
      iconBg: '#fef2f2',
      iconColor: '#dc2626',
      iconBorder: 'rgba(239, 68, 68, 0.24)',
      pillBg: '#fef2f2',
      pillColor: '#991b1b',
      pillBorder: 'rgba(239, 68, 68, 0.25)',
      Icon: ShieldAlert
    };
  }

  // 4. Site Blocker
  if (notif.type === 'blocker' || sub === 'site_blocker') {
    return {
      categoryLabel: 'Site Blocker',
      actionLabel: 'Inspect Blocker',
      rowTone: 'is-warning',
      iconBg: '#fff7ed',
      iconColor: '#ea580c',
      iconBorder: 'rgba(234, 88, 12, 0.24)',
      pillBg: '#fff7ed',
      pillColor: '#9a3412',
      pillBorder: 'rgba(234, 88, 12, 0.25)',
      Icon: AlertTriangle
    };
  }

  // 5. Purchase Authorization Request
  if (sub === 'purchase_request' || titleLower.includes('purchase authorization')) {
    return {
      categoryLabel: 'Purchase Request',
      actionLabel: 'Review Approval',
      rowTone: 'is-approval',
      iconBg: '#eff6ff',
      iconColor: '#2563eb',
      iconBorder: 'rgba(37, 99, 235, 0.22)',
      pillBg: '#eff6ff',
      pillColor: '#1e40af',
      pillBorder: 'rgba(37, 99, 235, 0.22)',
      Icon: ShoppingCart
    };
  }

  // 6. Material Allocation Request
  if (sub === 'material_allocation' || titleLower.includes('material allocation')) {
    return {
      categoryLabel: 'Material Allocation',
      actionLabel: 'Review Approval',
      rowTone: 'is-approval',
      iconBg: '#f0f9ff',
      iconColor: '#0284c7',
      iconBorder: 'rgba(2, 132, 199, 0.22)',
      pillBg: '#f0f9ff',
      pillColor: '#075985',
      pillBorder: 'rgba(14, 165, 233, 0.25)',
      Icon: Boxes
    };
  }

  // 7. Incentive Claim
  if (sub === 'incentive_claim') {
    return {
      categoryLabel: 'Savings Incentive',
      actionLabel: 'Review Approval',
      rowTone: 'is-approval',
      iconBg: '#ecfdf5',
      iconColor: '#059669',
      iconBorder: 'rgba(16, 185, 129, 0.22)',
      pillBg: '#ecfdf5',
      pillColor: '#065f46',
      pillBorder: 'rgba(16, 185, 129, 0.25)',
      Icon: Trophy
    };
  }

  // 8. Scope Change
  if (sub === 'scope_change') {
    return {
      categoryLabel: 'Scope Change',
      actionLabel: 'Open Project',
      rowTone: 'is-default',
      iconBg: '#f0f9ff',
      iconColor: '#0284c7',
      iconBorder: 'rgba(2, 132, 199, 0.22)',
      pillBg: '#f0f9ff',
      pillColor: '#075985',
      pillBorder: 'rgba(14, 165, 233, 0.25)',
      Icon: Layers
    };
  }

  // 9. PO Issued / Proof
  if (sub === 'po_issued') {
    return {
      categoryLabel: 'Purchase Order',
      actionLabel: 'View PO',
      rowTone: 'is-default',
      iconBg: '#f1f5f9',
      iconColor: '#334155',
      iconBorder: 'rgba(15, 23, 42, 0.12)',
      pillBg: '#f8fafc',
      pillColor: '#334155',
      pillBorder: 'rgba(148, 163, 184, 0.25)',
      Icon: Briefcase
    };
  }

  // 10. Commercial / General Approval
  if (notif.type === 'approval') {
    const isWarning = notif.urgency === 'warning';
    return {
      categoryLabel: isWarning ? 'Approval Required' : 'Approval Update',
      actionLabel:
        notif.actionRoute === 'finance'
          ? 'Open Billing'
          : notif.actionRoute === 'commercial'
            ? 'View Inquiry'
            : 'Review Approval',
      rowTone: isWarning ? 'is-warning' : 'is-approval',
      iconBg: isWarning ? '#fffbeb' : '#f5f3ff',
      iconColor: isWarning ? '#d97706' : '#6d28d9',
      iconBorder: isWarning ? 'rgba(245, 158, 11, 0.24)' : 'rgba(109, 40, 217, 0.2)',
      pillBg: isWarning ? '#fffbeb' : '#f5f3ff',
      pillColor: isWarning ? '#92400e' : '#5b21b6',
      pillBorder: isWarning ? 'rgba(245, 158, 11, 0.25)' : 'rgba(139, 92, 246, 0.24)',
      Icon: ClipboardCheck
    };
  }

  // 11. Budget Control (warning or update)
  if (notif.type === 'budget') {
    const isWarning = notif.urgency === 'warning';
    return {
      categoryLabel: isWarning ? 'Budget Warning' : 'Budget Control',
      actionLabel: notif.actionRoute === 'approvals' ? 'Review Approval' : notif.actionRoute === 'finance' ? 'Open Billing' : 'Open Project',
      rowTone: isWarning ? 'is-warning' : 'is-default',
      iconBg: isWarning ? '#fffbeb' : '#f1f5f9',
      iconColor: isWarning ? '#d97706' : '#334155',
      iconBorder: isWarning ? 'rgba(245, 158, 11, 0.24)' : 'rgba(15, 23, 42, 0.12)',
      pillBg: isWarning ? '#fffbeb' : '#f8fafc',
      pillColor: isWarning ? '#92400e' : '#334155',
      pillBorder: isWarning ? 'rgba(245, 158, 11, 0.25)' : 'rgba(148, 163, 184, 0.25)',
      Icon: isWarning ? AlertTriangle : Wallet
    };
  }

  // 12. Warehouse Stock / GRN
  if (notif.type === 'stock') {
    return {
      categoryLabel: 'Warehouse & GRN',
      actionLabel: 'Check Stock',
      rowTone: 'is-default',
      iconBg: '#f0fdfa',
      iconColor: '#0f766e',
      iconBorder: 'rgba(15, 118, 110, 0.2)',
      pillBg: '#f0fdfa',
      pillColor: '#115e59',
      pillBorder: 'rgba(20, 184, 166, 0.25)',
      Icon: PackageCheck
    };
  }

  // 13. Invoices, Billing & Web RFQs
  if (notif.type === 'invoice') {
    const isOverdue = sub === 'invoice_overdue' || notif.urgency === 'warning';
    const isWebRfq = sub === 'web_rfq' || notif.actionRoute === 'commercial';
    return {
      categoryLabel: isOverdue ? 'Overdue Invoice' : isWebRfq ? 'Inbound Inquiry' : 'Billing & Finance',
      actionLabel: isWebRfq ? 'View Inquiry' : 'Open Billing',
      rowTone: isOverdue ? 'is-warning' : 'is-default',
      iconBg: isOverdue ? '#fffbeb' : '#f0f9ff',
      iconColor: isOverdue ? '#d97706' : '#0284c7',
      iconBorder: isOverdue ? 'rgba(245, 158, 11, 0.24)' : 'rgba(2, 132, 199, 0.2)',
      pillBg: isOverdue ? '#fffbeb' : '#f0f9ff',
      pillColor: isOverdue ? '#92400e' : '#075985',
      pillBorder: isOverdue ? 'rgba(245, 158, 11, 0.25)' : 'rgba(14, 165, 233, 0.24)',
      Icon: Receipt
    };
  }

  return {
    categoryLabel: 'System Update',
    actionLabel: 'Open Details',
    rowTone: 'is-default',
    iconBg: '#f1f5f9',
    iconColor: '#334155',
    iconBorder: 'rgba(15, 23, 42, 0.12)',
    pillBg: '#f8fafc',
    pillColor: '#334155',
    pillBorder: 'rgba(148, 163, 184, 0.25)',
    Icon: Bell
  };
};

export const InboxModule: React.FC<InboxModuleProps> = ({ onNavigateToTab }) => {
  const { showToast } = useToast();
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const [businessScope, setBusinessScope] = useState<BusinessScope>(industrialStore.getBusinessScope());
  const [, setStoreTick] = useState(0);
  const [filter, setFilter] = useState<InboxFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const tabRefs = useRef<Partial<Record<InboxFilterTab, HTMLButtonElement | null>>>({});

  const notifications = filterNotificationsForRole(industrialStore.getNotifications(), currentRole);
  const allScopeNotifications = filterNotificationsForRole(industrialStore.getAllNotifications(), currentRole);
  const isDirector = industrialStore.isDirector();

  useEffect(() => {
    return industrialStore.subscribe(() => {
      setCurrentRole(industrialStore.getCurrentRole());
      setBusinessScope(industrialStore.getBusinessScope());
      setStoreTick(t => t + 1);
    });
  }, []);

  const runWithTransition = (fn: () => void) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (!prefersReduced && typeof doc.startViewTransition === 'function') {
      try {
        doc.startViewTransition(() => {
          flushSync(fn);
        });
        return;
      } catch {
        // Fallback when another view transition is active
      }
    }
    fn();
  };

  const handleSelectFilter = (nextFilter: InboxFilterTab) => {
    runWithTransition(() => setFilter(nextFilter));
    tabRefs.current[nextFilter]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleMarkAllRead = () => {
    runWithTransition(() => {
      industrialStore.markAllNotificationsRead();
    });
    setLiveAnnouncement('All notifications marked as read.');
    showToast('All alerts marked as read.', 'success');
  };

  const handleToggleRead = (notif: AppNotification) => {
    runWithTransition(() => {
      industrialStore.toggleNotificationRead(notif.id);
    });
    setLiveAnnouncement(
      notif.read ? `Marked "${notif.title}" as unread.` : `Marked "${notif.title}" as read.`
    );
  };

  const handleOpenNotification = (notif: AppNotification) => {
    industrialStore.markNotificationRead(notif.id);
    if (!notif.actionRoute) return;
    const targetRoute = notif.actionRoute as NavigationTab;
    if (!canAccessTab(currentRole, targetRoute)) {
      onNavigateToTab('dashboard');
      return;
    }
    const meta = notif.metadata;
    const resolvedInvoiceRef = meta?.invoiceId || meta?.invoiceNumber;
    const resolvedQuoteRef = meta?.quotationId || meta?.quotationNumber;
    const resolvedSubTab =
      meta?.subTab ||
      (targetRoute === 'finance' && resolvedInvoiceRef ? 'invoices' : undefined) ||
      (targetRoute === 'procurement' && meta?.poNumber ? 'pos' : undefined) ||
      (targetRoute === 'commercial' && resolvedQuoteRef ? 'quotes' : undefined);

    if (
      meta?.projectCode ||
      resolvedSubTab ||
      resolvedInvoiceRef ||
      meta?.poNumber ||
      resolvedQuoteRef ||
      meta?.leadId
    ) {
      onNavigateToTab({
        tab: targetRoute,
        subTab: resolvedSubTab,
        projectCode: meta?.projectCode,
        invoiceId: resolvedInvoiceRef,
        poNumber: meta?.poNumber,
        quotationId: resolvedQuoteRef,
        leadId: meta?.leadId,
      });
    } else {
      onNavigateToTab(targetRoute);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const unreadCriticalCount = notifications.filter(n => !n.read && n.urgency === 'critical').length;
  const criticalCount = notifications.filter(n => n.urgency === 'critical').length;
  const approvalCount = notifications.filter(
    n => n.type === 'approval' || n.actionRoute === 'approvals'
  ).length;
  const milestoneCount = notifications.filter(n => n.type === 'milestone').length;
  const kickoffCount = notifications.filter(n => n.metadata?.subCategory === 'project_kickoff').length;
  const allDivisionsCount = allScopeNotifications.length;
  const allDivisionsUnreadCount = allScopeNotifications.filter(n => !n.read).length;

  const q = searchQuery.trim().toLowerCase();
  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread' && n.read) return false;
    if (filter === 'approvals' && n.type !== 'approval' && n.actionRoute !== 'approvals') return false;
    if (filter === 'milestones' && n.type !== 'milestone' && n.metadata?.subCategory !== 'project_kickoff') return false;
    if (filter === 'critical' && n.urgency !== 'critical') return false;

    if (q) {
      const searchable = [
        n.title,
        n.message,
        n.metadata?.projectCode,
        n.metadata?.projectName,
        n.metadata?.customerName,
        n.metadata?.vertical,
        n.metadata?.stageTitle,
        n.metadata?.poNumber,
        n.metadata?.invoiceNumber,
        n.metadata?.quotationNumber
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(q)) return false;
    }
    return true;
  });

  const tabs: { id: InboxFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: notifications.length },
    { id: 'unread', label: 'Unread', count: unreadCount },
    { id: 'approvals', label: 'Approvals', count: approvalCount },
    { id: 'milestones', label: 'Milestones', count: milestoneCount + kickoffCount },
    { id: 'critical', label: 'Critical', count: criticalCount }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = tabs[nextIdx].id;
      handleSelectFilter(targetTab);
      tabRefs.current[targetTab]?.focus();
    }
  };

  const hasActiveFilter = filter !== 'all' || q.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Live announcements for screen readers */}
      <div className="visually-hidden" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* 1. Floating Glassmorphic Toolbar (Unified with Approvals, Finance, Projects, Inventory) */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div className="apple-segmented-group" role="tablist" aria-label="Filter notifications">
            {tabs.map((tab, idx) => {
              const isSelected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`inbox-tab-${tab.id}`}
                  ref={el => { tabRefs.current[tab.id] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  className={`apple-segmented-btn ${isSelected ? 'active' : ''}`}
                  onClick={() => handleSelectFilter(tab.id)}
                  onKeyDown={e => handleTabKeyDown(e, idx)}
                >
                  <span>{tab.label} ({tab.count})</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="apple-toolbar-right">
          {/* Inline Search Pill */}
          <div className="search-pill-container" style={{ width: '230px' }}>
            <Search size={13} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-input"
              aria-label="Search alerts by title, project code, or customer"
              placeholder="Search alerts, project codes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear alert search"
                onClick={() => setSearchQuery('')}
                style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center' }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Active Division Context Chip */}
          {businessScope !== 'ALL' && (
            isDirector ? (
              <button
                type="button"
                className="apple-filter-pill"
                onClick={() => runWithTransition(() => industrialStore.setBusinessScope('ALL'))}
                title={`Currently filtered to ${businessScope}. Click to view all ${allDivisionsCount} group alerts.`}
              >
                <Building2 size={13} color="#059669" aria-hidden="true" />
                <span>{businessScope}</span>
                <span style={{ color: 'var(--text-muted)' }}>· Show All ({allDivisionsCount})</span>
              </button>
            ) : (
              <span className="inbox-division-chip">
                <Building2 size={12} aria-hidden="true" />
                <span>Division: {businessScope}</span>
              </span>
            )
          )}

          {unreadCount > 0 && (
            <button
              type="button"
              className="apple-filter-pill"
              onClick={handleMarkAllRead}
            >
              <CheckCheck size={13} aria-hidden="true" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Symmetrical 4-Column Porcelain KPI Grid */}
      <div className="apple-kpi-grid-4">
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Unread Alerts</span>
            <div
              className="apple-kpi-icon-wrap"
              style={{
                background: unreadCount === 0 ? '#ecfdf5' : 'rgba(15, 23, 42, 0.05)',
                color: unreadCount === 0 ? 'var(--color-emerald)' : 'var(--color-primary-dark)'
              }}
            >
              <Bell size={16} aria-hidden="true" />
            </div>
          </div>
          <div
            className="apple-kpi-val"
            style={{ color: unreadCount === 0 ? 'var(--color-emerald)' : 'var(--color-primary-dark)' }}
          >
            {unreadCount} {unreadCount === 0 ? 'Clear' : 'Unread'}
          </div>
          <span className="apple-kpi-sub">
            {unreadCount > 0
              ? `${unreadCriticalCount > 0 ? `${unreadCriticalCount} critical • ` : ''}Ready for review`
              : 'Inbox zero — all caught up'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Critical &amp; Blockers</span>
            <div
              className="apple-kpi-icon-wrap"
              style={{
                background: criticalCount > 0 ? '#fef2f2' : '#ecfdf5',
                color: criticalCount > 0 ? 'var(--color-red)' : 'var(--color-emerald)'
              }}
            >
              <ShieldAlert size={16} aria-hidden="true" />
            </div>
          </div>
          <div
            className="apple-kpi-val"
            style={{ color: criticalCount > 0 ? 'var(--color-red)' : 'var(--color-emerald)' }}
          >
            {criticalCount} Active
          </div>
          <span className="apple-kpi-sub">
            {criticalCount > 0 ? 'Budget locks & urgent breaches' : 'No active budget breaches'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Approvals &amp; Reviews</span>
            <div
              className="apple-kpi-icon-wrap"
              style={{
                background: approvalCount > 0 ? '#eff6ff' : 'rgba(15, 23, 42, 0.04)',
                color: approvalCount > 0 ? '#2563eb' : 'var(--text-secondary)'
              }}
            >
              <ClipboardCheck size={16} aria-hidden="true" />
            </div>
          </div>
          <div className="apple-kpi-val">
            {approvalCount} Requests
          </div>
          <span className="apple-kpi-sub">
            Purchase, material &amp; margin items
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Milestones &amp; Kickoffs</span>
            <div
              className="apple-kpi-icon-wrap"
              style={{
                background: milestoneCount + kickoffCount > 0 ? '#ecfdf5' : 'rgba(15, 23, 42, 0.04)',
                color: milestoneCount + kickoffCount > 0 ? 'var(--color-emerald)' : 'var(--text-secondary)'
              }}
            >
              <Award size={16} aria-hidden="true" />
            </div>
          </div>
          <div
            className="apple-kpi-val"
            style={{ color: milestoneCount + kickoffCount > 0 ? 'var(--color-emerald)' : 'var(--text-primary)' }}
          >
            {milestoneCount + kickoffCount} Updates
          </div>
          <span className="apple-kpi-sub">
            {milestoneCount} stage sign-offs • {kickoffCount} kickoffs
          </span>
        </div>
      </div>

      {/* 3. Porcelain Feed Container */}
      <section
        className="apple-table-card"
        role="tabpanel"
        aria-labelledby={`inbox-tab-${filter}`}
      >
        <div className="inbox-header-bar">
          <div>
            <h2 className="card-title">Alerts &amp; Action Updates</h2>
            <p className="apple-table-subtitle">
              Showing <strong>{filteredNotifications.length}</strong> of {notifications.length} alerts
              {businessScope !== 'ALL' ? ` in ${businessScope}` : ' across all divisions'}
              {q ? ` matching "${searchQuery.trim()}"` : ''}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {businessScope !== 'ALL' && allDivisionsUnreadCount > unreadCount && isDirector && (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '5px 10px', border: '1px solid rgba(15, 23, 42, 0.08)', borderRadius: '9999px' }}
                onClick={() => runWithTransition(() => industrialStore.setBusinessScope('ALL'))}
              >
                <Globe size={12} color="#059669" aria-hidden="true" />
                <span>{allDivisionsUnreadCount - unreadCount} more unread in other divisions</span>
              </button>
            )}

            {hasActiveFilter && (
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '11.5px', padding: '5px 10px', border: '1px solid rgba(15, 23, 42, 0.08)', borderRadius: '9999px' }}
                onClick={() => {
                  runWithTransition(() => {
                    setFilter('all');
                    setSearchQuery('');
                  });
                }}
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {filteredNotifications.length === 0 ? (
          <div className="apple-empty-state">
            <div className="apple-empty-icon">
              <Bell size={22} aria-hidden="true" />
            </div>
            <div className="apple-empty-title">
              {hasActiveFilter
                ? 'No alerts match this filter'
                : businessScope !== 'ALL'
                  ? `No alerts in ${businessScope}`
                  : 'You are completely caught up'}
            </div>
            <p className="apple-empty-desc">
              {hasActiveFilter
                ? 'Try clearing your search or switching back to all notifications.'
                : businessScope !== 'ALL' && allDivisionsCount > 0 && isDirector
                  ? `There are ${allDivisionsCount} alerts in other divisions (${allDivisionsUnreadCount} unread).`
                  : 'Approvals, milestone completions, billing reminders, and budget locks will appear here automatically.'}
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
              {hasActiveFilter && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    runWithTransition(() => {
                      setFilter('all');
                      setSearchQuery('');
                    });
                  }}
                >
                  Show All Alerts
                </button>
              )}
              {businessScope !== 'ALL' && allDivisionsCount > 0 && isDirector && (
                <button
                  type="button"
                  className="btn-lime"
                  onClick={() => runWithTransition(() => industrialStore.setBusinessScope('ALL'))}
                >
                  <Globe size={13} aria-hidden="true" />
                  <span>View All Divisions ({allDivisionsCount})</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="inbox-feed-list" role="list">
            {filteredNotifications.map(notif => {
              const visuals = getNotificationVisuals(notif);
              const Icon = visuals.Icon;
              const isDirectorAlert = notif.recipientRole === 'Director';
              const resolvedDivision = industrialStore.resolveNotificationVertical(notif);
              const canOpenRoute = Boolean(
                notif.actionRoute && canAccessTab(currentRole, notif.actionRoute as NavigationTab)
              );
              const safeTransitionName = `inbox-item-${notif.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

              return (
                <li key={notif.id} className="inbox-feed-item">
                  <article
                    className={`inbox-row ${notif.read ? 'is-read' : `is-unread ${visuals.rowTone}`}`}
                    style={{ viewTransitionName: safeTransitionName } as React.CSSProperties}
                  >
                    {/* Leading: Unread Dot + Semantic Category Icon */}
                    <div className="inbox-leading">
                      <span
                        className={`inbox-unread-dot ${notif.read ? 'is-read' : visuals.rowTone}`}
                        aria-hidden="true"
                      />
                      <div
                        className="inbox-row-icon"
                        style={{
                          background: visuals.iconBg,
                          color: visuals.iconColor,
                          borderColor: visuals.iconBorder
                        }}
                      >
                        <Icon size={17} strokeWidth={2} aria-hidden="true" />
                      </div>
                    </div>

                    {/* Center: Metadata Tags + Title + Message + Context Chips */}
                    <div className="inbox-row-body">
                      <div className="inbox-meta-row">
                        <span
                          className="inbox-cat-pill"
                          style={{
                            background: visuals.pillBg,
                            color: visuals.pillColor,
                            borderColor: visuals.pillBorder
                          }}
                        >
                          {visuals.categoryLabel}
                        </span>

                        {notif.metadata?.projectCode && (
                          <span className="data-code">{notif.metadata.projectCode}</span>
                        )}

                        {resolvedDivision && (
                          <span className="inbox-division-chip">{resolvedDivision}</span>
                        )}

                        {notif.urgency === 'critical' && (
                          <span className="status-pill alert" style={{ fontSize: '10px', padding: '1.5px 7px' }}>
                            Critical
                          </span>
                        )}

                        {isDirectorAlert && (
                          <span className="status-pill info" style={{ fontSize: '10px', padding: '1.5px 7px' }}>
                            Director Notified
                          </span>
                        )}

                        {!notif.read && (
                          <span className="inbox-unread-badge">
                            Unread
                          </span>
                        )}
                      </div>

                      <h3 className="inbox-row-title">{notif.title}</h3>
                      <p className="inbox-row-message">{notif.message}</p>

                      {notif.metadata &&
                        (notif.metadata.stageTitle ||
                          notif.metadata.completedBy ||
                          notif.metadata.progressPercent !== undefined ||
                          notif.metadata.customerName) && (
                          <div className="inbox-detail-strip">
                            {notif.metadata.customerName && (
                              <span className="inbox-detail-chip">
                                Client: <strong>{notif.metadata.customerName}</strong>
                              </span>
                            )}
                            {notif.metadata.stageTitle && (
                              <span className="inbox-detail-chip">
                                Stage: <strong>{notif.metadata.stageTitle}</strong>
                              </span>
                            )}
                            {notif.metadata.completedBy && (
                              <span className="inbox-detail-chip">
                                Signed off by: <strong>{notif.metadata.completedBy}</strong>
                              </span>
                            )}
                            {notif.metadata.progressPercent !== undefined && (
                              <span
                                className="inbox-detail-chip"
                                style={{
                                  background: '#ecfdf5',
                                  borderColor: 'rgba(16, 185, 129, 0.22)',
                                  color: '#047857'
                                }}
                              >
                                Progress: <strong>{notif.metadata.progressPercent}%</strong>
                              </span>
                            )}
                          </div>
                        )}
                    </div>

                    {/* Trailing: Timestamp + Read Toggle + Contextual CTA */}
                    <div className="inbox-trailing">
                      <time className="inbox-time" dateTime={notif.createdAt || undefined}>
                        {notif.timestamp}
                      </time>

                      <button
                        type="button"
                        className="inbox-read-toggle"
                        onClick={() => handleToggleRead(notif)}
                        aria-label={
                          notif.read
                            ? `Mark "${notif.title}" as unread`
                            : `Mark "${notif.title}" as read`
                        }
                        title={notif.read ? 'Mark as unread' : 'Mark as read'}
                      >
                        {notif.read ? (
                          <>
                            <MailOpen size={12} aria-hidden="true" />
                            <span>Unread</span>
                          </>
                        ) : (
                          <>
                            <Check size={12} aria-hidden="true" />
                            <span>Mark read</span>
                          </>
                        )}
                      </button>

                      {canOpenRoute && (
                        <button
                          type="button"
                          className="btn-secondary inbox-action-btn"
                          aria-label={`${visuals.actionLabel}: ${notif.title}`}
                          onClick={() => handleOpenNotification(notif)}
                        >
                          <span>{visuals.actionLabel}</span>
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
