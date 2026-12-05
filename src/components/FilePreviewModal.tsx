import React, { useState, useEffect } from 'react';
import { X, Download, ZoomIn, ZoomOut, Maximize2, FileText, Image as ImageIcon, Layers, FileSpreadsheet, File, ExternalLink, User, Calendar } from 'lucide-react';

export interface FilePreviewData {
  name: string;
  size?: string;
  type?: 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other' | string;
  dataUrl?: string;
  uploadedBy?: string;
  uploadedAt?: string;
  contextTitle?: string;
}

export interface FilePreviewModalProps {
  file: FilePreviewData | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, onClose }) => {
  const [zoomLevel, setZoomLevel] = useState(1);

  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, onClose]);

  if (!file) return null;

  // Normalize file type
  const isImage = file.type === 'image' || (file.dataUrl && file.dataUrl.startsWith('data:image/')) || /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(file.name);
  const isPdf = file.type === 'pdf' || (file.dataUrl && file.dataUrl.startsWith('data:application/pdf')) || file.name.toLowerCase().endsWith('.pdf');
  const isCad = file.type === 'cad' || /\.(dwg|dxf|step|stp|iges|igs|stl)$/i.test(file.name);
  const isSheet = file.type === 'sheet' || /\.(xlsx|xls|csv)$/i.test(file.name);

  const handleDownload = () => {
    if (file.dataUrl) {
      const a = document.createElement('a');
      a.href = file.dataUrl;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      // Fallback synthetic download if dataUrl wasn't saved in older mock records
      const blob = new Blob([
        `Ligent Machines Document Reference\n` +
        `Filename: ${file.name}\n` +
        `Uploaded By: ${file.uploadedBy || 'System'}\n` +
        `Timestamp: ${file.uploadedAt || new Date().toLocaleString()}\n`
      ], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(8px)',
        zIndex: 100050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px'
      }}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: isImage ? '840px' : isPdf ? '900px' : '560px',
          maxHeight: '90vh',
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(255, 255, 255, 0.1)'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: isImage ? '#e0f2fe' : isPdf ? '#ffe4e6' : '#f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {isImage ? (
                <ImageIcon size={18} color="#0284c7" />
              ) : isPdf ? (
                <FileText size={18} color="#e11d48" />
              ) : isCad ? (
                <Layers size={18} color="#0d9488" />
              ) : isSheet ? (
                <FileSpreadsheet size={18} color="#059669" />
              ) : (
                <File size={18} color="#64748b" />
              )}
            </div>

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 700,
                  color: '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '420px'
                }}
                title={file.name}
              >
                {file.name}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>{file.size || 'Attached File'}</span>
                {file.contextTitle && (
                  <>
                    <span>•</span>
                    <span style={{ color: '#0369a1', fontWeight: 500 }}>{file.contextTitle}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Image zoom controls */}
            {isImage && (
              <div style={{ display: 'flex', alignItems: 'center', background: '#ffffff', borderRadius: '8px', border: '1px solid #cbd5e1', padding: '2px' }}>
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.25))}
                  style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', color: '#475569' }}
                  title="Zoom Out"
                >
                  <ZoomOut size={14} />
                </button>
                <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#334155', minWidth: '36px', textAlign: 'center' }}>
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.25))}
                  style={{ background: 'none', border: 'none', padding: '4px 8px', cursor: 'pointer', color: '#475569' }}
                  title="Zoom In"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  style={{ background: 'none', border: 'none', padding: '4px 6px', cursor: 'pointer', color: '#64748b' }}
                  title="Reset Zoom"
                >
                  <Maximize2 size={12} />
                </button>
              </div>
            )}

            {/* Direct Download Button */}
            <button
              type="button"
              className="btn-lime"
              onClick={handleDownload}
              style={{
                fontSize: '11.5px',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 700
              }}
            >
              <Download size={13} />
              <span>Download</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                padding: '4px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: isImage ? '#0f172a' : '#f8fafc',
            minHeight: '260px',
            maxHeight: '68vh',
            padding: isImage ? '20px' : '28px'
          }}
        >
          {isImage ? (
            file.dataUrl ? (
              <img
                src={file.dataUrl}
                alt={file.name}
                style={{
                  maxWidth: '100%',
                  maxHeight: '62vh',
                  objectFit: 'contain',
                  transform: `scale(${zoomLevel})`,
                  transition: 'transform 0.15s ease',
                  borderRadius: '6px',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.5)'
                }}
              />
            ) : (
              <div style={{ color: '#cbd5e1', textAlign: 'center', padding: '40px' }}>
                <ImageIcon size={48} style={{ opacity: 0.5, marginBottom: '8px' }} />
                <div style={{ fontSize: '13px' }}>Image preview available upon upload</div>
              </div>
            )
          ) : isPdf && file.dataUrl ? (
            <iframe
              src={file.dataUrl}
              title={file.name}
              style={{
                width: '100%',
                height: '60vh',
                border: 'none',
                borderRadius: '8px',
                background: '#ffffff'
              }}
            />
          ) : (
            /* Technical Document Card Preview (CAD, Spreadsheets, Reports) */
            <div
              style={{
                width: '100%',
                maxWidth: '460px',
                backgroundColor: '#ffffff',
                border: '1.5px solid #e2e8f0',
                borderRadius: '14px',
                padding: '24px',
                textAlign: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '14px',
                  backgroundColor: isPdf ? '#ffe4e6' : isCad ? '#ccfbf1' : isSheet ? '#dcfce7' : '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 16px'
                }}
              >
                {isPdf ? (
                  <FileText size={28} color="#e11d48" />
                ) : isCad ? (
                  <Layers size={28} color="#0d9488" />
                ) : isSheet ? (
                  <FileSpreadsheet size={28} color="#059669" />
                ) : (
                  <File size={28} color="#475569" />
                )}
              </div>

              <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', margin: '0 0 6px' }}>
                {file.name}
              </h4>

              <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '18px' }}>
                {isCad
                  ? 'CAD Engineering Drawing / 3D Model Specification'
                  : isSheet
                  ? 'Industrial Data Spreadsheet / Material BOM'
                  : isPdf
                  ? 'Certified Testing / Inspection Document'
                  : 'Verified Engineering Attachment'}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '10px',
                  textAlign: 'left',
                  background: '#f8fafc',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  marginBottom: '20px',
                  fontSize: '11.5px'
                }}
              >
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>File Size</span>
                  <strong style={{ color: '#0f172a' }}>{file.size || 'Standard Attachment'}</strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block' }}>Format</span>
                  <strong style={{ color: '#0f172a' }}>{file.name.split('.').pop()?.toUpperCase() || 'FILE'}</strong>
                </div>
                {file.uploadedBy && (
                  <div>
                    <span style={{ color: '#94a3b8', display: 'block' }}>Uploaded By</span>
                    <strong style={{ color: '#0f172a' }}>{file.uploadedBy}</strong>
                  </div>
                )}
                {file.uploadedAt && (
                  <div>
                    <span style={{ color: '#94a3b8', display: 'block' }}>Timestamp</span>
                    <strong style={{ color: '#0f172a' }}>{file.uploadedAt}</strong>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn-lime"
                onClick={handleDownload}
                style={{
                  width: '100%',
                  padding: '10px',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <Download size={14} />
                <span>Download {file.name}</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Meta Bar */}
        {(file.uploadedBy || file.uploadedAt) && (
          <div
            style={{
              padding: '10px 20px',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              color: '#64748b'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {file.uploadedBy && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <User size={11} color="#94a3b8" />
                  <span>Uploaded by: <strong style={{ color: '#334155' }}>{file.uploadedBy}</strong></span>
                </span>
              )}
              {file.uploadedAt && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Calendar size={11} color="#94a3b8" />
                  <span>{file.uploadedAt}</span>
                </span>
              )}
            </div>

            <div style={{ color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span>✓ Verified Audit Asset</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
