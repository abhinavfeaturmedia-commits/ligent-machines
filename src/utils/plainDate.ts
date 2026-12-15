// Location-agnostic calendar date helpers (YYYY-MM-DD) without UTC timezone drift.
// Uses pure (year, month, day) integer math so dates never shift across timezones.

export interface PlainDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export const WEEKDAYS_MON = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
] as const;

export const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
] as const;

/** Parse an ISO YYYY-MM-DD string strictly into local calendar parts, or null if invalid. */
export function parseIsoParts(value?: string | null): PlainDateParts | null {
  if (!value || typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

/** Parse an ISO YYYY-MM-DD string into a local Date without UTC offset drift. */
export function parseIsoToLocalDate(value?: string | null, fallbackIso?: string): Date {
  const effectiveFallback = fallbackIso ?? getTodayIso();
  const parts = parseIsoParts(value) ?? parseIsoParts(effectiveFallback) ?? parseIsoParts(getTodayIso())!;
  return new Date(parts.year, parts.month - 1, parts.day);
}

/** Format numeric (year, month 1..12, day 1..31) parts into ISO YYYY-MM-DD. */
export function formatPartsToIso(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Format a local Date object into ISO YYYY-MM-DD. */
export function toIsoDate(d: Date): string {
  return formatPartsToIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Return today's calendar date as YYYY-MM-DD in the user's local wall-clock calendar. */
export function getTodayIso(): string {
  return toIsoDate(new Date());
}

/** Return total days in a given Gregorian year & 1-indexed month (1..12). */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Add signed days to an ISO date string safely without UTC drift. */
export function addDaysToIso(iso: string, deltaDays: number): string {
  const parts = parseIsoParts(iso);
  if (!parts) return getTodayIso();
  const d = new Date(parts.year, parts.month - 1, parts.day + deltaDays);
  return toIsoDate(d);
}

/** Shift (year, month 1..12) by deltaMonths and return normalized { year, month }. */
export function shiftYearMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const d = new Date(year, month - 1 + deltaMonths, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

/** Format YYYY-MM-DD into a human-friendly CRM date label like "26 Oct 2026". */
export function formatDisplayDate(iso?: string | null): string {
  const parts = parseIsoParts(iso);
  if (!parts) return '';
  return `${String(parts.day).padStart(2, '0')} ${MONTH_NAMES_SHORT[parts.month - 1]} ${parts.year}`;
}

export interface CalendarCell {
  iso: string;
  dayNum: number;
  inMonth: boolean;
}

/** Build a 6-row Monday-first (42-cell) calendar grid for a given year & 1-indexed month. */
export function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstOfMonth = new Date(year, month - 1, 1);
  const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const gridStart = new Date(year, month - 1, 1 - startWeekday);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      iso: toIsoDate(d),
      dayNum: d.getDate(),
      inMonth: d.getMonth() + 1 === month && d.getFullYear() === year
    });
  }
  return cells;
}
