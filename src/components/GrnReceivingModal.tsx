// Goods Receipt Note (GRN) Receiving Desk Modal
// Implements PRD FR-018: delivery verification, discrepancy tracking, and warehouse shelf assignment

import React, { useState, useEffect } from 'react';
import { X, PackageCheck, AlertTriangle, CheckCircle, Truck, MapPin } from 'lucide-react';
import { industrialStore } from '../services/store';
import { FileAttachmentPicker, AttachedFileMeta } from './FileAttachmentPicker';
import { NativeModalDialog } from './project-detail/NativeModalDialog';

interface GrnReceivingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialPoNumber?: string;
}

export const GrnReceivingModal: React.FC<GrnReceivingModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialPoNumber
}) => {
  const purchaseOrders = industrialStore.getPurchaseOrders().filter(
    p => p.status === 'Approved' || p.status === 'Issued'
  );
  const [selectedPoNumber, setSelectedPoNumber] = useState(initialPoNumber || purchaseOrders[0]?.poNumber || '');
  const [challanNumber, setChallanNumber] = useState('DC-2026-' + Math.floor(Math.random() * 8999 + 1000));
  const [warehouseLocation, setWarehouseLocation] = useState('Peenya Yard - Bay A-1');
  const [receivedBy, setReceivedBy] = useState(industrialStore.getCurrentUser()?.name || 'Gururaj P. (Stores)');
  const [photoFile, setPhotoFile] = useState<AttachedFileMeta | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const selectedPO = purchaseOrders.find(p => p.poNumber === selectedPoNumber) || purchaseOrders[0];

  const [items, setItems] = useState<Array<{
    itemName: string;
    orderedQty: number;
    receivedQty: number;
    acceptedQty: number;
    rejectedQty: number;
    discrepancyNote: string;
  }>>([]);

  useEffect(() => {
    if (!isOpen) return;
    const openPos = industrialStore.getPurchaseOrders().filter(
      p => p.status === 'Approved' || p.status === 'Issued'
    );
    const firstPo = (initialPoNumber && openPos.find(p => p.poNumber === initialPoNumber)) || openPos[0];
    setSelectedPoNumber(firstPo?.poNumber || '');
    setChallanNumber('DC-2026-' + Math.floor(Math.random() * 8999 + 1000));
    setReceivedBy(industrialStore.getCurrentUser()?.name || 'Gururaj P. (Stores)');
    setPhotoFile(null);
    setErrorMsg('');
    setItems(
      firstPo
        ? firstPo.items.map(it => ({
            itemName: it.itemName,
            orderedQty: it.qty,
            receivedQty: it.qty,
            acceptedQty: it.qty,
            rejectedQty: 0,
            discrepancyNote: ''
          }))
        : []
    );
  }, [isOpen, initialPoNumber]);

  if (!isOpen) return null;

  const handlePoChange = (poNum: string) => {
    setSelectedPoNumber(poNum);
    const found = purchaseOrders.find(p => p.poNumber === poNum);
    if (found) {
      setItems(found.items.map(it => ({
        itemName: it.itemName,
        orderedQty: it.qty,
        receivedQty: it.qty,
        acceptedQty: it.qty,
        rejectedQty: 0,
        discrepancyNote: ''
      })));
    }
  };

  const handleCompleteGRN = () => {
    setErrorMsg('');
    if (!selectedPO || items.length === 0) return;
    if (!challanNumber.trim() || !receivedBy.trim()) {
      setErrorMsg('Supplier Delivery Challan No. and Receiving Storekeeper Name are required.');
      return;
    }
    for (const it of items) {
      if (it.receivedQty < 0 || it.acceptedQty < 0 || it.rejectedQty < 0) {
        setErrorMsg(`Quantities for "${it.itemName}" cannot be negative.`);
        return;
      }
      if (it.acceptedQty + it.rejectedQty > it.receivedQty) {
        setErrorMsg(`Accepted + Rejected qty cannot exceed Delivered qty for "${it.itemName}".`);
        return;
      }
      if (it.rejectedQty > 0 && !it.discrepancyNote.trim()) {
        setErrorMsg(`Please enter a Discrepancy / Rejection Reason for rejected units of "${it.itemName}".`);
        return;
      }
    }

    const res = industrialStore.createGoodsReceiptNote({
      poNumber: selectedPoNumber,
      supplierName: selectedPO.supplierName,
      challanNumber: challanNumber.trim(),
      warehouseLocation,
      receivedBy: receivedBy.trim(),
      photoAttachment: photoFile
        ? {
            id: `grn-att-${Date.now()}`,
            name: photoFile.name,
            type: photoFile.type === 'image' ? 'image' : 'document',
            uploadedAt: new Date().toISOString().split('T')[0],
            uploadedBy: receivedBy.trim(),
            size: photoFile.size,
            fileData: photoFile.dataUrl
          }
        : undefined,
      items
    });

    if (!res.success) {
      setErrorMsg(res.error || 'Failed to record delivery receipt.');
      return;
    }

    if (onSuccess) onSuccess();
    onClose();
  };

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={onClose}
      ariaLabelledBy="grn-receiving-dialog-title"
      className="modal-card"
      style={{ maxWidth: '680px', padding: 0 }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Truck size={18} />
            </div>
            <div>
              <h1 id="grn-receiving-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Receive Supplier Delivery (GRN)
              </h1>
              <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px', display: 'block' }}>
                Check what arrived against the Purchase Order and pick where to store it
              </span>
            </div>
          </div>
          <button type="button" className="modal-close-btn" aria-label="Close delivery receipt dialog" onClick={onClose}>×</button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {errorMsg && (
            <div role="alert" style={{ padding: '10px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '12px', fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Select Issued Purchase Order</label>
              <select
                className="form-select"
                value={selectedPoNumber}
                onChange={e => handlePoChange(e.target.value)}
              >
                {purchaseOrders.map(p => (
                  <option key={p.id} value={p.poNumber}>
                    {p.poNumber} — {p.supplierName} ({p.projectCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Supplier Delivery Challan (DC / Invoice No)</label>
              <input
                type="text"
                className="form-input"
                value={challanNumber}
                onChange={e => setChallanNumber(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Storage Warehouse & Bay Location</label>
              <select
                className="form-select"
                value={warehouseLocation}
                onChange={e => setWarehouseLocation(e.target.value)}
              >
                <option value="Peenya Yard - Bay A-1">Peenya Yard - Bay A-1 (Heavy Plates)</option>
                <option value="Peenya Yard - Rack H-04">Peenya Yard - Rack H-04 (Seals & Hydraulics)</option>
                <option value="Bangalore Central - Shelf B-3">Bangalore Central - Shelf B-3 (Bearings)</option>
                <option value="Bangalore Central - Secure Tool Room">Bangalore Central - Secure Tool Room (Spindles/Carbide)</option>
                <option value="Peenya Yard - Bay D Consumables">Peenya Yard - Bay D (Welding Electrodes)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Receiving Storekeeper Name</label>
              <input
                type="text"
                className="form-input"
                value={receivedBy}
                onChange={e => setReceivedBy(e.target.value)}
              />
            </div>
          </div>

          {/* Line Items Discrepancy Inspection */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Item Verification & Quality Inspection
            </div>

            {purchaseOrders.length === 0 ? (
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '18px', textAlign: 'center', fontSize: '12.5px', color: '#64748b' }}>
                No open Approved or Issued Purchase Orders are currently awaiting warehouse delivery. Issue or approve a PO in Procurement first.
              </div>
            ) : items.map((it, idx) => (
              <div 
                key={idx} 
                style={{
                  background: 'var(--bg-secondary)',
                  padding: '14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  marginBottom: '10px'
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>
                  {it.itemName}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Ordered Qty</label>
                    <input type="number" disabled className="form-input" value={it.orderedQty} style={{ opacity: 0.7 }} />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Delivered Qty</label>
                    <input
                      type="number"
                      min={0}
                      className="form-input"
                      value={it.receivedQty}
                      onChange={e => {
                        const val = Math.max(0, Number(e.target.value));
                        const updated = [...items];
                        updated[idx].receivedQty = val;
                        updated[idx].rejectedQty = Math.min(updated[idx].rejectedQty, val);
                        updated[idx].acceptedQty = Math.max(0, val - updated[idx].rejectedQty);
                        setItems(updated);
                      }}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ color: 'var(--color-emerald)' }}>Accepted</label>
                    <input
                      type="number"
                      min={0}
                      max={it.receivedQty}
                      className="form-input"
                      value={it.acceptedQty}
                      onChange={e => {
                        const val = Math.max(0, Math.min(it.receivedQty, Number(e.target.value)));
                        const updated = [...items];
                        updated[idx].acceptedQty = val;
                        updated[idx].rejectedQty = Math.max(0, updated[idx].receivedQty - val);
                        setItems(updated);
                      }}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ color: 'var(--color-red)' }}>Damaged/Reject</label>
                    <input
                      type="number"
                      min={0}
                      max={it.receivedQty}
                      className="form-input"
                      value={it.rejectedQty}
                      onChange={e => {
                        const val = Math.max(0, Math.min(it.receivedQty, Number(e.target.value)));
                        const updated = [...items];
                        updated[idx].rejectedQty = val;
                        updated[idx].acceptedQty = Math.max(0, updated[idx].receivedQty - val);
                        setItems(updated);
                      }}
                    />
                  </div>
                </div>

                {it.rejectedQty > 0 && (
                  <div className="form-group">
                    <label className="form-label" style={{ color: 'var(--color-red)', fontSize: '11.5px' }}>
                      Discrepancy / Rejection Reason (Required)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Dented edge, failed ultrasonic thickness check, missing mill certificate"
                      value={it.discrepancyNote}
                      onChange={e => {
                        const updated = [...items];
                        updated[idx].discrepancyNote = e.target.value;
                        setItems(updated);
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="form-group">
            <label className="form-label">Attach Challan / Unloading Inspection Photo (Optional)</label>
            <FileAttachmentPicker
              value={photoFile}
              onChange={setPhotoFile}
              placeholder="Attach signed challan scan or unloading photo..."
              allowCamera={true}
              compact={true}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleCompleteGRN} disabled={!selectedPO || items.length === 0}>
            <PackageCheck size={15} />
            <span>Save Delivery Receipt</span>
          </button>
        </div>
      </div>
    </NativeModalDialog>
  );
};
