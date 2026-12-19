import React, { useId, useMemo, useRef } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Edit3,
  Eye,
  FileText,
  Layers,
  Lock,
  Mail,
  Paperclip,
  PieChart,
  Plus,
  Receipt,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react';
import {
  BusinessVertical,
  CustomerInvoice,
  InventoryItem,
  Project,
  ProjectStage,
  ProjectStageTask,
  PurchaseOrder,
  TaskProofAttachment,
  UserProfile,
  VerticalStageTemplateDef
} from '../../types';
import { AttachedFileMeta, FileAttachmentPicker } from '../FileAttachmentPicker';
import { FilePreviewData } from '../FilePreviewModal';
import { NativeModalDialog } from './NativeModalDialog';
import { CrmDatePicker } from '../ui/CrmDatePicker';
import { CrmPopover } from '../ui/CrmPopover';
import { anchorTriggerStyle, buildSafeAnchorName } from '../../utils/popoverPosition';
import { formatLakhs } from './helpers';

export interface ProjectSubModalsProps {
  liveProject: Project;
  currentUser: UserProfile | null;
  isDirector: boolean;
  projectStages: ProjectStage[];
  masterInventory: InventoryItem[];
  invoices: CustomerInvoice[];
  totalSpent: number;
  utilization: number;
  contractPoValue: number;
  totalInvoicedAmount: number;
  remainingUninvoicedBalance: number;

  // 1. Yard Allocation
  isAllocModalOpen: boolean;
  setIsAllocModalOpen: (v: boolean) => void;
  selectedAllocItemId: string;
  setSelectedAllocItemId: (v: string) => void;
  allocQty: number;
  setAllocQty: (v: number) => void;
  allocPurpose: string;
  setAllocPurpose: (v: string) => void;
  allocSearchQuery: string;
  setAllocSearchQuery: (v: string) => void;
  isAllocDropdownOpen: boolean;
  setIsAllocDropdownOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allocComboboxRef: React.RefObject<HTMLDivElement | null>;
  onCreateAllocation: (e: React.FormEvent) => void;

  // 2. Purchase Requisition
  isPurchaseModalOpen: boolean;
  setIsPurchaseModalOpen: (v: boolean) => void;
  purCategory: 'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical' | 'Hardware';
  setPurCategory: (v: 'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical' | 'Hardware') => void;
  purMaterial: string;
  setPurMaterial: (v: string) => void;
  purPartNo: string;
  setPurPartNo: (v: string) => void;
  purQty: number;
  setPurQty: (v: number) => void;
  purUom: string;
  setPurUom: (v: string) => void;
  purRate: number;
  setPurRate: (v: number) => void;
  purGstNumber: string;
  setPurGstNumber: (v: string) => void;
  purSupplier: string;
  setPurSupplier: (v: string) => void;
  onCreateStandardizedPurchase: (e: React.FormEvent) => void;

  // 3. Add Stage
  isAddStageModalOpen: boolean;
  setIsAddStageModalOpen: (v: boolean) => void;
  newStageTitle: string;
  setNewStageTitle: (v: string) => void;
  newStageDesc: string;
  setNewStageDesc: (v: string) => void;
  newStageBudget: number;
  setNewStageBudget: (v: number) => void;
  onCreateStage: (e: React.FormEvent) => void;

  // 4. Edit Stage
  isEditStageModalOpen: boolean;
  setIsEditStageModalOpen: (v: boolean) => void;
  editStageId: string;
  editStageTitle: string;
  setEditStageTitle: (v: string) => void;
  editStageDesc: string;
  setEditStageDesc: (v: string) => void;
  editStageBudget: number;
  setEditStageBudget: (v: number) => void;
  editStageStatus: 'Pending' | 'In Progress' | 'Completed';
  setEditStageStatus: (v: 'Pending' | 'In Progress' | 'Completed') => void;
  onSaveEditStage: (e: React.FormEvent) => void;
  onMoveStage: (stageId: string, dir: 'up' | 'down') => void;

  // 5. Vertical SOP Templates
  isVerticalSOPModalOpen: boolean;
  setIsVerticalSOPModalOpen: (v: boolean) => void;
  selectedSOPVertical: BusinessVertical;
  verticalTemplates: VerticalStageTemplateDef[];
  isAddingTemplateStage: boolean;
  setIsAddingTemplateStage: (v: boolean) => void;
  tmplStageTitle: string;
  setTmplStageTitle: (v: string) => void;
  tmplStageDesc: string;
  setTmplStageDesc: (v: string) => void;
  tmplStageWeight: number;
  setTmplStageWeight: (v: number) => void;
  onSelectSOPVerticalTab: (v: BusinessVertical) => void;
  onAddStageToTemplate: (e: React.FormEvent) => void;
  onDeleteStageFromTemplate: (id: string) => void;
  onResetVerticalTemplate: () => void;
  onSaveVerticalTemplate: () => void;
  onApplyTemplateToCurrentProject: () => void;

  // 6. Task Proof Verification
  taskForProofModal: { stageId: string; task: ProjectStageTask } | null;
  setTaskForProofModal: (v: { stageId: string; task: ProjectStageTask } | null) => void;
  taskProofAttachedFile: AttachedFileMeta | null;
  setTaskProofAttachedFile: (v: AttachedFileMeta | null) => void;
  proofFileName: string;
  setProofFileName: (v: string) => void;
  proofFileType: 'image' | 'document' | 'report';
  setProofFileType: (v: 'image' | 'document' | 'report') => void;
  proofAutoSignOff: boolean;
  setProofAutoSignOff: (v: boolean) => void;
  onSaveProofModal: (e: React.FormEvent) => void;

  // 7. View Attached Proof
  viewingProofAttachment: { task: ProjectStageTask; attachment: TaskProofAttachment } | null;
  setViewingProofAttachment: (v: { task: ProjectStageTask; attachment: TaskProofAttachment } | null) => void;
  setViewingFilePreview: (v: FilePreviewData | null) => void;

  // 8. Budget Manager
  isBudgetManagerOpen: boolean;
  setIsBudgetManagerOpen: (v: boolean) => void;
  managerBudgetMode: 'Whole Project' | 'Stage-Wise';
  setManagerBudgetMode: (v: 'Whole Project' | 'Stage-Wise') => void;
  managerTotalBudget: number;
  setManagerTotalBudget: (v: number) => void;
  managerStageBudgets: { id: string; title: string; budget: number }[];
  setManagerStageBudgets: (v: { id: string; title: string; budget: number }[]) => void;
  onSmartDistributeSOP: () => void;
  onEqualSplit: () => void;
  onNormalizeManagerBudgets: () => void;
  onSaveBudgetManager: (e: React.FormEvent) => void;

