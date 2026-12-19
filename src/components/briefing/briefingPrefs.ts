// Browser preference storage for the 60s Morning & Evening Briefing pop-up.
// Stores snooze timer, "Don't auto-open today", completed periods, optional monthly goal,
// and lightweight per-day action counters in localStorage (safe in private/SSR contexts).

export type BriefingMode = 'morning' | 'evening';

export interface BriefingDailyCounters {
  date: string;
  tasksDone: number;
  callsCleared: number;
  approvalsCleared: number;
}

interface StoredBriefingPrefs {
  snoozeUntil?: number;
  hiddenDate?: string;
  donePeriods?: Record<string, boolean>; // e.g. { "2026-12-19:morning": true }
  monthlyGoal?: number;
  dailyCounters?: BriefingDailyCounters;
}

const KEY_PREFIX = 'ligent_briefing_prefs_v1_';
let prefsVersion = 0;

export function getBriefingPrefsVersion(): number {
  return prefsVersion;
}

function safeRead(userId: string): StoredBriefingPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${KEY_PREFIX}${userId || 'default'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function safeWrite(userId: string, prefs: StoredBriefingPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${KEY_PREFIX}${userId || 'default'}`, JSON.stringify(prefs));
    prefsVersion += 1;
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

export function getTodayIsoLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIsoLocal(baseIso: string, days: number): string {
  const parts = baseIso.split('-').map(Number);
  const dt =
    parts.length === 3
      ? new Date(parts[0], parts[1] - 1, parts[2] + days)
      : new Date(Date.now() + days * 86400000);
  return getTodayIsoLocal(dt);
}

export function getDefaultBriefingMode(now: Date = new Date()): BriefingMode {
  return now.getHours() >= 16 ? 'evening' : 'morning';
}

export function shouldAutoOpenBriefing(userId: string, mode: BriefingMode, now: Date = new Date()): boolean {
  const prefs = safeRead(userId);
  const today = getTodayIsoLocal(now);
  if (prefs.hiddenDate === today) return false;
  if (prefs.snoozeUntil && prefs.snoozeUntil > now.getTime()) return false;
  const periodKey = `${today}:${mode}`;
  if (prefs.donePeriods && prefs.donePeriods[periodKey]) return false;
  return true;
}

export function snoozeBriefing(userId: string, minutes = 60): void {
  const prefs = safeRead(userId);
  prefs.snoozeUntil = Date.now() + minutes * 60 * 1000;
  safeWrite(userId, prefs);
}

export function hideBriefingForToday(userId: string): void {
  const prefs = safeRead(userId);
  prefs.hiddenDate = getTodayIsoLocal();
  safeWrite(userId, prefs);
}

export function markBriefingPeriodDone(userId: string, mode: BriefingMode): void {
  const prefs = safeRead(userId);
  const today = getTodayIsoLocal();
  const periodKey = `${today}:${mode}`;
  prefs.donePeriods = {
    [periodKey]: true,
  };
  safeWrite(userId, prefs);
}

export function getMonthlyGoal(userId: string): number {
  const prefs = safeRead(userId);
  return typeof prefs.monthlyGoal === 'number' && Number.isFinite(prefs.monthlyGoal) && prefs.monthlyGoal > 0
    ? prefs.monthlyGoal
    : 0;
}

export function setMonthlyGoal(userId: string, amount: number): void {
  const prefs = safeRead(userId);
  prefs.monthlyGoal = Math.max(0, Math.round(Number(amount) || 0));
  safeWrite(userId, prefs);
}

export function getBriefingDailyCounters(userId: string): BriefingDailyCounters {
  const today = getTodayIsoLocal();
  const prefs = safeRead(userId);
  if (prefs.dailyCounters && prefs.dailyCounters.date === today) {
    return prefs.dailyCounters;
  }
  return { date: today, tasksDone: 0, callsCleared: 0, approvalsCleared: 0 };
}

export function bumpBriefingDailyCounter(
  userId: string,
  field: 'tasksDone' | 'callsCleared' | 'approvalsCleared'
): BriefingDailyCounters {
  const prefs = safeRead(userId);
  const current = getBriefingDailyCounters(userId);
  const updated: BriefingDailyCounters = {
    ...current,
    [field]: current[field] + 1,
  };
  prefs.dailyCounters = updated;
  safeWrite(userId, prefs);
  return updated;
}
