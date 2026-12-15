import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Edit3,
  History,
  Layers,
  MoreHorizontal,
  Printer,
  Rocket,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import { Quotation } from '../types';
import { CrmPopover } from './ui/CrmPopover';
import { anchorTriggerStyle, buildSafeAnchorName } from '../utils/popoverPosition';

export function formatCompactInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  if (abs === 0) return '₹0';
  if (abs >= 10000000) return `₹${(safe / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `₹${(safe / 100000).toFixed(2)} Lakh`;
  return `₹${Math.round(safe).toLocaleString('en-IN')}`;
}

export function formatExactInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${Math.round(safe).toLocaleString('en-IN')}`;
}

interface QuotationRowActionsProps {
  quotation: Quotation;
  onEdit: (q: Quotation) => void;
  onShare: (q: Quotation) => void;
  onPrint: (q: Quotation) => void;
  onUploadPo: (q: Quotation) => void;
  onOutcome: (q: Quotation) => void;
  onRevise: (q: Quotation) => void;
  onViewVersions: (q: Quotation) => void;
}

export const QuotationRowActions: React.FC<QuotationRowActionsProps> = ({
  quotation,
  onEdit,
  onShare,
  onPrint,
  onUploadPo,
  onOutcome,
  onRevise,
  onViewVersions,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuListRef = useRef<HTMLDivElement>(null);
  const focusFirstOnOpenRef = useRef(false);
  const reactId = useId();
  const anchorName = useMemo(() => buildSafeAnchorName('qt-act', reactId), [reactId]);
  const menuId = `qt-actions-menu-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const quoteLabel = quotation.versionCode || quotation.quotationNumber;
  const shareCount = quotation.communications?.length || 0;

  useEffect(() => {
    if (!menuOpen || !focusFirstOnOpenRef.current) return;
    focusFirstOnOpenRef.current = false;
    const raf = requestAnimationFrame(() => {
      const firstItem = menuListRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
      firstItem?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [menuOpen]);

  const runMenuAction = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  const canLaunchProject =
    quotation.status === 'Sent' ||
    quotation.status === 'Approved' ||
    quotation.status === 'Accepted';

  return (
    <div className="quote-actions-row">
      <button
        type="button"
        className={`sales-row-primary-btn ${quotation.status === 'Accepted' ? 'btn-primary' : 'btn-lime'}`}
        disabled={!canLaunchProject}
        onClick={() => canLaunchProject && onUploadPo(quotation)}
        title={
          canLaunchProject
            ? 'Upload Customer PO PDF & Initiate Project'
            : `Cannot start project from "${quotation.status}" quote — finalize & approve quote first`
        }
        style={!canLaunchProject ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
      >
        <Rocket size={12} aria-hidden="true" />
        <span>{quotation.status === 'Accepted' ? 'Initiate Project' : 'Upload PO & Start'}</span>
      </button>

      <button
        type="button"
        className="sales-icon-btn"
        aria-label={`Edit quotation ${quoteLabel}`}
        title="Edit Quotation Items & Costing"
        onClick={() => onEdit(quotation)}
      >
        <Edit3 size={12} aria-hidden="true" />
        <span>Edit</span>
      </button>

      <button
        type="button"
        className="sales-icon-btn"
        aria-label={`Print PDF for quotation ${quoteLabel}`}
        title="Print Branded PDF Quotation"
        onClick={() => onPrint(quotation)}
      >
        <Printer size={12} aria-hidden="true" />
        <span>PDF</span>
      </button>

      <button
        ref={triggerRef}
        type="button"
        className="sales-icon-btn"
        aria-label={`More actions for ${quoteLabel}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        style={anchorTriggerStyle(anchorName)}
        title="Share, Outcome, Revise & Versions"
        onClick={(e) => {
          focusFirstOnOpenRef.current = e.detail === 0;
          setMenuOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !menuOpen) {
            e.preventDefault();
            focusFirstOnOpenRef.current = true;
            setMenuOpen(true);
          }
        }}
      >
        <MoreHorizontal size={14} aria-hidden="true" />
      </button>

      <CrmPopover
        id={menuId}
        open={menuOpen}
        onOpenChange={setMenuOpen}
        triggerRef={triggerRef}
        anchorName={anchorName}
        align="end"
        role="menu"
        ariaLabel={`Actions for ${quoteLabel}`}
        className="sales-action-menu"
      >
        <div ref={menuListRef} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div className="sales-action-menu-head">{quoteLabel}</div>

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            disabled={quotation.status === 'Pending Approval' || quotation.status === 'Rejected' || quotation.costingVerified === false}
            onClick={() => runMenuAction(() => onShare(quotation))}
          >
            <Share2 size={13} color="#c2410c" aria-hidden="true" />
            <span>Share via Email / WhatsApp</span>
            {shareCount > 0 && <span className="sales-action-menu-hint">{shareCount}×</span>}
          </button>

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            onClick={() => runMenuAction(() => onOutcome(quotation))}
          >
            <ThumbsUp size={13} color="#166534" aria-hidden="true" />
            <span>Record Outcome (Won / Lost)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            onClick={() => runMenuAction(() => onRevise(quotation))}
          >
            <History size={13} color="#92400e" aria-hidden="true" />
            <span>Create New Revision</span>
            <span className="sales-action-menu-hint">-R{quotation.revisionNumber + 1}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            onClick={() => runMenuAction(() => onViewVersions(quotation))}
          >
            <Layers size={13} color="#5c3a28" aria-hidden="true" />
            <span>Version History</span>
            <span className="sales-action-menu-hint">Rev {quotation.revisionNumber}</span>
          </button>

          <hr className="sales-action-menu-divider" />

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            onClick={() => runMenuAction(() => onEdit(quotation))}
          >
            <Edit3 size={13} color="#5c3a28" aria-hidden="true" />
            <span>Edit Items &amp; Costing</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="sales-action-menu-item"
            onClick={() => runMenuAction(() => onPrint(quotation))}
          >
            <Printer size={13} color="#5c3a28" aria-hidden="true" />
            <span>Print Branded PDF</span>
          </button>
        </div>
      </CrmPopover>
    </div>
  );
};
