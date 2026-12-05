// Quick Actions Modal
// Role-scoped 1-click guided daily workflows in plain everyday language

import React, { useEffect } from 'react';
import {
  FileText,
  Search,
  Rocket,
  FileSpreadsheet,
  Truck,
  PackageCheck,
  Receipt,
  Layers
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { getRolePolicy, QuickActionId } from '../services/rbac';

interface QuickActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTo: (tab: any) => void;
  onOpenQuotationWizard: () => void;
  onOpenStockCheck: () => void;
  onOpenGrnModal?: () => void;
  onOpenSiteExpenseModal?: () => void;
}

export const QuickActionsModal: React.FC<QuickActionsModalProps> = ({
  isOpen,
  onClose,
  onNavigateTo,
  onOpenQuotationWizard,
  onOpenStockCheck,
  onOpenGrnModal,
  onOpenSiteExpenseModal
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentRole = industrialStore.getCurrentRole();
  const policy = getRolePolicy(currentRole);
  const hasAction = (id: QuickActionId) => policy.quickActions.includes(id);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '580px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Quick Shortcuts — {policy.workspaceLabel}
            </h2>
            <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
              Common 1-tap actions for {currentRole}
            </div>
          </div>
          <button type="button" className="modal-close-btn" aria-label="Close quick actions" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '12px' }}>
            {hasAction('create_quote') && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onOpenQuotationWizard();
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Make a Price Quote
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Add items and costs while the system checks your profit % automatically.
                </div>
              </button>
            )}

            {hasAction('receive_grn') && onOpenGrnModal && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onOpenGrnModal();
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PackageCheck size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Check In Delivery
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Count items arriving from a supplier and put them onto warehouse shelves.
                </div>
              </button>
            )}

            {hasAction('raise_pr') && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onNavigateTo({ tab: 'procurement', subTab: 'requisitions', openCreateModal: true });
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(217, 119, 6, 0.08)', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Layers size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Ask for Material / Purchase
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Checks warehouse shelves first; if empty, sends a buy request to Procurement.
                </div>
              </button>
            )}

            {hasAction('log_expense') && onOpenSiteExpenseModal && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onOpenSiteExpenseModal();
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(234, 88, 12, 0.08)', color: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Receipt size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Log Site / Shop Expense
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Record crane, fuel, or small cash bills directly against a job.
                </div>
              </button>
            )}

            {hasAction('stock_check') && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onOpenStockCheck();
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.08)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Search size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Check Warehouse Stock
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Look on Peenya &amp; Central shelves before buying new parts.
                </div>
              </button>
            )}

            {hasAction('project_kickoff') && (
              <button
                type="button"
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px'
                }}
                onClick={() => {
                  onClose();
                  onNavigateTo('projects');
                }}
              >
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Rocket size={16} aria-hidden="true" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>
                  Open Projects &amp; Jobs
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', lineHeight: 1.4 }}>
                  Track daily job progress, checklists, tasks, and floor photos.
                </div>
              </button>
            )}

            {hasAction('einvoice_hub') && (
              <button
                type="button"
                style={{
                  gridColumn: '1 / -1',
                  background: 'linear-gradient(90deg, #f0fdf4 0%, #ffffff 100%)',
                  border: '1px solid rgba(16,185,129,0.3)',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
                onClick={() => {
                  onClose();
                  onNavigateTo('einvoice');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#0f172a', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Truck size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                      GST E-Invoice &amp; Truck Slip
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#059669', lineHeight: 1.3 }}>
                      Create official GST QR invoices and road transport slips in one click.
                    </div>
                  </div>
                </div>
                <span className="btn-lime" style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                  Open →
                </span>
              </button>
            )}

            {hasAction('reports_center') && (
              <button
                type="button"
                style={{
                  gridColumn: '1 / -1',
                  background: 'linear-gradient(90deg, #ecfdf5 0%, #ffffff 100%)',
                  border: '1px solid rgba(16,185,129,0.3)',
                  borderRadius: '12px',
                  padding: '14px 16px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
                onClick={() => {
                  onClose();
                  onNavigateTo('reports');
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#0f172a', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileSpreadsheet size={16} aria-hidden="true" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                      Download Summary Reports
                    </div>
                    <div style={{ fontSize: '11.5px', color: '#059669', lineHeight: 1.3 }}>
                      View and export clean Excel/CSV sheets for your department.
                    </div>
                  </div>
                </div>
                <span className="btn-lime" style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                  Open →
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
