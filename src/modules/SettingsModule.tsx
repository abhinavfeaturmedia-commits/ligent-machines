// System Settings & Database Governance Module
// Implements PRD FR-035 & FR-036: Governance thresholds, Numbering series, JSON Backup & Restore

import React, { useEffect, useState } from 'react';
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
  Zap,
  UserPlus,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  ExternalLink,
  Plus,
  Trash2,
  Lock
} from 'lucide-react';
import { KickoffGateGroup } from '../types';
import { industrialStore } from '../services/store';
import { canAccessTab } from '../services/rbac';
import { parseAndValidateBackupJson, sanitizeWorkspaceBackupSnapshot } from '../utils/backupUtils';
import { useToast } from '../components/ui/ToastContext';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import { AuditLogViewer } from '../components/AuditLogViewer';
import {
  AiModelOptionDto,
  AiRoutingModeDto,
  AiSettingsStatusDto,
  OpenRouterKeyTestResultDto,
  fetchAiSettings,
  refreshOpenRouterFreeModels,
  testOpenRouterConnection,
  updateAiSettings,
} from '../services/authClient';

interface SettingsModuleProps {
  onNavigateToTab?: (tab: any) => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({ onNavigateToTab }) => {
  const { confirmAction } = useToast();
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const isDirector = currentRole === 'Director';
  const canOpenEinvoice = canAccessTab(currentRole, 'einvoice');

  const initialSettings = industrialStore.getSystemSettings();
  const [marginFloor, setMarginFloor] = useState(initialSettings.marginFloor);
  const [maxDiscountWithoutApproval, setMaxDiscountWithoutApproval] = useState(initialSettings.maxDiscountWithoutApproval ?? 10);
  const [budgetWarningThreshold, setBudgetWarningThreshold] = useState(initialSettings.budgetWarningThreshold ?? 80);
  const [budgetLockThreshold, setBudgetLockThreshold] = useState(initialSettings.budgetLockThreshold);
  const [pmIprApprovalLimit, setPmIprApprovalLimit] = useState(initialSettings.pmIprApprovalLimit ?? 100000);
  const [defaultIncentivePct, setDefaultIncentivePct] = useState(industrialStore.getDefaultIncentivePercentage());
  const [kickoffGateGroups, setKickoffGateGroups] = useState<KickoffGateGroup[]>(industrialStore.getKickoffGateGroups());
  const [newGateLabels, setNewGateLabels] = useState<Record<string, string>>({});
  const [qtnPrefix, setQtnPrefix] = useState(initialSettings.qtnPrefix);
  const [poPrefix, setPoPrefix] = useState(initialSettings.poPrefix);
  const [projPrefix, setProjPrefix] = useState(initialSettings.projPrefix);
  const [piPrefix, setPiPrefix] = useState(initialSettings.piPrefix || 'LGT-PI-2026-');
  const [invPrefix, setInvPrefix] = useState(initialSettings.invPrefix || 'LGT-INV-2026-');
  const [invFySuffix, setInvFySuffix] = useState(initialSettings.invFySuffix || '');
  const [iprPrefix, setIprPrefix] = useState(initialSettings.iprPrefix || 'LGT-IPR-2026-');
  const [companyGstin, setCompanyGstin] = useState(initialSettings.companyGstin);
  const [companyPan, setCompanyPan] = useState(initialSettings.companyPan || 'AACCL8889K');
  const [companyName, setCompanyName] = useState(initialSettings.companyName);
  const [companyAddress, setCompanyAddress] = useState(initialSettings.companyAddress);
  const [companyEmail, setCompanyEmail] = useState(initialSettings.companyEmail || 'ligent.machines@gmail.com');
  const [companyPhone, setCompanyPhone] = useState(initialSettings.companyPhone || '9763818003');
  const [gstWefDate, setGstWefDate] = useState(initialSettings.gstWefDate || '01/07/2017');
  const [stateCode, setStateCode] = useState(initialSettings.stateCode || '27');
  const [stateName, setStateName] = useState(initialSettings.stateName || 'Maharashtra');
  const [jurisdiction, setJurisdiction] = useState(initialSettings.jurisdiction || 'Subject to Pune Jurisdiction');
  const [bankName, setBankName] = useState(initialSettings.bankName || 'HDFC Bank');
  const [bankAccountName, setBankAccountName] = useState(initialSettings.bankAccountName || 'LIGENT MACHINES Pvt. Ltd.');
  const [bankBranch, setBankBranch] = useState(initialSettings.bankBranch || 'Dehu-Alandi Road, Chikhali.');
  const [bankAccountNumber, setBankAccountNumber] = useState(initialSettings.bankAccountNumber || '99999999036999');
  const [bankAccountType, setBankAccountType] = useState(initialSettings.bankAccountType || 'CURRENT');
  const [bankIfsc, setBankIfsc] = useState(initialSettings.bankIfsc || 'HDFC0007692');
  const [defaultQuotationIntro, setDefaultQuotationIntro] = useState(initialSettings.defaultQuotationIntro || '');
  const [defaultInvoiceDeclaration, setDefaultInvoiceDeclaration] = useState(initialSettings.defaultInvoiceDeclaration || '');
  const [settingsSaving, setSettingsSaving] = useState(false);

  const [notificationMsg, setNotificationMsg] = useState<{ text: string; type: 'success' | 'alert' } | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => industrialStore.isPreviewModeActive());
  const [isPreviewBusy, setIsPreviewBusy] = useState(false);
  const [restoreJsonInput, setRestoreJsonInput] = useState('');
  const [restoreFileName, setRestoreFileName] = useState('');
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'limits' | 'company' | 'backup' | 'ai' | 'audit'>('limits');

