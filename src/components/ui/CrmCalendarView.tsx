// Reusable Apple-Inspired CRM & Operations Calendar Component
// Supports Month Grid, Week Strip, and CRM Agenda List views with category filters and instant record drill-down

import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  List as ListIcon,
  Columns,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  WEEKDAYS_MON,
  getTodayIso,
  toIsoDate,
  parseIsoToLocalDate,
  buildMonthGrid
} from '../../utils/plainDate';
import { CrmDatePicker } from './CrmDatePicker';

export type CalendarEventCategory = 'follow-up' | 'quote' | 'milestone' | 'task' | 'invoice';

export interface CrmCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle?: string;
  category: CalendarEventCategory;
  statusLabel?: string;
  owner?: string;
  valueLabel?: string;
  urgency?: 'overdue' | 'today' | 'upcoming' | 'done';
  payload?: any;
}

interface CrmCalendarViewProps {
  title: string;
  subtitle?: string;
  events: CrmCalendarEvent[];
  initialDate?: string; // YYYY-MM-DD
  onSelectEvent?: (event: CrmCalendarEvent) => void;
  allowedCategories?: CalendarEventCategory[];
  emptyMessage?: string;
}

const CATEGORY_META: Record<CalendarEventCategory, { label: string; color: string; bg: string; border: string }> = {
  'follow-up': { label: 'Follow-Ups', color: '#15803d', bg: '#ecfdf5', border: 'rgba(21, 128, 61, 0.25)' },
  'quote': { label: 'Quote Targets', color: '#b45309', bg: '#fffbeb', border: 'rgba(180, 83, 9, 0.25)' },
  'milestone': { label: 'Project Milestones', color: '#0369a1', bg: '#f0f9ff', border: 'rgba(3, 105, 161, 0.25)' },
  'task': { label: 'Shopfloor Tasks', color: '#5c4d44', bg: '#faf6f3', border: 'rgba(94, 32, 4, 0.16)' },
  'invoice': { label: 'Invoice Dues', color: '#b91c1c', bg: '#fef2f2', border: 'rgba(185, 28, 28, 0.22)' }
};

const formatCompactChipLabel = (title: string): string =>
  title.replace(/^(Follow-up:|Target Delivery:)\s*/i, '');

