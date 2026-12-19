import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Award,
  Boxes,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Layers,
  MessageSquare,
  Paperclip,
  Receipt,
  X
} from 'lucide-react';
import {
  BusinessVertical,
  CustomerInvoice,
  EngineeringDocument,
  IncentiveDistributionItem,
  InventoryItem,
  MaterialAllocationRecord,
  Project,
  ProjectExpense,
  ProjectNote,
  ProjectStage,
  ProjectStageTask,
  PurchaseOrder,
  PurchaseProofAttachment,
  StageCostAnalyticsItem,
  StandardizedPurchaseItem,
  StockMovement,
  TaskProofAttachment,
  VerticalStageTemplateDef
} from '../types';
import { industrialStore } from '../services/store';
import { getRolePolicy } from '../services/rbac';
import { isStatutoryTaxInvoice } from '../utils/documentFormatting';
import { SiteExpenseModal } from './SiteExpenseModal';
import { AttachedFileMeta } from './FileAttachmentPicker';
import { FilePreviewModal, FilePreviewData } from './FilePreviewModal';
import { PrintInvoiceModal } from './PrintInvoiceModal';
import { useToast } from './ui/ToastContext';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { OverviewTab } from './project-detail/OverviewTab';
import { IncentiveTab } from './project-detail/IncentiveTab';
import { NotesTab } from './project-detail/NotesTab';
import { DocumentsTab } from './project-detail/DocumentsTab';
import { MaterialsTab } from './project-detail/MaterialsTab';
import { BillingTab } from './project-detail/BillingTab';
import { ChecklistTab } from './project-detail/ChecklistTab';
import { PlanningBudgetingTab } from './project-detail/PlanningBudgetingTab';
import { IprTab } from './project-detail/IprTab';
import { DailyProgressModal } from './project-detail/DailyProgressModal';
import { ClosureReportModal } from './project-detail/ClosureReportModal';
import { ProjectSubModals } from './project-detail/ProjectSubModals';
import { ProjectTask } from '../types';

export type { TaskHealthStatus } from './project-detail/helpers';
export { getTaskHealth } from './project-detail/helpers';

interface ProjectDetailModalProps {
  project: Project | null;
  defaultTab?: ModalTabId;
  onClose: () => void;
  onNavigateToTab?: (tab: any) => void;
  onAdvanceMilestone?: (project: Project) => void;
}

type ModalTabId = 'overview' | 'work' | 'materials' | 'files' | 'incentive' | 'billing';

interface SubViewOption<T extends string> {
  id: T;
  label: string;
  count?: number;
}

