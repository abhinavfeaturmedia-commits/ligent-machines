// Ligent Machines — Porcelain White, Flame Orange & Mahogany Staff Sign-In Portal
// Powered by Better Auth + Neon Postgres with zero demo shortcuts or client bypasses

import React, { useId, useState } from 'react';
import '../styles/login.css';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  completeInitialAdminSetup,
  signInWithCredentials,
} from '../services/authClient';
import { OptimizedPicture } from '../components/ui/OptimizedPicture';

interface StaffLoginPageProps {
  needsSetup: boolean;
  onLoginSuccess: () => Promise<void> | void;
  onNavigateToHome: () => void;
}

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({
  needsSetup,
  onLoginSuccess,
  onNavigateToHome,
}) => {
  // Sign-In Form State (no pre-filled values or client bypass)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // First-Time Director Setup State (shown strictly when user table in Postgres is empty)
  const [setupName, setSetupName] = useState('');
  const [setupDesignation, setSetupDesignation] = useState('Managing Director');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);

  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const formHeadingId = useId();
  const errorBoxId = useId();
  const signInEmailId = useId();
  const signInPasswordId = useId();
  const setupNameId = useId();
  const setupDesignationId = useId();
  const setupEmailId = useId();
  const setupPasswordId = useId();
  const setupPasswordHintId = useId();

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both your company email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithCredentials({
        email: trimmedEmail,
        password,
        rememberMe,
      });
      await onLoginSuccess();
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Sign-in failed. Please verify your email and password.'
      );
      setIsSubmitting(false);
    }
  };

  const handleInitialSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');

    if (!setupName.trim() || !setupEmail.trim() || setupPassword.length < 8) {
      setErrorMsg(
        'Please enter your full name, valid work email, and a password of at least 8 characters.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await completeInitialAdminSetup({
        name: setupName.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
        designation: setupDesignation.trim() || 'Managing Director',
      });
      await onLoginSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to create the Director account.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="lm-login-wrap">
      {/* Clean White Header Matching Homepage */}
      <header className="lm-login-header">
        <div className="lm-login-header-inner">
          <button
            type="button"
            className="lm-login-brand"
            aria-label="Ligent Machines Pvt. Ltd. — Return to Public Website"
            onClick={onNavigateToHome}
          >
            <OptimizedPicture
              src="/website_images/ligent-logo-full.png"
              alt="Ligent Machines Pvt. Ltd."
              className="lm-login-brand-logo"
              width={210}
              height={98}
            />
          </button>

          <button type="button" className="lm-login-back-btn" onClick={onNavigateToHome}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Public Website</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="lm-login-main">
        <div className="lm-login-grid">
          {/* Left Column: Porcelain Sign-In or Initial Director Setup Card */}
          <section className="lm-login-card" aria-labelledby={formHeadingId}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBlockEnd: '0.75rem' }}>
              <OptimizedPicture
                src="/website_images/ligent-mark.png"
                alt=""
                width={24}
                height={24}
                style={{ width: 24, height: 24, objectFit: 'contain' }}
              />
              <span className="lm-login-eyebrow" style={{ marginBlockEnd: 0 }}>
                <Lock size={12} aria-hidden="true" />
                {needsSetup ? 'One-Time Production Setup' : 'Internal Operations ERP'}
              </span>
            </div>

            {needsSetup ? (
              <>
                <h1 id={formHeadingId} className="lm-login-title">
                  Create Managing Director Account
                </h1>
                <p className="lm-login-subtitle">
                  Your database is connected with zero staff accounts. Create the primary Director login to unlock the workspace and add your team later.
                </p>

                {errorMsg && (
                  <div id={errorBoxId} className="lm-login-error" role="alert" aria-live="polite">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form className="lm-login-form" onSubmit={handleInitialSetupSubmit} noValidate>
                  <div className="lm-login-field">
                    <label className="lm-login-label" htmlFor={setupNameId}>
                      Full Name
                    </label>
                    <div className="lm-login-input-wrap">
                      <UserPlus size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={setupNameId}
                        name="name"
                        type="text"
                        autoComplete="name"
                        className="lm-login-input"
                        placeholder="e.g. Rajesh Deshmukh"
                        value={setupName}
                        onChange={(e) => setSetupName(e.target.value)}
                        aria-invalid={errorMsg ? 'true' : undefined}
                        required
                      />
                    </div>
                  </div>

                  <div className="lm-login-field">
                    <label className="lm-login-label" htmlFor={setupDesignationId}>
                      Designation
                    </label>
                    <div className="lm-login-input-wrap">
                      <Briefcase size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={setupDesignationId}
                        name="designation"
                        type="text"
                        autoComplete="organization-title"
                        className="lm-login-input"
                        value={setupDesignation}
                        onChange={(e) => setSetupDesignation(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="lm-login-field">
                    <label className="lm-login-label" htmlFor={setupEmailId}>
                      Work Email Address
                    </label>
                    <div className="lm-login-input-wrap">
                      <Mail size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={setupEmailId}
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="lm-login-input"
                        placeholder="director@ligentmachines.com"
                        value={setupEmail}
                        onChange={(e) => setSetupEmail(e.target.value)}
                        aria-invalid={errorMsg ? 'true' : undefined}
                        required
                      />
                    </div>
                  </div>

                  <div className="lm-login-field">
                    <label className="lm-login-label" htmlFor={setupPasswordId}>
                      Director Password
                    </label>
                    <div className="lm-login-input-wrap">
                      <KeyRound size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={setupPasswordId}
                        name="password"
                        type={showSetupPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        className="lm-login-input has-toggle"
                        placeholder="Minimum 8 characters"
                        value={setupPassword}
                        onChange={(e) => setSetupPassword(e.target.value)}
                        aria-describedby={setupPasswordHintId}
                        aria-invalid={errorMsg ? 'true' : undefined}
                        required
                      />
                      <button
                        type="button"
                        className="lm-login-pwd-toggle"
                        aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showSetupPassword}
                        onClick={() => setShowSetupPassword((prev) => !prev)}
                      >
                        {showSetupPassword ? (
                          <EyeOff size={16} aria-hidden="true" />
                        ) : (
                          <Eye size={16} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p
                      id={setupPasswordHintId}
                      style={{ margin: '0.2rem 0 0', fontSize: '0.76rem', color: '#5c3a28', lineHeight: 1.4 }}
                    >
                      Use at least 8 characters. Once signed in, you can create logins for your team inside Staff &amp; Logins (Profile menu or Settings folder).
                    </p>
                  </div>

                  <button type="submit" className="lm-login-submit" disabled={isSubmitting}>
                    <span>{isSubmitting ? 'Initializing Database...' : 'Create Director Account & Sign In'}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </form>
              </>
            ) : (
              <>
                <h1 id={formHeadingId} className="lm-login-title">
                  Sign in to Ligent Workspace
                </h1>
                <p className="lm-login-subtitle">
                  Enter your Ligent Machines staff credentials to access your division workspace.
                </p>

                {errorMsg && (
                  <div id={errorBoxId} className="lm-login-error" role="alert" aria-live="polite">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form className="lm-login-form" onSubmit={handleCredentialLogin} noValidate>
                  <div className="lm-login-field">
                    <label className="lm-login-label" htmlFor={signInEmailId}>
                      Corporate Email
                    </label>
                    <div className="lm-login-input-wrap">
                      <Mail size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={signInEmailId}
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="lm-login-input"
                        placeholder="name@ligentmachines.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={errorMsg ? 'true' : undefined}
                        aria-describedby={errorMsg ? errorBoxId : undefined}
                        required
                      />
                    </div>
                  </div>

                  <div className="lm-login-field">
                    <div className="lm-login-label-row">
                      <label className="lm-login-label" htmlFor={signInPasswordId}>
                        Password
                      </label>
                      <button
                        type="button"
                        className="lm-login-inline-action"
                        aria-expanded={showForgotHelp}
                        onClick={() => setShowForgotHelp((prev) => !prev)}
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="lm-login-input-wrap">
                      <KeyRound size={16} className="lm-login-input-icon" aria-hidden="true" />
                      <input
                        id={signInPasswordId}
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        className="lm-login-input has-toggle"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={errorMsg ? 'true' : undefined}
                        aria-describedby={errorMsg ? errorBoxId : undefined}
                        required
                      />
                      <button
                        type="button"
                        className="lm-login-pwd-toggle"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? (
                          <EyeOff size={16} aria-hidden="true" />
                        ) : (
                          <Eye size={16} aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {showForgotHelp && (
                    <div
                      role="status"
                      aria-live="polite"
                      style={{
                        background: '#fffaf7',
                        border: '1px solid rgba(253, 103, 2, 0.25)',
                        borderRadius: '12px',
                        padding: '0.75rem 0.9rem',
                        fontSize: '0.8rem',
                        color: '#5c3a28',
                        lineHeight: 1.5,
                      }}
                    >
                      <strong>Password resets are managed internally:</strong> Contact your Managing Director or ERP Administrator to issue a fresh password under <strong>Staff &amp; Logins</strong>, or sign in and update it via the top-right profile menu.
                    </div>
                  )}

                  <label className="lm-login-checkbox-row">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Keep me signed in on this workstation</span>
                  </label>

                  <button type="submit" className="lm-login-submit" disabled={isSubmitting}>
                    <span>{isSubmitting ? 'Verifying Credentials...' : 'Sign In to Workspace'}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </form>
              </>
            )}
          </section>

          {/* Right Column: Bright Industrial Showcase Card */}
          <aside className="lm-login-showcase" aria-label="Precision Metrology Overview">
            <div>
              <span className="lm-login-eyebrow">Precision Metrology &bull; Pune Works</span>
              <h2 className="lm-login-showcase-heading">
                Where micron tolerances meet <span>industrial execution.</span>
              </h2>
            </div>

            <p className="lm-login-showcase-desc">
              Everyone on the team gets a calm, visual home screen built just for their daily job&mdash;from quotes and floor tasks to deliveries and bills.
            </p>

            <div className="lm-login-showcase-card">
              <OptimizedPicture
                src="/website_images/HBM-3.1-960x647-1-600x500.jpeg"
                alt="HBM-3 4-Axis Heavy Boring Machine inside Pune Workshop Bay 2"
                width={600}
                height={500}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
              />
              <div className="lm-login-showcase-overlay">
                <div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.95rem' }}>
                    HBM-3 4-Axis Heavy Boring Retrofit
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                    Pune Workshop Bay #2 &bull; ISO 9001:2015
                  </div>
                </div>
                <span style={{ background: 'rgba(194, 65, 12, 0.94)', color: '#ffffff', padding: '0.28rem 0.7rem', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                  &lt; 0.015mm Laser
                </span>
              </div>
            </div>

            <div className="lm-login-chips">
              <span className="lm-login-chip">
                <span className="lm-login-chip-dot" aria-hidden="true" />
                Bay #2 Active
              </span>
              <span className="lm-login-chip">
                <span className="lm-login-chip-dot" aria-hidden="true" />
                Renishaw Verified
              </span>
              <span className="lm-login-chip">
                <span className="lm-login-chip-dot" aria-hidden="true" />
                GE &amp; Godrej Clearance
              </span>
            </div>
          </aside>
        </div>
      </main>

      {/* Light Security Footer */}
      <footer className="lm-login-footer">
        <div className="lm-login-footer-inner">
          <div className="lm-login-security-row">
            <span>
              <ShieldCheck size={14} color="#c2410c" aria-hidden="true" />
              TLS Encrypted Session
            </span>
            <span>
              <Lock size={13} color="#c2410c" aria-hidden="true" />
              Server-Enforced RBAC
            </span>
            <span>
              <CheckCircle2 size={14} color="#c2410c" aria-hidden="true" />
              Postgres Audit Trail
            </span>
          </div>
          <div>
            &copy; {new Date().getFullYear()} Ligent Machines Pvt. Ltd. Internal ERP Operating System.
          </div>
        </div>
      </footer>
    </div>
  );
};
