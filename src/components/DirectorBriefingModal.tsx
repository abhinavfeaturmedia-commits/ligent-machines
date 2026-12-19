// 60s Morning & Evening Briefing Modal — Role-Aware Daily Command Pop-Up
// Inspired by fast 60s daily briefings: Morning focus + Evening wrap-up, 1-click Done / Tomorrow / Approve / WhatsApp

import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Flame,
  MessageCircle,
  Moon,
  Printer,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Target,
  X,
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { NavigationIntent } from '../types';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { useToast } from './ui/ToastContext';
import { formatSmartInr, pluralize } from './dashboards/dashboardFormat';
import {
  BriefingMode,
  bumpBriefingDailyCounter,
  getDefaultBriefingMode,
  hideBriefingForToday,
  markBriefingPeriodDone,
  setMonthlyGoal,
  snoozeBriefing,
} from './briefing/briefingPrefs';
import { buildBriefingSnapshot, BriefingTaskItem } from './briefing/briefingHelpers';

type MorningFilter = 'all' | 'tasks' | 'ops' | 'sales' | 'money';
type EveningFilter = 'all' | 'due' | 'tomorrow' | 'expiring' | 'money';

export interface DirectorBriefingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToApprovals: () => void;
  onNavigateToTab?: (target: NavigationIntent | any) => void;
  initialMode?: BriefingMode;
}