export const CrmCalendarView: React.FC<CrmCalendarViewProps> = ({
  title,
  subtitle,
  events,
  initialDate = getTodayIso(),
  onSelectEvent,
  allowedCategories,
  emptyMessage = 'No scheduled CRM or operational items match the current filter.'
}) => {
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [cursorDate, setCursorDate] = useState<Date>(() => parseIsoToLocalDate(initialDate));
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [activeCategory, setActiveCategory] = useState<'all' | CalendarEventCategory>('all');

  const todayIso = useMemo(() => initialDate, [initialDate]);

  const categoriesToShow = useMemo(() => {
    const present = new Set(events.map(e => e.category));
    const list = allowedCategories || (['follow-up', 'quote', 'milestone', 'task', 'invoice'] as CalendarEventCategory[]);
    return list.filter(c => present.has(c) || allowedCategories?.includes(c));
  }, [events, allowedCategories]);

  const filteredEvents = useMemo(() => {
    return events
      .filter(e => activeCategory === 'all' || e.category === activeCategory)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, activeCategory]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CrmCalendarEvent[]> = {};
    for (const ev of filteredEvents) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [filteredEvents]);

  const markedDates = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [dateKey, list] of Object.entries(eventsByDate)) {
      counts[dateKey] = list.length;
    }
    return counts;
  }, [eventsByDate]);

  // Compute Month Grid (Monday-start 6x7)
  const monthDays = useMemo(() => {
    return buildMonthGrid(cursorDate.getFullYear(), cursorDate.getMonth() + 1);
  }, [cursorDate]);

  // Compute Week Strip (7 days Mon-Sun around cursorDate)
  const weekDays = useMemo(() => {
    const weekday = (cursorDate.getDay() + 6) % 7;
    const monday = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), cursorDate.getDate() - weekday);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        iso: toIsoDate(d),
        dayNum: d.getDate(),
        label: WEEKDAYS_MON[i],
        monthShort: d.toLocaleDateString('en-IN', { month: 'short' })
      };
    });
  }, [cursorDate]);

  const shiftPeriod = (delta: number) => {
    if (viewMode === 'week') {
      setCursorDate(prev => new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7));
    } else {
      setCursorDate(prev => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    }
  };

  const jumpToDate = (iso: string) => {
    if (!iso) return;
    setCursorDate(parseIsoToLocalDate(iso, todayIso));
    setSelectedDate(iso);
  };

  const jumpToToday = () => {
    jumpToDate(todayIso);
  };

  const periodHeading = useMemo(() => {
    if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      return `${first.dayNum} ${first.monthShort} – ${last.dayNum} ${last.monthShort} ${cursorDate.getFullYear()}`;
    }
    return cursorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [viewMode, cursorDate, weekDays]);

  const selectedDayEvents = eventsByDate[selectedDate] || [];

  // Summary counts & earliest overdue event for Day Inspector jump
  const overdueEvents = filteredEvents.filter(e => e.urgency === 'overdue' || (e.date < todayIso && e.urgency !== 'done'));
  const overdueCount = overdueEvents.length;
  const earliestOverdue = overdueEvents[0] || null;
  const upcomingWeekCount = filteredEvents.filter(e => e.date >= todayIso).length;

  return (
    <div className="crm-calendar-shell">
      {/* Header & Controls */}
      <div className="crm-calendar-toolbar">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h2 className="card-title" style={{ margin: 0 }}>{title}</h2>
            {overdueCount > 0 && (
              <span className="status-pill alert" style={{ fontSize: '10.5px' }}>
                {overdueCount} Overdue
              </span>
            )}
            <span className="status-pill completed" style={{ fontSize: '10.5px' }}>
              {upcomingWeekCount} Scheduled
            </span>
          </div>
          {subtitle && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {subtitle}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Period Navigator */}
          {viewMode !== 'agenda' && (
            <div className="crm-cal-nav-group">
              <button
                type="button"
                className="crm-cal-icon-btn"
                aria-label="Previous period"
                onClick={() => shiftPeriod(-1)}
              >
                <ChevronLeft size={15} />
              </button>
              <CrmDatePicker
                triggerVariant="pill"
                displayLabel={periodHeading}
                value={selectedDate}
                todayIso={todayIso}
                markedDates={markedDates}
                showClear={false}
                aria-label={`Jump to calendar date (${periodHeading})`}
                onChange={jumpToDate}
              />
              <button
                type="button"
                className="crm-cal-icon-btn"
                aria-label="Next period"
                onClick={() => shiftPeriod(1)}
              >
                <ChevronRight size={15} />
              </button>
              <button type="button" className="apple-filter-pill" onClick={jumpToToday}>
                Today
              </button>
            </div>
          )}

          {/* Month / Week / Agenda Switcher */}
          <div className="apple-segmented-group" role="tablist" aria-label="Calendar view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              className={`apple-segmented-btn ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              <CalendarIcon size={12} style={{ marginRight: '5px', verticalAlign: '-1px' }} aria-hidden="true" />
              Month
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              className={`apple-segmented-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              <Columns size={12} style={{ marginRight: '5px', verticalAlign: '-1px' }} aria-hidden="true" />
              Week
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'agenda'}
              className={`apple-segmented-btn ${viewMode === 'agenda' ? 'active' : ''}`}
              onClick={() => setViewMode('agenda')}
            >
              <ListIcon size={12} style={{ marginRight: '5px', verticalAlign: '-1px' }} aria-hidden="true" />
              Agenda
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="crm-cal-filter-strip" role="group" aria-label="Filter calendar activities">
        <button
          type="button"
          className={`apple-filter-pill ${activeCategory === 'all' ? 'active' : ''}`}
          aria-pressed={activeCategory === 'all'}
          onClick={() => setActiveCategory('all')}
        >
          All Activities ({events.length})
        </button>
        {categoriesToShow.map(cat => {
          const meta = CATEGORY_META[cat];
          const count = events.filter(e => e.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`apple-filter-pill ${activeCategory === cat ? 'active' : ''}`}
              aria-pressed={activeCategory === cat}
              onClick={() => setActiveCategory(cat)}
            >
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: meta.color }} aria-hidden="true" />
              <span>{meta.label} ({count})</span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: MONTH GRID + DAY INSPECTOR */}
      {viewMode === 'month' && (
        <div className="crm-calendar-split">
          <div className="crm-calendar-board">
            <div className="crm-calendar-weekdays">
              {WEEKDAYS_MON.map(w => (
                <div key={w} className="crm-calendar-weekday">{w}</div>
              ))}
            </div>
            <div className="crm-calendar-grid">
              {monthDays.map(cell => {
                const dayEvents = eventsByDate[cell.iso] || [];
                const isToday = cell.iso === todayIso;
                const isSelected = cell.iso === selectedDate;
                return (
                    <button
                      key={cell.iso}
                      type="button"
                      aria-label={`${cell.iso}${dayEvents.length > 0 ? `, ${dayEvents.length} scheduled` : ''}`}
                      onClick={() => setSelectedDate(cell.iso)}
                      className={`crm-calendar-cell ${!cell.inMonth ? 'outside-month' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'is-today' : ''}`}
                    >
                      <div className="crm-calendar-cell-top">
                        <span className="crm-calendar-daynum">{cell.dayNum}</span>
                        {dayEvents.length > 0 && (
                          <span className="crm-calendar-count">{dayEvents.length}</span>
                        )}
                      </div>
                      <div className="crm-calendar-cell-events">
                        {dayEvents.slice(0, 2).map(ev => {
                          const meta = CATEGORY_META[ev.category];
                          return (
                            <span
                              key={ev.id}
                              className="crm-event-chip"
                              style={{
                                background: meta.bg,
                                color: meta.color,
                                borderColor: meta.border
                              }}
                              title={ev.title}
                            >
                              <span
                                style={{
                                  width: '5px',
                                  height: '5px',
                                  borderRadius: '50%',
                                  background: meta.color,
                                  flexShrink: 0
                                }}
                                aria-hidden="true"
                              />
                              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {formatCompactChipLabel(ev.title)}
                              </span>
                            </span>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <span className="crm-event-more">+{dayEvents.length - 2} more</span>
                        )}
                      </div>
                    </button>
                );
              })}
            </div>
          </div>

          {/* Right Day Detail Panel */}
          <aside className="crm-day-inspector" aria-label="Selected day agenda">
            <div className="crm-day-inspector-header">
              <div>
                <div className="eyebrow-pill">
                  {selectedDate === todayIso ? 'Today' : parseIsoToLocalDate(selectedDate, todayIso).toLocaleDateString('en-IN', { weekday: 'long' })}
                </div>
                <div className="crm-day-inspector-date">
                  {parseIsoToLocalDate(selectedDate, todayIso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>
              <span className="status-pill neutral">{selectedDayEvents.length} items</span>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="crm-day-empty">
                <CheckCircle2 size={22} color="var(--text-light)" aria-hidden="true" />
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Clear schedule</div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  No follow-ups or deadlines logged on this date.
                </div>
                {overdueCount > 0 && earliestOverdue && (
                  <button
                    type="button"
                    className="apple-filter-pill"
                    style={{
                      marginTop: '6px',
                      background: '#fef2f2',
                      borderColor: 'rgba(185, 28, 28, 0.25)',
                      color: '#b91c1c'
                    }}
                    onClick={() => jumpToDate(earliestOverdue.date)}
                  >
                    <AlertCircle size={12} aria-hidden="true" />
                    <span>View {overdueCount} overdue</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="crm-day-event-list">
                {selectedDayEvents.map(ev => {
                  const meta = CATEGORY_META[ev.category];
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      className="crm-inspector-card"
                      onClick={() => onSelectEvent?.(ev)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span
                          className="crm-inspector-tag"
                          style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}
                        >
                          {meta.label}
                        </span>
                        {ev.valueLabel && (
                          <span className="kpi-number" style={{ fontSize: '11.5px', color: 'var(--text-main)' }}>
                            {ev.valueLabel}
                          </span>
                        )}
                      </div>
                      <div className="crm-inspector-title">{ev.title}</div>
                      {ev.subtitle && <div className="crm-inspector-sub">{ev.subtitle}</div>}
                      <div className="crm-inspector-meta">
                        {ev.owner && <span>{ev.owner}</span>}
                        {ev.statusLabel && <span>{ev.statusLabel}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* VIEW 2: WEEK STRIP */}
      {viewMode === 'week' && (
        <div className="crm-week-grid">
          {weekDays.map(day => {
            const dayEvents = eventsByDate[day.iso] || [];
            const isToday = day.iso === todayIso;
            return (
              <div key={day.iso} className={`crm-week-col ${isToday ? 'is-today' : ''}`}>
                <div className="crm-week-col-header">
                  <span className="eyebrow-pill">{day.label}</span>
                  <span className={`crm-week-daynum ${isToday ? 'today-pill' : ''}`}>
                    {day.dayNum} {day.monthShort}
                  </span>
                </div>
                <div className="crm-week-events">
                  {dayEvents.length === 0 ? (
                    <div className="crm-week-empty">No events</div>
                  ) : (
                    dayEvents.map(ev => {
                      const meta = CATEGORY_META[ev.category];
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          className="crm-inspector-card"
                          onClick={() => onSelectEvent?.(ev)}
                        >
                          <span
                            className="crm-inspector-tag"
                            style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}
                          >
                            {meta.label}
                          </span>
                          <div className="crm-inspector-title">{ev.title}</div>
                          {ev.subtitle && <div className="crm-inspector-sub">{ev.subtitle}</div>}
                          {ev.valueLabel && (
                            <div className="kpi-number" style={{ fontSize: '11px', color: 'var(--color-primary-dark)', fontVariantNumeric: 'tabular-nums' }}>
                              {ev.valueLabel}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: CRM AGENDA LIST */}
      {viewMode === 'agenda' && (
        <div className="crm-agenda-list">
          {filteredEvents.length === 0 ? (
            <div className="apple-empty-state">
              <div className="apple-empty-icon"><CalendarIcon size={22} /></div>
              <div className="apple-empty-title">No Scheduled Items</div>
              <div className="apple-empty-desc">{emptyMessage}</div>
            </div>
          ) : (
            filteredEvents.map(ev => {
              const meta = CATEGORY_META[ev.category];
              const isOverdue = ev.urgency === 'overdue' || (ev.date < todayIso && ev.urgency !== 'done');
              const isToday = ev.date === todayIso;
              return (
                <button
                  key={ev.id}
                  type="button"
                  className="crm-agenda-row"
                  onClick={() => onSelectEvent?.(ev)}
                >
                  <div className="crm-agenda-date-col">
                    <span className="kpi-number" style={{ fontSize: '13px', fontWeight: 700, color: isOverdue ? '#b91c1c' : isToday ? '#c2410c' : 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
                      {parseIsoToLocalDate(ev.date, todayIso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </span>
                    <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                      {parseIsoToLocalDate(ev.date, todayIso).toLocaleDateString('en-IN', { weekday: 'short' })}
                    </span>
                  </div>

                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: meta.color, flexShrink: 0 }} />

                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-main)' }}>{ev.title}</span>
                      <span
                        className="crm-inspector-tag"
                        style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}
                      >
                        {meta.label}
                      </span>
                      {isOverdue && (
                        <span className="status-pill alert" style={{ fontSize: '10px', padding: '1px 7px' }}>
                          <AlertCircle size={10} /> Overdue
                        </span>
                      )}
                      {isToday && (
                        <span className="status-pill completed" style={{ fontSize: '10px', padding: '1px 7px' }}>
                          <Clock size={10} /> Today
                        </span>
                      )}
                    </div>
                    {ev.subtitle && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {ev.subtitle}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                    {ev.owner && (
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{ev.owner}</span>
                    )}
                    {ev.valueLabel && (
                      <span className="kpi-number" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                        {ev.valueLabel}
                      </span>
                    )}
                    {ev.statusLabel && (
                      <span className="status-pill neutral" style={{ fontSize: '10.5px' }}>{ev.statusLabel}</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
