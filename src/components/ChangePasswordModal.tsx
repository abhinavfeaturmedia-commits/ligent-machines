import React, { useId, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { NativeModalDialog } from './project-detail/NativeModalDialog';
import { changeOwnPassword } from '../services/authClient';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  userEmail: string;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  userEmail,
}) => {
  const titleId = useId();
  const currentPwdId = useId();
  const newPwdId = useId();
  const errorId = useId();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleClose = () => {
    setCurrentPassword('');
    setNewPassword('');
    setErrorMsg('');
    setSuccessMsg('');
    setShowCurrent(false);
    setShowNew(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (newPassword.length < 8) {
      setErrorMsg('Please choose a new password with at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await changeOwnPassword({ currentPassword, newPassword });
      setSuccessMsg('Your password has been updated and other sessions were signed out.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to update password. Please check your current password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <NativeModalDialog
      open={isOpen}
      onClose={handleClose}
      ariaLabelledBy={titleId}
      className="pdm-subdialog"
      style={{ maxWidth: '460px' }}
    >
      <div className="modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: '#fff3eb',
              color: '#c2410c',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck size={18} aria-hidden="true" />
          </div>
          <div>
            <h2 id={titleId} style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
              Change Your Password
            </h2>
            <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
              Signed in as {userEmail}
            </div>
          </div>
        </div>
        <button type="button" className="modal-close-btn" aria-label="Close change password" onClick={handleClose}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <form method="post" onSubmit={handleSubmit} aria-labelledby={titleId}>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {errorMsg && (
            <div id={errorId} className="lm-login-error" role="alert" style={{ marginBlockEnd: 0 }}>
              <AlertCircle size={16} aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#f0fdf4',
                border: '1px solid rgba(34, 197, 94, 0.3)',
                color: '#166534',
                borderRadius: '12px',
                padding: '10px 12px',
                fontSize: '12.5px',
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <input
            type="text"
            name="username"
            autoComplete="username"
            value={userEmail}
            readOnly
            tabIndex={-1}
            aria-hidden="true"
            className="lm-visually-hidden"
          />

          <div className="lm-login-field">
            <label htmlFor={currentPwdId} className="lm-login-label">
              Current Password <span aria-hidden="true">*</span>
            </label>
            <div className="lm-login-input-wrap">
              <Lock size={15} className="lm-login-input-icon" aria-hidden="true" />
              <input
                id={currentPwdId}
                name="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                required
                autoComplete="current-password"
                enterKeyHint="next"
                className="lm-login-input has-toggle"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                aria-invalid={errorMsg ? 'true' : undefined}
                aria-describedby={errorMsg ? errorId : undefined}
                placeholder="Enter your current password"
              />
              <button
                type="button"
                className="lm-login-pwd-toggle"
                aria-pressed={showCurrent}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                onClick={() => setShowCurrent((p) => !p)}
              >
                {showCurrent ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div className="lm-login-field">
            <label htmlFor={newPwdId} className="lm-login-label">
              New Password <span aria-hidden="true">*</span>
            </label>
            <div className="lm-login-input-wrap">
              <KeyRound size={15} className="lm-login-input-icon" aria-hidden="true" />
              <input
                id={newPwdId}
                name="newPassword"
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                enterKeyHint="done"
                className="lm-login-input has-toggle"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                aria-invalid={errorMsg ? 'true' : undefined}
                aria-describedby={errorMsg ? `pwd-change-hint ${errorId}` : 'pwd-change-hint'}
                placeholder="At least 8 characters"
              />
              <button
                type="button"
                className="lm-login-pwd-toggle"
                aria-pressed={showNew}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                onClick={() => setShowNew((p) => !p)}
              >
                {showNew ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
              </button>
            </div>
            <span id="pwd-change-hint" style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
              Use at least 8 characters. Updating your password signs out other active devices.
            </span>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-secondary" onClick={handleClose}>
            Close
          </button>
          <button type="submit" className="btn-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </NativeModalDialog>
  );
};
