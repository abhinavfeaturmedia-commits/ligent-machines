// Unified Apple-Inspired CRM Date Picker Component
// Uses native Top-Layer Popover API + CSS Anchor Positioning (with viewport fallback)
// and location-agnostic PlainDate (YYYY-MM-DD) math without UTC timezone drift.

import React, { useState, useRef, useEffect, useId, useMemo, useCallback } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, ChevronDown, X } from 'lucide-react';
import {
  WEEKDAYS_MON,
  MONTH_NAMES_SHORT,
  MONTH_NAMES_FULL,
  parseIsoParts,
  formatDisplayDate,
  getTodayIso,
  addDaysToIso,
  shiftYearMonth,
  buildMonthGrid
} from '../../utils/plainDate';
import {
  supportsNativePopover,
  supportsCssAnchorPositioning,
  buildSafeAnchorName,
  anchorTriggerStyle,
  anchorPanelStyle,
  positionPopoverFallback,
  safeShowPopover,
  safeHidePopover
} from '../../utils/popoverPosition';

export interface CrmDatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (nextIso: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  compact?: boolean;
  align?: 'start' | 'end';
  todayIso?: string;
  /** Optional custom label shown on trigger (used by CrmCalendarView period switcher). */
  displayLabel?: string;
  /** Optional variant styling ('field' matches .form-input, 'pill' matches calendar period button). */
  triggerVariant?: 'field' | 'pill';
  /** Show optional Clear button in footer when value is set and not required. */
  showClear?: boolean;
  /** Dates with scheduled CRM items (renders an indicator dot on the picker grid). */
  markedDates?: Record<string, number>;
  className?: string;
  style?: React.CSSProperties;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  title?: string;
}

