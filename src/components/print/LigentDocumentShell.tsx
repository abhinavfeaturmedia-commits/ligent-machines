import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, Download } from 'lucide-react';
import { NativeModalDialog } from '../project-detail/NativeModalDialog';
import { SystemSettings } from '../../types';
import { resolveGstStateInfo } from '../../utils/documentFormatting';

interface LigentDocumentShellProps {
  settings: SystemSettings;
  documentTitle: string;
  topLeftLabel?: string;
  topCenterLegal?: string;
  topRightBadge?: string;
  bottomFootnote?: string;
  children: React.ReactNode;
}

export const LigentDocumentShell: React.FC<LigentDocumentShellProps> = ({
  settings,
  documentTitle,
  topLeftLabel,
  topCenterLegal,
  topRightBadge,
  bottomFootnote,
  children
}) => {
  const sellerState = resolveGstStateInfo(
    settings.companyGstin,
    settings.stateCode,
    settings.stateName,
    '27'
  );

  return (
    <div className="ligent-doc-page">
      {(topLeftLabel || topCenterLegal || topRightBadge) && (
        <div className="ligent-doc-topbar">
          <div className="ligent-doc-topbar-left">{topLeftLabel || ''}</div>
          <div className="ligent-doc-topbar-center">{topCenterLegal || ''}</div>
          {topRightBadge ? (
            <div className="ligent-doc-topbar-badge">{topRightBadge}</div>
          ) : (
            <div />
          )}
        </div>
      )}

      <div className="ligent-doc-frame">
        <div className="ligent-doc-brand-bar" />

        {/* Branded Company Letterhead */}
        <div className="ligent-doc-header">
          <div className="ligent-doc-logo-wrap">
            <img
              src="/website_images/ligent-logo-full.png"
              alt={settings.companyName || 'LIGENT MACHINES Pvt. Ltd.'}
              className="ligent-doc-logo-img"
            />
          </div>

          <div className="ligent-doc-company-info">
            <div className="ligent-doc-company-name">
              {settings.companyName || 'LIGENT MACHINES Pvt. Ltd.'}
            </div>
            <div className="ligent-doc-company-tagline">
              Heavy Machine Foundations • CNC Modernization • Precision Fabrication
            </div>
            <div className="ligent-doc-company-address">
              {settings.companyAddress}
            </div>
            <div className="ligent-doc-company-contact">
              Ph. No. {settings.companyPhone} &nbsp;|&nbsp; Email: {settings.companyEmail}
            </div>
          </div>
        </div>

        {/* Statutory Tax Bar */}
        <div className="ligent-doc-statutory-bar">
          <div>
            <strong>GSTIN :</strong> {settings.companyGstin}
          </div>
          <div>
            <strong>W.E.F.</strong> {settings.gstWefDate || '01/07/2017'}
          </div>
          <div>
            <strong>State Code :</strong> {sellerState.label}
          </div>
          <div>
            <strong>PAN No. :</strong> {settings.companyPan}
          </div>
        </div>

        {/* Document Type Title Banner */}
        <div className="ligent-doc-title-banner">{documentTitle}</div>

        {/* Document Specific Body */}
        {children}
      </div>

      {bottomFootnote && <div className="ligent-doc-bottom-note">{bottomFootnote}</div>}
    </div>
  );
};

export const LigentBankDetailsBlock: React.FC<{ settings: SystemSettings }> = ({ settings }) => (
  <div style={{ lineHeight: 1.45, color: '#2c1003' }}>
    <div style={{ fontWeight: 800, color: '#5e2004', marginBottom: '2px', fontSize: '10.2px' }}>
      Bank Details :
    </div>
    <div>
      Bank Name : <strong>{settings.bankName || 'HDFC Bank'}</strong>
    </div>
    <div>
      Account Name : <strong>{settings.bankAccountName || settings.companyName}</strong>
    </div>
    <div>
      Branch : {settings.bankBranch || 'Dehu-Alandi Road, Chikhali.'}
    </div>
    <div>
      A/c No : <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{settings.bankAccountNumber || '99999999036999'}</strong>{' '}
      {settings.bankAccountType || 'CURRENT'}
    </div>
    <div>
      IFSC/Neft Code : <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{settings.bankIfsc || 'HDFC0007692'}</strong>
    </div>
  </div>
);

