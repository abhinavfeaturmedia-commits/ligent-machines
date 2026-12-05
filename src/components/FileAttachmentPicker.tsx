import React, { useRef, useState } from 'react';
import { Paperclip, Camera, X, FileText, Image as ImageIcon, FileSpreadsheet, Layers, File, CheckCircle2 } from 'lucide-react';

export interface AttachedFileMeta {
  name: string;
  size: string;
  type: 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other';
  dataUrl?: string;
  rawFile?: File;
}

export interface FileAttachmentPickerProps {
  value?: AttachedFileMeta | null;
  onChange: (file: AttachedFileMeta | null) => void;
  placeholder?: string;
  accept?: string;
  allowCamera?: boolean;
  compact?: boolean;
  disabled?: boolean;
  style?: React.CSSProperties;
}

export function detectFileType(file: File | { name: string; type?: string }): 'image' | 'pdf' | 'cad' | 'sheet' | 'doc' | 'other' {
  const name = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|svg|bmp)$/i.test(name)) {
    return 'image';
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf';
  }
  if (/\.(dwg|dxf|step|stp|iges|igs|stl|cad)$/i.test(name)) {
    return 'cad';
  }
  if (/\.(xlsx|xls|csv)$/i.test(name) || mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) {
    return 'sheet';
  }
  if (/\.(docx|doc|rtf|txt)$/i.test(name)) {
    return 'doc';
  }
  return 'other';
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 KB';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export const FileAttachmentPicker: React.FC<FileAttachmentPickerProps> = ({
  value,
  onChange,
  placeholder = 'Attach photo or document (PDF, CAD, Image)...',
  accept = 'image/*,.pdf,.dwg,.dxf,.xlsx,.xls,.csv,.doc,.docx,.step,.stp,.txt',
  allowCamera = true,
  compact = true,
  disabled = false,
  style
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const processFile = (file: File) => {
    const type = detectFileType(file);
    const size = formatFileSize(file.size);

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      onChange({
        name: file.name,
        size,
        type,
        dataUrl,
        rawFile: file
      });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    // Reset so selecting the same file again triggers change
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

  const renderIcon = (type: AttachedFileMeta['type'], size = 14) => {
    switch (type) {
      case 'image':
        return <ImageIcon size={size} color="#0284c7" />;
      case 'pdf':
        return <FileText size={size} color="#e11d48" />;
      case 'cad':
        return <Layers size={size} color="#0d9488" />;
      case 'sheet':
        return <FileSpreadsheet size={size} color="#059669" />;
      default:
        return <File size={size} color="#64748b" />;
    }
  };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        position: 'relative',
        ...style
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden standard file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {/* Hidden camera capture input */}
      {allowCamera && (
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          style={{ display: 'none' }}
          disabled={disabled}
        />
      )}

      {value ? (
        /* Attached File Pill / Chip */
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: value.type === 'image' ? '#f0f9ff' : value.type === 'pdf' ? '#fff1f2' : '#f8fafc',
            border: `1px solid ${value.type === 'image' ? '#bae6fd' : value.type === 'pdf' ? '#fecdd3' : '#cbd5e1'}`,
            borderRadius: '8px',
            padding: compact ? '4px 10px' : '6px 12px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            maxWidth: '100%',
            transition: 'all 0.15s ease'
          }}
        >
          {/* Thumbnail preview if image, otherwise type icon */}
          {value.type === 'image' && value.dataUrl ? (
            <img
              src={value.dataUrl}
              alt="Preview"
              style={{
                width: compact ? '20px' : '28px',
                height: compact ? '20px' : '28px',
                objectFit: 'cover',
                borderRadius: '4px',
                border: '1px solid #cbd5e1'
              }}
            />
          ) : (
            renderIcon(value.type, compact ? 14 : 16)
          )}

          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span
              style={{
                fontSize: compact ? '11.5px' : '12.5px',
                fontWeight: 600,
                color: '#0f172a',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: compact ? '220px' : '320px'
              }}
              title={value.name}
            >
              {value.name}
            </span>
            <span style={{ fontSize: '10px', color: '#64748b' }}>
              {value.size} • {value.type.toUpperCase()}
            </span>
          </div>

          <CheckCircle2 size={13} color="#059669" style={{ flexShrink: 0, marginLeft: '2px' }} />

          {/* Remove Attached File Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange(null);
            }}
            disabled={disabled}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: disabled ? 'not-allowed' : 'pointer',
              color: '#94a3b8',
              padding: '2px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: '4px',
              transition: 'color 0.15s'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = '#ef4444')}
            onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
            title="Remove attachment"
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        /* Empty / Idle State */
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: isDragging ? '#f0fdf4' : '#ffffff',
            border: isDragging ? '1.5px dashed #16a34a' : '1px solid #cbd5e1',
            borderRadius: '8px',
            padding: compact ? '4px 10px' : '6px 12px',
            transition: 'all 0.15s ease',
            cursor: disabled ? 'not-allowed' : 'pointer'
          }}
          onClick={() => !disabled && fileInputRef.current?.click()}
          title={placeholder}
        >
          <Paperclip size={13} color={isDragging ? '#16a34a' : '#64748b'} />

          <span
            style={{
              fontSize: compact ? '11.5px' : '12px',
              color: isDragging ? '#15803d' : '#64748b',
              fontWeight: 500,
              userSelect: 'none'
            }}
          >
            {isDragging ? 'Drop file here...' : placeholder}
          </span>

          {/* Optional Direct Camera Capture Trigger */}
          {allowCamera && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!disabled) cameraInputRef.current?.click();
              }}
              disabled={disabled}
              style={{
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                borderRadius: '5px',
                padding: '2px 6px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                cursor: disabled ? 'not-allowed' : 'pointer',
                color: '#475569',
                fontSize: '10.5px',
                fontWeight: 600,
                marginLeft: '6px'
              }}
              title="Capture photo with camera"
            >
              <Camera size={11} color="#0284c7" />
              <span>Camera</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
