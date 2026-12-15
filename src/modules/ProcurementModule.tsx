// Procurement & Purchase Orders Module
// Requisitions, supplier quote comparison, multi-line POs, and deterministic budget overrun blocking

import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Plus,
  ShieldAlert,
  CheckCircle,
  Clock,
  Sparkles,
  ArrowRight,
  Package,
  Layers,
  Trash2,
  AlertTriangle,
  Building,
  CheckCircle2,
  FileText,
  Download,
  FileSpreadsheet,
  Printer
} from 'lucide-react';
import { PurchaseOrder, SupplierQuoteRecord, PurchaseRequisition, NavigationIntent, DocumentTermRow } from '../types';
import { industrialStore } from '../services/store';
import { canAccessTab, getAllowedSubTabs, getRolePolicy } from '../services/rbac';
import { useToast } from '../components/ui/ToastContext';
import { UnifiedIprQueuePanel } from '../components/UnifiedIprQueuePanel';
import { CrmDatePicker } from '../components/ui/CrmDatePicker';
import { PrintPOModal } from '../components/PrintPOModal';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import { computeDocumentTaxSummary, resolveGstStateInfo } from '../utils/documentFormatting';

interface ProcurementModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const ProcurementModule: React.FC<ProcurementModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const { showToast, confirmAction } = useToast();
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const policy = getRolePolicy(currentRole);
  const allowedSubTabs = getAllowedSubTabs(currentRole, 'procurement') || ['pos', 'requisitions', 'iprs', 'comparison'];
  const [activeTab, setActiveTab] = useState<'pos' | 'requisitions' | 'iprs' | 'comparison'>(() =>
    (allowedSubTabs[0] as 'pos' | 'requisitions' | 'iprs' | 'comparison') || 'pos'
  );
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(industrialStore.getPurchaseOrders());
  const [suppliers, setSuppliers] = useState(industrialStore.getSuppliers());
  const [requisitions, setRequisitions] = useState<PurchaseRequisition[]>(industrialStore.getRequisitions());
  const [supplierQuotes, setSupplierQuotes] = useState<SupplierQuoteRecord[]>(industrialStore.getSupplierQuotes());
  const [projects, setProjects] = useState(industrialStore.getProjects());
  const [isNewPoOpen, setIsNewPoOpen] = useState(false);
  const [isNewPrOpen, setIsNewPrOpen] = useState(false);
  const [isAddQuoteOpen, setIsAddQuoteOpen] = useState(false);
  const [awardedQuoteId, setAwardedQuoteId] = useState<string | null>(null);
  const [sourcePr, setSourcePr] = useState<{ id: string; prNumber: string } | null>(null);
  const [printPoTarget, setPrintPoTarget] = useState<PurchaseOrder | null>(null);
  const [focusedPoFilter, setFocusedPoFilter] = useState<string | null>(null);
  const [focusedProjectFilter, setFocusedProjectFilter] = useState<string | null>(null);

  // Add Supplier Quote Form State
  const [sqProjectCode, setSqProjectCode] = useState('');
  const [sqItemName, setSqItemName] = useState('');
  const [sqUom, setSqUom] = useState('MT');
  const [sqQty, setSqQty] = useState(1);
  const [sqVendorName, setSqVendorName] = useState('');
  const [sqUnitPrice, setSqUnitPrice] = useState(0);
  const [sqLeadTimeDays, setSqLeadTimeDays] = useState(7);
  const [sqPaymentTerms, setSqPaymentTerms] = useState('30 Days Net');
  const [sqWarrantyTerms, setSqWarrantyTerms] = useState('');

  const sysSettings = industrialStore.getSystemSettings();

  // Multi-line PO Form State
  const [supplierName, setSupplierName] = useState('Steel Authority of India Ltd (SAIL)');
  const [vendorCode, setVendorCode] = useState('VEN-001');
  const [vendorGstin, setVendorGstin] = useState('29AAACS1198M1ZR');
  const [vendorAddress, setVendorAddress] = useState('Bokaro & Regional Steel Stockyard, Peenya Phase II, Bengaluru - 560058, Karnataka');
  const [deliveryAddress, setDeliveryAddress] = useState(sysSettings.companyAddress);
  const [poRefNo, setPoRefNo] = useState('');
  const [poRefDate, setPoRefDate] = useState('');
  const [poKindAttn, setPoKindAttn] = useState('D. Sen (Regional Sales Head)');
  const [poPaymentTerms, setPoPaymentTerms] = useState('30 Days Net');
  const [poTransport, setPoTransport] = useState('');
  const [poValidity, setPoValidity] = useState('30 Days');
  const [poIssueDate, setPoIssueDate] = useState(new Date().toISOString().split('T')[0]);
  const [poExpectedDelivery, setPoExpectedDelivery] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [poSpecialInstruction, setPoSpecialInstruction] = useState('');
  const [poRejections, setPoRejections] = useState('');
  const [poTermsList, setPoTermsList] = useState<DocumentTermRow[]>([
    { term: 'Taxes', condition: 'As Applicable' }
  ]);
  const [projectCode, setProjectCode] = useState(projects[0]?.code || '');
  const [poStageId, setPoStageId] = useState('');
  const [poItems, setPoItems] = useState([
    { itemName: '', hsnSac: '', uom: 'Nos', qty: 1, unitPrice: 0, discountPercent: 0, taxRate: 18 }
  ]);

  const applySupplierDefaults = (name: string) => {
    setSupplierName(name);
    const sup = suppliers.find(s => s.vendorName === name);
    if (sup) {
      setVendorCode(sup.vendorCode || '');
      setVendorGstin(sup.gstin || '');
      setVendorAddress(sup.address || '');
      setPoKindAttn(sup.contactPerson || '');
      setPoPaymentTerms(sup.paymentTerms || '30 Days Net');
    }
  };

  // Requisition Form State
  const [prProjectCode, setPrProjectCode] = useState(projects[0]?.code || '');
  const [prRequester, setPrRequester] = useState(industrialStore.getCurrentUser()?.name || '');
  const [prItemName, setPrItemName] = useState('');
  const [prQty, setPrQty] = useState(1);
  const [prUom, setPrUom] = useState('Nos');
  const [prDateRequired, setPrDateRequired] = useState(new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]);
  const [prNotes, setPrNotes] = useState('');

  const refresh = () => {
    const nextRole = industrialStore.getCurrentRole();
    const nextAllowed = getAllowedSubTabs(nextRole, 'procurement') || ['pos', 'requisitions', 'iprs', 'comparison'];
    setCurrentRole(nextRole);
    setActiveTab(prev => (nextAllowed.includes(prev) ? prev : (nextAllowed[0] as 'pos' | 'requisitions' | 'iprs' | 'comparison')));
    setPurchaseOrders(industrialStore.getPurchaseOrders());
    setSuppliers(industrialStore.getSuppliers());
    setRequisitions(industrialStore.getRequisitions());
    setSupplierQuotes(industrialStore.getSupplierQuotes());
    const nextProjs = industrialStore.getProjects();
    setProjects(nextProjs);
    if (nextProjs.length > 0) {
      setProjectCode(prev => (prev && nextProjs.some(p => p.code === prev) ? prev : nextProjs[0].code));
      setPrProjectCode(prev => (prev && nextProjs.some(p => p.code === prev) ? prev : nextProjs[0].code));
    }
  };

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      refresh();
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab === 'pos' || navIntent.subTab === 'requisitions' || navIntent.subTab === 'iprs' || navIntent.subTab === 'comparison') {
      setActiveTab(navIntent.subTab);
    }
    if (navIntent.poNumber) {
      setActiveTab('pos');
      setFocusedPoFilter(navIntent.poNumber);
    }
    if (navIntent.projectCode) {
      setFocusedProjectFilter(navIntent.projectCode);
    }
    if (navIntent.prItemName) {
      setActiveTab('requisitions');
      setPrItemName(navIntent.prItemName);
      if (navIntent.prQty) setPrQty(navIntent.prQty);
      if (navIntent.prUom) setPrUom(navIntent.prUom);
      if (navIntent.openCreateModal) setIsNewPrOpen(true);
    }
    onClearIntent?.();
  }, [navIntent]);

  const exportPurchaseOrdersCSV = () => {
    const headers = ['PO Number', 'Supplier Name', 'Project Code', 'Line Items Count', 'Total Amount (INR)', 'Budget Impact %', 'Status', 'Issue Date', 'Expected Delivery'];
    const rows = purchaseOrders.map(po => [
      po.poNumber,
      `"${po.supplierName.replace(/"/g, '""')}"`,
      po.projectCode,
      po.items.length,
      po.totalAmount,
      po.budgetCheck?.resultingUtilization ?? 0,
      `"${po.status}"`,
      po.issueDate,
      po.expectedDelivery
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Purchase_Orders_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const lowestActiveRateByItem = supplierQuotes.reduce<Record<string, number>>((acc, q) => {
    if (q.status === 'Archived') return acc;
    const key = `${q.itemName.toLowerCase()}::${q.projectCode || ''}`;
    acc[key] = acc[key] === undefined ? q.unitPrice : Math.min(acc[key], q.unitPrice);
    return acc;
  }, {});

  const handleSaveSupplierQuote = (e: React.FormEvent) => {
    e.preventDefault();
    const res = industrialStore.addSupplierQuote({
      projectCode: sqProjectCode || projectCode || undefined,
      itemName: sqItemName,
      uom: sqUom,
      qty: Number(sqQty),
      vendorName: sqVendorName || suppliers[0]?.vendorName || '',
      unitPrice: Number(sqUnitPrice),
      leadTimeDays: Number(sqLeadTimeDays),
      paymentTerms: sqPaymentTerms,
      warrantyTerms: sqWarrantyTerms || undefined
    });
    if (!res.success) {
      showToast(res.error || 'Could not save supplier quote.', 'warning');
      return;
    }
    setIsAddQuoteOpen(false);
    setSqItemName('');
    setSqUnitPrice(0);
    setSqWarrantyTerms('');
    refresh();
    showToast('Vendor quotation saved to comparison matrix.', 'success');
  };

  // Calculation for live budget check in multi-line PO modal (governed by live SystemSettings)
  const budgetLockThreshold = industrialStore.getSystemSettings().budgetLockThreshold || 100;
  const sellerStateInfo = resolveGstStateInfo(sysSettings.companyGstin, sysSettings.stateCode, sysSettings.stateName, '27');
  const vendorStateInfo = resolveGstStateInfo(vendorGstin, undefined, undefined, sellerStateInfo.code);
  const poTaxSummary = computeDocumentTaxSummary(
    poItems.map(it => ({
      qty: it.qty,
      rate: it.unitPrice,
      discountPercent: it.discountPercent,
      taxRate: it.taxRate
    })),
    sellerStateInfo.code,
    vendorStateInfo.code
  );
  const poTotal = poTaxSummary.grandTotal;
  const targetProject = projects.find(p => p.code === projectCode);
  const approvedBudget = targetProject ? targetProject.budgetApproved : 0;
  const currentSpent = targetProject ? (targetProject.actualCost + targetProject.committedCost) : 0;
  const resultingSpent = currentSpent + poTotal;
  const resultingUtilization = approvedBudget > 0 ? Number(((resultingSpent / approvedBudget) * 100).toFixed(1)) : 0;
  const isOverBudget = approvedBudget > 0 && resultingUtilization > budgetLockThreshold;

  // Real-time Stock Check for Requisition Modal
  const prStockCheck = industrialStore.checkStockAvailability(prItemName, prQty);

  const handleAddPoItem = () => {
    setPoItems([
      ...poItems,
      { itemName: '', hsnSac: '', uom: 'Nos', qty: 1, unitPrice: 10000, discountPercent: 0, taxRate: 18 }
    ]);
  };

  const handleRemovePoItem = (index: number) => {
    if (poItems.length > 1) {
      setPoItems(poItems.filter((_, i) => i !== index));
    }
  };

  const handleCreatePO = async () => {
    if (!supplierName.trim()) {
      showToast('Please specify a vendor/supplier.', 'warning');
      return;
    }
    if (poItems.length === 0 || poItems.some(it => !it.itemName.trim() || it.qty <= 0)) {
      showToast('Please ensure all line items have a valid material description and positive quantity.', 'warning');
      return;
    }

    const targetProj = projects.find(p => p.code === projectCode);
    const targetStage = targetProj?.stages?.find(s => s.id === poStageId);

    const newPo = industrialStore.createPurchaseOrder({
      supplierName,
      vendorCode: vendorCode.trim() || undefined,
      vendorGstin: vendorGstin.trim() || undefined,
      vendorAddress: vendorAddress.trim() || undefined,
      vendorStateCode: vendorStateInfo.code,
      vendorStateName: vendorStateInfo.name,
      deliveryAddress: deliveryAddress.trim() || sysSettings.companyAddress,
      refNo: poRefNo.trim() || undefined,
      refDate: poRefDate || undefined,
      kindAttn: poKindAttn.trim() || undefined,
      paymentTerms: poPaymentTerms.trim() || undefined,
      validity: poValidity.trim() || undefined,
      transport: poTransport.trim() || undefined,
      issueDate: poIssueDate,
      expectedDelivery: poExpectedDelivery,
      termsList: poTermsList.filter(t => t.term.trim() || t.condition.trim()),
      specialInstruction: poSpecialInstruction.trim() || undefined,
      rejections: poRejections.trim() || undefined,
      projectCode,
      stageId: targetStage ? targetStage.id : undefined,
      stageTitle: targetStage ? targetStage.title : undefined,
      prId: sourcePr?.id,
      linkedPrNumber: sourcePr?.prNumber,
      items: poItems.map((it, idx) => {
        const lineBasic = Number((it.qty * it.unitPrice * (1 - (it.discountPercent || 0) / 100)).toFixed(2));
        return {
          itemId: `mat-${Date.now()}-${idx}`,
          itemName: it.itemName,
          hsnSac: it.hsnSac,
          uom: it.uom,
          qty: it.qty,
          unitPrice: it.unitPrice,
          discountPercent: it.discountPercent,
          taxRate: it.taxRate,
          total: lineBasic
        };
      })
    });

    if (awardedQuoteId && newPo) {
      industrialStore.awardSupplierQuote(awardedQuoteId, newPo.poNumber);
      setAwardedQuoteId(null);
    }

    refresh();
    setIsNewPoOpen(false);
    setPoStageId('');
    setSourcePr(null);

    if (newPo && newPo.status === 'Locked: Overrun') {
      showToast(`PO ${newPo.poNumber} triggered 100% Budget Overrun Lock (${newPo.budgetCheck?.resultingUtilization}%).`, 'warning', 'Budget Overrun Lock');
      if (onNavigateToTab) {
        const goAppr = await confirmAction({
          title: `PO ${newPo.poNumber} Locked`,
          message: `This PO exceeded the approved project budget (${newPo.budgetCheck?.resultingUtilization}%). An override approval has been routed to the Director. Open Approvals Hub now?`,
          confirmLabel: 'Open Approvals Hub',
          cancelLabel: 'Stay Here'
        });
        if (goAppr) {
          onNavigateToTab('approvals');
        }
      }
    } else if (newPo) {
      showToast(`Purchase Order ${newPo.poNumber} issued to ${supplierName}.`, 'success');
    }
  };

  const handleCreatePR = () => {
    if (!prItemName.trim()) {
      showToast('Please enter a material name.', 'warning');
      return;
    }

    industrialStore.createRequisition({
      projectCode: prProjectCode,
      requester: prRequester,
      itemName: prItemName,
      qtyRequired: prQty,
      uom: prUom,
      dateRequired: prDateRequired,
      notes: prNotes
    });

    refresh();
    setIsNewPrOpen(false);
    showToast('Purchase Requisition logged! Stock verification completed against Peenya Yard.', 'success');
  };

  const handleIssuePrFromYard = (prId: string) => {
    const success = industrialStore.reserveRequisitionStock(prId, 'Storekeeper (Peenya Central Yard)');
    if (success) {
      showToast('Material successfully reserved in Peenya Yard for site dispatch.', 'success');
    } else {
      showToast('Insufficient yard stock available for reservation.', 'warning');
    }
    refresh();
  };

  const handleConvertPrToPo = (pr: PurchaseRequisition) => {
    setSourcePr({ id: pr.id, prNumber: pr.prNumber });
    setProjectCode(pr.projectCode);
    const matchingQuote = supplierQuotes
      .filter(sq => sq.status !== 'Archived' && sq.itemName.toLowerCase().includes(pr.itemName.toLowerCase()))
      .sort((a, b) => a.unitPrice - b.unitPrice)[0];
    if (matchingQuote) {
      applySupplierDefaults(matchingQuote.vendorName);
      setAwardedQuoteId(matchingQuote.id);
    }
    setPoItems([
      {
        itemName: pr.itemName,
        hsnSac: '',
        uom: pr.uom,
        qty: pr.stockAvailability.deficitQty > 0 ? pr.stockAvailability.deficitQty : pr.qtyRequired,
        unitPrice: matchingQuote ? matchingQuote.unitPrice : 0,
        discountPercent: 0,
        taxRate: 18
      }
    ]);
    setIsNewPoOpen(true);
  };

  // Procurement summary metrics
  const totalPoSpend = purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0);
  const lockedPosCount = purchaseOrders.filter(po => po.status === 'Locked: Overrun').length;
  const pendingPrCount = requisitions.filter(pr => pr.status !== 'Fulfilled' && pr.status !== 'PO Issued').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Tab Switcher & Actions Apple Toolbar */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div className="apple-segmented-group" role="tablist" aria-label="Purchasing sections">
            {allowedSubTabs.includes('pos') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pos'}
                className={`apple-segmented-btn ${activeTab === 'pos' ? 'active' : ''}`}
                onClick={() => setActiveTab('pos')}
              >
                <Briefcase size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
                <span>Supplier Orders ({purchaseOrders.length})</span>
              </button>
            )}
            {allowedSubTabs.includes('requisitions') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'requisitions'}
                className={`apple-segmented-btn ${activeTab === 'requisitions' ? 'active' : ''}`}
                onClick={() => setActiveTab('requisitions')}
              >
                <Layers size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
                <span>Stock Requests ({requisitions.length})</span>
              </button>
            )}
            {(allowedSubTabs.includes('iprs') || allowedSubTabs.includes('pos')) && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'iprs'}
                className={`apple-segmented-btn ${activeTab === 'iprs' ? 'active' : ''}`}
                onClick={() => setActiveTab('iprs')}
              >
                <FileText size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
                <span>Job Purchase Requests ({industrialStore.getIprs().length})</span>
              </button>
            )}
            {allowedSubTabs.includes('comparison') && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'comparison'}
                className={`apple-segmented-btn ${activeTab === 'comparison' ? 'active' : ''}`}
                onClick={() => setActiveTab('comparison')}
              >
                <Sparkles size={13} style={{ marginRight: '6px', verticalAlign: '-1px' }} />
                <span>Compare Supplier Quotes</span>
              </button>
            )}
          </div>
        </div>

        <div className="apple-toolbar-right">
          {onNavigateToTab && canAccessTab(currentRole, 'reports') && (
            <button
              type="button"
              className="btn-ghost"
              style={{ borderRadius: '9999px', padding: '6px 14px', fontSize: '12px', border: '1px solid rgba(15,23,42,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => onNavigateToTab('reports')}
              title="Open Purchasing Report"
            >
              <FileSpreadsheet size={13} color="#059669" />
              <span>Buying Report</span>
            </button>
          )}
          <button type="button" className="btn-secondary" style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => setIsNewPrOpen(true)}>
            <Layers size={13} />
            <span>Request Material</span>
          </button>
          {policy.capabilities.canManageProcurementPO && (
            <button className="btn-lime" style={{ padding: '6px 16px', fontSize: '12px', fontWeight: 600, borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => setIsNewPoOpen(true)}>
              <Plus size={14} />
              <span>Issue PO</span>
            </button>
          )}
        </div>
      </div>

      {/* Procurement Apple KPI Cards */}
      <div className="apple-kpi-grid-4">
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow-pill">Committed PO Outflow</span>
            <span className="eyebrow-pill" style={{ color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: '9999px' }}>Committed</span>
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
            ₹{(totalPoSpend / 100000).toFixed(2)} Lakh
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Across {purchaseOrders.length} supplier commitments
          </span>
        </div>

        <div className="apple-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow-pill">Budget Overrun Locks</span>
            <span className={`status-pill ${lockedPosCount > 0 ? 'alert' : 'completed'}`} style={{ fontSize: '10px' }}>
              {lockedPosCount > 0 ? 'Locked' : 'Safe'}
            </span>
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)', color: lockedPosCount > 0 ? '#dc2626' : 'var(--color-primary-dark)' }}>
            {lockedPosCount} POs Blocked
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {lockedPosCount > 0 ? 'Exceeds 100% project baseline' : 'All orders within budget'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow-pill">Field Requisitions</span>
            <span className="eyebrow-pill" style={{ color: '#0284c7', background: '#f0f9ff', padding: '2px 7px', borderRadius: '9999px' }}>Field PRs</span>
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
            {requisitions.length} Items
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {pendingPrCount} pending review & allocation
          </span>
        </div>

        <div className="apple-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="eyebrow-pill">Approved Vendors</span>
            <span className="eyebrow-pill" style={{ color: '#059669', background: '#ecfdf5', padding: '2px 7px', borderRadius: '9999px' }}>Verified</span>
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
            {suppliers.length} Certified
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            GSTIN & Mill Test verified
          </span>
        </div>
      </div>

      {/* View 1: Purchase Orders List */}
      {activeTab === 'pos' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Purchase Orders & Commitments</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Deterministic budget checking: orders exceeding 100% of approved baseline are locked automatically.
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {focusedPoFilter && (
                <button
                  type="button"
                  className="apple-filter-pill active"
                  onClick={() => setFocusedPoFilter(null)}
                >
                  PO: {focusedPoFilter} ×
                </button>
              )}
              {focusedProjectFilter && (
                <button
                  type="button"
                  className="apple-filter-pill active"
                  onClick={() => setFocusedProjectFilter(null)}
                >
                  Project: {focusedProjectFilter} ×
                </button>
              )}
              <button
                className="btn-secondary"
                onClick={exportPurchaseOrdersCSV}
                style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', padding: '8px 14px' }}
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>PO Number & Date</th>
                  <th>Supplier / Vendor</th>
                  <th>Project Code</th>
                  <th>Line Items Breakdown</th>
                  <th style={{ textAlign: 'right' }}>Total Amount</th>
                  <th style={{ textAlign: 'center' }}>Budget Impact</th>
                  <th>Status</th>
                  <th>Expected Delivery</th>
                  <th style={{ textAlign: 'center' }}>PDF / Print</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders
                  .filter(po => {
                    if (focusedPoFilter && po.poNumber !== focusedPoFilter && po.id !== focusedPoFilter) return false;
                    if (focusedProjectFilter && po.projectCode !== focusedProjectFilter) return false;
                    return true;
                  })
                  .map(po => {
                  const isLocked = po.status === 'Locked: Overrun';
                  return (
                    <tr key={po.id} style={{ background: isLocked ? 'rgba(239, 68, 68, 0.04)' : undefined }}>
                      <td>
                        <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: isLocked ? 'var(--color-red)' : 'var(--color-emerald)' }}>
                          {po.poNumber}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>Issued: {po.issueDate}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{po.supplierName}</div>
                        {po.vendorCode && (
                          <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                            Code: {po.vendorCode}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="status-pill pending" style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                          {po.projectCode}
                        </span>
                        {po.stageTitle && (
                          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <span style={{ color: 'var(--color-brand-cyan)' }}>↳</span> {po.stageTitle}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: '12px', maxWidth: '240px', color: 'var(--text-secondary)' }}>
                          {po.items.map((it, idx) => (
                            <div key={idx} style={{ lineHeight: '1.4' }}>
                              • {it.itemName} ({it.qty}{it.uom ? ` ${it.uom}` : 'x'})
                            </div>
                          ))}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                        ₹{(po.totalAmount / 100000).toFixed(2)} Lakh
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: po.budgetCheck.resultingUtilization > 100 ? 'var(--color-red)' : 'var(--color-emerald)', fontSize: '12.5px' }}>
                          {po.budgetCheck.resultingUtilization}%
                        </div>
                        <div className="progress-track" style={{ height: '5px', width: '70px', margin: '4px auto 0' }}>
                          <div
                            className={`progress-fill ${po.budgetCheck.resultingUtilization > 100 ? 'red' : 'green'}`}
                            style={{ width: `${Math.min(po.budgetCheck.resultingUtilization, 100)}%` }}
                          />
                        </div>
                        {po.budgetCheck.overrideApprovedBy && (
                          <div style={{ fontSize: '10px', color: 'var(--color-emerald)', marginTop: '2px' }}>
                            Override by {po.budgetCheck.overrideApprovedBy}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill ${
                          isLocked ? 'alert' :
                          po.status === 'Approved' ? 'completed' : 'pending'
                        }`}>
                          {po.status}
                        </span>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                        {po.expectedDelivery}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '11.5px' }}
                          title="Print / Download Official Branded Ligent PO PDF"
                          onClick={() => setPrintPoTarget(po)}
                        >
                          <FileText size={12} />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 2: Material Purchase Requisitions (PR) Wizard & Ledger */}
      {activeTab === 'requisitions' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Material Purchase Requisitions (PR) & Yard Check</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Field engineers raise material requirements. The system automatically inspects Peenya Yard stock before issuing vendor POs.
              </div>
            </div>
            <button className="btn-lime" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={() => setIsNewPrOpen(true)}>
              <Plus size={14} />
              <span>Raise Material PR</span>
            </button>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>PR Number & Date</th>
                  <th>Project Code</th>
                  <th>Requester</th>
                  <th>Material & Quantity</th>
                  <th>Peenya Yard Stock Check</th>
                  <th>PR Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requisitions.map(pr => {
                  const hasDeficit = pr.stockAvailability.deficitQty > 0;
                  return (
                    <tr key={pr.id}>
                      <td>
                        <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>
                          {pr.prNumber}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                          Required: {pr.dateRequired}
                        </div>
                      </td>
                      <td>
                        <span className="status-pill pending" style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                          {pr.projectCode}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{pr.requester}</div>
                        {pr.notes && <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '1px' }}>{pr.notes}</div>}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{pr.itemName}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '1px', fontVariantNumeric: 'tabular-nums' }}>
                          Quantity: <strong>{pr.qtyRequired} {pr.uom}</strong>
                        </div>
                      </td>
                      <td>
                        {hasDeficit ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <span className="status-pill alert" style={{ fontSize: '11px' }}>
                              Deficit: {pr.stockAvailability.deficitQty} {pr.uom}
                            </span>
                            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                              Available in Yard: {pr.stockAvailability.availableInYard} {pr.uom}
                            </span>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                            <span className="status-pill completed" style={{ fontSize: '11px' }}>
                              ✓ Available ({pr.stockAvailability.availableInYard} {pr.uom})
                            </span>
                            <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                              {pr.stockAvailability.yardLocation}
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill ${
                          pr.status === 'Yard Stock Reserved' ? 'completed' :
                          pr.status === 'PO Issued' ? 'info' : 'pending'
                        }`}>
                          {pr.status}
                        </span>
                        {pr.linkedPoNumber && (
                          <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--color-emerald)', marginTop: '2px' }}>
                            PO: {pr.linkedPoNumber}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                          {pr.status === 'PO Issued' ? (
                            <span className="status-pill completed" style={{ fontSize: '11px' }}>
                              ✓ PO Linked
                            </span>
                          ) : pr.status === 'Yard Stock Reserved' ? (
                            <span className="status-pill completed" style={{ fontSize: '11px' }}>
                              ✓ Reserved
                            </span>
                          ) : hasDeficit ? (
                            <button
                              className="btn-lime"
                              style={{ padding: '5px 10px', fontSize: '11.5px' }}
                              onClick={() => handleConvertPrToPo(pr)}
                              title="Generate Supplier PO for Deficit Quantity"
                            >
                              <Plus size={12} />
                              <span>Generate PO</span>
                            </button>
                          ) : (
                            <button
                              className="btn-secondary"
                              style={{ padding: '5px 10px', fontSize: '11.5px' }}
                              onClick={() => handleIssuePrFromYard(pr.id)}
                              title="Reserve & Issue from Peenya Central Yard"
                            >
                              <Package size={12} />
                              <span>Issue from Yard</span>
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
      {/* View 2B: Project IPRs & Procurement Purchase Invoice Recording */}
      {activeTab === 'iprs' && (
        <UnifiedIprQueuePanel mode="procurement" onUpdated={refresh} />
      )}

      {/* View 3: Supplier Quote Comparison Matrix */}
      {activeTab === 'comparison' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 className="card-title">Live Supplier Quote Comparison Matrix</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Side-by-side vendor bid comparison saved to the ERP ledger — compare unit rate, lead time, and award directly into a Purchase Order.
              </div>
            </div>
            <button
              type="button"
              className="btn-lime"
              onClick={() => {
                setSqProjectCode(projects[0]?.code || '');
                setSqVendorName(suppliers[0]?.vendorName || '');
                setIsAddQuoteOpen(true);
              }}
            >
              <Plus size={14} />
              <span>Add Supplier Quote</span>
            </button>
          </div>

          {supplierQuotes.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center', border: '1px dashed var(--border-subtle)', borderRadius: '14px', color: 'var(--text-secondary)' }}>
              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>No vendor quotations logged yet</div>
              <div style={{ fontSize: '12.5px', marginTop: '4px' }}>
                Click <strong>Add Supplier Quote</strong> above to compare multiple vendor quotes side by side before issuing a PO.
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
              {supplierQuotes.map(sq => {
                const key = `${sq.itemName.toLowerCase()}::${sq.projectCode || ''}`;
                const isLowestRate = sq.status !== 'Archived' && lowestActiveRateByItem[key] === sq.unitPrice;
                const totalPrice = Number((sq.qty * sq.unitPrice).toFixed(2));
                const isAwarded = sq.status === 'Awarded';

                return (
                  <div
                    key={sq.id}
                    className="bento-card"
                    style={{
                      border: isAwarded
                        ? '1.5px solid var(--color-emerald)'
                        : isLowestRate
                          ? '1.5px solid #84cc16'
                          : '1px solid var(--border-subtle)',
                      background: isAwarded
                        ? 'rgba(5, 150, 105, 0.04)'
                        : sq.status === 'Archived'
                          ? 'var(--bg-canvas)'
                          : 'var(--bg-card)',
                      opacity: sq.status === 'Archived' ? 0.68 : 1,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '14px',
                      padding: '20px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em', margin: 0 }}>
                          {sq.vendorName}
                        </h3>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px', fontWeight: 600 }}>
                          {sq.itemName}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px', fontFamily: 'var(--font-mono)' }}>
                          {sq.projectCode || 'General Inventory'} · {sq.qty} {sq.uom} · {sq.quotedDate}
                        </div>
                      </div>
                      {isAwarded ? (
                        <span className="status-pill completed" style={{ fontSize: '10.5px' }}>
                          <CheckCircle2 size={11} style={{ marginRight: '4px' }} />
                          Awarded {sq.awardedPoNumber ? `(${sq.awardedPoNumber})` : ''}
                        </span>
                      ) : isLowestRate ? (
                        <span className="status-pill completed" style={{ fontSize: '10.5px' }}>
                          <Sparkles size={11} style={{ marginRight: '4px' }} />
                          Lowest Rate
                        </span>
                      ) : (
                        <span className="status-pill pending" style={{ fontSize: '10.5px' }}>{sq.status}</span>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Rate per {sq.uom}:</span>
                        <strong style={{ fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-mono)' }}>₹{sq.unitPrice.toLocaleString('en-IN')}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Basic Quotation Value:</span>
                        <strong style={{ fontSize: '14px', color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                          ₹{totalPrice >= 100000 ? `${(totalPrice / 100000).toFixed(2)} Lakh` : totalPrice.toLocaleString('en-IN')}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Delivery Lead Time:</span>
                        <strong style={{ color: 'var(--text-primary)' }}>{sq.leadTimeDays} Days</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Payment Terms:</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{sq.paymentTerms}</span>
                      </div>
                    </div>

                    {sq.warrantyTerms && (
                      <div style={{ background: 'var(--bg-canvas)', padding: '10px 12px', borderRadius: '10px', fontSize: '11.5px', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}>
                        {sq.warrantyTerms}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                      {sq.status === 'Active' && (
                        <>
                          <button
                            type="button"
                            className={isLowestRate ? 'btn-lime' : 'btn-secondary'}
                            style={{ flex: 1, justifyContent: 'center', padding: '10px' }}
                            onClick={() => {
                              applySupplierDefaults(sq.vendorName);
                              if (sq.projectCode) setProjectCode(sq.projectCode);
                              setAwardedQuoteId(sq.id);
                              setPoItems([
                                {
                                  itemName: sq.itemName,
                                  hsnSac: '',
                                  uom: sq.uom,
                                  qty: sq.qty,
                                  unitPrice: sq.unitPrice,
                                  discountPercent: 0,
                                  taxRate: 18
                                }
                              ]);
                              setIsNewPoOpen(true);
                            }}
                          >
                            <span>Award & Issue PO</span>
                            <ArrowRight size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn-ghost"
                            title="Archive Quote"
                            onClick={() => {
                              industrialStore.archiveSupplierQuote(sq.id);
                              refresh();
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <NativeModalDialog open={isAddQuoteOpen} onClose={() => setIsAddQuoteOpen(false)} ariaLabelledBy="add-sq-title" style={{ maxWidth: '580px', width: '94vw', padding: 0 }}>
            <form onSubmit={handleSaveSupplierQuote} style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
              <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
                <h1 id="add-sq-title" className="modal-title" style={{ margin: 0, fontSize: '16px' }}>Record Supplier Quotation</h1>
                <button type="button" className="modal-close-btn" aria-label="Close quote modal" onClick={() => setIsAddQuoteOpen(false)}>×</button>
              </div>
              <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="sq-proj" className="form-label">Project Work Order</label>
                    <select id="sq-proj" className="form-select" value={sqProjectCode} onChange={e => setSqProjectCode(e.target.value)}>
                      <option value="">General Inventory / Common</option>
                      {projects.map(p => <option key={p.id} value={p.code}>{p.code} — {p.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sq-vnd" className="form-label">Vendor / Supplier *</label>
                    <input
                      id="sq-vnd"
                      list="sq-vendor-suggestions"
                      required
                      className="form-input"
                      value={sqVendorName}
                      onChange={e => setSqVendorName(e.target.value)}
                      placeholder="Select or enter supplier name"
                    />
                    <datalist id="sq-vendor-suggestions">
                      {suppliers.map(s => <option key={s.id} value={s.vendorName} />)}
                    </datalist>
                  </div>
                </div>
                <div>
                  <label htmlFor="sq-item" className="form-label">Material / Component Specification *</label>
                  <input id="sq-item" required className="form-input" value={sqItemName} onChange={e => setSqItemName(e.target.value)} placeholder="e.g. IS 2062 Gr.B MS Plates 25mm" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr 1fr', gap: '8px' }}>
                  <div>
                    <label htmlFor="sq-qty" className="form-label">Qty *</label>
                    <input id="sq-qty" required type="number" min={1} className="form-input tabular-nums" value={sqQty} onChange={e => setSqQty(Number(e.target.value))} />
                  </div>
                  <div>
                    <label htmlFor="sq-uom" className="form-label">UOM *</label>
                    <input id="sq-uom" required className="form-input" value={sqUom} onChange={e => setSqUom(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="sq-rate" className="form-label">Unit Rate (₹) *</label>
                    <input id="sq-rate" required type="number" min={1} className="form-input tabular-nums" value={sqUnitPrice} onChange={e => setSqUnitPrice(Number(e.target.value))} />
                  </div>
                  <div>
                    <label htmlFor="sq-lead" className="form-label">Lead (Days)</label>
                    <input id="sq-lead" required type="number" min={0} className="form-input tabular-nums" value={sqLeadTimeDays} onChange={e => setSqLeadTimeDays(Number(e.target.value))} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="sq-terms" className="form-label">Payment Terms</label>
                    <input id="sq-terms" className="form-input" value={sqPaymentTerms} onChange={e => setSqPaymentTerms(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="sq-warr" className="form-label">Warranty / MTC Terms</label>
                    <input id="sq-warr" className="form-input" value={sqWarrantyTerms} onChange={e => setSqWarrantyTerms(e.target.value)} placeholder="e.g. Mill Test Cert 3.1" />
                  </div>
                </div>
              </div>
              <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setIsAddQuoteOpen(false)}>Cancel</button>
                <button type="submit" className="btn-lime">Save to Quote Matrix</button>
              </div>
            </form>
          </NativeModalDialog>
        </div>
      )}

      {/* Modal 1: Multi-Line Purchase Order Builder */}
      <NativeModalDialog
        open={isNewPoOpen}
        onClose={() => setIsNewPoOpen(false)}
        ariaLabelledBy="new-po-dialog-title"
        className="modal-card"
        style={{ maxWidth: '940px', width: '96vw', maxHeight: '92vh', padding: 0, overflow: 'hidden' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '92vh', overflowY: 'auto' }}>
            <div className="modal-header" style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10 }}>
              <div>
                <h1 id="new-po-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
                  Issue Commercial Purchase Order
                </h1>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Full GST-compliant PO with Vendor, Delivery, HSN/SAC, Taxes, Terms &amp; live budget overrun safeguards.
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close purchase order builder" onClick={() => setIsNewPoOpen(false)}>×</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Vendor / Approved Supplier *</label>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <select
                      className="form-select"
                      style={{ maxWidth: '185px', fontSize: '12px' }}
                      value={suppliers.some(s => s.vendorName === supplierName) ? supplierName : ''}
                      onChange={e => {
                        if (e.target.value) applySupplierDefaults(e.target.value);
                      }}
                    >
                      <option value="">-- Choose Vendor --</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.vendorName}>
                          {s.vendorName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Or custom vendor..."
                      value={supplierName}
                      onChange={e => setSupplierName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Project Code to Charge *</label>
                  <select
                    className="form-select"
                    value={projectCode}
                    onChange={e => {
                      setProjectCode(e.target.value);
                      setPoStageId('');
                    }}
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.code}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.1fr 1.1fr 1.6fr', gap: '10px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Ven. Code</label>
                  <input type="text" className="form-input" value={vendorCode} onChange={e => setVendorCode(e.target.value)} placeholder="VEN-001" />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Vendor GSTIN</label>
                  <input type="text" className="form-input" value={vendorGstin} onChange={e => setVendorGstin(e.target.value.toUpperCase())} placeholder="27..." />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Kind Attn.</label>
                  <input type="text" className="form-input" value={poKindAttn} onChange={e => setPoKindAttn(e.target.value)} placeholder="Supplier contact" />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Vendor Address</label>
                  <input type="text" className="form-input" value={vendorAddress} onChange={e => setVendorAddress(e.target.value)} placeholder="Bavdhan, Pune, Maharashtra" />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">PO Issue Date</label>
                  <CrmDatePicker value={poIssueDate} onChange={setPoIssueDate} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Expected Delivery</label>
                  <CrmDatePicker value={poExpectedDelivery} onChange={setPoExpectedDelivery} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Ref. No. (Vendor Quote)</label>
                  <input type="text" className="form-input" value={poRefNo} onChange={e => setPoRefNo(e.target.value)} placeholder="QTN-..." />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Ref. Date (Dt.)</label>
                  <CrmDatePicker value={poRefDate} onChange={setPoRefDate} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.5fr', gap: '10px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Pay. Terms</label>
                  <input type="text" className="form-input" value={poPaymentTerms} onChange={e => setPoPaymentTerms(e.target.value)} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Transport</label>
                  <input type="text" className="form-input" value={poTransport} onChange={e => setPoTransport(e.target.value)} placeholder="By Road / Supplier Scope" />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Validity</label>
                  <input type="text" className="form-input" value={poValidity} onChange={e => setPoValidity(e.target.value)} placeholder="30 Days" />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Delivery Address</label>
                  <input type="text" className="form-input" value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} />
                </div>
              </div>

              {/* Milestone Stage Assignment */}
              {targetProject && targetProject.stages && targetProject.stages.length > 0 && (
                <div className="form-group" style={{ margin: 0, padding: '10px 14px', background: 'var(--bg-canvas)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ marginBottom: 0, fontSize: '12px', fontWeight: 600 }}>Milestone Stage (Budget Debit)</label>
                    {targetProject.budgetingMode && (
                      <span style={{
                        fontSize: '10.5px',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: targetProject.budgetingMode === 'Stage-Wise' ? '#ecfdf5' : '#eff6ff',
                        border: `1px solid ${targetProject.budgetingMode === 'Stage-Wise' ? '#a7f3d0' : '#bfdbfe'}`,
                        color: targetProject.budgetingMode === 'Stage-Wise' ? '#047857' : '#1d4ed8'
                      }}>
                        Mode: <strong>{targetProject.budgetingMode === 'Stage-Wise' ? '⚡ Stage-Wise' : '🏢 Whole Cap'}</strong>
                      </span>
                    )}
                  </div>
                  <select
                    className="form-select"
                    value={poStageId}
                    onChange={e => setPoStageId(e.target.value)}
                    style={{ fontSize: '12.5px' }}
                  >
                    <option value="">Whole Project / Unallocated to Stage</option>
                    {targetProject.stages.map(st => {
                      const allocated = st.budgetAllocated || 0;
                      const spent = (st.actualCost || 0) + (st.committedCost || 0);
                      const headroom = allocated - spent;
                      return (
                        <option key={st.id} value={st.id}>
                          {st.title} — Budget: ₹{(allocated / 100000).toFixed(1)}L | Headroom: ₹{(headroom / 100000).toFixed(1)}L {headroom < 0 ? '⚠️ (Overrun)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Multi-Line Items Table */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label className="form-label" style={{ marginBottom: 0 }}>Itemized Purchase Lines ({poItems.length})</label>
                  <button type="button" className="btn-secondary" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={handleAddPoItem}>
                    <Plus size={13} /> Add Line Item
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 0.85fr 0.7fr 0.75fr 1fr 0.65fr 0.65fr auto', gap: '6px', padding: '0 8px', fontSize: '10.5px', fontWeight: 700, color: 'var(--text-tertiary)' }}>
                    <span>Description</span><span>HSN/SAC</span><span>Units</span><span>Qty</span><span>Rate (₹)</span><span>Dis%</span><span>Tax%</span><span></span>
                  </div>
                  {poItems.map((item, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2.2fr 0.85fr 0.7fr 0.75fr 1fr 0.65fr 0.65fr auto', gap: '6px', alignItems: 'center', background: 'var(--bg-canvas)', padding: '8px 10px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Material description..."
                        value={item.itemName}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].itemName = e.target.value;
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="HSN"
                        value={item.hsnSac}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].hsnSac = e.target.value;
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="text"
                        className="form-input"
                        placeholder="UOM"
                        value={item.uom}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].uom = e.target.value;
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        className="form-input tabular-nums"
                        placeholder="Qty"
                        value={item.qty}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].qty = Number(e.target.value);
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="number"
                        step="any"
                        className="form-input tabular-nums"
                        placeholder="Rate"
                        value={item.unitPrice}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].unitPrice = Number(e.target.value);
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        className="form-input tabular-nums"
                        placeholder="0"
                        value={item.discountPercent}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].discountPercent = Number(e.target.value);
                          setPoItems(updated);
                        }}
                      />
                      <input
                        type="number"
                        min={0}
                        max={28}
                        step="any"
                        className="form-input tabular-nums"
                        placeholder="18"
                        value={item.taxRate}
                        onChange={e => {
                          const updated = [...poItems];
                          updated[idx].taxRate = Number(e.target.value);
                          setPoItems(updated);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePoItem(idx)}
                        disabled={poItems.length <= 1}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-tertiary)', cursor: poItems.length > 1 ? 'pointer' : 'not-allowed', padding: 4 }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Terms, Special Instructions & Rejections */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '10px', background: 'var(--bg-canvas)', padding: '10px 12px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label className="form-label" style={{ margin: 0 }}>Terms &amp; Conditions Rows</label>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ fontSize: '11px', padding: '2px 6px' }}
                      onClick={() => setPoTermsList(prev => [...prev, { term: '', condition: '' }])}
                    >
                      + Add Row
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {poTermsList.map((row, idx) => (
                      <div key={idx} style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr auto', gap: '4px', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '4px 6px', fontSize: '11px' }}
                          placeholder="Term (e.g. Taxes)"
                          value={row.term}
                          onChange={e => setPoTermsList(prev => prev.map((x, i) => i === idx ? { ...x, term: e.target.value } : x))}
                        />
                        <input
                          type="text"
                          className="form-input"
                          style={{ padding: '4px 6px', fontSize: '11px' }}
                          placeholder="Condition (e.g. As Applicable)"
                          value={row.condition}
                          onChange={e => setPoTermsList(prev => prev.map((x, i) => i === idx ? { ...x, condition: e.target.value } : x))}
                        />
                        {poTermsList.length > 1 && (
                          <button type="button" onClick={() => setPoTermsList(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}>×</button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="form-label">Special Instruction</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={poSpecialInstruction}
                    onChange={e => setPoSpecialInstruction(e.target.value)}
                    placeholder="Delivery / test certificate / unloading note..."
                  />
                </div>
                <div>
                  <label className="form-label">Rejections</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={poRejections}
                    onChange={e => setPoRejections(e.target.value)}
                    placeholder="Inspection & rejection return clause..."
                  />
                </div>
              </div>

              {/* Real-time Budget Check Indicator */}
              <div style={{
                background: isOverBudget ? 'rgba(239, 68, 68, 0.06)' : 'rgba(5, 150, 105, 0.06)',
                border: `1px solid ${isOverBudget ? 'rgba(239, 68, 68, 0.25)' : 'rgba(5, 150, 105, 0.25)'}`,
                padding: '14px 16px',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px'
              }}>
                <div>
                  <div style={{ fontSize: '11px', color: isOverBudget ? 'var(--color-red)' : 'var(--color-emerald)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Project Budget Utilization Impact ({poTaxSummary.isLocal ? 'Local CGST+SGST' : 'Interstate IGST'})
                  </div>
                  <div style={{ fontSize: '19px', fontWeight: 800, color: isOverBudget ? 'var(--color-red)' : 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums', marginTop: '2px' }}>
                    {resultingUtilization}% Utilization
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Basic: ₹{poTaxSummary.taxableSubtotal.toLocaleString('en-IN')} + GST: ₹{poTaxSummary.totalTax.toLocaleString('en-IN')} = <strong>Grand Total ₹{poTotal.toLocaleString('en-IN')}</strong> (Baseline: ₹{(approvedBudget / 100000).toFixed(1)}L)
                  </div>
                </div>

                {isOverBudget ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-red)', fontWeight: 700, fontSize: '12.5px' }}>
                    <ShieldAlert size={20} />
                    <span>Auto-Lock Triggered (&gt;{budgetLockThreshold}%)</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-emerald)', fontWeight: 700, fontSize: '12.5px' }}>
                    <CheckCircle size={20} />
                    <span>Within Approved Budget</span>
                  </div>
                )}
              </div>
            </div>

            <div className="modal-footer" style={{ marginTop: '10px' }}>
              <button type="button" className="btn-secondary" onClick={() => setIsNewPoOpen(false)}>
                Cancel
              </button>
              <button type="button" className={isOverBudget ? "btn-danger" : "btn-lime"} onClick={handleCreatePO}>
                {isOverBudget ? "Issue Locked PO (Requires Director Approval)" : "Issue Purchase Order"}
              </button>
            </div>
        </div>
      </NativeModalDialog>

      {/* Modal 2: Raise Material Purchase Requisition (PR) */}
      <NativeModalDialog
        open={isNewPrOpen}
        onClose={() => setIsNewPrOpen(false)}
        ariaLabelledBy="new-pr-dialog-title"
        className="modal-card"
        style={{ maxWidth: '580px', width: '95vw', padding: 0, overflow: 'hidden' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <div>
                <h1 id="new-pr-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
                  Raise Material Purchase Requisition (PR)
                </h1>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Site & Workshop requisitioning. Automatically checks Peenya Central Yard on-hand stock.
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close material requisition dialog" onClick={() => setIsNewPrOpen(false)}>×</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Project Code *</label>
                  <select
                    className="form-select"
                    value={prProjectCode}
                    onChange={e => setPrProjectCode(e.target.value)}
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.code}>
                        {p.code} ({p.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Requester Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={prRequester}
                    onChange={e => setPrRequester(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ gridColumn: 'span 2', margin: 0 }}>
                  <label className="form-label">Material / Component Description *</label>
                  <select
                    className="form-select"
                    style={{ marginBottom: '6px' }}
                    value={prItemName}
                    onChange={e => {
                      setPrItemName(e.target.value);
                      if (e.target.value.includes('Steel') || e.target.value.includes('TMT')) setPrUom('MT');
                      else if (e.target.value.includes('Plates')) setPrUom('Plates');
                      else if (e.target.value.includes('Cork') || e.target.value.includes('Mats')) setPrUom('Mats');
                      else setPrUom('Sets');
                    }}
                  >
                    <option value="Fe500D TMT Reinforcement Steel Bars">Fe500D TMT Reinforcement Steel Bars</option>
                    <option value="40mm High Tensile Boiler Steel Plates (SA-516 Gr 70)">40mm High Tensile Boiler Steel Plates (SA-516 Gr 70)</option>
                    <option value="Bilz Anti-Vibration Cork Isolation Mats (B4 Grade)">Bilz Anti-Vibration Cork Isolation Mats (B4 Grade)</option>
                    <option value="Fanuc Spindle Servo Motor & Alpha Drive Set">Fanuc Spindle Servo Motor & Alpha Drive Set</option>
                    <option value="Epoxy Non-Shrink Foundation Grout (M80 High Flow)">Epoxy Non-Shrink Foundation Grout (M80 High Flow)</option>
                  </select>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Or enter custom item name..."
                    value={prItemName}
                    onChange={e => setPrItemName(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Quantity Required</label>
                  <input
                    type="number"
                    className="form-input"
                    value={prQty}
                    onChange={e => setPrQty(Number(e.target.value))}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Unit of Measure (UOM)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={prUom}
                    onChange={e => setPrUom(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Date Required on Site</label>
                  <CrmDatePicker
                    aria-label="Date Required on Site"
                    value={prDateRequired}
                    onChange={setPrDateRequired}
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Engineering Remarks</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Critical for pit floor reinforcement cage"
                    value={prNotes}
                    onChange={e => setPrNotes(e.target.value)}
                  />
                </div>
              </div>

              {/* Peenya Yard Stock Check Indicator */}
              <div style={{
                background: prStockCheck.inStock ? 'rgba(5, 150, 105, 0.06)' : 'rgba(217, 119, 6, 0.06)',
                border: `1px solid ${prStockCheck.inStock ? 'rgba(5, 150, 105, 0.25)' : 'rgba(217, 119, 6, 0.25)'}`,
                padding: '16px',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <div>
                  <div style={{ fontSize: '11px', color: prStockCheck.inStock ? 'var(--color-emerald)' : 'var(--color-amber)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Peenya Central Yard Inventory Diagnostic
                  </div>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {prStockCheck.inStock
                      ? `In Stock (${prStockCheck.availableQty} available at ${prStockCheck.location})`
                      : `Stock Deficit (${prStockCheck.availableQty} available vs ${prQty} requested)`}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {prStockCheck.inStock
                      ? 'Requisition will automatically reserve materials directly from yard stock.'
                      : 'System will suggest vendor Purchase Order creation for the deficit amount.'}
                  </div>
                </div>

                <span className={`status-pill ${prStockCheck.inStock ? 'completed' : 'alert'}`}>
                  {prStockCheck.suggestedAction}
                </span>
              </div>
            </div>

            <div className="modal-footer" style={{ marginTop: '10px' }}>
              <button type="button" className="btn-secondary" onClick={() => setIsNewPrOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-lime" onClick={handleCreatePR}>
                Submit Material Requisition
              </button>
            </div>
        </div>
      </NativeModalDialog>
      {/* Print Branded Ligent PO Modal */}
      <PrintPOModal
        purchaseOrder={printPoTarget}
        isOpen={Boolean(printPoTarget)}
        onClose={() => setPrintPoTarget(null)}
      />
    </div>
  );
};
