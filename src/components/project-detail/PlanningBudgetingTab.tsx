import React, { useState } from 'react';
import {
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Lock,
  GitBranch,
  PlayCircle,
  Layers,
  Wallet,
  Target,
  TrendingUp,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { DynamicGanttChart } from '../DynamicGanttChart';
import { CrmDatePicker } from '../ui/CrmDatePicker';
import {
  PlanChangeRequest,
  Project,
  ProjectTask,
} from '../../types';
import { industrialStore } from '../../services/store';
import { validateProjectPlanForApproval } from '../../services/projectWorkflowHelpers';
import { formatInr, formatLakhs, formatShortDate } from './helpers';

interface PlanningBudgetingTabProps {
  liveProject: Project;
  onRefresh: () => void;
  onOpenDailyProgress: (task: ProjectTask) => void;
}

const DEPARTMENTS = [
  'Fabrication',
  'Machine Shop',
  'Civil Construction',
  'Machine Repair & Selling',
  'Engineering & Design',
  'Quality & NDT',
  'Electrical & Controls',
];

export const PlanningBudgetingTab: React.FC<PlanningBudgetingTabProps> = ({
  liveProject,
  onRefresh,
  onOpenDailyProgress,
}) => {
  const users = industrialStore.getUsers();
  const poLines = liveProject.poLineItems || [];
  const milestones = liveProject.milestones || [];
  const tasks = liveProject.planTasks || [];
  const isApproved = liveProject.planApprovalStatus === 'Approved';
  const isPending = liveProject.planApprovalStatus === 'Pending Director Approval';
  const isLocked = isApproved || isPending;

  const [selectedLineId, setSelectedLineId] = useState<string>(poLines[0]?.id || '');
  const [feedback, setFeedback] = useState<{ msg: string; errs?: string[]; isError?: boolean } | null>(null);
  const [composerMode, setComposerMode] = useState<'none' | 'milestone' | 'task'>('none');

  // Quick Add Milestone
  const [msTitle, setMsTitle] = useState('');
  const [msTargetDate, setMsTargetDate] = useState(liveProject.targetDate || '');
  const [msBudget, setMsBudget] = useState(0);

  // Quick Add Task
  const [taskMilestoneId, setTaskMilestoneId] = useState(milestones[0]?.id || '');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskOwner, setTaskOwner] = useState(users[0]?.name || liveProject.owner.split('(')[0].trim());
  const [taskDept] = useState(liveProject.vertical);
  const [taskStart, setTaskStart] = useState(liveProject.startDate || new Date().toISOString().split('T')[0]);
  const [taskDue, setTaskDue] = useState(liveProject.targetDate || new Date().toISOString().split('T')[0]);
  const [taskBudget, setTaskBudget] = useState(0);
  const [taskPriority, setTaskPriority] = useState<ProjectTask['priority']>('High');
  const [taskPredecessorId, setTaskPredecessorId] = useState('');

  // Controlled Plan Change Modal (after Director Approval)
  const [isChangeModalOpen, setIsChangeModalOpen] = useState(false);
  const [crImpactType, setCrImpactType] = useState<PlanChangeRequest['impactType']>('Budget');
  const [crLineId, setCrLineId] = useState(poLines[0]?.id || '');
  const [crNewBudget, setCrNewBudget] = useState(liveProject.budgetApproved);
  const [crNewDate, setCrNewDate] = useState(liveProject.targetDate);
  const [crSummary, setCrSummary] = useState('');
  const [crReason, setCrReason] = useState('');

  const activeLine = poLines.find(l => l.id === selectedLineId) || poLines[0];
  const lineMilestones = activeLine
    ? milestones.filter(m => m.poLineItemId === activeLine.id)
    : milestones;
  const lineTasks = activeLine
    ? tasks.filter(t => t.poLineItemId === activeLine.id)
    : tasks;

  const totalContractValue = poLines.reduce((s, l) => s + (l.contractTotal || 0), 0) || liveProject.poValue || liveProject.budgetApproved;
  const totalTargetBudget = poLines.reduce((s, l) => s + (l.targetBudget || 0), 0) || liveProject.budgetApproved;
  const plannedMarginPct = totalContractValue > 0 ? ((totalContractValue - totalTargetBudget) / totalContractValue) * 100 : 0;

  const readiness = validateProjectPlanForApproval(liveProject);

  const handleSubmitPlan = () => {
    const res = industrialStore.submitProjectPlanForApproval(liveProject.id);
    setFeedback({ msg: res.message, errs: res.errors, isError: !res.success });
    onRefresh();
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) {
      setFeedback({ msg: 'Milestone title is required.', isError: true });
      return;
    }
    const res = industrialStore.addPlanMilestone(liveProject.id, {
      poLineItemId: activeLine?.id,
      title: msTitle.trim(),
      department: activeLine?.department || liveProject.vertical,
      responsiblePerson: activeLine?.responsiblePerson || liveProject.owner.split('(')[0].trim(),
      startDate: activeLine?.startDate || liveProject.startDate,
      targetDate: msTargetDate || activeLine?.targetCompletionDate || liveProject.targetDate,
      status: 'Pending',
      priority: 'High',
      targetBudget: Number(msBudget) || 0,
      signoffRequired: true,
    });
    if (res.milestone) setTaskMilestoneId(res.milestone.id);
    setMsTitle('');
    setMsBudget(0);
    setComposerMode('none');
    setFeedback({ msg: res.message, isError: !res.success });
    onRefresh();
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) {
      setFeedback({ msg: 'Task title is required.', isError: true });
      return;
    }
    const targetMsId =
      (taskMilestoneId && milestones.some(m => m.id === taskMilestoneId) ? taskMilestoneId : lineMilestones[0]?.id || milestones[0]?.id) ||
      'ms-default';

    const res = industrialStore.addPlanTask(liveProject.id, {
      poLineItemId: activeLine?.id,
      milestoneId: targetMsId,
      title: taskTitle.trim(),
      department: taskDept,
      owner: taskOwner,
      assignees: [taskOwner],
      status: 'Not Started',
      priority: taskPriority,
      startDate: taskStart,
      dueDate: taskDue,
      dependsOnTaskIds: taskPredecessorId ? [taskPredecessorId] : [],
      targetBudget: Number(taskBudget) || 0,
      progressPercent: 0,
    });
    setTaskTitle('');
    setTaskPredecessorId('');
    setTaskBudget(0);
    setComposerMode('none');
    setFeedback({ msg: res.message, isError: !res.success });
    onRefresh();
  };

  const handleSubmitControlledChange = (e: React.FormEvent) => {
    e.preventDefault();
    const targetLine = poLines.find(l => l.id === crLineId);
    const res = industrialStore.submitPlanChangeRequest(liveProject.id, {
      impactType: crImpactType,
      summary: crSummary.trim() || `${crImpactType} adjustment on ${liveProject.code}`,
      previousValueSummary: targetLine
        ? `PO #${targetLine.lineNumber} Budget ₹${targetLine.targetBudget.toLocaleString('en-IN')} / Due ${targetLine.targetCompletionDate}`
        : `Budget ₹${liveProject.budgetApproved.toLocaleString('en-IN')} / Due ${liveProject.targetDate}`,
      proposedValueSummary: `Budget ₹${Number(crNewBudget).toLocaleString('en-IN')} / Due ${crNewDate}`,
      reason: crReason.trim(),
      proposedPatch: targetLine
        ? {
            poLineItemId: targetLine.id,
            poLineItemBudget: crImpactType === 'Budget' ? Number(crNewBudget) : undefined,
            poLineItemTargetDate: crImpactType === 'Timeline' ? crNewDate : undefined,
          }
        : {
            budgetApproved: crImpactType === 'Budget' ? Number(crNewBudget) : undefined,
            targetDate: crImpactType === 'Timeline' ? crNewDate : undefined,
          },
    });
    setFeedback({ msg: res.message, isError: !res.success });
    if (res.success) {
      setIsChangeModalOpen(false);
      setCrSummary('');
      setCrReason('');
    }
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Plan Governance & Approval Status Banner */}
      <section
        className="pdm-section"
        aria-label="Execution Plan Governance Status"
        style={{
          background: isApproved ? '#f6fef9' : isPending ? '#f4f9ff' : '#fffcf5',
          borderColor: isApproved
            ? 'rgba(21, 128, 61, 0.22)'
            : isPending
              ? 'rgba(29, 78, 216, 0.2)'
              : 'rgba(217, 119, 6, 0.25)',
        }}
      >
        <div className="pdm-section-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 320px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: isApproved ? '#dcfce7' : isPending ? '#dbeafe' : '#fef3c7',
                color: isApproved ? '#15803d' : isPending ? '#1d4ed8' : '#b45309',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isApproved ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : isPending ? (
                <Lock size={18} aria-hidden="true" />
              ) : (
                <AlertTriangle size={18} aria-hidden="true" />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 className="pdm-section-title" style={{ margin: 0 }}>
                  Execution Plan Status
                </h3>
                <span
                  className={`pill-badge ${isApproved ? 'pill-green' : isPending ? 'pill-blue' : 'pill-amber'}`}
                >
                  {liveProject.planApprovalStatus || 'Draft Planning'}
                </span>
              </div>
              <p className="pdm-section-sub" style={{ marginTop: '3px' }}>
                {isApproved
                  ? `Approved by ${liveProject.planApprovedBy} on ${liveProject.planApprovedAt}. Tasks and budgets are live across employee dashboards.`
                  : isPending
                    ? `Submitted by ${liveProject.planSubmittedBy} on ${liveProject.planSubmittedAt}. Awaiting Director approval in Approvals Inbox.`
                    : 'Complete target budgets and tasks per PO line item below, finish mandatory Checklist items, and submit to Director.'}
              </p>
            </div>
          </div>

          <div className="pdm-actions-row">
            {isApproved ? (
              <button
                type="button"
                className="btn-secondary pdm-btn-compact"
                onClick={() => {
                  setCrLineId(activeLine?.id || '');
                  setCrNewBudget(activeLine?.targetBudget || liveProject.budgetApproved);
                  setCrNewDate(activeLine?.targetCompletionDate || liveProject.targetDate);
                  setIsChangeModalOpen(true);
                }}
              >
                <GitBranch size={13} aria-hidden="true" />
                <span>Request Plan Change</span>
              </button>
            ) : !isPending ? (
              <button type="button" className="btn-lime pdm-btn-compact" onClick={handleSubmitPlan}>
                <Send size={13} aria-hidden="true" />
                <span>Submit Plan to Director</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role={feedback.isError ? 'alert' : 'status'}
          aria-live={feedback.isError ? 'assertive' : 'polite'}
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: feedback.isError ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.isError ? '#fecaca' : '#bbf7d0'}`,
            color: feedback.isError ? '#991b1b' : '#166534',
            fontSize: '12px',
          }}
        >
          <div style={{ fontWeight: 700 }}>{feedback.msg}</div>
          {feedback.errs && feedback.errs.length > 0 && (
            <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
              {feedback.errs.map((err, i) => <li key={i}>{err}</li>)}
            </ul>
          )}
        </div>
      )}

      {/* Baseline Financial Rollup Strip */}
      <div className="pdm-kpi-grid-4">
        <div className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><Wallet size={13} aria-hidden="true" /> Contract PO Value</span>
          </div>
          <div className="pdm-kpi-value tabular-nums">{formatLakhs(totalContractValue, 2)}</div>
          <div className="pdm-kpi-foot">{poLines.length} line item{poLines.length === 1 ? '' : 's'}</div>
        </div>

        <div className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><Target size={13} aria-hidden="true" /> Target Baseline</span>
          </div>
          <div className="pdm-kpi-value tabular-nums">{formatLakhs(totalTargetBudget, 2)}</div>
          <div className="pdm-kpi-foot">{formatInr(totalTargetBudget)} internal ceiling</div>
        </div>

        <div className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><TrendingUp size={13} aria-hidden="true" /> Planned Margin</span>
          </div>
          <div
            className="pdm-kpi-value tabular-nums"
            style={{ color: plannedMarginPct >= 18 ? '#15803d' : '#b45309' }}
          >
            {plannedMarginPct.toFixed(1)}%
          </div>
          <div className="pdm-kpi-foot">{plannedMarginPct >= 18 ? 'Healthy target margin' : 'Below 18% guardrail'}</div>
        </div>

        <div className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><ShieldCheck size={13} aria-hidden="true" /> Plan Readiness</span>
          </div>
          <div
            className="pdm-kpi-value"
            style={{ fontSize: '15px', color: readiness.valid ? '#15803d' : '#b45309', lineHeight: 1.35 }}
          >
            {readiness.valid ? 'Ready for Director' : `${readiness.errors.length} Check(s) Pending`}
          </div>
          <div className="pdm-kpi-foot">
            {readiness.valid ? 'All validation gates passed' : 'Finish checks & budgets'}
          </div>
        </div>
      </div>

      {/* SECTION A: Project Budgeting per PO Line Item */}
      <section className="pdm-section" aria-label="PO Line Item Baseline">
        <div className="pdm-section-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={16} color="#c2410c" aria-hidden="true" />
            <div>
              <h3 className="pdm-section-title" style={{ margin: 0 }}>
                PO Line Item Financial Baseline, Department & Owner Allocation
              </h3>
              <p className="pdm-section-sub">
                Select a PO line item row to inspect its milestones and tasks below.{' '}
                {isLocked && '(Direct editing locked after approval — use Request Plan Change.)'}
              </p>
            </div>
          </div>
        </div>

        <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="PO Line Item Budgeting">
          <table className="modern-table" style={{ fontSize: '12px' }}>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Contract PO Line Item</th>
                <th scope="col">Contract (₹)</th>
                <th scope="col">Target Budget (₹) *</th>
                <th scope="col">Department *</th>
                <th scope="col">Responsible Person *</th>
                <th scope="col">Target Date *</th>
                <th scope="col">Progress</th>
              </tr>
            </thead>
            <tbody>
              {poLines.map(li => {
                const isSelected = li.id === activeLine?.id;
                return (
                  <tr
                    key={li.id}
                    onClick={() => setSelectedLineId(li.id)}
                    style={{
                      cursor: 'pointer',
                      background: isSelected ? '#fff7f0' : undefined,
                      boxShadow: isSelected ? 'inset 3px 0 0 #c2410c' : undefined,
                    }}
                  >
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{li.lineNumber}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>{li.description}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {li.qty} {li.uom} {li.specifications ? `· ${li.specifications}` : ''}
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>{formatInr(li.contractTotal)}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        className="form-input tabular-nums"
                        aria-label={`Target budget for line ${li.lineNumber}`}
                        style={{ padding: '4px 8px', fontSize: '12px', width: '118px' }}
                        value={li.targetBudget}
                        onChange={e =>
                          industrialStore.updateProjectPoLineItem(liveProject.id, li.id, { targetBudget: Number(e.target.value) })
                        }
                        onBlur={onRefresh}
                      />
                    </td>
                    <td>
                      <select
                        disabled={isLocked}
                        className="form-select"
                        aria-label={`Department for line ${li.lineNumber}`}
                        style={{ padding: '4px 8px', fontSize: '11.5px', width: '148px' }}
                        value={li.department}
                        onChange={e => {
                          industrialStore.updateProjectPoLineItem(liveProject.id, li.id, { department: e.target.value });
                          onRefresh();
                        }}
                      >
                        {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </td>
                    <td>
                      <select
                        disabled={isLocked}
                        className="form-select"
                        aria-label={`Responsible person for line ${li.lineNumber}`}
                        style={{ padding: '4px 8px', fontSize: '11.5px', width: '146px' }}
                        value={li.responsiblePerson}
                        onChange={e => {
                          industrialStore.updateProjectPoLineItem(liveProject.id, li.id, { responsiblePerson: e.target.value });
                          onRefresh();
                        }}
                      >
                        {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                        {!users.some(u => u.name === li.responsiblePerson) && <option value={li.responsiblePerson}>{li.responsiblePerson}</option>}
                      </select>
                    </td>
                    <td>
                      <CrmDatePicker
                        compact
                        disabled={isLocked}
                        aria-label={`Target date for line ${li.lineNumber}`}
                        style={{ width: '132px' }}
                        value={li.targetCompletionDate}
                        onChange={val => {
                          industrialStore.updateProjectPoLineItem(liveProject.id, li.id, { targetCompletionDate: val });
                          onRefresh();
                        }}
                      />
                    </td>
                    <td
                      className="tabular-nums"
                      style={{ fontWeight: 700, color: li.progressPercent === 100 ? '#15803d' : 'var(--color-primary-dark)' }}
                    >
                      {li.progressPercent || 0}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION B: Milestones & Tasks under Selected PO Line Item */}
      {activeLine && (
        <section className="pdm-section" aria-label="Milestones and Scheduled Tasks">
          <div className="pdm-section-head">
            <div>
              <h3 className="pdm-section-title" style={{ margin: 0 }}>
                Milestones & Scheduled Tasks · PO Line #{activeLine.lineNumber}: {activeLine.description}
              </h3>
              <p className="pdm-section-sub">
                {lineMilestones.length} Milestone(s) · {lineTasks.length} Task(s). Log daily progress to keep the Gantt timeline up to date.
              </p>
            </div>

            {!isLocked && (
              <div className="pdm-actions-row">
                <button
                  type="button"
                  className={composerMode === 'milestone' ? 'btn-primary pdm-btn-compact' : 'btn-secondary pdm-btn-compact'}
                  aria-expanded={composerMode === 'milestone'}
                  onClick={() => setComposerMode(m => (m === 'milestone' ? 'none' : 'milestone'))}
                >
                  {composerMode === 'milestone' ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                  <span>Add Milestone</span>
                </button>
                <button
                  type="button"
                  className={composerMode === 'task' ? 'btn-secondary pdm-btn-compact' : 'btn-lime pdm-btn-compact'}
                  aria-expanded={composerMode === 'task'}
                  onClick={() => setComposerMode(m => (m === 'task' ? 'none' : 'task'))}
                >
                  {composerMode === 'task' ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                  <span>Add Task</span>
                </button>
              </div>
            )}
          </div>

          {!isLocked && composerMode === 'milestone' && (
            <form className="pdm-composer-card" onSubmit={handleAddMilestone}>
              <div className="pdm-section-head">
                <span className="pdm-section-title" style={{ fontSize: '13px' }}>
                  Add Milestone to PO Line #{activeLine.lineNumber}
                </span>
              </div>
              <div className="pdm-form-grid">
                <div style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="ms-title-in" className="form-label">Milestone Title *</label>
                  <input
                    id="ms-title-in"
                    className="form-input"
                    value={msTitle}
                    onChange={e => setMsTitle(e.target.value)}
                    placeholder="e.g. FAT Witness Clearance"
                  />
                </div>
                <div>
                  <label htmlFor="ms-due-in" className="form-label">Target Date</label>
                  <CrmDatePicker id="ms-due-in" value={msTargetDate} onChange={setMsTargetDate} />
                </div>
                <div>
                  <label htmlFor="ms-bgt-in" className="form-label">Budget Cap (₹)</label>
                  <input
                    id="ms-bgt-in"
                    className="form-input tabular-nums"
                    type="number"
                    min={0}
                    value={msBudget}
                    onChange={e => setMsBudget(Number(e.target.value))}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => setComposerMode('none')}>
                  Cancel
                </button>
                <button type="submit" className="btn-lime pdm-btn-compact">
                  <Plus size={13} aria-hidden="true" />
                  <span>Save Milestone</span>
                </button>
              </div>
            </form>
          )}

          {!isLocked && composerMode === 'task' && (
            <form className="pdm-composer-card" onSubmit={handleAddTask}>
              <div className="pdm-section-head">
                <span className="pdm-section-title" style={{ fontSize: '13px' }}>
                  Add Scheduled Task to PO Line #{activeLine.lineNumber}
                </span>
              </div>
              <div className="pdm-form-grid">
                <div style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor="tk-title-in" className="form-label">Task Title *</label>
                  <input
                    id="tk-title-in"
                    className="form-input"
                    value={taskTitle}
                    onChange={e => setTaskTitle(e.target.value)}
                    placeholder="e.g. Sub-frame Ultrasonic NDT Inspection"
                  />
                </div>
                <div>
                  <label htmlFor="tk-ms-in" className="form-label">Milestone</label>
                  <select id="tk-ms-in" className="form-select" value={taskMilestoneId} onChange={e => setTaskMilestoneId(e.target.value)}>
                    {milestones.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-own-in" className="form-label">Owner</label>
                  <select id="tk-own-in" className="form-select" value={taskOwner} onChange={e => setTaskOwner(e.target.value)}>
                    {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-start-in" className="form-label">Start Date</label>
                  <CrmDatePicker id="tk-start-in" value={taskStart} onChange={setTaskStart} />
                </div>
                <div>
                  <label htmlFor="tk-due-in" className="form-label">Due Date</label>
                  <CrmDatePicker id="tk-due-in" value={taskDue} onChange={setTaskDue} />
                </div>
                <div>
                  <label htmlFor="tk-prio-in" className="form-label">Priority</label>
                  <select id="tk-prio-in" className="form-select" value={taskPriority} onChange={e => setTaskPriority(e.target.value as ProjectTask['priority'])}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-bgt-in" className="form-label">Task Budget (₹)</label>
                  <input id="tk-bgt-in" className="form-input tabular-nums" type="number" min={0} value={taskBudget} onChange={e => setTaskBudget(Number(e.target.value))} />
                </div>
                <div>
                  <label htmlFor="tk-dep-in" className="form-label">Depends On</label>
                  <select id="tk-dep-in" className="form-select" value={taskPredecessorId} onChange={e => setTaskPredecessorId(e.target.value)}>
                    <option value="">None (Parallel)</option>
                    {tasks.map(t => <option key={t.id} value={t.id}>{t.title.slice(0, 32)}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => setComposerMode('none')}>
                  Cancel
                </button>
                <button type="submit" className="btn-lime pdm-btn-compact">
                  <Plus size={13} aria-hidden="true" />
                  <span>Add Task</span>
                </button>
              </div>
            </form>
          )}

          {/* Task List under Selected PO Line */}
          <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="PO Line Tasks">
            <table className="modern-table" style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th scope="col">Task</th>
                  <th scope="col">Milestone</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Dates</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Budget (₹)</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lineTasks.map(tk => {
                  const ms = milestones.find(m => m.id === tk.milestoneId);
                  const isDone = tk.status === 'Completed';
                  const priorityClass =
                    tk.priority === 'Critical'
                      ? 'pill-red'
                      : tk.priority === 'High'
                        ? 'pill-amber'
                        : 'pill-neutral';

                  return (
                    <tr key={tk.id} style={{ background: isDone ? '#f6fef9' : undefined }}>
                      <td style={{ fontWeight: 600, minWidth: '210px', color: 'var(--color-primary-dark)' }}>
                        <div>{tk.title}</div>
                        {tk.dependsOnTaskIds && tk.dependsOnTaskIds.length > 0 && (
                          <div style={{ fontSize: '10.5px', fontWeight: 400, color: 'var(--text-muted)', marginTop: '2px' }}>
                            After: {tk.dependsOnTaskIds.map(id => tasks.find(x => x.id === id)?.title || id).join(', ')}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{ms?.title || '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{tk.owner}</td>
                      <td className="tabular-nums" style={{ fontSize: '11.5px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatShortDate(tk.startDate)} → {formatShortDate(tk.dueDate)}
                      </td>
                      <td>
                        <span className={`pill-badge ${priorityClass}`}>{tk.priority}</span>
                      </td>
                      <td className="tabular-nums" style={{ whiteSpace: 'nowrap' }}>{formatInr(tk.targetBudget || 0)}</td>
                      <td>
                        <span
                          className={`pill-badge ${
                            isDone ? 'pill-green' : tk.status === 'Blocked' ? 'pill-red' : tk.status === 'In Progress' ? 'pill-blue' : 'pill-neutral'
                          }`}
                          style={{ whiteSpace: 'nowrap' }}
                        >
                          {isDone ? 'Completed · 100%' : `${tk.status} (${tk.progressPercent}%)`}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-secondary pdm-btn-compact"
                            style={{ whiteSpace: 'nowrap' }}
                            onClick={() => onOpenDailyProgress(tk)}
                          >
                            <PlayCircle size={12} aria-hidden="true" />
                            <span>Daily Update</span>
                          </button>
                          {!isLocked && (
                            <button
                              type="button"
                              className="pdm-icon-btn is-danger"
                              onClick={() => {
                                industrialStore.deletePlanTask(liveProject.id, tk.id);
                                onRefresh();
                              }}
                              aria-label={`Delete task ${tk.title}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {lineTasks.length === 0 && (
                  <tr>
                    <td colSpan={8} className="pdm-empty">
                      No scheduled tasks added under this PO line item yet. Click <strong>Add Task</strong> above to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION C: Live Dynamic Gantt Chart */}
      <DynamicGanttChart project={liveProject} onSelectTaskForProgress={onOpenDailyProgress} />

      {/* Controlled Plan Change Request Dialog */}
      <NativeModalDialog
        open={isChangeModalOpen}
        onClose={() => setIsChangeModalOpen(false)}
        ariaLabelledBy="plan-change-title"
        className="pdm-subdialog"
        style={{ '--pdm-sub-width': '540px' } as React.CSSProperties}
      >
        <form onSubmit={handleSubmitControlledChange} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
          <div className="modal-header">
            <div>
              <h2 id="plan-change-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                Request Controlled Change on Approved Plan
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                {liveProject.code} · {liveProject.name}
              </p>
            </div>
            <button
              type="button"
              className="modal-close-btn"
              aria-label="Close controlled change modal"
              onClick={() => setIsChangeModalOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label htmlFor="cr-type" className="form-label">Change Impact Category</label>
              <select id="cr-type" className="form-select" value={crImpactType} onChange={e => setCrImpactType(e.target.value as PlanChangeRequest['impactType'])}>
                <option value="Budget">Budget Revision</option>
                <option value="Timeline">Timeline / Deadline Extension</option>
                <option value="Scope">Scope Revision</option>
                <option value="Assignment">Assignment Update</option>
              </select>
            </div>
            <div>
              <label htmlFor="cr-line" className="form-label">Target PO Line Item</label>
              <select id="cr-line" className="form-select" value={crLineId} onChange={e => setCrLineId(e.target.value)}>
                <option value="">Overall Project Baseline</option>
                {poLines.map(li => <option key={li.id} value={li.id}>PO #{li.lineNumber}: {li.description}</option>)}
              </select>
            </div>
            <div className="pdm-two-col">
              <div>
                <label htmlFor="cr-bgt" className="form-label">Proposed Budget (₹)</label>
                <input id="cr-bgt" type="number" className="form-input tabular-nums" value={crNewBudget} onChange={e => setCrNewBudget(Number(e.target.value))} />
              </div>
              <div>
                <label htmlFor="cr-date" className="form-label">Proposed Target Date</label>
                <CrmDatePicker id="cr-date" align="end" value={crNewDate} onChange={setCrNewDate} />
              </div>
            </div>
            <div>
              <label htmlFor="cr-sum" className="form-label">Change Summary *</label>
              <input id="cr-sum" required className="form-input" value={crSummary} onChange={e => setCrSummary(e.target.value)} placeholder="e.g. Add ultrasonic weld rework budget" />
            </div>
            <div>
              <label htmlFor="cr-rsn" className="form-label">Justification for Director Approval *</label>
              <textarea id="cr-rsn" required className="form-textarea" rows={3} value={crReason} onChange={e => setCrReason(e.target.value)} placeholder="Explain root cause & financial/schedule impact..." />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => setIsChangeModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-lime">Submit to Director for Sign-off</button>
          </div>
        </form>
      </NativeModalDialog>
    </div>
  );
};