async function fetchLogoAsDataUri(): Promise<string> {
  try {
    const res = await fetch('/website_images/ligent-logo-full.png');
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

export async function downloadStyledDocumentHtml(
  docNode: HTMLElement | null,
  fileNameBase: string,
  title: string
): Promise<boolean> {
  if (!docNode) return false;
  const clone = docNode.cloneNode(true) as HTMLElement;
  const logoDataUri = await fetchLogoAsDataUri();
  if (logoDataUri) {
    clone.querySelectorAll('img').forEach((img) => {
      const src = img.getAttribute('src') || '';
      if (src.includes('ligent-logo-full')) {
        img.setAttribute('src', logoDataUri);
      }
    });
  }

  let cssText = '';
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = Array.from(sheet.cssRules || []);
      const joined = rules.map((r) => r.cssText).join('\n');
      if (joined.includes('ligent-doc-page') || joined.includes('ligent-doc-frame')) {
        cssText += joined + '\n';
      }
    } catch {
      // Cross-origin stylesheet guard
    }
  }

  const safeName = fileNameBase.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  body { margin: 0; padding: 20px; background: #f8f5f2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; }
  ${cssText}
  @media print { body { padding: 0; background: #fff; } }
</style>
</head>
<body>
  ${clone.outerHTML}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

interface LigentPrintDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  badgeText: string;
  documentCode: string;
  fileNameBase: string;
  printButtonLabel?: string;
  toolbarExtras?: React.ReactNode;
  children: React.ReactNode;
}

export const LigentPrintDialog: React.FC<LigentPrintDialogProps> = ({
  open,
  onClose,
  ariaLabelledBy,
  badgeText,
  documentCode,
  fileNameBase,
  printButtonLabel = 'Print / Save PDF',
  toolbarExtras,
  children
}) => {
  const previewContentRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    document.body.classList.add('ligent-print-active');
    return () => {
      document.body.classList.remove('ligent-print-active');
    };
  }, [open]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = async () => {
    setDownloading(true);
    try {
      const target = previewContentRef.current?.querySelector('.ligent-doc-page') as HTMLElement | null;
      await downloadStyledDocumentHtml(target, fileNameBase, `${badgeText} - ${documentCode}`);
    } finally {
      setDownloading(false);
    }
  };

  if (!open) return null;

  return (
    <>
      <NativeModalDialog
        open={open}
        onClose={onClose}
        ariaLabelledBy={ariaLabelledBy}
        className="modal-card"
        style={{
          maxWidth: '880px',
          width: '96vw',
          maxHeight: '94vh',
          padding: 0,
          overflow: 'hidden'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '94vh', overflow: 'hidden' }}>
        <div
          className="modal-header"
          style={{
            position: 'sticky',
            top: 0,
            background: '#ffffff',
            zIndex: 10,
            borderBottom: '1px solid rgba(94, 32, 4, 0.12)',
            padding: '12px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="status-pill completed">{badgeText}</span>
            <h2
              id={ariaLabelledBy}
              style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#2c1003', fontVariantNumeric: 'tabular-nums' }}
            >
              {documentCode}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {toolbarExtras}
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={handleDownloadHtml}
              disabled={downloading}
              title="Download standalone branded HTML file (can be attached to Email or WhatsApp)"
            >
              <Download size={14} />
              <span>{downloading ? 'Saving...' : 'Download File'}</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              style={{ padding: '6px 14px', fontSize: '12px' }}
              onClick={handlePrint}
            >
              <Printer size={14} />
              <span>{printButtonLabel}</span>
            </button>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Close document preview"
            >
              ×
            </button>
          </div>
        </div>

        <div
          ref={previewContentRef}
          style={{
            padding: '20px 24px 28px',
            background: '#f5efe9',
            overflowY: 'auto',
            flex: 1
          }}
        >
          <div style={{ boxShadow: '0 8px 28px rgba(44, 16, 3, 0.12)', background: '#ffffff', padding: '14px' }}>
            {children}
          </div>
        </div>
        </div>
      </NativeModalDialog>

      {/* Isolated Top-Level A4 Print Portal (never clipped by modal scroll containers) */}
      {createPortal(
        <div className="ligent-print-portal" aria-hidden="true">
          {children}
        </div>,
        document.body
      )}
    </>
  );
};
