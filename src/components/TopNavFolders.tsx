// Horizontal "4 Big Folders" Top Navigation Bar
// Reuses native Popover API + CSS Anchor Positioning via CrmPopover for clean light-dismiss & edge safety.

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { CrmPopover } from './ui/CrmPopover';
import { anchorTriggerStyle, buildSafeAnchorName } from '../utils/popoverPosition';
import { NavFolderGroupConfig, NavFolderId, NavTab } from './navigationConfig';
import { preloadModuleForTab } from './modulePreloaders';

interface TopNavFoldersProps {
  folders: NavFolderGroupConfig[];
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenDemoTour: () => void;
  isCollapsed?: boolean;
}

interface FolderItemProps {
  folder: NavFolderGroupConfig;
  activeTab: NavTab;
  isOpen: boolean;
  isPinned: boolean;
  onSelectTab: (tab: NavTab) => void;
  onOpenDemoTour: () => void;
  onTriggerClick: (folderId: NavFolderId) => void;
  onHoverEnter: (folderId: NavFolderId) => void;
  onHoverLeave: (folderId: NavFolderId) => void;
  onPopoverOpenChange: (folderId: NavFolderId, nextOpen: boolean) => void;
  onCloseAll: () => void;
}

const canHoverDevice = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const FolderNavItem: React.FC<FolderItemProps> = ({
  folder,
  activeTab,
  isOpen,
  isPinned,
  onSelectTab,
  onOpenDemoTour,
  onTriggerClick,
  onHoverEnter,
  onHoverLeave,
  onPopoverOpenChange,
  onCloseAll
}) => {
  const reactId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const anchorName = useMemo(() => buildSafeAnchorName('nav-fld', reactId), [reactId]);
  const popoverId = `top-folder-popover-${folder.id}-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const isFolderActive = folder.items.some(item => item.id === activeTab);

  // If a non-Insights folder only has 1 allowed page for the user's role, make it a direct 1-click button
  const isSingleDirectItem = folder.id !== 'insights-setup' && folder.items.length === 1;
  if (isSingleDirectItem) {
    const singleItem = folder.items[0];
    const isDirectActive = activeTab === singleItem.id;

    return (
      <li className="top-folder-item">
        <button
          type="button"
          id={`top-nav-btn-${singleItem.id}`}
          className={`top-folder-btn ${isDirectActive ? 'is-active' : ''}`}
          aria-current={isDirectActive ? 'page' : undefined}
          onPointerEnter={() => preloadModuleForTab(singleItem.id)}
          onFocus={() => preloadModuleForTab(singleItem.id)}
          onClick={() => {
            onCloseAll();
            onSelectTab(singleItem.id);
          }}
        >
          {isDirectActive && <span className="top-folder-active-dot" aria-hidden="true" />}
          <span className="top-folder-label">{singleItem.label}</span>
          {singleItem.badge !== undefined && (
            <span className="top-folder-badge" aria-label={`${singleItem.badge} pending`}>
              {singleItem.badge}
            </span>
          )}
        </button>
      </li>
    );
  }

  return (
    <li
      className="top-folder-item"
      onPointerEnter={(e) => {
        if (e.pointerType === 'touch' || !canHoverDevice()) return;
        folder.items.forEach(item => preloadModuleForTab(item.id));
        onHoverEnter(folder.id);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'touch' || !canHoverDevice()) return;
        onHoverLeave(folder.id);
      }}
      onBlur={(e) => {
        const nextFocus = e.relatedTarget as Node | null;
        if (isOpen && nextFocus && !e.currentTarget.contains(nextFocus)) {
          onCloseAll();
        }
      }}
    >
        <button
          ref={triggerRef}
          type="button"
          id={`top-folder-trigger-${folder.id}`}
          className={`top-folder-btn ${isFolderActive ? 'is-active' : ''} ${isOpen ? 'is-open' : ''}`}
          aria-expanded={isOpen}
          aria-controls={popoverId}
          style={anchorTriggerStyle(anchorName)}
          data-pinned={isPinned ? 'true' : 'false'}
          onClick={() => onTriggerClick(folder.id)}
        >
          {isFolderActive && <span className="top-folder-active-dot" aria-hidden="true" />}
          <span className="top-folder-label">{folder.title}</span>
          {folder.totalBadge > 0 && (
            <span className="top-folder-badge" aria-label={`${folder.totalBadge} items need attention`}>
              {folder.totalBadge}
            </span>
          )}
          <ChevronDown
            size={12}
            aria-hidden="true"
            className={`top-folder-chevron ${isOpen ? 'is-rotated' : ''}`}
          />
        </button>

      <CrmPopover
        id={popoverId}
        open={isOpen}
        onOpenChange={(nextOpen) => onPopoverOpenChange(folder.id, nextOpen)}
        triggerRef={triggerRef}
        anchorName={anchorName}
        align="start"
        role={null}
        ariaLabel={`${folder.title} navigation`}
        className="top-folder-popover"
      >
        <div className="top-folder-popover-header">
          <span>{folder.title}</span>
          <span className="top-folder-popover-count">
            {folder.items.length} {folder.items.length === 1 ? 'page' : 'pages'}
          </span>
        </div>
        <ul className="top-folder-menu-list">
          {folder.items.map((item) => {
            const ItemIcon = item.icon;
            const isItemActive = activeTab === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  id={`top-nav-btn-${item.id}`}
                  className={`top-folder-menu-item ${isItemActive ? 'is-active' : ''}`}
                  aria-current={isItemActive ? 'page' : undefined}
                  onPointerEnter={() => preloadModuleForTab(item.id)}
                  onFocus={() => preloadModuleForTab(item.id)}
                  onClick={() => {
                    onCloseAll();
                    onSelectTab(item.id);
                  }}
                >
                  <span className="top-folder-menu-icon" aria-hidden="true">
                    <ItemIcon size={15} strokeWidth={isItemActive ? 2.25 : 1.9} />
                  </span>
                  <span className="top-folder-menu-copy">
                    <span className="top-folder-menu-title">{item.label}</span>
                    <span className="top-folder-menu-desc">{item.description}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="nav-badge top-folder-item-badge">
                      {item.badge}
                    </span>
                  )}
                  {isItemActive ? (
                    <span className="top-folder-active-check" aria-hidden="true">
                      <Check size={12} strokeWidth={2.6} />
                    </span>
                  ) : (
                    <ChevronRight size={14} className="top-folder-item-arrow" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        {folder.id === 'insights-setup' && (
          <>
            <hr className="top-folder-divider" aria-hidden="true" />
            <button
              type="button"
              className="top-folder-menu-item top-folder-guide-item"
              onClick={() => {
                onCloseAll();
                onOpenDemoTour();
              }}
            >
              <span className="top-folder-menu-icon is-guide" aria-hidden="true">
                <Sparkles size={15} strokeWidth={2} />
              </span>
              <span className="top-folder-menu-copy">
                <span className="top-folder-menu-title">Workspace Guide</span>
                <span className="top-folder-menu-desc">Quick tour of how each screen works</span>
              </span>
            </button>
          </>
        )}
      </CrmPopover>
    </li>
  );
};

export const TopNavFolders: React.FC<TopNavFoldersProps> = ({
  folders,
  activeTab,
  onSelectTab,
  onOpenDemoTour,
  isCollapsed = false
}) => {
  const [openFolderId, setOpenFolderId] = useState<NavFolderId | null>(null);
  const [pinnedFolderId, setPinnedFolderId] = useState<NavFolderId | null>(null);

  const hoverOpenTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Close open folder when switching to collapsed mobile layout
  useEffect(() => {
    if (isCollapsed) {
      clearTimers();
      setOpenFolderId(null);
      setPinnedFolderId(null);
    }
  }, [isCollapsed]);

  const closeAll = () => {
    clearTimers();
    setOpenFolderId(null);
    setPinnedFolderId(null);
  };

  const handleTriggerClick = (folderId: NavFolderId) => {
    clearTimers();
    if (openFolderId === folderId && pinnedFolderId === folderId) {
      setOpenFolderId(null);
      setPinnedFolderId(null);
      return;
    }
    setOpenFolderId(folderId);
    setPinnedFolderId(folderId);
  };

  const handleHoverEnter = (folderId: NavFolderId) => {
    clearTimers();
    // If another folder is already open (pinned or hovered), switch immediately like a menu bar
    if (openFolderId !== null) {
      setOpenFolderId(folderId);
      if (pinnedFolderId !== null) {
        setPinnedFolderId(folderId);
      }
      return;
    }
    // Gentle intent delay on initial hover so quick sweeps across the bar don't flash popovers
    hoverOpenTimerRef.current = window.setTimeout(() => {
      setOpenFolderId(folderId);
      setPinnedFolderId(null);
    }, 95);
  };

  const handleHoverLeave = (folderId: NavFolderId) => {
    if (hoverOpenTimerRef.current !== null) {
      window.clearTimeout(hoverOpenTimerRef.current);
      hoverOpenTimerRef.current = null;
    }
    // Keep clicked/pinned folders open until user clicks outside, selects a page, or presses Escape
    if (pinnedFolderId === folderId) return;

    hoverCloseTimerRef.current = window.setTimeout(() => {
      setOpenFolderId(prev => (prev === folderId ? null : prev));
    }, 145);
  };

  const handlePopoverOpenChange = (folderId: NavFolderId, nextOpen: boolean) => {
    if (nextOpen) {
      setOpenFolderId(folderId);
      return;
    }
    setOpenFolderId(prev => (prev === folderId ? null : prev));
    setPinnedFolderId(prev => (prev === folderId ? null : prev));
  };

  if (isCollapsed) return null;

  return (
    <nav className="top-folder-nav" aria-label="Primary workspace navigation">
      <ul className="top-folder-list">
        {folders.map((folder) => (
          <FolderNavItem
            key={folder.id}
            folder={folder}
            activeTab={activeTab}
            isOpen={openFolderId === folder.id}
            isPinned={pinnedFolderId === folder.id}
            onSelectTab={onSelectTab}
            onOpenDemoTour={onOpenDemoTour}
            onTriggerClick={handleTriggerClick}
            onHoverEnter={handleHoverEnter}
            onHoverLeave={handleHoverLeave}
            onPopoverOpenChange={handlePopoverOpenChange}
            onCloseAll={closeAll}
          />
        ))}
      </ul>
    </nav>
  );
};
