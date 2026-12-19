// Inventory & Stock Ledger Module
// Stock on hand, warehouse locations, smart stock checking, and traceable movement ledger

import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Search,
  CheckCircle,
  AlertTriangle,
  History,
  Lock,
  ArrowRight,
  Send,
  Download,
  Plus,
  CheckCircle2,
  Filter,
  FileSpreadsheet
} from 'lucide-react';
import { InventoryItem, StockMovement, NavigationIntent } from '../types';
import { industrialStore } from '../services/store';
import { useToast } from '../components/ui/ToastContext';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';

interface InventoryModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const InventoryModule: React.FC<InventoryModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const { showToast, confirmAction } = useToast();
  const [activeTab, setActiveTab] = useState<'inventory' | 'ledger'>('inventory');
  const [statusFilter, setStatusFilter] = useState<'all' | 'low' | 'out'>('all');
  const [inventory, setInventory] = useState<InventoryItem[]>(industrialStore.getInventory());
  const [movements, setMovements] = useState<StockMovement[]>(industrialStore.getStockMovements());
  const [projects, setProjects] = useState(industrialStore.getProjects());
  const [searchQuery, setSearchQuery] = useState('');
  const [checkModalOpen, setCheckModalOpen] = useState(false);
  const [selectedItemForAction, setSelectedItemForAction] = useState<InventoryItem | null>(null);
  const [actionQty, setActionQty] = useState(1);
  const [targetProjectCode, setTargetProjectCode] = useState(industrialStore.getProjects()[0]?.code || 'LGT-FAB-2026-018');

  const refresh = () => {
    setInventory(industrialStore.getInventory());
    setMovements(industrialStore.getStockMovements());
    setProjects(industrialStore.getProjects());
  };

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      refresh();
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.statusFilter === 'low' || navIntent.statusFilter === 'out' || navIntent.statusFilter === 'all') {
      setActiveTab('inventory');
      setStatusFilter(navIntent.statusFilter);
    }
    onClearIntent?.();
  }, [navIntent]);

  const exportStockCSV = () => {
    const headers = ['Item Code', 'Item Name', 'Category', 'Warehouse Location', 'On Hand', 'Reserved', 'Available', 'UOM', 'Unit Purchase Cost (INR)', 'Total Valuation (INR)'];
    const rows = inventory.map(it => [
      it.code,
      `"${it.name}"`,
      it.category,
      `"${it.warehouseLocation}"`,
      it.onHand,
      it.reserved,
      it.available,
      it.uom,
      it.unitCost,
      it.onHand * it.unitCost
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Warehouse_Inventory_Valuation_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportMovementsCSV = () => {
    const headers = ['Timestamp', 'Item Code', 'Item Name', 'Movement Type', 'Quantity', 'UOM', 'Project Code', 'User', 'Remarks'];
    const rows = movements.map(m => [
      m.timestamp,
      m.itemCode,
      `"${m.itemName}"`,
      m.movementType,
      m.qty,
      m.uom,
      m.projectCode,
      `"${m.user}"`,
      `"${m.remarks}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Stock_Movement_Audit_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredItems = inventory.filter(i => {
    const matchesSearch = 
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.warehouseLocation.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'low') return i.available <= i.minThreshold && i.available > 0;
    if (statusFilter === 'out') return i.available === 0;
    return true;
  });

  const handleRaiseDeficitPR = async () => {
    if (!selectedItemForAction) return;
    const deficit = Math.max(1, actionQty - selectedItemForAction.available);
    const newPr = industrialStore.createRequisition({
      projectCode: targetProjectCode,
      requester: industrialStore.getCurrentUser().name,
      itemName: selectedItemForAction.name,
      qtyRequired: deficit,
      uom: selectedItemForAction.uom,
      dateRequired: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      notes: `Automated PR generated from Yard Stock Check deficit (${deficit} ${selectedItemForAction.uom})`
    });

    refresh();
    setCheckModalOpen(false);
    showToast(`Purchase Requisition ${newPr.prNumber} generated for ${deficit} ${selectedItemForAction.uom}.`, 'success');

    if (onNavigateToTab) {
      const goProc = await confirmAction({
        title: `Requisition ${newPr.prNumber} Created`,
        message: `Generated PR for ${deficit} ${selectedItemForAction.uom} of ${selectedItemForAction.name}. Would you like to open Procurement & POs now?`,
        confirmLabel: 'Open Procurement',
        cancelLabel: 'Stay Here'
      });
      if (goProc) {
        onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' });
      }
    }
  };

  const handleReserve = () => {
    if (!selectedItemForAction) return;
    const reserveAmount = Math.min(actionQty, selectedItemForAction.available);
    if (reserveAmount <= 0) {
      showToast('Zero available stock in warehouse to reserve. Please raise a Purchase Requisition.', 'warning');
      return;
    }
    const ok = industrialStore.reserveStock(selectedItemForAction.id, reserveAmount, targetProjectCode, 'Site Engineer');
    if (ok) {
      showToast(`Reserved ${reserveAmount} ${selectedItemForAction.uom} of ${selectedItemForAction.name} for ${targetProjectCode}.`, 'success');
      refresh();
      setCheckModalOpen(false);
    } else {
      showToast('Insufficient available quantity in warehouse.', 'error');
    }
  };

  const handleIssue = () => {
    if (!selectedItemForAction) return;
    const issueAmount = Math.min(actionQty, selectedItemForAction.available);
    if (issueAmount <= 0) {
      showToast('Zero on-hand stock in warehouse to issue. Please raise a Purchase Requisition.', 'warning');
      return;
    }
    const res = industrialStore.requestMaterialAllocation({
      projectCode: targetProjectCode,
      itemId: selectedItemForAction.id,
      qty: issueAmount,
      purpose: `Peenya Yard stock allocation for ${targetProjectCode}`,
      requester: industrialStore.getCurrentUser().name
    });

    if (res.success) {
      showToast(`${res.message} Approval request routed to Plant Head / Project Head.`, 'success', 'Allocation Requested');
      refresh();
      setCheckModalOpen(false);
    } else {
      showToast(res.message, 'warning');
    }
  };

  // Total valuation calculation
  const totalValuation = inventory.reduce((sum, item) => sum + (item.onHand * item.unitCost), 0);
  const lowStockCount = inventory.filter(i => i.available <= i.minThreshold && i.available > 0).length;
  const outOfStockCount = inventory.filter(i => i.available === 0).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header Controls with Apple Glass Toolbar */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div className="apple-segmented-group" role="tablist" aria-label="Warehouse sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'inventory'}
              className={`apple-segmented-btn ${activeTab === 'inventory' ? 'active' : ''}`}
              onClick={() => setActiveTab('inventory')}
            >
              <Boxes size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
              <span>Warehouse Stock ({inventory.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ledger'}
              className={`apple-segmented-btn ${activeTab === 'ledger' ? 'active' : ''}`}
              onClick={() => setActiveTab('ledger')}
            >
              <History size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
              <span>Stock History ({movements.length})</span>
            </button>
          </div>
        </div>

        <div className="apple-toolbar-right">
          {onNavigateToTab && (
            <button
              type="button"
              className="btn-ghost"
              style={{ borderRadius: '9999px', padding: '6px 14px', fontSize: '12px', border: '1px solid rgba(15,23,42,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => onNavigateToTab('reports')}
              title="Open Warehouse Stock Report"
            >
              <FileSpreadsheet size={13} color="#059669" />
              <span>Stock Report</span>
            </button>
          )}

          {/* Spotlight Search Pill */}
          <div className="search-pill-container" style={{ width: '240px' }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Search SKUs, bins..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Stock Summary Metrics Strip */}
      {activeTab === 'inventory' && (
        <div className="apple-kpi-grid-4">
          <div className="apple-kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow-pill">Total Valuation</span>
              <span className="eyebrow-pill" style={{ color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: '9999px' }}>Yard Assets</span>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
              ₹{(totalValuation / 100000).toFixed(2)} Lakh
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Across Peenya Yard & Central Depot
            </span>
          </div>

          <div className="apple-kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow-pill">Tracked Catalog</span>
              <span className="eyebrow-pill" style={{ color: '#0284c7', background: '#f0f9ff', padding: '2px 7px', borderRadius: '9999px' }}>Mapped</span>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
              {inventory.length} SKUs
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              100% physically barcoded & mapped
            </span>
          </div>

          <div className="apple-kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow-pill">Low Stock Buffer</span>
              <span className={`status-pill ${lowStockCount > 0 ? 'alert' : 'completed'}`} style={{ fontSize: '10px' }}>
                {lowStockCount > 0 ? 'Action Needed' : 'Healthy'}
              </span>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)', color: lowStockCount > 0 ? '#dc2626' : 'var(--color-primary-dark)' }}>
              {lowStockCount} Items
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {lowStockCount > 0 ? 'Below safety threshold limit' : 'Safety buffer healthy'}
            </span>
          </div>

          <div className="apple-kpi-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow-pill">Stockout Zero</span>
              <span className={`status-pill ${outOfStockCount > 0 ? 'alert' : 'completed'}`} style={{ fontSize: '10px' }}>
                {outOfStockCount > 0 ? 'Critical' : 'Zero'}
              </span>
            </div>
            <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)', color: outOfStockCount > 0 ? '#dc2626' : 'var(--color-primary-dark)' }}>
              {outOfStockCount} SKUs
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {outOfStockCount > 0 ? 'Requires immediate vendor PO' : 'All critical items stocked'}
            </span>
          </div>
        </div>
      )}

      {/* View 1: Inventory Directory */}
      {activeTab === 'inventory' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Warehouse Inventory & Locations</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Live verifiable stock counts across Peenya Yard and Bangalore Central Depot
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {/* Segmented Filter Pills */}
              <div className="apple-segmented-group">
                <button
                  className={`apple-segmented-btn ${statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('all')}
                >
                  All ({inventory.length})
                </button>
                <button
                  className={`apple-segmented-btn ${statusFilter === 'low' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('low')}
                >
                  Low Stock ({lowStockCount})
                </button>
                <button
                  className={`apple-segmented-btn ${statusFilter === 'out' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('out')}
                >
                  Stockout ({outOfStockCount})
                </button>
              </div>

              <button className="btn-secondary" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '9999px' }} onClick={exportStockCSV}>
                <Download size={13} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Item Code & Description</th>
                  <th>Category</th>
                  <th>Yard / Shelf Location</th>
                  <th style={{ textAlign: 'right' }}>On-Hand</th>
                  <th style={{ textAlign: 'right' }}>Reserved</th>
                  <th style={{ textAlign: 'right' }}>Available</th>
                  <th style={{ textAlign: 'right' }}>Unit Purchase Cost</th>
                  <th style={{ textAlign: 'center' }}>Allocation Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map(item => {
                  const isLow = item.available <= item.minThreshold;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>
                          {item.code}
                        </div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>{item.name}</div>
                      </td>
                      <td>
                        <span className="status-pill pending" style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                          {item.category}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {item.warehouseLocation}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {item.onHand} {item.uom}
                      </td>
                      <td style={{ textAlign: 'right', color: 'var(--color-amber)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {item.reserved} {item.uom}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, color: isLow ? 'var(--color-red)' : 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums' }}>
                          {item.available} {item.uom}
                        </div>
                        {isLow && (
                          <div style={{ fontSize: '10px', color: 'var(--color-red)', fontWeight: 600, marginTop: '2px' }}>
                            Low Stock
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                        ₹{item.unitCost.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          <button
                            className="btn-lime"
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                            onClick={() => {
                              setSelectedItemForAction(item);
                              setActionQty(1);
                              setCheckModalOpen(true);
                            }}
                          >
                            <Boxes size={13} />
                            <span>Reserve for Job</span>
                          </button>
                          {isLow && (
                            <button
                              className="btn-secondary"
                              style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--color-red)' }}
                              onClick={() => {
                                setSelectedItemForAction(item);
                                setActionQty(Math.max(5, item.minThreshold * 2));
                                setCheckModalOpen(true);
                              }}
                              title="Request new stock purchase"
                            >
                              <Plus size={13} />
                              <span>Order More</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 2: Traceable Stock Movements Ledger */}
      {activeTab === 'ledger' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Traceable Stock Movement Ledger</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Immutable audit trail: receipts, reservations, issues, and yard transfers.
              </div>
            </div>
            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={exportMovementsCSV}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Item Code & Description</th>
                  <th>Movement Type</th>
                  <th style={{ textAlign: 'right' }}>Quantity</th>
                  <th>Project Code</th>
                  <th>Operator / User</th>
                  <th>Remarks & Audit Details</th>
                </tr>
              </thead>
              <tbody>
                {movements.map(m => (
                  <tr key={m.id}>
                    <td style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
                      {m.timestamp}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--color-emerald)' }}>
                        {m.itemCode}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-primary)', marginTop: '1px' }}>{m.itemName}</div>
                    </td>
                    <td>
                      <span className={`status-pill ${
                        m.movementType === 'Receipt (GRN)' ? 'completed' :
                        m.movementType === 'Reservation' ? 'pending' : 'info'
                      }`}>
                        {m.movementType}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                      {m.qty} {m.uom}
                    </td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '12px', color: 'var(--color-slate-900)' }}>
                        {m.projectCode}
                      </span>
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      {m.user}
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--text-tertiary)' }}>
                      {m.remarks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reserve / Issue Modal */}
      <NativeModalDialog
        open={Boolean(checkModalOpen && selectedItemForAction)}
        onClose={() => setCheckModalOpen(false)}
        ariaLabelledBy="inventory-alloc-dialog-title"
        className="modal-card"
        style={{ maxWidth: '520px', width: '94vw', padding: 0 }}
      >
        {selectedItemForAction && (
          <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div className="modal-header">
              <div>
                <h1 id="inventory-alloc-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
                  Allocate Material: {selectedItemForAction.name}
                </h1>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Yard Location: <strong style={{ color: 'var(--color-slate-900)' }}>{selectedItemForAction.warehouseLocation}</strong>
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close material allocation dialog" onClick={() => setCheckModalOpen(false)}>×</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {actionQty > selectedItemForAction.available ? (
                <div style={{ background: 'rgba(239, 68, 68, 0.06)', border: '1px solid rgba(239, 68, 68, 0.2)', padding: '16px', borderRadius: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-red)', fontWeight: 700, fontSize: '13px' }}>
                    <AlertTriangle size={18} color="var(--color-red)" />
                    <span>Yard Shortage: Requested {actionQty} {selectedItemForAction.uom}, only {selectedItemForAction.available} {selectedItemForAction.uom} available</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Immediate deficit of <strong style={{ color: 'var(--color-red)' }}>{actionQty - selectedItemForAction.available} {selectedItemForAction.uom}</strong>. Click below to automatically route a Purchase Requisition to Procurement.
                  </div>
                  <button
                    type="button"
                    className="btn-lime"
                    style={{ alignSelf: 'flex-start', padding: '8px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}
                    onClick={handleRaiseDeficitPR}
                  >
                    <Plus size={14} />
                    <span>Raise Requisition for {actionQty - selectedItemForAction.available} {selectedItemForAction.uom}</span>
                  </button>
                </div>
              ) : (
                <div className="explain-banner" style={{ background: 'rgba(5, 150, 105, 0.06)', border: '1px solid rgba(5, 150, 105, 0.2)' }}>
                  <CheckCircle size={16} color="var(--color-emerald)" />
                  <span style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
                    <strong>Available in Stock:</strong> {selectedItemForAction.available} {selectedItemForAction.uom}. Material is physically ready for site allocation without ordering.
                  </span>
                </div>
              )}

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Project Work Order to Charge</label>
                <select
                  className="form-select"
                  value={targetProjectCode}
                  onChange={e => setTargetProjectCode(e.target.value)}
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.code}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Total Quantity Needed ({selectedItemForAction.uom})</label>
                <input
                  type="number"
                  min={1}
                  className="form-input"
                  value={actionQty}
                  onChange={e => setActionQty(Math.max(1, Number(e.target.value)))}
                />
              </div>
            </div>

            <div className="modal-footer" style={{ justifyContent: 'space-between', marginTop: '10px' }}>
              <button type="button" className="btn-secondary" onClick={() => setCheckModalOpen(false)}>
                Cancel
              </button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  type="button"
                  className="btn-secondary" 
                  onClick={handleReserve}
                  disabled={selectedItemForAction.available <= 0}
                  title="Reserve available yard stock"
                >
                  <Lock size={14} />
                  <span>Reserve {actionQty > selectedItemForAction.available ? `Available (${selectedItemForAction.available})` : 'Stock'}</span>
                </button>
                <button 
                  type="button"
                  className="btn-lime" 
                  onClick={handleIssue}
                  disabled={selectedItemForAction.available <= 0}
                  title="Request material allocation with prior Plant Head approval"
                >
                  <Send size={14} />
                  <span>Allocate (Plant Head Approval)</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </NativeModalDialog>
    </div>
  );
};
