import React, { useId, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Upload,
} from 'lucide-react';
import { FileUploadDropzone } from './FileUploadDropzone';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { AiSettingsStatusDto } from '../services/authClient';

export const DEFAULT_AI_ACCEPT =
  '.pdf,.xlsx,.xls,.ods,.csv,.tsv,.txt,.docx,.doc,.json,.html,.xml,.eml,.png,.jpg,.jpeg,.webp';

export interface AiDiagnosticsSummary {
  sourceFormat: string;
  sourceFileName: string;
  extractionEngine?: 'openrouter' | 'fallback';
  aiModelUsed?: string;
  routingCategory?: string;
  customerMatchedId?: string;
  extractedFieldsCount: number;
  lineItemsCount: number;
  missingFields: string[];
  understandingTitle?: string;
  understandingText?: string;
  clarificationsTitle?: string;
  clarificationQuestions?: string[];
  aiNotice?: string;
}

export interface AiSamplePreset {
  label: string;
  buttonLabel?: string;
  text: string;
}

export const AiStatusBadge: React.FC<{
  aiStatus: AiSettingsStatusDto | null;
  tone?: 'emerald' | 'porcelain';
}> = ({ aiStatus, tone = 'emerald' }) => {
  if (!aiStatus) return null;
  const active = aiStatus.configured && aiStatus.autoExtractEnabled;
  const isPorcelain = tone === 'porcelain';
  return (
    <span
      style={{
        fontSize: '10.5px',
        fontWeight: 700,
        padding: '2px 9px',
        borderRadius: '9999px',
        background: active ? '#ecfdf5' : isPorcelain ? '#fff4ec' : '#fef3c7',
        color: active ? '#166534' : isPorcelain ? '#9a3412' : '#92400e',
        border: active
          ? '1px solid #a7f3d0'
          : isPorcelain
            ? '1px solid rgba(253, 103, 2, 0.28)'
            : '1px solid #fde68a',
      }}
    >
      {active
        ? aiStatus.routingMode === 'auto_by_file'
          ? 'Auto AI Reader'
          : `AI: ${aiStatus.selectedModel}`
        : 'Built-in Parser'}
    </span>
  );
};

interface AiDocumentIntakePanelProps {
  fileStepTitle: string;
  dropzoneTitle: string;
  dropzoneDescription?: string;
  pasteStepTitle: string;
  pastePlaceholder: string;
  extractButtonLabel?: string;
  accept?: string;
  attachedFile: AttachedFileMeta | null;
  onFileSelected: (meta: AttachedFileMeta) => void;
  onClearFile: () => void;
  rawPasteText: string;
  onPasteTextChange: (val: string) => void;
  onExtractText: (text: string, sampleFileName?: string) => void;
  samples?: AiSamplePreset[];
  extracting: boolean;
  extractStatusMsg: string;
  progressAriaLabel: string;
  diagnostics?: AiDiagnosticsSummary | null;
  errorMessage?: string | null;
  clearedNotice?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  collapsedButtonLabel?: string;
  collapsedSubLabel?: string;
  mode?: 'split' | 'compact-tabs';
  fileTabLabel?: string;
  pasteTabLabel?: string;
  accentTone?: 'emerald' | 'porcelain';
}

