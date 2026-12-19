import React, { useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock,
  Coins,
  Edit3,
  Filter,
  ListTodo,
  Paperclip,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X
} from 'lucide-react';
import {
  Project,
  ProjectExpense,
  ProjectStage,
  ProjectStageTask,
  PurchaseOrder,
  TaskProofAttachment,
  UserProfile
} from '../../types';
import { formatLakhs, formatShortDate, formatShortPerson, getTaskHealth } from './helpers';
import { CrmDatePicker } from '../ui/CrmDatePicker';
import { CrmPopover } from '../ui/CrmPopover';
import { anchorTriggerStyle, buildSafeAnchorName } from '../../utils/popoverPosition';

const TaskAssigneePopoverPicker: React.FC<{
  taskTitle: string;
  taskAssignees: string[];
  teamMembers: string[];
  isOpen: boolean;
  onOpenChange: (next: boolean) => void;
  onToggleAssignee: (member: string) => void;
}> = ({ taskTitle, taskAssignees, teamMembers, isOpen, onOpenChange, onToggleAssignee }) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const reactId = useId();
  const anchorName = useMemo(() => buildSafeAnchorName('tsk-asn', reactId), [reactId]);

  return (
    <div style={{ position: 'relative' }}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-expanded={isOpen}
        aria-label={`Assign specialists for ${taskTitle}`}
        style={{
          ...anchorTriggerStyle(anchorName),
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '4px 9px',
          borderRadius: 'var(--radius-sm)',
          background: isOpen ? 'var(--color-pill-mint-bg)' : 'var(--bg-secondary)',
          border: isOpen ? '1px solid var(--color-pill-mint-border)' : '1px solid rgba(94, 32, 4, 0.12)',
          fontSize: '11px',
          fontWeight: 600,
          color: isOpen ? 'var(--color-pill-mint-text)' : 'var(--text-main)'
        }}
      >
        <span style={{ maxWidth: '124px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {taskAssignees.length === 1
            ? formatShortPerson(taskAssignees[0])
            : `${formatShortPerson(taskAssignees[0])} +${taskAssignees.length - 1}`}
        </span>
        <ChevronDown
          size={11}
          aria-hidden="true"
          style={{
            color: 'var(--text-muted)',
            transform: isOpen ? 'rotate(180deg)' : undefined,
            transition: 'transform 0.16s ease'
          }}
        />
      </button>

      <CrmPopover
        open={isOpen}
        onOpenChange={onOpenChange}
        triggerRef={triggerRef}
        anchorName={anchorName}
        align="end"
        role="dialog"
        ariaLabel={`Assign specialists for ${taskTitle}`}
        style={{ width: '232px', padding: '8px' }}
      >
        <div className="eyebrow-pill" style={{ padding: '2px 6px 6px', borderBottom: '1px solid rgba(94, 32, 4, 0.08)', marginBottom: '4px' }}>
          Assign Specialists ({taskAssignees.length})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {teamMembers.map(tm => {
            const isAssigned = taskAssignees.includes(tm);
            return (
              <button
                key={tm}
                type="button"
                className={`crm-popover-option ${isAssigned ? 'is-selected' : ''}`}
                onClick={() => onToggleAssignee(tm)}
              >
                <span>{tm}</span>
                {isAssigned && <Check size={12} strokeWidth={3} color="#c2410c" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px solid rgba(94, 32, 4, 0.08)', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn-secondary pdm-btn-compact"
            onClick={() => onOpenChange(false)}
          >
            Done
          </button>
        </div>
      </CrmPopover>
    </div>
  );
};

export interface OverviewTabProps {
  liveProject: Project;
  currentUser: UserProfile | null;
  projectStages: ProjectStage[];
  selectedStageIdx: number;
  setSelectedStageIdx: (idx: number) => void;
  totalSpent: number;
  remainingBudget: number;
  utilization: number;
  isOverBudget: boolean;
  isWarning: boolean;
  savingsCalc: {
    isCostSavingApplied: boolean;
    incentiveAmount: number;
    savingsAchieved: number;
    incentiveRate: number;
    marginExpansion: number;
  };
  purchaseOrders: PurchaseOrder[];
  expenses: ProjectExpense[];
  isEditingBlocker: boolean;
  setIsEditingBlocker: (v: boolean) => void;
  blockerText: string;
  setBlockerText: (v: string) => void;
  onSaveBlocker: (text: string | undefined) => void;
  onOpenBudgetManager: () => void;
  onOpenIncentiveTab: () => void;
  onOpenVerticalSOPModal: () => void;
  onOpenAddStageModal: () => void;
  onOpenEditStageModal: (stage: ProjectStage) => void;
  onAdvanceMilestone: () => void;
  onMoveStage: (stageId: string, dir: 'up' | 'down') => void;
  onDeleteStage: (stageId: string, stageTitle: string) => void;
  onOpenSiteExpense: () => void;
  onUpdateStageBudget: (stageId: string, nextBudget: number) => void;
  isEditingCurrentStageBudget: boolean;
  setIsEditingCurrentStageBudget: (v: boolean) => void;
  tempStageBudget: number;
  setTempStageBudget: (v: number) => void;
  taskAssigneeFilter: 'all' | 'me' | string;
  setTaskAssigneeFilter: (f: 'all' | 'me' | string) => void;
  activeAssigneeDropdownTaskId: string | null;
  setActiveAssigneeDropdownTaskId: (id: string | null) => void;
  onToggleTask: (stageId: string, taskId: string) => void;
  onDeleteTask: (stageId: string, taskId: string) => void;
  onToggleAssigneeOnTask: (stageId: string, taskId: string, member: string) => void;
  onOpenProofModal: (stageId: string, task: ProjectStageTask) => void;
  onViewProofAttachment: (task: ProjectStageTask, attachment: TaskProofAttachment) => void;
  newTaskTitle: string;
  setNewTaskTitle: (v: string) => void;
  newTaskGroup: string;
  setNewTaskGroup: (v: string) => void;
  newTaskCustomGroup: string;
  setNewTaskCustomGroup: (v: string) => void;
  isCreatingNewGroup: boolean;
  setIsCreatingNewGroup: (v: boolean) => void;
  newTaskAssignees: string[];
  setNewTaskAssignees: (v: string[]) => void;
  newTaskStartDate: string;
  setNewTaskStartDate: (v: string) => void;
  newTaskDueDate: string;
  setNewTaskDueDate: (v: string) => void;
  newTaskProofRequired: boolean;
  setNewTaskProofRequired: (v: boolean) => void;
  onAddNewTask: (e: React.FormEvent, stageId: string) => void;
  directorialNotificationAlert: {
    title: string;
    message: string;
    stageTitle: string;
  } | null;
  onDismissDirectorialAlert: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  liveProject,
  currentUser,
  projectStages,
  selectedStageIdx,
  setSelectedStageIdx,
  totalSpent,
  remainingBudget,
  utilization,
  isOverBudget,
  isWarning,
  savingsCalc,
  purchaseOrders,
  expenses,
  isEditingBlocker,
  setIsEditingBlocker,
  blockerText,
  setBlockerText,
  onSaveBlocker,
  onOpenBudgetManager,
  onOpenIncentiveTab,
  onOpenVerticalSOPModal,
  onOpenAddStageModal,
  onOpenEditStageModal,
  onAdvanceMilestone,
  onMoveStage,
  onDeleteStage,
  onOpenSiteExpense,
  onUpdateStageBudget,
  isEditingCurrentStageBudget,
  setIsEditingCurrentStageBudget,
  tempStageBudget,
  setTempStageBudget,
  taskAssigneeFilter,
  setTaskAssigneeFilter,
  activeAssigneeDropdownTaskId,
  setActiveAssigneeDropdownTaskId,
  onToggleTask,
  onDeleteTask,
  onToggleAssigneeOnTask,
  onOpenProofModal,
  onViewProofAttachment,
  newTaskTitle,
  setNewTaskTitle,
  newTaskGroup,
  setNewTaskGroup,
  newTaskCustomGroup,
  setNewTaskCustomGroup,
  isCreatingNewGroup,
  setIsCreatingNewGroup,
  newTaskAssignees,
  setNewTaskAssignees,
  newTaskStartDate,
  setNewTaskStartDate,
  newTaskDueDate,
  setNewTaskDueDate,
  newTaskProofRequired,
  setNewTaskProofRequired,
  onAddNewTask,
  directorialNotificationAlert,
  onDismissDirectorialAlert
}) => {
  const currentSelectedStage = projectStages[selectedStageIdx] || projectStages[0];
  const isStageWiseBudget = liveProject.budgetingMode === 'Stage-Wise';
  const [isTaskComposerOpen, setIsTaskComposerOpen] = useState(false);
  const completedStagesCount = projectStages.filter(s => s.status === 'Completed').length;

  return (
    <div className="pdm-stack">
      {/* 1. Calm 3-Card Summary Strip (4 cards only when gainsharing unlocked) */}
      <div className={`pdm-summary-grid ${savingsCalc.isCostSavingApplied ? 'has-bonus' : ''}`}>
        {/* Progress */}
        <article className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-title">Work Progress</span>
            <span className="status-pill neutral">Due {formatShortDate(liveProject.targetDate, true)}</span>
          </div>
          <div className="pdm-kpi-main">
            <span className="pdm-kpi-val">{liveProject.progressPercent}%</span>
            <span className="pdm-kpi-context" title={liveProject.currentMilestone}>
              {liveProject.currentMilestone}
            </span>
          </div>
          <div className="progress-track" aria-label={`Overall progress ${liveProject.progressPercent}%`}>
            <div
              className="progress-fill green"
              style={{ width: `${Math.min(liveProject.progressPercent, 100)}%` }}
            />
          </div>
          <div className="pdm-kpi-foot">
            <span>{completedStagesCount} of {projectStages.length} stages completed</span>
            <strong className="num-val" style={{ color: 'var(--text-secondary)' }}>
              {liveProject.status}
            </strong>
          </div>
        </article>

        {/* Budget */}
        <article className={`pdm-kpi-card ${isOverBudget ? 'is-danger' : isWarning ? 'is-warning' : ''}`}>
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-title">
              Project Budget
              <span className={`status-pill ${isOverBudget ? 'danger' : isWarning ? 'warning' : 'neutral'}`}>
                {utilization}%
              </span>
            </span>
            <button
              type="button"
              className="pdm-inline-link"
              onClick={onOpenBudgetManager}
              title="Manage budgeting mode and stage allocations"
            >
              <Edit3 size={12} aria-hidden="true" />
              <span>Manage</span>
            </button>
          </div>
          <div className="pdm-kpi-main">
            <span className="pdm-kpi-val">{formatLakhs(totalSpent)}</span>
            <span className="pdm-kpi-context">
              of {formatLakhs(liveProject.budgetApproved)} approved
            </span>
          </div>
          <div className="progress-track" aria-label={`Budget utilization ${utilization}%`}>
            <div
              className={`progress-fill ${isOverBudget ? 'red' : isWarning ? 'amber' : 'green'}`}
              style={{ width: `${Math.min(utilization, 100)}%` }}
            />
          </div>
          <div className="pdm-kpi-foot">
            <span>
              {isStageWiseBudget ? 'Stage-wise' : 'Whole pool'} · Actual {formatLakhs(liveProject.actualCost)}
            </span>
            <strong style={{ color: isOverBudget ? '#b91c1c' : '#166534' }}>
              {remainingBudget > 0
                ? `${formatLakhs(remainingBudget)} left`
                : `Over by ${formatLakhs(Math.abs(liveProject.budgetApproved - totalSpent))}`}
            </strong>
          </div>
        </article>

        {/* Site Blockers */}
        <article className={`pdm-kpi-card ${liveProject.mainBlocker ? 'is-warning' : ''}`}>
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-title">
              {liveProject.mainBlocker ? (
                <AlertTriangle size={13} color="#b45309" aria-hidden="true" />
              ) : (
                <ShieldCheck size={13} color="#059669" aria-hidden="true" />
              )}
              <span>Site Blockers</span>
            </span>
            {!isEditingBlocker && (
              <button
                type="button"
                className="pdm-inline-link"
                onClick={() => {
                  setBlockerText(liveProject.mainBlocker || '');
                  setIsEditingBlocker(true);
                }}
              >
                {liveProject.mainBlocker ? 'Edit' : 'Report Blocker'}
              </button>
            )}
          </div>

          {isEditingBlocker ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label htmlFor="pdm-blocker-input" className="visually-hidden">
                Describe active site blocker
              </label>
              <input
                id="pdm-blocker-input"
                type="text"
                className="form-input"
                value={blockerText}
                onChange={(e) => setBlockerText(e.target.value)}
                placeholder="Describe site blocker or constraint..."
                style={{ padding: '6px 10px', fontSize: '12px' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                <button
                  type="button"
                  className="btn-secondary pdm-btn-compact"
                  onClick={() => setIsEditingBlocker(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary pdm-btn-compact"
                  onClick={() => onSaveBlocker(blockerText.trim() || undefined)}
                >
                  Save
                </button>
              </div>
            </div>
          ) : liveProject.mainBlocker ? (
            <>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#92400e', lineHeight: 1.35 }}>
                {liveProject.mainBlocker}
              </div>
              <div className="pdm-kpi-foot">
                <span>Blocks stage sign-offs</span>
                <button
                  type="button"
                  className="btn-secondary pdm-btn-compact"
                  onClick={() => onSaveBlocker(undefined)}
                >
                  Mark Resolved
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="pdm-kpi-main">
                <span className="pdm-kpi-val" style={{ fontSize: '18px' }}>None</span>
                <span className="status-pill completed">On schedule</span>
              </div>
              <div className="pdm-kpi-foot">
                <span>All active workstreams unobstructed</span>
              </div>
            </>
          )}
        </article>

        {/* Gainsharing Bonus (only shown when unlocked) */}
        {savingsCalc.isCostSavingApplied && (
          <article className="pdm-kpi-card is-accent">
            <div className="pdm-kpi-head">
              <span className="pdm-kpi-title">
                <Award size={13} color="#059669" aria-hidden="true" />
                <span>Team Bonus</span>
              </span>
              <span className="status-pill completed">
                {liveProject.incentiveStatus || 'Unlocked'}
              </span>
            </div>
            <div className="pdm-kpi-main">
              <span className="pdm-kpi-val" style={{ color: '#059669' }}>
                ₹{(savingsCalc.incentiveAmount / 1000).toFixed(0)}k
              </span>
              <span className="pdm-kpi-context">
                on ₹{(savingsCalc.savingsAchieved / 1000).toFixed(0)}k saved
              </span>
            </div>
            <div className="pdm-kpi-foot">
              <span>+{savingsCalc.marginExpansion}% margin gain</span>
              <button type="button" className="pdm-inline-link" onClick={onOpenIncentiveTab}>
                <span>Breakdown</span>
                <ArrowRight size={11} aria-hidden="true" />
              </button>
            </div>
          </article>
        )}
      </div>

      {/* 2. Engineering Milestone Roadmap */}
      <section className="pdm-section" aria-labelledby="pdm-roadmap-heading">
        {directorialNotificationAlert && (
          <div className="explain-banner" role="status" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <Award size={16} color="#059669" style={{ marginTop: '2px', flexShrink: 0 }} aria-hidden="true" />
              <div>
                <strong>{directorialNotificationAlert.title}:</strong> {directorialNotificationAlert.message}
              </div>
            </div>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onDismissDirectorialAlert}
              aria-label="Dismiss milestone notification"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="pdm-section-head">
          <div>
            <h2 id="pdm-roadmap-heading" className="pdm-section-title">
              <span>Milestone Roadmap</span>
              <span className="pdm-tab-count">{projectStages.length} stages</span>
            </h2>
            <p className="pdm-section-sub">
              Select a stage below to inspect checklist items, assign specialists, or log expenses.
            </p>
          </div>

          <div className="pdm-actions-row">
            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={onOpenVerticalSOPModal}
              title={`Manage default ${liveProject.vertical} SOP stages`}
            >
              <BookOpen size={13} aria-hidden="true" />
              <span>SOP Templates</span>
            </button>

            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={onOpenAddStageModal}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Add Stage</span>
            </button>

            <button
              type="button"
              className="btn-lime pdm-btn-compact"
              onClick={onAdvanceMilestone}
              title="Sign off current active stage and advance project"
            >
              <CheckCircle2 size={13} aria-hidden="true" />
              <span>Sign Off &amp; Advance</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Stage Cards Rail */}
        <div className="pdm-stage-rail" role="list" aria-label="Project stages">
          {projectStages.map((st, idx) => {
            const isSelected = idx === selectedStageIdx;
            const isCompleted = st.status === 'Completed';
            const isActive = st.status === 'In Progress';
            const taskTotal = st.tasks.length;
            const taskCompleted = st.tasks.filter(t => t.completed).length;
            const taskPct = taskTotal > 0 ? Math.round((taskCompleted / taskTotal) * 100) : isCompleted ? 100 : 0;
            const stBudget = st.budgetAllocated || 0;
            const stSpent = (st.actualCost || 0) + (st.committedCost || 0);
            const stOverrun = isStageWiseBudget && stBudget > 0 && stSpent > stBudget;

            return (
              <button
                key={st.id || idx}
                type="button"
                role="listitem"
                aria-current={isSelected ? 'step' : undefined}
                onClick={() => setSelectedStageIdx(idx)}
                className={`pdm-stage-card ${isSelected ? 'is-selected' : isActive ? 'is-active' : isCompleted ? 'is-completed' : ''}`}
              >
                <div className="pdm-stage-card-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className={`pdm-stage-num ${isCompleted ? 'is-done' : isActive ? 'is-live' : ''}`}>
                      {isCompleted ? (
                        <Check size={11} strokeWidth={3} aria-hidden="true" />
                      ) : isActive ? (
                        <CircleDot size={11} aria-hidden="true" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 600, color: isActive ? '#059669' : 'var(--text-muted)' }}>
                      {isCompleted ? 'Done' : isActive ? 'Active' : `Stage 0${idx + 1}`}
                    </span>
                  </div>
                  {isSelected && (
                    <span className="status-pill info" style={{ padding: '1px 7px', fontSize: '10px' }}>
                      Viewing
                    </span>
                  )}
                </div>

                <div className="pdm-stage-title">{st.title}</div>

                {isStageWiseBudget && stBudget > 0 && (
                  <div style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '10.5px',
                    color: stOverrun ? '#b91c1c' : 'var(--text-muted)'
                  }}>
                    <span>Cap {formatLakhs(stBudget)}</span>
                    <strong className="num-val">{formatLakhs(stSpent)}</strong>
                  </div>
                )}

                <div style={{ width: '100%', marginTop: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <span>{taskCompleted}/{taskTotal} tasks</span>
                    <span className="num-val">{taskPct}%</span>
                  </div>
                  <div className="progress-track" style={{ height: '4px' }}>
                    <div
                      className={`progress-fill ${isCompleted ? 'green' : isActive ? 'dark' : ''}`}
                      style={{
                        width: `${taskPct}%`,
                        background: !isCompleted && !isActive ? '#94a3b8' : undefined
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Workspace */}
        {currentSelectedStage && (() => {
          const allActiveStageTasks = currentSelectedStage.tasks || [];
          const completedStageTasks = allActiveStageTasks.filter(t => t.completed).length;
          const totalStageTasks = allActiveStageTasks.length;
          const stageProgressPct =
            totalStageTasks > 0
              ? Math.round((completedStageTasks / totalStageTasks) * 100)
              : currentSelectedStage.status === 'Completed'
                ? 100
                : 0;

          const currentUserName = currentUser?.name || '';
          const myTasksCount = allActiveStageTasks.filter(t => {
            const assignees = t.assignees && t.assignees.length > 0 ? t.assignees : [t.assignedTo];
            return assignees.some(
              a =>
                a.toLowerCase().includes(currentUserName.toLowerCase()) ||
                currentUserName.toLowerCase().includes(a.toLowerCase())
            );
          }).length;

          const activeStageTasks = allActiveStageTasks.filter(t => {
            if (taskAssigneeFilter === 'all') return true;
            const assignees = t.assignees && t.assignees.length > 0 ? t.assignees : [t.assignedTo];
            if (taskAssigneeFilter === 'me') {
              return assignees.some(
                a =>
                  a.toLowerCase().includes(currentUserName.toLowerCase()) ||
                  currentUserName.toLowerCase().includes(a.toLowerCase())
              );
            }
            return assignees.includes(taskAssigneeFilter);
          });

          const rawGroups =
            currentSelectedStage.taskGroups && currentSelectedStage.taskGroups.length > 0
              ? currentSelectedStage.taskGroups
              : Array.from(new Set(allActiveStageTasks.map(t => t.group || 'General Tasks')));
          const groupsList = rawGroups.length > 0 ? rawGroups : ['General Tasks'];

          const stBudget = currentSelectedStage.budgetAllocated || 0;
          const stActual = currentSelectedStage.actualCost || 0;
          const stCommitted = currentSelectedStage.committedCost || 0;
          const stTotal = stActual + stCommitted;
          const stHeadroom = stBudget - stTotal;
          const stOverrun = stBudget > 0 && stTotal > stBudget;
          const stUtil = stBudget > 0 ? Number(((stTotal / stBudget) * 100).toFixed(1)) : 0;

          const stagePOs = purchaseOrders.filter(
            po => po.stageId === currentSelectedStage.id || po.stageTitle === currentSelectedStage.title
          );
          const stageExpenses = expenses.filter(
            ex => ex.stageId === currentSelectedStage.id || ex.stageTitle === currentSelectedStage.title
          );

          return (
            <div className="pdm-stage-panel">
              {/* Stage Header */}
              <div className="pdm-section-head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="pdm-code-chip">Stage 0{selectedStageIdx + 1}</span>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-primary-dark)', margin: 0 }}>
                      {currentSelectedStage.title}
                    </h3>
                    <span
                      className={`status-pill ${
                        currentSelectedStage.status === 'Completed'
                          ? 'completed'
                          : currentSelectedStage.status === 'In Progress'
                            ? 'warning'
                            : 'neutral'
                      }`}
                    >
                      {currentSelectedStage.status === 'In Progress'
                        ? 'Active'
                        : currentSelectedStage.status === 'Pending'
                          ? 'Upcoming'
                          : 'Completed'}
                    </span>
                  </div>
                  {currentSelectedStage.description && (
                    <p className="pdm-section-sub">{currentSelectedStage.description}</p>
                  )}
                  {currentSelectedStage.completedAt && (
                    <p className="pdm-section-sub" style={{ color: '#166534', fontWeight: 600 }}>
                      Signed off by {currentSelectedStage.completedBy || liveProject.owner} on {currentSelectedStage.completedAt}
                    </p>
                  )}
                </div>

                <div className="pdm-actions-row">
                  <span className="status-pill neutral num-val">
                    {completedStageTasks}/{totalStageTasks} done ({stageProgressPct}%)
                  </span>

                  {projectStages.length > 1 && (
                    <div
                      role="group"
                      aria-label="Reorder stage position"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '2px',
                        padding: '2px',
                        borderRadius: '8px',
                        background: '#ffffff',
                        border: '1px solid rgba(94, 32, 4, 0.1)'
                      }}
                    >
                      <button
                        type="button"
                        className="pdm-icon-btn"
                        style={{ border: 'none', width: '24px', height: '24px' }}
                        onClick={() => onMoveStage(currentSelectedStage.id, 'up')}
                        disabled={selectedStageIdx === 0}
                        aria-label="Move stage earlier in roadmap"
                        title="Move stage earlier in roadmap"
                      >
                        <ArrowUp size={12} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="pdm-icon-btn"
                        style={{ border: 'none', width: '24px', height: '24px' }}
                        onClick={() => onMoveStage(currentSelectedStage.id, 'down')}
                        disabled={selectedStageIdx === projectStages.length - 1}
                        aria-label="Move stage later in roadmap"
                        title="Move stage later in roadmap"
                      >
                        <ArrowDown size={12} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn-secondary pdm-btn-compact"
                    onClick={() => onOpenEditStageModal(currentSelectedStage)}
                  >
                    <Edit3 size={12} aria-hidden="true" />
                    <span>Edit Stage</span>
                  </button>

                  {projectStages.length > 1 && (
                    <button
                      type="button"
                      className="pdm-icon-btn danger"
                      onClick={() => onDeleteStage(currentSelectedStage.id, currentSelectedStage.title)}
                      aria-label={`Delete stage ${currentSelectedStage.title}`}
                      title="Delete stage"
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Compact Stage Financials */}
              <div className="pdm-section" style={{ padding: '12px 14px', gap: '10px' }}>
                <div className="pdm-section-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Coins size={14} color="#c2410c" aria-hidden="true" />
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                      Stage Cost Summary
                    </span>
                    {stOverrun && (
                      <span className="status-pill danger">Overrun ({stUtil}%)</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-secondary pdm-btn-compact"
                    onClick={onOpenSiteExpense}
                  >
                    <Receipt size={12} aria-hidden="true" />
                    <span>Log Expense</span>
                  </button>
                </div>

                <div className="pdm-stage-finance-grid">
                  <div className="pdm-mini-stat">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="eyebrow-pill">Allocated</span>
                      {!isEditingCurrentStageBudget && (
                        <button
                          type="button"
                          className="pdm-inline-link"
                          style={{ padding: '1px 4px' }}
                          onClick={() => {
                            setTempStageBudget(stBudget);
                            setIsEditingCurrentStageBudget(true);
                          }}
                          aria-label="Edit allocated stage budget"
                        >
                          <Edit3 size={11} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {isEditingCurrentStageBudget ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                        <label htmlFor="pdm-stage-budget-inline" className="visually-hidden">
                          Stage allocated budget in rupees
                        </label>
                        <input
                          id="pdm-stage-budget-inline"
                          type="number"
                          className="form-input"
                          value={tempStageBudget}
                          onChange={e => setTempStageBudget(Number(e.target.value))}
                          style={{ padding: '4px 6px', fontSize: '11.5px', minWidth: 0 }}
                        />
                        <button
                          type="button"
                          className="btn-lime pdm-btn-compact"
                          style={{ padding: '4px 8px' }}
                          aria-label="Save stage budget"
                          onClick={() => {
                            onUpdateStageBudget(currentSelectedStage.id, Number(tempStageBudget));
                            setIsEditingCurrentStageBudget(false);
                          }}
                        >
                          <Check size={11} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="btn-secondary pdm-btn-compact"
                          style={{ padding: '4px 8px' }}
                          aria-label="Cancel stage budget edit"
                          onClick={() => setIsEditingCurrentStageBudget(false)}
                        >
                          <X size={11} aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <strong className="num-val" style={{ fontSize: '15px', color: 'var(--color-primary-dark)' }}>
                        {formatLakhs(stBudget, 2)}
                      </strong>
                    )}
                  </div>

                  <div className="pdm-mini-stat">
                    <span className="eyebrow-pill">Actual Incurred</span>
                    <strong className="num-val" style={{ fontSize: '15px', color: 'var(--color-primary-dark)' }}>
                      {formatLakhs(stActual, 2)}
                    </strong>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                      {stageExpenses.length} expense voucher{stageExpenses.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="pdm-mini-stat">
                    <span className="eyebrow-pill">Open POs</span>
                    <strong className="num-val" style={{ fontSize: '15px', color: 'var(--color-primary-dark)' }}>
                      {formatLakhs(stCommitted, 2)}
                    </strong>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                      {stagePOs.length} purchase order{stagePOs.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className={`pdm-mini-stat ${stOverrun ? 'is-bad' : 'is-good'}`}>
                    <span className="eyebrow-pill" style={{ color: stOverrun ? '#991b1b' : '#166534' }}>
                      {stOverrun ? 'Stage Deficit' : 'Remaining'}
                    </span>
                    <strong className="num-val" style={{ fontSize: '15px', color: stOverrun ? '#dc2626' : '#166534' }}>
                      {stHeadroom >= 0 ? formatLakhs(stHeadroom, 2) : `-${formatLakhs(Math.abs(stHeadroom), 2)}`}
                    </strong>
                    <span style={{ fontSize: '10.5px', color: stOverrun ? '#b91c1c' : '#15803d' }}>
                      {stBudget > 0 ? `${stUtil}% used` : 'Using project pool'}
                    </span>
                  </div>
                </div>

                {(stagePOs.length > 0 || stageExpenses.length > 0) && (
                  <details className="apple-inline-details">
                    <summary>
                      Itemized Vouchers &amp; PO Traceability ({stagePOs.length + stageExpenses.length})
                    </summary>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' }}>
                      {stagePOs.map(po => (
                        <div
                          key={po.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#f8fafc',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11.5px'
                          }}
                        >
                          <span>
                            <strong>{po.poNumber}</strong> — {po.supplierName}
                          </span>
                          <strong className="num-val">{formatLakhs(po.totalAmount, 2)}</strong>
                        </div>
                      ))}
                      {stageExpenses.map(ex => (
                        <div
                          key={ex.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#f8fafc',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            fontSize: '11.5px'
                          }}
                        >
                          <span>
                            <strong>{ex.category}</strong> — {ex.notes || ex.billNumber}
                          </span>
                          <strong className="num-val" style={{ color: '#166534' }}>
                            {formatLakhs(ex.amount, 2)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>

              {/* Task Filter Bar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '5px', marginRight: '4px' }}>
                    <Filter size={12} aria-hidden="true" />
                    <span>Tasks:</span>
                  </span>

                  <button
                    type="button"
                    className={`apple-filter-pill ${taskAssigneeFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setTaskAssigneeFilter('all')}
                  >
                    All ({allActiveStageTasks.length})
                  </button>

                  <button
                    type="button"
                    className={`apple-filter-pill ${taskAssigneeFilter === 'me' ? 'active' : ''}`}
                    onClick={() => setTaskAssigneeFilter('me')}
                  >
                    <User size={11} aria-hidden="true" />
                    <span>Mine ({myTasksCount})</span>
                  </button>

                  {liveProject.teamMembers.map(tm => {
                    const isSelected = taskAssigneeFilter === tm;
                    const count = allActiveStageTasks.filter(t => {
                      const assignees = t.assignees && t.assignees.length > 0 ? t.assignees : [t.assignedTo];
                      return assignees.includes(tm);
                    }).length;

                    if (count === 0 && !isSelected) return null;

                    return (
                      <button
                        key={tm}
                        type="button"
                        title={tm}
                        className={`apple-filter-pill ${isSelected ? 'active' : ''}`}
                        onClick={() => setTaskAssigneeFilter(isSelected ? 'all' : tm)}
                      >
                        {formatShortPerson(tm)} ({count})
                      </button>
                    );
                  })}
                </div>

                {taskAssigneeFilter !== 'all' && (
                  <button
                    type="button"
                    className="pdm-inline-link"
                    onClick={() => setTaskAssigneeFilter('all')}
                  >
                    Reset filter
                  </button>
                )}
              </div>

              {/* Grouped Checklist */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {groupsList.map(groupName => {
                  const groupTasks = activeStageTasks.filter(t => (t.group || 'General Tasks') === groupName);
                  const groupDone = groupTasks.filter(t => t.completed).length;

                  if (taskAssigneeFilter !== 'all' && groupTasks.length === 0) {
                    return null;
                  }

                  return (
                    <div key={groupName} className="pdm-task-group">
                      <div className="pdm-task-group-head">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                          <ListTodo size={14} color="#c2410c" aria-hidden="true" />
                          <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                            {groupName}
                          </span>
                        </div>
                        <span className={`status-pill ${groupDone === groupTasks.length && groupTasks.length > 0 ? 'completed' : 'neutral'}`}>
                          {groupDone}/{groupTasks.length} Done
                        </span>
                      </div>

                      {groupTasks.length === 0 ? (
                        <div style={{ padding: '16px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                          No tasks in this group yet.
                        </div>
                      ) : (
                        <div>
                          {groupTasks.map(task => {
                            const health = getTaskHealth(task);
                            const taskAssignees =
                              task.assignees && task.assignees.length > 0
                                ? task.assignees
                                : [task.assignedTo || 'Project Lead'];
                            const isDropdownOpen = activeAssigneeDropdownTaskId === task.id;

                            return (
                              <div key={task.id} className={`pdm-task-row ${task.completed ? 'is-completed' : ''}`}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1, minWidth: 0 }}>
                                  <button
                                    type="button"
                                    className={`pdm-task-check ${task.completed ? 'checked' : `unchecked ${task.proofRequired ? 'needs-proof' : ''}`}`}
                                    onClick={() => onToggleTask(currentSelectedStage.id, task.id)}
                                    aria-pressed={task.completed}
                                    aria-label={
                                      task.completed
                                        ? `Mark "${task.title}" incomplete`
                                        : `Complete "${task.title}"`
                                    }
                                    title={
                                      task.completed
                                        ? 'Click to mark incomplete'
                                        : task.proofRequired && (!task.proofAttachments || task.proofAttachments.length === 0)
                                          ? 'Proof attachment required before sign-off'
                                          : 'Mark task complete'
                                    }
                                  >
                                    {task.completed && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                                  </button>

                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div
                                      style={{
                                        fontSize: '13px',
                                        fontWeight: task.completed ? 500 : 600,
                                        color: task.completed ? 'var(--text-muted)' : 'var(--color-primary-dark)',
                                        textDecoration: task.completed ? 'line-through' : 'none',
                                        lineHeight: 1.4
                                      }}
                                    >
                                      {task.title}
                                    </div>

                                    <div style={{ marginTop: '5px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-muted)' }}>
                                      <span
                                        style={{
                                          fontSize: '10.5px',
                                          fontWeight: 600,
                                          color: health.color,
                                          background: health.bg,
                                          border: `1px solid ${health.borderColor}`,
                                          padding: '1px 7px',
                                          borderRadius: '9999px',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                      >
                                        <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: health.dotColor }} />
                                        {health.label}
                                      </span>

                                      <span className="num-val" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <Calendar size={10} aria-hidden="true" />
                                        <span>
                                          {task.startDate ? formatShortDate(task.startDate) : 'Start'} →{' '}
                                          {task.dueDate ? formatShortDate(task.dueDate) : 'Due'}
                                        </span>
                                      </span>

                                      {task.proofRequired && (
                                        <span className="status-pill warning" style={{ padding: '1px 7px', fontSize: '10px' }}>
                                          <ShieldCheck size={10} aria-hidden="true" />
                                          <span>Proof required</span>
                                        </span>
                                      )}

                                      {task.proofAttachments &&
                                        task.proofAttachments.map(att => (
                                          <button
                                            key={att.id}
                                            type="button"
                                            className="pdm-inline-link"
                                            style={{ background: '#f0f9ff', color: '#0369a1', padding: '1px 7px', fontSize: '10.5px' }}
                                            onClick={() => onViewProofAttachment(task, att)}
                                          >
                                            <Paperclip size={10} aria-hidden="true" />
                                            <span>{att.name.length > 22 ? `${att.name.slice(0, 20)}...` : att.name}</span>
                                          </button>
                                        ))}

                                      <button
                                        type="button"
                                        className="pdm-inline-link"
                                        style={{ color: 'var(--text-secondary)', fontSize: '10.5px' }}
                                        onClick={() => onOpenProofModal(currentSelectedStage.id, task)}
                                      >
                                        <Camera size={10} aria-hidden="true" />
                                        <span>+ Proof</span>
                                      </button>

                                      {task.completed && (
                                        <span style={{ color: '#166534', fontWeight: 500 }}>
                                          Signed off by {task.completedBy || 'Engineer'}
                                          {task.completedAt ? ` · ${task.completedAt}` : ''}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Right: Assignee Picker & Delete */}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                  <TaskAssigneePopoverPicker
                                    taskTitle={task.title}
                                    taskAssignees={taskAssignees}
                                    teamMembers={liveProject.teamMembers}
                                    isOpen={isDropdownOpen}
                                    onOpenChange={(next) => setActiveAssigneeDropdownTaskId(next ? task.id : null)}
                                    onToggleAssignee={(tm) => onToggleAssigneeOnTask(currentSelectedStage.id, task.id, tm)}
                                  />

                                  <button
                                    type="button"
                                    className="pdm-icon-btn danger"
                                    onClick={() => onDeleteTask(currentSelectedStage.id, task.id)}
                                    aria-label={`Delete task ${task.title}`}
                                    title="Delete task"
                                  >
                                    <Trash2 size={12} aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Inline Add Task Composer (clean toggle button, distinct from bottom disclosures) */}
              {!isTaskComposerOpen ? (
                <button
                  type="button"
                  className="pdm-composer-trigger"
                  onClick={() => setIsTaskComposerOpen(true)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Plus size={14} color="#c2410c" aria-hidden="true" />
                    <span>Add Task to Stage 0{selectedStageIdx + 1}</span>
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 500 }}>
                    New checklist item
                  </span>
                </button>
              ) : (
                <form
                  onSubmit={e => {
                    onAddNewTask(e, currentSelectedStage.id);
                    setIsTaskComposerOpen(false);
                  }}
                  className="pdm-composer-card"
                >
                  <div className="pdm-section-head">
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-primary-dark)', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <Plus size={14} color="#c2410c" aria-hidden="true" />
                      <span>New Task in Stage 0{selectedStageIdx + 1}</span>
                    </span>
                    <button
                      type="button"
                      className="btn-ghost pdm-btn-compact"
                      onClick={() => setIsTaskComposerOpen(false)}
                    >
                      Cancel
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label htmlFor="pdm-new-task-title" className="form-label">
                        Task Title *
                      </label>
                      <input
                        id="pdm-new-task-title"
                        type="text"
                        className="form-input"
                        placeholder="e.g. Conduct borehole standard penetration tests"
                        value={newTaskTitle}
                        onChange={e => setNewTaskTitle(e.target.value)}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="pdm-new-task-group" className="form-label">
                        Checklist Group
                      </label>
                      {!isCreatingNewGroup ? (
                        <select
                          id="pdm-new-task-group"
                          className="form-select"
                          value={newTaskGroup}
                          onChange={e => {
                            if (e.target.value === '__new__') {
                              setIsCreatingNewGroup(true);
                              setNewTaskGroup('');
                            } else {
                              setNewTaskGroup(e.target.value);
                            }
                          }}
                        >
                          <option value="">General Tasks</option>
                          {groupsList.map(g => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                          <option value="__new__">+ New Group...</option>
                        </select>
                      ) : (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input
                            id="pdm-new-task-group"
                            type="text"
                            className="form-input"
                            placeholder="New group name..."
                            value={newTaskCustomGroup}
                            onChange={e => setNewTaskCustomGroup(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn-secondary pdm-btn-compact"
                            onClick={() => {
                              setIsCreatingNewGroup(false);
                              setNewTaskCustomGroup('');
                            }}
                            aria-label="Cancel new group"
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', paddingTop: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Users size={12} aria-hidden="true" />
                        <span>Assign:</span>
                      </span>
                      {liveProject.teamMembers.map(tm => {
                        const isChecked = newTaskAssignees.includes(tm);
                        return (
                          <button
                            key={tm}
                            type="button"
                            className={`apple-filter-pill ${isChecked ? 'active' : ''}`}
                            onClick={() => {
                              if (isChecked) {
                                if (newTaskAssignees.length > 1) {
                                  setNewTaskAssignees(newTaskAssignees.filter(m => m !== tm));
                                }
                              } else {
                                setNewTaskAssignees([...newTaskAssignees, tm]);
                              }
                            }}
                          >
                            {isChecked && <Check size={10} strokeWidth={3} aria-hidden="true" />}
                            <span>{tm}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <label htmlFor="pdm-task-start" className="form-label" style={{ gap: '4px' }}>
                        <Calendar size={11} aria-hidden="true" />
                        <span>Start</span>
                      </label>
                      <CrmDatePicker
                        id="pdm-task-start"
                        compact
                        value={newTaskStartDate}
                        onChange={setNewTaskStartDate}
                        style={{ width: '132px' }}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <label htmlFor="pdm-task-due" className="form-label" style={{ gap: '4px' }}>
                        <Clock size={11} aria-hidden="true" />
                        <span>Due</span>
                      </label>
                      <CrmDatePicker
                        id="pdm-task-due"
                        compact
                        value={newTaskDueDate}
                        onChange={setNewTaskDueDate}
                        style={{ width: '132px' }}
                      />
                    </div>

                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={newTaskProofRequired}
                        onChange={e => setNewTaskProofRequired(e.target.checked)}
                      />
                      <span>Require proof</span>
                    </label>

                    <button type="submit" className="btn-lime pdm-btn-compact" style={{ marginLeft: 'auto' }}>
                      <Plus size={13} aria-hidden="true" />
                      <span>Add Task</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })()}
      </section>

      {/* 3. Secondary Reference Details (Collapsed by Default for Above-the-Fold Clarity) */}
      <details className="apple-disclosure">
        <summary>
          <span>Project Commercial Details &amp; Crew ({liveProject.teamMembers.length} Engineers)</span>
        </summary>
        <div className="apple-disclosure-body">
          <div className="pdm-kpi-grid-4">
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Commercial Terms</span>
              <strong style={{ fontSize: '12.5px', color: 'var(--color-primary-dark)' }}>Fixed-Price Milestones</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>PO: {liveProject.poNumber}</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Execution Window</span>
              <strong className="num-val" style={{ fontSize: '12.5px', color: 'var(--color-primary-dark)' }}>
                {liveProject.startDate} → {liveProject.targetDate}
              </strong>
              <span style={{ fontSize: '11px', color: '#166534' }}>Baseline schedule</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Project Lead</span>
              <strong style={{ fontSize: '12.5px', color: 'var(--color-primary-dark)' }}>{liveProject.owner}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Accountable owner</span>
            </div>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Assigned Crew</span>
              <strong style={{ fontSize: '12.5px', color: 'var(--color-primary-dark)' }}>
                {liveProject.teamMembers.join(', ')}
              </strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {liveProject.teamMembers.length} active engineers
              </span>
            </div>
          </div>
        </div>
      </details>

      {liveProject.kickoffGates && liveProject.kickoffGates.length > 0 && (
        <details className="apple-disclosure">
          <summary>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={15} color="#059669" aria-hidden="true" />
              <span>Pre-Flight Kickoff Verification (Verified {liveProject.startDate})</span>
            </span>
          </summary>
          <div className="apple-disclosure-body">
            <div className="pdm-two-col">
              {liveProject.kickoffGates.map(grp => (
                <div key={grp.id} className="pdm-mini-stat" style={{ gap: '7px', padding: '12px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary-dark)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: grp.color || '#059669' }} />
                    <span>{grp.name}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {grp.gates.map(gate => (
                      <div
                        key={gate.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '6px',
                          fontSize: '11.5px',
                          color: gate.checked ? '#166534' : 'var(--text-muted)'
                        }}
                      >
                        <CheckCircle2
                          size={13}
                          color={gate.checked ? '#059669' : '#94a3b8'}
                          style={{ marginTop: '2px', flexShrink: 0 }}
                          aria-hidden="true"
                        />
                        <span style={{ flex: 1 }}>{gate.label}</span>
                        {gate.isRequired && (
                          <span className="status-pill completed" style={{ padding: '0 5px', fontSize: '9.5px' }}>
                            Required
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </details>
      )}
    </div>
  );
};
