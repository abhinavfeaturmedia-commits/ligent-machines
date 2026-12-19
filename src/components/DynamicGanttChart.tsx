import React, { useMemo, useState } from 'react';
import { Project, ProjectTask } from '../types';

export type GanttGranularity = 'day' | 'week' | 'month';

interface DynamicGanttChartProps {
  project: Project;
  onSelectTaskForProgress?: (task: ProjectTask) => void;
  title?: string;
}

interface TimeSlot {
  id: string;
  label: string;
  tooltip: string;
  startMs: number;
  endMs: number;
  subBg: string;
}

interface TopGroup {
  id: string;
  label: string;
  colSpan: number;
  headerBg: string;
  subBg: string;
}

interface SimpleGanttGroup {
  id: string;
  title: string;
  tasks: Array<{
    id: string;
    title: string;
    progress: number;
    startDate: string;
    dueDate: string;
    status: ProjectTask['status'];
    rawTask?: ProjectTask;
  }>;
}

const GROUP_PALETTE = [
  { headerBg: '#5e2004', subBg: '#f6ede6' }, // Deep Mahogany & Porcelain
  { headerBg: '#9a3412', subBg: '#fff1e8' }, // Terracotta & Peach Cream
  { headerBg: '#6b4c3b', subBg: '#f4ebe5' }, // Warm Walnut & Stone
  { headerBg: '#44403c', subBg: '#f2f0ee' }, // Warm Charcoal & Sand
];

