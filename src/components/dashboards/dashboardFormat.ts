// Shared plain-English formatting & safe math utilities for dashboard widgets.
// Zero mock values: all formatters strictly preserve real ledger amounts.

import { BusinessVertical } from '../../types';

export function formatSmartInr(amount: number, opts?: { exactUnderLakh?: boolean }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs === 0) return '₹0';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(2)} Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(abs >= 1_000_000 ? 1 : 2)}L`;
  if (!opts?.exactUnderLakh && abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatAxisInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs === 0) return '₹0';
  if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(1).replace(/\.0$/, '')}Cr`;
  if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(abs >= 1_000_000 ? 0 : 1).replace(/\.0$/, '')}L`;
  if (abs >= 1_000) return `${sign}₹${Math.round(abs / 1_000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatLakhsShort(lakhs: number): string {
  const safe = Number.isFinite(lakhs) ? lakhs : 0;
  return formatSmartInr(safe * 100_000);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

export function safePercent(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((part / total) * 100)));
}

export function getVerticalCode(vertical: BusinessVertical): string {
  switch (vertical) {
    case 'Civil Construction':
      return 'CIV';
    case 'Machine Shop':
      return 'MCH';
    case 'Fabrication':
      return 'FAB';
    case 'Machine Repair & Selling':
      return 'REP';
    default:
      return 'DIV';
  }
}

export function getVerticalColor(vertical: BusinessVertical): string {
  switch (vertical) {
    case 'Civil Construction':
      return '#0284c7';
    case 'Machine Shop':
      return '#059669';
    case 'Fabrication':
      return '#d97706';
    case 'Machine Repair & Selling':
      return '#7c3aed';
    default:
      return '#fd6702';
  }
}
