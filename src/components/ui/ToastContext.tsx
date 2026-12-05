// Apple-Inspired Toast Notification & Native <dialog> Confirmation System
// Replaces blocking window.alert() and window.confirm() across all admin modules

import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, title?: string) => void;
  confirmAction: (options: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
      confirmAction: async (opts) => window.confirm(`${opts.title}\n\n${opts.message}`)
    };
  }
  return ctx;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (val: boolean) => void;
  } | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const toastStackRef = useRef<HTMLDivElement>(null);

  const syncToastTopLayer = useCallback(() => {
    const el = toastStackRef.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el || !Object.hasOwn(HTMLElement.prototype, 'popover')) return;
    try {
      if (el.matches(':popover-open')) {
        el.hidePopover?.();
      }
      el.showPopover?.();
    } catch {
      // Fallback to fixed z-index stacking when popover state is unavailable
    }
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success', title?: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev.slice(-3), { id, title, message, type }]);
    requestAnimationFrame(() => syncToastTopLayer());
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4200);
  }, [syncToastTopLayer]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const confirmAction = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setConfirmState({ options, resolve });
    });
  }, []);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (confirmState) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [confirmState]);

  const handleConfirmChoice = (accepted: boolean) => {
    if (!confirmState) return;
    confirmState.resolve(accepted);
    setConfirmState(null);
  };

  const getIcon = (type: ToastType) => {
    switch (type) {
      case 'success': return <CheckCircle2 size={16} color="#059669" />;
      case 'warning': return <AlertTriangle size={16} color="#d97706" />;
      case 'error': return <XCircle size={16} color="#dc2626" />;
      case 'info': default: return <Info size={16} color="#0284c7" />;
    }
  };

  const isPopoverSupported = typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

  useEffect(() => {
    const el = toastStackRef.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el || !isPopoverSupported) return;
    try {
      if (toasts.length > 0) {
        if (!el.matches(':popover-open')) {
          el.showPopover?.();
        }
      } else if (el.matches(':popover-open')) {
        el.hidePopover?.();
      }
    } catch {
      // Ignore if element is detached during transition
    }
  }, [toasts.length, isPopoverSupported]);

  return (
    <ToastContext.Provider value={{ showToast, confirmAction }}>
      {children}

      {/* Non-blocking Apple Toast Stack (promoted to top layer via popover="manual" when supported) */}
      {toasts.length > 0 && (
        <div
          ref={toastStackRef}
          className="apple-toast-stack"
          role="status"
          aria-live="polite"
          {...(isPopoverSupported ? ({ popover: 'manual' } as Record<string, string>) : {})}
        >
          {toasts.map(t => (
            <div key={t.id} className={`apple-toast apple-toast-${t.type}`}>
              <div className="apple-toast-icon">{getIcon(t.type)}</div>
              <div className="apple-toast-body">
                {t.title && <div className="apple-toast-title">{t.title}</div>}
                <div className="apple-toast-msg">{t.message}</div>
              </div>
              <button
                type="button"
                className="apple-toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Native <dialog> Confirmation Sheet */}
      <dialog
        ref={dialogRef}
        className="apple-native-dialog"
        aria-labelledby="apple-confirm-title"
        onCancel={(e) => {
          e.preventDefault();
          handleConfirmChoice(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            const rect = dialogRef.current.getBoundingClientRect();
            const inside =
              e.clientX >= rect.left &&
              e.clientX <= rect.right &&
              e.clientY >= rect.top &&
              e.clientY <= rect.bottom;
            if (!inside) handleConfirmChoice(false);
          }
        }}
      >
        {confirmState && (
          <div className="apple-confirm-card">
            <div className="apple-confirm-header">
              <div className={`apple-confirm-icon ${confirmState.options.tone === 'danger' ? 'danger' : 'primary'}`}>
                {confirmState.options.tone === 'danger' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              </div>
              <div>
                <h1 id="apple-confirm-title" className="apple-confirm-title">
                  {confirmState.options.title}
                </h1>
                <p className="apple-confirm-msg">{confirmState.options.message}</p>
              </div>
            </div>
            <div className="apple-confirm-footer">
              <button
                type="button"
                className="btn-secondary"
                autoFocus
                onClick={() => handleConfirmChoice(false)}
              >
                {confirmState.options.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                className={confirmState.options.tone === 'danger' ? 'btn-danger' : 'btn-lime'}
                onClick={() => handleConfirmChoice(true)}
              >
                {confirmState.options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ToastContext.Provider>
  );
};
