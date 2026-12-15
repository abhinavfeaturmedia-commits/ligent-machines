// Site Expense & Petty Cash Claim Modal
// Implements PRD FR-021: Fast mobile-ready site expense logging debited directly to project actuals

import React, { useState, useEffect } from 'react';
import { X, Receipt, Camera, DollarSign, CheckCircle, AlertTriangle } from 'lucide-react';
import { ProjectExpense } from '../types';
import { industrialStore } from '../services/store';
import { FileAttachmentPicker, AttachedFileMeta } from './FileAttachmentPicker';
import { useToast } from './ui/ToastContext';
import { NativeModalDialog } from './project-detail/NativeModalDialog';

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
      className="modal-card"
      style={{
        maxWidth: '580px',
        width: '95vw',
        padding: 0,
        overflow: 'hidden'
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
        {/* Header */}
        <div className="modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: '#5e2004', color: '#fda204', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Receipt size={18} />
            </div>
            <div>
              <h1 id="site-expense-dialog-title" style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Log Stage Expense & Petty Cash
              </h1>
              <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '1px', display: 'block' }}>
                Directly debits milestone actual costs in real-time
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close site expense dialog"
            className="modal-close-btn"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '72vh', overflowY: 'auto' }}>
          <div className="form-group">
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
              Project Work Order to Charge
            </label>
            <select
              className="form-select"
              value={projectCode}
              onChange={e => {
                setProjectCode(e.target.value);
                setStageId('');
              }}
              style={{ fontSize: '12.5px' }}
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
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '10px',
              padding: '10px 14px',
              display: 'flex',
              gap: '10px',
              alignItems: 'center',
              marginBottom: '14px'
            }}>
              <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '11.5px', color: '#991b1b', lineHeight: 1.4 }}>
                <strong>Project Budget Cap Locked:</strong> {selectedProj?.code} has reached ₹{(projTotal / 100000).toFixed(2)}L (100% of ₹{(projBudget / 100000).toFixed(2)}L approved cap). Debiting direct expenses is locked until an authorized Director updates the project budget.
              </div>
            </div>
          )}

          {selectedProj && selectedProj.stages && selectedProj.stages.length > 0 && (
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', margin: 0 }}>
                  Target Milestone Stage
                </label>
                <span style={{ fontSize: '10.5px', color: '#047857', fontWeight: 700, background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px' }}>
                  Debits Stage Headroom
                </span>
              </div>
              <select
                className="form-select"
                value={stageId}
                onChange={e => setStageId(e.target.value)}
                style={{ fontSize: '12.5px', fontWeight: 600 }}
              >
                <option value="">General Project Overhead (No specific stage)</option>
                {selectedProj.stages.map((stg, sIdx) => (
                  <option key={stg.id} value={stg.id}>
                    Stage 0{sIdx + 1}: {stg.title} {stg.budgetAllocated ? `(Cap: ₹${(stg.budgetAllocated / 100000).toFixed(2)}L • Spent: ₹${(((stg.actualCost || 0) + (stg.committedCost || 0)) / 100000).toFixed(2)}L)` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Real-time Stage Financial Headroom Cockpit Preview */}
          {selectedStage && (
            <div style={{
              background: willOverrun ? '#fff1f2' : '#f0fdf4',
              border: `1px solid ${willOverrun ? '#fecdd3' : '#bbf7d0'}`,
              borderRadius: '10px',
              padding: '10px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: willOverrun ? '#be123c' : '#15803d' }}>
                  {selectedStage.title} — Financial Position
                </span>
                <span style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: willOverrun ? '#991b1b' : '#166534',
                  background: willOverrun ? '#ffe4e6' : '#dcfce7',
                  padding: '2px 8px',
                  borderRadius: '6px'
                }}>
                  {willOverrun ? '⚠️ Headroom Warning' : '✓ Within Safe Cap'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '11px' }}>
                <div>
                  <div style={{ color: '#64748b', fontSize: '10px' }}>Allocated Cap</div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>₹{(stageBudget / 100000).toFixed(2)}L</div>
                </div>
                <div>
                  <div style={{ color: '#64748b', fontSize: '10px' }}>Current Spent</div>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>₹{(stageActual / 100000).toFixed(2)}L</div>
                </div>
                <div>
                  <div style={{ color: '#64748b', fontSize: '10px' }}>Headroom After Voucher</div>
                  <div style={{ fontWeight: 800, color: willOverrun ? '#e11d48' : '#047857' }}>
                    ₹{(projectedHeadroom / 100000).toFixed(2)}L
                  </div>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Expense Category
              </label>
              <select
                className="form-select"
                value={category}
                onChange={e => setCategory(e.target.value as any)}
                style={{ fontSize: '12.5px' }}
              >
                <option value="Crane & Rigging Rental">Crane & Rigging Rental</option>
                <option value="Fuel & Diesel">Fuel & Diesel Generator</option>
                <option value="Welding Gas & Consumables">Welding Gas & Consumables</option>
                <option value="Site Travel & Food">Site Travel & Food</option>
                <option value="Emergency Hardware">Emergency Hardware / Fasteners</option>
                <option value="Civil Grouting">Civil Grouting Material</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Amount Incurred (₹) *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type="number"
                  className="form-input"
                  value={amount}
                  onChange={e => setAmount(Number(e.target.value))}
                  min={1}
                  step={100}
                  style={{ fontSize: '13px', padding: '8px 12px 8px 24px', fontWeight: 700, borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%' }}
                  required
                />
                <span style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontSize: '12px', fontWeight: 700 }}>
                  ₹
                </span>
              </div>
              <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                ₹{(amount / 100000).toFixed(2)} Lakhs
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Vendor / Payee / Shop Name
              </label>
              <input
                type="text"
                className="form-input"
                value={vendorName}
                onChange={e => setVendorName(e.target.value)}
                placeholder="e.g. Sri Balaji Mobile Crane Services"
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Receipt / Bill / Invoice No.
              </label>
              <input
                type="text"
                className="form-input"
                value={billNumber}
                onChange={e => setBillNumber(e.target.value)}
                placeholder="e.g. INV-SBC-482"
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%' }}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
              Site Context / Technical Purpose Notes
            </label>
            <textarea
              className="form-textarea"
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Describe what this expense was used for on site..."
              style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', resize: 'vertical' }}
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
              Attach Photo of Bill / Challan Proof
            </label>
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
        <div className="modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            style={{ fontSize: '12px', padding: '7px 16px' }}
          >
            Cancel
          </button>
          <button
            type="button"
            className={isBudgetBlocked ? 'btn-secondary' : 'btn-lime'}
            onClick={handleSubmitExpense}
            disabled={isBudgetBlocked}
            style={{
              fontSize: '12px',
              padding: '7px 20px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              opacity: isBudgetBlocked ? 0.6 : 1,
              cursor: isBudgetBlocked ? 'not-allowed' : 'pointer',
              background: isBudgetBlocked ? '#f1f5f9' : undefined,
              color: isBudgetBlocked ? '#94a3b8' : undefined,
              borderColor: isBudgetBlocked ? '#cbd5e1' : undefined
            }}
          >
            {isBudgetBlocked ? <AlertTriangle size={14} color="#dc2626" /> : <CheckCircle size={14} />}
            <span>{isBudgetBlocked ? 'Over Budget Limit' : 'Save Site Expense'}</span>
          </button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
