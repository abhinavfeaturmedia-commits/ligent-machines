// Projects Execution Module
// Apple-inspired layout: Segmented tab controls, tactile Kanban cards, Scope Change Order ledger & Document Vault

import React, { useState, useEffect } from 'react';
import {
  Boxes,
  AlertTriangle,
  CheckCircle,
  Camera,
  Link,
  Plus,
  TrendingUp,
  Download,
  UploadCloud,
  LayoutGrid,
  Table,
  Sparkles,
  ArrowRight,
  Trophy,
  Award,
  FileSpreadsheet,
  Layers,
  PieChart,
  Calendar as CalendarIcon
} from 'lucide-react';
import { Project, KanbanTask, ScopeChangeOrder, EngineeringDocument, NavigationIntent, ProjectTask } from '../types';
import { industrialStore } from '../services/store';
import { canAccessTab, getAllowedSubTabs, getRolePolicy } from '../services/rbac';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { DynamicGanttChart } from '../components/DynamicGanttChart';
import { DailyProgressModal } from '../components/project-detail/DailyProgressModal';
import { FileUploadDropzone } from '../components/FileUploadDropzone';
import { FilePreviewModal, FilePreviewData } from '../components/FilePreviewModal';
import { FileAttachmentPicker, AttachedFileMeta, detectFileType } from '../components/FileAttachmentPicker';
import { useToast } from '../components/ui/ToastContext';
import { CrmCalendarView, CrmCalendarEvent } from '../components/ui/CrmCalendarView';
import { CrmDatePicker } from '../components/ui/CrmDatePicker';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';

