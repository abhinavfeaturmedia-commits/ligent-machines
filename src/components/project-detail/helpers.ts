import { ProjectStageTask } from '../../types';

export type TaskHealthStatus = 'completed' | 'overdue' | 'due-soon' | 'on-track' | 'scheduled';

export function getTaskHealth(task: ProjectStageTask): {
  status: TaskHealthStatus;
  label: string;
  color: string;
  bg: string;
  borderColor: string;
  dotColor: string;
} {
  if (task.completed) {
    return {
      status: 'completed',
      label: 'Signed Off',
      color: '#166534',
      bg: '#dcfce7',
      borderColor: '#bbf7d0',
      dotColor: '#22c55e'
    };
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const start = task.startDate || todayStr;
  const due = task.dueDate || todayStr;

  if (due < todayStr) {
    const diffDays = Math.max(1, Math.ceil((new Date(todayStr).getTime() - new Date(due).getTime()) / (1000 * 3600 * 24)));
    return {
      status: 'overdue',
      label: `Overdue (${diffDays}d)`,
      color: '#991b1b',
      bg: '#fee2e2',
      borderColor: '#fca5a5',
      dotColor: '#ef4444'
    };
  }

  if (start > todayStr) {
    const diffDays = Math.max(1, Math.ceil((new Date(start).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24)));
    return {
      status: 'scheduled',
      label: `Starts in ${diffDays}d`,
      color: '#475569',
      bg: '#f1f5f9',
      borderColor: '#cbd5e1',
      dotColor: '#94a3b8'
    };
  }

  const daysLeft = Math.ceil((new Date(due).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24));
  if (daysLeft <= 2) {
    return {
      status: 'due-soon',
      label: daysLeft <= 0 ? 'Due Today' : daysLeft === 1 ? 'Due Tomorrow' : `Due in ${daysLeft}d`,
      color: '#854d0e',
      bg: '#fef9c3',
      borderColor: '#fde047',
      dotColor: '#eab308'
    };
  }

  return {
    status: 'on-track',
    label: 'On Track',
    color: '#15803d',
    bg: '#ecfdf5',
    borderColor: '#a7f3d0',
    dotColor: '#10b981'
  };
}

export function formatLakhs(amount: number, decimals = 1): string {
  return `₹${(amount / 100000).toFixed(decimals)}L`;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