  // OpenRouter Free AI Settings state
  const [aiStatus, setAiStatus] = useState<AiSettingsStatusDto | null>(null);
  const [aiModels, setAiModels] = useState<AiModelOptionDto[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiModelsRefreshing, setAiModelsRefreshing] = useState(false);
  const [openRouterKeyInput, setOpenRouterKeyInput] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [routingMode, setRoutingMode] = useState<AiRoutingModeDto>('auto_by_file');
  const [selectedAiModel, setSelectedAiModel] = useState('google/gemma-4-31b-it:free');
  const [freeModelsOnly, setFreeModelsOnly] = useState(true);
  const [autoExtractEnabled, setAutoExtractEnabled] = useState(true);
  const [aiTestResult, setAiTestResult] = useState<OpenRouterKeyTestResultDto | null>(null);

  const syncFromStore = () => {
    const s = industrialStore.getSystemSettings();
    setCurrentRole(industrialStore.getCurrentRole());
    setIsPreviewMode(industrialStore.isPreviewModeActive());
    setMarginFloor(s.marginFloor);
    setMaxDiscountWithoutApproval(s.maxDiscountWithoutApproval ?? 10);
    setBudgetWarningThreshold(s.budgetWarningThreshold ?? 80);
    setBudgetLockThreshold(s.budgetLockThreshold);
    setPmIprApprovalLimit(s.pmIprApprovalLimit ?? 100000);
    setDefaultIncentivePct(industrialStore.getDefaultIncentivePercentage());
    setKickoffGateGroups(industrialStore.getKickoffGateGroups());
    setQtnPrefix(s.qtnPrefix);
    setPoPrefix(s.poPrefix);
    setProjPrefix(s.projPrefix);
    setPiPrefix(s.piPrefix || 'LGT-PI-2026-');
    setInvPrefix(s.invPrefix || 'LGT-INV-2026-');
    setInvFySuffix(s.invFySuffix || '');
    setIprPrefix(s.iprPrefix || 'LGT-IPR-2026-');
    setCompanyGstin(s.companyGstin);
    setCompanyPan(s.companyPan || 'AACCL8889K');
    setCompanyName(s.companyName);
    setCompanyAddress(s.companyAddress);
    setCompanyEmail(s.companyEmail || 'ligent.machines@gmail.com');
    setCompanyPhone(s.companyPhone || '9763818003');
    setGstWefDate(s.gstWefDate || '01/07/2017');
    setStateCode(s.stateCode || '27');
    setStateName(s.stateName || 'Maharashtra');
    setJurisdiction(s.jurisdiction || 'Subject to Pune Jurisdiction');
    setBankName(s.bankName || 'HDFC Bank');
    setBankAccountName(s.bankAccountName || 'LIGENT MACHINES Pvt. Ltd.');
    setBankBranch(s.bankBranch || 'Dehu-Alandi Road, Chikhali.');
    setBankAccountNumber(s.bankAccountNumber || '99999999036999');
    setBankAccountType(s.bankAccountType || 'CURRENT');
    setBankIfsc(s.bankIfsc || 'HDFC0007692');
    setDefaultQuotationIntro(s.defaultQuotationIntro || '');
    setDefaultInvoiceDeclaration(s.defaultInvoiceDeclaration || '');
  };

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      syncFromStore();
    });
    return unsub;
  }, []);

  useEffect(() => {
    let cancelled = false;
    setAiLoading(true);
    fetchAiSettings(false)
      .then(({ settings, models }) => {
        if (cancelled) return;
        setAiStatus(settings);
        setAiModels(models);
        setRoutingMode(settings.routingMode || 'auto_by_file');
        setSelectedAiModel(settings.selectedModel || 'google/gemma-4-31b-it:free');
        setFreeModelsOnly(settings.freeModelsOnly);
        setAutoExtractEnabled(settings.autoExtractEnabled);
      })
      .catch(() => {
        // Silent initial load fallback
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshAiModels = async () => {
    setAiModelsRefreshing(true);
    try {
      const models = await refreshOpenRouterFreeModels();
      setAiModels(models);
      showNotification(`Loaded ${models.length} free OpenRouter models.`);
    } catch (err: any) {
      showNotification(err?.message || 'Unable to fetch OpenRouter free models.', 'alert');
    } finally {
      setAiModelsRefreshing(false);
    }
  };

  const handleSaveAiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiSaving(true);
    try {
      const updated = await updateAiSettings({
        openrouterApiKey: openRouterKeyInput.trim() || undefined,
        routingMode,
        selectedModel: selectedAiModel,
        freeModelsOnly,
        autoExtractEnabled,
      });
      setAiStatus(updated);
      setOpenRouterKeyInput('');
      setAiTestResult(null);
      showNotification('OpenRouter AI settings saved securely.');
    } catch (err: any) {
      showNotification(err?.message || 'Failed to save OpenRouter AI settings.', 'alert');
    } finally {
      setAiSaving(false);
    }
  };

  const handleClearAiKey = async () => {
    const ok = await confirmAction({
      title: 'Remove Saved OpenRouter API Key?',
      message:
        'This removes the OpenRouter API key stored in database settings. RFQ extraction will fall back to your server environment key (if any) or the built-in parser.',
      confirmLabel: 'Remove Saved Key',
      tone: 'danger',
    });
    if (!ok) return;

    setAiSaving(true);
    try {
      const updated = await updateAiSettings({
        clearApiKey: true,
        selectedModel: selectedAiModel,
        freeModelsOnly,
        autoExtractEnabled,
      });
      setAiStatus(updated);
      setOpenRouterKeyInput('');
      setAiTestResult(null);
      showNotification('Saved OpenRouter API key removed.');
    } catch (err: any) {
      showNotification(err?.message || 'Unable to clear OpenRouter API key.', 'alert');
    } finally {
      setAiSaving(false);
    }
  };

  const handleTestAiConnection = async () => {
    setAiTesting(true);
    setAiTestResult(null);
    try {
      const result = await testOpenRouterConnection(openRouterKeyInput.trim() || undefined);
      setAiTestResult(result);
    } finally {
      setAiTesting(false);
    }
  };

  const showNotification = (text: string, type: 'success' | 'alert' = 'success') => {
    setNotificationMsg({ text, type });
    setTimeout(() => setNotificationMsg(null), 4000);
  };

  // 1-Click JSON Backup Export (FR-036, omitting API secrets)
  const handleExportBackup = () => {
    const sanitizedState = sanitizeWorkspaceBackupSnapshot(industrialStore.getWorkspaceSnapshot());

    const backupData = {
      exportTimestamp: new Date().toISOString(),
      version: '2.0',
      company: companyName,
      state: sanitizedState
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', url);
    downloadAnchor.setAttribute('download', `Ligent_CRM_ERP_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showNotification('System backup downloaded as JSON (GSP secrets & credentials omitted for security).');
  };

  // 1-Click JSON Restore into Neon Postgres (FR-036, Director-only + strict schema validation)
  const handleRestoreBackup = async () => {
    if (!isDirector) {
      showNotification('Only the Managing Director can restore full workspace backups.', 'alert');
      return;
    }
    if (!restoreJsonInput.trim()) {
      showNotification('Please upload or paste a valid JSON backup.', 'alert');
      return;
    }

    try {
      const validation = parseAndValidateBackupJson(restoreJsonInput);
      if (!validation.valid || !validation.state) {
        throw new Error(validation.error || 'Invalid backup schema.');
      }

      const ok = await confirmAction({
        title: 'Restore Workspace From Backup?',
        message: 'This replaces current operational ERP records in Neon Postgres with the JSON backup. Staff accounts and login passwords remain unchanged.',
        confirmLabel: 'Restore Into Database',
        tone: 'danger'
      });
      if (!ok) return;

      await industrialStore.restoreWorkspaceSnapshot(validation.state);
      syncFromStore();

      setIsRestoreModalOpen(false);
      setRestoreJsonInput('');
      setRestoreFileName('');
      showNotification('Workspace restored, synced across forms, and saved to Neon Postgres database!');
    } catch (err: any) {
      showNotification(`Failed to restore backup: ${err.message}`, 'alert');
    }
  };

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    try {
      if (isDirector) {
        industrialStore.setDefaultIncentivePercentage(defaultIncentivePct);
      }
      industrialStore.updateSystemSettings({
        ...(isDirector
          ? {
              marginFloor,
              maxDiscountWithoutApproval,
              budgetWarningThreshold,
              budgetLockThreshold,
              pmIprApprovalLimit,
            }
          : {}),
        qtnPrefix,
        poPrefix,
        projPrefix,
        piPrefix,
        invPrefix,
        invFySuffix,
        iprPrefix,
        companyName,
        companyGstin,
        companyPan,
        companyAddress,
        companyEmail,
        companyPhone,
        gstWefDate,
        stateCode,
        stateName,
        jurisdiction,
        bankName,
        bankAccountName,
        bankBranch,
        bankAccountNumber,
        bankAccountType,
        bankIfsc,
        defaultQuotationIntro,
        defaultInvoiceDeclaration
      });
      industrialStore.saveKickoffGateGroups(kickoffGateGroups);
      const saveRes = await industrialStore.saveWorkspaceStateNow();
      if (!saveRes.ok) {
        showNotification(`Saved locally, but server sync failed: ${saveRes.error || 'Unknown error'}`, 'alert');
        return;
      }
      showNotification('Settings, checklists, and numbering formats saved and persisted cleanly.');
    } finally {
      setSettingsSaving(false);
    }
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
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'ai'}
              className={`apple-segmented-btn ${activeSection === 'ai' ? 'active' : ''}`}
              onClick={() => setActiveSection('ai')}
            >
              <Sparkles size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              <span>AI &amp; OpenRouter</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'audit'}
              className={`apple-segmented-btn ${activeSection === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveSection('audit')}
            >
              <ShieldCheck size={13} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              <span>Audit Trail</span>
            </button>
          </div>
        </div>
        {onNavigateToTab && (
          <div className="apple-toolbar-right">
            <button
              type="button"
              className="btn-primary"
              style={{ fontSize: '12px', padding: '7px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('staff')}
            >
              <UserPlus size={14} aria-hidden="true" />
              <span>Add Staff &amp; Allocate Logins</span>
            </button>
          </div>
        )}

        {/* Card 6: System Audit Trail */}
        {activeSection === 'audit' && (
          <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="card-header-row">
              <div>
                <h2 className="card-title">System Audit Trail (Security &amp; Governance Log)</h2>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Chronological record of sign-ins, settings updates, backup restores, and approval decisions
                </div>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={18} />
              </div>
            </div>
            <AuditLogViewer compact />
          </div>
        )}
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

          {!isDirector && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={14} aria-hidden="true" />
              <span>View-only for {currentRole}: Only the Managing Director can change profit floors, discount limits, budget caps, or gainsharing percentages.</span>
            </div>
          )}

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
              disabled={!isDirector}
              onChange={e => setMarginFloor(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              Quotations with gross margin below {marginFloor}% automatically trigger Commercial Approval requirement before submission.
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
              <label className="form-label" style={{ margin: 0 }}>Max Discount Without Director Approval</label>
              <span className="status-pill info" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                {maxDiscountWithoutApproval}%
              </span>
            </div>
            <input
              type="range"
              className="apple-slider"
              min={0}
              max={30}
              value={maxDiscountWithoutApproval}
              disabled={!isDirector}
              onChange={e => setMaxDiscountWithoutApproval(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              Commercial quotes offering more than {maxDiscountWithoutApproval}% discount require Director sign-off before sending to customer.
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
              disabled={!isDirector}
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
              disabled={!isDirector}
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
              disabled={!isDirector}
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
              disabled={!isDirector}
              onChange={e => setDefaultIncentivePct(Number(e.target.value))}
            />
            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '6px', lineHeight: 1.4 }}>
              When Plant/Project Heads complete projects beneath Director's Expense Limit, {defaultIncentivePct}% of savings is awarded to the team (e.g. ₹50k saved @ {defaultIncentivePct}% = ₹{((50000 * defaultIncentivePct) / 100).toLocaleString('en-IN')}; company retains ₹{(50000 - (50000 * defaultIncentivePct) / 100).toLocaleString('en-IN')}).
            </div>
          </div>

          <button className="btn-primary" onClick={handleSaveSettings} disabled={!isDirector || settingsSaving} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <ShieldCheck size={15} />
            <span>{settingsSaving ? 'Saving...' : 'Save Safety Rules'}</span>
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">15-Digit Statutory GSTIN</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-emerald)' }}
                value={companyGstin}
                onChange={e => setCompanyGstin(e.target.value.toUpperCase())}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">PAN Number</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={companyPan}
                onChange={e => setCompanyPan(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">GST W.E.F. Date</label>
              <input
                type="text"
                className="form-input"
                value={gstWefDate}
                onChange={e => setGstWefDate(e.target.value)}
                placeholder="01/07/2017"
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">State Code</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={stateCode}
                onChange={e => setStateCode(e.target.value)}
                placeholder="27"
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">State Name</label>
              <input
                type="text"
                className="form-input"
                value={stateName}
                onChange={e => setStateName(e.target.value)}
                placeholder="Maharashtra"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Official Phone Number</label>
              <input
                type="text"
                className="form-input"
                value={companyPhone}
                onChange={e => setCompanyPhone(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label">Official Email</label>
              <input
                type="email"
                className="form-input"
                value={companyEmail}
                onChange={e => setCompanyEmail(e.target.value)}
              />
            </div>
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

          <div className="form-group">
            <label className="form-label">Legal Jurisdiction Clause (Printed on PO &amp; Invoice)</label>
            <input
              type="text"
              className="form-input"
              value={jurisdiction}
              onChange={e => setJurisdiction(e.target.value)}
              placeholder="Subject to Pune Jurisdiction"
            />
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
              Bank Details (Printed on Tax Invoices &amp; Quotations)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Bank Name</label>
                <input type="text" className="form-input" value={bankName} onChange={e => setBankName(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Account Holder Name</label>
                <input type="text" className="form-input" value={bankAccountName} onChange={e => setBankAccountName(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Branch</label>
                <input type="text" className="form-input" value={bankBranch} onChange={e => setBankBranch(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">IFSC / NEFT Code</label>
                <input type="text" className="form-input" style={{ fontFamily: 'var(--font-mono)' }} value={bankIfsc} onChange={e => setBankIfsc(e.target.value.toUpperCase())} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Account Number</label>
                <input type="text" className="form-input" style={{ fontFamily: 'var(--font-mono)' }} value={bankAccountNumber} onChange={e => setBankAccountNumber(e.target.value)} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Account Type</label>
                <input type="text" className="form-input" value={bankAccountType} onChange={e => setBankAccountType(e.target.value)} placeholder="CURRENT" />
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="default-quote-intro">Default Quotation Intro Paragraph</label>
              <textarea
                id="default-quote-intro"
                className="form-textarea"
                rows={2}
                value={defaultQuotationIntro}
                onChange={e => setDefaultQuotationIntro(e.target.value)}
                placeholder="Opening paragraph printed on official quotations..."
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="default-invoice-decl">Default Tax Invoice GST Declaration</label>
              <textarea
                id="default-invoice-decl"
                className="form-textarea"
                rows={3}
                value={defaultInvoiceDeclaration}
                onChange={e => setDefaultInvoiceDeclaration(e.target.value)}
                placeholder="Statutory GST declaration text printed on Customer Tax Invoices..."
              />
            </div>
          </div>

          <button className="btn-secondary" onClick={handleSaveSettings} disabled={settingsSaving} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <span>{settingsSaving ? 'Saving...' : 'Save Company, Bank & Declarations'}</span>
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
            <div className="form-group">
              <label className="form-label">Invoice FY Suffix (Optional)</label>
              <input
                type="text"
                className="form-input"
                style={{ fontFamily: 'var(--font-mono)' }}
                placeholder="/26-27"
                value={invFySuffix}
                onChange={e => setInvFySuffix(e.target.value)}
              />
            </div>
          </div>

          <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-secondary)' }}>
            Sample IDs: <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{qtnPrefix}042</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{poPrefix}108</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{invPrefix}0100{invFySuffix}</code>, <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>{projPrefix}019</code>
          </div>
          <button className="btn-primary" onClick={handleSaveSettings} disabled={settingsSaving} style={{ marginTop: 'auto', alignSelf: 'flex-start' }}>
            <span>{settingsSaving ? 'Saving...' : 'Save Number Formats'}</span>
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
              <button
                className="btn-primary"
                onClick={handleExportBackup}
                disabled={isPreviewMode}
                title={isPreviewMode ? 'Exit Sample Preview before downloading a real backup' : 'Download full workspace backup as JSON'}
                style={{ flex: 1 }}
              >
                <Download size={15} />
                <span>{isPreviewMode ? 'Backup Disabled in Preview' : 'Download Backup'}</span>
              </button>

              <button
                className="btn-secondary"
                onClick={() => setIsRestoreModalOpen(true)}
                disabled={!isDirector || isPreviewMode}
                title={isPreviewMode ? 'Exit Sample Preview before restoring a live backup' : isDirector ? 'Restore full system database from JSON backup' : 'Director role required to restore workspace backups'}
                style={{ flex: 1 }}
              >
                <Upload size={15} />
                <span>{isPreviewMode ? 'Disabled in Preview' : isDirector ? 'Restore Backup' : 'Restore (Director Only)'}</span>
              </button>
            </div>

            <div className="settings-preview-card">
              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#240d03' }}>
                  Safe Sample Data Preview
                </div>
                <div style={{ fontSize: '11.5px', color: '#5c3a28', marginTop: '2px', lineHeight: 1.4 }}>
                  Explore charts, projects, quotes, stock &amp; 60s Briefing with realistic sample entries without touching your live Neon database.
                </div>
              </div>
              <button
                type="button"
                id="btn-settings-toggle-preview"
                className={isPreviewMode ? 'btn-secondary' : 'btn-primary'}
                disabled={isPreviewBusy}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={async () => {
                  if (isPreviewBusy) return;
                  if (industrialStore.isPreviewModeActive()) {
                    industrialStore.exitPreviewMode();
                    setIsPreviewMode(false);
                    showNotification('Exited Sample Data Preview. Back on your real live workspace.');
                    return;
                  }
                  setIsPreviewBusy(true);
                  try {
                    const { buildSamplePreviewSnapshot } = await import('../data/samplePreviewData');
                    const sample = buildSamplePreviewSnapshot({
                      systemSettings: industrialStore.getSystemSettings(),
                      actorName: industrialStore.getCurrentUser().name
                    });
                    await industrialStore.enterPreviewMode(sample);
                    setIsPreviewMode(true);
                    showNotification('Sample Data Preview enabled. Nothing saves to your live database.');
                  } finally {
                    setIsPreviewBusy(false);
                  }
                }}
              >
                <Eye size={14} aria-hidden="true" />
                <span>{isPreviewBusy ? 'Loading...' : isPreviewMode ? 'Exit Preview' : 'Preview Sample Data'}</span>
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

          {canOpenEinvoice ? (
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
          ) : (
            <div style={{ marginTop: 'auto', fontSize: '11.5px', color: 'var(--text-tertiary)', padding: '8px 12px', borderRadius: '8px', background: 'var(--bg-secondary)', textAlign: 'center' }}>
              E-Invoice &amp; E-Way Bill portal is accessible to Director &amp; Finance Lead roles.
            </div>
          )}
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

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {grp.gates.map((g, gIdx) => (
                      <div key={g.id} style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input
                          type="text"
                          className="form-input"
                          value={g.label}
                          aria-label={`Checklist item in ${grp.name}`}
                          onChange={(e) => {
                            const val = e.target.value;
                            setKickoffGateGroups(prev =>
                              prev.map(group =>
                                group.id === grp.id
                                  ? { ...group, gates: group.gates.map((item, idx) => idx === gIdx ? { ...item, label: val } : item) }
                                  : group
                              )
                            );
                          }}
                          style={{ flex: 1, fontSize: '11.5px', padding: '4px 8px', minHeight: '28px' }}
                        />
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          <input
                            type="checkbox"
                            checked={Boolean(g.isRequired)}
                            onChange={(e) => {
                              const req = e.target.checked;
                              setKickoffGateGroups(prev =>
                                prev.map(group =>
                                  group.id === grp.id
                                    ? { ...group, gates: group.gates.map((item, idx) => idx === gIdx ? { ...item, isRequired: req } : item) }
                                    : group
                                )
                              );
                            }}
                          />
                          Req
                        </label>
                        {grp.gates.length > 1 && (
                          <button
                            type="button"
                            className="btn-ghost"
                            aria-label={`Delete ${g.label}`}
                            onClick={() => {
                              setKickoffGateGroups(prev =>
                                prev.map(group =>
                                  group.id === grp.id
                                    ? { ...group, gates: group.gates.filter((_, idx) => idx !== gIdx) }
                                    : group
                                )
                              );
                            }}
                            style={{ padding: '4px', color: '#dc2626' }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    ))}
                    <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Add new checklist item..."
                        value={newGateLabels[grp.id] || ''}
                        onChange={(e) => setNewGateLabels(prev => ({ ...prev, [grp.id]: e.target.value }))}
                        style={{ flex: 1, fontSize: '11.5px', padding: '4px 8px', minHeight: '28px' }}
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ fontSize: '11px', padding: '4px 8px' }}
                        onClick={() => {
                          const label = (newGateLabels[grp.id] || '').trim();
                          if (!label) return;
                          setKickoffGateGroups(prev =>
                            prev.map(group =>
                              group.id === grp.id
                                ? {
                                    ...group,
                                    gates: [
                                      ...group.gates,
                                      {
                                        id: `gate-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                                        label,
                                        isRequired: true,
                                        checked: false,
                                      },
                                    ],
                                  }
                                : group
                            )
                          );
                          setNewGateLabels(prev => ({ ...prev, [grp.id]: '' }));
                        }}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-primary" onClick={handleSaveSettings} disabled={settingsSaving} style={{ fontSize: '12px' }}>
                <ShieldCheck size={14} />
                <span>{settingsSaving ? 'Saving...' : 'Save Checklist Templates'}</span>
              </button>
            </div>
          </div>
        </details>
        )}

        {/* Card 6: OpenRouter Free AI Configuration */}
        {activeSection === 'ai' && (
        <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="card-header-row">
            <div>
              <h2 className="card-title">OpenRouter Free AI for RFQ, PO, Inquiry &amp; Quotation Extraction</h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Reads PDF, Excel, Word, CSV, JSON, images, and pasted Email/WhatsApp messages across RFQs, Customer Inquiries, Quotations, and Customer POs using OpenRouter free models ($0)
              </div>
            </div>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(5, 150, 105, 0.1)', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={18} />
            </div>
          </div>

          <div
            style={{
              background: aiStatus?.configured ? '#ecfdf5' : '#fffbeb',
              border: aiStatus?.configured ? '1px solid #a7f3d0' : '1px solid #fde68a',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <KeyRound size={16} color={aiStatus?.configured ? '#059669' : '#d97706'} />
              <div style={{ fontSize: '12.5px' }}>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>
                  {aiLoading
                    ? 'Checking OpenRouter configuration...'
                    : aiStatus?.configured
                      ? `OpenRouter API Key Ready (${aiStatus.source === 'env' ? 'Server Environment' : 'Saved in Settings'})`
                      : 'OpenRouter API Key Not Set Yet'}
                </div>
                <div style={{ color: '#475569', fontSize: '11.5px', marginTop: '2px' }}>
                  {aiStatus?.configured
                    ? `Active masked key: ${aiStatus.maskedKey} · Mode: ${routingMode === 'auto_by_file' ? 'Smart Auto-Route by File Type' : `Manual (${selectedAiModel})`}`
                    : 'Free OpenRouter keys cost $0 and unlock vision + multi-format RFQ understanding (50 free requests/day on free accounts).'}
                </div>
              </div>
            </div>
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
              style={{ fontSize: '11.5px', padding: '5px 11px', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <span>Get Free OpenRouter Key</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          </div>

          <form onSubmit={handleSaveAiSettings} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '14px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" htmlFor="openrouter-api-key">
                  OpenRouter API Key
                </label>
                <span id="openrouter-key-hint" style={{ display: 'block', fontSize: '11px', color: 'var(--text-tertiary)', marginBottom: '6px' }}>
                  {aiStatus?.configured
                    ? `Current key (${aiStatus.maskedKey}) stays saved securely on the server if you leave this blank.`
                    : 'Paste your OpenRouter key (usually starts with sk-or-v1-). Stored safely on server only.'}
                </span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    id="openrouter-api-key"
                    name="openrouterApiKey"
                    type={showApiKey ? 'text' : 'password'}
                    className="form-input"
                    style={{ fontFamily: 'var(--font-mono)', flex: 1 }}
                    value={openRouterKeyInput}
                    onChange={e => setOpenRouterKeyInput(e.target.value)}
                    placeholder={aiStatus?.configured ? 'Enter new key to replace saved key...' : 'sk-or-v1-...'}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-describedby="openrouter-key-hint"
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    aria-pressed={showApiKey}
                    aria-label={showApiKey ? 'Hide OpenRouter API key' : 'Show OpenRouter API key'}
                    aria-describedby="toggle-openrouter-warning"
                    onClick={() => setShowApiKey(v => !v)}
                    style={{ padding: '8px 10px', flexShrink: 0 }}
                  >
                    {showApiKey ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                  </button>
                  <span id="toggle-openrouter-warning" className="visually-hidden">
                    Toggles visibility of the OpenRouter API key input on screen.
                  </span>
                </div>
                {aiStatus?.source === 'settings' && (
                  <div style={{ marginTop: '6px' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={handleClearAiKey}
                      disabled={aiSaving}
                      style={{ fontSize: '11px', color: '#dc2626', padding: '2px 6px' }}
                    >
                      Remove Saved Key
                    </button>
                  </div>
                )}
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label className="form-label" htmlFor="openrouter-model" style={{ margin: 0 }}>
                    Free AI Model Routing Strategy
                  </label>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleRefreshAiModels}
                    disabled={aiModelsRefreshing}
                    style={{ fontSize: '11px', padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <RefreshCw size={11} aria-hidden="true" />
                    <span>{aiModelsRefreshing ? 'Refreshing...' : 'Refresh Free Models'}</span>
                  </button>
                </div>

                <fieldset style={{ border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px 10px', margin: '0 0 8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <legend style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', padding: '0 4px' }}>
                    Choose how free models are picked
                  </legend>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <input
                      id="ai-route-auto"
                      name="aiRoutingMode"
                      type="radio"
                      checked={routingMode === 'auto_by_file'}
                      onChange={() => setRoutingMode('auto_by_file')}
                      style={{ marginTop: '2px', accentColor: '#059669' }}
                    />
                    <label htmlFor="ai-route-auto" style={{ fontSize: '11.5px', color: 'var(--text-primary)', cursor: 'pointer', lineHeight: 1.35 }}>
                      <strong>Smart Auto-Select by File Type (Recommended):</strong> Automatically picks the best reliable free model per file (
                      <code>nvidia/nemotron-3.5-super-vl:free</code>, <code>google/gemma-4-31b-it:free</code>, <code>nvidia/nemotron-3-ultra-550b-a55b:free</code>) with instant failover.
                    </label>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <input
                      id="ai-route-manual"
                      name="aiRoutingMode"
                      type="radio"
                      checked={routingMode === 'manual'}
                      onChange={() => setRoutingMode('manual')}
                      style={{ marginTop: '2px', accentColor: '#059669' }}
                    />
                    <label htmlFor="ai-route-manual" style={{ fontSize: '11.5px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      Manual: Always start with the selected free model below
                    </label>
                  </div>
                </fieldset>

                <select
                  id="openrouter-model"
                  name="selectedModel"
                  className="form-select"
                  value={selectedAiModel}
                  onChange={e => setSelectedAiModel(e.target.value)}
                  disabled={routingMode === 'auto_by_file'}
                  aria-describedby="openrouter-model-hint"
                >
                  {(aiModels.length > 0
                    ? aiModels
                    : [
                        {
                          id: 'google/gemma-4-31b-it:free',
                          name: 'Google Gemma 4 31B Instruct (Best PDF/Word/WhatsApp)',
                          contextLength: 262144,
                          supportsVision: true,
                          supportsJson: true,
                        },
                        {
                          id: 'nvidia/nemotron-3.5-super-vl:free',
                          name: 'NVIDIA Nemotron 3.5 Super VL (Best Tables & Vision)',
                          contextLength: 1000000,
                          supportsVision: true,
                          supportsJson: true,
                        },
                      ]
                  ).map(m => (
                    <option key={m.id} value={m.id}>
                      {m.id} — {m.supportsVision ? '[Vision + Text]' : '[Text Only]'} ({Math.round((m.contextLength || 128000) / 1000)}K ctx)
                    </option>
                  ))}
                </select>
                <span id="openrouter-model-hint" style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-tertiary)', marginTop: '4px' }}>
                  {routingMode === 'auto_by_file'
                    ? 'Smart Auto-Select chooses the strongest updated :free model per uploaded file format.'
                    : 'Manual override active — Vision files still auto-upgrade if a text-only model is chosen.'}
                </span>
              </div>
            </div>

            <fieldset style={{ border: '1px solid var(--border-subtle)', borderRadius: '10px', padding: '12px 14px', margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <legend style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-primary)', padding: '0 6px' }}>
                Free-Tier Guardrails &amp; Automation
              </legend>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  id="ai-free-only"
                  name="freeModelsOnly"
                  type="checkbox"
                  checked={freeModelsOnly}
                  onChange={e => {
                    const next = e.target.checked;
                    setFreeModelsOnly(next);
                    if (next && selectedAiModel !== 'openrouter/free' && !selectedAiModel.endsWith(':free')) {
                      setSelectedAiModel('openrouter/free');
                    }
                  }}
                  style={{ width: '16px', height: '16px', accentColor: '#059669', flexShrink: 0 }}
                />
                <label htmlFor="ai-free-only" style={{ fontSize: '12.5px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                  Enforce Free OpenRouter Models Only ($0.00 cost — blocks any paid models)
                </label>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  id="ai-auto-extract"
                  name="autoExtractEnabled"
                  type="checkbox"
                  checked={autoExtractEnabled}
                  onChange={e => setAutoExtractEnabled(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#059669', flexShrink: 0 }}
                />
                <label htmlFor="ai-auto-extract" style={{ fontSize: '12.5px', color: 'var(--text-primary)', cursor: 'pointer' }}>
                  Auto-analyze uploaded RFQs, Customer Inquiries, Quotations &amp; Customer POs (PDF, Excel, Word, CSV, JSON, Image, Email/WhatsApp text) using OpenRouter AI
                </label>
              </div>
            </fieldset>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button type="submit" className="btn-primary" disabled={aiSaving}>
                <ShieldCheck size={15} aria-hidden="true" />
                <span>{aiSaving ? 'Saving AI Settings...' : 'Save OpenRouter Settings'}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleTestAiConnection}
                disabled={aiTesting}
              >
                <Zap size={14} aria-hidden="true" />
                <span>{aiTesting ? 'Testing Connection...' : 'Test Connection'}</span>
              </button>
            </div>

            {aiTestResult && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: aiTestResult.valid ? '#ecfdf5' : '#fef2f2',
                  border: aiTestResult.valid ? '1px solid #a7f3d0' : '1px solid #fecaca',
                  color: aiTestResult.valid ? '#065f46' : '#991b1b',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                {aiTestResult.valid ? (
                  <>
                    <CheckCircle size={15} />
                    <span>
                      <strong>Connected!</strong> Key "{aiTestResult.label || 'OpenRouter'}" is valid
                      {aiTestResult.isFreeTier ? ' (Free Tier active)' : ''}.
                      {aiTestResult.rateLimit?.requests
                        ? ` Rate limit: ${aiTestResult.rateLimit.requests} req / ${aiTestResult.rateLimit.interval}.`
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={15} />
                    <span>{aiTestResult.error || 'Could not verify OpenRouter key.'}</span>
                  </>
                )}
              </div>
            )}
          </form>
        </div>
        )}

        {/* Card 6: System Audit Trail */}
        {activeSection === 'audit' && (
          <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="card-header-row">
              <div>
                <h2 className="card-title">System Audit Trail (Security &amp; Governance Log)</h2>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Chronological record of sign-ins, settings updates, backup restores, and approval decisions
                </div>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={18} />
              </div>
            </div>
            <AuditLogViewer compact />
          </div>
        )}
      </div>

      {/* Restore Modal */}
      <NativeModalDialog
        open={isRestoreModalOpen}
        onClose={() => setIsRestoreModalOpen(false)}
        ariaLabelledBy="restore-backup-dialog-title"
        className="modal-card"
        style={{ maxWidth: '540px', padding: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div className="modal-header">
              <div>
                <h1 id="restore-backup-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  Restore Data from Backup File
                </h1>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Select a saved .json backup file from your computer
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close restore modal" onClick={() => setIsRestoreModalOpen(false)}>×</button>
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
      </NativeModalDialog>
    </div>
  );
};
