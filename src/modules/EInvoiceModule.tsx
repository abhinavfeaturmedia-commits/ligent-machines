// Ligent Machines Statutory Compliance — E-Invoice (IRN) & E-Way Bill (EWB) Hub
// Complies with CBIC Rule 48(4) (E-Invoicing) and Rule 138 (E-Way Bill)
// Supports Free Govt NIC direct APIs, NIC Sandbox, and Paid GSP Aggregators (ClearTax, Masters India, Sandbox.co.in)

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Truck,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Printer,
  Download,
  Settings,
  RefreshCw,
  Search,
  Filter,
  ExternalLink,
  Zap,
  Building2,
  ChevronRight,
  Info,
  Key,
  Globe,
  Sliders,
  X,
  FileCheck2,
  AlertCircle,
  HelpCircle,
  Copy,
  Check
} from 'lucide-react';
import { CustomerInvoice, EInvoiceApiConfig, EInvoiceApiProvider, EWayBillRecord } from '../types';
import { industrialStore } from '../services/store';
import { einvoiceService, PROVIDER_CAPABILITIES, GenerateEInvoiceRequest } from '../services/einvoiceService';
import { PrintInvoiceModal } from '../components/PrintInvoiceModal';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import { LigentPrintDialog } from '../components/print/LigentDocumentShell';
import { isLocalGstSupply, isStatutoryTaxInvoice, resolveGstStateInfo } from '../utils/documentFormatting';
import { generateQrSvgDataUri } from '../utils/qrGenerator';
import { useToast } from '../components/ui/ToastContext';

interface EInvoiceModuleProps {
  onNavigateToTab?: (tab: any) => void;
  preSelectedInvoiceId?: string;
  onClearIntent?: () => void;
}