  // 9. Budget Breach Safety Lock
  isBudgetBreachModalOpen: boolean;
  setIsBudgetBreachModalOpen: (v: boolean) => void;
  directorNewBudgetCap: number;
  setDirectorNewBudgetCap: (v: number) => void;
  directorBudgetRemark: string;
  setDirectorBudgetRemark: (v: string) => void;
  nonDirectorReqBudget: number;
  setNonDirectorReqBudget: (v: number) => void;
  nonDirectorReqReason: string;
  setNonDirectorReqReason: (v: string) => void;
  onDirectorUpdateBudget: (e: React.FormEvent) => void;
  onNonDirectorRequestBudgetIncrease: (e: React.FormEvent) => void;

  // 10. Upload PO Proof
  proofModalPo: PurchaseOrder | null;
  setProofModalPo: (v: PurchaseOrder | null) => void;
  selectedProofFile: AttachedFileMeta | null;
  setSelectedProofFile: (v: AttachedFileMeta | null) => void;
  proofNotes: string;
  setProofNotes: (v: string) => void;
  onSaveProofOfPurchase: (e: React.FormEvent) => void;

  // 11. Create Customer Invoice
  isCreateInvoiceModalOpen: boolean;
  setIsCreateInvoiceModalOpen: (v: boolean) => void;
  invoicingMode: 'milestone' | 'remaining';
  setInvoicingMode: (v: 'milestone' | 'remaining') => void;
  invStageId: string;
  setInvStageId: (v: string) => void;
  invMilestoneTitle: string;
  setInvMilestoneTitle: (v: string) => void;
  invBaseAmount: number;
  setInvBaseAmount: (v: number) => void;
  invTaxRate: number;
  setInvTaxRate: (v: number) => void;
  invDueDate: string;
  setInvDueDate: (v: string) => void;
  onGenerateCustomerInvoice: (e: React.FormEvent) => void;

  // 12. Share Invoice via Email
  emailShareModalInvoice: CustomerInvoice | null;
  setEmailShareModalInvoice: (v: CustomerInvoice | null) => void;
  emailRecipientInput: string;
  setEmailRecipientInput: (v: string) => void;
  onSendEmailClient: (inv: CustomerInvoice) => void;
}

