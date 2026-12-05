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

  // Quick Add Milestone
  const [msTitle, setMsTitle] = useState('');
  const [msTargetDate, setMsTargetDate] = useState(liveProject.targetDate || '');
  const [msBudget, setMsBudget] = useState(0);

  // Quick Add Task
  const [taskMilestoneId, setTaskMilestoneId] = useState(milestones[0]?.id || '');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskOwner, setTaskOwner] = useState(users[0]?.name || liveProject.owner.split('(')[0].trim());
  const [taskDept, setTaskDept] = useState(liveProject.vertical);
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
    if (!msTitle.trim()) return;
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
    setFeedback({ msg: res.message, isError: !res.success });
    onRefresh();
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Plan Governance & Approval Status Banner */}
      <div
        style={{
          padding: '14px 18px',
          borderRadius: '14px',
          background: isApproved ? '#ecfdf5' : isPending ? '#eff6ff' : '#fffbeb',
          border: `1px solid ${isApproved ? '#a7f3d0' : isPending ? '#bfdbfe' : '#fde68a'}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isApproved ? <CheckCircle2 size={20} color="#059669" /> : isPending ? <Lock size={20} color="#1d4ed8" /> : <AlertTriangle size={20} color="#d97706" />}
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
              Execution Plan Status: {liveProject.planApprovalStatus || 'Draft Planning'}
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              {isApproved
                ? `Approved by ${liveProject.planApprovedBy} on ${liveProject.planApprovedAt}. Tasks & budgets are live across employee dashboards.`
                : isPending
                  ? `Submitted by ${liveProject.planSubmittedBy} on ${liveProject.planSubmittedAt}. Awaiting Director approval in Approvals Inbox.`
                  : 'Complete target budgets & tasks per PO line item below, finish mandatory Checklist items, and submit to Director.'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {isApproved ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setCrLineId(activeLine?.id || '');
                setCrNewBudget(activeLine?.targetBudget || liveProject.budgetApproved);
                setCrNewDate(activeLine?.targetCompletionDate || liveProject.targetDate);
                setIsChangeModalOpen(true);
              }}
            >
              <GitBranch size={14} /> Request Controlled Plan Change
            </button>
          ) : !isPending ? (
            <button type="button" className="btn-lime" onClick={handleSubmitPlan} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Send size={14} /> Submit Complete Plan to Director
            </button>
          ) : null}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: feedback.isError ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${feedback.isError ? '#fecaca' : '#a7f3d0'}`,
            color: feedback.isError ? '#991b1b' : '#065f46',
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

      {/* Baseline Financial Rollup Strip (#11) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
        <div className="bento-card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: '#64748b' }}>Contract PO Value</div>
          <div className="tabular-nums" style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
            ₹{(totalContractValue / 100000).toFixed(2)} L
          </div>
        </div>
        <div className="bento-card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: '#64748b' }}>Internal Target Baseline</div>
          <div className="tabular-nums" style={{ fontSize: '17px', fontWeight: 800, color: '#059669' }}>
            ₹{(totalTargetBudget / 100000).toFixed(2)} L
          </div>
        </div>
        <div className="bento-card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: '#64748b' }}>Planned Gross Margin</div>
          <div className="tabular-nums" style={{ fontSize: '17px', fontWeight: 800, color: plannedMarginPct >= 18 ? '#059669' : '#d97706' }}>
            {plannedMarginPct.toFixed(1)}%
          </div>
        </div>
        <div className="bento-card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: '#64748b' }}>Plan Validation Readiness</div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: readiness.valid ? '#059669' : '#b45309', marginTop: '2px' }}>
            {readiness.valid ? '✓ Ready for Director' : `${readiness.errors.length} Check(s) Pending`}
          </div>
        </div>
      </div>

      {/* SECTION A: Project Budgeting per PO Line Item (#11 & #12) */}
      <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 16px' }}>
        <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers size={16} color="#059669" />
          <span>PO Line Item Financial Baseline, Department & Owner Allocation</span>
        </div>
        <div style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '10px' }}>
          Click a PO Line Item row to build its Milestones & Dependent Tasks below. {isLocked && '(Direct editing locked after Director approval — use Controlled Plan Change Request.)'}
        </div>

        <div className="responsive-table-region" tabIndex={0} role="region" aria-label="PO Line Item Budgeting">
          <table className="data-table" style={{ fontSize: '12px' }}>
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
                      background: isSelected ? '#f0fdf4' : undefined,
                    }}
                  >
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{li.lineNumber}</td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{li.description}</div>
                      <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                        {li.qty} {li.uom} {li.specifications ? `· ${li.specifications}` : ''}
                      </div>
                    </td>
                    <td className="tabular-nums">₹{li.contractTotal.toLocaleString('en-IN')}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        disabled={isLocked}
                        className="form-input tabular-nums"
                        aria-label={`Target budget for line ${li.lineNumber}`}
                        style={{ padding: '4px 6px', fontSize: '12px', width: '120px' }}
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
                        style={{ padding: '4px 6px', fontSize: '11.5px', width: '140px' }}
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
                        style={{ padding: '4px 6px', fontSize: '11.5px', width: '140px' }}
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
                    <td className="tabular-nums" style={{ fontWeight: 700, color: li.progressPercent === 100 ? '#059669' : '#0f172a' }}>
                      {li.progressPercent || 0}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION B: Milestones & Tasks under Selected PO Line Item */}
      {activeLine && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                Milestones & Scheduled Tasks under PO Line #{activeLine.lineNumber}: {activeLine.description}
              </h3>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                {lineMilestones.length} Milestone(s) · {lineTasks.length} Task(s). Click any task to log daily progress & auto-sync Green on Gantt.
              </div>
            </div>
          </div>

          {!isLocked && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
              <form onSubmit={handleAddMilestone} style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
                <div style={{ flex: 2, minWidth: '150px' }}>
                  <label htmlFor="ms-title-in" className="form-label">New Milestone Title</label>
                  <input id="ms-title-in" className="form-input" value={msTitle} onChange={e => setMsTitle(e.target.value)} placeholder="e.g. FAT Witness Clearance" style={{ fontSize: '12px', padding: '5px 8px' }} />
                </div>
                <div style={{ width: '132px' }}>
                  <label htmlFor="ms-due-in" className="form-label">Target Date</label>
                  <CrmDatePicker id="ms-due-in" compact value={msTargetDate} onChange={setMsTargetDate} />
                </div>
                <div style={{ width: '100px' }}>
                  <label htmlFor="ms-bgt-in" className="form-label">Budget (₹)</label>
                  <input id="ms-bgt-in" className="form-input tabular-nums" type="number" min={0} value={msBudget} onChange={e => setMsBudget(Number(e.target.value))} style={{ fontSize: '12px', padding: '5px 6px' }} />
                </div>
                <button type="submit" className="btn-secondary" style={{ fontSize: '11.5px', padding: '6px 10px' }}>
                  <Plus size={13} /> Add Milestone
                </button>
              </form>

              <form onSubmit={handleAddTask} style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'end' }}>
                <div style={{ flex: 2, minWidth: '150px' }}>
                  <label htmlFor="tk-title-in" className="form-label">New Task Title</label>
                  <input id="tk-title-in" className="form-input" value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="e.g. Sub-frame Ultrasonic NDT" style={{ fontSize: '12px', padding: '5px 8px' }} />
                </div>
                <div style={{ width: '130px' }}>
                  <label htmlFor="tk-ms-in" className="form-label">Milestone</label>
                  <select id="tk-ms-in" className="form-select" value={taskMilestoneId} onChange={e => setTaskMilestoneId(e.target.value)} style={{ fontSize: '11.5px', padding: '5px 6px' }}>
                    {milestones.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}
                  </select>
                </div>
                <div style={{ width: '125px' }}>
                  <label htmlFor="tk-own-in" className="form-label">Owner</label>
                  <select id="tk-own-in" className="form-select" value={taskOwner} onChange={e => setTaskOwner(e.target.value)} style={{ fontSize: '11.5px', padding: '5px 6px' }}>
                    {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                  </select>
                </div>
                <div style={{ width: '126px' }}>
                  <label htmlFor="tk-start-in" className="form-label">Start</label>
                  <CrmDatePicker id="tk-start-in" compact value={taskStart} onChange={setTaskStart} />
                </div>
                <div style={{ width: '126px' }}>
                  <label htmlFor="tk-due-in" className="form-label">Due Date</label>
                  <CrmDatePicker id="tk-due-in" compact value={taskDue} onChange={setTaskDue} />
                </div>
                <div style={{ width: '95px' }}>
                  <label htmlFor="tk-prio-in" className="form-label">Priority</label>
                  <select id="tk-prio-in" className="form-select" value={taskPriority} onChange={e => setTaskPriority(e.target.value as ProjectTask['priority'])} style={{ fontSize: '11.5px', padding: '5px 6px' }}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div style={{ width: '110px' }}>
                  <label htmlFor="tk-bgt-in" className="form-label">Task Budget</label>
                  <input id="tk-bgt-in" className="form-input tabular-nums" type="number" min={0} value={taskBudget} onChange={e => setTaskBudget(Number(e.target.value))} style={{ fontSize: '11.5px', padding: '5px 6px' }} />
                </div>
                <div style={{ width: '140px' }}>
                  <label htmlFor="tk-dep-in" className="form-label">Depends On</label>
                  <select id="tk-dep-in" className="form-select" value={taskPredecessorId} onChange={e => setTaskPredecessorId(e.target.value)} style={{ fontSize: '11.5px', padding: '5px 6px' }}>
                    <option value="">None (Parallel)</option>
                    {tasks.map(t => <option key={t.id} value={t.id}>{t.title.slice(0, 24)}</option>)}
                  </select>
                </div>
                <button type="submit" className="btn-lime" style={{ fontSize: '11.5px', padding: '6px 12px' }}>
                  <Plus size={13} /> Add Task
                </button>
              </form>
            </div>
          )}

          {/* Task List under Selected PO Line */}
          <div className="responsive-table-region" tabIndex={0} role="region" aria-label="PO Line Tasks">
            <table className="data-table" style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th scope="col">Task</th>
                  <th scope="col">Milestone</th>
                  <th scope="col">Owner</th>
                  <th scope="col">Dates</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Budget (₹)</th>
                  <th scope="col">Status & %</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lineTasks.map(tk => {
                  const ms = milestones.find(m => m.id === tk.milestoneId);
                  const isDone = tk.status === 'Completed';
                  return (
                    <tr key={tk.id} style={{ background: isDone ? '#f0fdf4' : undefined }}>
                      <td style={{ fontWeight: 600 }}>
                        {tk.title}
                        {tk.dependsOnTaskIds && tk.dependsOnTaskIds.length > 0 && (
                          <div style={{ fontSize: '10px', color: '#64748b' }}>
                            Depends on: {tk.dependsOnTaskIds.map(id => tasks.find(x => x.id === id)?.title || id).join(', ')}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: '11.5px', color: '#475569' }}>{ms?.title || '—'}</td>
                      <td>{tk.owner}</td>
                      <td className="tabular-nums" style={{ fontSize: '11px' }}>{tk.startDate} → {tk.dueDate}</td>
                      <td><span className="status-pill info">{tk.priority}</span></td>
                      <td className="tabular-nums">₹{(tk.targetBudget || 0).toLocaleString('en-IN')}</td>
                      <td>
                        <span
                          className="status-pill"
                          style={{
                            background: isDone ? '#dcfce7' : tk.status === 'Blocked' ? '#fee2e2' : '#e0f2fe',
                            color: isDone ? '#065f46' : tk.status === 'Blocked' ? '#991b1b' : '#075985',
                          }}
                        >
                          {isDone ? '✓ Completed (Green)' : `${tk.status} (${tk.progressPercent}%)`}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ fontSize: '11px', padding: '4px 8px' }}
                            onClick={() => onOpenDailyProgress(tk)}
                          >
                            <PlayCircle size={12} /> Daily Update
                          </button>
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                industrialStore.deletePlanTask(liveProject.id, tk.id);
                                onRefresh();
                              }}
                              aria-label={`Delete task ${tk.title}`}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION C: Live Dynamic Gantt Chart (#14) */}
      <DynamicGanttChart project={liveProject} onSelectTaskForProgress={onOpenDailyProgress} />

      {/* Controlled Plan Change Request Dialog (#15) */}
      <NativeModalDialog
        open={isChangeModalOpen}
        onClose={() => setIsChangeModalOpen(false)}
        ariaLabelledBy="plan-change-title"
        style={{ maxWidth: '540px', width: '94vw', padding: 0 }}
      >
        <form onSubmit={handleSubmitControlledChange} style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
            <h2 id="plan-change-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
              Request Controlled Change on Approved Plan
            </h2>
            <button type="button" className="modal-close-btn" onClick={() => setIsChangeModalOpen(false)}>✕</button>
          </div>
          <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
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
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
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
          <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn-ghost" onClick={() => setIsChangeModalOpen(false)}>Cancel</button>
            <button type="submit" className="btn-lime">Submit to Director for Sign-off</button>
          </div>
        </form>
      </NativeModalDialog>
    </div>
  );
};