export const EInvoiceModule: React.FC<EInvoiceModuleProps> = ({ onNavigateToTab, preSelectedInvoiceId, onClearIntent }) => {
  const { showToast, confirmAction } = useToast();
  const [activeTab, setActiveTab] = useState<'ewb' | 'invoices' | 'api-settings'>('invoices');
  const [invoices, setInvoices] = useState<CustomerInvoice[]>(industrialStore.getInvoices());
  const [ewayBills, setEwayBills] = useState<EWayBillRecord[]>(industrialStore.getEWayBills());
  const [apiConfig, setApiConfig] = useState<EInvoiceApiConfig>(industrialStore.getEInvoiceConfig());

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CANCELLED' | 'EXPIRED'>('ALL');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'ALL' | 'GENERATED' | 'PENDING'>('ALL');

  // Modals & Drawers
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [selectedInvoiceForGen, setSelectedInvoiceForGen] = useState<CustomerInvoice | null>(null);
  const [isVehicleUpdateOpen, setIsVehicleUpdateOpen] = useState(false);
  const [selectedEwbForVehicleUpdate, setSelectedEwbForVehicleUpdate] = useState<EWayBillRecord | null>(null);
  const [newVehicleNumber, setNewVehicleNumber] = useState('');
  const [vehicleUpdateReason, setVehicleUpdateReason] = useState('Transshipment in Transit');

  // View / Print EWB Slip Modal
  const [selectedEwbForPrint, setSelectedEwbForPrint] = useState<EWayBillRecord | null>(null);
  const [isPrintEwbOpen, setIsPrintEwbOpen] = useState(false);

  // View Official NIC JSON Modal
  const [jsonModalContent, setJsonModalContent] = useState<string | null>(null);
  const [jsonModalTitle, setJsonModalTitle] = useState('');

  // Registered IRN Inspection Dialog
  const [registeredIrnTarget, setRegisteredIrnTarget] = useState<CustomerInvoice | null>(null);

  // Print Invoice Modal Linkage
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<CustomerInvoice | null>(null);
  const [isPrintInvoiceOpen, setIsPrintInvoiceOpen] = useState(false);

  // UI States
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Form State for E-Invoice Generation Modal
  const [genForm, setGenForm] = useState({
    transporterId: '27AABCV1290K1Z2',
    transporterName: 'VRL Logistics Heavy Haulage',
    vehicleNumber: 'MH-12-RN-8842',
    vehicleType: 'Regular' as 'Regular' | 'Over Dimensional Cargo (ODC)',
    transportMode: 'Road' as 'Road' | 'Rail' | 'Air' | 'Ship',
    distanceKm: 150,
    hsnCode: '998898',
    itemDescription: 'High-Tensile Fabricated Industrial Machinery & Foundation Assembly',
    dispatchFrom: 'Ground floor, Gat No. 463, Nighoje Road, Moi. Near Bhosale ESSAR petrol pump, Pune - 410501, Maharashtra',
    dispatchTo: 'Client Industrial Project Site',
    generateEwb: true
  });

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    showToast(`${label} copied to clipboard!`, 'info');
    setTimeout(() => setCopiedText(null), 2500);
  };

  // Re-subscribe to store updates
  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setInvoices(industrialStore.getInvoices());
      setEwayBills(industrialStore.getEWayBills());
      setApiConfig(industrialStore.getEInvoiceConfig());
    });
    return unsub;
  }, []);

  // Handle preSelectedInvoiceId if passed via navigation
  useEffect(() => {
    if (preSelectedInvoiceId) {
      const inv = industrialStore.getInvoices().find(i => i.id === preSelectedInvoiceId || i.invoiceNumber === preSelectedInvoiceId);
      if (inv && isStatutoryTaxInvoice(inv)) {
        if (inv.irnStatus === 'Generated') {
          setRegisteredIrnTarget(inv);
        } else {
          openGenerateModal(inv);
        }
      } else if (inv) {
        showToast(`${inv.invoiceNumber} is a ${inv.invoiceType || 'Proforma'} draft. Convert it to a Tax Invoice before E-Invoicing.`, 'warning');
      }
      onClearIntent?.();
    }
  }, [preSelectedInvoiceId]);

  const lookupCustomerForInvoice = (inv: CustomerInvoice) => {
    const customers = industrialStore.getCustomers('ALL');
    return customers.find(
      c => c.companyName.toLowerCase() === inv.customerName.toLowerCase() ||
           inv.customerName.toLowerCase().includes(c.companyName.toLowerCase().split(' ')[0])
    );
  };

  const openGenerateModal = (inv: CustomerInvoice) => {
    if (!isStatutoryTaxInvoice(inv)) {
      showToast(`${inv.invoiceNumber} is a Proforma / Converted draft and is ineligible for IRP E-Invoicing.`, 'warning');
      return;
    }
    setSelectedInvoiceForGen(inv);
    const sysSettings = industrialStore.getSystemSettings();
    const matchedCustomer = lookupCustomerForInvoice(inv);
    // Pre-fill form from invoice & Master Data
    const isCivil = inv.vertical === 'Civil Construction';
    const isMachining = inv.vertical === 'Machine Shop';
    const hsn = isCivil ? '995413' : isMachining ? '998719' : '998898';
    
    setGenForm({
      transporterId: apiConfig.defaultTransporterId || '27AABCV1290K1Z2',
      transporterName: apiConfig.defaultTransporterName || 'VRL Logistics Heavy Haulage',
      vehicleNumber: inv.vehicleNumber || 'MH-12-RN-8842',
      vehicleType: isCivil ? 'Over Dimensional Cargo (ODC)' : 'Regular',
      transportMode: 'Road',
      distanceKm: inv.distanceKm || apiConfig.defaultDistanceKm || 150,
      hsnCode: inv.hsnCode || hsn,
      itemDescription: `${inv.milestoneTitle} — ${inv.customerName}`,
      dispatchFrom: inv.dispatchFrom || apiConfig.plantAddress || sysSettings.companyAddress,
      dispatchTo: inv.dispatchTo || matchedCustomer?.address || `${inv.customerName} Project Facility, MIDC Industrial Area`,
      generateEwb: true
    });
    setIsGenerateModalOpen(true);
  };

  const handleExecuteGeneration = async () => {
    if (!selectedInvoiceForGen) return;
    if (!isStatutoryTaxInvoice(selectedInvoiceForGen)) {
      showToast('Proforma Invoices cannot be submitted for E-Invoicing. Convert to Tax Invoice first.', 'error');
      return;
    }

    const sysSettings = industrialStore.getSystemSettings();
    const matchedCustomer = lookupCustomerForInvoice(selectedInvoiceForGen);
    const buyerGstin = (selectedInvoiceForGen.customerGstin || matchedCustomer?.gstin || '').trim().toUpperCase();
    if (!buyerGstin || buyerGstin === 'PENDING-GSTIN-UPDATE' || buyerGstin.length < 15) {
      showToast(`Valid 15-character Buyer GSTIN is missing for ${selectedInvoiceForGen.customerName}. Update Customer Master before B2B IRN generation.`, 'error');
      return;
    }

    setIsGenerating(true);
    const sellerGstin = apiConfig.gstin || sysSettings.companyGstin || '27AACCL8889K1ZN';
    const sellerState = resolveGstStateInfo(sellerGstin, sysSettings.stateCode, sysSettings.stateName, '27');
    const buyerState = resolveGstStateInfo(
      buyerGstin,
      selectedInvoiceForGen.customerStateCode || matchedCustomer?.stateCode,
      selectedInvoiceForGen.customerStateName || matchedCustomer?.stateName,
      sellerState.code,
      genForm.dispatchTo
    );

    try {
      const req: GenerateEInvoiceRequest = {
        invoice: selectedInvoiceForGen,
        sellerGstin,
        sellerLegalName: sysSettings.companyName || 'Ligent Machines Pvt. Ltd.',
        sellerAddress: genForm.dispatchFrom,
        sellerPincode: '410501',
        sellerStateCode: sellerState.code,
        buyerGstin,
        buyerAddress: genForm.dispatchTo,
        buyerPincode: '410501',
        buyerStateCode: buyerState.code,
        hsnCode: genForm.hsnCode,
        itemDescription: genForm.itemDescription,
        generateEwayBill: genForm.generateEwb,
        transporterId: genForm.transporterId,
        transporterName: genForm.transporterName,
        vehicleNumber: genForm.vehicleNumber,
        vehicleType: genForm.vehicleType,
        transportMode: genForm.transportMode,
        distanceKm: genForm.distanceKm
      };

      const result = await einvoiceService.generateEInvoiceAndEwayBill(req);
      if (result.success) {
        showToast(result.message, 'success');
        setIsGenerateModalOpen(false);
        setActiveTab('ewb'); // Take user to view active transit
      } else {
        showToast('Generation failed. Please verify GSTIN and portal parameters.', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error occurred while connecting to E-Invoice API.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateVehicleSubmit = () => {
    if (!selectedEwbForVehicleUpdate || !newVehicleNumber.trim()) return;
    industrialStore.updateEWayBill(selectedEwbForVehicleUpdate.id, {
      vehicleNumber: newVehicleNumber.trim().toUpperCase()
    });
    showToast(`Part-B Vehicle successfully updated to ${newVehicleNumber.trim().toUpperCase()} (${vehicleUpdateReason})`, 'success');
    setIsVehicleUpdateOpen(false);
    setSelectedEwbForVehicleUpdate(null);
  };

  const handleCancelEwayBill = async (ewb: EWayBillRecord) => {
    const ok = await confirmAction({
      title: `Cancel E-Way Bill #${ewb.ewbNumber}?`,
      message: 'Under GST Rule 138, cancelling an E-Way Bill is permanent and irrevocable.',
      confirmLabel: 'Cancel E-Way Bill',
      tone: 'danger'
    });
    if (ok) {
      industrialStore.cancelEWayBill(ewb.id, 'Consignment shipment rescheduled by customer request');
      showToast(`E-Way Bill #${ewb.ewbNumber} cancelled. Status updated on portal.`, 'warning');
    }
  };

  // Statutory NIC Rule Enforcement: Cannot cancel IRN if an active E-Way Bill is associated
  const handleCancelIrn = async (inv: CustomerInvoice) => {
    const activeEwb = ewayBills.find(
      e => (e.invoiceNumber === inv.invoiceNumber || e.invoiceId === inv.id) && e.status === 'ACTIVE'
    );
    if (activeEwb) {
      showToast(`Cannot cancel IRN for ${inv.invoiceNumber} while active E-Way Bill #${activeEwb.ewbNumber} exists. Cancel the E-Way Bill first.`, 'warning');
      return;
    }

    const ok = await confirmAction({
      title: `Cancel IRN for ${inv.invoiceNumber}?`,
      message: 'Cancellation on the IRP is permanent and irrevocable. This invoice number cannot be reused for future E-Invoice generation.',
      confirmLabel: 'Cancel IRN',
      tone: 'danger'
    });
    if (ok) {
      industrialStore.updateInvoiceEInvoiceDetails(inv.id, {
        irnStatus: 'Cancelled'
      });
      showToast(`IRN for Invoice #${inv.invoiceNumber} cancelled on IRP.`, 'warning');
    }
  };

  const handleViewJson = (inv: CustomerInvoice) => {
    const sysSettings = industrialStore.getSystemSettings();
    const matchedCustomer = lookupCustomerForInvoice(inv);
    const sellerGstin = apiConfig.gstin || sysSettings.companyGstin || '27AACCL8889K1ZN';
    const sellerState = resolveGstStateInfo(sellerGstin, sysSettings.stateCode, sysSettings.stateName, '27');
    const buyerGstin = (inv.customerGstin || matchedCustomer?.gstin || '').trim().toUpperCase();
    const buyerAddress = inv.customerAddress || inv.dispatchTo || matchedCustomer?.address || 'Client Industrial Site';
    const buyerState = resolveGstStateInfo(
      buyerGstin,
      inv.customerStateCode || matchedCustomer?.stateCode,
      inv.customerStateName || matchedCustomer?.stateName,
      sellerState.code,
      buyerAddress
    );

    const req: GenerateEInvoiceRequest = {
      invoice: inv,
      sellerGstin,
      sellerLegalName: sysSettings.companyName || 'Ligent Machines Pvt. Ltd.',
      sellerAddress: inv.dispatchFrom || apiConfig.plantAddress || sysSettings.companyAddress,
      sellerPincode: '410501',
      sellerStateCode: sellerState.code,
      buyerGstin: buyerGstin || 'UNREGISTERED',
      buyerAddress,
      buyerPincode: '410501',
      buyerStateCode: buyerState.code,
      hsnCode: inv.hsnCode || '998898',
      itemDescription: inv.milestoneTitle,
      generateEwayBill: Boolean(inv.ewbNumber),
      transporterId: inv.transporterId,
      transporterName: inv.transporterName,
      vehicleNumber: inv.vehicleNumber,
      distanceKm: inv.distanceKm || 150
    };

    const json = einvoiceService.buildOfficialNicJson(req);
    setJsonModalTitle(`Official NIC E-Invoice JSON Schema v1.03 — ${inv.invoiceNumber}`);
    setJsonModalContent(json);
  };

  // Filter E-Way Bills
  const filteredEwbs = ewayBills.filter(ewb => {
    const matchesSearch = 
      ewb.ewbNumber.includes(searchQuery) ||
      ewb.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ewb.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ewb.vehicleNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ewb.transporterName.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'ALL' || ewb.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Only statutory Tax Invoices & Final Invoices are eligible for B2B E-Invoicing (exclude Proforma & Converted drafts)
  const statutoryInvoices = invoices.filter(isStatutoryTaxInvoice);

  // Filter Invoices
  const filteredInvoices = statutoryInvoices.filter(inv => {
    const matchesSearch = 
      inv.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      inv.milestoneTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.irn && inv.irn.toLowerCase().includes(searchQuery.toLowerCase()));

    const isGen = inv.irnStatus === 'Generated';
    const matchesStatus = 
      invoiceStatusFilter === 'ALL' ||
      (invoiceStatusFilter === 'GENERATED' && isGen) ||
      (invoiceStatusFilter === 'PENDING' && !isGen);

    return matchesSearch && matchesStatus;
  });

  // KPI Calculations (Statutory Tax/Final invoices only)
  const totalIrns = statutoryInvoices.filter(i => i.irnStatus === 'Generated').length;
  const activeEwbs = ewayBills.filter(e => e.status === 'ACTIVE').length;
  const pendingGenCount = statutoryInvoices.filter(i => i.irnStatus !== 'Generated').length;
  const totalTrackedValue = statutoryInvoices.reduce((sum, i) => sum + i.totalAmount, 0);

  const activeProviderMeta = PROVIDER_CAPABILITIES.find(p => p.id === apiConfig.provider) || PROVIDER_CAPABILITIES[0];
  const isSimulatedMode = apiConfig.provider === 'simulation';
  const isSandboxMode = apiConfig.provider === 'nic_sandbox' || apiConfig.environment === 'sandbox';
  const hasLiveCredentials = Boolean(apiConfig.gstin?.trim() && apiConfig.clientId?.trim());
  const gatewayBadgeLabel = isSimulatedMode
    ? 'SIMULATION'
    : isSandboxMode
      ? 'SANDBOX'
      : hasLiveCredentials
        ? 'CONFIGURED'
        : 'NOT CONFIGURED';
  const gatewayBadgeClass = !isSimulatedMode && !isSandboxMode && hasLiveCredentials ? 'completed' : 'warning';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Porcelain Statutory Gateway Status Bar (Eliminates Duplicate Dark Banner) */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div style={{ width: '32px', height: '32px', borderRadius: '10px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ShieldCheck size={16} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                {activeProviderMeta.name}
              </span>
              <span className={`status-pill ${gatewayBadgeClass}`} style={{ fontSize: '10px', padding: '1px 7px' }}>{gatewayBadgeLabel}</span>
              <span className="data-code" style={{ fontSize: '11px' }}>GSTIN {apiConfig.gstin}</span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              CGST Rule 48(4) IRN Registration & Rule 138 E-Way Bill Logistics • {activeProviderMeta.tier}
            </div>
          </div>
        </div>

        <div className="apple-toolbar-right">
          <button
            type="button"
            className="btn-secondary"
            style={{ fontSize: '11.5px', padding: '6px 14px', borderRadius: '9999px' }}
            onClick={() => setActiveTab('api-settings')}
          >
            <Sliders size={13} />
            <span>Configure API Gateway</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Bar - Apple Porcelain Cards */}
      <div className="apple-kpi-grid-4">
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Active E-Way Bills in Transit</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#ecfdf5', color: '#059669' }}>
              <Truck size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            {activeEwbs}
          </div>
          <span className="apple-kpi-sub" style={{ color: '#16a34a', fontWeight: 600 }}>
            ● Normal & ODC Shipments on Road
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Verified IRNs Generated</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#f0f9ff', color: '#0284c7' }}>
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            {totalIrns} <span style={{ fontSize: '13px', color: 'var(--text-tertiary)', fontWeight: 500 }}>/ {statutoryInvoices.length} Tax Bills</span>
          </div>
          <span className="apple-kpi-sub" style={{ color: '#0284c7' }}>
            IRP Cryptographic Signatures Registered
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Pending E-Invoice Generation</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#fffbeb', color: '#d97706' }}>
              <Clock size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: pendingGenCount > 0 ? '#d97706' : 'var(--text-primary)' }}>
            {pendingGenCount}
          </div>
          <span className="apple-kpi-sub" style={{ color: pendingGenCount > 0 ? '#b45309' : 'var(--text-tertiary)', fontWeight: pendingGenCount > 0 ? 600 : 400 }}>
            {pendingGenCount > 0 ? 'Action required before dispatch' : 'All invoices registered'}
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Total Value Complied</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#f5f3ff', color: '#7c3aed' }}>
              <FileCheck2 size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            ₹{(totalTrackedValue / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub" style={{ color: '#7c3aed' }}>
            GST Audit & NIC Gateway Sync
          </span>
        </div>
      </div>

      {/* Navigation Apple Toolbar */}
      <div className="apple-toolbar" style={{ marginBottom: '20px' }}>
        <div className="apple-segmented-group" role="tablist" aria-label="E-Invoice sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            className={`apple-segmented-item ${activeTab === 'invoices' ? 'active' : ''}`}
            onClick={() => setActiveTab('invoices')}
          >
            <FileText size={13} style={{ marginRight: '6px' }} />
            <span>Pending &amp; Registered Bills ({statutoryInvoices.length})</span>
            {pendingGenCount > 0 && (
              <span 
                style={{
                  background: '#fef3c7',
                  color: '#92400e',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  fontSize: '10px',
                  fontWeight: 700,
                  marginLeft: '6px'
                }}
              >
                {pendingGenCount} Pending
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ewb'}
            className={`apple-segmented-item ${activeTab === 'ewb' ? 'active' : ''}`}
            onClick={() => setActiveTab('ewb')}
          >
            <Truck size={13} style={{ marginRight: '6px' }} />
            <span>E-Way Bills ({ewayBills.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'api-settings'}
            className={`apple-segmented-item ${activeTab === 'api-settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('api-settings')}
          >
            <Settings size={13} style={{ marginRight: '6px' }} />
            <span>Advanced API Setup</span>
          </button>
        </div>

        {/* Global Search Box */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ position: 'relative' }}>
            <Search 
              size={13} 
              style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} 
            />
            <input
              type="text"
              placeholder="Search EWB, IRN, Client, Vehicle..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 12px 7px 30px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                fontSize: '12px',
                width: '240px',
                background: 'var(--bg-card)',
                outline: 'none',
                fontFamily: 'inherit'
              }}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', fontSize: '11px', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: ACTIVE E-WAY BILLS & TRANSIT */}
      {activeTab === 'ewb' && (
        <div className="bento-card" style={{ padding: '22px' }}>
          {/* Sub-Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['ALL', 'ACTIVE', 'CANCELLED', 'EXPIRED'] as const).map(st => (
                <button
                  key={st}
                  type="button"
                  className={`apple-filter-pill ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === 'ALL' ? 'All E-Way Bills' : st}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Showing <strong>{filteredEwbs.length}</strong> consignments
            </div>
          </div>

          {/* E-Way Bills Table */}
          <div className="table-container" tabIndex={0} role="region" aria-label="Active E-Way Bills Table">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>E-Way Bill No & Date</th>
                  <th>Customer & Destination</th>
                  <th>Consignment Goods</th>
                  <th>Vehicle & Part-B</th>
                  <th>Transporter / Carrier</th>
                  <th style={{ textAlign: 'right' }}>Value (₹)</th>
                  <th style={{ textAlign: 'center' }}>Validity Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEwbs.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
                      <Truck size={36} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                      <div style={{ fontWeight: 600 }}>No E-Way Bills matching the search filter</div>
                      <div style={{ fontSize: '12px', marginTop: '4px' }}>
                        Generate a new E-Way Bill from the "E-Invoice Generation" tab.
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredEwbs.map(ewb => {
                    const isOdc = ewb.vehicleType === 'Over Dimensional Cargo (ODC)';
                    return (
                      <tr 
                        key={ewb.id}
                        style={{ borderBottom: '1px solid var(--border-subtle)', transition: 'background 0.15s ease' }}
                        className="table-row-hover"
                      >
                        {/* EWB No */}
                        <td style={{ padding: '12px 14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <strong style={{ fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)', fontSize: '13px' }}>
                              {ewb.ewbNumber}
                            </strong>
                            <button
                              onClick={() => handleCopy(ewb.ewbNumber, 'EWB Number')}
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                              title="Copy E-Way Bill Number"
                            >
                              <Copy size={12} />
                            </button>
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Gen: {ewb.ewbDate}
                          </div>
                          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Inv: <strong>{ewb.invoiceNumber}</strong>
                          </div>
                        </td>

                        {/* Customer & Route */}
                        <td style={{ padding: '12px 14px' }}>
                          <div style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>{ewb.customerName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            GSTIN: <span style={{ fontFamily: 'var(--font-family-mono)' }}>{ewb.customerGstin}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                            📍 To: {ewb.shipToAddress.substring(0, 36)}... (Pin: {ewb.shipToPincode})
                          </div>
                        </td>

                        {/* Description */}
                        <td style={{ padding: '12px 14px', maxWidth: '240px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)', fontSize: '12px' }}>
                            {ewb.itemDescription}
                          </div>
                          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                            <span style={{ fontSize: '10px', background: 'var(--bg-canvas-subtle)', padding: '2px 6px', borderRadius: '4px', fontFamily: 'var(--font-family-mono)' }}>
                              HSN {ewb.hsnCode}
                            </span>
                            <span style={{ fontSize: '10px', background: 'var(--bg-canvas-subtle)', padding: '2px 6px', borderRadius: '4px' }}>
                              {ewb.distanceKm} KM
                            </span>
                          </div>
                        </td>

                        {/* Vehicle & Part-B */}
                        <td style={{ padding: '12px 14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span 
                              style={{
                                fontFamily: 'var(--font-family-mono)',
                                fontWeight: 800,
                                background: '#f1f5f9',
                                color: '#0f172a',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px'
                              }}
                            >
                              {ewb.vehicleNumber}
                            </span>
                            <button
                              onClick={() => {
                                setSelectedEwbForVehicleUpdate(ewb);
                                setNewVehicleNumber(ewb.vehicleNumber);
                                setIsVehicleUpdateOpen(true);
                              }}
                              style={{
                                background: 'none',
                                border: '1px dashed var(--border-subtle)',
                                borderRadius: '4px',
                                padding: '2px 6px',
                                fontSize: '10.5px',
                                color: 'var(--color-brand-emerald)',
                                cursor: 'pointer',
                                fontWeight: 600
                              }}
                              title="Update Vehicle Number (Part-B change for breakdown/transshipment)"
                            >
                              Update
                            </button>
                          </div>
                          <div style={{ fontSize: '10.5px', color: isOdc ? '#b45309' : 'var(--text-muted)', marginTop: '4px', fontWeight: isOdc ? 700 : 500 }}>
                            {isOdc ? '🚛 Over Dimensional Cargo (ODC)' : '🚚 Standard Road Cargo'}
                          </div>
                        </td>

                        {/* Transporter */}
                        <td style={{ padding: '12px 14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>{ewb.transporterName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            ID: <span style={{ fontFamily: 'var(--font-family-mono)' }}>{ewb.transporterId || 'Self/Direct'}</span>
                          </div>
                          {ewb.transporterDocNo && (
                            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                              LR: {ewb.transporterDocNo}
                            </div>
                          )}
                        </td>

                        {/* Total Value */}
                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, color: 'var(--color-primary-dark)' }}>
                            ₹{ewb.totalInvoiceValue.toLocaleString('en-IN')}
                          </div>
                          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Taxable: ₹{ewb.taxableAmount.toLocaleString('en-IN')}
                          </div>
                        </td>

                        {/* Status */}
                        <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                          <span 
                            className={`status-pill ${ewb.status === 'ACTIVE' ? 'success' : ewb.status === 'EXPIRED' ? 'alert' : 'neutral'}`}
                            style={{ fontSize: '10.5px', textTransform: 'uppercase' }}
                          >
                            {ewb.status}
                          </span>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                            Valid: {ewb.validUpto.split(' ')[0]}
                          </div>
                        </td>

                        {/* Actions */}
                        <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
                            <button
                              onClick={() => {
                                setSelectedEwbForPrint(ewb);
                                setIsPrintEwbOpen(true);
                              }}
                              className="btn-secondary"
                              style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '6px' }}
                              title="Print Official E-Way Bill Driver Slip"
                            >
                              <Printer size={13} />
                              <span>Slip</span>
                            </button>

                            {ewb.status === 'ACTIVE' && (
                              <button
                                onClick={() => handleCancelEwayBill(ewb)}
                                style={{
                                  background: 'none',
                                  border: '1px solid #fecaca',
                                  color: '#dc2626',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  cursor: 'pointer'
                                }}
                                title="Cancel E-Way Bill (within statutory 24-hour limit)"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: E-INVOICE GENERATION & REGISTRY */}
      {activeTab === 'invoices' && (
        <div className="bento-card" style={{ padding: '22px' }}>
          {/* Sub-Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['ALL', 'PENDING', 'GENERATED'] as const).map(f => (
                <button
                  key={f}
                  type="button"
                  className={`apple-filter-pill ${invoiceStatusFilter === f ? 'active' : ''}`}
                  onClick={() => setInvoiceStatusFilter(f)}
                >
                  {f === 'ALL' ? 'All Invoices' : f === 'PENDING' ? 'Pending E-Invoice' : 'IRN Generated'}
                </button>
              ))}
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Showing <strong>{filteredInvoices.length}</strong> billing records
            </div>
          </div>

          {/* Invoices List */}
          <div className="table-container" tabIndex={0} role="region" aria-label="E-Invoice Registry Table">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Invoice Number & Date</th>
                  <th>Client & Project</th>
                  <th>Milestone / Work Scope</th>
                  <th style={{ textAlign: 'right' }}>Total (₹)</th>
                  <th style={{ textAlign: 'center' }}>IRN & QR Status</th>
                  <th>IRN Hash / Ack</th>
                  <th style={{ textAlign: 'center' }}>Statutory Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map(inv => {
                  const isGenerated = inv.irnStatus === 'Generated';
                  return (
                    <tr 
                      key={inv.id}
                      style={{ borderBottom: '1px solid var(--border-subtle)' }}
                      className="table-row-hover"
                    >
                      {/* Inv No */}
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ fontWeight: 800, color: 'var(--color-primary-dark)', fontSize: '13px' }}>
                          {inv.invoiceNumber}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          Dated: {inv.issueDate}
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          Due: {inv.dueDate}
                        </div>
                      </td>

                      {/* Customer */}
                      <td style={{ padding: '12px 14px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>{inv.customerName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--color-brand-emerald)', fontWeight: 600, marginTop: '2px' }}>
                          {inv.projectCode}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                          Vertical: {inv.vertical || 'Engineering Services'}
                        </div>
                      </td>

                      {/* Milestone */}
                      <td style={{ padding: '12px 14px', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>{inv.milestoneTitle}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px' }}>
                          HSN: {inv.hsnCode || (inv.vertical === 'Civil Construction' ? '995413' : '998898')}
                        </div>
                      </td>

                      {/* Amount */}
                      <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                        <div style={{ fontWeight: 800, color: 'var(--color-primary-dark)' }}>
                          ₹{inv.totalAmount.toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          GST: ₹{inv.taxAmount.toLocaleString('en-IN')}
                        </div>
                      </td>

                      {/* IRN Status */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <span 
                          className={`status-pill ${inv.irnStatus === 'Generated' ? 'success' : inv.irnStatus === 'Cancelled' ? 'danger' : 'warning'}`}
                          style={{ 
                            fontSize: '10.5px',
                            background: inv.irnStatus === 'Cancelled' ? '#fee2e2' : undefined,
                            color: inv.irnStatus === 'Cancelled' ? '#991b1b' : undefined
                          }}
                        >
                          {inv.irnStatus === 'Generated' ? 'IRN Verified' : inv.irnStatus === 'Cancelled' ? 'IRN Cancelled' : 'Pending IRN'}
                        </span>
                        {inv.ewbNumber && inv.irnStatus !== 'Cancelled' && (
                          <div style={{ fontSize: '10px', color: '#16a34a', fontWeight: 600, marginTop: '4px' }}>
                            ✓ E-Way Bill Linked
                          </div>
                        )}
                      </td>

                      {/* IRN Hash */}
                      <td style={{ padding: '12px 14px' }}>
                        {isGenerated && inv.irn ? (
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <span 
                                style={{
                                  fontFamily: 'var(--font-family-mono)',
                                  fontSize: '11px',
                                  color: 'var(--color-primary-dark)',
                                  background: 'var(--bg-canvas-subtle)',
                                  padding: '2px 6px',
                                  borderRadius: '4px'
                                }}
                              >
                                {inv.irn.substring(0, 16)}...{inv.irn.substring(48)}
                              </span>
                              <button
                                onClick={() => handleCopy(inv.irn!, 'IRN Hash')}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                                title="Copy full 64-char IRN hash"
                              >
                                <Copy size={11} />
                              </button>
                            </div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                              Ack #{inv.ackNo || '112026889410'} • {inv.ackDate?.split(' ')[0]}
                            </div>
                          </div>
                        ) : inv.irnStatus === 'Cancelled' ? (
                          <span style={{ fontSize: '11px', color: '#dc2626', fontStyle: 'italic' }}>
                            Cancelled on Portal (IRN Revoked)
                          </span>
                        ) : (
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            Not registered on IRP
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          {inv.irnStatus === 'Cancelled' ? (
                            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                              Irrevocable
                            </span>
                          ) : !isGenerated ? (
                            <button
                              onClick={() => openGenerateModal(inv)}
                              className="btn-primary"
                              style={{ padding: '5px 12px', fontSize: '11.5px', borderRadius: '6px' }}
                            >
                              <Zap size={13} />
                              <span>Generate IRN</span>
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedInvoiceForPrint(inv);
                                  setIsPrintInvoiceOpen(true);
                                }}
                                className="btn-secondary"
                                style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '6px' }}
                                title="Print Official Tax Invoice with B2B QR Code & IRN"
                              >
                                <Printer size={13} />
                                <span>Tax Inv</span>
                              </button>

                              <button
                                onClick={() => handleViewJson(inv)}
                                style={{
                                  background: 'none',
                                  border: '1px solid var(--border-subtle)',
                                  borderRadius: '6px',
                                  padding: '4px 8px',
                                  fontSize: '11px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  color: 'var(--text-secondary)'
                                }}
                                title="View official NIC JSON Schema"
                              >
                                <Download size={12} />
                                <span>JSON</span>
                              </button>

                              <button
                                onClick={() => handleCancelIrn(inv)}
                                style={{
                                  background: 'none',
                                  border: '1px solid #fecaca',
                                  borderRadius: '6px',
                                  padding: '4px 8px',
                                  fontSize: '11px',
                                  cursor: 'pointer',
                                  color: '#dc2626'
                                }}
                                title="Cancel IRN on IRP (Statutory rule: requires E-Way Bill to be cancelled first)"
                              >
                                Cancel IRN
                              </button>
                            </>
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

      {/* TAB 3: API GATEWAY & PROVIDER OPTIONS (FREE VS PAID) */}
      {activeTab === 'api-settings' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px' }}>
          {/* Provider Comparison & Selection */}
          <div className="card" style={{ padding: '24px' }}>
            <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px', marginBottom: '20px' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--color-primary-dark)', margin: 0 }}>
                Statutory API Gateways & Service Providers
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Select how Ligent Machines communicates with the GST Invoice Registration Portal (IRP). You can choose between 100% Free Government APIs or High-Speed Enterprise GSPs.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {PROVIDER_CAPABILITIES.map(prov => {
                const isSelected = apiConfig.provider === prov.id;
                return (
                  <div
                    key={prov.id}
                    onClick={() => {
                      industrialStore.updateEInvoiceConfig({ provider: prov.id });
                      setApiConfig(industrialStore.getEInvoiceConfig());
                      showToast(`Active E-Invoice Provider switched to ${prov.name}`, 'info');
                    }}
                    style={{
                      border: `1.5px solid ${isSelected ? 'var(--color-brand-emerald)' : 'var(--border-subtle)'}`,
                      borderRadius: '12px',
                      padding: '16px 18px',
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(16, 185, 129, 0.03)' : 'var(--bg-card)',
                      transition: 'all 0.15s ease',
                      position: 'relative'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div 
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            border: `2px solid ${isSelected ? '#10b981' : '#cbd5e1'}`,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          {isSelected && <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} />}
                        </div>
                        <div>
                          <strong style={{ fontSize: '14px', color: 'var(--color-primary-dark)' }}>{prov.name}</strong>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {prov.tier} • <strong style={{ color: prov.tier.includes('Free') ? '#16a34a' : 'var(--color-primary-dark)' }}>{prov.costPerInvoice}</strong>
                          </div>
                        </div>
                      </div>

                      {isSelected && (
                        <span 
                          style={{
                            background: '#ecfdf5',
                            color: '#065f46',
                            border: '1px solid #a7f3d0',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '10.5px',
                            fontWeight: 800
                          }}
                        >
                          ACTIVE PROVIDER
                        </span>
                      )}
                    </div>

                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '10px', lineHeight: 1.45 }}>
                      {prov.description}
                    </p>

                    <div style={{ display: 'flex', gap: '12px', marginTop: '10px', fontSize: '11px', color: 'var(--text-muted)' }}>
                      <span>IP Whitelisting: <strong>{prov.requiresStaticIp ? 'Required (Govt)' : 'Not Needed'}</strong></span>
                      <span>•</span>
                      <span>RSA Encryption: <strong>{prov.requiresRsaCrypto ? 'Portal Managed' : 'Auto via SDK'}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Credentials & Company Defaults */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card" style={{ padding: '22px' }}>
              <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--color-primary-dark)', margin: 0 }}>
                  GSTIN & Authentication Credentials
                </h3>
                <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Supplied by NIC Portal / GSP Aggregator
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Company GSTIN
                  </label>
                  <input
                    type="text"
                    value={apiConfig.gstin}
                    onChange={(e) => {
                      const updated = { ...apiConfig, gstin: e.target.value.toUpperCase() };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Environment Mode
                  </label>
                  <select
                    className="form-select"
                    value={apiConfig.environment}
                    onChange={(e) => {
                      const updated = { ...apiConfig, environment: e.target.value as 'sandbox' | 'production' };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                      showToast(`Environment switched to ${e.target.value}`, 'info');
                    }}
                  >
                    <option value="sandbox">Sandbox / Staging (Risk-free testing)</option>
                    <option value="production">Production (Official legal filing to IRP)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Client ID / App Key
                  </label>
                  <input
                    type="text"
                    value={apiConfig.clientId}
                    onChange={(e) => {
                      const updated = { ...apiConfig, clientId: e.target.value };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Client Secret / Auth Token
                  </label>
                  <input
                    type="password"
                    value={apiConfig.clientSecret}
                    onChange={(e) => {
                      const updated = { ...apiConfig, clientSecret: e.target.value };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
              </div>
            </div>

            {/* Transport Defaults */}
            <div className="card" style={{ padding: '22px' }}>
              <div style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--color-primary-dark)', margin: 0 }}>
                  Logistics & E-Way Bill Defaults
                </h3>
                <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Auto-filled during 1-click invoice dispatch
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Preferred Transporter Name
                  </label>
                  <input
                    type="text"
                    value={apiConfig.defaultTransporterName}
                    onChange={(e) => {
                      const updated = { ...apiConfig, defaultTransporterName: e.target.value };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Transporter GSTIN / TransID
                  </label>
                  <input
                    type="text"
                    value={apiConfig.defaultTransporterId}
                    onChange={(e) => {
                      const updated = { ...apiConfig, defaultTransporterId: e.target.value.toUpperCase() };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
                  <input
                    type="checkbox"
                    id="auto-ewb-check"
                    checked={apiConfig.autoGenerateEwayBill}
                    onChange={(e) => {
                      const updated = { ...apiConfig, autoGenerateEwayBill: e.target.checked };
                      setApiConfig(updated);
                      industrialStore.updateEInvoiceConfig(updated);
                    }}
                  />
                  <label htmlFor="auto-ewb-check" style={{ fontSize: '12px', color: 'var(--color-primary-dark)', fontWeight: 600, cursor: 'pointer' }}>
                    Auto-Generate E-Way Bill simultaneously with E-Invoice
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: GENERATE E-INVOICE & E-WAY BILL WIZARD */}
      <NativeModalDialog
        open={Boolean(isGenerateModalOpen && selectedInvoiceForGen)}
        onClose={() => setIsGenerateModalOpen(false)}
        ariaLabelledBy="gen-einvoice-title"
        className="modal-card"
        style={{ maxWidth: '780px', width: '95vw', maxHeight: '90vh', padding: 0, overflow: 'hidden' }}
      >
        {selectedInvoiceForGen && (
          <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflowY: 'auto' }}>
            {/* Header */}
            <div className="modal-header" style={{ borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Zap size={18} />
                </div>
                <div>
                  <h1 id="gen-einvoice-title" style={{ fontSize: '16px', fontWeight: 800, margin: 0, color: 'var(--color-primary-dark)' }}>
                    Statutory E-Invoice &amp; E-Way Bill Generator
                  </h1>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Target Invoice: <strong>{selectedInvoiceForGen.invoiceNumber}</strong> • Milestone: {selectedInvoiceForGen.milestoneTitle}
                  </div>
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close E-Invoice wizard" onClick={() => setIsGenerateModalOpen(false)}>×</button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* Invoice Summary Box */}
              <div style={{ background: 'var(--bg-canvas-subtle)', padding: '14px 18px', borderRadius: '10px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', fontSize: '12px' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Customer:</span>
                  <div style={{ fontWeight: 800, color: 'var(--color-primary-dark)', marginTop: '2px' }}>
                    {selectedInvoiceForGen.customerName}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Gross Invoice Value:</span>
                  <div style={{ fontWeight: 800, color: 'var(--color-primary-dark)', marginTop: '2px', fontSize: '14px' }}>
                    ₹{selectedInvoiceForGen.totalAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>GST Breakdown:</span>
                  <div style={{ fontWeight: 700, color: '#16a34a', marginTop: '2px' }}>
                    ₹{selectedInvoiceForGen.taxAmount.toLocaleString('en-IN')} ({
                      isLocalGstSupply(
                        resolveGstStateInfo(apiConfig.gstin || industrialStore.getSystemSettings().companyGstin, undefined, undefined, '27').code,
                        resolveGstStateInfo(
                          selectedInvoiceForGen.customerGstin || lookupCustomerForInvoice(selectedInvoiceForGen)?.gstin,
                          selectedInvoiceForGen.customerStateCode || lookupCustomerForInvoice(selectedInvoiceForGen)?.stateCode,
                          selectedInvoiceForGen.customerStateName,
                          resolveGstStateInfo(apiConfig.gstin || industrialStore.getSystemSettings().companyGstin, undefined, undefined, '27').code,
                          genForm.dispatchTo
                        ).code
                      )
                        ? 'CGST + SGST Local'
                        : 'IGST Interstate'
                    })
                  </div>
                </div>
              </div>

              {/* Step 1: Supply & Line Item Details */}
              <div style={{ border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-brand-emerald)', marginBottom: '10px' }}>
                  Part 1: Service / Goods Classification
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '14px', fontSize: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      HSN / SAC Code
                    </label>
                    <input
                      type="text"
                      value={genForm.hsnCode}
                      onChange={(e) => setGenForm({ ...genForm, hsnCode: e.target.value })}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      Official Statutory Description of Goods / Engineering Work
                    </label>
                    <input
                      type="text"
                      value={genForm.itemDescription}
                      onChange={(e) => setGenForm({ ...genForm, itemDescription: e.target.value })}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '12px', marginTop: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      Dispatch From (Consignor Facility)
                    </label>
                    <input
                      type="text"
                      value={genForm.dispatchFrom}
                      onChange={(e) => setGenForm({ ...genForm, dispatchFrom: e.target.value })}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                      Ship To (Consignee Destination)
                    </label>
                    <input
                      type="text"
                      value={genForm.dispatchTo}
                      onChange={(e) => setGenForm({ ...genForm, dispatchTo: e.target.value })}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: E-Way Bill Logistics & Vehicle */}
              <div style={{ border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', color: 'var(--color-brand-emerald)' }}>
                    Part 2: E-Way Bill & Transportation (Part-B)
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={genForm.generateEwb}
                      onChange={(e) => setGenForm({ ...genForm, generateEwb: e.target.checked })}
                    />
                    Generate E-Way Bill
                  </label>
                </div>

                {genForm.generateEwb && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px', fontSize: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Vehicle Registration Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. MH-12-RN-8842"
                        value={genForm.vehicleNumber}
                        onChange={(e) => setGenForm({ ...genForm, vehicleNumber: e.target.value.toUpperCase() })}
                        style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)', fontWeight: 700 }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Cargo Dimension Type
                      </label>
                      <select
                        className="form-select"
                        value={genForm.vehicleType}
                        onChange={(e) => setGenForm({ ...genForm, vehicleType: e.target.value as any })}
                      >
                        <option value="Regular">Standard Road Cargo (200 KM/Day)</option>
                        <option value="Over Dimensional Cargo (ODC)">Over Dimensional Cargo / ODC (20 KM/Day)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Road Distance in KM
                      </label>
                      <input
                        type="number"
                        value={genForm.distanceKm}
                        onChange={(e) => setGenForm({ ...genForm, distanceKm: Number(e.target.value) || 1 })}
                        style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                      />
                    </div>

                    <div style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Transporter Name
                      </label>
                      <input
                        type="text"
                        value={genForm.transporterName}
                        onChange={(e) => setGenForm({ ...genForm, transporterName: e.target.value })}
                        style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Transporter GSTIN / ID
                      </label>
                      <input
                        type="text"
                        value={genForm.transporterId}
                        onChange={(e) => setGenForm({ ...genForm, transporterId: e.target.value.toUpperCase() })}
                        style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)' }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Gateway Notification Info */}
              <div style={{ background: 'var(--bg-canvas-subtle)', padding: '10px 14px', borderRadius: '8px', fontSize: '11.5px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Info size={15} color="#0284c7" />
                <span>
                  Generation will be routed via <strong>{activeProviderMeta.name}</strong> ({activeProviderMeta.tier}).
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer" style={{ borderTop: '1px solid var(--border-subtle)', padding: '14px 20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                className="btn-secondary"
                onClick={() => setIsGenerateModalOpen(false)}
                disabled={isGenerating}
              >
                Cancel
              </button>

              <button
                className="btn-primary"
                onClick={handleExecuteGeneration}
                disabled={isGenerating}
                style={{ minWidth: '180px' }}
              >
                {isGenerating ? (
                  <>
                    <RefreshCw size={15} className="spin-animation" />
                    <span>Transmitting to IRP...</span>
                  </>
                ) : (
                  <>
                    <Zap size={15} />
                    <span>Generate IRN & E-Way Bill</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>

      {/* MODAL 2: UPDATE VEHICLE (PART-B) */}
      <NativeModalDialog
        open={Boolean(isVehicleUpdateOpen && selectedEwbForVehicleUpdate)}
        onClose={() => setIsVehicleUpdateOpen(false)}
        ariaLabelledBy="update-vehicle-title"
        className="modal-card"
        style={{ maxWidth: '500px', width: '94vw', padding: 0 }}
      >
        {selectedEwbForVehicleUpdate && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <h1 id="update-vehicle-title" style={{ fontSize: '16px', fontWeight: 800, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Update Vehicle (Part-B)
                </h1>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  E-Way Bill #{selectedEwbForVehicleUpdate.ewbNumber}
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close vehicle update modal" onClick={() => setIsVehicleUpdateOpen(false)}>×</button>
            </div>

            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '12px' }}>
              <div>
                <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Current Vehicle
                </label>
                <div style={{ padding: '8px 12px', background: 'var(--bg-canvas-subtle)', borderRadius: '6px', fontFamily: 'var(--font-family-mono)', fontWeight: 800 }}>
                  {selectedEwbForVehicleUpdate.vehicleNumber}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  New Vehicle Number (Replacing in Transit)
                </label>
                <input
                  type="text"
                  placeholder="e.g. KA-04-MM-9102"
                  value={newVehicleNumber}
                  onChange={(e) => setNewVehicleNumber(e.target.value.toUpperCase())}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-family-mono)', fontWeight: 700 }}
                  autoFocus
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Statutory Reason for Vehicle Update
                </label>
                <select
                  className="form-select"
                  value={vehicleUpdateReason}
                  onChange={(e) => setVehicleUpdateReason(e.target.value)}
                >
                  <option value="Transshipment in Transit">1. Transshipment at Yard / Hub</option>
                  <option value="Vehicle Breakdown on Highway">2. Vehicle Breakdown on Highway</option>
                  <option value="Change in Mode of Transport">3. Multi-modal Transfer (Road to Rail/Air)</option>
                  <option value="Over Dimensional Trailer Swap">4. Heavy Trailer / ODC Axle Adjustment</option>
                </select>
              </div>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid var(--border-subtle)', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => setIsVehicleUpdateOpen(false)}>Cancel</button>
              <button type="button" className="btn-primary" onClick={handleUpdateVehicleSubmit}>Save Part-B Update</button>
            </div>
          </div>
        )}
      </NativeModalDialog>

      {/* MODAL 3: OFFICIAL PRINTABLE E-WAY BILL SLIP (Routed through LigentPrintDialog Portal) */}
      {selectedEwbForPrint && (
        <LigentPrintDialog
          open={Boolean(isPrintEwbOpen && selectedEwbForPrint)}
          onClose={() => setIsPrintEwbOpen(false)}
          ariaLabelledBy="ewb-print-dialog-title"
          badgeText="E-Way Bill · Rule 138"
          documentCode={selectedEwbForPrint.ewbNumber}
          fileNameBase={`Ligent_EWB_${selectedEwbForPrint.ewbNumber}`}
          printButtonLabel="Print EWB Driver Slip"
        >
            {/* Official Print Body */}
            <div className="ligent-doc-page" style={{ padding: '24px 28px', background: '#ffffff', color: '#0f172a', fontFamily: 'var(--font-family-sans)' }}>
              {/* Slip Header */}
              <div style={{ textAlign: 'center', borderBottom: '2px solid #0f172a', paddingBottom: '12px', marginBottom: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.5px', margin: 0 }}>
                  Government of India • Goods and Services Tax
                </div>
                <h1 id="ewb-print-dialog-title" style={{ fontSize: '20px', fontWeight: 900, margin: '4px 0 0', color: '#047857' }}>
                  E-WAY BILL CONSIGNMENT SLIP
                </h1>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                  Valid for movement of goods under Rule 138 of Central Goods and Services Tax Rules, 2017
                </div>
              </div>

              {/* Barcode & EWB Info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', padding: '14px 18px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>E-WAY BILL NUMBER:</div>
                  <div style={{ fontSize: '20px', fontWeight: 900, color: '#0f172a', fontFamily: 'var(--font-family-mono)' }}>
                    {selectedEwbForPrint.ewbNumber}
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                    Generated On: <strong>{selectedEwbForPrint.ewbDate}</strong>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>VALIDITY PERIOD:</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#16a34a' }}>
                    Until {selectedEwbForPrint.validUpto}
                  </div>
                  <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                    Mode: {selectedEwbForPrint.transportMode} • Distance: <strong>{selectedEwbForPrint.distanceKm} KM</strong>
                  </div>
                </div>
              </div>

              {/* Part-A: Details of Consignment */}
              <div style={{ marginBottom: '18px' }}>
                <div style={{ background: '#0f172a', color: '#ffffff', padding: '6px 12px', fontSize: '12px', fontWeight: 800 }}>
                  PART-A: CONSIGNMENT PARTICULARS
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', marginTop: '6px' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', width: '30%', fontWeight: 700, color: '#475569' }}>GSTIN of Supplier (Consignor):</td>
                      <td style={{ padding: '8px', width: '70%', fontWeight: 800, fontFamily: 'var(--font-family-mono)' }}>
                        {selectedEwbForPrint.supplierGstin} — Ligent Machines Pvt. Ltd.
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Dispatch From Address:</td>
                      <td style={{ padding: '8px' }}>{selectedEwbForPrint.dispatchFromAddress} (PIN: {selectedEwbForPrint.dispatchFromPincode})</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>GSTIN of Recipient (Consignee):</td>
                      <td style={{ padding: '8px', fontWeight: 800, fontFamily: 'var(--font-family-mono)' }}>
                        {selectedEwbForPrint.customerGstin} — {selectedEwbForPrint.customerName}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Delivery / Ship To Address:</td>
                      <td style={{ padding: '8px' }}>{selectedEwbForPrint.shipToAddress} (PIN: {selectedEwbForPrint.shipToPincode})</td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Document Type & Number:</td>
                      <td style={{ padding: '8px' }}>
                        Tax Invoice: <strong>{selectedEwbForPrint.invoiceNumber}</strong> (Project: {selectedEwbForPrint.projectCode})
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>HSN Code & Goods Description:</td>
                      <td style={{ padding: '8px' }}>
                        HSN <strong>{selectedEwbForPrint.hsnCode}</strong> — {selectedEwbForPrint.itemDescription}
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Total Consignment Value:</td>
                      <td style={{ padding: '8px', fontSize: '13px', fontWeight: 900, color: '#0f172a' }}>
                        ₹{selectedEwbForPrint.totalInvoiceValue.toLocaleString('en-IN')} (Taxable: ₹{selectedEwbForPrint.taxableAmount.toLocaleString('en-IN')})
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Linked Invoice IRN:</td>
                      <td style={{ padding: '8px', fontFamily: 'var(--font-family-mono)', fontSize: '10px', wordBreak: 'break-all' }}>
                        {selectedEwbForPrint.irn || 'N/A'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Part-B: Vehicle & Transporter Details */}
              <div style={{ marginBottom: '20px' }}>
                <div style={{ background: '#0f172a', color: '#ffffff', padding: '6px 12px', fontSize: '12px', fontWeight: 800 }}>
                  PART-B: VEHICLE & TRANSPORTER PARTICULARS
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', marginTop: '6px' }}>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', width: '30%', fontWeight: 700, color: '#475569' }}>Vehicle Registration Number:</td>
                      <td style={{ padding: '8px', width: '70%', fontSize: '14px', fontWeight: 900, fontFamily: 'var(--font-family-mono)' }}>
                        {selectedEwbForPrint.vehicleNumber} ({selectedEwbForPrint.vehicleType})
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Transporter ID / Name:</td>
                      <td style={{ padding: '8px' }}>
                        {selectedEwbForPrint.transporterName} (ID: {selectedEwbForPrint.transporterId || 'Self'})
                      </td>
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '8px', fontWeight: 700, color: '#475569' }}>Transporter Doc No & Date (LR):</td>
                      <td style={{ padding: '8px' }}>
                        {selectedEwbForPrint.transporterDocNo || 'N/A'} • Dated: {selectedEwbForPrint.transporterDocDate || selectedEwbForPrint.ewbDate.split(' ')[0]}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Legal Footer */}
              <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#64748b' }}>
                <div>
                  This is a digitally generated statutory document under CGST Act.<br />
                  Truck driver must carry this physical copy or QR code during highway transit.
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{industrialStore.getSystemSettings().companyName} Logistics</strong><br />
                  {industrialStore.getSystemSettings().companyAddress}
                </div>
              </div>
            </div>
        </LigentPrintDialog>
      )}

      {/* MODAL 4: OFFICIAL NIC JSON VIEWER */}
      <NativeModalDialog
        open={Boolean(jsonModalContent)}
        onClose={() => setJsonModalContent(null)}
        ariaLabelledBy="nic-json-dialog-title"
        className="modal-card"
        style={{ maxWidth: '680px', width: '95vw', maxHeight: '85vh', padding: 0, overflow: 'hidden' }}
      >
        {jsonModalContent && (
          <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '85vh', overflowY: 'auto' }}>
            <div className="modal-header" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <h1 id="nic-json-dialog-title" style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--color-primary-dark)' }}>
                  {jsonModalTitle}
                </h1>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Complies with Government IRP E-Invoice Schema v1.03
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close JSON viewer" onClick={() => setJsonModalContent(null)}>×</button>
            </div>

            <div style={{ padding: '16px' }}>
              <pre
                style={{
                  background: '#0f172a',
                  color: '#34d399',
                  padding: '16px',
                  borderRadius: '8px',
                  fontSize: '11px',
                  fontFamily: 'var(--font-family-mono)',
                  overflowX: 'auto',
                  maxHeight: '400px'
                }}
              >
                {jsonModalContent}
              </pre>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid var(--border-subtle)', padding: '12px 18px', display: 'flex', justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  navigator.clipboard.writeText(jsonModalContent);
                  showToast('JSON payload copied to clipboard!', 'info');
                }}
                style={{ fontSize: '12px' }}
              >
                <Copy size={13} />
                <span>Copy JSON</span>
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const blob = new Blob([jsonModalContent], { type: 'application/json;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const downloadAnchor = document.createElement('a');
                  downloadAnchor.setAttribute('href', url);
                  downloadAnchor.setAttribute('download', `EInvoice_Schema_v103.json`);
                  document.body.appendChild(downloadAnchor);
                  downloadAnchor.click();
                  downloadAnchor.remove();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  showToast('NIC JSON downloaded successfully.', 'success');
                }}
                style={{ fontSize: '12px' }}
              >
                <Download size={13} />
                <span>Download .JSON File</span>
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>

      {/* PRINT INVOICE MODAL LINKAGE */}
      <PrintInvoiceModal
        invoice={selectedInvoiceForPrint}
        isOpen={isPrintInvoiceOpen}
        onClose={() => setIsPrintInvoiceOpen(false)}
      />

      {/* REGISTERED IRN & OFFLINE QR DETAILS MODAL */}
      <NativeModalDialog open={Boolean(registeredIrnTarget)} onClose={() => setRegisteredIrnTarget(null)} ariaLabelledBy="reg-irn-title" style={{ maxWidth: '580px', width: '94vw', padding: 0 }}>
        {registeredIrnTarget && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)' }}>
              <div>
                <h1 id="reg-irn-title" className="modal-title" style={{ margin: 0, fontSize: '15.5px' }}>
                  Registered E-Invoice (IRN) — {registeredIrnTarget.invoiceNumber}
                </h1>
                <p style={{ margin: '2px 0 0', fontSize: '11.5px', color: '#64748b' }}>
                  {registeredIrnTarget.customerName} · {registeredIrnTarget.generatedVia === 'simulation' ? 'Offline Simulation Record' : `Provider: ${registeredIrnTarget.generatedVia || 'IRP'}`}
                </p>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close IRN details" onClick={() => setRegisteredIrnTarget(null)}>×</button>
            </div>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', gap: '16px', alignItems: 'center', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
                <img
                  src={
                    registeredIrnTarget.signedQrCode && !registeredIrnTarget.signedQrCode.includes('api.qrserver.com')
                      ? registeredIrnTarget.signedQrCode
                      : generateQrSvgDataUri(`IRN:${registeredIrnTarget.irn || ''}|DOC:${registeredIrnTarget.invoiceNumber}|VAL:${registeredIrnTarget.totalAmount}`)
                  }
                  alt="Registered IRP B2B QR Code"
                  style={{ width: '92px', height: '92px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0, fontSize: '12px' }}>
                  <div style={{ fontWeight: 700, color: '#065f46' }}>64-Char IRN Hash</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '11px', wordBreak: 'break-all', marginTop: '3px', color: '#0f172a' }}>
                    {registeredIrnTarget.irn}
                  </div>
                  <div style={{ marginTop: '6px', color: '#475569' }}>
                    Ack No: <strong>{registeredIrnTarget.ackNo}</strong> · Date: <strong>{registeredIrnTarget.ackDate}</strong>
                  </div>
                  {registeredIrnTarget.ewbNumber && (
                    <div style={{ marginTop: '4px', color: '#047857', fontWeight: 600 }}>
                      Linked E-Way Bill: {registeredIrnTarget.ewbNumber} (Valid until {registeredIrnTarget.ewbValidUpto})
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ padding: '12px 20px', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn-secondary" onClick={() => handleViewJson(registeredIrnTarget)}>
                <Download size={13} />
                <span>View NIC JSON</span>
              </button>
              <button
                type="button"
                className="btn-lime"
                onClick={() => {
                  const inv = registeredIrnTarget;
                  setRegisteredIrnTarget(null);
                  setSelectedInvoiceForPrint(inv);
                  setIsPrintInvoiceOpen(true);
                }}
              >
                <Printer size={13} />
                <span>Print Tax Invoice</span>
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>
    </div>
  );
};
