import React from 'react';
import { Download, Eye, FolderOpen, Plus, X } from 'lucide-react';
import { EngineeringDocument } from '../../types';
import { AttachedFileMeta, detectFileType } from '../FileAttachmentPicker';
import { FileUploadDropzone } from '../FileUploadDropzone';
import { FilePreviewData } from '../FilePreviewModal';
import { formatShortDate } from './helpers';

export interface DocumentsTabProps {
  projectCode: string;
  documents: EngineeringDocument[];
  isUploadingDoc: boolean;
  setIsUploadingDoc: (v: boolean) => void;
  docTitle: string;
  setDocTitle: (v: string) => void;
  docCategory: EngineeringDocument['category'];
  setDocCategory: (v: EngineeringDocument['category']) => void;
  docRevision: string;
  setDocRevision: (v: string) => void;
  attachedVaultFile: AttachedFileMeta | null;
  setAttachedVaultFile: (v: AttachedFileMeta | null) => void;
  onAddDocument: (e: React.FormEvent) => void;
  onDownloadDoc: (doc: EngineeringDocument) => void;
  onPreviewFile: (data: FilePreviewData) => void;
}

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
  projectCode,
  documents,
  isUploadingDoc,
  setIsUploadingDoc,
  docTitle,
  setDocTitle,
  docCategory,
  setDocCategory,
  docRevision,
  setDocRevision,
  attachedVaultFile,
  setAttachedVaultFile,
  onAddDocument,
  onDownloadDoc,
  onPreviewFile
}) => {
  return (
    <div className="pdm-stack">
      <div className="pdm-section-head">
        <div>
          <h2 className="pdm-section-title">
            <FolderOpen size={16} color="#c2410c" aria-hidden="true" />
            <span>Engineering Vault &amp; Certifications ({documents.length})</span>
          </h2>
          <p className="pdm-section-sub">
            CAD drawings (.dwg), Mill Test Certificates (EN 10204 3.1), NDT radiography, and FAT certificates
          </p>
        </div>

        <button
          type="button"
          className="btn-lime pdm-btn-compact"
          onClick={() => setIsUploadingDoc(true)}
        >
          <Plus size={13} aria-hidden="true" />
          <span>Attach Document</span>
        </button>
      </div>

      {isUploadingDoc && (
        <form className="pdm-section" onSubmit={onAddDocument}>
          <div className="pdm-section-head">
            <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
              Register Document for {projectCode}
            </span>
            <button
              type="button"
              className="modal-close-btn"
              aria-label="Cancel document upload"
              onClick={() => {
                setIsUploadingDoc(false);
                setAttachedVaultFile(null);
              }}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <FileUploadDropzone
            value={attachedVaultFile}
            onChange={setAttachedVaultFile}
            onFileSelected={meta => {
              if (!docTitle.trim()) {
                const cleanName = meta.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
                setDocTitle(cleanName);
              }
              if (meta.type === 'cad') setDocCategory('CAD Drawing');
              else if (meta.name.toLowerCase().includes('mtc') || meta.name.toLowerCase().includes('mill'))
                setDocCategory('Mill Test Certificate');
              else if (meta.name.toLowerCase().includes('ndt') || meta.name.toLowerCase().includes('xray'))
                setDocCategory('NDT Report');
              else if (meta.name.toLowerCase().includes('fat')) setDocCategory('FAT Certificate');
            }}
            title="Drag & drop CAD drawing, test certificate or inspection report here"
          />

          <div className="pdm-form-grid">
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="pdm-doc-title" className="form-label">
                Document Title *
              </label>
              <input
                id="pdm-doc-title"
                type="text"
                className="form-input"
                placeholder="e.g. Ultrasonic NDT Radiography Report"
                value={docTitle}
                onChange={e => setDocTitle(e.target.value)}
                required={!attachedVaultFile}
              />
            </div>

            <div className="form-group">
              <label htmlFor="pdm-doc-cat" className="form-label">
                Category
              </label>
              <select
                id="pdm-doc-cat"
                className="form-select"
                value={docCategory}
                onChange={e => setDocCategory(e.target.value as EngineeringDocument['category'])}
              >
                <option value="CAD Drawing">CAD Drawing (.dwg/.dxf)</option>
                <option value="Mill Test Certificate">Mill Test Certificate (MTC)</option>
                <option value="NDT Report">NDT Radiography Report</option>
                <option value="FAT Certificate">FAT Inspection Sign-off</option>
                <option value="Customer Acceptance">Customer Acceptance</option>
                <option value="Inspection & Site Proof">Inspection &amp; Site Proof</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="pdm-doc-rev" className="form-label">
                Revision
              </label>
              <input
                id="pdm-doc-rev"
                type="text"
                className="form-input"
                placeholder="Rev A / Certified"
                value={docRevision}
                onChange={e => setDocRevision(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={() => {
                setIsUploadingDoc(false);
                setAttachedVaultFile(null);
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn-lime pdm-btn-compact">
              Save to Vault
            </button>
          </div>
        </form>
      )}

      {documents.length === 0 ? (
        <div className="pdm-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
          <FolderOpen size={20} color="#c2410c" aria-hidden="true" />
          <span>No documents attached yet. Click <strong>Attach Document</strong> above to upload CAD drawings, MTCs, or FAT reports.</span>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
          {documents.map(doc => (
            <article key={doc.id} className="pdm-kpi-card" style={{ gap: '10px' }}>
              <div className="pdm-kpi-head">
                <span className="pdm-code-chip">{doc.docCode}</span>
                <span className="status-pill neutral">{doc.category}</span>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    onPreviewFile({
                      name: doc.title,
                      size: doc.fileSize,
                      type: doc.fileType || detectFileType({ name: doc.title }),
                      dataUrl: doc.fileData,
                      uploadedBy: doc.uploadedBy,
                      uploadedAt: doc.date,
                      contextTitle: `${doc.category} (${doc.revision})`
                    })
                  }
                  style={{
                    textAlign: 'left',
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: 'var(--color-primary-dark)',
                    lineHeight: 1.35
                  }}
                >
                  {doc.title}
                </button>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                  {doc.revision} · {doc.fileSize}
                </div>
              </div>

              <div className="pdm-kpi-foot" style={{ paddingTop: '8px', borderTop: '1px solid rgba(94, 32, 4, 0.08)' }}>
                <span>Uploaded {formatShortDate(doc.date, true)}</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="btn-secondary pdm-btn-compact"
                    onClick={() =>
                      onPreviewFile({
                        name: doc.title,
                        size: doc.fileSize,
                        type: doc.fileType || detectFileType({ name: doc.title }),
                        dataUrl: doc.fileData,
                        uploadedBy: doc.uploadedBy,
                        uploadedAt: doc.date,
                        contextTitle: `${doc.category} (${doc.revision})`
                      })
                    }
                  >
                    <Eye size={11} aria-hidden="true" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary pdm-btn-compact"
                    onClick={() => onDownloadDoc(doc)}
                  >
                    <Download size={11} aria-hidden="true" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
