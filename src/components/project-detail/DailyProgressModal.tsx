import React, { useState, useEffect } from 'react';
import { CheckCircle2, Clock, FileCheck, Upload } from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { AttachedFileMeta } from '../FileAttachmentPicker';
import { Project, ProjectTask, TaskProofAttachment } from '../../types';
import { industrialStore } from '../../services/store';

interface DailyProgressModalProps {
  open: boolean;
  project: Project;
  task: ProjectTask | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const DailyProgressModal: React.FC<DailyProgressModalProps> = ({
  open,
  project,
  task,
  onClose,
  onSaved,
}) => {
  const [status, setStatus] = useState<ProjectTask['status']>('In Progress');
  const [progressPercent, setProgressPercent] = useState(50);
  const [workCompleted, setWorkCompleted] = useState('');
  const [delayDays, setDelayDays] = useState(0);
  const [delayReason, setDelayReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [proofFile, setProofFile] = useState<AttachedFileMeta | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !task) return;
    setStatus(task.status === 'Not Started' ? 'In Progress' : task.status);
    setProgressPercent(task.progressPercent || 25);
    setWorkCompleted('');
    setDelayDays(0);
    setDelayReason(task.blockerReason || '');
    setRemarks(task.remarks || '');
    setProofFile(null);
    setError('');
  }, [open, task]);

  if (!task) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workCompleted.trim()) {
      setError('Please describe the work completed or status update for today.');
      return;
    }
    const actor = industrialStore.getCurrentUser()?.name || task.owner;
    const docs: Array<Omit<TaskProofAttachment, 'id' | 'uploadedAt'>> = proofFile
      ? [
          {
            name: proofFile.name,
            type: proofFile.type === 'image' ? 'image' : 'document',
            uploadedBy: actor,
            size: proofFile.size,
            fileData: proofFile.dataUrl,
          },
        ]
      : [];

    const res = industrialStore.logDailyTaskProgress(project.id, task.id, {
      status,
      progressPercent: status === 'Completed' ? 100 : progressPercent,
      workCompleted: workCompleted.trim(),
      delayDays: Number(delayDays) || 0,
      delayReason: delayReason.trim() || undefined,
      remarks: remarks.trim() || undefined,
      documents: docs,
      updatedBy: actor,
    });

    if (!res.success) {
      setError(res.message);
      return;
    }

    onSaved(res.message);
    onClose();
  };

  return (
    <NativeModalDialog
      open={open}
      onClose={onClose}
      ariaLabelledBy="daily-prog-title"
      style={{ maxWidth: '680px', width: '94vw', padding: 0 }}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
        <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <h2 id="daily-prog-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
              Log Daily Task Progress — {task.title}
            </h2>
            <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
              {project.code} · Owner: {task.owner} · Due: {task.dueDate}. Marking Completed turns task <strong>Green</strong> & updates Gantt + Dashboards.
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close progress modal">✕</button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {error && (
            <div role="status" aria-live="polite" style={{ padding: '8px 12px', borderRadius: '8px', background: '#fef2f2', color: '#991b1b', fontSize: '12px' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label htmlFor="dp-status" className="form-label">Task Status *</label>
              <select
                id="dp-status"
                className="form-select"
                value={status}
                onChange={e => {
                  const v = e.target.value as ProjectTask['status'];
                  setStatus(v);
                  if (v === 'Completed') setProgressPercent(100);
                }}
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Under Review">Under Review</option>
                <option value="Blocked">Blocked / Delayed</option>
                <option value="Completed">Completed (Auto-Green Sync)</option>
              </select>
            </div>

            <div>
              <label htmlFor="dp-pct" className="form-label">
                Completion % (<span className="tabular-nums">{status === 'Completed' ? 100 : progressPercent}%</span>)
              </label>
              <input
                id="dp-pct"
                type="range"
                min={0}
                max={100}
                step={5}
                value={status === 'Completed' ? 100 : progressPercent}
                onChange={e => {
                  const pct = Number(e.target.value);
                  setProgressPercent(pct);
                  if (pct === 100) setStatus('Completed');
                  else if (status === 'Completed') setStatus('In Progress');
                }}
                style={{ width: '100%', accentColor: '#059669' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="dp-work" className="form-label">Work Completed / Daily Activity Update *</label>
            <textarea
              id="dp-work"
              className="form-textarea"
              rows={3}
              required
              aria-invalid={Boolean(error) && !workCompleted.trim() ? 'true' : 'false'}
              value={workCompleted}
              onChange={e => setWorkCompleted(e.target.value)}
              placeholder="e.g. Completed sub-assembly welding and verified dimensional flatness on CMM..."
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '10px' }}>
            <div>
              <label htmlFor="dp-delay" className="form-label">Delay (Days)</label>
              <input id="dp-delay" className="form-input tabular-nums" type="number" min={0} value={delayDays} onChange={e => setDelayDays(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="dp-reason" className="form-label">Delay / Blocker Reason (if any)</label>
              <input id="dp-reason" className="form-input" value={delayReason} onChange={e => setDelayReason(e.target.value)} placeholder="e.g. Awaiting ultrasonic test probe / crane bay availability" />
            </div>
          </div>

          <div>
            <label htmlFor="dp-remarks" className="form-label">Supervisor Remarks</label>
            <input id="dp-remarks" className="form-input" value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Additional quality or site notes" />
          </div>

          <div>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Upload size={13} color="#059669" />
              <span>Supporting Photo / Inspection Document (Auto-archived in Vault)</span>
            </label>
            <FileUploadDropzone
              value={proofFile}
              onFileSelected={setProofFile}
              onClear={() => setProofFile(null)}
              title="Drop site photo, NDT scan, or QC signoff report"
            />
          </div>

          {task.dailyLogs && task.dailyLogs.length > 0 && (
            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                Recent Daily Logs ({task.dailyLogs.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto' }}>
                {task.dailyLogs.map(log => (
                  <div key={log.id} style={{ padding: '8px 10px', borderRadius: '8px', background: log.status === 'Completed' ? '#ecfdf5' : '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11.5px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>{log.date} · {log.updatedBy}</span>
                      <span style={{ color: log.status === 'Completed' ? '#059669' : '#0369a1' }}>
                        {log.status} ({log.progressPercent}%)
                      </span>
                    </div>
                    <div style={{ color: '#334155', marginTop: '2px' }}>{log.workCompleted}</div>
                    {log.delayReason && (
                      <div style={{ color: '#b45309', fontSize: '10.5px', marginTop: '2px' }}>
                        Delay ({log.delayDays || 0}d): {log.delayReason}
                      </div>
                    )}
                    {log.documents && log.documents.length > 0 && (
                      <div style={{ color: '#059669', fontSize: '10.5px', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <FileCheck size={11} /> {log.documents.map(d => d.name).join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between' }}>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="submit"
              className="btn-secondary"
              onClick={() => {
                setStatus('Completed');
                setProgressPercent(100);
                if (!workCompleted.trim()) setWorkCompleted('Task verified and marked Completed.');
              }}
              style={{ color: '#065f46', borderColor: '#a7f3d0', background: '#ecfdf5' }}
            >
              <CheckCircle2 size={14} /> Complete & Sync Green
            </button>
            <button type="submit" className="btn-lime">
              <Clock size={14} /> Save Progress Update
            </button>
          </div>
        </div>
      </form>
    </NativeModalDialog>
  );
};
