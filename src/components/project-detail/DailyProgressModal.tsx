import React, { useState, useEffect } from 'react';
import { CheckCircle2, Clock, FileCheck, Upload, X } from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { AttachedFileMeta } from '../FileAttachmentPicker';
import { Project, ProjectTask, TaskProofAttachment } from '../../types';
import { industrialStore } from '../../services/store';
import { formatShortDate } from './helpers';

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
      className="pdm-subdialog"
      style={{ '--pdm-sub-width': '680px' } as React.CSSProperties}
    >
      <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
        <div className="modal-header">
          <div>
            <h2 id="daily-prog-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
              Log Daily Task Progress — {task.title}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {project.code} · Owner: {task.owner} · Due: {formatShortDate(task.dueDate, true)}. Marking Completed syncs all project dashboards &amp; Gantt.
            </p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close progress modal">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {error && (
            <div
              role="alert"
              aria-live="assertive"
              style={{
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          <div className="pdm-two-col">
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
                <option value="Completed">Completed (100% Sync)</option>
              </select>
            </div>

            <div>
              <label htmlFor="dp-pct" className="form-label">
                Completion % (<span className="tabular-nums">{status === 'Completed' ? 100 : progressPercent}%</span>)
              </label>
              <input
                id="dp-pct"
                type="range"
                className="apple-slider"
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
                style={{ width: '100%', accentColor: '#c2410c', marginTop: '8px' }}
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
              <Upload size={13} color="#c2410c" aria-hidden="true" />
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
            <div style={{ borderTop: '1px solid rgba(94, 32, 4, 0.09)', paddingTop: '12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary-dark)', marginBottom: '6px' }}>
                Recent Daily Logs ({task.dailyLogs.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto' }}>
                {task.dailyLogs.map(log => (
                  <div
                    key={log.id}
                    className={`pdm-mini-stat ${log.status === 'Completed' ? 'is-good' : ''}`}
                    style={{ padding: '8px 10px', fontSize: '11.5px' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>{formatShortDate(log.date, true)} · {log.updatedBy}</span>
                      <span style={{ color: log.status === 'Completed' ? '#15803d' : '#0369a1' }}>
                        {log.status} ({log.progressPercent}%)
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-secondary)', marginTop: '2px' }}>{log.workCompleted}</div>
                    {log.delayReason && (
                      <div style={{ color: '#b45309', fontSize: '10.5px', marginTop: '2px' }}>
                        Delay ({log.delayDays || 0}d): {log.delayReason}
                      </div>
                    )}
                    {log.documents && log.documents.length > 0 && (
                      <div style={{ color: '#15803d', fontSize: '10.5px', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <FileCheck size={11} aria-hidden="true" /> {log.documents.map(d => d.name).join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="btn-secondary"
              onClick={() => {
                setStatus('Completed');
                setProgressPercent(100);
                if (!workCompleted.trim()) setWorkCompleted('Task verified and marked Completed.');
              }}
              style={{ color: '#166534', borderColor: 'rgba(21, 128, 61, 0.3)', background: '#f0fdf4' }}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Complete &amp; Sync</span>
            </button>
            <button type="submit" className="btn-lime">
              <Clock size={14} aria-hidden="true" />
              <span>Save Progress Update</span>
            </button>
          </div>
        </div>
      </form>
    </NativeModalDialog>
  );
};