export const ProjectSubModals: React.FC<ProjectSubModalsProps> = (p) => {
  const { liveProject, projectStages, masterInventory, invoices } = p;
  const allocTriggerRef = useRef<HTMLButtonElement>(null);
  const allocReactId = useId();
  const allocAnchor = useMemo(() => buildSafeAnchorName('alloc-sku', allocReactId), [allocReactId]);

  const selectedAllocItem = masterInventory.find(i => i.id === p.selectedAllocItemId) || masterInventory[0];
  const allocFiltered = masterInventory.filter(item => {
    const q = p.allocSearchQuery.trim().toLowerCase();
    return (
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.warehouseLocation.toLowerCase().includes(q)
    );
  });

  const purSubtotal = p.purQty * p.purRate;
  const purTax = Math.round(purSubtotal * 0.18);
  const purTotal = purSubtotal + purTax;

  const managerAllocatedSum = p.managerStageBudgets.reduce((sum, s) => sum + (s.budget || 0), 0);
  const managerVariance = managerAllocatedSum - p.managerTotalBudget;
  const isManagerBalanced = managerVariance === 0;

  return (
    <>
      {/* 1. Allocate Material from Master Stock Yard */}
      <NativeModalDialog
        open={p.isAllocModalOpen}
        onClose={() => p.setIsAllocModalOpen(false)}
        ariaLabelledBy="pdm-alloc-title"
        style={{ '--pdm-sub-width': '580px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div>
            <h1 id="pdm-alloc-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
              Allocate Material from Yard Stock
            </h1>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Assign physical stores inventory to {liveProject.code}
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close yard allocation dialog"
            onClick={() => p.setIsAllocModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onCreateAllocation} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div style={{ position: 'relative' }} ref={p.allocComboboxRef}>
              <div className="form-label" style={{ marginBottom: '5px' }}>
                <span>Select Material *</span>
                <span className="form-hint">{masterInventory.length} SKUs in Peenya Yard</span>
              </div>

              <button
                ref={allocTriggerRef}
                type="button"
                aria-expanded={p.isAllocDropdownOpen}
                onClick={() => p.setIsAllocDropdownOpen(prev => !prev)}
                className="form-input"
                style={{
                  ...anchorTriggerStyle(allocAnchor),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  gap: '8px'
                }}
              >
                {selectedAllocItem ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                    <span className="pdm-code-chip">{selectedAllocItem.code}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                      {selectedAllocItem.name}
                    </span>
                    <span className="num-val" style={{ marginLeft: 'auto', fontSize: '11.5px', color: selectedAllocItem.available > 0 ? '#059669' : '#dc2626' }}>
                      {selectedAllocItem.available} {selectedAllocItem.uom}
                    </span>
                  </span>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>Search or select yard item...</span>
                )}
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  style={{
                    color: 'var(--text-muted)',
                    transform: p.isAllocDropdownOpen ? 'rotate(180deg)' : undefined,
                    transition: 'transform 0.16s ease'
                  }}
                />
              </button>

              <CrmPopover
                open={p.isAllocDropdownOpen}
                onOpenChange={(next) => p.setIsAllocDropdownOpen(next)}
                triggerRef={allocTriggerRef}
                anchorName={allocAnchor}
                role="listbox"
                ariaLabel="Yard stock material items"
                style={{
                  width: 'min(520px, calc(100vw - 40px))',
                  maxWidth: '520px',
                  padding: 0,
                  overflow: 'hidden'
                }}
              >
                <div style={{ padding: '8px 10px', borderBottom: '1px solid rgba(94, 32, 4, 0.08)', display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)' }}>
                  <Search size={14} color="var(--text-muted)" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Search yard stock"
                    placeholder="Search name, SKU, category..."
                    value={p.allocSearchQuery}
                    onChange={e => p.setAllocSearchQuery(e.target.value)}
                    style={{ border: 'none', outline: 'none', background: 'transparent', width: '100%', fontSize: '12.5px' }}
                  />
                </div>
                <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                  {allocFiltered.length === 0 ? (
                    <div style={{ padding: '18px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                      No matching items in yard.
                    </div>
                  ) : (
                    allocFiltered.map(item => {
                      const isSelected = item.id === p.selectedAllocItemId;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            p.setSelectedAllocItemId(item.id);
                            p.setIsAllocDropdownOpen(false);
                            p.setAllocSearchQuery('');
                          }}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '9px 12px',
                            borderBottom: '1px solid rgba(94, 32, 4, 0.06)',
                            background: isSelected ? 'var(--color-pill-mint-bg)' : '#ffffff',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px'
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span className="pdm-code-chip">{item.code}</span>
                              <strong style={{ fontSize: '12.5px', color: isSelected ? 'var(--color-pill-mint-text)' : 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.name}
                              </strong>
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {item.category} · {item.warehouseLocation} · ₹{item.unitCost.toLocaleString('en-IN')}/{item.uom}
                            </div>
                          </div>
                          <span className="num-val" style={{ fontSize: '11.5px', color: item.available > 0 ? '#059669' : '#dc2626', flexShrink: 0 }}>
                            {item.available} {item.uom}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </CrmPopover>
            </div>

            {selectedAllocItem && (
              <div className="pdm-kpi-grid-4" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                <div className="pdm-mini-stat">
                  <span className="eyebrow-pill">Available</span>
                  <strong className="num-val">{selectedAllocItem.available} {selectedAllocItem.uom}</strong>
                </div>
                <div className="pdm-mini-stat">
                  <span className="eyebrow-pill">Unit Rate</span>
                  <strong className="num-val">₹{selectedAllocItem.unitCost.toLocaleString('en-IN')}</strong>
                </div>
                <div className="pdm-mini-stat is-good">
                  <span className="eyebrow-pill">Estimated Debit</span>
                  <strong className="num-val">₹{(p.allocQty * selectedAllocItem.unitCost).toLocaleString('en-IN')}</strong>
                </div>
              </div>
            )}

            <div className="pdm-two-col">
              <div className="form-group">
                <label htmlFor="pdm-alloc-qty" className="form-label">
                  Quantity *
                </label>
                <input
                  id="pdm-alloc-qty"
                  type="number"
                  className="form-input"
                  min={1}
                  value={p.allocQty}
                  onChange={e => p.setAllocQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-alloc-approver" className="form-label">
                  Approver
                </label>
                <input
                  id="pdm-alloc-approver"
                  type="text"
                  className="form-input"
                  value={`Plant Head (${liveProject.owner})`}
                  disabled
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="pdm-alloc-purpose" className="form-label">
                Purpose / Stage Consumption Note
              </label>
              <input
                id="pdm-alloc-purpose"
                type="text"
                className="form-input"
                placeholder="e.g. Foundation reinforcement assembly"
                value={p.allocPurpose}
                onChange={e => p.setAllocPurpose(e.target.value)}
              />
            </div>

            <div className="explain-banner">
              <ShieldCheck size={16} color="#15803d" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>
                Routed to Plant Head <strong>{liveProject.owner}</strong> for approval before stock debit.
              </span>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsAllocModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              Submit Allocation Request
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 2. Standardized Purchase Requisition */}
      <NativeModalDialog
        open={p.isPurchaseModalOpen}
        onClose={() => p.setIsPurchaseModalOpen(false)}
        ariaLabelledBy="pdm-pur-title"
        style={{ '--pdm-sub-width': '640px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div>
            <h1 id="pdm-pur-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
              Project Purchase Requisition
            </h1>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Standardized request with GST &amp; part tracking for {liveProject.code}
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close purchase requisition dialog"
            onClick={() => p.setIsPurchaseModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onCreateStandardizedPurchase} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
              <div className="form-group">
                <label htmlFor="pdm-pur-cat" className="form-label">Category *</label>
                <select
                  id="pdm-pur-cat"
                  className="form-select"
                  value={p.purCategory}
                  onChange={e => p.setPurCategory(e.target.value as any)}
                >
                  <option value="Hardware">Hardware &amp; Fasteners</option>
                  <option value="Raw Material">Raw Material</option>
                  <option value="Spare Part">Spare Part / Bearing</option>
                  <option value="Tooling">Tooling &amp; Inserts</option>
                  <option value="Consumable">Consumable</option>
                  <option value="Electrical">Electrical &amp; Motors</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="pdm-pur-mat" className="form-label">Material Description *</label>
                <input
                  id="pdm-pur-mat"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Grade 8.8 M24 Anchor Bolts"
                  value={p.purMaterial}
                  onChange={e => p.setPurMaterial(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '12px' }}>
              <div className="form-group">
                <label htmlFor="pdm-pur-part" className="form-label">Part No. / SKU *</label>
                <input
                  id="pdm-pur-part"
                  type="text"
                  className="form-input"
                  placeholder="BLT-HT-M24-200"
                  value={p.purPartNo}
                  onChange={e => p.setPurPartNo(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-pur-qty" className="form-label">Quantity *</label>
                <input
                  id="pdm-pur-qty"
                  type="number"
                  className="form-input"
                  min={1}
                  value={p.purQty}
                  onChange={e => p.setPurQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-pur-uom" className="form-label">UOM</label>
                <select id="pdm-pur-uom" className="form-select" value={p.purUom} onChange={e => p.setPurUom(e.target.value)}>
                  <option value="Nos">Nos</option>
                  <option value="Kg">Kg</option>
                  <option value="Meters">Meters</option>
                  <option value="Sets">Sets</option>
                  <option value="Boxes">Boxes</option>
                </select>
              </div>
            </div>

            <div className="pdm-two-col">
              <div className="form-group">
                <label htmlFor="pdm-pur-rate" className="form-label">Unit Rate (₹) *</label>
                <input
                  id="pdm-pur-rate"
                  type="number"
                  className="form-input"
                  min={1}
                  value={p.purRate}
                  onChange={e => p.setPurRate(Math.max(0, parseFloat(e.target.value) || 0))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-pur-gst" className="form-label">Vendor GST Number *</label>
                <input
                  id="pdm-pur-gst"
                  type="text"
                  className="form-input"
                  value={p.purGstNumber}
                  onChange={e => p.setPurGstNumber(e.target.value.toUpperCase())}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="pdm-pur-supplier" className="form-label">Vendor / Supplier Name</label>
              <input
                id="pdm-pur-supplier"
                type="text"
                className="form-input"
                placeholder="e.g. Sundram Fasteners Ltd."
                value={p.purSupplier}
                onChange={e => p.setPurSupplier(e.target.value)}
              />
            </div>

            <div className="pdm-kpi-grid-4" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="pdm-mini-stat">
                <span className="eyebrow-pill">Base Amount</span>
                <strong className="num-val">₹{purSubtotal.toLocaleString('en-IN')}</strong>
              </div>
              <div className="pdm-mini-stat">
                <span className="eyebrow-pill">GST (18%)</span>
                <strong className="num-val">+₹{purTax.toLocaleString('en-IN')}</strong>
              </div>
              <div className="pdm-mini-stat is-good">
                <span className="eyebrow-pill">Total Cost</span>
                <strong className="num-val" style={{ color: '#059669' }}>₹{purTotal.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsPurchaseModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              Submit for Approval
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 3. Add Project Stage */}
      <NativeModalDialog
        open={p.isAddStageModalOpen}
        onClose={() => p.setIsAddStageModalOpen(false)}
        ariaLabelledBy="pdm-add-stage-title"
        style={{ '--pdm-sub-width': '520px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div>
            <h1 id="pdm-add-stage-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
              Add Project Stage
            </h1>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Append a milestone gate to {liveProject.code}
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close add stage dialog"
            onClick={() => p.setIsAddStageModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onCreateStage} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="pdm-add-stage-name" className="form-label">Stage Title *</label>
              <input
                id="pdm-add-stage-name"
                type="text"
                className="form-input"
                placeholder="e.g. Pre-Commissioning Vibration Analysis"
                value={p.newStageTitle}
                onChange={e => p.setNewStageTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="pdm-add-stage-desc" className="form-label">Objective / Description</label>
              <textarea
                id="pdm-add-stage-desc"
                className="form-textarea"
                rows={3}
                placeholder="Verification checklist and engineering scope..."
                value={p.newStageDesc}
                onChange={e => p.setNewStageDesc(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="pdm-add-stage-budget" className="form-label">
                <span>Allocated Budget (₹) *</span>
                <span className="form-hint">{formatLakhs(p.newStageBudget, 2)}</span>
              </label>
              <input
                id="pdm-add-stage-budget"
                type="number"
                className="form-input"
                value={p.newStageBudget}
                onChange={e => p.setNewStageBudget(Number(e.target.value))}
                min={0}
                step={10000}
                required
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsAddStageModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              <Plus size={14} aria-hidden="true" />
              <span>Create Stage</span>
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 4. Edit Milestone Stage */}
      <NativeModalDialog
        open={p.isEditStageModalOpen}
        onClose={() => p.setIsEditStageModalOpen(false)}
        ariaLabelledBy="pdm-edit-stage-title"
        style={{ '--pdm-sub-width': '540px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Edit3 size={16} color="#c2410c" aria-hidden="true" />
            <div>
              <h1 id="pdm-edit-stage-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                Edit Milestone Stage
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {liveProject.code}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close edit stage dialog"
            onClick={() => p.setIsEditStageModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onSaveEditStage} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div className="form-group">
              <label htmlFor="pdm-edit-stage-name" className="form-label">Stage Name *</label>
              <input
                id="pdm-edit-stage-name"
                type="text"
                className="form-input"
                value={p.editStageTitle}
                onChange={e => p.setEditStageTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="form-group">
              <label htmlFor="pdm-edit-stage-desc" className="form-label">Scope Description</label>
              <textarea
                id="pdm-edit-stage-desc"
                className="form-textarea"
                rows={3}
                value={p.editStageDesc}
                onChange={e => p.setEditStageDesc(e.target.value)}
              />
            </div>

            <div className="pdm-two-col">
              <div className="form-group">
                <label htmlFor="pdm-edit-stage-budget" className="form-label">
                  <span>Budget Cap (₹)</span>
                  <span className="form-hint">{formatLakhs(p.editStageBudget, 2)}</span>
                </label>
                <input
                  id="pdm-edit-stage-budget"
                  type="number"
                  className="form-input"
                  value={p.editStageBudget}
                  onChange={e => p.setEditStageBudget(Number(e.target.value))}
                  min={0}
                  step={10000}
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-edit-stage-status" className="form-label">Status</label>
                <select
                  id="pdm-edit-stage-status"
                  className="form-select"
                  value={p.editStageStatus}
                  onChange={e => p.setEditStageStatus(e.target.value as any)}
                >
                  <option value="Pending">Pending (Upcoming)</option>
                  <option value="In Progress">In Progress (Active)</option>
                  <option value="Completed">Completed (Signed Off)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--bg-card-subtle)', borderRadius: '8px', border: '1px solid rgba(94, 32, 4, 0.09)' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Roadmap Order</span>
              <div className="pdm-actions-row">
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => p.onMoveStage(p.editStageId, 'up')}>
                  Shift Earlier
                </button>
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => p.onMoveStage(p.editStageId, 'down')}>
                  Shift Later
                </button>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsEditStageModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              Save Updates
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 5. Vertical SOP Templates */}
      <NativeModalDialog
        open={p.isVerticalSOPModalOpen}
        onClose={() => p.setIsVerticalSOPModalOpen(false)}
        ariaLabelledBy="pdm-sop-title"
        style={{ '--pdm-sub-width': '760px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BookOpen size={17} color="#c2410c" aria-hidden="true" />
            <div>
              <h1 id="pdm-sop-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                Vertical Milestone SOP Templates
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Configure standard stage blueprints per business vertical
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close SOP templates dialog"
            onClick={() => p.setIsVerticalSOPModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div style={{ padding: '10px 24px', borderBottom: '1px solid rgba(94, 32, 4, 0.08)', background: 'var(--bg-secondary)', overflowX: 'auto', flexShrink: 0 }}>
          <div className="apple-segmented-group" role="tablist" aria-label="Business vertical templates">
            {(['Civil Construction', 'Machine Repair & Selling', 'Fabrication', 'Machine Shop'] as BusinessVertical[]).map(vert => (
              <button
                key={vert}
                type="button"
                role="tab"
                aria-selected={p.selectedSOPVertical === vert}
                className={`apple-segmented-btn ${p.selectedSOPVertical === vert ? 'active' : ''}`}
                onClick={() => p.onSelectSOPVerticalTab(vert)}
              >
                {vert}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-body" style={{ flex: 1 }}>
          <div className="pdm-section-head">
            <span style={{ fontSize: '12.5px', fontWeight: 700 }}>
              {p.selectedSOPVertical} Stages ({p.verticalTemplates.length})
            </span>
            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={() => p.setIsAddingTemplateStage(!p.isAddingTemplateStage)}
            >
              <Plus size={12} aria-hidden="true" />
              <span>{p.isAddingTemplateStage ? 'Close Form' : 'Add Stage to Blueprint'}</span>
            </button>
          </div>

          {p.isAddingTemplateStage && (
            <form
              onSubmit={p.onAddStageToTemplate}
              style={{
                background: 'var(--bg-card-subtle)',
                border: '1px dashed rgba(194, 65, 12, 0.35)',
                borderRadius: '10px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: '10px' }}>
                <div className="form-group">
                  <label htmlFor="pdm-tmpl-title" className="form-label">Stage Title *</label>
                  <input
                    id="pdm-tmpl-title"
                    type="text"
                    className="form-input"
                    value={p.tmplStageTitle}
                    onChange={e => p.setTmplStageTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pdm-tmpl-wt" className="form-label">Weight %</label>
                  <input
                    id="pdm-tmpl-wt"
                    type="number"
                    className="form-input"
                    min={1}
                    max={100}
                    value={p.tmplStageWeight}
                    onChange={e => p.setTmplStageWeight(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="pdm-tmpl-desc" className="form-label">Description</label>
                <input
                  id="pdm-tmpl-desc"
                  type="text"
                  className="form-input"
                  value={p.tmplStageDesc}
                  onChange={e => p.setTmplStageDesc(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                <button type="button" className="btn-secondary pdm-btn-compact" onClick={() => p.setIsAddingTemplateStage(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-lime pdm-btn-compact">
                  Add Stage
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {p.verticalTemplates.map((t, idx) => (
              <div
                key={t.id || idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: 'var(--bg-card-subtle)',
                  border: '1px solid rgba(94, 32, 4, 0.09)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                  <span className="pdm-code-chip">0{idx + 1}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 600 }}>{t.title}</div>
                    {t.description && (
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.description}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  <span className="status-pill completed">{t.budgetWeight || 20}%</span>
                  <span className="status-pill neutral">{t.tasks?.length || 0} tasks</span>
                  {p.verticalTemplates.length > 1 && (
                    <button
                      type="button"
                      className="pdm-icon-btn is-danger"
                      aria-label={`Remove ${t.title}`}
                      onClick={() => p.onDeleteStageFromTemplate(t.id)}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button type="button" className="btn-ghost pdm-btn-compact" onClick={p.onResetVerticalTemplate}>
            Reset to Baseline
          </button>
          <div className="pdm-actions-row">
            <button type="button" className="btn-secondary" onClick={p.onSaveVerticalTemplate}>
              Save as Default
            </button>
            <button type="button" className="btn-lime" onClick={p.onApplyTemplateToCurrentProject}>
              <Rocket size={13} aria-hidden="true" />
              <span>Apply to Project</span>
            </button>
          </div>
        </div>
      </NativeModalDialog>

      {/* 6. Task Completion Proof Verification */}
      <NativeModalDialog
        open={!!p.taskForProofModal}
        onClose={() => p.setTaskForProofModal(null)}
        ariaLabelledBy="pdm-task-proof-title"
        style={{ '--pdm-sub-width': '520px' } as React.CSSProperties}
      >
        {p.taskForProofModal && (
          <>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShieldCheck size={17} color="#c2410c" aria-hidden="true" />
                <div>
                  <h1 id="pdm-task-proof-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                    Task Verification Proof
                  </h1>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {p.taskForProofModal.task.title}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close task proof dialog"
                onClick={() => p.setTaskForProofModal(null)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={p.onSaveProofModal} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
              <div className="modal-body">
                <div className="explain-banner warning">
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    Uploaded evidence is permanently cataloged in the project&rsquo;s Document Vault for quality audit.
                  </span>
                </div>

                <div className="form-group">
                  <span className="form-label">Attach Photo or Test Report *</span>
                  <FileAttachmentPicker
                    value={p.taskProofAttachedFile}
                    onChange={meta => {
                      p.setTaskProofAttachedFile(meta);
                      if (meta) {
                        p.setProofFileName(meta.name);
                        p.setProofFileType(meta.type === 'image' ? 'image' : 'report');
                      }
                    }}
                    placeholder="Select photo or test certificate..."
                    allowCamera={true}
                    compact={false}
                    style={{ width: '100%' }}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="pdm-proof-filename" className="form-label">Evidence Title / Filename *</label>
                  <input
                    id="pdm-proof-filename"
                    type="text"
                    className="form-input"
                    value={p.proofFileName}
                    onChange={e => p.setProofFileName(e.target.value)}
                    required
                  />
                </div>

                <div className="pdm-actions-row">
                  <button
                    type="button"
                    className={`apple-filter-pill ${p.proofFileType === 'report' ? 'active' : ''}`}
                    onClick={() => {
                      p.setProofFileName(`${p.taskForProofModal!.task.title.split(' ')[0]}_Inspection_Report.pdf`);
                      p.setProofFileType('report');
                    }}
                  >
                    <FileText size={11} aria-hidden="true" />
                    <span>Inspection Report</span>
                  </button>
                  <button
                    type="button"
                    className={`apple-filter-pill ${p.proofFileType === 'image' ? 'active' : ''}`}
                    onClick={() => {
                      p.setProofFileName(`${p.taskForProofModal!.task.title.split(' ')[0]}_Site_Photo.jpg`);
                      p.setProofFileType('image');
                    }}
                  >
                    <Camera size={11} aria-hidden="true" />
                    <span>Site Photo</span>
                  </button>
                  <button
                    type="button"
                    className={`apple-filter-pill ${p.proofFileType === 'document' ? 'active' : ''}`}
                    onClick={() => {
                      p.setProofFileName(`${p.taskForProofModal!.task.title.split(' ')[0]}_Lab_Certificate.pdf`);
                      p.setProofFileType('document');
                    }}
                  >
                    <Paperclip size={11} aria-hidden="true" />
                    <span>Lab Certificate</span>
                  </button>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={p.proofAutoSignOff}
                    onChange={e => p.setProofAutoSignOff(e.target.checked)}
                    style={{ accentColor: '#059669' }}
                  />
                  <span>Sign off &amp; mark task complete as {p.currentUser?.name || 'Engineer'}</span>
                </label>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => p.setTaskForProofModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-lime">
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>Confirm Sign-Off</span>
                </button>
              </div>
            </form>
          </>
        )}
      </NativeModalDialog>

      {/* 7. View Attached Proof Details */}
      <NativeModalDialog
        open={!!p.viewingProofAttachment}
        onClose={() => p.setViewingProofAttachment(null)}
        ariaLabelledBy="pdm-view-proof-title"
        style={{ '--pdm-sub-width': '480px' } as React.CSSProperties}
      >
        {p.viewingProofAttachment && (
          <>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Paperclip size={16} color="#c2410c" aria-hidden="true" />
                <h1 id="pdm-view-proof-title" style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
                  Task Verification Evidence
                </h1>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close evidence summary"
                onClick={() => p.setViewingProofAttachment(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              <div className="pdm-mini-stat" style={{ alignItems: 'center', textAlign: 'center', padding: '16px' }}>
                <div className="apple-kpi-icon-wrap" style={{ background: '#e0f2fe', color: '#0284c7', marginBottom: '6px' }}>
                  {p.viewingProofAttachment.attachment.type === 'image' ? <Camera size={18} /> : <FileText size={18} />}
                </div>
                <strong style={{ fontSize: '13.5px' }}>{p.viewingProofAttachment.attachment.name}</strong>
                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  {p.viewingProofAttachment.attachment.size || '2.4 MB'} · {p.viewingProofAttachment.attachment.type.toUpperCase()}
                </span>
              </div>

              <div className="pdm-stack" style={{ gap: '8px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Task</span>
                  <strong style={{ textAlign: 'right' }}>{p.viewingProofAttachment.task.title}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Uploaded By</span>
                  <strong>{p.viewingProofAttachment.attachment.uploadedBy}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Timestamp</span>
                  <strong className="num-val">{p.viewingProofAttachment.attachment.uploadedAt}</strong>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => p.setViewingProofAttachment(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn-lime"
                onClick={() => {
                  const att = p.viewingProofAttachment!.attachment;
                  p.setViewingFilePreview({
                    name: att.name,
                    size: att.size,
                    type: att.type,
                    dataUrl: att.fileData,
                    uploadedBy: att.uploadedBy,
                    uploadedAt: att.uploadedAt,
                    contextTitle: `${p.viewingProofAttachment!.task.title} Evidence`
                  });
                  p.setViewingProofAttachment(null);
                }}
              >
                <Eye size={13} aria-hidden="true" />
                <span>Open Preview</span>
              </button>
            </div>
          </>
        )}
      </NativeModalDialog>

      {/* 8. Project Budget & Stage Reallocation */}
      <NativeModalDialog
        open={p.isBudgetManagerOpen}
        onClose={() => p.setIsBudgetManagerOpen(false)}
        ariaLabelledBy="pdm-budget-mgr-title"
        style={{ '--pdm-sub-width': '640px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={17} color="#c2410c" aria-hidden="true" />
            <div>
              <h1 id="pdm-budget-mgr-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                Budget &amp; Stage Allocation
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {liveProject.code} — {liveProject.name}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close budget manager"
            onClick={() => p.setIsBudgetManagerOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onSaveBudgetManager} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div className="form-group">
              <span className="form-label">Budgeting Mode</span>
              <div className="apple-segmented-group" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`apple-segmented-btn ${p.managerBudgetMode === 'Whole Project' ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => p.setManagerBudgetMode('Whole Project')}
                >
                  <PieChart size={12} style={{ marginRight: '6px' }} aria-hidden="true" />
                  <span>Whole Project Pool</span>
                </button>
                <button
                  type="button"
                  className={`apple-segmented-btn ${p.managerBudgetMode === 'Stage-Wise' ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => {
                    p.setManagerBudgetMode('Stage-Wise');
                    if (!p.managerStageBudgets.some(s => s.budget > 0)) p.onSmartDistributeSOP();
                  }}
                >
                  <Layers size={12} style={{ marginRight: '6px' }} aria-hidden="true" />
                  <span>Split by Stage</span>
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="pdm-mgr-total" className="form-label">
                <span>Total Approved Budget (₹) *</span>
                <span className="form-hint">{formatLakhs(p.managerTotalBudget, 2)}</span>
              </label>
              <input
                id="pdm-mgr-total"
                type="number"
                className="form-input"
                value={p.managerTotalBudget}
                onChange={e => p.setManagerTotalBudget(Number(e.target.value))}
                min={100000}
                step={50000}
                required
              />
            </div>

            {p.managerBudgetMode === 'Whole Project' ? (
              <div className="explain-banner" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  All {projectStages.length} stages share one unified ceiling of{' '}
                  <strong>{formatLakhs(p.managerTotalBudget, 2)}</strong> without individual stage locks.
                </div>
                <button
                  type="button"
                  className="pdm-inline-link"
                  onClick={() => {
                    p.setManagerBudgetMode('Stage-Wise');
                    p.onSmartDistributeSOP();
                  }}
                >
                  Switch to stage-wise caps instead
                </button>
              </div>
            ) : (
              <div className="pdm-stack" style={{ gap: '10px' }}>
                <div className="pdm-section-head">
                  <span style={{ fontSize: '12px', fontWeight: 600 }}>Stage Caps ({p.managerStageBudgets.length})</span>
                  <div className="pdm-actions-row">
                    <button type="button" className="btn-secondary pdm-btn-compact" onClick={p.onSmartDistributeSOP}>
                      Auto-Distribute
                    </button>
                    <button type="button" className="btn-secondary pdm-btn-compact" onClick={p.onEqualSplit}>
                      Equal Split
                    </button>
                    <button type="button" className="btn-secondary pdm-btn-compact" onClick={p.onNormalizeManagerBudgets}>
                      Match 100%
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {p.managerStageBudgets.map((st, idx) => {
                    const pct = p.managerTotalBudget > 0 ? Math.round((st.budget / p.managerTotalBudget) * 100) : 0;
                    return (
                      <div
                        key={st.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '8px 10px',
                          background: 'var(--bg-card-subtle)',
                          borderRadius: '8px',
                          border: '1px solid rgba(94, 32, 4, 0.09)'
                        }}
                      >
                        <label
                          htmlFor={`pdm-mgr-st-${st.id}`}
                          style={{ fontSize: '12px', fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                        >
                          0{idx + 1}. {st.title}
                        </label>
                        <input
                          id={`pdm-mgr-st-${st.id}`}
                          type="number"
                          className="form-input"
                          value={st.budget}
                          onChange={e => {
                            const val = Math.max(0, Number(e.target.value));
                            p.setManagerStageBudgets(p.managerStageBudgets.map(s => (s.id === st.id ? { ...s, budget: val } : s)));
                          }}
                          min={0}
                          step={10000}
                          style={{ width: '130px', padding: '5px 8px', textAlign: 'right' }}
                        />
                        <span className="num-val" style={{ width: '36px', textAlign: 'right', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className={`explain-banner ${isManagerBalanced ? '' : 'alert'}`} style={{ justifyContent: 'space-between' }}>
                  <span>
                    Allocated: <strong>{formatLakhs(managerAllocatedSum, 2)}</strong> / {formatLakhs(p.managerTotalBudget, 2)}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>
                      {isManagerBalanced
                        ? '100% Balanced'
                        : managerVariance > 0
                          ? `+${formatLakhs(managerVariance, 2)} over`
                          : `${formatLakhs(Math.abs(managerVariance), 2)} unallocated`}
                    </strong>
                    {!isManagerBalanced && (
                      <button type="button" className="btn-secondary pdm-btn-compact" onClick={p.onNormalizeManagerBudgets}>
                        Fix
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsBudgetManagerOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              <Check size={14} aria-hidden="true" />
              <span>Save Budget</span>
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 9. Budget Cap Breach Safety Lock */}
      <NativeModalDialog
        open={p.isBudgetBreachModalOpen}
        onClose={() => p.setIsBudgetBreachModalOpen(false)}
        ariaLabelledBy="pdm-breach-title"
        style={{ '--pdm-sub-width': '580px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="apple-kpi-icon-wrap" style={{ background: '#fee2e2', color: '#dc2626' }}>
              <AlertTriangle size={18} aria-hidden="true" />
            </div>
            <div>
              <h1 id="pdm-breach-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                Budget Cap Exceeded ({liveProject.code})
              </h1>
              <div style={{ fontSize: '12px', color: '#b91c1c', marginTop: '2px' }}>
                Utilization at {p.utilization}% · New spending locked
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close budget cap lock dialog"
            onClick={() => p.setIsBudgetBreachModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="pdm-kpi-grid-4" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <div className="pdm-mini-stat">
              <span className="eyebrow-pill">Approved Cap</span>
              <strong className="num-val">{formatLakhs(liveProject.budgetApproved, 2)}</strong>
            </div>
            <div className="pdm-mini-stat is-bad">
              <span className="eyebrow-pill">Current Spent</span>
              <strong className="num-val" style={{ color: '#dc2626' }}>{formatLakhs(p.totalSpent, 2)}</strong>
            </div>
            <div className="pdm-mini-stat is-bad">
              <span className="eyebrow-pill">Overrun</span>
              <strong className="num-val" style={{ color: '#dc2626' }}>
                {p.totalSpent > liveProject.budgetApproved
                  ? `+₹${((p.totalSpent - liveProject.budgetApproved) / 1000).toFixed(1)}k`
                  : 'At Cap'}
              </strong>
            </div>
          </div>

          <div className="explain-banner alert">
            <Lock size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>
              Purchase orders, yard allocations, and expense claims are paused for {liveProject.name} until a Director increases the cap.
            </span>
          </div>

          {p.isDirector ? (
            <form onSubmit={p.onDirectorUpdateBudget} className="pdm-stack" style={{ gap: '12px' }}>
              <div className="pdm-two-col">
                <div className="form-group">
                  <label htmlFor="pdm-dir-cap" className="form-label">Revised Budget Cap (₹) *</label>
                  <input
                    id="pdm-dir-cap"
                    type="number"
                    className="form-input"
                    min={p.totalSpent + 10000}
                    step={10000}
                    value={p.directorNewBudgetCap}
                    onChange={e => p.setDirectorNewBudgetCap(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pdm-dir-remark" className="form-label">Authorization Remark *</label>
                  <input
                    id="pdm-dir-remark"
                    type="text"
                    className="form-input"
                    value={p.directorBudgetRemark}
                    onChange={e => p.setDirectorBudgetRemark(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer" style={{ margin: '4px -24px -22px' }}>
                <button type="button" className="btn-secondary" onClick={() => p.setIsBudgetBreachModalOpen(false)}>
                  Close
                </button>
                <button type="submit" className="btn-lime">
                  <Check size={14} aria-hidden="true" />
                  <span>Authorize &amp; Unlock</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={p.onNonDirectorRequestBudgetIncrease} className="pdm-stack" style={{ gap: '12px' }}>
              <div className="pdm-two-col">
                <div className="form-group">
                  <label htmlFor="pdm-req-cap" className="form-label">Requested Budget (₹) *</label>
                  <input
                    id="pdm-req-cap"
                    type="number"
                    className="form-input"
                    min={p.totalSpent + 10000}
                    step={10000}
                    value={p.nonDirectorReqBudget}
                    onChange={e => p.setNonDirectorReqBudget(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pdm-req-reason" className="form-label">Justification *</label>
                  <input
                    id="pdm-req-reason"
                    type="text"
                    className="form-input"
                    placeholder="Reason for cap expansion..."
                    value={p.nonDirectorReqReason}
                    onChange={e => p.setNonDirectorReqReason(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-footer" style={{ justifyContent: 'flex-end', margin: '4px -24px -22px' }}>
                <div className="pdm-actions-row">
                  <button type="button" className="btn-secondary" onClick={() => p.setIsBudgetBreachModalOpen(false)}>
                    Close
                  </button>
                  <button type="submit" className="btn-lime">
                    <Send size={13} aria-hidden="true" />
                    <span>Request Director Approval</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </NativeModalDialog>

      {/* 10. Upload Proof of Purchase */}
      <NativeModalDialog
        open={!!p.proofModalPo}
        onClose={() => {
          p.setProofModalPo(null);
          p.setSelectedProofFile(null);
        }}
        ariaLabelledBy="pdm-po-proof-title"
        style={{ '--pdm-sub-width': '560px' } as React.CSSProperties}
      >
        {p.proofModalPo && (
          <>
            <div className="modal-header">
              <div>
                <h1 id="pdm-po-proof-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                  Upload Proof of Purchase
                </h1>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {p.proofModalPo.poNumber} · {p.proofModalPo.supplierName}
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close purchase proof dialog"
                onClick={() => {
                  p.setProofModalPo(null);
                  p.setSelectedProofFile(null);
                }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={p.onSaveProofOfPurchase} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
              <div className="modal-body">
                <div className="form-group">
                  <span className="form-label">Select Invoice, Challan, or Receipt</span>
                  <FileAttachmentPicker
                    value={p.selectedProofFile}
                    onChange={file => p.setSelectedProofFile(file)}
                    placeholder="Drop vendor invoice, delivery challan, or receipt..."
                    allowCamera={true}
                    compact={false}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pdm-po-proof-notes" className="form-label">Receiving Note (Optional)</label>
                  <input
                    id="pdm-po-proof-notes"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Received at Peenya Yard Gate 2"
                    value={p.proofNotes}
                    onChange={e => p.setProofNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    p.setProofModalPo(null);
                    p.setSelectedProofFile(null);
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-lime" disabled={!p.selectedProofFile}>
                  <Check size={14} aria-hidden="true" />
                  <span>Save Proof</span>
                </button>
              </div>
            </form>
          </>
        )}
      </NativeModalDialog>

      {/* 11. Create Customer Tax Invoice */}
      <NativeModalDialog
        open={p.isCreateInvoiceModalOpen}
        onClose={() => p.setIsCreateInvoiceModalOpen(false)}
        ariaLabelledBy="pdm-create-inv-title"
        style={{ '--pdm-sub-width': '660px' } as React.CSSProperties}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Receipt size={17} color="#c2410c" aria-hidden="true" />
            <div>
              <h1 id="pdm-create-inv-title" style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>
                Create &amp; Issue Tax Invoice
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {liveProject.code} · {liveProject.customerName}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Close create invoice dialog"
            onClick={() => p.setIsCreateInvoiceModalOpen(false)}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={p.onGenerateCustomerInvoice} style={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
          <div className="modal-body">
            <div className="apple-segmented-group" role="tablist" aria-label="Invoice billing mode" style={{ width: '100%' }}>
              <button
                type="button"
                role="tab"
                aria-selected={p.invoicingMode === 'milestone'}
                className={`apple-segmented-btn ${p.invoicingMode === 'milestone' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  p.setInvoicingMode('milestone');
                  const firstUnbilled =
                    projectStages.find(
                      st =>
                        !invoices.some(
                          inv =>
                            inv.milestoneTitle.toLowerCase().includes(st.title.toLowerCase()) ||
                            st.title.toLowerCase().includes(inv.milestoneTitle.toLowerCase())
                        )
                    ) || projectStages[0];
                  if (firstUnbilled) {
                    p.setInvStageId(firstUnbilled.id);
                    p.setInvMilestoneTitle(`Milestone Stage 0${firstUnbilled.order || projectStages.indexOf(firstUnbilled) + 1}: ${firstUnbilled.title}`);
                    p.setInvBaseAmount(
                      firstUnbilled.budgetAllocated && firstUnbilled.budgetAllocated > 0
                        ? firstUnbilled.budgetAllocated
                        : Math.round(p.contractPoValue / (projectStages.length || 1))
                    );
                  }
                }}
              >
                Milestone Billing
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={p.invoicingMode === 'remaining'}
                className={`apple-segmented-btn ${p.invoicingMode === 'remaining' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  p.setInvoicingMode('remaining');
                  p.setInvStageId('');
                  p.setInvMilestoneTitle('Final Commercial Settlement & Retention Release');
                  p.setInvBaseAmount(p.remainingUninvoicedBalance > 0 ? p.remainingUninvoicedBalance : Math.round(p.contractPoValue * 0.1));
                }}
              >
                Remaining Balance / Custom
              </button>
            </div>

            {p.invoicingMode === 'milestone' ? (
              <div className="pdm-stage-select-grid" role="group" aria-label="Select milestone stage">
                {projectStages.map((st, idx) => {
                  const isBilled = invoices.some(
                    inv =>
                      inv.milestoneTitle.toLowerCase().includes(st.title.toLowerCase()) ||
                      st.title.toLowerCase().includes(inv.milestoneTitle.toLowerCase())
                  );
                  const isSelected = p.invStageId === st.id;
                  const stageDefaultAmount =
                    st.budgetAllocated && st.budgetAllocated > 0
                      ? st.budgetAllocated
                      : Math.round(p.contractPoValue / (projectStages.length || 1));
                  return (
                    <button
                      key={st.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`pdm-stage-card ${isSelected ? 'is-selected' : ''}`}
                      style={{ minHeight: 'auto', textAlign: 'left', justifyContent: 'space-between' }}
                      onClick={() => {
                        p.setInvStageId(st.id);
                        p.setInvMilestoneTitle(`Milestone Stage 0${st.order || idx + 1}: ${st.title}`);
                        p.setInvBaseAmount(stageDefaultAmount);
                      }}
                    >
                      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div className="pdm-stage-card-top">
                          <span className="eyebrow-pill">Stage 0{st.order || idx + 1}</span>
                          {isBilled && <span className="status-pill completed">Invoiced</span>}
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-primary-dark)', lineHeight: 1.3 }}>
                          {st.title}
                        </span>
                      </div>
                      <span className="tabular-nums" style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
                        {formatLakhs(stageDefaultAmount, 2)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="explain-banner" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span>
                  Contract PO: <strong>{formatLakhs(p.contractPoValue, 2)}</strong> · Invoiced:{' '}
                  <strong>{formatLakhs(p.totalInvoicedAmount, 2)}</strong>
                </span>
                <button
                  type="button"
                  className="btn-secondary pdm-btn-compact"
                  onClick={() => p.setInvBaseAmount(p.remainingUninvoicedBalance > 0 ? p.remainingUninvoicedBalance : 0)}
                >
                  Use Full Balance ({formatLakhs(p.remainingUninvoicedBalance, 2)})
                </button>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="pdm-inv-scope" className="form-label">Invoice Scope / Milestone Title *</label>
              <input
                id="pdm-inv-scope"
                type="text"
                className="form-input"
                value={p.invMilestoneTitle}
                onChange={e => p.setInvMilestoneTitle(e.target.value)}
                required
              />
            </div>

            <div className="pdm-two-col">
              <div className="form-group">
                <label htmlFor="pdm-inv-base" className="form-label">
                  <span>Taxable Base (₹) *</span>
                  <span className="form-hint">{formatLakhs(p.invBaseAmount, 2)}</span>
                </label>
                <input
                  id="pdm-inv-base"
                  type="number"
                  className="form-input"
                  min={1000}
                  step={1000}
                  value={p.invBaseAmount || ''}
                  onChange={e => p.setInvBaseAmount(Number(e.target.value))}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="pdm-inv-gst" className="form-label">GST Rate *</label>
                <select
                  id="pdm-inv-gst"
                  className="form-select"
                  value={p.invTaxRate}
                  onChange={e => p.setInvTaxRate(Number(e.target.value))}
                >
                  <option value={18}>18% (Standard — 9% CGST + 9% SGST)</option>
                  <option value={12}>12% (Concessional Infra)</option>
                  <option value={5}>5% (Special Scheme)</option>
                  <option value={0}>0% (SEZ / Tax Exempt)</option>
                </select>
              </div>
            </div>

            <div className="pdm-two-col">
              <div className="form-group">
                <label htmlFor="pdm-inv-due" className="form-label">Payment Due Date *</label>
                <CrmDatePicker
                  id="pdm-inv-due"
                  value={p.invDueDate}
                  onChange={p.setInvDueDate}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="pdm-inv-poref" className="form-label">
                  <span>Customer PO Reference</span>
                  <span className="form-hint">Auto-linked</span>
                </label>
                <input
                  id="pdm-inv-poref"
                  type="text"
                  className="form-input"
                  value={liveProject.poNumber || 'Standard Master Agreement'}
                  readOnly
                />
              </div>
            </div>

            <div className="pdm-kpi-grid-4">
              <div className="pdm-mini-stat">
                <span className="eyebrow-pill">Base</span>
                <strong className="num-val">₹{p.invBaseAmount.toLocaleString('en-IN')}</strong>
              </div>
              <div className="pdm-mini-stat">
                <span className="eyebrow-pill">CGST ({p.invTaxRate / 2}%)</span>
                <strong className="num-val">₹{Math.round(p.invBaseAmount * (p.invTaxRate / 200)).toLocaleString('en-IN')}</strong>
              </div>
              <div className="pdm-mini-stat">
                <span className="eyebrow-pill">SGST ({p.invTaxRate / 2}%)</span>
                <strong className="num-val">₹{Math.round(p.invBaseAmount * (p.invTaxRate / 200)).toLocaleString('en-IN')}</strong>
              </div>
              <div className="pdm-mini-stat is-good">
                <span className="eyebrow-pill">Total</span>
                <strong className="num-val" style={{ color: '#15803d' }}>
                  ₹{Math.round(p.invBaseAmount * (1 + p.invTaxRate / 100)).toLocaleString('en-IN')}
                </strong>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={() => p.setIsCreateInvoiceModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-lime">
              <Receipt size={14} aria-hidden="true" />
              <span>Issue Tax Invoice</span>
            </button>
          </div>
        </form>
      </NativeModalDialog>

      {/* 12. Share Invoice via Email */}
      <NativeModalDialog
        open={!!p.emailShareModalInvoice}
        onClose={() => p.setEmailShareModalInvoice(null)}
        ariaLabelledBy="pdm-share-email-title"
        style={{ '--pdm-sub-width': '540px' } as React.CSSProperties}
      >
        {p.emailShareModalInvoice && (
          <>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mail size={16} color="#c2410c" aria-hidden="true" />
                <h1 id="pdm-share-email-title" style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
                  Share Tax Invoice via Email
                </h1>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close email invoice dialog"
                onClick={() => p.setEmailShareModalInvoice(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label htmlFor="pdm-email-to" className="form-label">Client Accounts Email *</label>
                <input
                  id="pdm-email-to"
                  type="email"
                  className="form-input"
                  value={p.emailRecipientInput}
                  onChange={e => p.setEmailRecipientInput(e.target.value)}
                  placeholder="accounts@clientdomain.com"
                />
              </div>

              <div className="pdm-mini-stat" style={{ padding: '14px', gap: '6px', fontSize: '12px' }}>
                <strong>
                  Subject: Tax Invoice {p.emailShareModalInvoice.invoiceNumber} — {p.emailShareModalInvoice.customerName}
                </strong>
                <span>Milestone: {p.emailShareModalInvoice.milestoneTitle}</span>
                <span className="num-val">
                  Total Payable: ₹{p.emailShareModalInvoice.totalAmount.toLocaleString('en-IN')} (Due {p.emailShareModalInvoice.dueDate})
                </span>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => p.setEmailShareModalInvoice(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-lime"
                onClick={() => p.onSendEmailClient(p.emailShareModalInvoice!)}
              >
                <Mail size={14} aria-hidden="true" />
                <span>Open Email Client</span>
              </button>
            </div>
          </>
        )}
      </NativeModalDialog>
    </>
  );
};
