import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Camera,
  Check,
  Clock,
  Edit3,
  Lock,
  Paperclip,
  PieChart,
  Plus,
  ShoppingCart,
  Truck,
  Wallet
} from 'lucide-react';
import {
  MaterialAllocationRecord,
  Project,
  PurchaseOrder,
  StandardizedPurchaseItem,
  StockMovement
} from '../../types';
import { FilePreviewData } from '../FilePreviewModal';
import { formatInr, formatLakhs, formatShortDate } from './helpers';

export interface MaterialsTabProps {
  liveProject: Project;
  isDirector: boolean;
  canApproveMaterial?: boolean;
  isOverBudget: boolean;
  isWarning: boolean;
  totalSpent: number;
  utilization: number;
  purchaseOrders: PurchaseOrder[];
  stockMovements: StockMovement[];
  allocations: MaterialAllocationRecord[];
  pendingAllocations: MaterialAllocationRecord[];
  pendingPurchases: StandardizedPurchaseItem[];
  totalPendingAuthCount: number;
  totalPendingPurchaseCost: number;
  totalPOAmount: number;
  totalYardAllocatedCost: number;
  combinedMaterialCost: number;
  lockedPOsCount: number;
  materialSubView: 'all' | 'pos' | 'stock';
  setMaterialSubView: (v: 'all' | 'pos' | 'stock') => void;
  onOpenAllocModal: () => void;
  onOpenPurchaseModal: () => void;
  onOpenBudgetBreachModal: () => void;
  onApprovePurchaseRequest: (pr: StandardizedPurchaseItem) => void;
  onRejectPurchaseRequest: (pr: StandardizedPurchaseItem) => void;
  onApproveStockAllocation: (al: MaterialAllocationRecord) => void;
  onRejectStockAllocation: (al: MaterialAllocationRecord) => void;
  onOpenProofModalForPo: (po: PurchaseOrder) => void;
  onPreviewFile: (data: FilePreviewData) => void;
  onNavigateDesk?: (tab: string) => void;
}

