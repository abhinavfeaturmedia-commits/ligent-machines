// Site Expense & Petty Cash Claim Modal
// Implements PRD FR-021: Fast mobile-ready site expense logging debited directly to project actuals

import React, { useState, useEffect } from 'react';
import { X, Receipt, CheckCircle, AlertTriangle } from 'lucide-react';
import { ProjectExpense } from '../types';
import { industrialStore } from '../services/store';
import { FileAttachmentPicker, AttachedFileMeta } from './FileAttachmentPicker';
import { useToast } from './ui/ToastContext';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { formatLakhs } from './project-detail/helpers';

interface SiteExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialProjectCode?: string;
  initialStageId?: string;
}

export const SiteExpenseModal: React.FC<SiteExpenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialProjectCode,
  initialStageId
}) => {
  const { showToast } = useToast();
  const projects = industrialStore.getProjects();
  const isDirector = industrialStore.getCurrentRole() === 'Director';
  const [projectCode, setProjectCode] = useState(initialProjectCode || projects[0]?.code || '');
  const [stageId, setStageId] = useState(initialStageId || '');
  const [category, setCategory] = useState<ProjectExpense['category']>('Crane & Rigging Rental');
  const [amount, setAmount] = useState(0);
  const [vendorName, setVendorName] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [attachedReceiptFile, setAttachedReceiptFile] = useState<AttachedFileMeta | null>(null);

  // Reset form fields cleanly whenever the modal opens for a fresh expense claim
  useEffect(() => {
    if (!isOpen) return;
    setProjectCode(initialProjectCode || projects[0]?.code || '');
    setStageId(initialStageId || '');
    setCategory('Crane & Rigging Rental');
    setAmount(0);
    setVendorName('');
    setBillNumber('');
    setNotes('');
    setReceiptUrl('');
    setAttachedReceiptFile(null);
  }, [isOpen, initialProjectCode, initialStageId]);

  if (!isOpen) return null;

  const selectedProj = projects.find(p => p.code === projectCode);
  const selectedStage = selectedProj?.stages?.find(s => s.id === stageId);

  // Financial headroom calculation for the active stage
  const stageBudget = selectedStage?.budgetAllocated || 0;
  const stageActual = (selectedStage?.actualCost || 0) + (selectedStage?.committedCost || 0);
  const currentHeadroom = stageBudget - stageActual;
  const projectedHeadroom = currentHeadroom - amount;
  const willOverrun = stageBudget > 0 && projectedHeadroom < 0;

  // Project-level budget cap enforcement
  const projTotal = (selectedProj?.actualCost || 0) + (selectedProj?.committedCost || 0);
  const projBudget = selectedProj?.budgetApproved || 0;
  const isProjOverBudget = projBudget > 0 && projTotal >= projBudget;
  const willProjBreach = projBudget > 0 && (projTotal + amount) > projBudget;
  const isBudgetBlocked = (isProjOverBudget || willProjBreach) && !isDirector;

  const handleSubmitExpense = () => {
    if (!amount || amount <= 0) {
      showToast('Please enter a valid expense amount greater than ₹0.', 'warning');
      return;
    }
    if (!vendorName.trim() || !billNumber.trim()) {
      showToast('Please enter both Vendor / Payee name and Bill Number.', 'warning');
      return;
    }
    if (!attachedReceiptFile) {
      showToast('Please attach a real bill photo or receipt PDF before submitting.', 'warning');
      return;
    }

    if (isBudgetBlocked) {
      showToast(
        `Expense pushes ${projectCode} beyond its approved budget cap (₹${(projBudget / 100000).toFixed(2)}L). Only Managing Director can authorize overrun expenses.`,
        'error',
        'Governance Lock'
      );
      return;
    }

    const res = industrialStore.addProjectExpense({
      projectCode,
      stageId: stageId || undefined,
      stageTitle: selectedStage?.title,
      category,
      amount,
      vendorName: vendorName.trim(),
      billNumber: billNumber.trim(),
      notes: notes.trim(),
      receiptUrl: attachedReceiptFile.name || receiptUrl,
      receiptData: attachedReceiptFile.dataUrl,
      receiptSize: attachedReceiptFile.size,
      approvedBy: industrialStore.getCurrentUser()?.name || 'Site Engineer'
    });

    if (!res.success) {
      showToast(res.error || 'Could not log site expense.', 'error');
      return;
    }

    showToast(`Site expense of ₹${amount.toLocaleString('en-IN')} logged to ${projectCode}.`, 'success');
    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="site-expense-dialog-title"
      className="pdm-subdialog"
      style={{ '--pdm-sub-width': '580px' } as React.CSSProperties}
    >
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Receipt size={18} color="#c2410c" aria-hidden="true" />
            <div>
              <h1 id="site-expense-dialog-title" style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--color-primary-dark)', margin: 0 }}>
                Log Stage Expense &amp; Petty Cash
              </h1>
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px', display: 'block' }}>
                Directly debits milestone actual costs in real time
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close site expense dialog"
            className="modal-close-btn"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          <div className="form-group">
            <label htmlFor="se-project" className="form-label">Project Work Order to Charge</label>
            <select
              id="se-project"
              className="form-select"
              value={projectCode}
              onChange={e => {
                setProjectCode(e.target.value);
                setStageId('');
              }}
            >
              {projects.map(p => (
                <option key={p.id} value={p.code}>
                  {p.code} — {p.name} ({p.customerName})
                </option>
              ))}
            </select>
          </div>

          {/* Project Budget Cap Warning Banner */}
          {isProjOverBudget && (
            <div className="explain-banner alert">
              <AlertTriangle size={17} color="#dc2626" style={{ flexShrink: 0 }} aria-hidden="true" />
              <div style={{ fontSize: '12px', lineHeight: 1.4 }}>
                <strong>Project Budget Cap Locked:</strong> {selectedProj?.code} has reached {formatLakhs(projTotal, 2)} (100% of {formatLakhs(projBudget, 2)} approved cap). Direct expense debiting is locked until a Director updates the budget cap.
              </div>
            </div>
          )}

          {selectedProj && selectedProj.stages && selectedProj.stages.length > 0 && (
            <div className="form-group">
              <label htmlFor="se-stage" className="form-label">
                <span>Target Milestone Stage</span>
                <span className="form-hint">Debits Stage Headroom</span>
              </label>
              <select
                id="se-stage"
                className="form-select"
                value={stageId}
                onChange={e => setStageId(e.target.value)}
              >
                <option value="">General Project Overhead (No specific stage)</option>
                {selectedProj.stages.map((stg, sIdx) => (
                  <option key={stg.id} value={stg.id}>
                    Stage 0{sIdx + 1}: {stg.title} {stg.budgetAllocated ? `(Cap: ${formatLakhs(stg.budgetAllocated, 2)} · Spent: ${formatLakhs((stg.actualCost || 0) + (stg.committedCost || 0), 2)})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Real-time Stage Financial Headroom Cockpit Preview */}
          {selectedStage && (
            <div
              className={`pdm-mini-stat ${willOverrun ? 'is-bad' : 'is-good'}`}
              style={{ padding: '12px 14px', gap: '8px' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: willOverrun ? '#991b1b' : '#166534' }}>
                  {selectedStage.title} — Financial Position
                </span>
                <span className={`pill-badge ${willOverrun ? 'pill-red' : 'pill-green'}`}>
                  {willOverrun ? 'Headroom Warning' : 'Within Safe Cap'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', fontSize: '11.5px' }}>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Allocated Cap</div>
                  <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    {formatLakhs(stageBudget, 2)}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Current Spent</div>
                  <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                    {formatLakhs(stageActual, 2)}
                  </div>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Headroom After</div>
                  <div className="tabular-nums" style={{ fontWeight: 800, color: willOverrun ? '#dc2626' : '#15803d' }}>
                    {formatLakhs(projectedHeadroom, 2)}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="pdm-two-col">
            <div className="form-group">
              <label htmlFor="se-cat" className="form-label">Expense Category</label>
              <select
                id="se-cat"
                className="form-select"
                value={category}
                onChange={e => setCategory(e.target.value as any)}
              >
                <option value="Crane & Rigging Rental">Crane &amp; Rigging Rental</option>
                <option value="Fuel & Diesel">Fuel &amp; Diesel Generator</option>
                <option value="Welding Gas & Consumables">Welding Gas &amp; Consumables</option>
                <option value="Site Travel & Food">Site Travel &amp; Food</option>
                <option value="Emergency Hardware">Emergency Hardware / Fasteners</option>
                <option value="Civil Grouting">Civil Grouting Material</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="se-amt" className="form-label">
                <span>Amount Incurred (₹) *</span>
                <span className="form-hint tabular-nums">{formatLakhs(amount, 2)}</span>
              </label>
              <input
                id="se-amt"
                type="number"
                className="form-input tabular-nums"
                value={amount}
                onChange={e => setAmount(Number(e.target.value))}
                min={1}
                step={100}
                required
              />
            </div>
          </div>

          <div className="pdm-two-col">
            <div className="form-group">
              <label htmlFor="se-vendor" className="form-label">Vendor / Payee / Shop Name</label>
              <input
                id="se-vendor"
                type="text"
                className="form-input"
                value={vendorName}
                onChange={e => setVendorName(e.target.value)}
                placeholder="e.g. Sri Balaji Mobile Crane Services"
              />
            </div>

            <div className="form-group">
              <label htmlFor="se-bill" className="form-label">Receipt / Bill / Invoice No.</label>
              <input
                id="se-bill"
                type="text"
                className="form-input"
                value={billNumber}
                onChange={e => setBillNumber(e.target.value)}
                placeholder="e.g. INV-SBC-482"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="se-notes" className="form-label">Site Context / Technical Purpose Notes</label>
            <textarea
              id="se-notes"
              className="form-textarea"
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Describe what this expense was used for on site..."
            />
          </div>

          <div className="form-group">
            <label className="form-label">Attach Photo of Bill / Challan Proof</label>
            <FileAttachmentPicker
              value={attachedReceiptFile}
              onChange={(meta) => {
                setAttachedReceiptFile(meta);
                if (meta) {
                  setReceiptUrl(meta.name);
                }
              }}
              placeholder="Click to attach receipt photo or bill PDF..."
              allowCamera={true}
              compact={false}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={isBudgetBlocked ? 'btn-secondary' : 'btn-lime'}
            onClick={handleSubmitExpense}
            disabled={isBudgetBlocked}
          >
            {isBudgetBlocked ? <AlertTriangle size={14} color="#dc2626" aria-hidden="true" /> : <CheckCircle size={14} aria-hidden="true" />}
            <span>{isBudgetBlocked ? 'Over Budget Limit' : 'Save Site Expense'}</span>
          </button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