function SubViewSwitcher<T extends string>({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: SubViewOption<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % options.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + options.length) % options.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = options.length - 1;
    else return;
    e.preventDefault();
    onChange(options[nextIdx].id);
  };

  return (
    <div className="pdm-subtabs-bar">
      <div className="apple-segmented-group" role="tablist" aria-label={label}>
        {options.map((opt, idx) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              className={`apple-segmented-btn ${active ? 'active' : ''}`}
              onClick={() => onChange(opt.id)}
              onKeyDown={e => handleKeyDown(e, idx)}
            >
              <span>{opt.label}</span>
              {typeof opt.count === 'number' && (
                <span className="pdm-tab-count" style={{ marginLeft: '2px' }}>
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  defaultTab,
  onClose,
  onNavigateToTab,
  onAdvanceMilestone
}) => {
  if (!project) return null;
  return (
    <ProjectDetailModalInner
      key={`${project.id}-${defaultTab || 'overview'}`}
      project={project}
      defaultTab={defaultTab}
      onClose={onClose}
      onNavigateToTab={onNavigateToTab}
      onAdvanceMilestone={onAdvanceMilestone}
    />
  );
};

interface InnerProps {
  project: Project;
  defaultTab?: ModalTabId;
  onClose: () => void;
  onNavigateToTab?: (tab: any) => void;
  onAdvanceMilestone?: (project: Project) => void;
}

const ProjectDetailModalInner: React.FC<InnerProps> = ({
  project,
  defaultTab,
  onClose,
  onNavigateToTab,
  onAdvanceMilestone
}) => {
  const { showToast, confirmAction } = useToast();
  const [activeTab, setActiveTab] = useState<'overview' | 'work' | 'materials' | 'files' | 'incentive' | 'billing' | 'checklist' | 'planning' | 'iprs' | 'notes' | 'documents' | 'stock' | 'procurement'>(defaultTab || 'overview');
  const [workSubView, setWorkSubView] = useState<'checklist' | 'planning'>('checklist');
  const [materialsPanelView, setMaterialsPanelView] = useState<'stock' | 'iprs'>('stock');
  const [filesSubView, setFilesSubView] = useState<'notes' | 'documents'>('notes');
  const [dailyProgressTask, setDailyProgressTask] = useState<ProjectTask | null>(null);
  const [isClosureReportOpen, setIsClosureReportOpen] = useState(false);
  const [materialSubView, setMaterialSubView] = useState<'all' | 'pos' | 'stock'>('all');
  const [liveProject, setLiveProject] = useState<Project>(
    () => industrialStore.getProjects().find(p => p.id === project.id) || project
  );

  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab, project.id]);

  // Subscribed Reactive Data
  const [notes, setNotes] = useState<ProjectNote[]>(() => industrialStore.getProjectNotes(project.code));
  const [documents, setDocuments] = useState<EngineeringDocument[]>(() => industrialStore.getVaultDocs(project.code));
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() =>
    industrialStore.getPurchaseOrders().filter(po => po.projectCode === project.code)
  );
  const [invoices, setInvoices] = useState<CustomerInvoice[]>(() =>
    industrialStore.getInvoices().filter(inv => inv.projectCode === project.code)
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() =>
    industrialStore.getStockMovements().filter(sm => sm.projectCode === project.code)
  );
  const [allocations, setAllocations] = useState<MaterialAllocationRecord[]>(() =>
    industrialStore.getMaterialAllocations(project.code)
  );
  const [standardizedPurchases, setStandardizedPurchases] = useState<StandardizedPurchaseItem[]>(() =>
    industrialStore.getStandardizedPurchases(project.code)
  );
  const [masterInventory, setMasterInventory] = useState<InventoryItem[]>(() => industrialStore.getInventory());
  const [expenses, setExpenses] = useState<ProjectExpense[]>(() =>
    industrialStore.getExpenses().filter(e => e.projectCode === project.code)
  );

  // Sub-modals visibility
  const [isAllocModalOpen, setIsAllocModalOpen] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isSiteExpenseOpen, setIsSiteExpenseOpen] = useState(false);

  // Allocation Modal Form State
  const [selectedAllocItemId, setSelectedAllocItemId] = useState(masterInventory[0]?.id || 'inv-5');
  const [allocQty, setAllocQty] = useState<number>(25);
  const [allocPurpose, setAllocPurpose] = useState('');
  const [allocSearchQuery, setAllocSearchQuery] = useState('');
  const [isAllocDropdownOpen, setIsAllocDropdownOpen] = useState(false);
  const allocComboboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (allocComboboxRef.current && !allocComboboxRef.current.contains(event.target as Node)) {
        setIsAllocDropdownOpen(false);
      }
    }
    if (isAllocDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isAllocDropdownOpen]);

  // Standardized Purchase Form State
  const [purCategory, setPurCategory] = useState<'Raw Material' | 'Spare Part' | 'Tooling' | 'Consumable' | 'Electrical' | 'Hardware'>('Hardware');
  const [purMaterial, setPurMaterial] = useState('');
  const [purPartNo, setPurPartNo] = useState('');
  const [purQty, setPurQty] = useState<number>(100);
  const [purUom, setPurUom] = useState('Nos');
  const [purRate, setPurRate] = useState<number>(350);
  const [purGstNumber, setPurGstNumber] = useState('29AAACL1234F1Z8');
  const [purSupplier, setPurSupplier] = useState('');

  // Note Composer State
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<ProjectNote['category']>('Site Progress');
  const [, setNoteAttachment] = useState('');
  const [attachedNoteFile, setAttachedNoteFile] = useState<AttachedFileMeta | null>(null);

  // Document Uploader State
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<EngineeringDocument['category']>('CAD Drawing');
  const [docRevision, setDocRevision] = useState('Rev A');
  const [docFileSize] = useState('3.8 MB (.pdf)');
  const [attachedVaultFile, setAttachedVaultFile] = useState<AttachedFileMeta | null>(null);

  // File Preview & Task Proof State
  const [taskProofAttachedFile, setTaskProofAttachedFile] = useState<AttachedFileMeta | null>(null);
  const [viewingFilePreview, setViewingFilePreview] = useState<FilePreviewData | null>(null);

  // Blocker Management State
  const [blockerText, setBlockerText] = useState(project.mainBlocker || '');
  const [isEditingBlocker, setIsEditingBlocker] = useState(false);

  // Budget Breach Lock & Override State
  const [isBudgetBreachModalOpen, setIsBudgetBreachModalOpen] = useState(false);
  const [directorNewBudgetCap, setDirectorNewBudgetCap] = useState<number>(0);
  const [directorBudgetRemark, setDirectorBudgetRemark] = useState('Approved budget cap expansion for project execution.');
  const [nonDirectorReqBudget, setNonDirectorReqBudget] = useState<number>(0);
  const [nonDirectorReqReason, setNonDirectorReqReason] = useState('');

  // Proof of Purchase State
  const [proofModalPo, setProofModalPo] = useState<PurchaseOrder | null>(null);
  const [selectedProofFile, setSelectedProofFile] = useState<AttachedFileMeta | null>(null);
  const [proofNotes, setProofNotes] = useState('');

  // Customer Invoicing State
  const [isCreateInvoiceModalOpen, setIsCreateInvoiceModalOpen] = useState(false);
  const [invoicingMode, setInvoicingMode] = useState<'milestone' | 'remaining'>('milestone');
  const [invMilestoneTitle, setInvMilestoneTitle] = useState('');
  const [invBaseAmount, setInvBaseAmount] = useState<number>(0);
  const [invTaxRate, setInvTaxRate] = useState<number>(18);
  const [invDueDate, setInvDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [invStageId, setInvStageId] = useState<string>('');
  const [printInvoiceTarget, setPrintInvoiceTarget] = useState<CustomerInvoice | null>(null);
  const [emailShareModalInvoice, setEmailShareModalInvoice] = useState<CustomerInvoice | null>(null);
  const [emailRecipientInput, setEmailRecipientInput] = useState<string>('');
  const [copiedInvoiceToast, setCopiedInvoiceToast] = useState<string | null>(null);

  const currentUser = industrialStore.getCurrentUser();

  const refreshData = useCallback(() => {
    const updatedProj = industrialStore.getProjects().find(p => p.id === project.id) || project;
    setLiveProject(updatedProj);
    setNotes(industrialStore.getProjectNotes(project.code));
    setDocuments(industrialStore.getVaultDocs(project.code));
    setPurchaseOrders(industrialStore.getPurchaseOrders().filter(po => po.projectCode === project.code));
    setInvoices(industrialStore.getInvoices().filter(inv => inv.projectCode === project.code));
    setStockMovements(industrialStore.getStockMovements().filter(sm => sm.projectCode === project.code));
    setAllocations(industrialStore.getMaterialAllocations(project.code));
    setStandardizedPurchases(industrialStore.getStandardizedPurchases(project.code));
    setMasterInventory(industrialStore.getInventory());
    setExpenses(industrialStore.getExpenses().filter(e => e.projectCode === project.code));
  }, [project]);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      refreshData();
    });
    return unsub;
  }, [refreshData]);

  // Incentive State
  const savingsCalc = industrialStore.calculateProjectSavings(liveProject);
  const isDirector = industrialStore.isDirector();
  const [editExpenseLimit, setEditExpenseLimit] = useState<number>(savingsCalc.expenseLimit);
  const [editIncentivePct, setEditIncentivePct] = useState<number>(savingsCalc.incentiveRate);
  const [editPoValue, setEditPoValue] = useState<number>(savingsCalc.poValue);
  const [isConfigDrawerOpen, setIsConfigDrawerOpen] = useState(false);
  const [incentiveActionMessage, setIncentiveActionMessage] = useState<string | null>(null);

  useEffect(() => {
    const calc = industrialStore.calculateProjectSavings(liveProject);
    setEditExpenseLimit(calc.expenseLimit);
    setEditIncentivePct(calc.incentiveRate);
    setEditPoValue(calc.poValue);
  }, [liveProject]);

  const handleSaveDirectorConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const res = industrialStore.updateProjectIncentiveConfig(liveProject.id, {
      expenseLimit: Number(editExpenseLimit),
      incentivePercentage: Number(editIncentivePct),
      poValue: Number(editPoValue)
    });
    if (res.success) {
      setIncentiveActionMessage(res.message);
      setIsConfigDrawerOpen(false);
      refreshData();
      setTimeout(() => setIncentiveActionMessage(null), 4000);
    }
  };

  const handleClaimIncentive = () => {
    const res = industrialStore.claimCostSavingIncentive(liveProject.id, currentUser?.name || liveProject.owner);
    if (res.success) {
      setIncentiveActionMessage(res.message);
      refreshData();
      setTimeout(() => setIncentiveActionMessage(null), 5000);
    } else {
      showToast(res.message, 'warning');
    }
  };

  // Distribution editing state
  const [isEditingDistribution, setIsEditingDistribution] = useState(false);
  const [distributionDraft, setDistributionDraft] = useState<IncentiveDistributionItem[]>([]);
  const [distActionMessage, setDistActionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (savingsCalc.distribution && savingsCalc.distribution.length > 0) {
      setDistributionDraft(savingsCalc.distribution.map(d => ({ ...d })));
    }
  }, [liveProject.id, liveProject.incentiveDistribution, savingsCalc.incentiveAmount]);

  const handleStartEditDistribution = () => {
    const current =
      savingsCalc.distribution && savingsCalc.distribution.length > 0
        ? savingsCalc.distribution.map(d => ({ ...d }))
        : [
            { role: 'Plant Head / Workshop Head', name: liveProject.owner || 'Plant Head', sharePercent: 40, amount: Math.round(savingsCalc.incentiveAmount * 0.4) },
            { role: 'Project Manager / Lead', name: liveProject.teamMembers[0] || 'Project Lead', sharePercent: 30, amount: Math.round(savingsCalc.incentiveAmount * 0.3) },
            { role: 'Shop-Floor Technicians & Fitters', name: liveProject.teamMembers.slice(1).join(', ') || 'Assembly Crew', sharePercent: 30, amount: Math.round(savingsCalc.incentiveAmount * 0.3) }
          ];
    setDistributionDraft(current);
    setIsEditingDistribution(true);
  };

  const handleCancelEditDistribution = () => {
    if (savingsCalc.distribution) {
      setDistributionDraft(savingsCalc.distribution.map(d => ({ ...d })));
    }
    setIsEditingDistribution(false);
  };

  const handleUpdateDistributionRow = (index: number, field: keyof IncentiveDistributionItem, value: any) => {
    setDistributionDraft(prev => {
      const updated = [...prev];
      if (!updated[index]) return prev;
      if (field === 'sharePercent') {
        const numVal = Math.max(0, Math.min(100, Number(value) || 0));
        updated[index] = {
          ...updated[index],
          sharePercent: numVal,
          amount: Math.round(savingsCalc.incentiveAmount * (numVal / 100))
        };
      } else {
        updated[index] = { ...updated[index], [field]: value };
      }
      return updated;
    });
  };

  const handleAddDistributionRow = () => {
    setDistributionDraft(prev => {
      const currentAllocated = prev.reduce((s, r) => s + (Number(r.sharePercent) || 0), 0);
      const remainder = Math.max(0, Math.round((100 - currentAllocated) * 10) / 10);
      const nextMember = liveProject.teamMembers[prev.length] || `Team Specialist ${prev.length + 1}`;
      return [
        ...prev,
        {
          id: `draft-${Date.now()}-${prev.length}`,
          role: 'Shop Technician / Field Engr',
          name: nextMember,
          sharePercent: remainder,
          amount: Math.round(savingsCalc.incentiveAmount * (remainder / 100))
        }
      ];
    });
  };

  const handleRemoveDistributionRow = (index: number) => {
    if (distributionDraft.length <= 1) return;
    setDistributionDraft(prev => prev.filter((_, idx) => idx !== index));
  };

  const handlePresetEqualSplit = () => {
    setDistributionDraft(prev => {
      if (prev.length === 0) return prev;
      const count = prev.length;
      const baseShare = Math.floor((100 / count) * 10) / 10;
      const remainder = Math.round((100 - baseShare * count) * 10) / 10;
      return prev.map((item, idx) => {
        const share = idx === 0 ? baseShare + remainder : baseShare;
        return { ...item, sharePercent: share, amount: Math.round(savingsCalc.incentiveAmount * (share / 100)) };
      });
    });
  };

  const handlePresetIndividualMembers = () => {
    const allMembers: { role: string; name: string }[] = [];
    if (liveProject.owner) {
      allMembers.push({ role: 'Plant Head / Workshop Head', name: liveProject.owner });
    }
    (liveProject.teamMembers || []).forEach((tm, idx) => {
      if (!allMembers.some(m => m.name === tm)) {
        allMembers.push({ role: idx === 0 ? 'Project Manager / Lead' : `Site Engineer / Tech #${idx + 1}`, name: tm });
      }
    });
    if (allMembers.length === 0) {
      allMembers.push({ role: 'Project Manager / Lead', name: 'Lead Engineer' });
      allMembers.push({ role: 'Shop-Floor Technicians', name: 'Assembly Crew' });
    }
    const count = allMembers.length;
    const baseShare = Math.floor((100 / count) * 10) / 10;
    const remainder = Math.round((100 - baseShare * count) * 10) / 10;
    setDistributionDraft(
      allMembers.map((m, idx) => {
        const share = idx === 0 ? baseShare + remainder : baseShare;
        return {
          id: `indiv-${idx}-${Date.now()}`,
          role: m.role,
          name: m.name,
          sharePercent: share,
          amount: Math.round(savingsCalc.incentiveAmount * (share / 100))
        };
      })
    );
  };

  const handlePresetStandardExecutive = () => {
    setDistributionDraft([
      { role: 'Plant Head / Workshop Head', name: liveProject.owner || 'Plant Head', sharePercent: 40, amount: Math.round(savingsCalc.incentiveAmount * 0.4) },
      { role: 'Project Manager / Lead', name: liveProject.teamMembers[0] || 'Project Lead', sharePercent: 30, amount: Math.round(savingsCalc.incentiveAmount * 0.3) },
      { role: 'Shop-Floor Technicians & Fitters', name: liveProject.teamMembers.slice(1).join(', ') || 'Assembly Crew', sharePercent: 30, amount: Math.round(savingsCalc.incentiveAmount * 0.3) }
    ]);
  };

  const handlePresetLeadAndTeam = () => {
    setDistributionDraft([
      { role: 'Project Manager / Lead', name: liveProject.owner || liveProject.teamMembers[0] || 'Project Lead', sharePercent: 50, amount: Math.round(savingsCalc.incentiveAmount * 0.5) },
      { role: 'Shop-Floor Technicians & Crew', name: liveProject.teamMembers.join(', ') || 'Assembly Technicians', sharePercent: 50, amount: Math.round(savingsCalc.incentiveAmount * 0.5) }
    ]);
  };

  const handleAutoAssignRemainder = () => {
    setDistributionDraft(prev => {
      if (prev.length === 0) return prev;
      const sumExceptLast = prev.slice(0, -1).reduce((s, r) => s + (Number(r.sharePercent) || 0), 0);
      const remainder = Math.max(0, Math.round((100 - sumExceptLast) * 10) / 10);
      const updated = [...prev];
      const lastIdx = updated.length - 1;
      updated[lastIdx] = {
        ...updated[lastIdx],
        sharePercent: remainder,
        amount: Math.round(savingsCalc.incentiveAmount * (remainder / 100))
      };
      return updated;
    });
  };

  const handleSaveDistribution = () => {
    const totalAllocated = distributionDraft.reduce((s, r) => s + (Number(r.sharePercent) || 0), 0);
    if (Math.abs(totalAllocated - 100) > 0.1) {
      showToast(`Cannot save: Total allocation must equal 100.0% (currently ${totalAllocated.toFixed(1)}%).`, 'warning');
      return;
    }
    const res = industrialStore.updateProjectIncentiveDistribution(liveProject.id, distributionDraft);
    if (res.success) {
      setDistActionMessage(res.message);
      setIsEditingDistribution(false);
      refreshData();
      setTimeout(() => setDistActionMessage(null), 4000);
    } else {
      showToast(res.message, 'warning');
    }
  };

  // Stage Cost Analytics state
  const stageAnalytics = industrialStore.calculateStageCostAnalytics(liveProject);
  const [isEditingStageCosts, setIsEditingStageCosts] = useState(false);
  const [stageCostsDraft, setStageCostsDraft] = useState<StageCostAnalyticsItem[]>([]);
  const [stageCostActionMsg, setStageCostActionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (stageAnalytics.stages) {
      setStageCostsDraft(stageAnalytics.stages.map(s => ({ ...s })));
    }
  }, [liveProject.id, liveProject.actualCost, liveProject.budgetApproved, liveProject.stages]);

  const handleStartEditStageCosts = () => {
    setStageCostsDraft(stageAnalytics.stages.map(s => ({ ...s })));
    setIsEditingStageCosts(true);
  };

  const handleCancelEditStageCosts = () => {
    setStageCostsDraft(stageAnalytics.stages.map(s => ({ ...s })));
    setIsEditingStageCosts(false);
  };

  const handleUpdateStageDraftRow = (stageId: string, field: 'budgetAllocated' | 'actualCost', value: number) => {
    setStageCostsDraft(prev =>
      prev.map(s => {
        if (s.stageId !== stageId) return s;
        const newBudget = field === 'budgetAllocated' ? Math.max(0, Number(value) || 0) : s.budgetAllocated;
        const newActual = field === 'actualCost' ? Math.max(0, Number(value) || 0) : s.actualCost;
        const variance = newBudget - newActual;
        const savings = Math.max(0, variance);
        const overrun = Math.max(0, -variance);
        const burnPercent = newBudget > 0 ? Number(((newActual / newBudget) * 100).toFixed(1)) : 0;
        const savingsPercent = newBudget > 0 ? Number(((savings / newBudget) * 100).toFixed(1)) : 0;
        const overrunPercent = newBudget > 0 ? Number(((overrun / newBudget) * 100).toFixed(1)) : 0;
        return {
          ...s,
          [field]: Math.max(0, Number(value) || 0),
          variance,
          savings,
          overrun,
          burnPercent,
          savingsPercent,
          overrunPercent,
          isOverBudget: variance < 0
        };
      })
    );
  };

  const handleSaveStageCosts = () => {
    const res = industrialStore.updateProjectStageCosts(
      liveProject.id,
      stageCostsDraft.map(s => ({ stageId: s.stageId, budgetAllocated: s.budgetAllocated, actualCost: s.actualCost }))
    );
    if (res.success) {
      setStageCostActionMsg(res.message);
      setIsEditingStageCosts(false);
      refreshData();
      setTimeout(() => setStageCostActionMsg(null), 4000);
    } else {
      showToast(res.message, 'warning');
    }
  };

  const handleDirectApproveIncentive = () => {
    if (!savingsCalc.isCostSavingApplied) {
      showToast(`Statutory Settlement Gate Incomplete: ${savingsCalc.gateStatusMessage}`, 'warning');
      return;
    }
    const appr = industrialStore
      .getApprovals()
      .find(a => a.type === 'Cost-Saving Incentive Award' && a.projectCode === liveProject.code && a.status === 'Pending');
    if (appr) {
      const actor = currentUser?.name || 'Director';
      industrialStore.resolveApproval(
        appr.id,
        'Approved',
        `Authorized under Directorial Authority (${actor}). ₹${appr.amount.toLocaleString('en-IN')} performance award released to team.`,
        actor
      );
      setIncentiveActionMessage(`Cost-Saving Incentive award of ₹${appr.amount.toLocaleString('en-IN')} approved and disbursed.`);
      refreshData();
      setTimeout(() => setIncentiveActionMessage(null), 5000);
    } else {
      const claimRes = industrialStore.claimCostSavingIncentive(liveProject.id, currentUser?.name || liveProject.owner);
      if (!claimRes.success) {
        showToast(claimRes.message, 'warning');
        return;
      }
      const newAppr = industrialStore
        .getApprovals()
        .find(a => a.type === 'Cost-Saving Incentive Award' && a.projectCode === liveProject.code && a.status === 'Pending');
      if (newAppr) {
        const actor = currentUser?.name || 'Director';
        industrialStore.resolveApproval(
          newAppr.id,
          'Approved',
          'Direct Director authorization: 100% completed & payment-settled project cost-saving incentive released.',
          actor
        );
        setIncentiveActionMessage('Cost-Saving Incentive authorized by Director.');
        refreshData();
        setTimeout(() => setIncentiveActionMessage(null), 5000);
      }
    }
  };

  // Financial Computations
  const totalSpent = liveProject.actualCost + liveProject.committedCost;
  const remainingBudget = Math.max(0, liveProject.budgetApproved - totalSpent);
  const utilization = liveProject.budgetApproved > 0 ? Number(((totalSpent / liveProject.budgetApproved) * 100).toFixed(1)) : 0;
  const isOverBudget = utilization >= 100;
  const isWarning = utilization >= 75 && !isOverBudget;

  useEffect(() => {
    if (isBudgetBreachModalOpen) {
      const rec = Math.max(liveProject.budgetApproved + 200000, Math.ceil((totalSpent * 1.15) / 50000) * 50000);
      setDirectorNewBudgetCap(rec);
      setNonDirectorReqBudget(rec);
    }
  }, [isBudgetBreachModalOpen, liveProject.budgetApproved, totalSpent]);

  const totalPOAmount = purchaseOrders
    .filter(po => po.status !== 'Locked: Overrun')
    .reduce((sum, po) => sum + po.totalAmount, 0);
  const totalYardAllocatedCost = allocations
    .filter(al => al.status === 'Approved & Issued')
    .reduce((sum, al) => sum + (al.totalCost || al.qty * al.unitCost), 0);
  const combinedMaterialCost = totalPOAmount + totalYardAllocatedCost;
  const pendingAllocations = allocations.filter(a => a.status === 'Pending Approval');
  const pendingPurchases = standardizedPurchases.filter(sp => sp.status === 'Pending Plant Head Approval');
  const totalPendingAuthCount = pendingAllocations.length + pendingPurchases.length;
  const totalPendingPurchaseCost = pendingPurchases.reduce((sum, p) => sum + p.totalCost, 0);
  const statutoryInvoices = invoices.filter(isStatutoryTaxInvoice);
  const totalInvoicedAmount = statutoryInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const totalBalanceDue = statutoryInvoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
  const totalPaidAmount = Math.max(0, totalInvoicedAmount - totalBalanceDue);
  const lockedPOsCount = purchaseOrders.filter(po => po.status === 'Locked: Overrun').length;
  const contractPoValue = liveProject.poValue || liveProject.budgetApproved || 1020000;
  const remainingUninvoicedBalance = Math.max(0, contractPoValue - totalInvoicedAmount);

  // Stage Progression Mapping
  const projectStages: ProjectStage[] =
    liveProject.stages && liveProject.stages.length > 0
      ? liveProject.stages
      : industrialStore.getProjectStages(liveProject.id);

  const inProgressStageIdx = projectStages.findIndex(s => s.status === 'In Progress');
  const defaultSelectedIdx =
    inProgressStageIdx >= 0
      ? inProgressStageIdx
      : liveProject.status === 'Completed'
        ? Math.max(0, projectStages.length - 1)
        : 0;

  const [selectedStageIdx, setSelectedStageIdx] = useState<number>(defaultSelectedIdx);

  // Material & Purchase Handlers
  const handleCreateAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAllocItemId || allocQty <= 0) return;
    if (isOverBudget) {
      setIsAllocModalOpen(false);
      setIsBudgetBreachModalOpen(true);
      return;
    }
    const res = industrialStore.requestMaterialAllocation({
      projectCode: liveProject.code,
      itemId: selectedAllocItemId,
      qty: Number(allocQty),
      purpose: allocPurpose.trim() || `Material consumption for ${liveProject.code}`,
      requester: currentUser?.name || 'Authorized Engineer'
    });
    if (res.success) {
      showToast(`${res.message} Routed to Plant Head (${liveProject.owner}) for sign-off.`, 'success');
      setIsAllocModalOpen(false);
      setAllocPurpose('');
      refreshData();
    } else if (res.isOverBudget) {
      setIsAllocModalOpen(false);
      setIsBudgetBreachModalOpen(true);
    } else {
      showToast(res.message, 'warning');
    }
  };

  const handleCreateStandardizedPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (isOverBudget) {
      setIsPurchaseModalOpen(false);
      setIsBudgetBreachModalOpen(true);
      return;
    }
    if (!purMaterial.trim() || !purPartNo.trim() || purQty <= 0 || purRate <= 0) {
      showToast('Please provide Material, Part No., Quantity, and Rate.', 'warning');
      return;
    }
    if (!purGstNumber.trim()) {
      showToast('Please provide Vendor GST Number for statutory compliance.', 'warning');
      return;
    }
    const res = industrialStore.requestStandardizedPurchase({
      projectCode: liveProject.code,
      category: purCategory,
      material: purMaterial.trim(),
      partNo: purPartNo.trim(),
      qty: Number(purQty),
      uom: purUom,
      rate: Number(purRate),
      gstNumber: purGstNumber.trim(),
      supplierName: purSupplier.trim() || 'Industrial Supplier',
      requester: currentUser?.name || 'Authorized Engineer'
    });
    if (res.success) {
      showToast(`${res.message} Purchase authorization routed to Plant Head (${liveProject.owner}).`, 'success');
      setIsPurchaseModalOpen(false);
      setPurMaterial('');
      setPurPartNo('');
      setPurRate(350);
      setPurSupplier('');
      refreshData();
    } else if (res.isOverBudget) {
      setIsPurchaseModalOpen(false);
      setIsBudgetBreachModalOpen(true);
    } else {
      showToast(res.message, 'warning');
    }
  };

  const handleApprovePurchaseRequest = (item: StandardizedPurchaseItem) => {
    const currentSpent = liveProject.actualCost + liveProject.committedCost;
    if ((currentSpent >= liveProject.budgetApproved || currentSpent + item.totalCost > liveProject.budgetApproved) && !isDirector) {
      setIsBudgetBreachModalOpen(true);
      return;
    }
    industrialStore.resolveApproval(
      item.approvalId,
      'Approved',
      `Authorized in Project 360 hub for ${liveProject.code}. Official PO generated automatically.`,
      currentUser?.name || liveProject.owner || 'Director'
    );
    refreshData();
  };

  const handleRejectPurchaseRequest = (item: StandardizedPurchaseItem) => {
    industrialStore.resolveApproval(
      item.approvalId,
      'Rejected',
      'Rejected in Project 360 hub. Commercial scope or budget threshold not aligned.',
      currentUser?.name || liveProject.owner || 'Director'
    );
    refreshData();
  };

  const handleApproveStockAllocation = (item: MaterialAllocationRecord) => {
    const currentSpent = liveProject.actualCost + liveProject.committedCost;
    if ((currentSpent >= liveProject.budgetApproved || currentSpent + item.totalCost > liveProject.budgetApproved) && !isDirector) {
      setIsBudgetBreachModalOpen(true);
      return;
    }
    industrialStore.resolveApproval(
      item.approvalId,
      'Approved',
      'Stock allocation authorized in Project 360 hub. Materials issued from Peenya Stores.',
      currentUser?.name || liveProject.owner || 'Director'
    );
    refreshData();
  };

  const handleRejectStockAllocation = (item: MaterialAllocationRecord) => {
    industrialStore.resolveApproval(
      item.approvalId,
      'Rejected',
      'Yard allocation rejected in Project 360 hub.',
      currentUser?.name || liveProject.owner || 'Director'
    );
    refreshData();
  };

  const handleDirectorUpdateBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (directorNewBudgetCap <= 0) {
      showToast('Please enter a valid budget amount.', 'warning');
      return;
    }
    const res = industrialStore.updateProjectBudget(
      liveProject.id,
      Number(directorNewBudgetCap),
      directorBudgetRemark.trim() || 'Director budget increase authorization',
      currentUser?.name || 'Director'
    );
    if (res.success) {
      showToast(res.message, 'success');
      setIsBudgetBreachModalOpen(false);
      refreshData();
    } else {
      showToast(res.message, 'warning');
    }
  };

  const handleNonDirectorRequestBudgetIncrease = (e: React.FormEvent) => {
    e.preventDefault();
    if (nonDirectorReqBudget <= liveProject.budgetApproved) {
      showToast(`Requested budget must exceed ₹${liveProject.budgetApproved.toLocaleString('en-IN')}.`, 'warning');
      return;
    }
    if (!nonDirectorReqReason.trim()) {
      showToast('Please provide a justification reason for the Director.', 'warning');
      return;
    }
    const res = industrialStore.requestDirectorBudgetIncrease({
      projectCode: liveProject.code,
      currentBudget: liveProject.budgetApproved,
      proposedBudget: Number(nonDirectorReqBudget),
      reason: nonDirectorReqReason.trim(),
      requester: currentUser?.name || 'Authorized Engineer'
    });
    if (res.success) {
      showToast(`${res.message} Routed to Director in Approvals Hub.`, 'success');
      setIsBudgetBreachModalOpen(false);
      setNonDirectorReqReason('');
      refreshData();
    } else {
      showToast(res.message, 'warning');
    }
  };

  const handleSaveProofOfPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofModalPo || !selectedProofFile) {
      showToast('Please select or attach a proof document.', 'warning');
      return;
    }
    const proofAttachment: PurchaseProofAttachment = {
      name: selectedProofFile.name,
      size: selectedProofFile.size,
      type: selectedProofFile.type,
      dataUrl: selectedProofFile.dataUrl,
      uploadedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      uploadedBy: currentUser?.name || 'Authorized Purchaser',
      notes: proofNotes.trim() || undefined
    };
    const res = industrialStore.attachPurchaseProof(proofModalPo.id, proofAttachment);
    if (res.success) {
      showToast(res.message, 'success');
      setProofModalPo(null);
      setSelectedProofFile(null);
      setProofNotes('');
      refreshData();
    } else {
      showToast(res.message, 'warning');
    }
  };

  // Invoicing Handlers
  const handleOpenCreateInvoice = (preselectedStage?: ProjectStage) => {
    try {
      const contractVal = liveProject.poValue || liveProject.budgetApproved || 1020000;
      const billedSoFar = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
      const remainingUninvoiced = Math.max(0, contractVal - billedSoFar);

      if (preselectedStage) {
        setInvoicingMode('milestone');
        setInvStageId(preselectedStage.id);
        const stageIndex = projectStages.findIndex(s => s.id === preselectedStage.id);
        const stageNum = preselectedStage.order || (stageIndex >= 0 ? stageIndex + 1 : 1);
        setInvMilestoneTitle(`Milestone Stage 0${stageNum}: ${preselectedStage.title || 'Execution'}`);
        setInvBaseAmount(
          preselectedStage.budgetAllocated && preselectedStage.budgetAllocated > 0
            ? preselectedStage.budgetAllocated
            : Math.round(contractVal / Math.max(1, projectStages.length))
        );
      } else {
        const unbilledStage = (projectStages || []).find(st => {
          if (!st || !st.title) return false;
          const stTitle = st.title.toLowerCase();
          return !invoices.some(inv => {
            const invTitle = (inv.milestoneTitle || '').toLowerCase();
            return invTitle.includes(stTitle) || stTitle.includes(invTitle);
          });
        });

        if (unbilledStage) {
          setInvoicingMode('milestone');
          setInvStageId(unbilledStage.id);
          const stageIndex = projectStages.findIndex(s => s.id === unbilledStage.id);
          const stageNum = unbilledStage.order || (stageIndex >= 0 ? stageIndex + 1 : 1);
          setInvMilestoneTitle(`Milestone Stage 0${stageNum}: ${unbilledStage.title || 'Engineering Execution'}`);
          setInvBaseAmount(
            unbilledStage.budgetAllocated && unbilledStage.budgetAllocated > 0
              ? unbilledStage.budgetAllocated
              : Math.round(contractVal / Math.max(1, projectStages.length))
          );
        } else {
          setInvoicingMode('remaining');
          setInvStageId('');
          setInvMilestoneTitle('Final Commercial Settlement & Retention Release');
          setInvBaseAmount(remainingUninvoiced > 0 ? remainingUninvoiced : Math.round(contractVal * 0.1));
        }
      }

      const d = new Date();
      d.setDate(d.getDate() + 30);
      setInvDueDate(d.toISOString().split('T')[0]);
      setInvTaxRate(18);
      setIsCreateInvoiceModalOpen(true);
    } catch {
      setInvoicingMode('milestone');
      setInvMilestoneTitle('Milestone Execution Tax Invoice');
      setInvBaseAmount(250000);
      setIsCreateInvoiceModalOpen(true);
    }
  };

  const handleGenerateCustomerInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invMilestoneTitle.trim() || invBaseAmount <= 0) {
      showToast('Please enter a valid milestone title and taxable amount.', 'warning');
      return;
    }
    const issueDate = new Date().toISOString().split('T')[0];
    const hsn = liveProject.vertical === 'Civil Construction' ? '995413' : '998717';
    const res = industrialStore.createCustomerInvoice({
      projectIdOrCode: liveProject.id,
      invoiceType: 'Tax Invoice',
      milestoneTitle: invMilestoneTitle.trim(),
      lineItems: [
        {
          description: invMilestoneTitle.trim(),
          hsnSac: hsn,
          uom: 'Job',
          qty: 1,
          rate: invBaseAmount,
          discountPercent: 0,
          taxRate: invTaxRate
        }
      ],
      issueDate,
      dueDate: invDueDate || issueDate
    });
    if (!res.success || !res.invoice) {
      showToast(res.message || 'Could not generate customer invoice.', 'error');
      return;
    }
    refreshData();
    setIsCreateInvoiceModalOpen(false);
    setCopiedInvoiceToast(`Invoice ${res.invoice.invoiceNumber} generated.`);
    setTimeout(() => setCopiedInvoiceToast(null), 4000);
  };

  const handleShareWhatsApp = (inv: CustomerInvoice) => {
    const cgst = inv.taxAmount / 2;
    const sgst = inv.taxAmount / 2;
    const text = `*TAX INVOICE - LIGENT MACHINES PVT. LTD.*\n*Invoice No:* ${inv.invoiceNumber}\n*Date:* ${inv.issueDate}\n*Customer:* ${inv.customerName}\n*Project:* ${liveProject.name} (${liveProject.code})\n*Milestone:* ${inv.milestoneTitle}\n• Taxable Base: ₹${inv.amount.toLocaleString('en-IN')}\n• CGST (9%): ₹${cgst.toLocaleString('en-IN')}\n• SGST (9%): ₹${sgst.toLocaleString('en-IN')}\n*TOTAL:* ₹${inv.totalAmount.toLocaleString('en-IN')}\n*Due Date:* ${inv.dueDate}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyWhatsAppText = (inv: CustomerInvoice) => {
    const text = `TAX INVOICE - LIGENT MACHINES PVT. LTD.\nInvoice No: ${inv.invoiceNumber}\nCustomer: ${inv.customerName}\nProject: ${liveProject.name} (${liveProject.code})\nMilestone: ${inv.milestoneTitle}\nTaxable Base: ₹${inv.amount.toLocaleString('en-IN')}\nTotal GST: ₹${inv.taxAmount.toLocaleString('en-IN')}\nTotal Amount: ₹${inv.totalAmount.toLocaleString('en-IN')}\nDue Date: ${inv.dueDate}`;
    navigator.clipboard.writeText(text);
    setCopiedInvoiceToast(`Copied summary for ${inv.invoiceNumber}`);
    setTimeout(() => setCopiedInvoiceToast(null), 3000);
  };

  const handleShareEmail = (inv: CustomerInvoice) => {
    setEmailShareModalInvoice(inv);
    setEmailRecipientInput(`accounts@${inv.customerName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`);
  };

  const handleSendEmailClient = (inv: CustomerInvoice) => {
    const subject = `Tax Invoice: ${inv.invoiceNumber} - ${inv.customerName} [${liveProject.code}]`;
    const body = `Dear ${inv.customerName} Finance Team,\n\nInvoice: ${inv.invoiceNumber}\nMilestone: ${inv.milestoneTitle}\nTotal Payable: ₹${inv.totalAmount.toLocaleString('en-IN')}\nDue Date: ${inv.dueDate}\n\nRegards,\nLigent Machines Pvt. Ltd.`;
    const recipient = emailRecipientInput.trim() || `accounts@${inv.customerName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
    window.location.href = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setEmailShareModalInvoice(null);
    setCopiedInvoiceToast(`Opening email draft for ${inv.invoiceNumber}...`);
    setTimeout(() => setCopiedInvoiceToast(null), 3500);
  };

  const handleDownloadInvoice = (inv: CustomerInvoice) => {
    setPrintInvoiceTarget(inv);
    setCopiedInvoiceToast(`Opened branded invoice ${inv.invoiceNumber} — click "Download File" or "Print / Save PDF".`);
    setTimeout(() => setCopiedInvoiceToast(null), 3500);
  };

  // Stage & Task Management State
  const [isAddStageModalOpen, setIsAddStageModalOpen] = useState(false);
  const [newStageTitle, setNewStageTitle] = useState('');
  const [newStageDesc, setNewStageDesc] = useState('');
  const [newStageBudget, setNewStageBudget] = useState<number>(200000);

  const [isEditStageModalOpen, setIsEditStageModalOpen] = useState(false);
  const [editStageId, setEditStageId] = useState('');
  const [editStageTitle, setEditStageTitle] = useState('');
  const [editStageDesc, setEditStageDesc] = useState('');
  const [editStageBudget, setEditStageBudget] = useState<number>(0);
  const [editStageStatus, setEditStageStatus] = useState<'Pending' | 'In Progress' | 'Completed'>('Pending');

  const [isVerticalSOPModalOpen, setIsVerticalSOPModalOpen] = useState(false);
  const [selectedSOPVertical, setSelectedSOPVertical] = useState<BusinessVertical>(liveProject.vertical || 'Civil Construction');
  const [verticalTemplates, setVerticalTemplates] = useState<VerticalStageTemplateDef[]>([]);
  const [tmplStageTitle, setTmplStageTitle] = useState('');
  const [tmplStageDesc, setTmplStageDesc] = useState('');
  const [tmplStageWeight, setTmplStageWeight] = useState<number>(20);
  const [isAddingTemplateStage, setIsAddingTemplateStage] = useState(false);

  const [isEditingCurrentStageBudget, setIsEditingCurrentStageBudget] = useState(false);
  const [tempStageBudget, setTempStageBudget] = useState<number>(0);

  const [isBudgetManagerOpen, setIsBudgetManagerOpen] = useState(false);
  const [managerBudgetMode, setManagerBudgetMode] = useState<'Whole Project' | 'Stage-Wise'>(liveProject.budgetingMode || 'Stage-Wise');
  const [managerTotalBudget, setManagerTotalBudget] = useState<number>(liveProject.budgetApproved || 3800000);
  const [managerStageBudgets, setManagerStageBudgets] = useState<{ id: string; title: string; budget: number }[]>([]);

  const handleSmartDistributeSOP = () => {
    if (managerStageBudgets.length === 0 || managerTotalBudget <= 0) return;
    const n = managerStageBudgets.length;
    const weights =
      n === 2 ? [55, 45] : n === 3 ? [40, 40, 20] : n === 4 ? [25, 35, 25, 15] : n === 5 ? [20, 35, 25, 10, 10] : Array(n).fill(100 / n);
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let running = 0;
    setManagerStageBudgets(
      managerStageBudgets.map((st, idx) => {
        if (idx === n - 1) return { ...st, budget: Math.max(0, managerTotalBudget - running) };
        const raw = Math.round((managerTotalBudget * (weights[idx] / totalWeight)) / 10000) * 10000;
        running += raw;
        return { ...st, budget: raw };
      })
    );
  };

  const handleEqualSplit = () => {
    if (managerStageBudgets.length === 0 || managerTotalBudget <= 0) return;
    const n = managerStageBudgets.length;
    const baseShare = Math.round(managerTotalBudget / n / 10000) * 10000;
    let running = 0;
    setManagerStageBudgets(
      managerStageBudgets.map((st, idx) => {
        if (idx === n - 1) return { ...st, budget: Math.max(0, managerTotalBudget - running) };
        running += baseShare;
        return { ...st, budget: baseShare };
      })
    );
  };

  const handleOpenBudgetManager = () => {
    setManagerBudgetMode(liveProject.budgetingMode || 'Whole Project');
    const totBudget = liveProject.budgetApproved || 3800000;
    setManagerTotalBudget(totBudget);
    const hasAnyAlloc = projectStages.some(s => (s.budgetAllocated || 0) > 0);
    if (!hasAnyAlloc && projectStages.length > 0) {
      const n = projectStages.length;
      const weights =
        n === 2 ? [55, 45] : n === 3 ? [40, 40, 20] : n === 4 ? [25, 35, 25, 15] : n === 5 ? [20, 35, 25, 10, 10] : Array(n).fill(100 / n);
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      let running = 0;
      setManagerStageBudgets(
        projectStages.map((s, idx) => {
          if (idx === n - 1) return { id: s.id, title: s.title, budget: Math.max(0, totBudget - running) };
          const b = Math.round((totBudget * (weights[idx] / totalWeight)) / 10000) * 10000;
          running += b;
          return { id: s.id, title: s.title, budget: b };
        })
      );
    } else {
      setManagerStageBudgets(projectStages.map(s => ({ id: s.id, title: s.title, budget: s.budgetAllocated || 0 })));
    }
    setIsBudgetManagerOpen(true);
  };

  const handleSaveBudgetManager = (e: React.FormEvent) => {
    e.preventDefault();
    industrialStore.setProjectBudgetingMode(liveProject.id, managerBudgetMode, Number(managerTotalBudget), currentUser?.name);
    if (managerBudgetMode === 'Stage-Wise' && managerStageBudgets.length > 0) {
      industrialStore.reallocateStageBudgets(
        liveProject.id,
        managerStageBudgets.map(s => ({ stageId: s.id, budgetAllocated: Number(s.budget) }))
      );
    }
    refreshData();
    setIsBudgetManagerOpen(false);
  };

  const handleNormalizeManagerBudgets = () => {
    if (managerStageBudgets.length === 0) return;
    const currentSum = managerStageBudgets.reduce((sum, s) => sum + s.budget, 0);
    if (currentSum === 0) {
      const even = Math.round(managerTotalBudget / managerStageBudgets.length);
      setManagerStageBudgets(
        managerStageBudgets.map((s, idx) => ({
          ...s,
          budget: idx === managerStageBudgets.length - 1 ? managerTotalBudget - even * (managerStageBudgets.length - 1) : even
        }))
      );
    } else {
      const ratio = managerTotalBudget / currentSum;
      let running = 0;
      setManagerStageBudgets(
        managerStageBudgets.map((s, idx) => {
          if (idx === managerStageBudgets.length - 1) return { ...s, budget: Math.max(0, managerTotalBudget - running) };
          const scaled = Math.round((s.budget * ratio) / 10000) * 10000;
          running += scaled;
          return { ...s, budget: scaled };
        })
      );
    }
  };

  // Task State
  const [taskAssigneeFilter, setTaskAssigneeFilter] = useState<'all' | 'me' | string>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskGroup, setNewTaskGroup] = useState('');
  const [newTaskCustomGroup, setNewTaskCustomGroup] = useState('');
  const [isCreatingNewGroup, setIsCreatingNewGroup] = useState(false);
  const [newTaskAssignees, setNewTaskAssignees] = useState<string[]>([
    liveProject.teamMembers[0] || liveProject.owner || 'Project Lead'
  ]);
  const [newTaskStartDate, setNewTaskStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newTaskDueDate, setNewTaskDueDate] = useState(new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().split('T')[0]);
  const [newTaskProofRequired, setNewTaskProofRequired] = useState(false);

  const [taskForProofModal, setTaskForProofModal] = useState<{ stageId: string; task: ProjectStageTask } | null>(null);
  const [proofFileName, setProofFileName] = useState('');
  const [proofFileType, setProofFileType] = useState<'image' | 'document' | 'report'>('report');
  const [proofAutoSignOff, setProofAutoSignOff] = useState(true);
  const [viewingProofAttachment, setViewingProofAttachment] = useState<{ task: ProjectStageTask; attachment: TaskProofAttachment } | null>(null);
  const [activeAssigneeDropdownTaskId, setActiveAssigneeDropdownTaskId] = useState<string | null>(null);
  const [directorialNotificationAlert, setDirectorialNotificationAlert] = useState<{ title: string; message: string; stageTitle: string } | null>(null);

  useEffect(() => {
    if (selectedStageIdx >= projectStages.length) {
      setSelectedStageIdx(Math.max(0, projectStages.length - 1));
    }
  }, [projectStages.length, selectedStageIdx]);

  const currentSelectedStage = projectStages[selectedStageIdx] || projectStages[0];

  const handleToggleTask = (stageId: string, taskId: string) => {
    const stage = projectStages.find(s => s.id === stageId);
    const task = stage?.tasks.find(t => t.id === taskId);
    if (!task) return;
    if (!task.completed && task.proofRequired && (!task.proofAttachments || task.proofAttachments.length === 0)) {
      setTaskForProofModal({ stageId, task });
      setProofFileName(`${task.title.split(' ')[0]}_Inspection_Report.pdf`);
      setProofFileType('report');
      setProofAutoSignOff(true);
      return;
    }
    const res = industrialStore.toggleStageTask(liveProject.id, stageId, taskId, currentUser?.name);
    refreshData();
    if (!res.success && res.requiresProof) {
      setTaskForProofModal({ stageId, task });
      setProofFileName(`${task.title.split(' ')[0]}_Inspection_Report.pdf`);
      setProofFileType('report');
      setProofAutoSignOff(true);
      return;
    }
    if (res.stageCompleted) {
      setDirectorialNotificationAlert({
        title: 'Directorial Notification Dispatched',
        message: `Stage "${stage?.title || 'Milestone'}" reached 100% completion. Executive notification sent to Managing Director.`,
        stageTitle: stage?.title || 'Milestone'
      });
      setTimeout(() => setDirectorialNotificationAlert(null), 7000);
    }
  };

  const handleDeleteTask = (stageId: string, taskId: string) => {
    industrialStore.deleteStageTask(liveProject.id, stageId, taskId);
    refreshData();
  };

  const handleAddNewTask = (e: React.FormEvent, stageId: string) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const finalGroup =
      isCreatingNewGroup && newTaskCustomGroup.trim() ? newTaskCustomGroup.trim() : newTaskGroup.trim() || 'General Tasks';
    const assignees = newTaskAssignees.length > 0 ? newTaskAssignees : [liveProject.teamMembers[0] || liveProject.owner || 'Project Lead'];
    industrialStore.addStageTask(liveProject.id, stageId, {
      title: newTaskTitle.trim(),
      group: finalGroup,
      assignedTo: assignees[0],
      assignees,
      startDate: newTaskStartDate,
      dueDate: newTaskDueDate,
      proofRequired: newTaskProofRequired
    });
    setNewTaskTitle('');
    setIsCreatingNewGroup(false);
    setNewTaskCustomGroup('');
    setNewTaskProofRequired(false);
    refreshData();
  };

  const handleToggleAssigneeOnTask = (stageId: string, taskId: string, member: string) => {
    const stage = projectStages.find(s => s.id === stageId);
    const task = stage?.tasks.find(t => t.id === taskId);
    if (!task) return;
    const currentAssignees = task.assignees && task.assignees.length > 0 ? [...task.assignees] : [task.assignedTo || member];
    let nextAssignees: string[];
    if (currentAssignees.includes(member)) {
      if (currentAssignees.length === 1) {
        showToast('Each task must have at least one specialist assigned.', 'warning');
        return;
      }
      nextAssignees = currentAssignees.filter(m => m !== member);
    } else {
      nextAssignees = [...currentAssignees, member];
    }
    industrialStore.updateStageTask(liveProject.id, stageId, taskId, { assignees: nextAssignees, assignedTo: nextAssignees[0] });
    refreshData();
  };

  const handleSaveProofModal = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = proofFileName.trim() || taskProofAttachedFile?.name;
    if (!taskForProofModal || !finalName) return;
    const res = industrialStore.addStageTaskProof(liveProject.id, taskForProofModal.stageId, taskForProofModal.task.id, {
      name: finalName,
      type: proofFileType,
      uploadedBy: currentUser?.name || liveProject.owner,
      alsoSignOff: proofAutoSignOff,
      size: taskProofAttachedFile?.size,
      fileData: taskProofAttachedFile?.dataUrl
    });
    if (res.success) {
      setTaskForProofModal(null);
      setProofFileName('');
      setTaskProofAttachedFile(null);
      refreshData();
    }
  };

  const handleCreateStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageTitle.trim()) return;
    const res = industrialStore.addProjectStage(
      liveProject.id,
      newStageTitle.trim(),
      newStageDesc.trim() || undefined,
      Number(newStageBudget) || undefined
    );
    if (res.success) {
      setIsAddStageModalOpen(false);
      setNewStageTitle('');
      setNewStageDesc('');
      setNewStageBudget(200000);
      refreshData();
      const updatedStages = industrialStore.getProjectStages(liveProject.id);
      setSelectedStageIdx(Math.max(0, updatedStages.length - 1));
    }
  };

  const handleOpenEditStage = (stage: ProjectStage) => {
    setEditStageId(stage.id);
    setEditStageTitle(stage.title);
    setEditStageDesc(stage.description || '');
    setEditStageBudget(stage.budgetAllocated || 0);
    setEditStageStatus(stage.status || 'Pending');
    setIsEditStageModalOpen(true);
  };

  const handleSaveEditStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStageTitle.trim() || !editStageId) return;
    const res = industrialStore.updateProjectStage(liveProject.id, editStageId, {
      title: editStageTitle.trim(),
      description: editStageDesc.trim() || undefined,
      budgetAllocated: Number(editStageBudget) || 0,
      status: editStageStatus
    });
    if (res.success) {
      setIsEditStageModalOpen(false);
      refreshData();
    }
  };

  const handleMoveStage = (stageId: string, direction: 'up' | 'down') => {
    const res = industrialStore.reorderProjectStages(liveProject.id, stageId, direction);
    if (res.success) {
      refreshData();
      const updated = industrialStore.getProjectStages(liveProject.id);
      const newIdx = updated.findIndex(s => s.id === stageId);
      if (newIdx !== -1) setSelectedStageIdx(newIdx);
    }
  };

  const handleOpenVerticalSOPModal = () => {
    const curVertical = liveProject.vertical || 'Civil Construction';
    setSelectedSOPVertical(curVertical);
    setVerticalTemplates((industrialStore.getVerticalStageTemplates(curVertical) as VerticalStageTemplateDef[]) || []);
    setIsAddingTemplateStage(false);
    setIsVerticalSOPModalOpen(true);
  };

  const handleSelectSOPVerticalTab = (vert: BusinessVertical) => {
    setSelectedSOPVertical(vert);
    setVerticalTemplates((industrialStore.getVerticalStageTemplates(vert) as VerticalStageTemplateDef[]) || []);
    setIsAddingTemplateStage(false);
  };

  const handleSaveVerticalTemplate = () => {
    industrialStore.saveVerticalStageTemplates(selectedSOPVertical, verticalTemplates);
    showToast(`Default stages for "${selectedSOPVertical}" saved as company standard.`, 'success');
  };

  const handleResetVerticalTemplate = async () => {
    const ok = await confirmAction({
      title: 'Reset SOP Template',
      message: `Reset "${selectedSOPVertical}" default stages to factory SOP baseline?`,
      confirmLabel: 'Reset Baseline',
      tone: 'danger'
    });
    if (ok) {
      industrialStore.resetVerticalStageTemplates(selectedSOPVertical);
      setVerticalTemplates((industrialStore.getVerticalStageTemplates(selectedSOPVertical) as VerticalStageTemplateDef[]) || []);
      showToast(`"${selectedSOPVertical}" reset to factory baseline.`, 'info');
    }
  };

  const handleApplyTemplateToCurrentProject = async () => {
    const ok = await confirmAction({
      title: `Apply ${selectedSOPVertical} SOP Template`,
      message: `Apply ${verticalTemplates.length} standard stages to project ${liveProject.code}?`,
      confirmLabel: 'Apply Blueprint',
      tone: 'primary'
    });
    if (ok) {
      industrialStore.saveVerticalStageTemplates(selectedSOPVertical, verticalTemplates);
      industrialStore.applyVerticalTemplateToProject(liveProject.id, selectedSOPVertical);
      refreshData();
      setIsVerticalSOPModalOpen(false);
      setSelectedStageIdx(0);
      showToast(`Applied "${selectedSOPVertical}" SOP template to ${liveProject.code}.`, 'success');
    }
  };

  const handleAddStageToTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmplStageTitle.trim()) return;
    setVerticalTemplates(prev => [
      ...prev,
      {
        id: `tmpl-custom-${Date.now()}`,
        title: tmplStageTitle.trim(),
        description: tmplStageDesc.trim(),
        budgetWeight: Number(tmplStageWeight) || 15,
        taskGroups: ['Execution & Quality'],
        tasks: [{ title: `${tmplStageTitle.trim()} execution & verification`, group: 'Execution & Quality', assigneeRole: 'Quality Inspector' }]
      }
    ]);
    setTmplStageTitle('');
    setTmplStageDesc('');
    setTmplStageWeight(15);
    setIsAddingTemplateStage(false);
  };

  const handleDeleteStageFromTemplate = (tmplId: string) => {
    if (verticalTemplates.length <= 1) {
      showToast('A vertical template must have at least one stage.', 'warning');
      return;
    }
    setVerticalTemplates(prev => prev.filter(t => t.id !== tmplId));
  };

  const handleDeleteStage = async (stageId: string, stageTitle: string) => {
    if (projectStages.length <= 1) {
      showToast('Projects must maintain at least one stage.', 'warning');
      return;
    }
    const ok = await confirmAction({
      title: `Remove Stage "${stageTitle}"?`,
      message: 'This removes the stage and all its associated tasks from the execution ledger.',
      confirmLabel: 'Remove Stage',
      tone: 'danger'
    });
    if (ok) {
      industrialStore.deleteProjectStage(liveProject.id, stageId);
      refreshData();
      setSelectedStageIdx(prev => Math.max(0, prev - 1));
      showToast(`Stage "${stageTitle}" removed.`, 'info');
    }
  };

  const handleAdvanceMilestoneClick = async () => {
    const activeStage = projectStages.find(s => s.status === 'In Progress') || projectStages[selectedStageIdx];
    const stageBudget = activeStage?.budgetAllocated || 0;
    const stageSpent = (activeStage?.actualCost || 0) + (activeStage?.committedCost || 0);
    if (liveProject.budgetingMode === 'Stage-Wise' && stageBudget > 0 && stageSpent > stageBudget) {
      const overrunAmt = stageSpent - stageBudget;
      const proceed = await confirmAction({
        title: 'Stage Budget Overrun Audit Check',
        message: `Stage "${activeStage?.title}" exceeded its budget by ₹${(overrunAmt / 100000).toFixed(2)}L. Sign off and advance?`,
        confirmLabel: 'Sign Off & Advance',
        tone: 'danger'
      });
      if (!proceed) return;
    }
    const res = industrialStore.advanceProjectStage(liveProject.id, currentUser?.name, isDirector);
    refreshData();
    if (!res.success) {
      showToast(res.message, 'warning');
      return;
    }
    setDirectorialNotificationAlert({
      title: 'Milestone Signed Off & Director Notified',
      message: `Stage "${activeStage?.title || 'Milestone'}" signed off. Project progress is now ${res.progress}%. Next: "${res.newMilestone}".`,
      stageTitle: activeStage?.title || 'Milestone'
    });
    setTimeout(() => setDirectorialNotificationAlert(null), 7000);
    if (onAdvanceMilestone) {
      const refreshed = industrialStore.getProjects().find(p => p.id === liveProject.id) || liveProject;
      onAdvanceMilestone(refreshed);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim() && !attachedNoteFile) return;
    industrialStore.addProjectNote({
      projectId: project.id,
      projectCode: project.code,
      author: currentUser?.name || liveProject.owner || 'Project Lead',
      authorRole: currentUser?.role || 'Director',
      category: noteCategory,
      content: noteContent.trim() || `Attached file: ${attachedNoteFile?.name}`,
      attachmentName: attachedNoteFile ? attachedNoteFile.name : undefined,
      attachmentSize: attachedNoteFile?.size,
      attachmentType: attachedNoteFile?.type,
      attachmentData: attachedNoteFile?.dataUrl
    });
    setNoteContent('');
    setNoteAttachment('');
    setAttachedNoteFile(null);
    refreshData();
  };

  const handleAddDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = docTitle.trim() || attachedVaultFile?.name;
    if (!finalTitle) return;
    industrialStore.addVaultDoc({
      projectCode: project.code,
      title: finalTitle,
      category: docCategory,
      revision: docRevision.trim() || 'Rev A',
      uploadedBy: currentUser?.name || 'Engineering Team',
      fileSize: attachedVaultFile?.size || docFileSize,
      fileData: attachedVaultFile?.dataUrl,
      fileType: attachedVaultFile?.type
    });
    setDocTitle('');
    setAttachedVaultFile(null);
    setIsUploadingDoc(false);
    refreshData();
  };

  const handleSaveBlocker = (newBlocker: string | undefined) => {
    industrialStore.updateProjectBlocker(project.id, newBlocker);
    setIsEditingBlocker(false);
    refreshData();
  };

  const handleDownloadDoc = (doc: EngineeringDocument) => {
    if (doc.fileData) {
      const a = document.createElement('a');
      a.href = doc.fileData;
      a.download = `${doc.docCode}_${doc.title.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    const blob = new Blob(
      [
        `Ligent Machines Engineering Document Vault\nTitle: ${doc.title}\nCode: ${doc.docCode}\nProject: ${doc.projectCode}\nCategory: ${doc.category}\nRevision: ${doc.revision}\nDate: ${doc.date}\n`
      ],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.docCode}_${doc.title.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Accessible Role-Scoped Tabs (<= 6 clean tabs, zero clutter)
  const currentRole = industrialStore.getCurrentRole();
  const rolePolicy = getRolePolicy(currentRole);

  const normalizedTab: ModalTabId =
    activeTab === 'stock' || activeTab === 'procurement' || activeTab === 'iprs'
      ? 'materials'
      : activeTab === 'checklist' || activeTab === 'planning'
        ? 'work'
        : activeTab === 'notes' || activeTab === 'documents'
          ? 'files'
          : activeTab;

  const tabRefs = useRef<Record<ModalTabId, HTMLButtonElement | null>>({
    overview: null,
    work: null,
    materials: null,
    files: null,
    incentive: null,
    billing: null
  });

  const checklistItems = industrialStore.getProjectChecklist(liveProject.id);
  const projectIprsCount = industrialStore.getProjectIprs(liveProject.id).length;

  const allTabs: { id: ModalTabId; label: string; icon: React.ReactNode; count?: number; bonusText?: string; visible: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: <Building2 size={13} aria-hidden="true" />, visible: true },
    {
      id: 'work',
      label: currentRole === 'Shop Supervisor' ? 'Tasks & Checklist' : 'Tasks & Plan',
      icon: <ClipboardCheck size={13} aria-hidden="true" />,
      count: checklistItems.length + (liveProject.planTasks || []).length,
      visible: currentRole !== 'Finance Lead' && currentRole !== 'Storekeeper' && currentRole !== 'Procurement Officer'
    },
    {
      id: 'materials',
      label: 'Materials & Requests',
      icon: <Boxes size={13} aria-hidden="true" />,
      count: purchaseOrders.length + stockMovements.length + projectIprsCount,
      visible: true
    },
    {
      id: 'files',
      label: 'Photos & Files',
      icon: <Paperclip size={13} aria-hidden="true" />,
      count: notes.length + documents.length,
      visible: currentRole !== 'Finance Lead'
    },
    {
      id: 'incentive',
      label: 'Team Bonus',
      icon: <Award size={13} aria-hidden="true" />,
      bonusText: savingsCalc.isCostSavingApplied ? `+₹${(savingsCalc.savingsAchieved / 1000).toFixed(0)}k` : undefined,
      visible: rolePolicy.capabilities.canShowCostSavingGainsharing
    },
    {
      id: 'billing',
      label: 'Bills & Payments',
      icon: <Receipt size={13} aria-hidden="true" />,
      count: invoices.length,
      visible: rolePolicy.capabilities.canManageFinance || rolePolicy.capabilities.canViewFinancialMargins
    }
  ];

  const tabs = allTabs.filter(t => t.visible);

  const selectTab = (id: ModalTabId) => {
    setActiveTab(id);
    tabRefs.current[id]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    else return;
    e.preventDefault();
    const nextTab = tabs[nextIdx];
    selectTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const hasLegacyChildModal = isSiteExpenseOpen || !!viewingFilePreview || !!printInvoiceTarget;
  const hasAnyNestedModal =
    hasLegacyChildModal ||
    isAllocModalOpen ||
    isPurchaseModalOpen ||
    isAddStageModalOpen ||
    isEditStageModalOpen ||
    isVerticalSOPModalOpen ||
    !!taskForProofModal ||
    !!viewingProofAttachment ||
    isBudgetManagerOpen ||
    isBudgetBreachModalOpen ||
    !!proofModalPo ||
    isCreateInvoiceModalOpen ||
    !!emailShareModalInvoice ||
    !!dailyProgressTask ||
    isClosureReportOpen;

  return (
    <NativeModalDialog
      open={true}
      onClose={onClose}
      ariaLabelledBy="pdm-modal-title"
      className="pdm-dialog"
      blockEscapeClose={hasAnyNestedModal}
      closeOnBackdropClick={!hasAnyNestedModal}
    >
      {/* 1. Clean Porcelain Header */}
      <header className="pdm-header">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="pdm-header-meta">
            <span className="pdm-code-chip">{liveProject.code}</span>
            <span className="pdm-vertical-chip">{liveProject.vertical}</span>
            <span
              className={`status-pill ${
                liveProject.status === 'Completed'
                  ? 'completed'
                  : liveProject.status === 'At Risk'
                    ? 'alert'
                    : 'warning'
              }`}
            >
              {liveProject.status}
            </span>
          </div>

          <h1 id="pdm-modal-title" className="pdm-title">
            {liveProject.name}
          </h1>

          <div className="pdm-subtitle">
            <span>
              Client: <strong>{liveProject.customerName}</strong>
            </span>
            <span className="pdm-subtitle-sep" aria-hidden="true" />
            <span>
              Order: <strong>{liveProject.poNumber}</strong>
            </span>
            <span className="pdm-subtitle-sep" aria-hidden="true" />
            <span>
              Lead: <strong>{liveProject.owner}</strong>
            </span>
          </div>
        </div>

        <div className="pdm-close-group">
          {(isDirector || currentRole === 'Project Manager' || currentRole === 'Finance Lead') && (
            <button
              type="button"
              className="btn-secondary pdm-btn-compact"
              onClick={() => setIsClosureReportOpen(true)}
              style={
                liveProject.status === 'Closed'
                  ? { borderColor: '#a7f3d0', background: '#ecfdf5', color: '#065f46' }
                  : undefined
              }
              title="View Project Closure Report & Formally Close Project"
            >
              {liveProject.status === 'Closed' ? (
                <CheckCircle2 size={13} color="#059669" aria-hidden="true" />
              ) : (
                <FileCheck2 size={13} color="#c2410c" aria-hidden="true" />
              )}
              <span>{liveProject.status === 'Closed' ? 'Closure Report' : 'Closure & Report'}</span>
            </button>
          )}
          <kbd className="pdm-kbd" aria-hidden="true">ESC</kbd>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close project details"
            title="Close window (Esc)"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 2. Single-Row Accessible Tablist */}
      <nav className="pdm-tabbar" aria-label="Project sections">
        <div
          className="pdm-tablist"
          role="tablist"
          aria-label="Project details"
          {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
        >
          {tabs.map((tab, idx) => {
            const isSelected = normalizedTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={el => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`pdm-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className="pdm-tab"
                onClick={() => selectTab(tab.id)}
                onKeyDown={e => handleTabKeyDown(e, idx)}
                {...(isSelected ? ({ focusgroupstart: '' } as Record<string, string>) : {})}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.bonusText && <span className="pdm-tab-bonus-badge">{tab.bonusText}</span>}
                {typeof tab.count === 'number' && <span className="pdm-tab-count">{tab.count}</span>}
              </button>
            );
          })}
        </div>
      </nav>

      {/* 3. Tab Panel Body */}
      <div
        className="pdm-body"
        role="tabpanel"
        id="pdm-tabpanel"
        aria-labelledby={`pdm-tab-${normalizedTab}`}
      >
        {normalizedTab === 'overview' && (
          <OverviewTab
            liveProject={liveProject}
            currentUser={currentUser}
            projectStages={projectStages}
            selectedStageIdx={selectedStageIdx}
            setSelectedStageIdx={setSelectedStageIdx}
            totalSpent={totalSpent}
            remainingBudget={remainingBudget}
            utilization={utilization}
            isOverBudget={isOverBudget}
            isWarning={isWarning}
            savingsCalc={savingsCalc}
            purchaseOrders={purchaseOrders}
            expenses={expenses}
            isEditingBlocker={isEditingBlocker}
            setIsEditingBlocker={setIsEditingBlocker}
            blockerText={blockerText}
            setBlockerText={setBlockerText}
            onSaveBlocker={handleSaveBlocker}
            onOpenBudgetManager={handleOpenBudgetManager}
            onOpenIncentiveTab={() => selectTab('incentive')}
            onOpenVerticalSOPModal={handleOpenVerticalSOPModal}
            onOpenAddStageModal={() => setIsAddStageModalOpen(true)}
            onOpenEditStageModal={handleOpenEditStage}
            onAdvanceMilestone={handleAdvanceMilestoneClick}
            onMoveStage={handleMoveStage}
            onDeleteStage={handleDeleteStage}
            onOpenSiteExpense={() => setIsSiteExpenseOpen(true)}
            onUpdateStageBudget={(stageId, nextBudget) => {
              industrialStore.updateStageBudget(liveProject.id, stageId, nextBudget);
              refreshData();
            }}
            isEditingCurrentStageBudget={isEditingCurrentStageBudget}
            setIsEditingCurrentStageBudget={setIsEditingCurrentStageBudget}
            tempStageBudget={tempStageBudget}
            setTempStageBudget={setTempStageBudget}
            taskAssigneeFilter={taskAssigneeFilter}
            setTaskAssigneeFilter={setTaskAssigneeFilter}
            activeAssigneeDropdownTaskId={activeAssigneeDropdownTaskId}
            setActiveAssigneeDropdownTaskId={setActiveAssigneeDropdownTaskId}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onToggleAssigneeOnTask={handleToggleAssigneeOnTask}
            onOpenProofModal={(stageId, task) => {
              setTaskForProofModal({ stageId, task });
              setProofFileName(`${task.title.split(' ')[0]}_Inspection_Report.pdf`);
              setProofFileType('report');
              setProofAutoSignOff(!task.completed);
            }}
            onViewProofAttachment={(task, attachment) => setViewingProofAttachment({ task, attachment })}
            newTaskTitle={newTaskTitle}
            setNewTaskTitle={setNewTaskTitle}
            newTaskGroup={newTaskGroup}
            setNewTaskGroup={setNewTaskGroup}
            newTaskCustomGroup={newTaskCustomGroup}
            setNewTaskCustomGroup={setNewTaskCustomGroup}
            isCreatingNewGroup={isCreatingNewGroup}
            setIsCreatingNewGroup={setIsCreatingNewGroup}
            newTaskAssignees={newTaskAssignees}
            setNewTaskAssignees={setNewTaskAssignees}
            newTaskStartDate={newTaskStartDate}
            setNewTaskStartDate={setNewTaskStartDate}
            newTaskDueDate={newTaskDueDate}
            setNewTaskDueDate={setNewTaskDueDate}
            newTaskProofRequired={newTaskProofRequired}
            setNewTaskProofRequired={setNewTaskProofRequired}
            onAddNewTask={handleAddNewTask}
            directorialNotificationAlert={directorialNotificationAlert}
            onDismissDirectorialAlert={() => setDirectorialNotificationAlert(null)}
          />
        )}

        {normalizedTab === 'incentive' && (
          <IncentiveTab
            liveProject={liveProject}
            isDirector={isDirector}
            savingsCalc={savingsCalc}
            stageAnalytics={stageAnalytics}
            isConfigDrawerOpen={isConfigDrawerOpen}
            setIsConfigDrawerOpen={setIsConfigDrawerOpen}
            editPoValue={editPoValue}
            setEditPoValue={setEditPoValue}
            editExpenseLimit={editExpenseLimit}
            setEditExpenseLimit={setEditExpenseLimit}
            editIncentivePct={editIncentivePct}
            setEditIncentivePct={setEditIncentivePct}
            incentiveActionMessage={incentiveActionMessage}
            onSaveDirectorConfig={handleSaveDirectorConfig}
            onDirectApproveIncentive={handleDirectApproveIncentive}
            onClaimIncentive={handleClaimIncentive}
            isEditingDistribution={isEditingDistribution}
            distributionDraft={distributionDraft}
            distActionMessage={distActionMessage}
            onStartEditDistribution={handleStartEditDistribution}
            onCancelEditDistribution={handleCancelEditDistribution}
            onUpdateDistributionRow={handleUpdateDistributionRow}
            onAddDistributionRow={handleAddDistributionRow}
            onRemoveDistributionRow={handleRemoveDistributionRow}
            onPresetEqualSplit={handlePresetEqualSplit}
            onPresetIndividualMembers={handlePresetIndividualMembers}
            onPresetStandardExecutive={handlePresetStandardExecutive}
            onPresetLeadAndTeam={handlePresetLeadAndTeam}
            onAutoAssignRemainder={handleAutoAssignRemainder}
            onSaveDistribution={handleSaveDistribution}
            isEditingStageCosts={isEditingStageCosts}
            stageCostsDraft={stageCostsDraft}
            stageCostActionMsg={stageCostActionMsg}
            onStartEditStageCosts={handleStartEditStageCosts}
            onCancelEditStageCosts={handleCancelEditStageCosts}
            onUpdateStageDraftRow={handleUpdateStageDraftRow}
            onSaveStageCosts={handleSaveStageCosts}
          />
        )}

        {normalizedTab === 'files' && (
          <div className="pdm-stack">
            <SubViewSwitcher
              label="Photos and files switch"
              value={filesSubView}
              onChange={setFilesSubView}
              options={[
                { id: 'notes', label: 'Site Notes & Photos', count: notes.length },
                { id: 'documents', label: 'Drawings & Files', count: documents.length }
              ]}
            />
            {filesSubView === 'notes' ? (
              <NotesTab
                notes={notes}
                noteContent={noteContent}
                setNoteContent={setNoteContent}
                noteCategory={noteCategory}
                setNoteCategory={setNoteCategory}
                attachedNoteFile={attachedNoteFile}
                setAttachedNoteFile={setAttachedNoteFile}
                setNoteAttachment={setNoteAttachment}
                onAddNote={handleAddNote}
                onPreviewFile={setViewingFilePreview}
              />
            ) : (
              <DocumentsTab
                projectCode={liveProject.code}
                documents={documents}
                isUploadingDoc={isUploadingDoc}
                setIsUploadingDoc={setIsUploadingDoc}
                docTitle={docTitle}
                setDocTitle={setDocTitle}
                docCategory={docCategory}
                setDocCategory={setDocCategory}
                docRevision={docRevision}
                setDocRevision={setDocRevision}
                attachedVaultFile={attachedVaultFile}
                setAttachedVaultFile={setAttachedVaultFile}
                onAddDocument={handleAddDocument}
                onDownloadDoc={handleDownloadDoc}
                onPreviewFile={setViewingFilePreview}
              />
            )}
          </div>
        )}

        {normalizedTab === 'materials' && (
          <div className="pdm-stack">
            {currentRole !== 'Shop Supervisor' && (
              <SubViewSwitcher
                label="Materials and purchase requests"
                value={materialsPanelView}
                onChange={setMaterialsPanelView}
                options={[
                  { id: 'stock', label: 'Warehouse Stock & Supplier Orders', count: purchaseOrders.length + stockMovements.length },
                  { id: 'iprs', label: 'Material & Purchase Requests', count: projectIprsCount }
                ]}
              />
            )}
            {(currentRole === 'Shop Supervisor' || materialsPanelView === 'stock') ? (
              <MaterialsTab
                liveProject={liveProject}
                isDirector={isDirector}
                canApproveMaterial={rolePolicy.capabilities.canApproveTeamMaterial}
                isOverBudget={isOverBudget}
                isWarning={isWarning}
                totalSpent={totalSpent}
                utilization={utilization}
                purchaseOrders={purchaseOrders}
                stockMovements={stockMovements}
                allocations={allocations}
                pendingAllocations={pendingAllocations}
                pendingPurchases={pendingPurchases}
                totalPendingAuthCount={totalPendingAuthCount}
                totalPendingPurchaseCost={totalPendingPurchaseCost}
                totalPOAmount={totalPOAmount}
                totalYardAllocatedCost={totalYardAllocatedCost}
                combinedMaterialCost={combinedMaterialCost}
                lockedPOsCount={lockedPOsCount}
                materialSubView={materialSubView}
                setMaterialSubView={setMaterialSubView}
                onOpenAllocModal={() => {
                  setIsAllocModalOpen(true);
                  setIsAllocDropdownOpen(false);
                  setAllocSearchQuery('');
                }}
                onOpenPurchaseModal={() => setIsPurchaseModalOpen(true)}
                onOpenBudgetBreachModal={() => setIsBudgetBreachModalOpen(true)}
                onApprovePurchaseRequest={handleApprovePurchaseRequest}
                onRejectPurchaseRequest={handleRejectPurchaseRequest}
                onApproveStockAllocation={handleApproveStockAllocation}
                onRejectStockAllocation={handleRejectStockAllocation}
                onOpenProofModalForPo={po => {
                  setProofModalPo(po);
                  if (po.proofAttachment) {
                    setSelectedProofFile({
                      name: po.proofAttachment.name,
                      size: po.proofAttachment.size,
                      type: po.proofAttachment.type,
                      dataUrl: po.proofAttachment.dataUrl
                    });
                    setProofNotes(po.proofAttachment.notes || '');
                  } else {
                    setSelectedProofFile(null);
                    setProofNotes('');
                  }
                }}
                onPreviewFile={setViewingFilePreview}
                onNavigateDesk={
                  onNavigateToTab
                    ? tab => {
                        onClose();
                        onNavigateToTab(tab);
                      }
                    : undefined
                }
              />
            ) : (
              <IprTab liveProject={liveProject} onRefresh={refreshData} />
            )}
          </div>
        )}

        {normalizedTab === 'billing' && (
          <BillingTab
            liveProject={liveProject}
            invoices={invoices}
            projectStages={projectStages}
            inProgressStageIdx={inProgressStageIdx}
            totalInvoicedAmount={totalInvoicedAmount}
            totalPaidAmount={totalPaidAmount}
            totalBalanceDue={totalBalanceDue}
            contractPoValue={contractPoValue}
            remainingUninvoicedBalance={remainingUninvoicedBalance}
            canCreateInvoices={rolePolicy.capabilities.canManageFinance}
            onOpenCreateInvoice={handleOpenCreateInvoice}
            onOpenRemainingBalanceInvoice={() => {
              setInvoicingMode('remaining');
              setInvStageId('');
              setInvMilestoneTitle('Final Commercial Settlement & Retention Release');
              setInvBaseAmount(remainingUninvoicedBalance > 0 ? remainingUninvoicedBalance : Math.round(contractPoValue * 0.1));
              setIsCreateInvoiceModalOpen(true);
            }}
            onShareWhatsApp={handleShareWhatsApp}
            onCopyWhatsAppText={handleCopyWhatsAppText}
            onShareEmail={handleShareEmail}
            onDownloadInvoice={handleDownloadInvoice}
            onPrintInvoice={setPrintInvoiceTarget}
            onNavigateFinance={
              onNavigateToTab
                ? () => {
                    onClose();
                    onNavigateToTab('finance');
                  }
                : undefined
            }
          />
        )}

        {normalizedTab === 'work' && (
          <div className="pdm-stack">
            {currentRole !== 'Shop Supervisor' && (
              <SubViewSwitcher
                label="Tasks and planning switch"
                value={workSubView}
                onChange={setWorkSubView}
                options={[
                  { id: 'checklist', label: 'Stage Checklist', count: checklistItems.length },
                  { id: 'planning', label: 'Plan & Timeline', count: (liveProject.planTasks || []).length }
                ]}
              />
            )}
            {(currentRole === 'Shop Supervisor' || workSubView === 'checklist') ? (
              <ChecklistTab liveProject={liveProject} onRefresh={refreshData} />
            ) : (
              <PlanningBudgetingTab
                liveProject={liveProject}
                onRefresh={refreshData}
                onOpenDailyProgress={task => setDailyProgressTask(task)}
              />
            )}
          </div>
        )}
      </div>

      {/* 4. Quiet Modal Footer */}
      <footer className="pdm-footer">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
          <span
            aria-hidden="true"
            style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#15803d', flexShrink: 0 }}
          />
          <span>
            Record <strong>{liveProject.code}</strong> · Synced automatically
          </span>
        </span>
        <button type="button" className="btn-secondary pdm-btn-compact" onClick={onClose}>
          Close
        </button>
      </footer>

      {/* Nested Native <dialog> Sub-Modals */}
      <ProjectSubModals
        liveProject={liveProject}
        currentUser={currentUser}
        isDirector={isDirector}
        projectStages={projectStages}
        masterInventory={masterInventory}
        invoices={invoices}
        totalSpent={totalSpent}
        utilization={utilization}
        contractPoValue={contractPoValue}
        totalInvoicedAmount={totalInvoicedAmount}
        remainingUninvoicedBalance={remainingUninvoicedBalance}
        isAllocModalOpen={isAllocModalOpen}
        setIsAllocModalOpen={setIsAllocModalOpen}
        selectedAllocItemId={selectedAllocItemId}
        setSelectedAllocItemId={setSelectedAllocItemId}
        allocQty={allocQty}
        setAllocQty={setAllocQty}
        allocPurpose={allocPurpose}
        setAllocPurpose={setAllocPurpose}
        allocSearchQuery={allocSearchQuery}
        setAllocSearchQuery={setAllocSearchQuery}
        isAllocDropdownOpen={isAllocDropdownOpen}
        setIsAllocDropdownOpen={setIsAllocDropdownOpen}
        allocComboboxRef={allocComboboxRef}
        onCreateAllocation={handleCreateAllocation}
        isPurchaseModalOpen={isPurchaseModalOpen}
        setIsPurchaseModalOpen={setIsPurchaseModalOpen}
        purCategory={purCategory}
        setPurCategory={setPurCategory}
        purMaterial={purMaterial}
        setPurMaterial={setPurMaterial}
        purPartNo={purPartNo}
        setPurPartNo={setPurPartNo}
        purQty={purQty}
        setPurQty={setPurQty}
        purUom={purUom}
        setPurUom={setPurUom}
        purRate={purRate}
        setPurRate={setPurRate}
        purGstNumber={purGstNumber}
        setPurGstNumber={setPurGstNumber}
        purSupplier={purSupplier}
        setPurSupplier={setPurSupplier}
        onCreateStandardizedPurchase={handleCreateStandardizedPurchase}
        isAddStageModalOpen={isAddStageModalOpen}
        setIsAddStageModalOpen={setIsAddStageModalOpen}
        newStageTitle={newStageTitle}
        setNewStageTitle={setNewStageTitle}
        newStageDesc={newStageDesc}
        setNewStageDesc={setNewStageDesc}
        newStageBudget={newStageBudget}
        setNewStageBudget={setNewStageBudget}
        onCreateStage={handleCreateStage}
        isEditStageModalOpen={isEditStageModalOpen}
        setIsEditStageModalOpen={setIsEditStageModalOpen}
        editStageId={editStageId}
        editStageTitle={editStageTitle}
        setEditStageTitle={setEditStageTitle}
        editStageDesc={editStageDesc}
        setEditStageDesc={setEditStageDesc}
        editStageBudget={editStageBudget}
        setEditStageBudget={setEditStageBudget}
        editStageStatus={editStageStatus}
        setEditStageStatus={setEditStageStatus}
        onSaveEditStage={handleSaveEditStage}
        onMoveStage={handleMoveStage}
        isVerticalSOPModalOpen={isVerticalSOPModalOpen}
        setIsVerticalSOPModalOpen={setIsVerticalSOPModalOpen}
        selectedSOPVertical={selectedSOPVertical}
        verticalTemplates={verticalTemplates}
        isAddingTemplateStage={isAddingTemplateStage}
        setIsAddingTemplateStage={setIsAddingTemplateStage}
        tmplStageTitle={tmplStageTitle}
        setTmplStageTitle={setTmplStageTitle}
        tmplStageDesc={tmplStageDesc}
        setTmplStageDesc={setTmplStageDesc}
        tmplStageWeight={tmplStageWeight}
        setTmplStageWeight={setTmplStageWeight}
        onSelectSOPVerticalTab={handleSelectSOPVerticalTab}
        onAddStageToTemplate={handleAddStageToTemplate}
        onDeleteStageFromTemplate={handleDeleteStageFromTemplate}
        onResetVerticalTemplate={handleResetVerticalTemplate}
        onSaveVerticalTemplate={handleSaveVerticalTemplate}
        onApplyTemplateToCurrentProject={handleApplyTemplateToCurrentProject}
        taskForProofModal={taskForProofModal}
        setTaskForProofModal={setTaskForProofModal}
        taskProofAttachedFile={taskProofAttachedFile}
        setTaskProofAttachedFile={setTaskProofAttachedFile}
        proofFileName={proofFileName}
        setProofFileName={setProofFileName}
        proofFileType={proofFileType}
        setProofFileType={setProofFileType}
        proofAutoSignOff={proofAutoSignOff}
        setProofAutoSignOff={setProofAutoSignOff}
        onSaveProofModal={handleSaveProofModal}
        viewingProofAttachment={viewingProofAttachment}
        setViewingProofAttachment={setViewingProofAttachment}
        setViewingFilePreview={setViewingFilePreview}
        isBudgetManagerOpen={isBudgetManagerOpen}
        setIsBudgetManagerOpen={setIsBudgetManagerOpen}
        managerBudgetMode={managerBudgetMode}
        setManagerBudgetMode={setManagerBudgetMode}
        managerTotalBudget={managerTotalBudget}
        setManagerTotalBudget={setManagerTotalBudget}
        managerStageBudgets={managerStageBudgets}
        setManagerStageBudgets={setManagerStageBudgets}
        onSmartDistributeSOP={handleSmartDistributeSOP}
        onEqualSplit={handleEqualSplit}
        onNormalizeManagerBudgets={handleNormalizeManagerBudgets}
        onSaveBudgetManager={handleSaveBudgetManager}
        isBudgetBreachModalOpen={isBudgetBreachModalOpen}
        setIsBudgetBreachModalOpen={setIsBudgetBreachModalOpen}
        directorNewBudgetCap={directorNewBudgetCap}
        setDirectorNewBudgetCap={setDirectorNewBudgetCap}
        directorBudgetRemark={directorBudgetRemark}
        setDirectorBudgetRemark={setDirectorBudgetRemark}
        nonDirectorReqBudget={nonDirectorReqBudget}
        setNonDirectorReqBudget={setNonDirectorReqBudget}
        nonDirectorReqReason={nonDirectorReqReason}
        setNonDirectorReqReason={setNonDirectorReqReason}
        onDirectorUpdateBudget={handleDirectorUpdateBudget}
        onNonDirectorRequestBudgetIncrease={handleNonDirectorRequestBudgetIncrease}
        proofModalPo={proofModalPo}
        setProofModalPo={setProofModalPo}
        selectedProofFile={selectedProofFile}
        setSelectedProofFile={setSelectedProofFile}
        proofNotes={proofNotes}
        setProofNotes={setProofNotes}
        onSaveProofOfPurchase={handleSaveProofOfPurchase}
        isCreateInvoiceModalOpen={isCreateInvoiceModalOpen}
        setIsCreateInvoiceModalOpen={setIsCreateInvoiceModalOpen}
        invoicingMode={invoicingMode}
        setInvoicingMode={setInvoicingMode}
        invStageId={invStageId}
        setInvStageId={setInvStageId}
        invMilestoneTitle={invMilestoneTitle}
        setInvMilestoneTitle={setInvMilestoneTitle}
        invBaseAmount={invBaseAmount}
        setInvBaseAmount={setInvBaseAmount}
        invTaxRate={invTaxRate}
        setInvTaxRate={setInvTaxRate}
        invDueDate={invDueDate}
        setInvDueDate={setInvDueDate}
        onGenerateCustomerInvoice={handleGenerateCustomerInvoice}
        emailShareModalInvoice={emailShareModalInvoice}
        setEmailShareModalInvoice={setEmailShareModalInvoice}
        emailRecipientInput={emailRecipientInput}
        setEmailRecipientInput={setEmailRecipientInput}
        onSendEmailClient={handleSendEmailClient}
      />

      {/* Shared Modals */}
      <SiteExpenseModal
        isOpen={isSiteExpenseOpen}
        onClose={() => setIsSiteExpenseOpen(false)}
        onSuccess={refreshData}
        initialProjectCode={liveProject.code}
        initialStageId={currentSelectedStage?.id}
      />

      <FilePreviewModal file={viewingFilePreview} onClose={() => setViewingFilePreview(null)} />

      <PrintInvoiceModal
        invoice={printInvoiceTarget}
        isOpen={!!printInvoiceTarget}
        onClose={() => setPrintInvoiceTarget(null)}
      />

      <DailyProgressModal
        open={Boolean(dailyProgressTask)}
        project={liveProject}
        task={dailyProgressTask}
        onClose={() => setDailyProgressTask(null)}
        onSaved={(msg) => {
          refreshData();
          showToast(msg, 'success');
        }}
      />

      <ClosureReportModal
        open={isClosureReportOpen}
        project={liveProject}
        onClose={() => setIsClosureReportOpen(false)}
        onClosed={() => {
          refreshData();
          showToast(`✓ Project ${liveProject.code} formally closed & Closure Report archived.`, 'success');
        }}
      />

      {copiedInvoiceToast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: '#0f172a',
            color: '#ffffff',
            padding: '10px 16px',
            borderRadius: '10px',
            fontSize: '12.5px',
            fontWeight: 600,
            boxShadow: 'var(--shadow-dropdown)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          <Check size={15} color="#10b981" aria-hidden="true" />
          <span>{copiedInvoiceToast}</span>
        </div>
      )}
    </NativeModalDialog>
  );
};