export const MaterialsTab: React.FC<MaterialsTabProps> = ({
  liveProject,
  isDirector,
  canApproveMaterial = false,
  isOverBudget,
  isWarning,
  totalSpent,
  utilization,
  purchaseOrders,
  stockMovements,
  allocations,
  pendingAllocations,
  pendingPurchases,
  totalPendingAuthCount,
  totalPendingPurchaseCost,
  totalPOAmount,
  totalYardAllocatedCost,
  combinedMaterialCost,
  lockedPOsCount,
  materialSubView,
  setMaterialSubView,
  onOpenAllocModal,
  onOpenPurchaseModal,
  onOpenBudgetBreachModal,
  onApprovePurchaseRequest,
  onRejectPurchaseRequest,
  onApproveStockAllocation,
  onRejectStockAllocation,
  onOpenProofModalForPo,
  onPreviewFile,
  onNavigateDesk
}) => {
  return (
    <div className="pdm-stack">
      {/* Header & Actions */}
      <div className="pdm-section-head">
        <div>
          <h2 className="pdm-section-title">
            <Boxes size={16} color="#c2410c" aria-hidden="true" />
            <span>Inventory &amp; Procurement ({purchaseOrders.length + stockMovements.length})</span>
          </h2>
          <p className="pdm-section-sub">
            Peenya yard allocations, stock movements, and vendor purchase orders for {liveProject.code}
          </p>
        </div>

        <div className="pdm-actions-row">
          <button
            type="button"
            className={isOverBudget ? 'btn-danger pdm-btn-compact' : 'btn-lime pdm-btn-compact'}
            onClick={() => (isOverBudget ? onOpenBudgetBreachModal() : onOpenAllocModal())}
          >
            {isOverBudget ? <Lock size={12} aria-hidden="true" /> : <Boxes size={12} aria-hidden="true" />}
            <span>{isOverBudget ? 'Allocate from Yard (Locked)' : 'Allocate from Yard'}</span>
          </button>

          <button
            type="button"
            className={isOverBudget ? 'btn-danger pdm-btn-compact' : 'btn-secondary pdm-btn-compact'}
            onClick={() => (isOverBudget ? onOpenBudgetBreachModal() : onOpenPurchaseModal())}
          >
            {isOverBudget ? <Lock size={12} aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />}
            <span>{isOverBudget ? 'Request Purchase (Locked)' : 'Request Purchase (PO)'}</span>
          </button>

          {onNavigateDesk && (
            <div className="pdm-desk-links">
              <button
                type="button"
                className="btn-ghost pdm-btn-compact"
                onClick={() => onNavigateDesk('inventory')}
              >
                <span>Inventory Desk</span>
                <ArrowRight size={11} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn-ghost pdm-btn-compact"
                onClick={() => onNavigateDesk('procurement')}
              >
                <span>Procurement Desk</span>
                <ArrowRight size={11} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Budget Cap Breach Banner */}
      {isOverBudget && (
        <div className="explain-banner alert" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '240px' }}>
            <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0 }} aria-hidden="true" />
            <div>
              <strong>Budget Cap Reached ({utilization}%) — Spending Locked.</strong> Total commitments (
              {formatLakhs(totalSpent, 2)}) meet or exceed the {formatLakhs(liveProject.budgetApproved, 2)} limit.
            </div>
          </div>
          <button type="button" className="btn-danger pdm-btn-compact" onClick={onOpenBudgetBreachModal}>
            <Lock size={12} aria-hidden="true" />
            <span>{isDirector ? 'Update Budget Cap' : 'Request Director Override'}</span>
          </button>
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="pdm-kpi-grid-4">
        <article className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><Wallet size={13} aria-hidden="true" /> Material Commitment</span>
          </div>
          <strong className="pdm-kpi-value tabular-nums">{formatLakhs(combinedMaterialCost, 2)}</strong>
          <span className="pdm-kpi-foot">
            POs {formatLakhs(totalPOAmount, 2)} · Yard {formatLakhs(totalYardAllocatedCost)}
          </span>
        </article>

        <article className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><PieChart size={13} aria-hidden="true" /> Budget Impact</span>
          </div>
          <strong
            className="pdm-kpi-value tabular-nums"
            style={{ color: isOverBudget ? '#dc2626' : isWarning ? '#b45309' : '#15803d' }}
          >
            {utilization}%
          </strong>
          <span className="pdm-kpi-foot">
            {formatLakhs(totalSpent)} of {formatLakhs(liveProject.budgetApproved)}
          </span>
        </article>

        <article className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><ShoppingCart size={13} aria-hidden="true" /> Purchase Orders</span>
          </div>
          <strong className="pdm-kpi-value tabular-nums" style={{ color: lockedPOsCount > 0 ? '#dc2626' : undefined }}>
            {purchaseOrders.length} PO{purchaseOrders.length === 1 ? '' : 's'}
          </strong>
          <span className="pdm-kpi-foot">
            {lockedPOsCount > 0
              ? `${lockedPOsCount} locked overrun`
              : pendingPurchases.length > 0
                ? `${pendingPurchases.length} pending (${formatLakhs(totalPendingPurchaseCost)})`
                : 'All POs authorized'}
          </span>
        </article>

        <article className="pdm-kpi-card">
          <div className="pdm-kpi-head">
            <span className="pdm-kpi-label"><Boxes size={13} aria-hidden="true" /> Yard Stock</span>
          </div>
          <strong className="pdm-kpi-value tabular-nums">{allocations.length} Issued</strong>
          <span className="pdm-kpi-foot">
            {pendingAllocations.length > 0
              ? `${pendingAllocations.length} awaiting sign-off`
              : `${stockMovements.length} ledger movement${stockMovements.length === 1 ? '' : 's'}`}
          </span>
        </article>
      </div>

      {/* Pending Approvals */}
      {totalPendingAuthCount > 0 && (
        <section className="pdm-section" style={{ background: '#fffbeb', borderColor: 'rgba(245, 158, 11, 0.35)' }}>
          <div className="pdm-section-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={15} color="#b45309" aria-hidden="true" />
              <strong style={{ fontSize: '13px', color: '#92400e' }}>
                Pending Material Authorizations ({totalPendingAuthCount})
              </strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11.5px', color: '#92400e' }}>Approver: {liveProject.owner}</span>
              {onNavigateDesk && (
                <button
                  type="button"
                  className="btn-secondary pdm-btn-compact"
                  onClick={() => onNavigateDesk('approvals')}
                >
                  <span>Approvals Hub</span>
                  <ArrowRight size={11} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="pdm-two-col">
            {pendingPurchases.map(pr => (
              <article key={pr.id} className="pdm-kpi-card" style={{ gap: '8px' }}>
                <div className="pdm-kpi-head">
                  <span className="status-pill info">Vendor Requisition · {pr.category}</span>
                  <strong className="num-val" style={{ fontSize: '14px' }}>
                    ₹{pr.totalCost.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <strong style={{ fontSize: '13px', color: 'var(--color-primary-dark)' }}>{pr.material}</strong>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Part: <span className="data-code">{pr.partNo}</span> · {pr.qty} {pr.uom} @ ₹{pr.rate} · {pr.supplierName}
                  </div>
                </div>
                <div className="pdm-kpi-foot" style={{ paddingTop: '6px', borderTop: '1px solid rgba(15, 23, 42, 0.06)' }}>
                  <span>By {pr.requester}</span>
                  {canApproveMaterial ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondary pdm-btn-compact"
                        onClick={() => onRejectPurchaseRequest(pr)}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="btn-lime pdm-btn-compact"
                        onClick={() => onApprovePurchaseRequest(pr)}
                      >
                        <Check size={11} aria-hidden="true" />
                        <span>Approve PO</span>
                      </button>
                    </div>
                  ) : (
                    <span className="status-pill warning" style={{ fontSize: '10px' }}>Awaiting Plant Head</span>
                  )}
                </div>
              </article>
            ))}

            {pendingAllocations.map(al => (
              <article key={al.id} className="pdm-kpi-card" style={{ gap: '8px' }}>
                <div className="pdm-kpi-head">
                  <span className="status-pill warning">Yard Allocation</span>
                  <strong className="num-val" style={{ fontSize: '14px' }}>
                    ₹{al.totalCost.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <strong style={{ fontSize: '13px', color: 'var(--color-primary-dark)' }}>{al.itemName}</strong>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Part: <span className="data-code">{al.itemCode}</span> · {al.qty} {al.uom} · {al.purpose}
                  </div>
                </div>
                <div className="pdm-kpi-foot" style={{ paddingTop: '6px', borderTop: '1px solid rgba(15, 23, 42, 0.06)' }}>
                  <span>By {al.requester}</span>
                  {canApproveMaterial ? (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn-secondary pdm-btn-compact"
                        onClick={() => onRejectStockAllocation(al)}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="btn-lime pdm-btn-compact"
                        onClick={() => onApproveStockAllocation(al)}
                      >
                        <Check size={11} aria-hidden="true" />
                        <span>Approve Stock</span>
                      </button>
                    </div>
                  ) : (
                    <span className="status-pill warning" style={{ fontSize: '10px' }}>Awaiting Plant Head</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Sub-view Switcher */}
      <div className="pdm-section-head">
        <div className="apple-segmented-group" role="group" aria-label="Filter material streams">
          <button
            type="button"
            className={`apple-segmented-btn ${materialSubView === 'all' ? 'active' : ''}`}
            onClick={() => setMaterialSubView('all')}
          >
            All ({purchaseOrders.length + stockMovements.length + pendingPurchases.length})
          </button>
          <button
            type="button"
            className={`apple-segmented-btn ${materialSubView === 'pos' ? 'active' : ''}`}
            onClick={() => setMaterialSubView('pos')}
          >
            Vendor POs ({purchaseOrders.length})
          </button>
          <button
            type="button"
            className={`apple-segmented-btn ${materialSubView === 'stock' ? 'active' : ''}`}
            onClick={() => setMaterialSubView('stock')}
          >
            Yard Stock ({stockMovements.length})
          </button>
        </div>
      </div>

      {/* Purchase Orders Table */}
      {(materialSubView === 'all' || materialSubView === 'pos') && (
        <section className="pdm-section" aria-label="Authorized Vendor Purchase Orders">
          <div className="pdm-section-head">
            <h3 className="pdm-section-title" style={{ margin: 0 }}>
              <Truck size={15} color="#c2410c" aria-hidden="true" />
              <span>Authorized Vendor Purchase Orders ({purchaseOrders.length})</span>
            </h3>
          </div>

          {purchaseOrders.length === 0 ? (
            <div className="pdm-empty">
              No vendor purchase orders issued yet. Click <strong>Request Purchase (PO)</strong> above to create one.
            </div>
          ) : (
            <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Vendor Purchase Orders table">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>PO Number</th>
                    <th>Vendor</th>
                    <th>Scope</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                    <th>Impact</th>
                    <th>Proof</th>
                  </tr>
                </thead>
                <tbody>
                  {purchaseOrders.map(po => {
                    const itemsSummary =
                      po.items && po.items.length > 0
                        ? `${po.items[0].itemName}${po.items.length > 1 ? ` (+${po.items.length - 1} more)` : ''}`
                        : 'Industrial Materials / Subcontract';
                    return (
                      <tr key={po.id}>
                        <td className="cell-code">{po.poNumber}</td>
                        <td>
                          <div className="cell-highlight">{po.supplierName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {formatShortDate(po.issueDate, true)}
                          </div>
                        </td>
                        <td>{itemsSummary}</td>
                        <td className="cell-amount tabular-nums">{formatInr(po.totalAmount)}</td>
                        <td>
                          <span
                            className={`status-pill ${
                              po.status === 'Locked: Overrun'
                                ? 'alert'
                                : po.status === 'Approved'
                                  ? 'completed'
                                  : 'pending'
                            }`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className="num-val tabular-nums">{po.budgetCheck?.resultingUtilization ?? 0}%</td>
                        <td>
                          {po.proofAttachment ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <button
                                type="button"
                                className="pdm-inline-link"
                                style={{ background: '#ecfdf5', padding: '3px 8px' }}
                                onClick={() =>
                                  onPreviewFile({
                                    name: po.proofAttachment!.name,
                                    size: po.proofAttachment!.size,
                                    type: po.proofAttachment!.type,
                                    dataUrl: po.proofAttachment!.dataUrl,
                                    uploadedBy: po.proofAttachment!.uploadedBy,
                                    uploadedAt: po.proofAttachment!.uploadedAt,
                                    contextTitle: `Purchase Order ${po.poNumber}`
                                  })
                                }
                              >
                                <Paperclip size={11} aria-hidden="true" />
                                <span>{po.proofAttachment.name.slice(0, 16)}</span>
                              </button>
                              <button
                                type="button"
                                className="pdm-icon-btn"
                                aria-label={`Replace proof for ${po.poNumber}`}
                                onClick={() => onOpenProofModalForPo(po)}
                              >
                                <Edit3 size={11} aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn-secondary pdm-btn-compact"
                              onClick={() => onOpenProofModalForPo(po)}
                            >
                              <Camera size={11} aria-hidden="true" />
                              <span>Upload</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Yard Stock Ledger Table */}
      {(materialSubView === 'all' || materialSubView === 'stock') && (
        <section className="pdm-section" aria-label="Yard Stock Movements">
          <div className="pdm-section-head">
            <h3 className="pdm-section-title" style={{ margin: 0 }}>
              <Boxes size={15} color="#c2410c" aria-hidden="true" />
              <span>Yard Stock Movements ({stockMovements.length})</span>
            </h3>
          </div>

          {stockMovements.length === 0 ? (
            <div className="pdm-empty">
              No warehouse stock movements recorded yet for this project.
            </div>
          ) : (
            <div className="pdm-table-wrap" tabIndex={0} role="region" aria-label="Yard Stock Movements table">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Material</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Quantity</th>
                    <th>Reference</th>
                    <th>User</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {stockMovements.map(sm => (
                    <tr key={sm.id}>
                      <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{sm.timestamp}</td>
                      <td>
                        <div className="cell-highlight">{sm.itemName}</div>
                        <div className="cell-code">{sm.itemCode}</div>
                      </td>
                      <td>
                        <span className={`status-pill ${sm.movementType.includes('Issue') ? 'completed' : 'pending'}`}>
                          {sm.movementType}
                        </span>
                      </td>
                      <td className="cell-amount tabular-nums">
                        {sm.qty} {sm.uom}
                      </td>
                      <td className="cell-code">{sm.referenceNo}</td>
                      <td>{sm.user}</td>
                      <td>{sm.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