export const AiDocumentIntakePanel: React.FC<AiDocumentIntakePanelProps> = ({
  fileStepTitle,
  dropzoneTitle,
  dropzoneDescription = 'Supports PDF, Excel (.xlsx/.xls), Word (.docx/.doc), CSV, TXT, JSON, HTML, PNG/JPG up to 25MB',
  pasteStepTitle,
  pastePlaceholder,
  extractButtonLabel = 'Extract Details from Text',
  accept = DEFAULT_AI_ACCEPT,
  attachedFile,
  onFileSelected,
  onClearFile,
  rawPasteText,
  onPasteTextChange,
  onExtractText,
  samples = [],
  extracting,
  extractStatusMsg,
  progressAriaLabel,
  diagnostics,
  errorMessage,
  clearedNotice,
  collapsible = false,
  defaultCollapsed = false,
  collapsedButtonLabel = 'Auto-Fill from Document / Email / WhatsApp with OpenRouter AI',
  collapsedSubLabel = 'Drop PDF, Excel, Word, Image or paste text',
  mode = 'split',
  fileTabLabel = 'Upload PO File',
  pasteTabLabel = 'Paste Email / WhatsApp',
  accentTone = 'emerald',
}) => {
  const uid = useId();
  const pasteTextareaId = `ai-paste-${uid}`;
  const panelContentId = `ai-intake-body-${uid}`;
  const fileTabId = `ai-tab-file-${uid}`;
  const pasteTabId = `ai-tab-paste-${uid}`;
  const filePanelId = `ai-panel-file-${uid}`;
  const pastePanelId = `ai-panel-paste-${uid}`;
  const progressId = `ai-progress-${uid}`;
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [activeTab, setActiveTab] = useState<'file' | 'paste'>('file');

  const isPorcelain = accentTone === 'porcelain';
  const missingSet = new Set(diagnostics?.missingFields || []);
  const showBody = !collapsible || expanded || extracting || Boolean(diagnostics) || Boolean(attachedFile);

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const next =
        e.key === 'Home'
          ? 'file'
          : e.key === 'End'
            ? 'paste'
            : activeTab === 'file'
              ? 'paste'
              : 'file';
      setActiveTab(next);
      const targetId = next === 'file' ? fileTabId : pasteTabId;
      document.getElementById(targetId)?.focus();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {collapsible && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '10px 14px',
            borderRadius: '11px',
            background: isPorcelain ? '#fff4ec' : '#f0fdf4',
            border: isPorcelain ? '1px solid rgba(253, 103, 2, 0.25)' : '1px solid #bbf7d0',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <Sparkles size={16} color={isPorcelain ? '#c2410c' : '#059669'} aria-hidden="true" />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: isPorcelain ? '#5e2004' : '#065f46' }}>
                {collapsedButtonLabel}
              </div>
              <div style={{ fontSize: '11px', color: isPorcelain ? '#9a3412' : '#047857' }}>{collapsedSubLabel}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            aria-expanded={showBody}
            aria-controls={panelContentId}
            onClick={() => setExpanded((prev) => !prev)}
            style={{
              fontSize: '11.5px',
              padding: '5px 12px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <span>{showBody ? 'Hide Auto-Fill' : 'Open Auto-Fill'}</span>
            {showBody ? (
              <ChevronUp size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      {showBody && mode === 'compact-tabs' && (
        <div id={panelContentId} className="po-intake-shell">
          <div className="po-intake-topbar">
            <div role="tablist" aria-label="Choose how to provide PO" className="po-intake-tabs">
              <button
                id={fileTabId}
                type="button"
                role="tab"
                className="po-intake-tab"
                aria-selected={activeTab === 'file'}
                aria-controls={filePanelId}
                tabIndex={activeTab === 'file' ? 0 : -1}
                onClick={() => setActiveTab('file')}
                onKeyDown={handleTabKeyDown}
              >
                <Upload size={13} aria-hidden="true" />
                <span>{fileTabLabel}</span>
              </button>
              <button
                id={pasteTabId}
                type="button"
                role="tab"
                className="po-intake-tab"
                aria-selected={activeTab === 'paste'}
                aria-controls={pastePanelId}
                tabIndex={activeTab === 'paste' ? 0 : -1}
                onClick={() => setActiveTab('paste')}
                onKeyDown={handleTabKeyDown}
              >
                <Sparkles size={13} aria-hidden="true" />
                <span>{pasteTabLabel}</span>
              </button>
            </div>

            {samples.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#6f5243' }}>Quick demo:</span>
                {samples.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="btn-ghost"
                    disabled={extracting}
                    title={s.label}
                    style={{
                      fontSize: '11px',
                      padding: '3px 10px',
                      border: '1px solid rgba(94, 32, 4, 0.16)',
                      borderRadius: '9999px',
                    }}
                    onClick={() => {
                      setActiveTab('paste');
                      onPasteTextChange(s.text);
                      onExtractText(s.text, `Sample_${idx + 1}.txt`);
                    }}
                  >
                    {s.buttonLabel || `Try Sample ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeTab === 'file' ? (
            <div id={filePanelId} role="tabpanel" aria-labelledby={fileTabId}>
              <FileUploadDropzone
                compact
                value={attachedFile}
                onFileSelected={onFileSelected}
                onClear={onClearFile}
                title={dropzoneTitle}
                description={dropzoneDescription}
                accept={accept}
                disabled={extracting}
              />
            </div>
          ) : (
            <div
              id={pastePanelId}
              role="tabpanel"
              aria-labelledby={pasteTabId}
              style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <label htmlFor={pasteTextareaId} className="po-field-label">
                {pasteStepTitle}
              </label>
              <textarea
                id={pasteTextareaId}
                className="form-textarea rfq-autofit-textarea"
                rows={3}
                value={rawPasteText}
                onChange={(e) => onPasteTextChange(e.target.value)}
                placeholder={pastePlaceholder}
                style={{ fontSize: '12px', resize: 'vertical' }}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#6f5243' }}>
                  Paste a PO email, WhatsApp message, or PDF text to fill boxes below.
                </span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onExtractText(rawPasteText)}
                  disabled={!rawPasteText.trim() || extracting}
                  style={{
                    fontSize: '11.5px',
                    padding: '6px 13px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  <span>{extracting ? 'Reading PO...' : extractButtonLabel}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {showBody && mode !== 'compact-tabs' && (
        <div
          id={panelContentId}
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '14px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#0f172a',
                marginBottom: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Upload size={14} color="#059669" aria-hidden="true" />
              <span>{fileStepTitle}</span>
            </div>
            <FileUploadDropzone
              value={attachedFile}
              onFileSelected={onFileSelected}
              onClear={onClearFile}
              title={dropzoneTitle}
              description={dropzoneDescription}
              accept={accept}
              disabled={extracting}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                flexWrap: 'wrap',
              }}
            >
              <label
                htmlFor={pasteTextareaId}
                style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}
              >
                {pasteStepTitle}
              </label>
              {samples.length > 0 && (
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {samples.map((s, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn-ghost"
                      disabled={extracting}
                      title={s.label}
                      style={{
                        fontSize: '10.5px',
                        padding: '2px 7px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '9999px',
                      }}
                      onClick={() => {
                        onPasteTextChange(s.text);
                        onExtractText(s.text, `Sample_${idx + 1}.txt`);
                      }}
                    >
                      {s.buttonLabel || `Try Sample ${idx + 1}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <textarea
              id={pasteTextareaId}
              className="form-textarea"
              rows={4}
              value={rawPasteText}
              onChange={(e) => onPasteTextChange(e.target.value)}
              placeholder={pastePlaceholder}
              style={{ fontSize: '11.5px', resize: 'vertical' }}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onExtractText(rawPasteText)}
              disabled={!rawPasteText.trim() || extracting}
              style={{
                alignSelf: 'flex-start',
                fontSize: '11.5px',
                padding: '5px 12px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{extracting ? 'Analyzing with AI...' : extractButtonLabel}</span>
            </button>
          </div>
        </div>
      )}

      {/* Native <progress> Status Indicator while analyzing */}
      {extracting && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '10px',
            background: isPorcelain ? '#fff4ec' : '#f0fdf4',
            border: isPorcelain ? '1px solid rgba(253, 103, 2, 0.25)' : '1px solid #bbf7d0',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '12px',
              fontWeight: 600,
              color: isPorcelain ? '#9a3412' : '#065f46',
            }}
          >
            <label htmlFor={progressId}>
              {extractStatusMsg || 'Reading PO document...'}
            </label>
            <span style={{ fontSize: '11px', color: isPorcelain ? '#c2410c' : '#047857' }}>Please wait</span>
          </div>
          <progress id={progressId} className="rfq-ai-progress" aria-label={progressAriaLabel} />
        </div>
      )}

      {/* Extraction Diagnostics & Deep Understanding Banner */}
      {diagnostics && !extracting && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: missingSet.size > 0 ? '#fffbeb' : '#ecfdf5',
            border: missingSet.size > 0 ? '1px solid #fde68a' : '1px solid #a7f3d0',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
            {missingSet.size > 0 ? (
              <AlertTriangle
                size={16}
                color="#d97706"
                aria-hidden="true"
                style={{ marginTop: '2px', flexShrink: 0 }}
              />
            ) : (
              <CheckCircle2
                size={16}
                color="#059669"
                aria-hidden="true"
                style={{ marginTop: '2px', flexShrink: 0 }}
              />
            )}
            <div style={{ fontSize: '12px', flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: '#0f172a',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexWrap: 'wrap',
                }}
              >
                <span>
                  Extracted ({diagnostics.sourceFormat}) from {diagnostics.sourceFileName}
                </span>
                <span
                  style={{
                    background:
                      diagnostics.extractionEngine === 'openrouter' ? '#dbeafe' : '#f1f5f9',
                    color: diagnostics.extractionEngine === 'openrouter' ? '#1e40af' : '#475569',
                    padding: '1px 7px',
                    borderRadius: '9999px',
                    fontSize: '10.5px',
                  }}
                >
                  {diagnostics.extractionEngine === 'openrouter'
                    ? `OpenRouter AI · ${diagnostics.aiModelUsed || 'gemma-4-31b-it:free'}`
                    : 'Built-in Parser'}
                </span>
                {diagnostics.routingCategory && (
                  <span
                    style={{
                      background: '#f3e8ff',
                      color: '#6b21a8',
                      padding: '1px 7px',
                      borderRadius: '9999px',
                      fontSize: '10.5px',
                    }}
                  >
                    {diagnostics.routingCategory}
                  </span>
                )}
                {diagnostics.customerMatchedId && (
                  <span
                    style={{
                      background: '#d1fae5',
                      color: '#065f46',
                      padding: '1px 7px',
                      borderRadius: '9999px',
                      fontSize: '10.5px',
                    }}
                  >
                    <Building2
                      size={10}
                      aria-hidden="true"
                      style={{ display: 'inline', marginRight: '3px' }}
                    />
                    Customer Master Auto-Filled
                  </span>
                )}
              </div>
              <div style={{ color: '#475569', marginTop: '2px' }}>
                {diagnostics.extractedFieldsCount} fields auto-organized ·{' '}
                {diagnostics.lineItemsCount} line item(s) detected.
                {missingSet.size > 0 && (
                  <strong style={{ color: '#b45309', marginLeft: '6px' }}>
                    Please review/complete: {diagnostics.missingFields.join(', ')}.
                  </strong>
                )}
              </div>
              {diagnostics.understandingText && (
                <div
                  style={{
                    marginTop: '6px',
                    padding: '7px 10px',
                    borderRadius: '8px',
                    background: 'rgba(255,255,255,0.85)',
                    border: '1px solid rgba(15,23,42,0.08)',
                    color: '#1e293b',
                    fontSize: '11.5px',
                    lineHeight: 1.45,
                  }}
                >
                  <strong>{diagnostics.understandingTitle || 'AI Understanding:'}</strong>{' '}
                  {diagnostics.understandingText}
                  {diagnostics.clarificationQuestions &&
                    diagnostics.clarificationQuestions.length > 0 && (
                      <div style={{ marginTop: '4px', color: '#475569' }}>
                        <strong>
                          {diagnostics.clarificationsTitle || 'Suggested Clarifications:'}
                        </strong>{' '}
                        {diagnostics.clarificationQuestions.join(' · ')}
                      </div>
                    )}
                </div>
              )}
              {diagnostics.aiNotice && (
                <div style={{ color: '#92400e', fontSize: '11px', marginTop: '4px' }}>
                  {diagnostics.aiNotice}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {errorMessage && !extracting && (
        <div
          role="alert"
          style={{
            marginTop: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>{errorMessage}</span>
        </div>
      )}

      {clearedNotice && !extracting && !diagnostics && (
        <div
          role="status"
          aria-live="polite"
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: '#f1f5f9',
            border: '1px solid #cbd5e1',
            color: '#334155',
            fontSize: '11.5px',
            fontWeight: 600,
          }}
        >
          {clearedNotice}
        </div>
      )}
    </div>
  );
};
