// Viewport-aware Popover & CSS Anchor Positioning helpers.
// Uses native CSS Anchor Positioning (`position-area`) when available, and falls back
// to viewport-clamped fixed coordinates on unsupported browsers.

import type React from 'react';

export function supportsNativePopover(): boolean {
  return typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');
}

export function supportsCssAnchorPositioning(): boolean {
  return (
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('position-area: block-end')
  );
}

/** Build a valid CSS <dashed-ident> anchor name from a React useId() string. */
export function buildSafeAnchorName(prefix: string, rawReactId: string): string {
  const safe = rawReactId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `--${prefix}-${safe || 'anchor'}`;
}

/** Inline CSSProperties helper for CSS Anchor Positioning without TS cast noise. */
export function anchorTriggerStyle(anchorName: string): React.CSSProperties {
  return { anchorName } as React.CSSProperties;
}

export function anchorPanelStyle(anchorName: string): React.CSSProperties {
  return { positionAnchor: anchorName } as React.CSSProperties;
}

/**
 * Fallback viewport-aware positioning for popovers when CSS `position-area`
 * is unsupported. Automatically flips vertically/horizontally to avoid clipping.
 */
export function positionPopoverFallback(
  triggerEl: HTMLElement | null,
  panelEl: HTMLElement | null,
  align: 'start' | 'end' = 'start',
  gap = 5
): void {
  if (!triggerEl || !panelEl || supportsCssAnchorPositioning()) return;

  const triggerRect = triggerEl.getBoundingClientRect();
  const panelRect = panelEl.getBoundingClientRect();
  const panelW = panelRect.width || panelEl.offsetWidth || 280;
  const panelH = panelRect.height || panelEl.offsetHeight || 260;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 10;

  let top = triggerRect.bottom + gap;
  if (top + panelH > vh - margin && triggerRect.top - gap - panelH >= margin) {
    top = triggerRect.top - gap - panelH;
  }
  top = Math.max(margin, Math.min(top, Math.max(margin, vh - panelH - margin)));

  let left = align === 'end' ? triggerRect.right - panelW : triggerRect.left;
  if (align === 'start' && left + panelW > vw - margin) {
    const flipped = triggerRect.right - panelW;
    left = flipped >= margin ? flipped : vw - panelW - margin;
  } else if (align === 'end' && left < margin) {
    const flipped = triggerRect.left;
    left = flipped + panelW <= vw - margin ? flipped : margin;
  }
  left = Math.max(margin, Math.min(left, Math.max(margin, vw - panelW - margin)));

  panelEl.style.top = `${Math.round(top)}px`;
  panelEl.style.left = `${Math.round(left)}px`;
}

/** Safely open a native [popover] element (no-op if already open or unsupported). */
export function safeShowPopover(panelEl: HTMLElement | null, sourceEl?: HTMLElement | null): void {
  if (!panelEl || !supportsNativePopover()) return;
  try {
    if (!panelEl.matches(':popover-open')) {
      const pop = panelEl as HTMLElement & {
        showPopover?: (options?: { source?: HTMLElement }) => void;
      };
      if (sourceEl) {
        try {
          pop.showPopover?.({ source: sourceEl });
          return;
        } catch {
          // Fallback for browsers where showPopover options object is unsupported
        }
      }
      pop.showPopover?.();
    }
  } catch {
    // Ignore if detached during render transitions
  }
}

/** Safely close a native [popover] element (no-op if already closed or unsupported). */
export function safeHidePopover(panelEl: HTMLElement | null): void {
  if (!panelEl || !supportsNativePopover()) return;
  try {
    if (panelEl.matches(':popover-open')) {
      (panelEl as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    }
  } catch {
    // Ignore if detached during render transitions
  }
}
