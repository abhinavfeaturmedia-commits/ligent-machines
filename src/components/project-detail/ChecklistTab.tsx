import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Trash2,
  Upload,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { PreProjectChecklistItem, Project } from '../../types';
import { industrialStore } from '../../services/store';
import { CrmDatePicker } from '../ui/CrmDatePicker';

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

  const requiredItems = checklist.filter(c => c.isRequired);
  const requiredCompleted = requiredItems.filter(c => c.status === 'Completed').length;
  const totalCompleted = checklist.filter(c => c.status === 'Completed').length;
  const isReady = requiredItems.length === 0 || requiredCompleted === requiredItems.length;

  const handleUpdate = (itemId: string, updates: Partial<PreProjectChecklistItem>) => {
    const res = industrialStore.updateChecklistItem(liveProject.id, itemId, updates);
    setStatusFeedback({ text: res.message, isError: !res.success });
    onRefresh();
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
    setStatusFeedback({ text: '✓ Custom Pre-Project Checklist item added.' });
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Readiness Header */}
      <div
        style={{
          background: isReady ? '#ecfdf5' : '#fffbeb',
          border: `1px solid ${isReady ? '#a7f3d0' : '#fde68a'}`,
          borderRadius: '14px',
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ClipboardCheck size={20} color={isReady ? '#059669' : '#d97706'} />
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
              Pre-Project Readiness Checklist ({totalCompleted}/{checklist.length} Done)
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              Mandatory checks: <strong className="tabular-nums">{requiredCompleted}/{requiredItems.length}</strong> completed.
              {isReady
                ? ' All mandatory pre-project gates are satisfied for Director plan submission.'
                : ' Complete all mandatory items & required document uploads before submitting project plan.'}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn-lime"
          onClick={() => setIsAdding(v => !v)}
          style={{ fontSize: '12px', padding: '7px 14px' }}
        >
          <Plus size={14} /> Add Custom Checklist Item
        </button>
      </div>

      {statusFeedback && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '9px 14px',
            borderRadius: '8px',
            background: statusFeedback.isError ? '#fef2f2' : '#ecfdf5',
            border: `1px solid ${statusFeedback.isError ? '#fecaca' : '#a7f3d0'}`,
            color: statusFeedback.isError ? '#991b1b' : '#065f46',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {statusFeedback.text}
        </div>
      )}

      {isAdding && (
        <form
          onSubmit={handleAddCustom}
          style={{
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            borderRadius: '12px',
            padding: '14px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '10px',
            alignItems: 'end',
          }}
        >
          <div>
            <label htmlFor="chk-new-cat" className="form-label">Category</label>
            <input id="chk-new-cat" className="form-input" value={newCategory} onChange={e => setNewCategory(e.target.value)} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label htmlFor="chk-new-title" className="form-label">Checklist Item Title *</label>
            <input id="chk-new-title" className="form-input" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Client Third-Party Witness QAP Signed" />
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
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', fontSize: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <input type="checkbox" checked={newRequired} onChange={e => setNewRequired(e.target.checked)} /> Mandatory
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <input type="checkbox" checked={newRequiresDoc} onChange={e => setNewRequiresDoc(e.target.checked)} /> Requires Upload
            </label>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="submit" className="btn-lime" style={{ fontSize: '12px' }}>Add Item</button>
            <button type="button" className="btn-ghost" onClick={() => setIsAdding(false)} style={{ fontSize: '12px' }}>Cancel</button>
          </div>
        </form>
      )}

      {/* Checklist Rows */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {checklist.map(item => {
          const isDone = item.status === 'Completed';
          const needsDocWarning = item.requiresDocument && item.documents.length === 0;
          return (
            <div
              key={item.id}
              style={{
                background: isDone ? '#f0fdf4' : '#ffffff',
                border: isDone ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: '240px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 8px', borderRadius: '9999px', background: '#f1f5f9', color: '#475569' }}>
                      {item.category}
                    </span>
                    <button
                      type="button"
                      disabled={!canEditMandatoryGates}
                      title={canEditMandatoryGates ? 'Toggle Mandatory vs Optional gate' : 'Only Project Manager or Director can change mandatory gates'}
                      onClick={() => canEditMandatoryGates && handleUpdate(item.id, { isRequired: !item.isRequired })}
                      style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '9999px',
                        border: 'none',
                        cursor: canEditMandatoryGates ? 'pointer' : 'not-allowed',
                        background: item.isRequired ? '#fee2e2' : '#e2e8f0',
                        color: item.isRequired ? '#991b1b' : '#475569',
                      }}
                    >
                      {item.isRequired ? 'Mandatory' : 'Optional'}
                    </button>
                    {item.requiresDocument && (
                      <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '9999px', background: needsDocWarning ? '#fef3c7' : '#dcfce7', color: needsDocWarning ? '#92400e' : '#065f46' }}>
                        {needsDocWarning ? 'Document Upload Required' : `✓ ${item.documents.length} Doc(s) Attached`}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    className="form-input"
                    aria-label="Checklist item title"
                    value={item.title}
                    onChange={e => handleUpdate(item.id, { title: e.target.value })}
                    style={{ fontWeight: 600, fontSize: '13px', background: 'transparent', borderColor: 'transparent', padding: '2px 4px' }}
                  />
                  {item.description && <div style={{ fontSize: '11.5px', color: '#64748b', paddingLeft: '4px' }}>{item.description}</div>}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    aria-label={`Responsible person for ${item.title}`}
                    className="form-select"
                    style={{ fontSize: '11.5px', padding: '4px 8px', width: '148px' }}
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
                    style={{ width: '132px' }}
                    value={item.dueDate || ''}
                    onChange={val => handleUpdate(item.id, { dueDate: val })}
                  />

                  <select
                    aria-label={`Status for ${item.title}`}
                    className="form-select"
                    style={{
                      fontSize: '11.5px',
                      padding: '4px 8px',
                      width: '126px',
                      fontWeight: 700,
                      background: isDone ? '#dcfce7' : '#ffffff',
                      color: isDone ? '#065f46' : '#0f172a',
                    }}
                    value={item.status}
                    onChange={e => handleUpdate(item.id, { status: e.target.value as PreProjectChecklistItem['status'] })}
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed ✓</option>
                  </select>

                  <label
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '5px 10px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Upload size={12} />
                    <span>Upload Doc</span>
                    <input type="file" onChange={e => handleFileUpload(item.id, e)} style={{ display: 'none' }} />
                  </label>

                  {canEditMandatoryGates && (
                    <button
                      type="button"
                      onClick={() => {
                        industrialStore.deleteChecklistItem(liveProject.id, item.id);
                        onRefresh();
                      }}
                      aria-label={`Delete ${item.title}`}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {(item.documents.length > 0 || isDone) && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingTop: '6px', borderTop: '1px dashed #e2e8f0', fontSize: '11px' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {item.documents.map(doc => (
                      <span
                        key={doc.id}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '6px', background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155' }}
                      >
                        <FileText size={11} color="#059669" /> {doc.name}
                      </span>
                    ))}
                  </div>
                  {isDone ? (
                    <span style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                      <CheckCircle2 size={12} /> Verified by {item.completedBy} on {item.completedAt}
                    </span>
                  ) : needsDocWarning ? (
                    <span style={{ color: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <AlertCircle size={12} /> Attach supporting PDF/image to unlock completion
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