function toDateMs(dateStr?: string): number {
  if (!dateStr) return Date.now();
  const parsed = new Date(`${dateStr}T00:00:00`).getTime();
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

function getBarColor(status: ProjectTask['status'], dueDate: string, todayStr: string): string {
  if (status === 'Completed') return '#15803d'; // Done (Green)
  if (status === 'Blocked' || (dueDate && dueDate < todayStr)) return '#dc2626'; // Delayed / Stuck (Red)
  if (status === 'In Progress' || status === 'Under Review') return '#0284c7'; // Working Now (Blue)
  return '#d97706'; // Waiting / Planned (Amber)
}

export const DynamicGanttChart: React.FC<DynamicGanttChartProps> = ({
  project,
  onSelectTaskForProgress,
  title,
}) => {
  const [granularity, setGranularity] = useState<GanttGranularity>('week');
  const todayStr = new Date().toISOString().split('T')[0];

  // Build simple Main Task (Group) -> Subtask hierarchy
  const groups: SimpleGanttGroup[] = useMemo(() => {
    const planTasks = project.planTasks || [];
    const milestones = project.milestones || [];

    if (planTasks.length > 0) {
      const result: SimpleGanttGroup[] = [];
      const usedIds = new Set<string>();

      for (const ms of milestones) {
        const msTasks = planTasks.filter(t => t.milestoneId === ms.id);
        if (msTasks.length > 0) {
          result.push({
            id: ms.id,
            title: ms.title,
            tasks: msTasks.map(t => {
              usedIds.add(t.id);
              return {
                id: t.id,
                title: t.title,
                progress: t.status === 'Completed' ? 100 : (t.progressPercent || 0),
                startDate: t.startDate || project.startDate,
                dueDate: t.dueDate || project.targetDate,
                status: t.status,
                rawTask: t,
              };
            }),
          });
        }
      }

      const ungrouped = planTasks.filter(t => !usedIds.has(t.id));
      if (ungrouped.length > 0) {
        result.push({
          id: 'other-tasks',
          title: project.currentMilestone || 'Project Activities',
          tasks: ungrouped.map(t => ({
            id: t.id,
            title: t.title,
            progress: t.status === 'Completed' ? 100 : (t.progressPercent || 0),
            startDate: t.startDate || project.startDate,
            dueDate: t.dueDate || project.targetDate,
            status: t.status,
            rawTask: t,
          })),
        });
      }

      return result;
    }

    // Fallback to project.stages when planTasks hasn't been created yet
    const stages = project.stages || [];
    return stages
      .filter(s => (s.tasks || []).length > 0)
      .map(st => ({
        id: st.id,
        title: st.title,
        tasks: (st.tasks || []).map(stTask => {
          const stStatus: ProjectTask['status'] = stTask.completed
            ? 'Completed'
            : st.status === 'In Progress'
              ? 'In Progress'
              : 'Not Started';
          const fallbackTask: ProjectTask = {
            id: stTask.id,
            projectId: project.id,
            milestoneId: st.id,
            title: stTask.title,
            department: project.vertical,
            owner: stTask.assignedTo || project.owner,
            assignees: stTask.assignees || (stTask.assignedTo ? [stTask.assignedTo] : []),
            status: stStatus,
            priority: 'Medium',
            startDate: stTask.startDate || project.startDate,
            dueDate: stTask.dueDate || project.targetDate,
            durationDays: 1,
            progressPercent: stTask.completed ? 100 : 0,
            proofRequired: stTask.proofRequired,
            proofAttachments: stTask.proofAttachments,
          };
          return {
            id: stTask.id,
            title: stTask.title,
            progress: stTask.completed ? 100 : 0,
            startDate: stTask.startDate || project.startDate,
            dueDate: stTask.dueDate || project.targetDate,
            status: stStatus,
            rawTask: fallbackTask,
          };
        }),
      }));
  }, [project]);

  const allTasks = useMemo(() => groups.flatMap(g => g.tasks), [groups]);

  // Build 2-row headers + time slots for Day, Week, or Month view
  const { topGroups, slots, slotWidthPx } = useMemo(() => {
    const timestamps = allTasks.flatMap(t => [toDateMs(t.startDate), toDateMs(t.dueDate)]);
    if (project.startDate) timestamps.push(toDateMs(project.startDate));
    if (project.targetDate) timestamps.push(toDateMs(project.targetDate));

    const minMs = timestamps.length > 0 ? Math.min(...timestamps) : Date.now();
    const maxMs = timestamps.length > 0 ? Math.max(...timestamps) : Date.now();
    const minDate = new Date(minMs);
    const maxDate = new Date(maxMs);

    if (granularity === 'day') {
      const startDay = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
      const diffDays = Math.ceil((maxDate.getTime() - startDay.getTime()) / 86400000) + 1;
      const dayCount = Math.max(14, Math.min(45, diffDays));

      const daySlots: TimeSlot[] = [];
      const monthBuckets: Array<{ key: string; label: string; count: number }> = [];

      for (let i = 0; i < dayCount; i++) {
        const d = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i);
        const y = d.getFullYear();
        const mo = d.getMonth();
        const key = `${y}-${mo}`;

        let bucket = monthBuckets[monthBuckets.length - 1];
        if (!bucket || bucket.key !== key) {
          bucket = {
            key,
            label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
            count: 0,
          };
          monthBuckets.push(bucket);
        }
        bucket.count += 1;

        const palette = GROUP_PALETTE[(monthBuckets.length - 1) % GROUP_PALETTE.length];
        daySlots.push({
          id: `day-${y}-${mo}-${d.getDate()}`,
          label: String(d.getDate()),
          tooltip: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
          startMs: new Date(y, mo, d.getDate(), 0, 0, 0).getTime(),
          endMs: new Date(y, mo, d.getDate(), 23, 59, 59).getTime(),
          subBg: palette.subBg,
        });
      }

      const top: TopGroup[] = monthBuckets.map((b, idx) => {
        const palette = GROUP_PALETTE[idx % GROUP_PALETTE.length];
        return {
          id: b.key,
          label: b.label,
          colSpan: b.count,
          headerBg: palette.headerBg,
          subBg: palette.subBg,
        };
      });

      return { topGroups: top, slots: daySlots, slotWidthPx: 28 };
    }

    if (granularity === 'month') {
      const startYear = minDate.getFullYear();
      const startMonth = minDate.getMonth();
      const rawMonths = (maxDate.getFullYear() - startYear) * 12 + (maxDate.getMonth() - startMonth) + 1;
      const monthCount = Math.max(6, Math.min(12, rawMonths));

      const monthSlots: TimeSlot[] = [];
      const yearBuckets: Array<{ key: string; label: string; count: number }> = [];

      for (let m = 0; m < monthCount; m++) {
        const d = new Date(startYear, startMonth + m, 1);
        const y = d.getFullYear();
        const mo = d.getMonth();
        const lastDay = new Date(y, mo + 1, 0).getDate();
        const yKey = String(y);

        let bucket = yearBuckets[yearBuckets.length - 1];
        if (!bucket || bucket.key !== yKey) {
          bucket = { key: yKey, label: yKey, count: 0 };
          yearBuckets.push(bucket);
        }
        bucket.count += 1;

        const palette = GROUP_PALETTE[(yearBuckets.length - 1) % GROUP_PALETTE.length];
        monthSlots.push({
          id: `month-${y}-${mo}`,
          label: d.toLocaleDateString('en-IN', { month: 'short' }),
          tooltip: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
          startMs: new Date(y, mo, 1, 0, 0, 0).getTime(),
          endMs: new Date(y, mo, lastDay, 23, 59, 59).getTime(),
          subBg: palette.subBg,
        });
      }

      const top: TopGroup[] = yearBuckets.map((b, idx) => {
        const palette = GROUP_PALETTE[idx % GROUP_PALETTE.length];
        return {
          id: b.key,
          label: b.label,
          colSpan: b.count,
          headerBg: palette.headerBg,
          subBg: palette.subBg,
        };
      });

      return { topGroups: top, slots: monthSlots, slotWidthPx: 54 };
    }

    // Default: Week view (Months -> Weeks 1, 2, 3, 4)
    const startYear = minDate.getFullYear();
    const startMonth = minDate.getMonth();
    const rawMonthCount = (maxDate.getFullYear() - startYear) * 12 + (maxDate.getMonth() - startMonth) + 1;
    const monthCount = Math.max(3, Math.min(6, rawMonthCount));

    const top: TopGroup[] = [];
    const weekSlots: TimeSlot[] = [];

    for (let m = 0; m < monthCount; m++) {
      const d = new Date(startYear, startMonth + m, 1);
      const y = d.getFullYear();
      const mo = d.getMonth();
      const lastDay = new Date(y, mo + 1, 0).getDate();
      const palette = GROUP_PALETTE[m % GROUP_PALETTE.length];
      const monthLabel = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

      top.push({
        id: `${y}-${mo}`,
        label: monthLabel,
        colSpan: 4,
        headerBg: palette.headerBg,
        subBg: palette.subBg,
      });

      const ranges: Array<[1 | 2 | 3 | 4, number, number]> = [
        [1, 1, 7],
        [2, 8, 14],
        [3, 15, 21],
        [4, 22, lastDay],
      ];

      ranges.forEach(([weekNum, sDay, eDay]) => {
        weekSlots.push({
          id: `${y}-${mo}-w${weekNum}`,
          label: String(weekNum),
          tooltip: `${monthLabel} • Week ${weekNum} (${sDay}–${eDay})`,
          startMs: new Date(y, mo, sDay, 0, 0, 0).getTime(),
          endMs: new Date(y, mo, eDay, 23, 59, 59).getTime(),
          subBg: palette.subBg,
        });
      });
    }

    return { topGroups: top, slots: weekSlots, slotWidthPx: 36 };
  }, [allTasks, project.startDate, project.targetDate, granularity]);

  const completedCount = allTasks.filter(t => t.progress === 100 || t.status === 'Completed').length;

  return (
    <section className="pdm-section" aria-label={`Gantt schedule for ${project.name}`}>
      {/* Clean Header + Simple Day / Week / Month Switcher */}
      <div className="pdm-section-head">
        <div>
          <h3 className="pdm-section-title" style={{ margin: 0 }}>
            {title || `${project.name} (${project.code})`}
          </h3>
          <p className="pdm-section-sub">
            {onSelectTaskForProgress
              ? 'Click any scheduled bar or activity name to record daily progress'
              : 'Execution timeline across project stages'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span
            className={`pill-badge tabular-nums ${project.progressPercent === 100 ? 'pill-green' : 'pill-neutral'}`}
          >
            {completedCount}/{allTasks.length} Done ({project.progressPercent}%)
          </span>

          <div className="apple-segmented-group" role="tablist" aria-label="Gantt view period">
            {(
              [
                { id: 'day', label: 'Day' },
                { id: 'week', label: 'Week' },
                { id: 'month', label: 'Month' },
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={granularity === opt.id}
                className={`apple-segmented-btn ${granularity === opt.id ? 'active' : ''}`}
                onClick={() => setGranularity(opt.id)}
                style={{ fontSize: '11.5px', padding: '5px 12px' }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {groups.length === 0 || allTasks.length === 0 ? (
        <div className="pdm-empty">
          No tasks scheduled for this project yet.
        </div>
      ) : (
        <div
          className="pdm-table-wrap"
          tabIndex={0}
          role="region"
          aria-label={`Simple ${granularity} Gantt schedule for ${project.name}`}
        >
          <table
            style={{
              width: '100%',
              minWidth: `${316 + slots.length * slotWidthPx}px`,
              borderCollapse: 'collapse',
              tableLayout: 'fixed',
              fontSize: '12px',
            }}
          >
            <thead>
              <tr>
                <th
                  scope="col"
                  rowSpan={2}
                  style={{
                    width: '230px',
                    position: 'sticky',
                    left: 0,
                    zIndex: 3,
                    background: '#4a1c08',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '12.5px',
                    textAlign: 'left',
                    padding: '10px 14px',
                    borderRight: '1px solid rgba(255, 255, 255, 0.2)',
                    borderBottom: '1px solid rgba(94, 32, 4, 0.16)',
                  }}
                >
                  Activity
                </th>
                <th
                  scope="col"
                  rowSpan={2}
                  style={{
                    width: '86px',
                    position: 'sticky',
                    left: '230px',
                    zIndex: 3,
                    background: '#6f371d',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '12.5px',
                    textAlign: 'center',
                    padding: '10px 8px',
                    borderRight: '1px solid rgba(255, 255, 255, 0.25)',
                    borderBottom: '1px solid rgba(94, 32, 4, 0.16)',
                  }}
                >
                  Progress
                </th>
                {topGroups.map(tg => (
                  <th
                    key={tg.id}
                    scope="colgroup"
                    colSpan={tg.colSpan}
                    style={{
                      background: tg.headerBg,
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '12px',
                      textAlign: 'center',
                      padding: '7px 4px',
                      borderRight: '1px solid rgba(255, 255, 255, 0.22)',
                    }}
                  >
                    {tg.label}
                  </th>
                ))}
              </tr>
              <tr>
                {slots.map(slot => (
                  <th
                    key={slot.id}
                    scope="col"
                    style={{
                      background: slot.subBg,
                      color: 'var(--color-primary-dark)',
                      fontWeight: 700,
                      fontSize: granularity === 'day' ? '10.5px' : '11px',
                      textAlign: 'center',
                      padding: '5px 2px',
                      borderRight: '1px solid rgba(94, 32, 4, 0.08)',
                      borderBottom: '1px solid rgba(94, 32, 4, 0.12)',
                    }}
                    title={slot.tooltip}
                  >
                    {slot.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map(grp => (
                <React.Fragment key={grp.id}>
                  {/* Main Task / Stage Group Row */}
                  <tr style={{ background: '#f6efe9' }}>
                    <td
                      style={{
                        position: 'sticky',
                        left: 0,
                        zIndex: 2,
                        background: '#f6efe9',
                        padding: '8px 14px',
                        fontWeight: 700,
                        color: 'var(--color-primary-dark)',
                        borderRight: '1px solid rgba(94, 32, 4, 0.1)',
                        borderBottom: '1px solid rgba(94, 32, 4, 0.1)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={grp.title}
                    >
                      {grp.title}
                    </td>
                    <td
                      style={{
                        position: 'sticky',
                        left: '230px',
                        zIndex: 2,
                        background: '#f6efe9',
                        padding: '8px',
                        borderRight: '1px solid rgba(94, 32, 4, 0.14)',
                        borderBottom: '1px solid rgba(94, 32, 4, 0.1)',
                      }}
                    />
                    {slots.map(slot => (
                      <td
                        key={`${grp.id}-${slot.id}`}
                        style={{
                          borderRight: '1px solid rgba(94, 32, 4, 0.06)',
                          borderBottom: '1px solid rgba(94, 32, 4, 0.1)',
                        }}
                      />
                    ))}
                  </tr>

                  {/* Subtask Rows */}
                  {grp.tasks.map(t => {
                    const startMs = toDateMs(t.startDate);
                    const endMs = Math.max(startMs, toDateMs(t.dueDate));
                    const barColor = getBarColor(t.status, t.dueDate, todayStr);

                    const activeSlotIds = new Set<string>();
                    slots.forEach(slot => {
                      if (startMs <= slot.endMs && endMs >= slot.startMs) {
                        activeSlotIds.add(slot.id);
                      }
                    });
                    if (activeSlotIds.size === 0 && slots.length > 0) {
                      const idx = startMs < slots[0].startMs ? 0 : slots.length - 1;
                      activeSlotIds.add(slots[idx].id);
                    }

                    const isInteractive = Boolean(onSelectTaskForProgress && t.rawTask);

                    return (
                      <tr key={t.id} style={{ background: '#ffffff' }}>
                        <td
                          style={{
                            position: 'sticky',
                            left: 0,
                            zIndex: 2,
                            background: '#ffffff',
                            padding: '8px 12px 8px 18px',
                            color: 'var(--text-main)',
                            borderRight: '1px solid rgba(94, 32, 4, 0.085)',
                            borderBottom: '1px solid rgba(94, 32, 4, 0.065)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={`${t.title} (${t.startDate} → ${t.dueDate})`}
                        >
                          {isInteractive ? (
                            <button
                              type="button"
                              onClick={() => onSelectTaskForProgress?.(t.rawTask!)}
                              style={{
                                textAlign: 'left',
                                width: '100%',
                                color: 'var(--color-primary-dark)',
                                fontWeight: 500,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {t.title}
                            </button>
                          ) : (
                            <span>{t.title}</span>
                          )}
                        </td>
                        <td
                          className="tabular-nums"
                          style={{
                            position: 'sticky',
                            left: '230px',
                            zIndex: 2,
                            background: '#ffffff',
                            padding: '8px 10px',
                            color: t.progress === 100 ? '#15803d' : 'var(--text-secondary)',
                            fontWeight: 700,
                            textAlign: 'center',
                            borderRight: '1px solid rgba(94, 32, 4, 0.14)',
                            borderBottom: '1px solid rgba(94, 32, 4, 0.065)',
                          }}
                        >
                          {t.progress}%
                        </td>
                        {slots.map((slot, idx) => {
                          const isFilled = activeSlotIds.has(slot.id);
                          const hasPrev = idx > 0 && activeSlotIds.has(slots[idx - 1].id);
                          const hasNext = idx < slots.length - 1 && activeSlotIds.has(slots[idx + 1].id);
                          const leftCap = !hasPrev;
                          const rightCap = !hasNext;

                          return (
                            <td
                              key={`${t.id}-${slot.id}`}
                              style={{
                                padding: 0,
                                height: '34px',
                                background: '#ffffff',
                                borderRight: '1px solid rgba(94, 32, 4, 0.055)',
                                borderBottom: '1px solid rgba(94, 32, 4, 0.065)',
                              }}
                            >
                              {isFilled && (
                                <div
                                  style={{
                                    height: '18px',
                                    marginTop: '8px',
                                    marginLeft: leftCap ? '4px' : 0,
                                    marginRight: rightCap ? '4px' : 0,
                                    background: barColor,
                                    borderTopLeftRadius: leftCap ? '6px' : 0,
                                    borderBottomLeftRadius: leftCap ? '6px' : 0,
                                    borderTopRightRadius: rightCap ? '6px' : 0,
                                    borderBottomRightRadius: rightCap ? '6px' : 0,
                                    overflow: 'hidden',
                                  }}
                                >
                                  {isInteractive && (
                                    <button
                                      type="button"
                                      aria-label={`Update ${t.title} (${t.progress}%)`}
                                      title={`${t.title}: ${t.progress}% (${t.startDate} → ${t.dueDate}) — Click to update`}
                                      onClick={() => onSelectTaskForProgress?.(t.rawTask!)}
                                      style={{
                                        display: 'block',
                                        width: '100%',
                                        height: '100%',
                                        background: 'transparent',
                                        borderRadius: 0,
                                      }}
                                    />
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Clean Centered 4-Item Legend */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '20px',
          flexWrap: 'wrap',
          fontSize: '11.5px',
          color: 'var(--text-secondary)',
          paddingTop: '2px',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ width: '20px', height: '9px', background: '#15803d', display: 'inline-block', borderRadius: '9999px' }} aria-hidden="true" />
          <span>Done (100%)</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ width: '20px', height: '9px', background: '#0284c7', display: 'inline-block', borderRadius: '9999px' }} aria-hidden="true" />
          <span>Working Now</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ width: '20px', height: '9px', background: '#d97706', display: 'inline-block', borderRadius: '9999px' }} aria-hidden="true" />
          <span>Waiting / Planned</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ width: '20px', height: '9px', background: '#dc2626', display: 'inline-block', borderRadius: '9999px' }} aria-hidden="true" />
          <span>Delayed / Stuck</span>
        </span>
      </div>
    </section>
  );
};
