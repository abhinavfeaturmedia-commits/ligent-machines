import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eraser,
  ListTree,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { NativeModalDialog } from '../project-detail/NativeModalDialog';

export interface ExpandableFieldTarget {
  id: string;
  label: string;
  subtitle?: string;
  value: string;
  placeholder?: string;
  multiline?: boolean;
  onApply: (nextValue: string) => void;
  onDeleteRow?: () => void;
  deleteRowLabel?: string;
}

interface ExpandableFieldWrapProps {
  value: string;
  label: string;
  multiline?: boolean;
  minExpandLength?: number;
  onOpenEditor: () => void;
  children: React.ReactNode;
}

/**
 * Wraps an <input> or <textarea> and automatically surfaces a small "..." expand pill
 * whenever the value overflows the visible box or exceeds a readable length threshold.
 */
export const ExpandableFieldWrap: React.FC<ExpandableFieldWrapProps> = ({
  value,
  label,
  multiline = false,
  minExpandLength = 32,
  onOpenEditor,
  children,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hasOverflow, setHasOverflow] = useState(false);

  const checkOverflow = React.useCallback(() => {
    const el = wrapRef.current?.querySelector('input, textarea') as
      | HTMLInputElement
      | HTMLTextAreaElement
      | null;
    if (!el) {
      setHasOverflow(false);
      return;
    }

    const text = value || '';
    const exceedsThreshold = text.length >= minExpandLength || text.includes('\n');
    const overflowsWidth = el.scrollWidth > el.clientWidth + 2;
    const overflowsHeight = multiline && el.scrollHeight > el.clientHeight + 3;
    setHasOverflow(exceedsThreshold || overflowsWidth || overflowsHeight);
  }, [value, minExpandLength, multiline]);

  useLayoutEffect(() => {
    checkOverflow();
  }, [checkOverflow]);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => checkOverflow());
    observer.observe(node);
    return () => observer.disconnect();
  }, [checkOverflow]);

  return (
    <div
      ref={wrapRef}
      className={`expandable-field-wrap${multiline ? ' is-multiline' : ''}${hasOverflow ? ' has-expand-btn' : ''}`}
    >
      {children}
      <button
        type="button"
        className={`expandable-field-trigger${hasOverflow ? '' : ' is-subtle'}`}
        onClick={onOpenEditor}
        aria-label={`Open full text editor for ${label}`}
        title={
          hasOverflow
            ? `View & edit full ${label} (${value.length} chars)`
            : `Open full editor for ${label}`
        }
      >
        {hasOverflow ? '•••' : <Maximize2 size={11} aria-hidden="true" />}
      </button>
    </div>
  );
};

interface FieldTextEditorDialogProps {
  target: ExpandableFieldTarget | null;
  onClose: () => void;
}

/**
 * Sibling top-layer <dialog> for comfortably reading, editing, formatting,
 * or clearing long text fields without cramping inside small table cells.
 */
export const FieldTextEditorDialog: React.FC<FieldTextEditorDialogProps> = ({
  target,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const [undoSnapshot, setUndoSnapshot] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRowDelete, setConfirmRowDelete] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!target) return;
    setDraft(target.value || '');
    setUndoSnapshot(null);
    setCopied(false);
    setConfirmRowDelete(false);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
  }, [target]);

  if (!target) {
    return (
      <NativeModalDialog
        open={false}
        onClose={onClose}
        ariaLabelledBy="field-text-editor-title"
      >
        <div />
      </NativeModalDialog>
    );
  }

  const wordCount = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    target.onApply(draft);
    onClose();
  };

  const handleSplitBullets = () => {
    const next = draft
      .split(/\s*[;|]\s*|\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .join('\n');
    setDraft(next);
  };

  const handleJoinLines = () => {
    const next = draft
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .join('; ');
    setDraft(next);
  };

  const handleCleanSpaces = () => {
    const next = draft
      .split(/\r?\n/)
      .map(line => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    setDraft(next);
  };

  const handleClearText = () => {
    if (!draft) return;
    setUndoSnapshot(draft);
    setDraft('');
    textareaRef.current?.focus();
  };

  const handleUndoClear = () => {
    if (undoSnapshot === null) return;
    setDraft(undoSnapshot);
    setUndoSnapshot(null);
    textareaRef.current?.focus();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <NativeModalDialog
      open={Boolean(target)}
      onClose={onClose}
      ariaLabelledBy="field-text-editor-title"
      style={{ maxWidth: '640px', width: '94vw', padding: 0 }}
    >
      <form onSubmit={handleApply} style={{ display: 'flex', flexDirection: 'column', maxHeight: '86vh' }}>
        <div
          className="modal-header"
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            background: '#ffffff',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h2
              id="field-text-editor-title"
              className="modal-title"
              style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}
            >
              {target.label}
            </h2>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {target.subtitle ? `${target.subtitle} · ` : ''}
              <span className="tabular-nums">{draft.length}</span> characters ·{' '}
              <span className="tabular-nums">{wordCount}</span> words
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close full text editor"
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto' }}>
          {/* Quick Manage Toolbar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleSplitBullets}
              disabled={!draft.trim()}
              style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #e2e8f0', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              title="Split clauses separated by ; or | onto separate lines for easier editing"
            >
              <ListTree size={12} aria-hidden="true" />
              <span>Split Clauses</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleJoinLines}
              disabled={!draft.trim()}
              style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #e2e8f0', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              title="Combine lines into a single compact line separated by semicolons"
            >
              <Minimize2 size={12} aria-hidden="true" />
              <span>Join Lines</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleCleanSpaces}
              disabled={!draft.trim()}
              style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #e2e8f0', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              title="Remove extra spaces and empty lines"
            >
              <Sparkles size={12} aria-hidden="true" />
              <span>Clean Spaces</span>
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => void handleCopy()}
              disabled={!draft}
              style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #e2e8f0', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              {copied ? <Check size={12} color="#059669" aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
              {undoSnapshot !== null && !draft ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleUndoClear}
                  style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#065f46', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>Undo Clear</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleClearText}
                  disabled={!draft}
                  style={{ fontSize: '11px', padding: '4px 9px', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '7px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Eraser size={12} aria-hidden="true" />
                  <span>Clear Text</span>
                </button>
              )}
            </div>
          </div>

          <label htmlFor="expanded-field-textarea" className="visually-hidden">
            Full text for {target.label}
          </label>
          <textarea
            ref={textareaRef}
            id="expanded-field-textarea"
            className="form-textarea"
            rows={9}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                target.onApply(draft);
                onClose();
              }
            }}
            placeholder={target.placeholder || `Enter ${target.label}...`}
            style={{
              fontSize: '13px',
              lineHeight: 1.55,
              resize: 'vertical',
              minHeight: '190px',
            }}
          />
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Tip: Press <code>Ctrl+Enter</code> to save and close quickly, or <code>Esc</code> to cancel.
          </div>
        </div>

        <div
          className="modal-footer"
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            {target.onDeleteRow && (
              confirmRowDelete ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    target.onDeleteRow?.();
                    onClose();
                  }}
                  style={{ fontSize: '12px', color: '#ffffff', background: '#dc2626', borderRadius: '8px', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Confirm Delete {target.deleteRowLabel || 'Row'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmRowDelete(true)}
                  style={{ fontSize: '12px', color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Delete {target.deleteRowLabel || 'Row'}</span>
                </button>
              )
            )}
          </div>
          <button type="submit" className="btn-lime">
            Apply Changes
          </button>
        </div>
      </form>
    </NativeModalDialog>
  );
};
