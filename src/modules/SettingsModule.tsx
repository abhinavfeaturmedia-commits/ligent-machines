// System Settings & Database Governance Module
// Implements PRD FR-035 & FR-036: Governance thresholds, Numbering series, JSON Backup & Restore

import React, { useState } from 'react';
import {
  Settings,
  Download,
  Upload,
  RotateCcw,
  Sliders,
  ShieldCheck,
  FileCode,
  Building,
  CheckCircle,
  AlertTriangle,
  Rocket,
  Truck,
  Zap
} from 'lucide-react';
import { KickoffGateGroup } from '../types';
import { industrialStore } from '../services/store';
import { useToast } from '../components/ui/ToastContext';

interface SettingsModuleProps {
  onNavigateToTab?: (tab: any) => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({ onNavigateToTab }) => {
  const { confirmAction } = useToast();
  const initialSettings = industrialStore.getSystemSettings();
  const [marginFloor, setMarginFloor] = useState(initialSettings.marginFloor);
  const [budgetWarningThreshold, setBudgetWarningThreshold] = useState(initialSettings.budgetWarningThreshold ?? 80);
  const [budgetLockThreshold, setBudgetLockThreshold] = useState(initialSettings.budgetLockThreshold);
  const [pmIprApprovalLimit, setPmIprApprovalLimit] = useState(initialSettings.pmIprApprovalLimit ?? 100000);
  const [defaultIncentivePct, setDefaultIncentivePct] = useState(industrialStore.getDefaultIncentivePercentage());
  const [kickoffGateGroups, setKickoffGateGroups] = useState<KickoffGateGroup[]>(industrialStore.getKickoffGateGroups());
  const [qtnPrefix, setQtnPrefix] = useState(initialSettings.qtnPrefix);
  const [poPrefix, setPoPrefix] = useState(initialSettings.poPrefix);
  const [projPrefix, setProjPrefix] = useState(initialSettings.projPrefix);
  const [piPrefix, setPiPrefix] = useState(initialSettings.piPrefix || 'LGT-PI-2026-');
  const [invPrefix, setInvPrefix] = useState(initialSettings.invPrefix || 'LGT-INV-2026-');
  const [iprPrefix, setIprPrefix] = useState(initialSettings.iprPrefix || 'LGT-IPR-2026-');
  const [companyGstin, setCompanyGstin] = useState(initialSettings.companyGstin);
  const [companyName, setCompanyName] = useState(initialSettings.companyName);
  const [companyAddress, setCompanyAddress] = useState(initialSettings.companyAddress);

  const [notificationMsg, setNotificationMsg] = useState<{ text: string; type: 'success' | 'alert' } | null>(null);
  const [restoreJsonInput, setRestoreJsonInput] = useState('');
  const [restoreFileName, setRestoreFileName] = useState('');
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'limits' | 'company' | 'backup'>('limits');

  const showNotification = (text: string, type: 'success' | 'alert' = 'success') => {
    setNotificationMsg({ text, type });
    setTimeout(() => setNotificationMsg(null), 4000);
  };

  // 1-Click JSON Backup Export (FR-036)
  const handleExportBackup = () => {
    const backupData = {
      exportTimestamp: new Date().toISOString(),
      version: '1.1',
      company: companyName,
      state: {
        leads: industrialStore.getAllLeads(),
        quotations: industrialStore.getAllQuotations(),
        projects: industrialStore.getAllProjects(),
        inventory: industrialStore.getAllInventory(),
        purchaseOrders: industrialStore.getAllPurchaseOrders(),
        grns: industrialStore.getGoodsReceiptNotes('ALL'),
        expenses: industrialStore.getAllProjectExpenses(),
        invoices: industrialStore.getAllInvoices(),
        customers: industrialStore.getCustomers('ALL'),
        suppliers: industrialStore.getSuppliers(),
        approvals: industrialStore.getApprovals('ALL'),
        incentiveRecords: industrialStore.getAllCostSavingIncentiveRecords(),
        threeWayMatches: industrialStore.getThreeWayMatches(),
        defaultIncentivePercentage: industrialStore.getDefaultIncentivePercentage(),
        kickoffGateGroups: industrialStore.getKickoffGateGroups(),
        ewayBills: industrialStore.getAllEWayBills(),
        einvoiceConfig: industrialStore.getEInvoiceConfig(),
        systemSettings: industrialStore.getSystemSettings(),
        notifications: industrialStore.getNotifications()
      }
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Ligent_CRM_ERP_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    showNotification('Full system database backup successfully downloaded as JSON file.');
  };

  // 1-Click JSON Restore (FR-036)
  const handleRestoreBackup = () => {
    if (!restoreJsonInput.trim()) {
      showNotification('Please paste a valid JSON backup string.', 'alert');
      return;
    }

    try {
      const parsed = JSON.parse(restoreJsonInput);
      if (!parsed.state) {
        throw new Error('Invalid backup schema: Missing state container');
      }

      // Persist restored state to LocalStorage using exact store keys
      if (parsed.state.leads) localStorage.setItem('ligent_leads', JSON.stringify(parsed.state.leads));
      if (parsed.state.quotations) localStorage.setItem('ligent_quotations', JSON.stringify(parsed.state.quotations));
      if (parsed.state.projects) localStorage.setItem('ligent_projects', JSON.stringify(parsed.state.projects));
      if (parsed.state.inventory) localStorage.setItem('ligent_inventory', JSON.stringify(parsed.state.inventory));
      if (parsed.state.purchaseOrders) localStorage.setItem('ligent_purchaseOrders', JSON.stringify(parsed.state.purchaseOrders));
      if (parsed.state.grns) localStorage.setItem('ligent_grns', JSON.stringify(parsed.state.grns));
      if (parsed.state.expenses) localStorage.setItem('ligent_expenses', JSON.stringify(parsed.state.expenses));
      if (parsed.state.invoices) localStorage.setItem('ligent_invoices', JSON.stringify(parsed.state.invoices));
      if (parsed.state.customers) localStorage.setItem('ligent_customers', JSON.stringify(parsed.state.customers));
      if (parsed.state.suppliers) localStorage.setItem('ligent_suppliers', JSON.stringify(parsed.state.suppliers));
      if (parsed.state.approvals) localStorage.setItem('ligent_approvals', JSON.stringify(parsed.state.approvals));
      if (parsed.state.incentiveRecords) localStorage.setItem('ligent_costSavingIncentiveRecords', JSON.stringify(parsed.state.incentiveRecords));
      if (parsed.state.threeWayMatches) localStorage.setItem('ligent_threeWayMatches', JSON.stringify(parsed.state.threeWayMatches));
      if (parsed.state.defaultIncentivePercentage) localStorage.setItem('ligent_defaultIncentivePercentage', String(parsed.state.defaultIncentivePercentage));
      if (parsed.state.kickoffGateGroups) localStorage.setItem('ligent_kickoffGateGroups', JSON.stringify(parsed.state.kickoffGateGroups));
      if (parsed.state.ewayBills) localStorage.setItem('ligent_ewayBills', JSON.stringify(parsed.state.ewayBills));
      if (parsed.state.einvoiceConfig) localStorage.setItem('ligent_einvoiceConfig', JSON.stringify(parsed.state.einvoiceConfig));
      if (parsed.state.systemSettings) localStorage.setItem('ligent_systemSettings', JSON.stringify(parsed.state.systemSettings));
      if (parsed.state.notifications) localStorage.setItem('ligent_notifications', JSON.stringify(parsed.state.notifications));

      setIsRestoreModalOpen(false);
      setRestoreJsonInput('');
      showNotification('Database restored successfully! Reloading system state...');
      setTimeout(() => window.location.reload(), 1200);
    } catch (err: any) {
      showNotification(`Failed to restore backup: ${err.message}`, 'alert');
    }
  };

  // Factory Reset
  const handleFactoryReset = async () => {
    const ok = await confirmAction({
      title: 'Reset to Factory Demo State?',
      message: 'All data will revert to default industrial factory state. Any unsaved edits will be refreshed.',
      confirmLabel: 'Reset Factory State',
      tone: 'danger'
    });
    if (ok) {
      industrialStore.resetDemoData();
      showNotification('Resetting to factory defaults...');
      setTimeout(() => window.location.reload(), 600);
    }
  };

  const handleSaveSettings = () => {
    industrialStore.setDefaultIncentivePercentage(defaultIncentivePct);
    industrialStore.updateSystemSettings({
      marginFloor,
      budgetWarningThreshold,
      budgetLockThreshold,
      pmIprApprovalLimit,
      qtnPrefix,
      poPrefix,
      projPrefix,
      piPrefix,
      invPrefix,
      iprPrefix,
      companyName,
      companyGstin,
      companyAddress
    });
    showNotification('System governance thresholds, company profile, and numbering formats saved and active across all modules.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Toast Notification */}
      {notificationMsg && (
        <div className={`explain-banner ${notificationMsg.type}`} style={{ margin: 0 }}>
          {notificationMsg.type === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
          <span>{notificationMsg.text}</span>
        </div>
      )}

      {/* Category Switcher Toolbar */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div className="apple-segmented-group" role="tablist" aria-label="Settings sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'limits'}
              className={`apple-segmented-btn ${activeSection === 'limits' ? 'active' : ''}`}
              onClick={() => setActiveSection('limits')}
            >
              <Sliders size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              <span>Limits &amp; Checklists</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'company'}
              className={`apple-segmented-btn ${activeSection === 'company' ? 'active' : ''}`}
              onClick={() => setActiveSection('company')}
            >
              <Building size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              <span>Company Info &amp; Numbers</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'backup'}
              className={`apple-segmented-btn ${activeSection === 'backup' ? 'active' : ''}`}
              onClick={() => setActiveSection('backup')}
            >
              <Download size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              <span>Backup &amp; E-Invoice Link</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid of Settings Bento Cards */}
      <div className="bento-grid">
        {/* Card 1: Industrial Governance Thresholds */}
        {activeSection === 'limits' && (
        <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Profit &amp; Budget Safety Rules</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Automatic checks before sending a low-margin quote or overspending a job budget
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sliders size={18} />
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
              <label className="form-label" style={{ margin: 0 }}>Minimum Gross Margin Floor</label>
              <span className={`status-pill ${marginFloor < 20 ? 'rejected' : 'completed'}`} style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                {marginFloor}%
              </span>
            </div>
            <input
              type="range"
              className="apple-slider"
              min={10}
              max={35}
              value={marginFloor}
              onChange={e => setMarginFloor(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              Quotations with gross margin below {marginFloor}% automatically trigger Commercial Approval requirement before submission.
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
              <label className="form-label" style={{ margin: 0 }}>Multi-Level Budget Alert Threshold (Requires Justification)</label>
              <span className="status-pill warning" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                {budgetWarningThreshold}%
              </span>
            </div>
            <input
              type="range"
              className="apple-slider"
              min={60}
              max={95}
              value={budgetWarningThreshold}
              onChange={e => setBudgetWarningThreshold(Number(e.target.value))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Project Manager IPR Authorization Cap (₹)</label>
            <input
              type="number"
              className="form-input"
              style={{ fontVariantNumeric: 'tabular-nums' }}
              value={pmIprApprovalLimit}
              onChange={e => setPmIprApprovalLimit(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
              IPRs above this value or crossing {budgetWarningThreshold}% automatically escalate to Director approval.
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
              <label className="form-label" style={{ margin: 0 }}>PO Budget Overrun Hard Lock</label>
              <span className="status-pill alert" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                {budgetLockThreshold}%
              </span>
            </div>
            <input
              type="range"
              className="apple-slider"
              min={90}
              max={110}
              value={budgetLockThreshold}
              onChange={e => setBudgetLockThreshold(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              Purchase orders that cause project cost commitments to exceed {budgetLockThreshold}% of approved budget are locked automatically.
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
              <label className="form-label" style={{ margin: 0 }}>Project Cost-Saving Gainsharing (Director Policy)</label>
              <span className="status-pill completed" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                {defaultIncentivePct}% Team Share
              </span>
            </div>
            <input
              type="range"
              className="apple-slider"
              min={5}
              max={40}
              step={1}
              value={defaultIncentivePct}
              onChange={e => setDefaultIncentivePct(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              When Plant/Project Heads complete projects beneath Director's Expense Limit, {defaultIncentivePct}% of savings is awarded to the team (e.g. ₹50k saved @ {defaultIncentivePct}% = ₹{((50000 * defaultIncentivePct) / 100).toLocaleString('en-IN')}; company retains ₹{(50000 - (50000 * defaultIncentivePct) / 100).toLocaleString('en-IN')}).
            </div>
          </div>

          <button className="btn-primary" onClick={handleSaveSettings} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <ShieldCheck size={15} />
            <span>Save Safety Rules</span>
          </button>
        </div>
        )}

        {/* Card 2: Company Legal & Tax Profile */}
        {activeSection === 'company' && (
        <div className="bento-card col-6" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Company Details &amp; GST</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Printed on your Quotes and Customer Tax Invoices
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.08)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building size={18} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Registered Corporate Entity</label>
            <input
              type="text"
              className="form-input"
              value={companyName}
              onChange={e => setCompanyName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">15-Digit Statutory GSTIN (Maharashtra - Code 27)</label>
            <input
              type="text"
              className="form-input"
              style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-emerald)' }}
              value={companyGstin}
              onChange={e => setCompanyGstin(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Works & Plant Address</label>
            <input
              type="text"
              className="form-input"
              value={companyAddress}
              onChange={e => setCompanyAddress(e.target.value)}
            />
          </div>

          <button className="btn-secondary" onClick={handleSaveSettings} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <span>Save Company Info</span>
          </button>
        </div>
        )}

        {/* Card 3: Document Numbering Series */}
        {activeSection === 'company' && (
        <div className="bento-card col-6" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Document ID Prefixes</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Starting text used on new Quote, PO, and Project numbers
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(100, 116, 139, 0.08)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileCode size={18} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label">Quotation Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={qtnPrefix}
                onChange={e => setQtnPrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">PO Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={poPrefix}
                onChange={e => setPoPrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Project Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={projPrefix}
                onChange={e => setProjPrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Proforma Inv Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={piPrefix}
                onChange={e => setPiPrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Tax Invoice Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={invPrefix}
                onChange={e => setInvPrefix(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">IPR Prefix</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={iprPrefix}
                onChange={e => setIprPrefix(e.target.value)}
              />
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-secondary)' }}>
            Sample IDs: <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{qtnPrefix}042</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{poPrefix}108</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{projPrefix}019</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{piPrefix}004</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{iprPrefix}012</code>
          </div>
          <button className="btn-primary" onClick={handleSaveSettings} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <span>Save Number Formats</span>
          </button>
        </div>
        )}

        {/* Card 4: Backup, Restore & Disaster Recovery */}
        {activeSection === 'backup' && (
        <div className="bento-card col-6" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Backup &amp; Restore Data</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Save a backup file to your computer or restore from a saved file
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.08)', color: 'var(--color-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Download size={18} />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn-primary" onClick={handleExportBackup} style={{ flex: 1 }}>
                <Download size={15} />
                <span>Download Backup</span>
              </button>

              <button className="btn-secondary" onClick={() => setIsRestoreModalOpen(true)} style={{ flex: 1 }}>
                <Upload size={15} />
                <span>Restore Backup</span>
              </button>
            </div>

            <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
              <button
                className="btn-secondary"
                onClick={handleFactoryReset}
                style={{ width: '100%', color: 'var(--color-red)', borderColor: 'rgba(239, 68, 68, 0.25)', background: 'rgba(239, 68, 68, 0.04)' }}
              >
                <RotateCcw size={14} />
                <span>Reset to Sample Data</span>
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Card 4B: Statutory E-Invoice & E-Way Bill Gateways */}
        {activeSection === 'backup' && (
        <div className="bento-card col-6" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Statutory E-Invoice & E-Way Bill Gateway</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                CBIC Rule 48(4) IRN generation & Rule 138 logistics transit
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Truck size={18} />
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Configured GSTIN:</span>
              <strong style={{ fontFamily: 'var(--font-mono)' }}>{industrialStore.getEInvoiceConfig().gstin}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Gateway Provider:</span>
              <span className="status-pill completed" style={{ fontSize: '11px', textTransform: 'capitalize' }}>
                {industrialStore.getEInvoiceConfig().provider.replace('_', ' ')}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Free vs Paid Option:</span>
              <span style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: 600 }}>Govt NIC Free & GSP Ready</span>
            </div>
          </div>

          <button
            className="btn-primary"
            onClick={() => {
              if (onNavigateToTab) onNavigateToTab('einvoice');
            }}
            style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <Zap size={15} />
            <span>Open E-Invoice &amp; E-Way Bill</span>
          </button>
        </div>
        )}

        {/* Card 5: Pre-Start Checklist Templates */}
        {activeSection === 'limits' && (
        <details className="apple-disclosure col-12">
          <summary>
            <span>Pre-Start Checklist Templates ({kickoffGateGroups.length} standard groups)</span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500 }}>Click to view or reset</span>
          </summary>
          <div style={{ paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Rocket size={16} color="#059669" />
                <span>Default checklist items shown when turning a Customer PO into a new project.</span>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={async () => {
                  const ok = await confirmAction({
                    title: 'Reset Checklist Templates?',
                    message: 'Reset all project pre-start checklist templates to defaults?',
                    confirmLabel: 'Reset Defaults',
                    tone: 'primary'
                  });
                  if (ok) {
                    const reset = industrialStore.resetKickoffGateGroups();
                    setKickoffGateGroups(reset);
                    showNotification('Pre-start checklist templates reset to defaults.');
                  }
                }}
                style={{ fontSize: '11.5px', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: '5px' }}
              >
                <RotateCcw size={12} />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
              {kickoffGateGroups.map((grp) => (
                <div
                  key={grp.id}
                  style={{
                    background: 'var(--bg-secondary)',
                    borderRadius: '10px',
                    border: '1px solid var(--border-subtle)',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '12px', color: 'var(--text-primary)' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: grp.color || '#0284c7' }}></span>
                      <span>{grp.name}</span>
                    </div>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', background: '#ffffff', padding: '2px 6px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                      {grp.gates.length} items
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {grp.gates.map((g) => (
                      <div key={g.id} style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <span style={{ color: g.isRequired ? '#dc2626' : '#64748b', fontWeight: 700 }}>•</span>
                        <span style={{ flex: 1, lineHeight: 1.3 }}>{g.label}</span>
                        {g.isRequired && (
                          <span style={{ fontSize: '9px', background: '#fee2e2', color: '#991b1b', padding: '1px 4px', borderRadius: '3px', fontWeight: 600 }}>
                            Required
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </details>
        )}
      </div>

      {/* Restore Modal */}
      {isRestoreModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsRestoreModalOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '540px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Restore Data from Backup File
                </h2>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Select a saved .json backup file from your computer
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setIsRestoreModalOpen(false)}>×</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="restore-json-file">Choose Backup File (.json)</label>
                <input
                  id="restore-json-file"
                  type="file"
                  accept=".json,application/json"
                  className="form-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setRestoreFileName(file.name);
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setRestoreJsonInput(reader.result);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
                {restoreFileName && (
                  <div style={{ fontSize: '12px', color: '#047857', fontWeight: 600, marginTop: '6px' }}>
                    Selected file: {restoreFileName}
                  </div>
                )}
              </div>

              <details className="apple-inline-details">
                <summary>Or paste backup text manually</summary>
                <div className="form-group" style={{ marginTop: '10px', marginBottom: 0 }}>
                  <label className="form-label" htmlFor="restore-json-paste">Backup JSON Text</label>
                  <textarea
                    id="restore-json-paste"
                    className="form-textarea"
                    rows={6}
                    placeholder="Paste contents of Ligent_CRM_ERP_Backup.json here..."
                    value={restoreJsonInput}
                    onChange={e => setRestoreJsonInput(e.target.value)}
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', background: 'var(--bg-secondary)' }}
                  />
                </div>
              </details>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsRestoreModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={handleRestoreBackup} disabled={!restoreJsonInput.trim()}>
                <Upload size={15} />
                <span>Restore &amp; Reload</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
