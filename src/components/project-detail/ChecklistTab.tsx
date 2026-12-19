import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Trash2,
  Upload,
  FileText,
  AlertCircle,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { PreProjectChecklistItem, Project } from '../../types';
import { industrialStore } from '../../services/store';
import { CrmDatePicker } from '../ui/CrmDatePicker';
import { formatShortDate } from './helpers';

interface ChecklistTabProps {
  liveProject: Project;
  onRefresh: () => void;
}

export const ChecklistTab: React.FC<ChecklistTabProps> = ({ liveProject, onRefresh }) => {
  const checklist = industrialStore.getProjectChecklist(liveProject.id);
  const users = industrialStore.getUsers();
  const currentRole = industrialStore.getCurrentRole();
  const canEditMandatoryGates = currentRole === 'Director' || currentRole === 'Project Manager';
  const [statusFeedback, setStatusFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // Add custom checklist item state
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Engineering & Drawings');
  const [newOwner, setNewOwner] = useState(users[0]?.name || liveProject.owner.split('(')[0].trim());
  const [newDue, setNewDue] = useState(liveProject.startDate || new Date().toISOString().split('T')[0]);
  const [newRequired, setNewRequired] = useState(true);
  const [newRequiresDoc, setNewRequiresDoc] = useState(false);

  // Explicit inline title editing state (prevents squeezed input truncation & store writes per keystroke)
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingTitleDraft, setEditingTitleDraft] = useState('');
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const requiredItems = checklist.filter(c => c.isRequired);
  const requiredCompleted = requiredItems.filter(c => c.status === 'Completed').length;
  const totalCompleted = checklist.filter(c => c.status === 'Completed').length;
  const isReady = requiredItems.length === 0 || requiredCompleted === requiredItems.length;
  const readinessPct = checklist.length > 0 ? Math.round((totalCompleted / checklist.length) * 100) : 100;

  const handleUpdate = (itemId: string, updates: Partial<PreProjectChecklistItem>) => {
    const res = industrialStore.updateChecklistItem(liveProject.id, itemId, updates);
    setStatusFeedback({ text: res.message, isError: !res.success });
    onRefresh();
  };

  const handleSaveTitle = (itemId: string) => {
    const trimmed = editingTitleDraft.trim();
    if (!trimmed) {
      setStatusFeedback({ text: 'Checklist item title cannot be empty.', isError: true });
      return;
    }
    handleUpdate(itemId, { title: trimmed });
    setEditingItemId(null);
    setEditingTitleDraft('');
  };

  const handleFileUpload = (itemId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      const actor = industrialStore.getCurrentUser()?.name || 'Project Manager';
      const isImg = /\.(png|jpg|jpeg|webp|gif)$/i.test(file.name);
      const res = industrialStore.addChecklistDocument(liveProject.id, itemId, {
        name: file.name,
        type: isImg ? 'image' : 'document',
        uploadedBy: actor,
        size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        fileData: dataUrl,
      });
      setStatusFeedback({ text: res.message, isError: !res.success });
      onRefresh();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setStatusFeedback({ text: 'Checklist item title is required.', isError: true });
      return;
    }
    industrialStore.addChecklistItem(liveProject.id, {
      category: newCategory,
      title: newTitle.trim(),
      isRequired: newRequired,
      requiresDocument: newRequiresDoc,
      responsiblePerson: newOwner,
      dueDate: newDue,
      status: 'Pending',
    });
    setNewTitle('');
    setIsAdding(false);
    setStatusFeedback({ text: 'Custom pre-project checklist item added.' });
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Readiness Header */}
      <section
        className="pdm-section"
        aria-label="Pre-Project Readiness Checklist Summary"
        style={{
          background: isReady ? '#f6fef9' : '#fffcf5',
          borderColor: isReady ? 'rgba(21, 128, 61, 0.22)' : 'rgba(217, 119, 6, 0.25)',
        }}
      >
        <div className="pdm-section-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 320px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                background: isReady ? '#dcfce7' : '#fef3c7',
                color: isReady ? '#15803d' : '#b45309',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ClipboardCheck size={18} aria-hidden="true" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 className="pdm-section-title" style={{ margin: 0 }}>
                  Pre-Project Readiness Checklist
                </h3>
                <span className={`pill-badge ${isReady ? 'pill-green' : 'pill-amber'} tabular-nums`}>
                  {totalCompleted}/{checklist.length} Done
                </span>
              </div>
              <p className="pdm-section-sub" style={{ marginTop: '3px' }}>
                Mandatory gates:{' '}
                <strong className="tabular-nums" style={{ color: 'var(--color-primary-dark)' }}>
                  {requiredCompleted}/{requiredItems.length}
                </strong>{' '}
                completed.{' '}
                {isReady
                  ? 'All mandatory pre-project checks are satisfied for Director plan submission.'
                  : 'Complete all mandatory items and required document uploads before submitting the project plan.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={isAdding ? 'btn-secondary pdm-btn-compact' : 'btn-lime pdm-btn-compact'}
            aria-expanded={isAdding}
            onClick={() => setIsAdding(v => !v)}
          >
            {isAdding ? <X size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
            <span>{isAdding ? 'Close Form' : 'Add Custom Item'}</span>
          </button>
        </div>

        <div className="progress-track" aria-hidden="true" style={{ height: '5px' }}>
          <div
            className="progress-fill"
            style={{
              width: `${readinessPct}%`,
              background: isReady ? '#15803d' : '#d97706',
            }}
          />
        </div>
      </section>

      {statusFeedback && (
        <div
          role={statusFeedback.isError ? 'alert' : 'status'}
          aria-live={statusFeedback.isError ? 'assertive' : 'polite'}
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: statusFeedback.isError ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${statusFeedback.isError ? '#fecaca' : '#bbf7d0'}`,
            color: statusFeedback.isError ? '#991b1b' : '#166534',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {statusFeedback.text}
        </div>
      )}

      {isAdding && (
        <form className="pdm-composer-card" onSubmit={handleAddCustom}>
          <div className="pdm-section-head">
            <div>
              <div className="pdm-section-title" style={{ fontSize: '13px' }}>New Pre-Project Checklist Item</div>
              <div className="pdm-section-sub">Add a custom readiness verification step for this project.</div>
            </div>
          </div>

          <div className="pdm-form-grid">
            <div>
              <label htmlFor="chk-new-cat" className="form-label">Category</label>
              <input id="chk-new-cat" className="form-input" value={newCategory} onChange={e => setNewCategory(e.target.value)} />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="chk-new-title" className="form-label">Checklist Item Title *</label>
              <input
                id="chk-new-title"
                className="form-input"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g. Client Third-Party Witness QAP Signed"
              />
            </div>
            <div>
              <label htmlFor="chk-new-owner" className="form-label">Responsible Person</label>
              <select id="chk-new-owner" className="form-select" value={newOwner} onChange={e => setNewOwner(e.target.value)}>
                {users.map(u => <option key={u.id} value={u.name}>{u.name} ({u.role})</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="chk-new-due" className="form-label">Target Date</label>
              <CrmDatePicker id="chk-new-due" value={newDue} onChange={setNewDue} />
            </div>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'center', fontSize: '12px', paddingBottom: '6px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={newRequired} onChange={e => setNewRequired(e.target.checked)} />
                <span>Mandatory</span>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input type="checkbox" checked={newRequiresDoc} onChange={e => setNewRequiresDoc(e.target.checked)} />
                <span>Requires Upload</span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => setIsAdding(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime pdm-btn-compact">
              <Check size={13} aria-hidden="true" />
              <span>Save Item</span>
            </button>
          </div>
        </form>
      )}

      {/* Checklist Rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {checklist.map(item => {
          const isDone = item.status === 'Completed';
          const needsDocWarning = item.requiresDocument && item.documents.length === 0;
          const isEditingTitle = editingItemId === item.id;

          return (
            <article
              key={item.id}
              className={`pdm-checklist-card${isDone ? ' is-done' : ''}`}
            >
              {/* Tier 1: Tags, Full-Width Title & Quick Edit/Delete Actions */}
              <div className="pdm-checklist-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="pill-badge pill-neutral">{item.category}</span>
                  <button
                    type="button"
                    disabled={!canEditMandatoryGates}
                    title={canEditMandatoryGates ? 'Click to toggle Mandatory vs Optional gate' : 'Only Project Manager or Director can change mandatory gates'}
                    onClick={() => canEditMandatoryGates && handleUpdate(item.id, { isRequired: !item.isRequired })}
                    className={`pill-badge ${item.isRequired ? 'pill-red' : 'pill-neutral'}`}
                    style={{
                      border: 'none',
                      cursor: canEditMandatoryGates ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {item.isRequired ? 'Mandatory' : 'Optional'}
                  </button>
                  {item.requiresDocument && (
                    <span className={`pill-badge ${needsDocWarning ? 'pill-amber' : 'pill-green'}`}>
                      {needsDocWarning ? 'Document Upload Required' : `${item.documents.length} Doc(s) Attached`}
                    </span>
                  )}
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  {!isEditingTitle && (
                    <button
                      type="button"
                      className="pdm-icon-btn"
                      title="Edit checklist title"
                      aria-label={`Edit title for ${item.title}`}
                      onClick={() => {
                        setEditingItemId(item.id);
                        setEditingTitleDraft(item.title);
                      }}
                    >
                      <Pencil size={13} aria-hidden="true" />
                    </button>
                  )}
                  {canEditMandatoryGates && (
                    <button
                      type="button"
                      className="pdm-icon-btn is-danger"
                      title="Delete checklist item"
                      aria-label={`Delete ${item.title}`}
                      onClick={() => {
                        industrialStore.deleteChecklistItem(liveProject.id, item.id);
                        onRefresh();
                      }}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div style={{ minWidth: 0 }}>
                {isEditingTitle ? (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-input"
                      aria-label="Edit checklist item title"
                      value={editingTitleDraft}
                      onChange={e => setEditingTitleDraft(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveTitle(item.id);
                        } else if (e.key === 'Escape') {
                          setEditingItemId(null);
                        }
                      }}
                      style={{ flex: '1 1 260px', fontWeight: 600 }}
                    />
                    <button
                      type="button"
                      className="btn-lime pdm-btn-compact"
                      onClick={() => handleSaveTitle(item.id)}
                    >
                      <Check size={12} aria-hidden="true" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary pdm-btn-compact"
                      onClick={() => setEditingItemId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div
                    style={{
                      fontWeight: 650,
                      fontSize: '13.5px',
                      lineHeight: 1.4,
                      color: 'var(--color-primary-dark)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {item.title}
                  </div>
                )}

                {item.description && (
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px', lineHeight: 1.45 }}>
                    {item.description}
                  </div>
                )}
              </div>

              {/* Tier 2: Owner, Target Date, Status & Accessible Upload Control */}
              <div className="pdm-checklist-controls">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    aria-label={`Responsible person for ${item.title}`}
                    className="form-select"
                    style={{ fontSize: '12px', padding: '5px 8px', width: '160px' }}
                    value={item.responsiblePerson}
                    onChange={e => handleUpdate(item.id, { responsiblePerson: e.target.value })}
                  >
                    {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                    {!users.some(u => u.name === item.responsiblePerson) && (
                      <option value={item.responsiblePerson}>{item.responsiblePerson}</option>
                    )}
                  </select>

                  <CrmDatePicker
                    compact
                    aria-label={`Due date for ${item.title}`}
                    style={{ width: '138px' }}
                    value={item.dueDate || ''}
                    onChange={val => handleUpdate(item.id, { dueDate: val })}
                  />
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    aria-label={`Status for ${item.title}`}
                    className="form-select"
                    style={{
                      fontSize: '12px',
                      padding: '5px 8px',
                      width: '132px',
                      fontWeight: 700,
                      background: isDone ? '#dcfce7' : '#ffffff',
                      color: isDone ? '#166534' : 'var(--color-primary-dark)',
                      borderColor: isDone ? 'rgba(21, 128, 61, 0.25)' : undefined,
                    }}
                    value={item.status}
                    onChange={e => handleUpdate(item.id, { status: e.target.value as PreProjectChecklistItem['status'] })}
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  <input
                    ref={el => { fileInputRefs.current[item.id] = el; }}
                    type="file"
                    hidden
                    onChange={e => handleFileUpload(item.id, e)}
                  />
                  <button
                    type="button"
                    className="btn-secondary pdm-btn-compact"
                    onClick={() => fileInputRefs.current[item.id]?.click()}
                    aria-label={`Upload supporting document for ${item.title}`}
                  >
                    <Upload size={12} aria-hidden="true" />
                    <span>Upload Doc</span>
                  </button>
                </div>
              </div>

              {/* Tier 3: Attachments & Verification Stamp */}
              {(item.documents.length > 0 || isDone || needsDocWarning) && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px dashed rgba(94, 32, 4, 0.1)',
                    fontSize: '11px',
                  }}
                >
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {item.documents.map(doc => (
                      <span
                        key={doc.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 9px',
                          borderRadius: '7px',
                          background: 'var(--bg-card-subtle)',
                          border: '1px solid rgba(94, 32, 4, 0.1)',
                          color: 'var(--text-secondary)',
                          fontWeight: 500,
                        }}
                      >
                        <FileText size={11} color="#c2410c" aria-hidden="true" />
                        <span>{doc.name}</span>
                      </span>
                    ))}
                  </div>

                  {isDone ? (
                    <span style={{ color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>
                        Verified by {item.completedBy}
                        {item.completedAt ? ` on ${formatShortDate(item.completedAt.split(' ')[0], true)}` : ''}
                      </span>
                    </span>
                  ) : needsDocWarning ? (
                    <span style={{ color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
                      <AlertCircle size={12} aria-hidden="true" />
                      <span>Attach supporting PDF/image to unlock completion</span>
                    </span>
                  ) : null}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
