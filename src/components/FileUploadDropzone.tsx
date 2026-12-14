import React, { useRef, useState } from 'react';
import { UploadCloud, CheckCircle2, X, FileText, Image as ImageIcon, Layers, FileSpreadsheet, File } from 'lucide-react';
import { AttachedFileMeta, detectFileType, formatFileSize } from './FileAttachmentPicker';

export interface FileUploadDropzoneProps {
  value?: AttachedFileMeta | null;
  onChange?: (file: AttachedFileMeta | null) => void;
  onFileSelected?: (fileMeta: AttachedFileMeta) => void;
  onClear?: () => void;
  title?: string;
  description?: string;
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
  compact?: boolean;
  style?: React.CSSProperties;
}

export const FileUploadDropzone: React.FC<FileUploadDropzoneProps> = ({
  value,
  onChange,
  onFileSelected,
  onClear,
  title = 'Drag & drop technical document or CAD drawing here',
  description = 'Supports PDF, DWG, DXF, PNG, JPG, STEP, XLSX up to 25MB',
  accept = '.pdf,.dwg,.dxf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.doc,.docx,.step,.stp',
  maxSizeMB = 25,
  disabled = false,
  compact = false,
  style
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processFile = (file: File) => {
    setErrorMsg(null);
    if (file.size > maxSizeMB * 1024 * 1024) {
      setErrorMsg(`File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum allowed ${maxSizeMB}MB.`);
      return;
    }

    const type = detectFileType(file);
    const size = formatFileSize(file.size);

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const meta: AttachedFileMeta = {
        name: file.name,
        size,
        type,
        dataUrl,
        rawFile: file
      };
      onChange?.(meta);
      if (onFileSelected) {
        onFileSelected(meta);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    if (e.target) e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const renderIcon = (type: AttachedFileMeta['type']) => {
    switch (type) {
      case 'image':
        return <ImageIcon size={20} color="#0284c7" />;
      case 'pdf':
        return <FileText size={20} color="#e11d48" />;
      case 'cad':
        return <Layers size={20} color="#0d9488" />;
      case 'sheet':
        return <FileSpreadsheet size={20} color="#059669" />;
      default:
        return <File size={20} color="#64748b" />;
    }
  };

  return (
    <div style={{ width: '100%', ...style }}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {value ? (
        compact ? (
          /* Compact Attached File Card State */
          <div className="po-compact-file-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 220px' }}>
              <div className="po-compact-icon-wrap" aria-hidden="true">
                {renderIcon(value.type)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '12.5px',
                    fontWeight: 700,
                    color: '#2b1408',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '420px',
                  }}
                  title={value.name}
                >
                  {value.name}
                </div>
                <div style={{ fontSize: '11px', color: '#6f5243', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600 }}>{value.size}</span>
                  <span>•</span>
                  <span style={{ textTransform: 'uppercase' }}>{value.type}</span>
                  <span>•</span>
                  <span style={{ color: '#15803d', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <CheckCircle2 size={11} aria-hidden="true" /> Attached
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                className="btn-secondary"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                style={{ fontSize: '11px', padding: '5px 11px' }}
              >
                Replace File
              </button>
              <button
                type="button"
                className="po-row-delete-btn"
                disabled={disabled}
                aria-label="Remove attached file"
                title="Remove file"
                onClick={() => {
                  onChange?.(null);
                  onClear?.();
                }}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
        /* Attached File Card State */
        <div
          style={{
            background: '#ffffff',
            border: '1.5px solid #059669',
            borderRadius: '12px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            boxShadow: '0 2px 8px rgba(5, 150, 105, 0.08)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: value.type === 'image' ? '#f0f9ff' : value.type === 'pdf' ? '#fff1f2' : '#ecfdf5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {renderIcon(value.type)}
            </div>

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '340px'
                }}
                title={value.name}
              >
                {value.name}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontWeight: 600 }}>{value.size}</span>
                <span>•</span>
                <span style={{ textTransform: 'uppercase' }}>{value.type}</span>
                <span>•</span>
                <span style={{ color: '#059669', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                  <CheckCircle2 size={11} /> Ready to Attach
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
              style={{ fontSize: '11px', padding: '4px 10px' }}
              title="Replace file"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => {
                onChange?.(null);
                onClear?.();
              }}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#94a3b8',
                padding: '4px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Remove file"
            >
              <X size={15} />
            </button>
          </div>
        </div>
        )
      ) : compact ? (
        /* Compact Horizontal Upload Strip */
        <div
          className={`po-compact-dropzone${isDragging ? ' is-dragging' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}
        >
          <div className="po-compact-dropzone-lead">
            <div className="po-compact-icon-wrap" aria-hidden="true">
              <UploadCloud size={17} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#2b1408' }}>
                {isDragging ? 'Release to attach document' : title}
              </div>
              <div style={{ fontSize: '11px', color: '#6f5243', marginTop: '1px' }}>
                {description}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-secondary"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) fileInputRef.current?.click();
            }}
            style={{ fontSize: '11.5px', padding: '6px 13px', flexShrink: 0 }}
          >
            Browse File
          </button>
        </div>
      ) : (
        /* Empty Dropzone State */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          style={{
            border: isDragging ? '2px dashed #059669' : '1.5px dashed #cbd5e1',
            borderRadius: '12px',
            padding: '24px 20px',
            textAlign: 'center',
            backgroundColor: isDragging ? '#f0fdf4' : '#f8fafc',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px'
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              backgroundColor: isDragging ? '#dcfce7' : '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 5px rgba(0,0,0,0.03)'
            }}
          >
            <UploadCloud size={20} color={isDragging ? '#16a34a' : '#0284c7'} />
          </div>

          <div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b' }}>
              {isDragging ? 'Release to upload document' : title}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
              {description}
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary"
            style={{
              fontSize: '11px',
              padding: '4px 12px',
              borderRadius: '6px',
              marginTop: '4px',
              pointerEvents: 'none'
            }}
          >
            Browse from Computer
          </button>
        </div>
      )}

      {errorMsg && (
        <div style={{ fontSize: '11.5px', color: '#dc2626', marginTop: '6px', fontWeight: 500 }}>
          ⚠️ {errorMsg}
        </div>
      )}
    </div>
  );
};
