import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  PlayCircle,
  ExternalLink,
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { NavigationIntent, NavigationTab, Project, ProjectTask } from '../types';
import { DailyProgressModal } from './project-detail/DailyProgressModal';

interface MyApprovedWorkWidgetProps {
  onNavigateToTab?: (tab: NavigationTab | NavigationIntent) => void;
  title?: string;
}

export const MyApprovedWorkWidget: React.FC<MyApprovedWorkWidgetProps> = ({
  onNavigateToTab,
  title = 'My Approved Tasks, Milestones & Budgets (Live Director Baseline)',
}) => {
  const [tick, setTick] = useState(0);
  const [progressTarget, setProgressTarget] = useState<{ project: Project; task: ProjectTask } | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    return industrialStore.subscribe(() => setTick(t => t + 1));
  }, []);

  void tick;
  const user = industrialStore.getCurrentUser();
  const role = industrialStore.getCurrentRole();

  // For Director / Admin / PM, include both personally assigned tasks and approved execution portfolio
  const personalTasks = industrialStore.getTasksForUser(user.name, false);
  const allApprovedProjects = industrialStore
    .getProjects()
    .filter(p => p.planApprovalStatus === 'Approved');

  const displayTasks =
    personalTasks.length > 0
      ? personalTasks
      : allApprovedProjects.flatMap(project =>
          (project.planTasks || []).map(task => ({
            project,
            task,
            milestone: project.milestones?.find(m => m.id === task.milestoneId),
            poLineItem: project.poLineItems?.find(l => l.id === task.poLineItemId),
          }))
        );

  const activeApprovedIprs = industrialStore
    .getIprs()
    .filter(r => r.status !== 'Rejected')
    .slice(0, 4);

  const showBudgets = role !== 'Sales Lead' || personalTasks.length > 0;

  return (
    <section
      aria-label="Approved Work Allocation"
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '16px',
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        marginTop: '16px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={16} color="#059669" />
            <span>{title}</span>
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
            Automatically published after Director Plan Approval for {user.name} ({role}). Completed tasks turn <strong>Green</strong> across Gantt & dashboards.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {onNavigateToTab && (
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11.5px', padding: '5px 12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              onClick={() => onNavigateToTab({ tab: 'projects', subTab: 'gantt' })}
            >
              <ExternalLink size={12} /> Open Live Gantt
            </button>
          )}
        </div>
      </div>

      {toastMsg && (
        <div role="status" aria-live="polite" style={{ padding: '8px 12px', borderRadius: '8px', background: '#ecfdf5', color: '#065f46', fontSize: '12px', fontWeight: 600 }}>
          {toastMsg}
        </div>
      )}

      {displayTasks.length === 0 ? (
        <div style={{ padding: '18px', borderRadius: '10px', background: '#f8fafc', fontSize: '12.5px', color: '#64748b', textAlign: 'center' }}>
          No Director-approved project tasks assigned yet under the current filter.
        </div>
      ) : (
        <div className="responsive-table-region" tabIndex={0} role="region" aria-label="Assigned Approved Tasks">
          <table className="data-table" style={{ fontSize: '12px' }}>
            <thead>
              <tr>
                <th scope="col">Project & PO Line</th>
                <th scope="col">Milestone & Task</th>
                <th scope="col">Timeline</th>
                {showBudgets && <th scope="col">Task Budget</th>}
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {displayTasks.slice(0, 8).map(({ project, task, milestone, poLineItem }) => {
                const isDone = task.status === 'Completed';
                return (
                  <tr key={task.id} style={{ background: isDone ? '#f0fdf4' : undefined }}>
                    <td>
                      <button
                        type="button"
                        onClick={() => onNavigateToTab?.({ tab: 'projects', projectCode: project.code })}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 700, color: '#059669', textAlign: 'left' }}
                      >
                        {project.code}
                      </button>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {poLineItem ? `PO #${poLineItem.lineNumber}: ${poLineItem.description.slice(0, 34)}` : project.name}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{task.title}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        ◆ {milestone?.title || project.currentMilestone} · Owner: {task.owner}
                      </div>
                    </td>
                    <td className="tabular-nums" style={{ fontSize: '11.5px', color: '#334155' }}>
                      {task.startDate} → {task.dueDate}
                    </td>
                    {showBudgets && (
                      <td className="tabular-nums" style={{ fontWeight: 600 }}>
                        ₹{(task.targetBudget || 0).toLocaleString('en-IN')}
                        {(task.actualCost || 0) > 0 && (
                          <div style={{ fontSize: '10.5px', color: '#475569', fontWeight: 400 }}>
                            Spent: ₹{(task.actualCost || 0).toLocaleString('en-IN')}
                          </div>
                        )}
                      </td>
                    )}
                    <td>
                      <span
                        className="status-pill"
                        style={{
                          background: isDone ? '#dcfce7' : task.status === 'Blocked' ? '#fee2e2' : '#e0f2fe',
                          color: isDone ? '#065f46' : task.status === 'Blocked' ? '#991b1b' : '#075985',
                        }}
                      >
                        {isDone ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={11} /> Completed (Green)
                          </span>
                        ) : (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={11} /> {task.status} ({task.progressPercent}%)
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: '11px', padding: '4px 10px' }}
                        onClick={() => setProgressTarget({ project, task })}
                      >
                        <PlayCircle size={12} /> Daily Progress
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeApprovedIprs.length > 0 && (
        <div style={{ fontSize: '11.5px', color: '#475569', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', paddingTop: '4px', borderTop: '1px dashed #e2e8f0' }}>
          <strong>Recent Linked IPRs:</strong>
          {activeApprovedIprs.map(r => (
            <span key={r.id} style={{ padding: '2px 8px', borderRadius: '9999px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              {r.iprNumber} ({r.status})
            </span>
          ))}
        </div>
      )}

      {progressTarget && (
        <DailyProgressModal
          open={Boolean(progressTarget)}
          project={progressTarget.project}
          task={progressTarget.task}
          onClose={() => setProgressTarget(null)}
          onSaved={msg => {
            setToastMsg(msg);
            setTick(t => t + 1);
          }}
        />
      )}
    </section>
  );
};