export const DirectorBriefingModal: React.FC<DirectorBriefingModalProps> = ({
  isOpen,
  onClose,
  onNavigateToApprovals,
  onNavigateToTab,
  initialMode,
}) => {
  const titleId = useId();
  const { showToast } = useToast();
  const [mode, setMode] = useState<BriefingMode>(() => initialMode || getDefaultBriefingMode());
  const [morningFilter, setMorningFilter] = useState<MorningFilter>('all');
  const [eveningFilter, setEveningFilter] = useState<EveningFilter>('all');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [storeTick, setStoreTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode || getDefaultBriefingMode());
    setMorningFilter('all');
    setEveningFilter('all');
    setEditingGoal(false);
    setStoreTick(t => t + 1);
  }, [isOpen, initialMode]);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => setStoreTick(t => t + 1));
    return unsub;
  }, []);

  const snapshot = useMemo(() => buildBriefingSnapshot(), [storeTick, isOpen]);

  if (!isOpen) return null;

  const isMorning = mode === 'morning';
  const firstName = (snapshot.user.name || 'Team').split('(')[0].trim().split(' ')[0] || 'Team';
  const datePill = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).toUpperCase();
  const monthLabel = new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  const jumpTo = (target: NavigationIntent | string) => {
    onClose();
    if (onNavigateToTab) {
      onNavigateToTab(target);
      return;
    }
    if (target === 'approvals') {
      onNavigateToApprovals();
    }
  };

  const handleTaskDone = (item: BriefingTaskItem) => {
    const actor = snapshot.user.name;
    if (item.kind === 'task' && item.projectCode && item.taskId) {
      const res = industrialStore.logDailyTaskProgress(item.projectCode, item.taskId, {
        status: 'Completed',
        progressPercent: 100,
        workCompleted: 'Marked completed from 60s Daily Briefing.',
        updatedBy: actor,
      });
      if (res.success) {
        bumpBriefingDailyCounter(snapshot.user.id, 'tasksDone');
        showToast(`Completed "${item.title}".`, 'success', 'Task Done');
      } else {
        showToast(res.message || 'Could not update task.', 'warning', 'Update Failed');
      }
      setStoreTick(t => t + 1);
      return;
    }
    if (item.kind === 'lead' && item.leadId) {
      industrialStore.addLeadActivityLog(item.leadId, {
        user: actor,
        type: 'call',
        text: 'Follow-up completed via 60s Daily Briefing.',
      });
      industrialStore.updateLead(item.leadId, { nextActionDate: '' });
      bumpBriefingDailyCounter(snapshot.user.id, 'callsCleared');
      showToast(`Logged follow-up for "${item.title}".`, 'success', 'Follow-Up Done');
      setStoreTick(t => t + 1);
    }
  };

  const handleMoveTomorrow = (item: BriefingTaskItem) => {
    if (item.kind === 'task' && item.projectCode && item.taskId) {
      const res = industrialStore.updatePlanTask(item.projectCode, item.taskId, {
        dueDate: snapshot.tomorrowIso,
      });
      if (res.success) {
        showToast(`Moved "${item.title}" to tomorrow (${snapshot.tomorrowIso}).`, 'info', 'Rescheduled');
      } else {
        showToast(res.message || 'Could not reschedule task.', 'warning', 'Check Schedule');
      }
      setStoreTick(t => t + 1);
      return;
    }
    if (item.kind === 'lead' && item.leadId) {
      industrialStore.updateLead(item.leadId, { nextActionDate: snapshot.tomorrowIso });
      showToast(`Moved follow-up to tomorrow (${snapshot.tomorrowIso}).`, 'info', 'Rescheduled');
      setStoreTick(t => t + 1);
    }
  };

  const handleQuickApprove = (approvalId: string, title: string) => {
    industrialStore.resolveApproval(
      approvalId,
      'Approved',
      `Approved from 60s ${isMorning ? 'Morning' : 'Evening'} Briefing.`,
      `${snapshot.role} (${snapshot.user.name})`
    );
    bumpBriefingDailyCounter(snapshot.user.id, 'approvalsCleared');
    showToast(`Approved "${title}".`, 'success', 'Decision Saved');
    setStoreTick(t => t + 1);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(goalDraft.replace(/[^0-9.]/g, '')) || 0;
    setMonthlyGoal(snapshot.user.id, numeric);
    setEditingGoal(false);
    setStoreTick(t => t + 1);
    if (numeric > 0) {
      showToast(`Monthly billing goal set to ${formatSmartInr(numeric)}.`, 'success', 'Goal Saved');
    }
  };

  const handleSnooze = () => {
    snoozeBriefing(snapshot.user.id, 60);
    showToast('Briefing snoozed for 1 hour.', 'info', 'Snoozed');
    onClose();
  };

  const handleHideToday = () => {
    hideBriefingForToday(snapshot.user.id);
    showToast('Got it — briefing won’t auto-open again today. You can always open it from the top bar.', 'info', 'Paused for Today');
    onClose();
  };

  const handleFinishPeriod = () => {
    markBriefingPeriodDone(snapshot.user.id, mode);
    if (isMorning) {
      showToast('Have a productive day!', 'success', 'Morning Briefing Complete');
    } else {
      showToast('Evening wrap-up saved. See you tomorrow!', 'success', 'Day Wrapped Up');
    }
    onClose();
  };

  // Visibility per active filter tab
  const showTasksSection = isMorning
    ? morningFilter === 'all' || morningFilter === 'tasks'
    : eveningFilter === 'all' || eveningFilter === 'due';

  const showSalesSection = isMorning
    ? snapshot.capabilities.canSeeSales && (morningFilter === 'all' || morningFilter === 'sales')
    : snapshot.capabilities.canSeeSales && (eveningFilter === 'all' || eveningFilter === 'expiring');

  const showOpsSection = isMorning
    ? snapshot.capabilities.canSeeOps && (morningFilter === 'all' || morningFilter === 'ops')
    : (eveningFilter === 'all' || eveningFilter === 'tomorrow');

  const showMoneySection = isMorning
    ? snapshot.capabilities.canSeeMoney && (morningFilter === 'all' || morningFilter === 'money')
    : snapshot.capabilities.canSeeMoney && (eveningFilter === 'all' || eveningFilter === 'money');

  const activeSalesList = isMorning ? snapshot.salesItems : snapshot.expiringQuotes;
  const activeOpsList = isMorning ? snapshot.opsItems : snapshot.tomorrowItems;

  const isCurrentViewEmpty =
    (!showTasksSection || snapshot.tasks.length === 0) &&
    (!showSalesSection || activeSalesList.length === 0) &&
    (!showOpsSection || activeOpsList.length === 0) &&
    (!showMoneySection || snapshot.moneyItems.length === 0);

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      className={`pdm-dialog brief-dialog ${isMorning ? 'is-morning' : 'is-evening'}`}
    >
      {/* Header */}
      <header className="brief-header">
        <div className="brief-header-lead">
          <div className="brief-mode-icon" aria-hidden="true">
            {isMorning ? <Sun size={20} strokeWidth={2.2} /> : <Moon size={19} strokeWidth={2.2} />}
          </div>
          <div style={{ minInlineSize: 0 }}>
            <div className="brief-eyebrow-row">
              <span className="brief-date-pill">{datePill}</span>
              <span className="brief-scope-pill">{snapshot.scopeLabel}</span>
              <span className="brief-role-pill">{snapshot.role}</span>
            </div>
            <h1 id={titleId} className="brief-title">
              {isMorning
                ? `Good Morning, ${firstName}! — 60s Morning Briefing`
                : `Evening Wrap-Up, ${firstName}! — 60s Evening Briefing`}
            </h1>
            <p className="brief-subtitle">
              {isMorning
                ? 'Here are today’s tasks, urgent jobs, waiting quotes, and quick checks to start fast.'
                : 'See what got finished today, what is still due, and quick checks for tomorrow morning.'}
            </p>
          </div>
        </div>

        <div className="brief-header-actions">
          <button
            type="button"
            className="brief-icon-btn"
            aria-label="Refresh briefing data"
            title="Refresh"
            onClick={() => setStoreTick(t => t + 1)}
          >
            <RotateCw size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="brief-icon-btn"
            aria-label="Print briefing summary"
            title="Print"
            onClick={() => window.print()}
          >
            <Printer size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close briefing"
            onClick={onClose}
            autoFocus
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Switch Strip: Morning / Evening + Category Filter Tabs */}
      <div className="brief-toolbar">
        <div className="brief-period-switch" role="tablist" aria-label="Briefing time of day">
          <button
            type="button"
            role="tab"
            aria-selected={isMorning}
            className={`brief-period-tab is-morning${isMorning ? ' active' : ''}`}
            onClick={() => setMode('morning')}
          >
            <Sun size={13} aria-hidden="true" />
            <span>Morning</span>
            <span className="brief-count-chip">{snapshot.counts.morningTotal}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isMorning}
            className={`brief-period-tab is-evening${!isMorning ? ' active' : ''}`}
            onClick={() => setMode('evening')}
          >
            <Moon size={13} aria-hidden="true" />
            <span>Evening</span>
            <span className="brief-count-chip">{snapshot.counts.eveningTotal}</span>
          </button>
        </div>

        <div className="brief-filter-scroller" role="tablist" aria-label="Filter briefing sections">
          {isMorning ? (
            <>
              <button type="button" role="tab" aria-selected={morningFilter === 'all'} className={`brief-filter-pill${morningFilter === 'all' ? ' active' : ''}`} onClick={() => setMorningFilter('all')}>
                All <span className="brief-mini-count">{snapshot.counts.morningTotal}</span>
              </button>
              <button type="button" role="tab" aria-selected={morningFilter === 'tasks'} className={`brief-filter-pill${morningFilter === 'tasks' ? ' active' : ''}`} onClick={() => setMorningFilter('tasks')}>
                Tasks &amp; Calls <span className="brief-mini-count">{snapshot.counts.tasksCount}</span>
              </button>
              {snapshot.capabilities.canSeeOps && (
                <button type="button" role="tab" aria-selected={morningFilter === 'ops'} className={`brief-filter-pill${morningFilter === 'ops' ? ' active' : ''}`} onClick={() => setMorningFilter('ops')}>
                  Jobs &amp; Stock <span className="brief-mini-count">{snapshot.counts.opsCount}</span>
                </button>
              )}
              {snapshot.capabilities.canSeeSales && (
                <button type="button" role="tab" aria-selected={morningFilter === 'sales'} className={`brief-filter-pill${morningFilter === 'sales' ? ' active' : ''}`} onClick={() => setMorningFilter('sales')}>
                  Sales &amp; Quotes <span className="brief-mini-count">{snapshot.counts.salesCount}</span>
                </button>
              )}
              {snapshot.capabilities.canSeeMoney && (
                <button type="button" role="tab" aria-selected={morningFilter === 'money'} className={`brief-filter-pill${morningFilter === 'money' ? ' active' : ''}`} onClick={() => setMorningFilter('money')}>
                  Money &amp; Approvals <span className="brief-mini-count">{snapshot.counts.moneyCount}</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" role="tab" aria-selected={eveningFilter === 'all'} className={`brief-filter-pill${eveningFilter === 'all' ? ' active' : ''}`} onClick={() => setEveningFilter('all')}>
                All Remaining <span className="brief-mini-count">{snapshot.counts.eveningTotal}</span>
              </button>
              <button type="button" role="tab" aria-selected={eveningFilter === 'due'} className={`brief-filter-pill${eveningFilter === 'due' ? ' active' : ''}`} onClick={() => setEveningFilter('due')}>
                Still Due <span className="brief-mini-count">{snapshot.counts.tasksCount}</span>
              </button>
              <button type="button" role="tab" aria-selected={eveningFilter === 'tomorrow'} className={`brief-filter-pill${eveningFilter === 'tomorrow' ? ' active' : ''}`} onClick={() => setEveningFilter('tomorrow')}>
                Tomorrow Prep <span className="brief-mini-count">{snapshot.counts.tomorrowCount}</span>
              </button>
              {snapshot.capabilities.canSeeSales && (
                <button type="button" role="tab" aria-selected={eveningFilter === 'expiring'} className={`brief-filter-pill${eveningFilter === 'expiring' ? ' active' : ''}`} onClick={() => setEveningFilter('expiring')}>
                  Expiring Quotes <span className="brief-mini-count">{snapshot.counts.expiringCount}</span>
                </button>
              )}
              {snapshot.capabilities.canSeeMoney && (
                <button type="button" role="tab" aria-selected={eveningFilter === 'money'} className={`brief-filter-pill${eveningFilter === 'money' ? ' active' : ''}`} onClick={() => setEveningFilter('money')}>
                  Money &amp; Approvals <span className="brief-mini-count">{snapshot.counts.moneyCount}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Scrollable Briefing Body */}
      <div className="brief-body">
        {/* HERO STRIP: Monthly Goal (Morning) OR What Got Finished Today (Evening) */}
        {isMorning ? (
          snapshot.capabilities.canSeeFinancials ? (
            <section className="brief-goal-card" aria-label="Monthly billing progress">
              <div className="brief-goal-left">
                <div className="brief-goal-icon" aria-hidden="true">
                  <Target size={16} />
                </div>
                <div>
                  <div className="brief-goal-title">
                    Monthly Billing ({monthLabel}):{' '}
                    <strong>{formatSmartInr(snapshot.monthlyGoal.billedThisMonth)}</strong>
                    {snapshot.monthlyGoal.goalAmount > 0 ? (
                      <span>
                        {' '}/ {formatSmartInr(snapshot.monthlyGoal.goalAmount)} ({snapshot.monthlyGoal.percent}%)
                      </span>
                    ) : null}
                  </div>
                  <div className="brief-goal-sub">
                    {snapshot.monthlyGoal.activeJobsCount} active {pluralize(snapshot.monthlyGoal.activeJobsCount, 'job')} ·{' '}
                    {snapshot.monthlyGoal.openQuotesCount} open {pluralize(snapshot.monthlyGoal.openQuotesCount, 'quote')} ·{' '}
                    {snapshot.monthlyGoal.wonDealsCount} won {pluralize(snapshot.monthlyGoal.wonDealsCount, 'deal')}
                  </div>
                </div>
              </div>

              {editingGoal ? (
                <form className="brief-goal-form" onSubmit={handleSaveGoal}>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={goalDraft}
                    onChange={e => setGoalDraft(e.target.value)}
                    placeholder="e.g. 500000"
                    aria-label="Monthly billing target in rupees"
                    autoFocus
                  />
                  <button type="submit" className="btn-primary" style={{ fontSize: '11px', padding: '5px 10px' }}>
                    Save
                  </button>
                  <button type="button" className="btn-ghost" style={{ fontSize: '11px', padding: '5px 8px' }} onClick={() => setEditingGoal(false)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="brief-goal-right">
                  {snapshot.monthlyGoal.goalAmount > 0 && (
                    <div className="brief-goal-track" role="img" aria-label={`${snapshot.monthlyGoal.percent}% of monthly goal`}>
                      <div style={{ transform: `scaleX(${snapshot.monthlyGoal.percent / 100})` }} />
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn-ghost brief-link-btn"
                    onClick={() => {
                      setGoalDraft(snapshot.monthlyGoal.goalAmount > 0 ? String(snapshot.monthlyGoal.goalAmount) : '');
                      setEditingGoal(true);
                    }}
                  >
                    {snapshot.monthlyGoal.goalAmount > 0 ? 'Edit Goal' : 'Set Monthly Goal'}
                  </button>
                </div>
              )}
            </section>
          ) : (
            <section className="brief-finished-grid" aria-label="Today's desk summary">
              <div className="brief-finished-tile">
                <strong>{snapshot.counts.tasksCount}</strong>
                <span>Tasks Due Today</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.counts.opsCount}</strong>
                <span>Stock &amp; Deliveries</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.counts.moneyCount}</strong>
                <span>Approvals / Checks</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.finishedToday.tasksDone}</strong>
                <span>Done Today</span>
              </div>
            </section>
          )
        ) : (
          <section className="brief-evening-hero" aria-label="What got finished today">
            <div className="brief-evening-hero-label">
              <Sparkles size={13} aria-hidden="true" />
              <span>What got finished today</span>
            </div>
            <div className="brief-finished-grid">
              <div className="brief-finished-tile">
                <strong>{snapshot.finishedToday.tasksDone}</strong>
                <span>Tasks Done</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.finishedToday.callsCleared}</strong>
                <span>Calls Cleared</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.finishedToday.quotesSent}</strong>
                <span>Quotes Sent</span>
              </div>
              <div className="brief-finished-tile">
                <strong>{snapshot.finishedToday.approvalsOrBills}</strong>
                <span>Bills &amp; Approvals</span>
              </div>
            </div>
          </section>
        )}

        {/* ALL CLEAR STATE */}
        {isCurrentViewEmpty && (
          <div className="brief-empty-state">
            <div className="brief-empty-icon">
              <CheckCircle2 size={22} aria-hidden="true" />
            </div>
            <strong>You’re all caught up!</strong>
            <span>Zero urgent items are waiting in this view right now. Enjoy the clear desk.</span>
          </div>
        )}

        {/* SECTION 1: TODAY'S TASKS & FOLLOW-UP CALLS */}
        {showTasksSection && snapshot.tasks.length > 0 && (
          <section className="brief-section" aria-label={isMorning ? 'Today’s tasks and follow-up calls' : 'Tasks still remaining'}>
            <div className="brief-section-head">
              <span className="brief-section-title">
                <Clock size={14} color="#0284c7" aria-hidden="true" />
                <span>{isMorning ? 'Today’s Tasks & Follow-Up Calls' : 'Tasks & Calls Still Remaining'}</span>
                <span className="brief-sec-badge">{snapshot.tasks.length}</span>
              </span>
              <button type="button" className="btn-ghost brief-link-btn" onClick={() => jumpTo(snapshot.capabilities.canSeeSales ? { tab: 'commercial', subTab: 'leads' } : 'projects')}>
                Open Board <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div className="brief-item-stack">
              {snapshot.tasks.map(item => (
                <div key={item.id} className="brief-item-row">
                  <div className="brief-item-main">
                    <div className="brief-item-badges">
                      <span className={`status-pill ${item.badgeTone}`} style={{ fontSize: '10px' }}>
                        {item.badgeText}
                      </span>
                      {item.priorityLabel && (
                        <span className="brief-subtle-chip">{item.priorityLabel}</span>
                      )}
                    </div>
                    <strong className="brief-item-title">{item.title}</strong>
                    <span className="brief-item-sub">{item.subtitle}</span>
                  </div>

                  <div className="brief-item-actions">
                    <button
                      type="button"
                      className="brief-done-btn"
                      onClick={() => handleTaskDone(item)}
                    >
                      <Check size={13} aria-hidden="true" />
                      <span>{isMorning ? 'Done' : 'Did It'}</span>
                    </button>
                    <button
                      type="button"
                      className="brief-tmr-btn"
                      onClick={() => handleMoveTomorrow(item)}
                    >
                      <Calendar size={12} aria-hidden="true" />
                      <span>{isMorning ? 'Tomorrow' : 'Move to Tomorrow'}</span>
                    </button>
                    {item.whatsappUrl && (
                      <a
                        href={item.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="brief-wa-btn"
                        aria-label={`Open WhatsApp chat for ${item.title}`}
                        title="Send WhatsApp message"
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="brief-jump-btn"
                      aria-label={`Open ${item.title}`}
                      title="Open"
                      onClick={() => jumpTo(item.targetIntent)}
                    >
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 2: HOT LEADS, WAITING OR EXPIRING QUOTES */}
        {showSalesSection && activeSalesList.length > 0 && (
          <section className="brief-section" aria-label={isMorning ? 'Hot leads and waiting quotes' : 'Expiring quotes'}>
            <div className="brief-section-head">
              <span className="brief-section-title">
                <Flame size={14} color="#c2410c" aria-hidden="true" />
                <span>{isMorning ? 'Hot Leads & Waiting Quotes' : 'Expiring Quotes to Follow Up'}</span>
                <span className="brief-sec-badge">{activeSalesList.length}</span>
              </span>
              <button type="button" className="btn-ghost brief-link-btn" onClick={() => jumpTo({ tab: 'commercial', subTab: 'quotes' })}>
                All Quotes <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div className="brief-card-grid">
              {activeSalesList.map(item => (
                <div key={item.id} className="brief-mini-card">
                  <div className="brief-item-main">
                    <div className="brief-item-badges">
                      <span className={`status-pill ${item.badgeTone}`} style={{ fontSize: '10px' }}>
                        {item.badgeText}
                      </span>
                      {item.valueText && <strong className="brief-money-chip">{item.valueText}</strong>}
                    </div>
                    <strong className="brief-item-title">{item.title}</strong>
                    <span className="brief-item-sub">{item.subtitle}</span>
                  </div>
                  <div className="brief-mini-actions">
                    {item.whatsappUrl && (
                      <a
                        href={item.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="brief-wa-btn"
                        aria-label={`WhatsApp ${item.title}`}
                        title="Message on WhatsApp"
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="brief-jump-btn"
                      aria-label={`Open ${item.title}`}
                      onClick={() => jumpTo(item.targetIntent)}
                    >
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 3: JOBS, BLOCKERS, STOCK & DELIVERIES (or TOMORROW PREP in Evening) */}
        {showOpsSection && activeOpsList.length > 0 && (
          <section className="brief-section" aria-label={isMorning ? 'Jobs, stock and deliveries' : 'Tomorrow preparation'}>
            <div className="brief-section-head">
              <span className="brief-section-title">
                <AlertTriangle size={14} color="#d97706" aria-hidden="true" />
                <span>{isMorning ? 'Jobs, Low Stock & Incoming Deliveries' : 'Tomorrow Morning Prep'}</span>
                <span className="brief-sec-badge">{activeOpsList.length}</span>
              </span>
              <button type="button" className="btn-ghost brief-link-btn" onClick={() => jumpTo(snapshot.capabilities.canSeeOps ? 'projects' : 'dashboard')}>
                View Module <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div className="brief-card-grid">
              {activeOpsList.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className="brief-mini-card is-clickable"
                  onClick={() => jumpTo(item.targetIntent)}
                >
                  <div className="brief-item-main">
                    <div className="brief-item-badges">
                      <span className={`status-pill ${item.badgeTone}`} style={{ fontSize: '10px' }}>
                        {item.badgeText}
                      </span>
                    </div>
                    <strong className="brief-item-title">{item.title}</strong>
                    <span className="brief-item-sub">{item.subtitle}</span>
                  </div>
                  <ArrowUpRight size={14} className="brief-jump-arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* SECTION 4: PAYMENTS, LOCKED POs & PENDING APPROVALS */}
        {showMoneySection && snapshot.moneyItems.length > 0 && (
          <section className="brief-section" aria-label="Payments, locked orders and approvals">
            <div className="brief-section-head">
              <span className="brief-section-title">
                <CreditCard size={14} color="#059669" aria-hidden="true" />
                <span>Payments, Supplier Locks &amp; Approvals</span>
                <span className="brief-sec-badge">{snapshot.moneyItems.length}</span>
              </span>
              <button type="button" className="btn-ghost brief-link-btn" onClick={() => jumpTo('approvals')}>
                Approvals &amp; Bills <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </div>

            <div className="brief-card-grid">
              {snapshot.moneyItems.map(item => (
                <div key={item.id} className="brief-mini-card">
                  <div className="brief-item-main">
                    <div className="brief-item-badges">
                      <span className={`status-pill ${item.badgeTone}`} style={{ fontSize: '10px' }}>
                        {item.badgeText}
                      </span>
                      {item.amountText && <strong className="brief-money-chip">{item.amountText}</strong>}
                    </div>
                    <strong className="brief-item-title">{item.title}</strong>
                    <span className="brief-item-sub">{item.subtitle}</span>
                  </div>

                  <div className="brief-mini-actions">
                    {item.canQuickApprove && item.approval && (
                      <button
                        type="button"
                        className="brief-done-btn"
                        style={{ padding: '5px 9px', fontSize: '11px' }}
                        onClick={() => handleQuickApprove(item.approval!.id, item.title)}
                      >
                        <ShieldAlert size={12} aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    )}
                    {item.whatsappUrl && (
                      <a
                        href={item.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="brief-wa-btn"
                        aria-label={`Send WhatsApp payment reminder for ${item.title}`}
                        title="Send WhatsApp reminder"
                      >
                        <MessageCircle size={14} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="brief-jump-btn"
                      aria-label={`Open ${item.title}`}
                      onClick={() => jumpTo(item.targetIntent)}
                    >
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="brief-footer">
        <div className="brief-footer-left">
          <button type="button" className="btn-ghost brief-quiet-action" onClick={handleSnooze}>
            <Clock size={13} aria-hidden="true" />
            <span>Snooze 1 hr</span>
          </button>
          <button type="button" className="btn-ghost brief-quiet-action" onClick={handleHideToday}>
            <span>Don&rsquo;t auto-open today</span>
          </button>
        </div>

        <div className="brief-footer-right">
          {!isMorning && (
            <button type="button" className="btn-secondary" style={{ fontSize: '12px', padding: '7px 14px', borderRadius: '9999px' }} onClick={onClose}>
              Keep Working
            </button>
          )}
          <button
            type="button"
            className={`brief-cta-btn ${isMorning ? 'is-morning' : 'is-evening'}`}
            onClick={handleFinishPeriod}
          >
            {isMorning ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
            <span>{isMorning ? 'Start My Day' : 'Wrap Up Day'}</span>
          </button>
        </div>
      </footer>
    </NativeModalDialog>
  );
};