export const CrmDatePicker: React.FC<CrmDatePickerProps> = ({
  id,
  name,
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  required = false,
  min,
  max,
  compact = false,
  align = 'start',
  todayIso,
  displayLabel,
  triggerVariant = 'field',
  showClear = true,
  markedDates,
  className,
  style,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  title
}) => {
  const reactId = useId();
  const anchorName = useMemo(() => buildSafeAnchorName('cdp', reactId), [reactId]);
  const popoverId = useMemo(() => `cdp-panel-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [reactId]);
  const nativePopover = useMemo(() => supportsNativePopover(), []);

  const effectiveToday = todayIso || getTodayIso();
  const initialParts = parseIsoParts(value) ?? parseIsoParts(effectiveToday) ?? { year: 2026, month: 10, day: 26 };

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months'>('days');
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const [focusedIso, setFocusedIso] = useState(value || effectiveToday);
  const [touchedInvalid, setTouchedInvalid] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dayButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Clear validation highlight once a date is chosen
  useEffect(() => {
    if (value && touchedInvalid) {
      setTouchedInvalid(false);
    }
  }, [value, touchedInvalid]);

  const syncViewFromValue = useCallback(() => {
    const parts = parseIsoParts(value) ?? parseIsoParts(effectiveToday) ?? { year: 2026, month: 10, day: 26 };
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setFocusedIso(parseIsoParts(value) ? value : effectiveToday);
    setViewMode('days');
  }, [value, effectiveToday]);

  const reposition = useCallback(() => {
    if (!supportsCssAnchorPositioning()) {
      positionPopoverFallback(triggerRef.current, panelRef.current, align, 5);
    }
  }, [align]);

  const openPicker = useCallback(() => {
    if (disabled) return;
    syncViewFromValue();
    if (nativePopover) {
      safeShowPopover(panelRef.current);
      requestAnimationFrame(() => reposition());
    } else {
      setIsOpen(true);
      requestAnimationFrame(() => reposition());
    }
  }, [disabled, nativePopover, reposition, syncViewFromValue]);

  const closePicker = useCallback((restoreFocus = false) => {
    if (nativePopover) {
      safeHidePopover(panelRef.current);
    } else {
      setIsOpen(false);
    }
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, [nativePopover]);

  const togglePicker = useCallback(() => {
    if (isOpen) {
      closePicker(false);
    } else {
      openPicker();
    }
  }, [isOpen, openPicker, closePicker]);

  // Listen to native Popover toggle events to keep React state synchronized
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !nativePopover) return;
    const handleToggle = (e: Event) => {
      const nextOpen = (e as ToggleEvent).newState === 'open';
      setIsOpen(nextOpen);
      if (nextOpen) {
        requestAnimationFrame(() => {
          reposition();
          const targetIso = parseIsoParts(value) ? value : effectiveToday;
          const btn = dayButtonRefs.current[targetIso];
          btn?.focus({ preventScroll: true });
        });
      }
    };
    panel.addEventListener('toggle', handleToggle);
    return () => panel.removeEventListener('toggle', handleToggle);
  }, [nativePopover, reposition, value, effectiveToday]);

  // Fallback outside click + Esc + scroll/resize listener when native popover or anchor positioning is absent
  useEffect(() => {
    if (!isOpen) return;
    const handleResizeOrScroll = () => reposition();
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    if (!nativePopover) {
      const handleOutside = (ev: MouseEvent) => {
        if (wrapRef.current && !wrapRef.current.contains(ev.target as Node)) {
          setIsOpen(false);
        }
      };
      const handleKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          closePicker(true);
        }
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleKey);
      return () => {
        window.removeEventListener('resize', handleResizeOrScroll);
        window.removeEventListener('scroll', handleResizeOrScroll, true);
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleKey);
      };
    }

    return () => {
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [isOpen, nativePopover, reposition, closePicker]);

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const isDateDisabled = useCallback((iso: string): boolean => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  }, [min, max]);

  const handleSelectDate = (iso: string) => {
    if (isDateDisabled(iso)) return;
    onChange(iso);
    setTouchedInvalid(false);
    closePicker(true);
  };

  const handleDayKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, cellIso: string) => {
    let nextIso: string | null = null;
    if (e.key === 'ArrowLeft') nextIso = addDaysToIso(cellIso, -1);
    else if (e.key === 'ArrowRight') nextIso = addDaysToIso(cellIso, 1);
    else if (e.key === 'ArrowUp') nextIso = addDaysToIso(cellIso, -7);
    else if (e.key === 'ArrowDown') nextIso = addDaysToIso(cellIso, 7);
    else if (e.key === 'PageUp') {
      const shifted = shiftYearMonth(viewYear, viewMonth, -1);
      setViewYear(shifted.year);
      setViewMonth(shifted.month);
      e.preventDefault();
      return;
    } else if (e.key === 'PageDown') {
      const shifted = shiftYearMonth(viewYear, viewMonth, 1);
      setViewYear(shifted.year);
      setViewMonth(shifted.month);
      e.preventDefault();
      return;
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePicker(true);
      return;
    }

    if (nextIso) {
      e.preventDefault();
      const parts = parseIsoParts(nextIso);
      if (parts) {
        setViewYear(parts.year);
        setViewMonth(parts.month);
      }
      setFocusedIso(nextIso);
      requestAnimationFrame(() => {
        dayButtonRefs.current[nextIso!]?.focus({ preventScroll: true });
      });
    }
  };

  const formattedValue = formatDisplayDate(value);
  const invalidState = Boolean(ariaInvalid || touchedInvalid);
  const triggerText = displayLabel ?? formattedValue;

  // Extract explicit width from style for the wrapper while keeping trigger fluid
  const wrapperStyle: React.CSSProperties =
    triggerVariant === 'pill'
      ? { width: 'auto', ...(style || {}) }
      : style?.width || style?.minWidth || style?.maxWidth
        ? { width: style.width, minWidth: style.minWidth, maxWidth: style.maxWidth }
        : {};

  const triggerClasses =
    triggerVariant === 'pill'
      ? `crm-cal-period-trigger ${className || ''}`.trim()
      : `crm-datepicker-trigger ${compact ? 'is-compact' : ''} ${className || ''}`.trim();

  return (
    <div ref={wrapRef} className="crm-datepicker-wrap" style={wrapperStyle}>
      {required && (
        <input
          type="text"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          required
          value={value}
          onChange={() => {}}
          onInvalid={(e) => {
            e.preventDefault();
            setTouchedInvalid(true);
            triggerRef.current?.focus();
            openPicker();
          }}
        />
      )}
      {!required && name && <input type="hidden" name={name} value={value} />}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        aria-invalid={invalidState || undefined}
        aria-describedby={ariaDescribedBy}
        className={triggerClasses}
        style={{
          ...anchorTriggerStyle(anchorName),
          ...(triggerVariant === 'field' && style ? { ...style, width: '100%' } : {})
        }}
        onClick={togglePicker}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault();
            openPicker();
          }
        }}
      >
        {triggerVariant === 'pill' ? (
          <>
            <CalendarIcon size={13} color="#c2410c" aria-hidden="true" />
            <span>{triggerText || placeholder}</span>
            <ChevronDown
              size={13}
              aria-hidden="true"
              style={{
                color: 'var(--text-muted)',
                transform: isOpen ? 'rotate(180deg)' : undefined,
                transition: 'transform 0.16s ease'
              }}
            />
          </>
        ) : (
          <>
            <span className={`crm-datepicker-value ${triggerText ? '' : 'is-placeholder'}`}>
              {triggerText || placeholder}
            </span>
            <CalendarIcon size={compact ? 12 : 14} className="crm-datepicker-icon" aria-hidden="true" />
          </>
        )}
      </button>

      <div
        ref={panelRef}
        id={popoverId}
        role="dialog"
        aria-label={ariaLabel ? `${ariaLabel} calendar` : 'Choose date'}
        className={`crm-popover-panel crm-datepicker-popover ${align === 'end' ? 'align-end' : ''} ${!nativePopover && isOpen ? 'is-fallback-open' : ''}`}
        style={{
          ...anchorPanelStyle(anchorName),
          ...(!nativePopover && !isOpen ? { display: 'none' } : {})
        }}
        onClick={(e) => e.stopPropagation()}
        {...(nativePopover ? ({ popover: 'auto' } as Record<string, string>) : {})}
      >
        {/* Top Month / Year Controls */}
        <div className="crm-datepicker-header">
          <button
            type="button"
            className="crm-datepicker-nav-btn"
            aria-label={viewMode === 'days' ? 'Previous month' : 'Previous year'}
            onClick={() => {
              if (viewMode === 'months') {
                setViewYear(y => y - 1);
              } else {
                const prev = shiftYearMonth(viewYear, viewMonth, -1);
                setViewYear(prev.year);
                setViewMonth(prev.month);
              }
            }}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="crm-datepicker-month-btn"
            onClick={() => setViewMode(m => (m === 'days' ? 'months' : 'days'))}
            aria-label="Switch month and year"
          >
            <span>
              {viewMode === 'days'
                ? `${MONTH_NAMES_FULL[viewMonth - 1]} ${viewYear}`
                : `${viewYear}`}
            </span>
            <ChevronDown
              size={13}
              aria-hidden="true"
              style={{
                transform: viewMode === 'months' ? 'rotate(180deg)' : undefined,
                transition: 'transform 0.16s ease'
              }}
            />
          </button>

          <button
            type="button"
            className="crm-datepicker-nav-btn"
            aria-label={viewMode === 'days' ? 'Next month' : 'Next year'}
            onClick={() => {
              if (viewMode === 'months') {
                setViewYear(y => y + 1);
              } else {
                const next = shiftYearMonth(viewYear, viewMonth, 1);
                setViewYear(next.year);
                setViewMonth(next.month);
              }
            }}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>

        {/* View 1: Day Grid */}
        {viewMode === 'days' ? (
          <>
            <div className="crm-datepicker-weekdays" aria-hidden="true">
              {WEEKDAYS_MON.map(w => (
                <div key={w} className="crm-datepicker-weekday">{w}</div>
              ))}
            </div>
            <div className="crm-datepicker-grid" role="grid" aria-label={`${MONTH_NAMES_FULL[viewMonth - 1]} ${viewYear}`}>
              {monthCells.map(cell => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === effectiveToday;
                const isDisabled = isDateDisabled(cell.iso);
                const isFocusable = cell.iso === focusedIso || (isSelected && !focusedIso);
                const hasMarkedItems = Boolean(markedDates && markedDates[cell.iso] > 0);
                return (
                  <button
                    key={cell.iso}
                    ref={(el) => {
                      dayButtonRefs.current[cell.iso] = el;
                    }}
                    type="button"
                    disabled={isDisabled}
                    tabIndex={isFocusable ? 0 : -1}
                    aria-label={formatDisplayDate(cell.iso)}
                    aria-selected={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    onClick={() => handleSelectDate(cell.iso)}
                    onKeyDown={(e) => handleDayKeyDown(e, cell.iso)}
                    className={`crm-datepicker-day ${!cell.inMonth ? 'is-outside' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                  >
                    {cell.dayNum}
                    {hasMarkedItems && <span className="crm-datepicker-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          /* View 2: Quick Month Grid */
          <div className="crm-datepicker-months">
            {MONTH_NAMES_SHORT.map((mName, idx) => {
              const monthNum = idx + 1;
              const isActive = monthNum === viewMonth;
              return (
                <button
                  key={mName}
                  type="button"
                  className={`crm-datepicker-month-cell ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    setViewMonth(monthNum);
                    setViewMode('days');
                  }}
                >
                  {mName}
                </button>
              );
            })}
          </div>
        )}

        {/* Quick Actions Footer */}
        <div className="crm-datepicker-footer">
          <button
            type="button"
            className="crm-datepicker-today-btn"
            disabled={isDateDisabled(effectiveToday)}
            onClick={() => handleSelectDate(effectiveToday)}
          >
            Today ({formatDisplayDate(effectiveToday)})
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            {showClear && !required && value && (
              <button
                type="button"
                className="crm-datepicker-clear-btn"
                onClick={() => {
                  onChange('');
                  closePicker(true);
                }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="crm-datepicker-clear-btn"
              aria-label="Close date picker"
              onClick={() => closePicker(true)}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
