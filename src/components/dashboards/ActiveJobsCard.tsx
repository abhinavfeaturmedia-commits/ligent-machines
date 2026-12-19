import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Compass } from 'lucide-react';
import { BusinessUnit, Project } from '../../types';
import { formatSmartInr, getVerticalCode, getVerticalColor, pluralize } from './dashboardFormat';

type JobStageFilter = 'all' | 'planning' | 'active' | 'at-risk';

interface ActiveJobsCardProps {
  projects: Project[];
  businessUnits: BusinessUnit[];
  scopeLabel: string;
  isConsolidated: boolean;
  onNavigateToTab: (intent: any) => void;
}

export const ActiveJobsCard: React.FC<ActiveJobsCardProps> = React.memo(({
  projects,
  businessUnits,
  scopeLabel,
  isConsolidated,
  onNavigateToTab,
}) => {
  const [filter, setFilter] = useState<JobStageFilter>('all');

  const unitColorMap = useMemo(() => {
    const m = new Map<string, string>();
    businessUnits.forEach(u => m.set(u.name, u.color));
    return m;
  }, [businessUnits]);

  const counts = useMemo(() => {
    const planning = projects.filter(p => p.status === 'Planning').length;
    const atRisk = projects.filter(
      p => p.status === 'At Risk' || (p.budgetApproved > 0 && p.actualCost + p.committedCost > p.budgetApproved)
    ).length;
    const active = projects.filter(p => p.status === 'Active' || p.status === 'Under Review').length;
    const completed = projects.filter(p => p.status === 'Completed' || p.status === 'Closed').length;
    return { planning, active, atRisk, completed };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (filter === 'planning') return projects.filter(p => p.status === 'Planning');
    if (filter === 'active') return projects.filter(p => p.status === 'Active' || p.status === 'Under Review');
    if (filter === 'at-risk') {
      return projects.filter(
        p => p.status === 'At Risk' || (p.budgetApproved > 0 && p.actualCost + p.committedCost > p.budgetApproved)
      );
    }
    return projects;
  }, [projects, filter]);

  const stageTotal = Math.max(1, counts.planning + counts.active + counts.atRisk + counts.completed);

  return (
    <article className="bento-card col-7 dash-chart-card">
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">Active Jobs Progress</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Work done and budget used for every workshop &amp; site job
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost dash-chip-link"
          onClick={() => onNavigateToTab('projects')}
        >
          <span>All Jobs ({projects.length})</span>
          <ArrowRight size={12} aria-hidden="true" />
        </button>
      </div>

      {/* Stage distribution capsule bar */}
      {projects.length > 0 && (
        <div className="dash-stage-overview">
          <div className="dash-stage-capsule" role="img" aria-label={`Jobs by stage: ${counts.planning} planning, ${counts.active} active, ${counts.atRisk} at risk, ${counts.completed} completed`}>
            {counts.planning > 0 && (
              <div style={{ flexGrow: counts.planning / stageTotal, background: '#0284c7' }} title={`${counts.planning} Planning`} />
            )}
            {counts.active > 0 && (
              <div style={{ flexGrow: counts.active / stageTotal, background: '#059669' }} title={`${counts.active} Active`} />
            )}
            {counts.atRisk > 0 && (
              <div style={{ flexGrow: counts.atRisk / stageTotal, background: '#dc2626' }} title={`${counts.atRisk} At Risk`} />
            )}
            {counts.completed > 0 && (
              <div style={{ flexGrow: counts.completed / stageTotal, background: '#5e2004' }} title={`${counts.completed} Completed`} />
            )}
          </div>

          <div className="dash-filter-pills" role="group" aria-label="Filter jobs by stage">
            {([
              { id: 'all', label: `All (${projects.length})` },
              { id: 'planning', label: `Planning (${counts.planning})`, dot: '#0284c7' },
              { id: 'active', label: `Active (${counts.active})`, dot: '#059669' },
              { id: 'at-risk', label: `At Risk (${counts.atRisk})`, dot: '#dc2626' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                type="button"
                className={`dash-filter-chip${filter === tab.id ? ' is-active' : ''}`}
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
              >
                {'dot' in tab && tab.dot && (
                  <span className="dash-filter-dot" style={{ background: tab.dot }} aria-hidden="true" />
                )}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Jobs List or Calm Empty State */}
      {projects.length === 0 ? (
        <div className="dash-empty-box">
          <div className="dash-empty-icon">
            <Compass size={16} aria-hidden="true" />
          </div>
          <strong>No jobs in {isConsolidated ? 'any division' : scopeLabel} yet</strong>
          <span>Verify a customer purchase order from Sales &amp; Quotes to launch a live project here.</span>
          <button
            type="button"
            className="btn-secondary dash-empty-cta"
            onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'customer-pos' })}
          >
            Go to Customer POs
          </button>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="dash-quiet-note" style={{ textAlign: 'center', padding: '18px' }}>
          No jobs currently in this stage.{' '}
          <button type="button" className="btn-ghost dash-inline-link" onClick={() => setFilter('all')}>
            Show all {projects.length} {pluralize(projects.length, 'job')}
          </button>
        </div>
      ) : (
        <div className="dash-jobs-stack">
          {filteredProjects.slice(0, 4).map(p => {
            const used = p.actualCost + p.committedCost;
            const hasBudget = p.budgetApproved > 0;
            const budgetPct = hasBudget ? Math.min(100, Math.round((used / p.budgetApproved) * 100)) : 0;
            const overBudget = hasBudget && used > p.budgetApproved;
            const vColor = unitColorMap.get(p.vertical) || getVerticalColor(p.vertical);
            const vCode = getVerticalCode(p.vertical);
            const statusTone = overBudget || p.status === 'At Risk'
              ? 'alert'
              : p.status === 'Completed' || p.status === 'Closed'
                ? 'completed'
                : p.status === 'Active'
                  ? 'completed'
                  : 'info';

            return (
              <button
                key={p.id}
                type="button"
                className="exec-project-item dash-job-card"
                onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
              >
                <div className="dash-job-head">
                  <div className="dash-job-title-wrap">
                    <span
                      className="dash-job-vcode"
                      style={{ color: vColor, borderColor: `${vColor}40`, background: `${vColor}12` }}
                    >
                      {vCode}
                    </span>
                    <strong className="dash-truncate" style={{ fontSize: '13px', color: 'var(--text-main)' }}>
                      {p.name}
                    </strong>
                  </div>
                  <span className={`status-pill ${statusTone}`} style={{ fontSize: '10px', flexShrink: 0 }}>
                    {overBudget ? 'Over Budget' : p.status}
                  </span>
                </div>

                <div className="dash-job-meta">
                  <span className="dash-truncate">
                    {p.customerName} · Next: <strong style={{ color: 'var(--text-secondary)' }}>{p.currentMilestone}</strong>
                  </span>
                  {p.targetDate && (
                    <span className="dash-job-due">Due {p.targetDate}</span>
                  )}
                </div>

                {p.mainBlocker && (
                  <div className="dash-job-blocker">
                    <AlertTriangle size={11} aria-hidden="true" />
                    <span className="dash-truncate">Blocker: {p.mainBlocker}</span>
                  </div>
                )}

                <div className="dash-job-meters">
                  <div className="dash-job-meter">
                    <div className="dash-job-meter-label">
                      <span>Work Done</span>
                      <strong>{p.progressPercent}%</strong>
                    </div>
                    <div className="dash-rank-track" style={{ blockSize: '5px' }}>
                      <div
                        className="dash-rank-fill"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(100, p.progressPercent)) / 100})`,
                          background: p.status === 'At Risk' ? '#d97706' : '#059669',
                        }}
                      />
                    </div>
                  </div>
                  <div className="dash-job-meter">
                    <div className="dash-job-meter-label">
                      <span>Budget Used</span>
                      <strong style={{ color: overBudget ? '#b91c1c' : undefined }}>
                        {hasBudget ? `${formatSmartInr(used)} / ${formatSmartInr(p.budgetApproved)}` : 'Setup pending'}
                      </strong>
                    </div>
                    <div className="dash-rank-track" style={{ blockSize: '5px' }}>
                      <div
                        className="dash-rank-fill"
                        style={{
                          transform: `scaleX(${budgetPct / 100})`,
                          background: overBudget ? '#dc2626' : budgetPct > 85 ? '#d97706' : '#0284c7',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}

          {filteredProjects.length > 4 && (
            <button
              type="button"
              className="btn-ghost dash-inline-link"
              style={{ alignSelf: 'center', fontSize: '11.5px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab('projects')}
            >
              View {filteredProjects.length - 4} more {pluralize(filteredProjects.length - 4, 'job')} →
            </button>
          )}
        </div>
      )}
    </article>
  );
});