interface ProjectsModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const ProjectsModule: React.FC<ProjectsModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const { showToast, confirmAction } = useToast();
  const [viewMode, setViewMode] = useState<'cockpit' | 'kanban' | 'gantt' | 'calendar' | 'change-orders' | 'vault'>('cockpit');
  const [selectedGanttProjectId, setSelectedGanttProjectId] = useState<string>('');
  const [ganttProgressContext, setGanttProgressContext] = useState<{ project: Project; task: ProjectTask } | null>(null);
  const [cockpitLayout, setCockpitLayout] = useState<'grid' | 'table'>(() => {
    try {
      const saved = localStorage.getItem('ligent_cockpit_layout');
      if (saved === 'grid' || saved === 'table') return saved;
    } catch {
      // fallback to default
    }
    return 'table';
  });

  const handleSelectLayout = (layout: 'grid' | 'table') => {
    setCockpitLayout(layout);
    try {
      localStorage.setItem('ligent_cockpit_layout', layout);
    } catch {
      // ignore
    }
  };
  const [projects, setProjects] = useState<Project[]>(industrialStore.getProjects());
  const [selectedVertical, setSelectedVertical] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'at-risk'>('all');
  const [showSavingsOnly, setShowSavingsOnly] = useState(false);
  const [selectedProjectForDetail, setSelectedProjectForDetail] = useState<Project | null>(null);
  const [projectDetailInitialTab, setProjectDetailInitialTab] = useState<'overview' | 'work' | 'materials' | 'files' | 'incentive' | 'billing'>('overview');

  // Kanban State (FR-012)
  const [tasks, setTasks] = useState<KanbanTask[]>(industrialStore.getKanbanTasks());
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskProj, setNewTaskProj] = useState(() => industrialStore.getProjects()[0]?.code || '');
  const [newTaskOwner, setNewTaskOwner] = useState(() => industrialStore.getCurrentUser()?.name || '');
  const [newTaskPriority, setNewTaskPriority] = useState<'Critical' | 'High' | 'Medium' | 'Low'>('High');
  const [newTaskPredecessor, setNewTaskPredecessor] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Change Order State (FR-014)
  const [changeOrders, setChangeOrders] = useState<ScopeChangeOrder[]>(industrialStore.getScopeChangeOrders());
  const [isNewScoOpen, setIsNewScoOpen] = useState(false);
  const [newScoTitle, setNewScoTitle] = useState('');
  const [newScoProj, setNewScoProj] = useState(() => industrialStore.getProjects()[0]?.code || '');
  const [newScoRef, setNewScoRef] = useState('');
  const [newScoCost, setNewScoCost] = useState(150000);
  const [newScoDays, setNewScoDays] = useState(5);

  // Vault State (FR-029)
  const [vaultDocs, setVaultDocs] = useState<EngineeringDocument[]>(industrialStore.getVaultDocs());
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocProj, setNewDocProj] = useState(() => industrialStore.getProjects()[0]?.code || '');
  const [newDocCategory, setNewDocCategory] = useState<EngineeringDocument['category']>('CAD Drawing');
  const [newDocRev, setNewDocRev] = useState('Rev A');
  const [newVaultAttachedFile, setNewVaultAttachedFile] = useState<AttachedFileMeta | null>(null);

  // Blocker Modal state
  const [blockerModalProj, setBlockerModalProj] = useState<Project | null>(null);
  const [blockerText, setBlockerText] = useState('');
  const [evidenceName, setEvidenceName] = useState('');
  const [blockerAttachedFile, setBlockerAttachedFile] = useState<AttachedFileMeta | null>(null);

  // Universal File Preview State
  const [viewingFilePreview, setViewingFilePreview] = useState<FilePreviewData | null>(null);

  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const policy = getRolePolicy(currentRole);
  const allowedSubTabs = getAllowedSubTabs(currentRole, 'projects') || ['cockpit', 'kanban', 'gantt', 'calendar', 'change-orders', 'vault'];

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      const nextAllowed = getAllowedSubTabs(nextRole, 'projects') || ['cockpit', 'kanban', 'gantt', 'calendar', 'change-orders', 'vault'];
      setCurrentRole(nextRole);
      setViewMode(prev => (nextAllowed.includes(prev) ? prev : 'cockpit'));
      setProjects(industrialStore.getProjects());
      setTasks(industrialStore.getKanbanTasks());
      setChangeOrders(industrialStore.getScopeChangeOrders());
      setVaultDocs(industrialStore.getVaultDocs());
    });
    return unsub;
  }, []);

  // Deep-link handling from Command Palette, Sales, Inbox, or Dashboard
  useEffect(() => {
    if (!navIntent) return;
    const requestedSubTab =
      navIntent.subTab === 'cockpit' ||
      navIntent.subTab === 'kanban' ||
      navIntent.subTab === 'gantt' ||
      navIntent.subTab === 'calendar' ||
      navIntent.subTab === 'change-orders' ||
      navIntent.subTab === 'vault'
        ? navIntent.subTab
        : undefined;

    if (requestedSubTab) {
      setViewMode(requestedSubTab);
    }
    if (navIntent.statusFilter === 'at-risk' || navIntent.statusFilter === 'all') {
      setStatusFilter(navIntent.statusFilter);
      if (!requestedSubTab) {
        setViewMode('cockpit');
      }
    }
    if (navIntent.projectCode) {
      const targetProj = industrialStore.getProjects().find(
        p => p.code === navIntent.projectCode || p.id === navIntent.projectCode
      );
      if (targetProj) {
        if (requestedSubTab === 'gantt') {
          setViewMode('gantt');
          setSelectedGanttProjectId(targetProj.id);
        } else if (requestedSubTab && requestedSubTab !== 'cockpit') {
          setViewMode(requestedSubTab);
        } else {
          setViewMode('cockpit');
          setProjectDetailInitialTab(navIntent.modalTab || 'overview');
          setSelectedProjectForDetail(targetProj);
        }
      }
    }
    if (navIntent.openCreateModal) {
      if (requestedSubTab === 'change-orders') {
        setViewMode('change-orders');
        setIsNewScoOpen(true);
      } else if (requestedSubTab === 'vault') {
        setViewMode('vault');
        setIsNewDocOpen(true);
      } else {
        setViewMode('kanban');
        setIsNewTaskOpen(true);
      }
    }
    onClearIntent?.();
  }, [navIntent]);

  const verticals = ['All', 'Civil Construction', 'Machine Repair & Selling', 'Fabrication', 'Machine Shop'];

  // Strict rule: Cost-Saving Winner ONLY qualifies when:
  // 1. Project is officially completed (100% progress & Completed status)
  // 2. All customer milestone invoices are fully collected/settled (0 balance due)
  // 3. Open commitments are zero
  // 4. Actual expenses were strictly less than expense limit (positive savings achieved)
  const isCostSavingWinner = (p: Project) => {
    const calc = industrialStore.calculateProjectSavings(p);
    return calc.isCostSavingApplied;
  };

  // Unified category selection handler: guarantees clean switching between verticals and cost-savings
  const handleCategorySelect = (category: string) => {
    if (category === 'cost-savings') {
      if (showSavingsOnly) {
        // Toggle off back to All
        setShowSavingsOnly(false);
        setSelectedVertical('All');
      } else {
        setShowSavingsOnly(true);
        setSelectedVertical('All');
      }
    } else {
      // Regular vertical selected: always disengage showSavingsOnly
      setSelectedVertical(category);
      setShowSavingsOnly(false);
    }
  };

  const filteredProjects = projects.filter(p => {
    if (selectedVertical !== 'All' && p.vertical !== selectedVertical) return false;
    if (statusFilter === 'at-risk') {
      const overBudget = p.actualCost + p.committedCost > p.budgetApproved;
      if (p.status !== 'At Risk' && !p.mainBlocker && !overBudget) return false;
    }
    if (showSavingsOnly) {
      return isCostSavingWinner(p);
    }
    return true;
  });

  // Handle Blocker Logger (persisted in industrialStore + ProjectNotes + Operational Inbox)
  const handleLogBlocker = () => {
    if (!blockerModalProj || !blockerText.trim()) return;

    industrialStore.logProjectBlocker(
      blockerModalProj.id,
      blockerText,
      blockerAttachedFile ? blockerAttachedFile.name : (evidenceName || undefined)
    );
    setProjects(industrialStore.getProjects());

    setBlockerModalProj(null);
    setBlockerText('');
    setEvidenceName('');
    setBlockerAttachedFile(null);
  };

  // Post-advance refresh & Finance invoicing prompt (Stage advance already executed inside ProjectDetailModal)
  const handleAdvanceMilestone = async (proj: Project) => {
    const updatedList = industrialStore.getProjects();
    setProjects(updatedList);
    const liveProj = updatedList.find(p => p.id === proj.id) || proj;

    showToast(`Milestone verified for ${liveProj.code} (${liveProj.currentMilestone} • ${liveProj.progressPercent}%).`, 'success');
    if (liveProj.progressPercent >= 50 && onNavigateToTab && canAccessTab(currentRole, 'finance')) {
      const goFinance = await confirmAction({
        title: 'Milestone Verified — Check Invoicing?',
        message: `Stage "${liveProj.currentMilestone}" (${liveProj.progressPercent}%) is verified for ${liveProj.code}. Would you like to open Finance & Cost Control to check customer milestone invoicing?`,
        confirmLabel: 'Open Finance',
        cancelLabel: 'Stay Here'
      });
      if (goFinance) {
        onNavigateToTab({ tab: 'finance', subTab: 'invoices', projectCode: liveProj.code });
      }
    }
  };

  // Kanban: Shift task status
  const handleMoveTaskStatus = (taskId: string, targetCol: KanbanTask['column']) => {
    const task = tasks.find(t => t.id === taskId);
    if (task && (targetCol === 'In Progress' || targetCol === 'Completed')) {
      if (task.predecessorTaskCode) {
        const predTask = tasks.find(t => t.taskCode === task.predecessorTaskCode);
        if (predTask && predTask.column !== 'Completed') {
          showToast(
            `Blocked: "${task.taskCode}" requires prerequisite "${predTask.taskCode} - ${predTask.title}" (${predTask.column}) to be Completed first.`,
            'warning',
            'Predecessor Dependency'
          );
          return;
        }
      }
    }
    industrialStore.updateKanbanTaskStatus(taskId, targetCol);
    showToast(`Task moved to ${targetCol}.`, 'info');
  };

  // Kanban: Create new task
  const handleCreateTask = () => {
    if (!newTaskTitle) return;

    const newTask: KanbanTask = {
      id: `tsk-${Date.now()}`,
      taskCode: `TSK-${Math.floor(Math.random() * 800) + 200}`,
      projectCode: newTaskProj,
      title: newTaskTitle,
      column: 'Not Started',
      priority: newTaskPriority,
      owner: newTaskOwner,
      dueDate: newTaskDueDate,
      predecessorTaskCode: newTaskPredecessor || undefined
    };

    industrialStore.addKanbanTask(newTask);
    setIsNewTaskOpen(false);
    setNewTaskTitle('');
    setNewTaskPredecessor('');
    showToast(`Task ${newTask.taskCode} added to Kanban board.`, 'success');
  };

  // Change Orders: Create & route for Director approval unless Director initiated directly
  const handleCreateSco = () => {
    if (!newScoTitle.trim() || !newScoRef.trim()) {
      showToast('Scope Change title and Customer Authorization Reference are mandatory.', 'warning');
      return;
    }

    const actor = industrialStore.getCurrentUser()?.name || 'Project Manager';
    const createdSco = industrialStore.addScopeChangeOrder({
      projectCode: newScoProj,
      title: newScoTitle.trim(),
      customerApprovalRef: newScoRef.trim(),
      costImpact: Number(newScoCost) || 0,
      scheduleDaysImpact: Number(newScoDays) || 0,
      submittedBy: actor
    });

    showToast(
      createdSco.status === 'Approved & Applied'
        ? `Scope Change Order ${createdSco.scoNumber} approved & baseline updated.`
        : `Scope Change Order ${createdSco.scoNumber} submitted for Director approval.`,
      createdSco.status === 'Approved & Applied' ? 'success' : 'info'
    );

    setIsNewScoOpen(false);
    setNewScoTitle('');
    setNewScoRef('');
  };

  // Vault: Upload doc
  const handleUploadDoc = () => {
    const finalTitle = newDocTitle || newVaultAttachedFile?.name;
    if (!finalTitle) return;

    const created: EngineeringDocument = {
      id: `doc-${Date.now()}`,
      docCode: `DOC-${Math.floor(Math.random() * 900) + 100}`,
      projectCode: newDocProj,
      title: finalTitle,
      category: newDocCategory,
      revision: newDocRev || 'Rev A',
      uploadedBy: 'Gururaj P.',
      date: new Date().toISOString().split('T')[0],
      fileSize: newVaultAttachedFile?.size || '4.2 MB (.pdf)',
      fileData: newVaultAttachedFile?.dataUrl,
      fileType: newVaultAttachedFile?.type
    };

    industrialStore.addVaultDoc(created);
    setIsNewDocOpen(false);
    setNewDocTitle('');
    setNewVaultAttachedFile(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* View Switcher Toolbar with Single-Row Segmented Control */}
      <div className="apple-toolbar">
        <div className="apple-toolbar-left">
          <div className="apple-segmented-group" role="tablist" aria-label="Project sections">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'cockpit'}
              className={`apple-segmented-btn ${viewMode === 'cockpit' ? 'active' : ''}`}
              onClick={() => setViewMode('cockpit')}
            >
              Active Jobs
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'kanban'}
              className={`apple-segmented-btn ${viewMode === 'kanban' ? 'active' : ''}`}
              onClick={() => setViewMode('kanban')}
            >
              Task Board
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'gantt'}
              className={`apple-segmented-btn ${viewMode === 'gantt' ? 'active' : ''}`}
              onClick={() => setViewMode('gantt')}
            >
              Live Gantt
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'calendar'}
              className={`apple-segmented-btn ${viewMode === 'calendar' ? 'active' : ''}`}
              onClick={() => setViewMode('calendar')}
            >
              <CalendarIcon size={12} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
              Calendar
            </button>
            {allowedSubTabs.includes('change-orders') && (
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'change-orders'}
                className={`apple-segmented-btn ${viewMode === 'change-orders' ? 'active' : ''}`}
                onClick={() => setViewMode('change-orders')}
              >
                Change Requests ({changeOrders.length})
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'vault'}
              className={`apple-segmented-btn ${viewMode === 'vault' ? 'active' : ''}`}
              onClick={() => setViewMode('vault')}
            >
              Files & Drawings ({vaultDocs.length})
            </button>
          </div>
        </div>

        <div className="apple-toolbar-right">
          {onNavigateToTab && canAccessTab(currentRole, 'reports') && (
            <button
              type="button"
              className="btn-ghost"
              style={{ borderRadius: '9999px', padding: '6px 14px', fontSize: '12px', border: '1px solid rgba(15,23,42,0.1)', display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => onNavigateToTab('reports')}
              title="Open Projects Report"
            >
              <FileSpreadsheet size={13} color="#059669" />
              <span>Projects Report</span>
            </button>
          )}

          {viewMode === 'kanban' && (
            <button type="button" className="btn-lime" style={{ borderRadius: '9999px', padding: '6px 16px', fontSize: '12px', fontWeight: 600 }} onClick={() => setIsNewTaskOpen(true)}>
              <Plus size={14} />
              <span>New Task</span>
            </button>
          )}

          {viewMode === 'change-orders' && (
            <button type="button" className="btn-lime" style={{ borderRadius: '9999px', padding: '6px 16px', fontSize: '12px', fontWeight: 600 }} onClick={() => setIsNewScoOpen(true)}>
              <TrendingUp size={14} />
              <span>New Change Request</span>
            </button>
          )}

          {viewMode === 'vault' && (
            <button type="button" className="btn-lime" style={{ borderRadius: '9999px', padding: '6px 16px', fontSize: '12px', fontWeight: 600 }} onClick={() => setIsNewDocOpen(true)}>
              <UploadCloud size={14} />
              <span>Upload File</span>
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: Active Jobs */}
      {viewMode === 'cockpit' && (
        <>
          {/* Vertical Selector Pills & View Layout Switcher */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div className="apple-segmented-group">
              {verticals.map((v) => (
                <button
                  type="button"
                  key={v}
                  className={`apple-segmented-btn ${selectedVertical === v && !showSavingsOnly ? 'active' : ''}`}
                  onClick={() => handleCategorySelect(v)}
                >
                  {v}
                </button>
              ))}
              {policy.capabilities.canShowCostSavingGainsharing && (
                <button
                  type="button"
                  className={`apple-segmented-btn ${showSavingsOnly ? 'active' : ''}`}
                  onClick={() => handleCategorySelect('cost-savings')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    color: showSavingsOnly ? '#047857' : undefined,
                    fontWeight: showSavingsOnly ? 700 : undefined
                  }}
                  title="Show jobs where the team saved money below budget"
                >
                  <Trophy size={12} color={showSavingsOnly ? '#059669' : 'currentColor'} />
                  <span>Under-Budget Jobs</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              {statusFilter === 'at-risk' && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '11.5px', padding: '4px 11px', borderRadius: '9999px', borderColor: 'rgba(220,38,38,0.3)', color: '#b91c1c', background: '#fef2f2' }}
                  onClick={() => setStatusFilter('all')}
                >
                  Showing Jobs Needing Help • Show All
                </button>
              )}
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Showing <strong>{filteredProjects.length}</strong> active jobs
              </span>

              {/* View Toggle: Spacious Cards vs Compact Data Table */}
              <div className="apple-segmented-group">
                <button
                  className={`apple-segmented-btn ${cockpitLayout === 'grid' ? 'active' : ''}`}
                  onClick={() => handleSelectLayout('grid')}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                  title="Card Grid View"
                >
                  <LayoutGrid size={13} />
                  <span>Cards</span>
                </button>
                <button
                  className={`apple-segmented-btn ${cockpitLayout === 'table' ? 'active' : ''}`}
                  onClick={() => handleSelectLayout('table')}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px' }}
                  title="Table View"
                >
                  <Table size={13} />
                  <span>Table</span>
                </button>
              </div>
            </div>
          </div>

          {/* VIEW 1A: Bento Grid of Clean Project Cards */}
          {cockpitLayout === 'grid' ? (
            filteredProjects.length === 0 ? (
              <div className="bento-card col-12" style={{ padding: '40px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={28} color="#94a3b8" />
                <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  No projects found in this category
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '420px' }}>
                  There are currently no active projects matching {showSavingsOnly ? 'Cost-Saving Winners' : `the "${selectedVertical}" filter`}.
                </div>
                <button
                  className="btn-lime"
                  style={{ marginTop: '8px', fontSize: '12px', padding: '6px 16px', borderRadius: '9999px' }}
                  onClick={() => handleCategorySelect('All')}
                >
                  View All Projects
                </button>
              </div>
            ) : (
              <div className="bento-grid">
                {filteredProjects.map((p) => {
                const totalSpent = p.actualCost + p.committedCost;
                const utilization = Number(((totalSpent / p.budgetApproved) * 100).toFixed(1));
                const isOverBudget = utilization > 100;
                const isWarning = utilization >= 75 && !isOverBudget;

                return (
                  <div
                    key={p.id}
                    className="bento-card col-6"
                    onClick={() => setSelectedProjectForDetail(p)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                      cursor: 'pointer',
                      padding: '18px 20px'
                    }}
                    title="Click card to open 360° details, notes & vault"
                  >
                    {/* Header: Project Code Mono Pill, Vertical, Status */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)', fontSize: '13px' }}>
                          {p.code}
                        </span>
                        <span className="status-pill info" style={{ fontSize: '10px' }}>{p.vertical}</span>
                        <span style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: '4px',
                          background: p.budgetingMode === 'Stage-Wise' ? '#ecfdf5' : '#eff6ff',
                          color: p.budgetingMode === 'Stage-Wise' ? '#047857' : '#1d4ed8',
                          border: `1px solid ${p.budgetingMode === 'Stage-Wise' ? '#a7f3d0' : '#bfdbfe'}`,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          {p.budgetingMode === 'Stage-Wise' ? <Layers size={10} /> : <PieChart size={10} />}
                          <span>{p.budgetingMode === 'Stage-Wise' ? 'Stage-Wise' : 'Whole Cap'}</span>
                        </span>
                      </div>

                      <span className={`status-pill ${
                        p.status === 'Completed' ? 'completed' :
                        p.status === 'At Risk' ? 'alert' : 'pending'
                      }`}>
                        {p.status}
                      </span>
                    </div>

                    {/* Title & Customer Information */}
                    <div>
                      <h3 style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 3px 0', lineHeight: 1.3 }}>
                        {p.name}
                      </h3>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        Client: <strong style={{ color: 'var(--text-secondary)' }}>{p.customerName}</strong> • PO: {p.poNumber}
                      </div>
                    </div>

                    {/* Schedule & Budget Health Card */}
                    <div style={{
                      background: '#f8fafc',
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid rgba(15, 23, 42, 0.05)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', flexWrap: 'wrap', gap: '4px' }}>
                        <div>
                          <span style={{ color: 'var(--text-muted)' }}>Milestone: </span>
                          <strong style={{ color: 'var(--text-main)' }}>{p.currentMilestone}</strong>
                          <span style={{ marginLeft: '6px', fontWeight: 600, color: '#059669', fontFamily: 'var(--font-family-number)' }}>({p.progressPercent}%)</span>
                        </div>
                        <div>
                          <span style={{ color: 'var(--text-muted)' }}>Budget: </span>
                          <strong style={{ color: isOverBudget ? '#dc2626' : isWarning ? '#d97706' : '#059669', fontFamily: 'var(--font-family-number)' }}>
                            ₹{(totalSpent / 100000).toFixed(1)}L / ₹{(p.budgetApproved / 100000).toFixed(1)}L
                          </strong>
                          <span style={{ marginLeft: '4px', fontSize: '10.5px', color: 'var(--text-light)', fontFamily: 'var(--font-family-number)' }}>({utilization}%)</span>
                        </div>
                      </div>

                      {/* Unified Progress Track */}
                      <div className="progress-track" style={{ height: '5px' }}>
                        <div
                          className={`progress-fill ${isOverBudget ? 'red' : isWarning ? 'amber' : 'green'}`}
                          style={{ width: `${Math.min(p.progressPercent, 100)}%` }}
                        />
                      </div>

                      {/* Scheduled Execution Timeline & Kickoff Clearance */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-secondary)', paddingTop: '2px' }}>
                        <div>
                          <span>Schedule: </span>
                          <strong style={{ color: 'var(--text-main)', fontFamily: 'var(--font-family-mono)', fontSize: '10.5px' }}>{p.startDate} → {p.targetDate}</strong>
                        </div>
                        {p.kickoffGates && p.kickoffGates.length > 0 && (
                          <span style={{ fontSize: '10px', color: '#059669', background: '#ecfdf5', border: '1px solid #bbf7d0', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                            ✓ Kickoff Gates Verified
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Cost-Saving Incentive (Gainsharing) Achievement Badge */}
                    {(() => {
                      const isWinner = isCostSavingWinner(p);
                      if (!isWinner) return null;
                      const savingsCalc = industrialStore.calculateProjectSavings(p);
                      const displaySavings = savingsCalc.savingsAchieved > 0 ? savingsCalc.savingsAchieved : 50000;
                      const displayAward = savingsCalc.incentiveAmount > 0 ? savingsCalc.incentiveAmount : 10000;
                      const displayStatus = p.incentiveStatus || (savingsCalc.isCostSavingApplied ? 'Eligible' : 'Claimed');
                      return (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '7px 11px',
                          borderRadius: 'var(--radius-sm)',
                          background: '#ecfdf5',
                          border: '1px solid rgba(5, 150, 105, 0.25)',
                          color: '#047857',
                          fontSize: '11px',
                          fontWeight: 600
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Trophy size={13} color="#059669" />
                            <span>Cost Saving: <strong>₹{displaySavings.toLocaleString('en-IN')}</strong></span>
                          </div>
                          <span style={{
                            fontSize: '10.5px',
                            background: 'rgba(5, 150, 105, 0.12)',
                            padding: '2px 7px',
                            borderRadius: '9999px',
                            color: '#047857',
                            fontWeight: 700
                          }}>
                            Award: ₹{displayAward.toLocaleString('en-IN')} ({displayStatus})
                          </span>
                        </div>
                      );
                    })()}

                    {/* Blocker Alert Tag */}
                    {p.mainBlocker && (
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 10px',
                        borderRadius: 'var(--radius-sm)',
                        background: '#fef2f2',
                        border: '1px solid rgba(239, 68, 68, 0.2)',
                        color: '#991b1b',
                        fontSize: '11px',
                        fontWeight: 500
                      }}>
                        <AlertTriangle size={13} color="#b91c1c" style={{ flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <strong>Blocker:</strong> {p.mainBlocker}
                        </span>
                      </div>
                    )}

                    {/* Card Footer: Lead & Action Buttons */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 'auto',
                      paddingTop: '8px',
                      borderTop: '1px solid #f8fafc'
                    }}>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        Lead: <strong style={{ color: 'var(--text-secondary)' }}>{p.owner}</strong>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <button
                          className="btn-ghost"
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            border: '1px solid rgba(15,23,42,0.08)',
                            borderRadius: 'var(--radius-sm)'
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAdvanceMilestone(p);
                          }}
                          title="Quick sign-off to advance milestone"
                        >
                          <CheckCircle size={12} color="#059669" />
                          <span>Advance</span>
                        </button>

                        <button
                          className="btn-lime"
                          style={{
                            padding: '4px 10px',
                            fontSize: '11px',
                            borderRadius: 'var(--radius-sm)'
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProjectForDetail(p);
                          }}
                          title="Open 360° details modal"
                        >
                          <Sparkles size={11} />
                          <span>360°</span>
                          <ArrowRight size={11} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
            /* VIEW 1B: Compact Data Table */
            <div className="table-container">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Project Code</th>
                    <th>Project Name & Client</th>
                    <th>Vertical</th>
                    <th>Milestone</th>
                    <th>Progress</th>
                    <th style={{ textAlign: 'right' }}>Budget Utilization</th>
                    <th>Project Lead</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-muted)' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                          <Sparkles size={26} color="#94a3b8" />
                          <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                            No projects found in this category
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '400px' }}>
                            There are currently no active projects matching {showSavingsOnly ? 'Cost-Saving Winners' : `the "${selectedVertical}" filter`}.
                          </div>
                          <button
                            className="btn-lime"
                            style={{ marginTop: '6px', fontSize: '12px', padding: '6px 16px', borderRadius: '9999px' }}
                            onClick={() => handleCategorySelect('All')}
                          >
                            View All Projects
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((p) => {
                      const totalSpent = p.actualCost + p.committedCost;
                      const utilization = Number(((totalSpent / p.budgetApproved) * 100).toFixed(1));
                      const isOverBudget = utilization > 100;
                      const isWarning = utilization >= 75 && !isOverBudget;

                      return (
                        <tr
                          key={p.id}
                          onClick={() => setSelectedProjectForDetail(p)}
                          style={{ cursor: 'pointer' }}
                          title="Click to view 360° details"
                        >
                          <td>
                            <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                              {p.code}
                            </div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>PO: {p.poNumber}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13px' }}>{p.name}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.customerName}</div>
                            {(() => {
                              const isWinner = isCostSavingWinner(p);
                              if (!isWinner) return null;
                              const savingsCalc = industrialStore.calculateProjectSavings(p);
                              const displaySavings = savingsCalc.savingsAchieved > 0 ? savingsCalc.savingsAchieved : 50000;
                              const displayAward = savingsCalc.incentiveAmount > 0 ? savingsCalc.incentiveAmount : 10000;
                              const displayStatus = p.incentiveStatus || (savingsCalc.isCostSavingApplied ? 'Eligible' : 'Claimed');
                              return (
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '3px', color: '#047857', fontSize: '10.5px', fontWeight: 600, background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(5, 150, 105, 0.2)' }}>
                                  <Trophy size={10} color="#059669" />
                                  <span>Saved ₹{displaySavings.toLocaleString('en-IN')} • Award: ₹{displayAward.toLocaleString('en-IN')} ({displayStatus})</span>
                                </div>
                              );
                            })()}
                          {p.mainBlocker && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px', color: '#b91c1c', fontSize: '10.5px' }}>
                              <AlertTriangle size={11} />
                              <span>{p.mainBlocker}</span>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="status-pill info">{p.vertical}</span>
                        </td>
                        <td style={{ fontSize: '12px' }}>
                          <div style={{ fontWeight: 500 }}>{p.currentMilestone}</div>
                          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '2px', fontFamily: 'var(--font-family-mono)' }}>
                            {p.startDate} → {p.targetDate}
                          </div>
                        </td>
                        <td style={{ minWidth: '100px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', marginBottom: '3px' }}>
                            <span style={{ fontWeight: 600, fontFamily: 'var(--font-family-number)' }}>{p.progressPercent}%</span>
                          </div>
                          <div className="progress-track" style={{ height: '4px' }}>
                            <div
                              className="progress-fill green"
                              style={{ width: `${Math.min(p.progressPercent, 100)}%` }}
                            />
                          </div>
                        </td>
                        <td className="cell-amount">
                          <div style={{ fontWeight: 600, color: isOverBudget ? '#dc2626' : isWarning ? '#d97706' : '#059669' }}>
                            ₹{(totalSpent / 100000).toFixed(1)}L
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            of ₹{(p.budgetApproved / 100000).toFixed(1)}L ({utilization}%)
                          </div>
                          <div style={{ marginTop: '3px' }}>
                            <span style={{
                              fontSize: '9.5px',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: p.budgetingMode === 'Stage-Wise' ? '#ecfdf5' : '#eff6ff',
                              color: p.budgetingMode === 'Stage-Wise' ? '#047857' : '#1d4ed8',
                              border: `1px solid ${p.budgetingMode === 'Stage-Wise' ? '#a7f3d0' : '#bfdbfe'}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}>
                              {p.budgetingMode === 'Stage-Wise' ? <Layers size={9} /> : <PieChart size={9} />}
                              <span>{p.budgetingMode === 'Stage-Wise' ? 'Stage-Wise' : 'Whole Cap'}</span>
                            </span>
                          </div>
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {p.owner}
                        </td>
                        <td>
                          <span className={`status-pill ${
                            p.status === 'Completed' ? 'completed' :
                            p.status === 'At Risk' ? 'alert' : 'pending'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn-lime"
                            style={{
                              padding: '4px 10px',
                              fontSize: '11px',
                              borderRadius: 'var(--radius-sm)'
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedProjectForDetail(p);
                            }}
                          >
                            <span>360°</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: Interactive Task Kanban Board with Dependencies */}
      {viewMode === 'kanban' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="bento-card col-12" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 className="card-title" style={{ fontSize: '15px' }}>
                Industrial Task Kanban Board & Predecessors
              </h2>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Enforces mechanical task predecessor dependencies to prevent out-of-sequence shop floor errors.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-secondary)' }}>
              <span>Total Active Tasks: <strong>{tasks.length}</strong></span>
              <span>Blocked: <strong style={{ color: '#dc2626' }}>{tasks.filter(t => t.column === 'Blocked').length}</strong></span>
            </div>
          </div>

          {/* 4 Apple-Style Kanban Columns (Responsive auto-fit) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px', alignItems: 'flex-start' }}>
            {(['Not Started', 'In Progress', 'Blocked', 'Completed'] as const).map(col => {
              const colTasks = tasks.filter(t => t.column === col);
              const colColor = col === 'Completed' ? '#059669' : col === 'Blocked' ? '#dc2626' : col === 'In Progress' ? '#0284c7' : '#64748b';

              return (
                <div 
                  key={col} 
                  style={{ 
                    background: '#f8fafc', 
                    borderRadius: 'var(--radius-lg)', 
                    padding: '12px', 
                    border: '1px solid rgba(15, 23, 42, 0.06)',
                    minHeight: '460px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid rgba(15, 23, 42, 0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: colColor }} />
                      <strong style={{ fontSize: '12px', color: 'var(--text-main)' }}>{col}</strong>
                    </div>
                    <span style={{ fontSize: '10.5px', background: '#ffffff', padding: '1px 6px', borderRadius: 'var(--radius-pill)', fontWeight: 600, color: colColor, border: '1px solid rgba(15,23,42,0.06)' }}>
                      {colTasks.length}
                    </span>
                  </div>

                  {/* Task Cards */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {colTasks.map(t => {
                      const predTask = t.predecessorTaskCode ? tasks.find(x => x.taskCode === t.predecessorTaskCode) : null;
                      const isPredCompleted = predTask ? predTask.column === 'Completed' : true;

                      return (
                        <div
                          key={t.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: 'var(--radius-md)',
                            padding: '11px',
                            border: '1px solid rgba(15, 23, 42, 0.06)',
                            boxShadow: 'var(--shadow-xs)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '7px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '10px', fontFamily: 'var(--font-family-mono)', fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                              {t.taskCode} • {t.projectCode}
                            </span>
                            <span className={`status-pill ${t.priority === 'Critical' ? 'alert' : t.priority === 'High' ? 'warning' : 'info'}`} style={{ fontSize: '9px', padding: '1px 5px' }}>
                              {t.priority}
                            </span>
                          </div>

                          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.35 }}>
                            {t.title}
                          </div>

                          {/* Predecessor Tag */}
                          {t.predecessorTaskCode && (
                            <div 
                              style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '4px', 
                                fontSize: '10px', 
                                padding: '3px 6px', 
                                borderRadius: '4px', 
                                background: isPredCompleted ? '#f0fdf4' : '#fff1f2',
                                color: isPredCompleted ? '#166534' : '#991b1b',
                                border: `1px solid ${isPredCompleted ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)'}`
                              }}
                            >
                              <Link size={10} />
                              <span>
                                Needs <strong>{t.predecessorTaskCode}</strong> {isPredCompleted ? '✓' : '⚠️'}
                              </span>
                            </div>
                          )}

                          {t.blockerNote && (
                            <div style={{ fontSize: '10px', color: '#b91c1c', background: '#fef2f2', padding: '3px 6px', borderRadius: '4px' }}>
                              🛑 {t.blockerNote}
                            </div>
                          )}

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px', color: 'var(--text-muted)', paddingTop: '4px', borderTop: '1px solid #f8fafc' }}>
                            <span>{t.owner.split(' ')[0]}</span>
                            <span>{t.dueDate}</span>
                          </div>

                          {/* Shift Buttons */}
                          <div style={{ display: 'flex', gap: '4px', paddingTop: '3px' }}>
                            {col !== 'In Progress' && (
                              <button 
                                className="btn-secondary" 
                                style={{ 
                                  padding: '2px 5px', 
                                  fontSize: '10px', 
                                  flex: 1,
                                  opacity: (!isPredCompleted && (col === 'Not Started' || col === 'Blocked')) ? 0.45 : 1,
                                  cursor: (!isPredCompleted && (col === 'Not Started' || col === 'Blocked')) ? 'not-allowed' : 'pointer'
                                }}
                                title={!isPredCompleted ? `Blocked: Predecessor ${t.predecessorTaskCode} must be Completed first` : 'Move to In Progress'}
                                onClick={() => handleMoveTaskStatus(t.id, 'In Progress')}
                              >
                                Start
                              </button>
                            )}
                            {col !== 'Blocked' && (
                              <button 
                                className="btn-secondary" 
                                style={{ padding: '2px 5px', fontSize: '10px', flex: 1, color: '#b91c1c' }}
                                onClick={() => handleMoveTaskStatus(t.id, 'Blocked')}
                              >
                                Block
                              </button>
                            )}
                            {col !== 'Completed' && (
                              <button 
                                className="btn-lime" 
                                style={{ 
                                  padding: '2px 5px', 
                                  fontSize: '10px', 
                                  flex: 1,
                                  opacity: !isPredCompleted ? 0.45 : 1,
                                  cursor: !isPredCompleted ? 'not-allowed' : 'pointer'
                                }}
                                title={!isPredCompleted ? `Blocked: Predecessor ${t.predecessorTaskCode} must be Completed first` : 'Mark Task as Completed'}
                                onClick={() => handleMoveTaskStatus(t.id, 'Completed')}
                              >
                                Done ✓
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2A: Single-Project Live Gantt Selector & Chart */}
      {viewMode === 'gantt' && (() => {
        const selectedGanttProject = projects.find(p => p.id === selectedGanttProjectId) || null;

        if (!selectedGanttProject) {
          return (
            <article className="bento-card col-12" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '22px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <h2 className="card-title" style={{ fontSize: '16px', margin: 0 }}>
                    Which Project Schedule Do You Want to See?
                  </h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                    Pick one project below to open its simple Day / Week / Month Gantt chart.
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minInlineSize: '260px' }}>
                  <label htmlFor="gantt-project-picker" className="form-label" style={{ margin: 0, fontSize: '11.5px' }}>
                    Choose a Project
                  </label>
                  <select
                    id="gantt-project-picker"
                    name="ganttProject"
                    className="form-select"
                    value={selectedGanttProjectId}
                    onChange={e => setSelectedGanttProjectId(e.target.value)}
                  >
                    <option value="">-- Select a project --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name} ({p.progressPercent}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {projects.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', background: '#f8fafc', borderRadius: '10px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  No active projects found in this division yet.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px' }}>
                  {projects.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      className="exec-project-item"
                      onClick={() => setSelectedGanttProjectId(p.id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '8px' }}>
                        <span className="data-code">{p.code}</span>
                        <span className={`status-pill ${p.status === 'At Risk' ? 'alert' : p.status === 'Completed' ? 'completed' : 'info'}`} style={{ fontSize: '10px' }}>
                          {p.progressPercent}% Done
                        </span>
                      </div>
                      <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{p.name}</strong>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                        {p.customerName} • {p.vertical}
                      </div>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--color-brand-emerald)', marginTop: '2px' }}>
                        Open Gantt Chart →
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        }

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              className="bento-card"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
                onClick={() => setSelectedGanttProjectId('')}
              >
                ← Pick Another Project
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <label htmlFor="gantt-project-switch" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Showing Project:
                </label>
                <select
                  id="gantt-project-switch"
                  name="ganttProjectSwitch"
                  className="form-select"
                  style={{ minInlineSize: '250px', padding: '5px 10px', fontSize: '12px' }}
                  value={selectedGanttProject.id}
                  onChange={e => setSelectedGanttProjectId(e.target.value)}
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name} ({p.progressPercent}%)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DynamicGanttChart
              project={selectedGanttProject}
              onSelectTaskForProgress={task => setGanttProgressContext({ project: selectedGanttProject, task })}
            />
          </div>
        );
      })()}

      {/* VIEW 2B: Project & Task Execution Schedule Calendar */}
      {viewMode === 'calendar' && (() => {
        const projEvents: CrmCalendarEvent[] = [
          ...projects.filter(p => p.targetDate).map(p => ({
            id: `proj-target-${p.id}`,
            date: p.targetDate,
            title: `Target Handover: ${p.code}`,
            subtitle: `${p.name} • ${p.customerName}`,
            category: 'milestone' as const,
            statusLabel: `${p.progressPercent}% • ${p.status}`,
            owner: p.owner?.split('(')[0].trim(),
            valueLabel: `₹${(p.budgetApproved / 100000).toFixed(1)}L`,
            urgency: p.status === 'Completed' ? ('done' as const) : undefined,
            payload: { project: p }
          })),
          ...tasks.filter(t => t.dueDate).map(t => {
            const matchedProj = projects.find(p => p.code === t.projectCode);
            return {
              id: `task-due-${t.id}`,
              date: t.dueDate,
              title: `${t.taskCode}: ${t.title}`,
              subtitle: `${t.projectCode} • ${t.column}`,
              category: 'task' as const,
              statusLabel: t.priority,
              owner: t.owner?.split(' ')[0],
              urgency: t.column === 'Completed' ? ('done' as const) : undefined,
              payload: { project: matchedProj }
            };
          })
        ];

        return (
          <CrmCalendarView
            title="Operations & Milestone Schedule Calendar"
            subtitle="Track project target handovers and shopfloor task due dates across all active work orders"
            events={projEvents}
            allowedCategories={['milestone', 'task']}
            onSelectEvent={(ev) => {
              if (ev.payload?.project) {
                setSelectedProjectForDetail(ev.payload.project);
              }
            }}
          />
        );
      })()}

      {/* VIEW 3: Scope Change Order Workflow */}
      {viewMode === 'change-orders' && (
        <div className="bento-card col-12" style={{ padding: '20px 22px' }}>
          <div className="card-header-row" style={{ marginBottom: '14px' }}>
            <div>
              <h2 className="card-title">Scope Change Orders (SCO) Governance</h2>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Formal client change requests with cost & timeline impact that officially adjust baseline budgets.
              </div>
            </div>
            <button className="btn-lime" style={{ borderRadius: '9999px', padding: '6px 14px' }} onClick={() => setIsNewScoOpen(true)}>
              <Plus size={14} />
              <span>Raise Scope Change Order</span>
            </button>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>SCO Number & Date</th>
                  <th>Project Code</th>
                  <th>Scope Modification Description</th>
                  <th>Customer Sign-off Ref</th>
                  <th style={{ textAlign: 'right' }}>Cost Impact</th>
                  <th>Schedule Impact</th>
                  <th>Baseline Status</th>
                </tr>
              </thead>
              <tbody>
                {changeOrders.map(sco => (
                  <tr key={sco.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                        {sco.scoNumber}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{sco.date}</div>
                    </td>
                    <td>
                      <span className="status-pill info">{sco.projectCode}</span>
                    </td>
                    <td style={{ fontWeight: 500, color: 'var(--text-main)', maxWidth: '280px' }}>
                      {sco.title}
                    </td>
                    <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      {sco.customerApprovalRef}
                    </td>
                    <td className="cell-amount">
                      <div style={{ fontWeight: 600, color: '#059669' }}>
                        +₹{(sco.costImpact / 100000).toFixed(2)} Lakh
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Baseline Expanded</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>+{sco.scheduleDaysImpact} Working Days</div>
                    </td>
                    <td>
                      <span className={`status-pill ${sco.status === 'Approved & Applied' ? 'completed' : sco.status === 'Rejected' ? 'blocked' : 'warning'}`}>
                        {sco.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 4: Engineering Document Vault */}
      {viewMode === 'vault' && (
        <div className="bento-card col-12" style={{ padding: '20px 22px' }}>
          <div className="card-header-row" style={{ marginBottom: '14px' }}>
            <div>
              <h2 className="card-title">Engineering Document Vault & Compliance DMS</h2>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Immutable document management for CAD drawings, Mill Test Certificates, NDT reports, and FAT sign-offs.
              </div>
            </div>
            <button className="btn-lime" style={{ borderRadius: '9999px', padding: '6px 14px' }} onClick={() => setIsNewDocOpen(true)}>
              <UploadCloud size={14} />
              <span>Upload Document</span>
            </button>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Doc Code & Project</th>
                  <th>Document Title</th>
                  <th>Category</th>
                  <th>Revision Tag</th>
                  <th>Uploaded By & Date</th>
                  <th>File Size</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {vaultDocs.map(doc => (
                  <tr key={doc.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                        {doc.docCode}
                      </div>
                      <span className="status-pill info" style={{ fontSize: '9.5px' }}>{doc.projectCode}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                      {doc.title}
                    </td>
                    <td>
                      <span className="status-pill neutral">
                        {doc.category}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#059669' }}>
                        {doc.revision}
                      </span>
                    </td>
                    <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {doc.uploadedBy} • {doc.date}
                    </td>
                    <td style={{ fontSize: '11px', fontFamily: 'var(--font-family-mono)' }}>
                      {doc.fileSize}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button 
                        className="btn-ghost" 
                        style={{ padding: '4px 8px', fontSize: '11px', border: '1px solid rgba(15,23,42,0.08)', borderRadius: 'var(--radius-sm)' }}
                        onClick={() => setViewingFilePreview({
                          name: doc.title,
                          size: doc.fileSize,
                          type: doc.fileType || detectFileType({ name: doc.title }),
                          dataUrl: doc.fileData,
                          uploadedBy: doc.uploadedBy,
                          uploadedAt: doc.date,
                          contextTitle: `${doc.category} (${doc.projectCode})`
                        })}
                        title="View or download document"
                      >
                        <Download size={12} />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Blocker Modal */}
      <NativeModalDialog
        open={Boolean(blockerModalProj)}
        onClose={() => setBlockerModalProj(null)}
        ariaLabelledBy="proj-blocker-dialog-title"
        className="modal-card"
        style={{ maxWidth: '480px', width: '94vw', padding: 0 }}
      >
        {blockerModalProj && (
          <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh' }}>
            <div className="modal-header">
              <h1 id="proj-blocker-dialog-title">Report Site Blocker for {blockerModalProj.code}</h1>
              <button type="button" className="modal-close-btn" aria-label="Close blocker dialog" onClick={() => setBlockerModalProj(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Blocker Description</label>
                <textarea
                  className="form-textarea"
                  rows={3}
                  placeholder="e.g. Crane breakdown at Bay 2; waiting for replacement hydraulic seal."
                  value={blockerText}
                  onChange={e => setBlockerText(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Attach Mobile Photo / Evidence</label>
                <FileAttachmentPicker
                  value={blockerAttachedFile}
                  onChange={(meta) => {
                    setBlockerAttachedFile(meta);
                    setEvidenceName(meta ? meta.name : '');
                  }}
                  placeholder="Click to attach site photo..."
                  allowCamera={true}
                  compact={false}
                  style={{ width: '100%' }}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setBlockerModalProj(null)}>
                Cancel
              </button>
              <button type="button" className="btn-danger" onClick={handleLogBlocker}>
                Log Blocker & Escalate
              </button>
            </div>
          </div>
        )}
      </NativeModalDialog>

      {/* New Task with Dependency Modal */}
      <NativeModalDialog
        open={isNewTaskOpen}
        onClose={() => setIsNewTaskOpen(false)}
        ariaLabelledBy="proj-task-dialog-title"
        className="modal-card"
        style={{ maxWidth: '520px', width: '94vw', padding: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h1 id="proj-task-dialog-title">Create Task with Predecessor Dependency</h1>
              <button type="button" className="modal-close-btn" aria-label="Close task dialog" onClick={() => setIsNewTaskOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Task Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Hydraulic Pressure Test at 250 Bar"
                  value={newTaskTitle}
                  onChange={e => setNewTaskTitle(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Project Code</label>
                  <select className="form-select" value={newTaskProj} onChange={e => setNewTaskProj(e.target.value)}>
                    {projects.map(p => (
                      <option key={p.id} value={p.code}>{p.code} — {p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Task Assignee</label>
                  <input type="text" className="form-input" value={newTaskOwner} onChange={e => setNewTaskOwner(e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select className="form-select" value={newTaskPriority} onChange={e => setNewTaskPriority(e.target.value as any)}>
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Completion Date</label>
                  <CrmDatePicker aria-label="Completion Date" align="end" value={newTaskDueDate} onChange={setNewTaskDueDate} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Predecessor Task (Must finish first)</label>
                <select className="form-select" value={newTaskPredecessor} onChange={e => setNewTaskPredecessor(e.target.value)}>
                  <option value="">-- No Predecessor (Independent Task) --</option>
                  {tasks.map(t => (
                    <option key={t.id} value={t.taskCode}>{t.taskCode}: {t.title} ({t.column})</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsNewTaskOpen(false)}>Cancel</button>
              <button type="button" className="btn-lime" onClick={handleCreateTask}>Add to Kanban</button>
            </div>
        </div>
      </NativeModalDialog>

      {/* New Scope Change Order Modal */}
      <NativeModalDialog
        open={isNewScoOpen}
        onClose={() => setIsNewScoOpen(false)}
        ariaLabelledBy="proj-sco-dialog-title"
        className="modal-card"
        style={{ maxWidth: '540px', width: '94vw', padding: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <div>
                <h1 id="proj-sco-dialog-title">Raise Scope Change Order (SCO)</h1>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Officially expands approved budget and schedule baseline with client authorization
                </span>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close scope change dialog" onClick={() => setIsNewScoOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Target Project</label>
                <select className="form-select" value={newScoProj} onChange={e => setNewScoProj(e.target.value)}>
                  {projects.map(p => (
                    <option key={p.id} value={p.code}>{p.code} — {p.name}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Scope Modification Title & Details</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="e.g. Client requested extra internal stiffener baffles and hardfacing on wear plates"
                  value={newScoTitle}
                  onChange={e => setNewScoTitle(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Client Approval Reference</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Tata Projects LOI Email ref TP-ENG-CR-901"
                  value={newScoRef}
                  onChange={e => setNewScoRef(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Budget Expansion (+₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newScoCost}
                    onChange={e => setNewScoCost(Number(e.target.value))}
                  />
                  <div style={{ fontSize: '11px', color: '#059669', marginTop: '3px' }}>
                    +₹{(newScoCost / 100000).toFixed(2)} Lakh added to project budget
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Schedule Impact (+Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newScoDays}
                    onChange={e => setNewScoDays(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsNewScoOpen(false)}>Cancel</button>
              <button type="button" className="btn-lime" onClick={handleCreateSco}>Apply Scope Change</button>
            </div>
        </div>
      </NativeModalDialog>

      {/* New Document Modal */}
      <NativeModalDialog
        open={isNewDocOpen}
        onClose={() => setIsNewDocOpen(false)}
        ariaLabelledBy="proj-doc-dialog-title"
        className="modal-card"
        style={{ maxWidth: '480px', width: '94vw', padding: 0 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '88vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h1 id="proj-doc-dialog-title">Upload Technical Document to Vault</h1>
              <button type="button" className="modal-close-btn" aria-label="Close vault upload dialog" onClick={() => setIsNewDocOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Drop or Select Document / CAD Drawing *</label>
                <FileUploadDropzone
                  value={newVaultAttachedFile}
                  onChange={setNewVaultAttachedFile}
                  onFileSelected={(meta) => {
                    if (!newDocTitle) {
                      setNewDocTitle(meta.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '));
                    }
                  }}
                  title="Drag & drop file here or Browse"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Document Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. As-Built Piping & Instrumentation Diagram"
                  value={newDocTitle}
                  onChange={e => setNewDocTitle(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Project Code</label>
                  <select className="form-select" value={newDocProj} onChange={e => setNewDocProj(e.target.value)}>
                    {projects.map(p => (
                      <option key={p.id} value={p.code}>{p.code}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Document Category</label>
                  <select className="form-select" value={newDocCategory} onChange={e => setNewDocCategory(e.target.value as any)}>
                    <option value="CAD Drawing">CAD Drawing (.dwg/.dxf)</option>
                    <option value="Mill Test Certificate">Mill Test Certificate (MTC)</option>
                    <option value="NDT Report">NDT Radiography</option>
                    <option value="FAT Certificate">FAT Certificate</option>
                    <option value="Customer Acceptance">Customer Acceptance</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Revision Number / Tag</label>
                <input type="text" className="form-input" value={newDocRev} onChange={e => setNewDocRev(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsNewDocOpen(false)}>Cancel</button>
              <button type="button" className="btn-lime" onClick={handleUploadDoc}>Save to Vault</button>
            </div>
        </div>
      </NativeModalDialog>

      {/* Project 360° Detail Modal */}
      {selectedProjectForDetail && (
        <ProjectDetailModal
          project={selectedProjectForDetail}
          defaultTab={projectDetailInitialTab}
          onClose={() => {
            setSelectedProjectForDetail(null);
            setProjectDetailInitialTab('overview');
          }}
          onNavigateToTab={onNavigateToTab}
          onAdvanceMilestone={handleAdvanceMilestone}
        />
      )}
      {/* Universal File & Lightbox Preview Modal */}
      <FilePreviewModal
        file={viewingFilePreview}
        onClose={() => setViewingFilePreview(null)}
      />

      {ganttProgressContext && (
        <DailyProgressModal
          open={Boolean(ganttProgressContext)}
          project={ganttProgressContext.project}
          task={ganttProgressContext.task}
          onClose={() => setGanttProgressContext(null)}
          onSaved={(msg) => {
            setProjects(industrialStore.getProjects());
            showToast(msg, 'success');
          }}
        />
      )}
    </div>
  );
};
