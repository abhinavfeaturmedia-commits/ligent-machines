// Shared Top-Layer Popover Container for CRM Dropdowns & Action Menus
// Uses native Popover API + CSS Anchor Positioning (with viewport-aware fallback)
// and keyboard ArrowUp/ArrowDown/Home/End/Esc navigation for menu popovers.

import React, { useEffect, useRef, useMemo, useCallback } from 'react';
import {
  supportsNativePopover,
  supportsCssAnchorPositioning,
  anchorPanelStyle,
  positionPopoverFallback,
  safeShowPopover,
  safeHidePopover
} from '../../utils/popoverPosition';

export interface CrmPopoverProps {
  id?: string;
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  anchorName: string;
  align?: 'start' | 'end';
  role?: 'menu' | 'dialog' | 'listbox' | null;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const CrmPopover: React.FC<CrmPopoverProps> = ({
  id,
  open,
  onOpenChange,
  triggerRef,
  anchorName,
  align = 'start',
  role = 'dialog',
  ariaLabel,
  className = '',
  style,
  children
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const nativePopover = useMemo(() => supportsNativePopover(), []);

  const reposition = useCallback(() => {
    if (!supportsCssAnchorPositioning()) {
      positionPopoverFallback(triggerRef.current, panelRef.current, align, 5);
    }
  }, [triggerRef, align]);

  // Keep native popover open state synchronized with React `open` prop
  useEffect(() => {
    if (!nativePopover) return;
    const panel = panelRef.current;
    if (!panel) return;
    if (open) {
      safeShowPopover(panel, triggerRef.current);
      requestAnimationFrame(() => reposition());
    } else {
      safeHidePopover(panel);
    }
  }, [open, nativePopover, reposition]);

  // Sync browser light-dismiss (outside click / Esc) back to React state
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !nativePopover) return;
    const handleToggle = (e: Event) => {
      const nextOpen = (e as ToggleEvent).newState === 'open';
      if (nextOpen !== open) {
        onOpenChange(nextOpen);
      }
      if (nextOpen) {
        requestAnimationFrame(() => reposition());
      }
    };
    panel.addEventListener('toggle', handleToggle);
    return () => panel.removeEventListener('toggle', handleToggle);
  }, [nativePopover, open, onOpenChange, reposition]);

  // Reposition on scroll/resize in fallback mode + outside-click/Esc when native popover is unavailable
  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => reposition());
    const handleReflow = () => reposition();
    window.addEventListener('resize', handleReflow);
    window.addEventListener('scroll', handleReflow, true);

    if (!nativePopover) {
      const handleOutside = (ev: MouseEvent) => {
        const target = ev.target as Node;
        if (
          panelRef.current &&
          !panelRef.current.contains(target) &&
          triggerRef.current &&
          !triggerRef.current.contains(target)
        ) {
          onOpenChange(false);
        }
      };
      const handleEsc = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          ev.stopPropagation();
          onOpenChange(false);
          requestAnimationFrame(() => triggerRef.current?.focus());
        }
      };
      document.addEventListener('mousedown', handleOutside);
      document.addEventListener('keydown', handleEsc);
      return () => {
        window.removeEventListener('resize', handleReflow);
        window.removeEventListener('scroll', handleReflow, true);
        document.removeEventListener('mousedown', handleOutside);
        document.removeEventListener('keydown', handleEsc);
      };
    }

    return () => {
      window.removeEventListener('resize', handleReflow);
      window.removeEventListener('scroll', handleReflow, true);
    };
  }, [open, nativePopover, reposition, triggerRef, onOpenChange]);

  // Menu keyboard navigation (ArrowUp/ArrowDown/Home/End/Escape)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onOpenChange(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
      return;
    }

    if (role !== 'menu') return;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;

    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"], button:not([disabled])')).filter(
      el => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
    );
    if (items.length === 0) return;

    const currentIdx = items.indexOf(document.activeElement as HTMLElement);
    let nextIdx = 0;
    if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    else if (e.key === 'ArrowDown') nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % items.length;
    else if (e.key === 'ArrowUp') nextIdx = currentIdx < 0 ? items.length - 1 : (currentIdx - 1 + items.length) % items.length;

    e.preventDefault();
    items[nextIdx]?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={panelRef}
      id={id}
      role={role ?? undefined}
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={handleKeyDown}
      className={`crm-popover-panel ${align === 'end' ? 'align-end' : ''} ${!nativePopover && open ? 'is-fallback-open' : ''} ${className}`.trim()}
      style={{
        ...anchorPanelStyle(anchorName),
        ...(!nativePopover && !open ? { display: 'none' } : {}),
        ...style
      }}
      {...(nativePopover ? ({ popover: 'auto' } as Record<string, string>) : {})}
    >
      {children}
    </div>
  );
};
