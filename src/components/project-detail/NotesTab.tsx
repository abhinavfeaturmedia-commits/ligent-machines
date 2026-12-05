import React from 'react';
import { Paperclip, Send } from 'lucide-react';
import { ProjectNote } from '../../types';
import { FileAttachmentPicker, AttachedFileMeta, detectFileType } from '../FileAttachmentPicker';
import { FilePreviewData } from '../FilePreviewModal';

export interface NotesTabProps {
  notes: ProjectNote[];
  noteContent: string;
  setNoteContent: (v: string) => void;
  noteCategory: ProjectNote['category'];
  setNoteCategory: (v: ProjectNote['category']) => void;
  attachedNoteFile: AttachedFileMeta | null;
  setAttachedNoteFile: (v: AttachedFileMeta | null) => void;
  setNoteAttachment: (v: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  onPreviewFile: (data: FilePreviewData) => void;
}

const NOTE_CATEGORIES: ProjectNote['category'][] = [
  'Site Progress',
  'Engineering Remark',
  'Client Discussion',
  'Quality & Inspection',
  'General'
];

const CATEGORY_PILL_TONE: Record<ProjectNote['category'], string> = {
  'Site Progress': 'completed',
  'Engineering Remark': 'info',
  'Client Discussion': 'info',
  'Quality & Inspection': 'warning',
  General: 'neutral'
};

export const NotesTab: React.FC<NotesTabProps> = ({
  notes,
  noteContent,
  setNoteContent,
  noteCategory,
  setNoteCategory,
  attachedNoteFile,
  setAttachedNoteFile,
  setNoteAttachment,
  onAddNote,
  onPreviewFile
}) => {
  return (
    <div className="pdm-stack">
      {/* Note Composer */}
      <form className="pdm-section" onSubmit={onAddNote}>
        <div className="pdm-section-head">
          <label htmlFor="pdm-note-content" style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
            Log Site Observation or Quality Remark
          </label>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {NOTE_CATEGORIES.map(cat => (
              <button
                key={cat}
                type="button"
                className={`apple-filter-pill ${noteCategory === cat ? 'active' : ''}`}
                onClick={() => setNoteCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id="pdm-note-content"
          className="form-textarea"
          rows={3}
          value={noteContent}
          onChange={e => setNoteContent(e.target.value)}
          placeholder="Type site progress remarks, crane positioning logs, NDT findings, or customer discussion notes..."
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px' }}>
            <FileAttachmentPicker
              value={attachedNoteFile}
              onChange={meta => {
                setAttachedNoteFile(meta);
                setNoteAttachment(meta ? meta.name : '');
              }}
              placeholder="Attach photo or document (PDF, CAD, Image)..."
              allowCamera={true}
              compact={true}
            />
          </div>

          <button type="submit" className="btn-lime pdm-btn-compact">
            <Send size={13} aria-hidden="true" />
            <span>Post Note</span>
          </button>
        </div>
      </form>

      {/* Activity Feed */}
      <section aria-labelledby="pdm-notes-feed-heading" className="pdm-stack" style={{ gap: '10px' }}>
        <h2 id="pdm-notes-feed-heading" className="pdm-section-title" style={{ fontSize: '13.5px' }}>
          Chronological Log Entries ({notes.length})
        </h2>

        {notes.length === 0 ? (
          <div className="pdm-empty">
            No notes recorded yet. Use the form above to log the first site observation.
          </div>
        ) : (
          notes.map(note => {
            const initials = note.author
              .split(' ')
              .map(n => n[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();

            return (
              <article key={note.id} className="pdm-section" style={{ padding: '14px 16px', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  <div className="role-avatar" style={{ width: '32px', height: '32px', flexShrink: 0 }} aria-hidden="true">
                    {initials}
                  </div>

                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '13px', color: 'var(--color-primary-dark)' }}>{note.author}</strong>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>({note.authorRole})</span>
                        <span className={`status-pill ${CATEGORY_PILL_TONE[note.category] || 'neutral'}`}>
                          {note.category}
                        </span>
                      </div>
                      <span className="num-val" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {note.timestamp}
                      </span>
                    </div>

                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                      {note.content}
                    </p>

                    {note.attachmentName && (
                      <div>
                        <button
                          type="button"
                          className="pdm-inline-link"
                          style={{ background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', padding: '4px 10px' }}
                          onClick={() =>
                            onPreviewFile({
                              name: note.attachmentName!,
                              size: note.attachmentSize || 'Attached File',
                              type: note.attachmentType || detectFileType({ name: note.attachmentName! }),
                              dataUrl: note.attachmentData,
                              uploadedBy: note.author,
                              uploadedAt: note.timestamp,
                              contextTitle: `${note.category} Observation Log`
                            })
                          }
                        >
                          <Paperclip size={12} aria-hidden="true" />
                          <span>{note.attachmentName}</span>
                          {note.attachmentSize && (
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({note.attachmentSize})</span>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};
