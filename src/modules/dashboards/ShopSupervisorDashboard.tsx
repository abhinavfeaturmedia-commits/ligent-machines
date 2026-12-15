import React, { useState } from 'react';
import {
  Layers,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  Camera,
  Receipt,
  Package,
  Check,
  Upload
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { BusinessScope, NavigationIntent, ProjectStageTask } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { DonutVisualCard, HorizontalBarsCard } from '../../components/dashboards/RoleCharts';
import { NativeModalDialog } from '../../components/project-detail/NativeModalDialog';
import { FileUploadDropzone } from '../../components/FileUploadDropzone';
import { AttachedFileMeta } from '../../components/FileAttachmentPicker';
import { useToast } from '../../components/ui/ToastContext';

interface ShopSupervisorDashboardProps {
  businessScope: BusinessScope;
  onNavigateToTab: (target: NavigationIntent | any) => void;
  onOpenSiteExpenseModal?: () => void;
}

export const ShopSupervisorDashboard: React.FC<ShopSupervisorDashboardProps> = ({
  businessScope,
  onNavigateToTab,
  onOpenSiteExpenseModal
}) => {
  const { showToast } = useToast();
  const [, setTick] = useState(0);
  const [quickTaskTarget, setQuickTaskTarget] = useState<{
    projectId: string;
    projectCode: string;
    stageId: string;
    stageTitle: string;
    task: ProjectStageTask;
  } | null>(null);
  const [proofFile, setProofFile] = useState<AttachedFileMeta | null>(null);

  const currentUser = industrialStore.getCurrentUser();
  const projects = industrialStore.getProjects();
  const blockedProjects = projects.filter(p => Boolean(p.mainBlocker));
  const avgProjectProgress = projects.length > 0
    ? projects.reduce((sum, p) => sum + p.progressPercent, 0) / projects.length
    : 0;

  const allStageTasks = projects.flatMap(p =>
    (p.stages || []).flatMap(s =>
      s.tasks.map(t => ({
        projectId: p.id,
        projectCode: p.code,
        projectName: p.name,
        stageId: s.id,
        stageTitle: s.title,
        stageStatus: s.status,
        task: t
      }))
    )
  );

  const completedTasksCount = allStageTasks.filter(item => item.task.completed).length;
  const pendingStageTasks = allStageTasks.filter(item => !item.task.completed);
  const proofRequiredCount = pendingStageTasks.filter(item => item.task.proofRequired).length;
  const attentionCount = blockedProjects.length + proofRequiredCount;

  const handleQuickCompleteTask = (item: typeof pendingStageTasks[number]) => {
    if (item.task.proofRequired) {
      setProofFile(null);
      setQuickTaskTarget(item);
      return;
    }
    const res = industrialStore.toggleStageTask(item.projectId, item.stageId, item.task.id, currentUser.name);
    if (res.success) {
      showToast(`Finished "${item.task.title}" on ${item.projectCode}.`, 'success', 'Task Completed');
      setTick(t => t + 1);
    } else if (res.requiresProof) {
      setProofFile(null);
      setQuickTaskTarget(item);
    }
  };

  const handleSubmitQuickProof = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTarget) return;
    if (!proofFile) {
      showToast('Please attach a real photo or inspection sheet before marking this step done.', 'warning', 'Photo Required');
      return;
    }
    const res = industrialStore.addStageTaskProof(
      quickTaskTarget.projectId,
      quickTaskTarget.stageId,
      quickTaskTarget.task.id,
      {
        name: proofFile.name,
        type: proofFile.type === 'image' ? 'image' : 'report',
        size: proofFile.size || '1.0 MB',
        uploadedBy: currentUser.name,
        alsoSignOff: true,
        fileData: proofFile.dataUrl
      }
    );
    if (res.success) {
      showToast(`Photo saved and "${quickTaskTarget.task.title}" marked done!`, 'success', 'Task Completed');
      setQuickTaskTarget(null);
      setProofFile(null);
      setTick(t => t + 1);
    }
  };

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="Bay Running Smoothly"
        attentionLabel={`${attentionCount} Floor Items Need Attention`}
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong> • Bay: <strong style={{ color: 'var(--text-main)' }}>{businessScope}</strong>
          </span>
        }
        rightActions={
          <>
            {onOpenSiteExpenseModal && (
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
                onClick={onOpenSiteExpenseModal}
              >
                <Receipt size={13} aria-hidden="true" />
                <span>Log Shop Expense</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('inventory')}
            >
              <Package size={13} aria-hidden="true" />
              <span>Check Shelf Stock</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('projects')}
            >
              <span>Open Jobs Board</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </>
        }
        items={[
          {
            id: 'floor-tasks',
            title: 'Tasks To Do',
            subtitle: `${pendingStageTasks.length} steps waiting on floor`,
            icon: <Layers size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab({ tab: 'projects', subTab: 'kanban' })
          },
          {
            id: 'floor-photos',
            title: 'Need Photo Proof',
            subtitle: proofRequiredCount > 0 ? `${proofRequiredCount} tasks need a photo` : 'All proofs uploaded',
            icon: <Camera size={15} aria-hidden="true" />,
            toneBg: proofRequiredCount > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: proofRequiredCount > 0 ? '#d97706' : '#059669',
            onClick: () => {
              const firstProof = pendingStageTasks.find(t => t.task.proofRequired);
              if (firstProof) {
                setProofFile(null);
                setQuickTaskTarget(firstProof);
              } else {
                onNavigateToTab('projects');
              }
            }
          },
          {
            id: 'floor-blockers',
            title: 'Stuck / Blockers',
            subtitle: blockedProjects.length > 0 ? `${blockedProjects.length} jobs stopped` : 'No jobs stopped',
            icon: <AlertTriangle size={15} aria-hidden="true" />,
            toneBg: blockedProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: blockedProjects.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'projects', statusFilter: blockedProjects.length > 0 ? 'at-risk' : 'all' })
          }
        ]}
      />

      {/* PART 2A: 4 Simple Floor Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'bay-jobs',
            label: 'Jobs in Your Bay',
            value: `${projects.length} Active`,
            sublabel: `Assigned to ${businessScope}`,
            badgeText: businessScope,
            badgeTone: 'completed',
            icon: <Layers size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'bay-tasks',
            label: 'Tasks Left To Do',
            value: `${pendingStageTasks.length} Tasks`,
            sublabel: `${proofRequiredCount} need photo proof`,
            badgeText: `${proofRequiredCount} Photos`,
            badgeTone: proofRequiredCount > 0 ? 'warning' : 'info',
            icon: <Camera size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          },
          {
            id: 'bay-blockers',
            label: 'Floor Blockers',
            value: `${blockedProjects.length} Stopped`,
            sublabel: blockedProjects.length > 0 ? blockedProjects.slice(0, 2).map(p => p.code).join(', ') : 'All work bays clear',
            badgeText: blockedProjects.length > 0 ? 'Needs Fix' : 'Clear',
            badgeTone: blockedProjects.length > 0 ? 'alert' : 'completed',
            icon: <AlertTriangle size={14} aria-hidden="true" />,
            iconBg: blockedProjects.length > 0 ? '#fef2f2' : '#ecfdf5',
            iconColor: blockedProjects.length > 0 ? '#dc2626' : '#059669'
          },
          {
            id: 'bay-progress',
            label: 'Average Progress',
            value: `${avgProjectProgress.toFixed(0)}%`,
            sublabel: 'Overall stage completion in bay',
            badgeText: 'Shift Live',
            badgeTone: 'completed',
            icon: <CheckCircle size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          }
        ]}
      />

      {/* PART 2B: 2 Simple Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <HorizontalBarsCard
          colSpan="col-7"
          title="Job Progress in Your Bay"
          subtitle="Tap any job bar to see its work steps"
          actionLabel="Task Board"
          onAction={() => onNavigateToTab({ tab: 'projects', subTab: 'kanban' })}
          emptyText="No jobs currently assigned to your bay."
          rows={projects.map(p => ({
            id: p.id,
            label: `${p.code} — ${p.name}`,
            sublabel: `Current step: ${p.currentMilestone}`,
            valueText: `${p.progressPercent}% Done`,
            percent: p.progressPercent,
            color: p.status === 'At Risk' ? '#dc2626' : '#059669',
            statusText: p.mainBlocker ? 'Blocked' : p.status,
            statusTone: p.mainBlocker || p.status === 'At Risk' ? 'alert' : 'completed',
            onClick: () => onNavigateToTab({ tab: 'projects', projectCode: p.code })
          }))}
        />

        <DonutVisualCard
          colSpan="col-5"
          title="Today's Shift Ring"
          subtitle="Tasks finished vs. waiting"
          centerValue={`${completedTasksCount}/${allStageTasks.length}`}
          centerLabel="Done"
          actionLabel="Live Gantt"
          onAction={() => onNavigateToTab({ tab: 'projects', subTab: 'gantt' })}
          segments={[
            { label: 'Finished', value: completedTasksCount, color: '#059669', sublabel: `${completedTasksCount} done` },
            { label: 'To Do Today', value: Math.max(0, pendingStageTasks.length - proofRequiredCount), color: '#0284c7', sublabel: `${Math.max(0, pendingStageTasks.length - proofRequiredCount)} open` },
            { label: 'Need Photo Proof', value: proofRequiredCount, color: '#d97706', sublabel: `${proofRequiredCount} photo` }
          ]}
        />
      </div>

      {/* PART 3: Next Floor Tasks (1-Tap Mark Done + Photo!) */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Next Floor Tasks (1-Tap Complete)</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Mark steps done or snap a photo right from here—no extra tabs needed
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab({ tab: 'projects', subTab: 'kanban' })}
            >
              All Tasks →
            </button>
          </div>

          {pendingStageTasks.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', background: '#f0fdf4', borderRadius: 'var(--radius-sm)', color: '#166534', fontSize: '12.5px' }}>
              All floor tasks in your bay are finished!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {pendingStageTasks.slice(0, 5).map(item => (
                <div
                  key={`${item.projectCode}-${item.task.id}`}
                  style={{
                    background: '#faf6f3',
                    border: '1px solid rgba(94,32,4,0.08)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ minInlineSize: 0, flex: '1 1 200px' }}>
                    <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>{item.task.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {item.projectCode} • {item.stageTitle}
                      {item.task.proofRequired && (
                        <span style={{ marginLeft: '6px', color: '#c2410c', fontWeight: 600 }}>• Photo Needed</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn-lime"
                      style={{ fontSize: '11px', padding: '5px 11px', borderRadius: '9999px' }}
                      onClick={() => handleQuickCompleteTask(item)}
                    >
                      {item.task.proofRequired ? (
                        <>
                          <Camera size={12} aria-hidden="true" />
                          <span>Add Photo &amp; Done</span>
                        </>
                      ) : (
                        <>
                          <Check size={12} aria-hidden="true" />
                          <span>Mark Done</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '11px', padding: '5px 9px' }}
                      onClick={() => onNavigateToTab({ tab: 'projects', projectCode: item.projectCode })}
                    >
                      Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Bay Blockers &amp; Help Needed</h2>
          </div>

          {blockedProjects.length === 0 ? (
            <div style={{ background: '#f0fdf4', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 'var(--radius-sm)', padding: '14px', fontSize: '12px', color: '#166534' }}>
              No jobs are stopped in your bay right now.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {blockedProjects.map(p => (
                <div key={p.id} style={{ background: '#fef2f2', border: '1px solid rgba(239, 68, 68, 0.22)', borderRadius: 'var(--radius-sm)', padding: '11px' }}>
                  <div style={{ fontWeight: 600, fontSize: '12px', color: '#991b1b' }}>
                    {p.code} — {p.name}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#b91c1c', marginTop: '3px' }}>{p.mainBlocker}</div>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ marginTop: '7px', fontSize: '11px', padding: '4px 10px' }}
                    onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
                  >
                    Update / Clear Problem →
                  </button>
                </div>
              ))}
            </div>
          )}

          <div style={{ background: '#faf6f3', border: '1px solid rgba(94,32,4,0.08)', borderRadius: 'var(--radius-sm)', padding: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: 600 }}>Need Parts From Warehouse?</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Check shelf stock or ask Buyer</div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '5px 10px', flexShrink: 0 }}
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions', openCreateModal: true })}
            >
              Request Item
            </button>
          </div>
        </article>
      </div>

      {/* 1-Tap Photo Proof & Complete Dialog */}
      {quickTaskTarget && (
        <NativeModalDialog
          open={Boolean(quickTaskTarget)}
          onClose={() => setQuickTaskTarget(null)}
          ariaLabelledBy="quick-floor-proof-title"
          style={{ maxWidth: '500px' }}
        >
          <form onSubmit={handleSubmitQuickProof}>
            <div className="modal-header">
              <div>
                <h1 id="quick-floor-proof-title" style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>
                  Add Photo &amp; Finish Task
                </h1>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  {quickTaskTarget.projectCode} • {quickTaskTarget.task.title}
                </p>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close photo dialog" onClick={() => setQuickTaskTarget(null)}>
                ×
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <FileUploadDropzone
                title="Upload Photo or Inspection Sheet"
                description="Take a clear photo of the finished step or upload PDF/image"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                value={proofFile}
                onChange={setProofFile}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setQuickTaskTarget(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-lime" disabled={!proofFile} style={{ opacity: proofFile ? 1 : 0.6 }}>
                <Upload size={14} aria-hidden="true" />
                <span>Save Photo &amp; Mark Done</span>
              </button>
            </div>
          </form>
        </NativeModalDialog>
      )}
    </div>
  );
};
