import React, { useEffect, useRef } from 'react';

interface NativeModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  className?: string;
  style?: React.CSSProperties;
  closeOnBackdropClick?: boolean;
  blockEscapeClose?: boolean;
  children: React.ReactNode;
}

/**
 * Native <dialog> wrapper opened via showModal() with top-layer scroll containment,
 * Esc/back-gesture support, and cross-browser closedby="any" light-dismiss fallback.
 */
export const NativeModalDialog: React.FC<NativeModalDialogProps> = ({
  open,
  onClose,
  ariaLabelledBy,
  className = 'pdm-subdialog',
  style,
  closeOnBackdropClick = true,
  blockEscapeClose = false,
  children
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (open) {
      if (!dlg.open) {
        dlg.showModal();
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  const isOutsideDialog = (clientX: number, clientY: number, dlg: HTMLDialogElement) => {
    const rect = dlg.getBoundingClientRect();
    return (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    );
  };

  if (!open) return null;

  const closedByProps = closeOnBackdropClick ? ({ closedby: 'any' } as Record<string, string>) : {};

  return (
    <dialog
      ref={dialogRef}
      className={className}
      style={style}
      aria-labelledby={ariaLabelledBy}
      {...closedByProps}
      onCancel={(e) => {
        e.preventDefault();
        if (!blockEscapeClose) {
          onClose();
        }
      }}
      onClose={() => {
        if (open) onClose();
      }}
      onPointerDown={(e) => {
        const dlg = dialogRef.current;
        if (!closeOnBackdropClick || !dlg || ('closedBy' in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = false;
          return;
        }
        pressedOutsideRef.current = isOutsideDialog(e.clientX, e.clientY, dlg);
      }}
      onPointerUp={(e) => {
        const dlg = dialogRef.current;
        if (!closeOnBackdropClick || !dlg || ('closedBy' in HTMLDialogElement.prototype)) return;
        if (pressedOutsideRef.current && isOutsideDialog(e.clientX, e.clientY, dlg)) {
          pressedOutsideRef.current = false;
          onClose();
        } else {
          pressedOutsideRef.current = false;
        }
      }}
    >
      {children}
    </dialog>
  );
};
