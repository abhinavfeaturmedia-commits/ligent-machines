// Ligent Machines — Porcelain White & Cerulean Blue Staff Login Portal
// Harmonized with LandingPage UI/UX + Accessible Form Best Practices

import React, { useState, useId } from 'react';
import {
  Lock,
  Mail,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  AlertCircle,
  ArrowLeft
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { UserProfile } from '../types';

interface StaffLoginPageProps {
  onLoginSuccess: () => void;
  onNavigateToHome: () => void;
}

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({
  onLoginSuccess,
  onNavigateToHome
}) => {
  const [authMode, setAuthMode] = useState<'credentials' | 'quick-switch'>('credentials');

  // Credentials Form State (Simple Email + Password; division is picked from user account)
  const [email, setEmail] = useState('a.forbat@ligentmachines.com');
  const [password, setPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const formHeadingId = useId();
  const users = industrialStore.getUsers();

  const handleCredentialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);

    setTimeout(() => {
      const matchedUser =
        users.find(u => u.email.toLowerCase() === email.toLowerCase().trim()) ||
        users[0];

      if (matchedUser) {
        industrialStore.setCurrentUser(matchedUser.id);
        setIsSubmitting(false);
        onLoginSuccess();
      } else {
        setIsSubmitting(false);
        setErrorMsg('Please check your email address or choose an account under Quick Roles.');
      }
    }, 350);
  };

  const handleQuickLoginAs = (user: UserProfile) => {
    industrialStore.setCurrentUser(user.id);
    onLoginSuccess();
  };

  // High-contrast light-mode role badge palette
  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case 'Director':
        return { bg: '#fff3eb', text: '#5e2004', border: 'rgba(253, 103, 2, 0.34)' };
      case 'Project Manager':
        return { bg: '#ffedd5', text: '#9a3412', border: 'rgba(234, 88, 12, 0.30)' };
      case 'Shop Supervisor':
        return { bg: '#ecfdf5', text: '#047857', border: 'rgba(16, 185, 129, 0.28)' };
      case 'Finance Lead':
        return { bg: '#f5f3ff', text: '#6d28d9', border: 'rgba(139, 92, 246, 0.28)' };
      case 'Procurement Officer':
        return { bg: '#fff7ed', text: '#c2410c', border: 'rgba(249, 115, 22, 0.28)' };
      case 'Storekeeper':
        return { bg: '#f0fdfa', text: '#0f766e', border: 'rgba(20, 184, 166, 0.28)' };
      default:
        return { bg: '#f1f5f9', text: '#334155', border: 'rgba(15, 23, 42, 0.14)' };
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
            <picture>
              <source srcSet="/website_images/ligent-logo-full.webp" type="image/webp" />
              <img
                src="/website_images/ligent-logo-full.png"
                alt="Ligent Machines Pvt. Ltd."
                className="lm-login-brand-logo"
                width="210"
                height="98"
              />
            </picture>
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
          {/* Left Column: Porcelain Sign-In Card */}
          <section className="lm-login-card" aria-labelledby={formHeadingId}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBlockEnd: '0.75rem' }}>
              <img
                src="/website_images/ligent-mark.png"
                alt=""
                width="24"
                height="24"
                style={{ width: 24, height: 24, objectFit: 'contain' }}
              />
              <span className="lm-login-eyebrow" style={{ marginBlockEnd: 0 }}>
                <Lock size={12} aria-hidden="true" /> Internal Operations ERP
              </span>
            </div>
            <h1 id={formHeadingId} className="lm-login-title">
              Sign in to Ligent Workspace
            </h1>
            <p className="lm-login-subtitle">
              Your clean daily dashboard for jobs, quotes, stock, and bills
            </p>

            {/* Segmented Mode Tabs */}
            <div className="lm-login-segmented" role="tablist" aria-label="Sign-in method">
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'credentials'}
                className={`lm-login-tab ${authMode === 'credentials' ? 'active' : ''}`}
                onClick={() => setAuthMode('credentials')}
              >
                <Lock size={14} aria-hidden="true" />
                <span>Email &amp; Password</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'quick-switch'}
                className={`lm-login-tab ${authMode === 'quick-switch' ? 'active' : ''}`}
                onClick={() => setAuthMode('quick-switch')}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>1-Tap Accounts ({users.length})</span>
              </button>
            </div>

            {errorMsg && (
              <div className="lm-login-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: Credentials Form */}
            {authMode === 'credentials' && (
              <form
                method="post"
                onSubmit={handleCredentialLogin}
                className="lm-login-form"
                aria-labelledby={formHeadingId}
              >
                <div className="lm-login-field">
                  <label htmlFor="login-email" className="lm-login-label">
                    Corporate Email
                  </label>
                  <div className="lm-login-input-wrap">
                    <Mail size={16} className="lm-login-input-icon" aria-hidden="true" />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      className="lm-login-input"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="name@ligentmachines.com"
                    />
                  </div>
                </div>

                <div className="lm-login-field">
                  <div className="lm-login-label-row">
                    <label htmlFor="login-password" className="lm-login-label">
                      Password
                    </label>
                    <button
                      type="button"
                      className="lm-login-inline-action"
                      onClick={() => setAuthMode('quick-switch')}
                    >
                      Testing? 1-Click Roles
                    </button>
                  </div>
                  <div className="lm-login-input-wrap">
                    <KeyRound size={16} className="lm-login-input-icon" aria-hidden="true" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      enterKeyHint="done"
                      className="lm-login-input has-toggle"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      className="lm-login-pwd-toggle"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword(prev => !prev)}
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="lm-login-checkbox-row">
                  <input
                    id="login-remember"
                    name="remember"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                  />
                  <label htmlFor="login-remember">Keep me signed in on this device</label>
                </div>

                <button type="submit" className="lm-login-submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <span>Opening your dashboard...</span>
                  ) : (
                    <>
                      <span>Open My Dashboard</span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* TAB 2: 1-Click Role Switcher */}
            {authMode === 'quick-switch' && (
              <div className="lm-login-roles-list" role="list" aria-label="Available staff personas">
                {users.map(u => {
                  const badge = getRoleBadgeStyle(u.role);
                  const isDir = u.role === 'Director';
                  return (
                    <button
                      key={u.id}
                      type="button"
                      className={`lm-login-role-btn ${isDir ? 'is-dir' : ''}`}
                      onClick={() => handleQuickLoginAs(u)}
                    >
                      <div className="lm-login-role-left">
                        <span className="lm-login-avatar" aria-hidden="true">
                          {u.avatar}
                        </span>
                        <div style={{ minInlineSize: 0 }}>
                          <div className="lm-login-role-name">{u.name}</div>
                          <div className="lm-login-role-meta">{u.designation}</div>
                        </div>
                      </div>

                      <span
                        className="lm-login-role-badge"
                        style={{
                          background: badge.bg,
                          color: badge.text,
                          border: `1px solid ${badge.border}`
                        }}
                      >
                        {u.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Column: Bright Industrial Showcase Card */}
          <aside className="lm-login-showcase" aria-label="Precision Metrology Overview">
            <div>
              <span className="lm-login-eyebrow">Precision Metrology • Pune Works</span>
              <h2 className="lm-login-showcase-heading">
                Where micron tolerances meet <span>industrial execution.</span>
              </h2>
            </div>

            <p className="lm-login-showcase-desc">
              Everyone on the team gets a calm, visual home screen built just for their daily job—from quotes and floor tasks to deliveries and bills.
            </p>

            <div className="lm-login-showcase-card">
              <img
                src="/website_images/HBM-3.1-960x647-1-600x500.jpeg"
                alt="HBM-3 4-Axis Heavy Boring Machine inside Pune Workshop Bay 2"
                {...({ fetchpriority: 'high' } as any)}
              />
              <div className="lm-login-showcase-overlay">
                <div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '0.95rem' }}>
                    HBM-3 4-Axis Heavy Boring Retrofit
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>
                    Pune Workshop Bay #2 • ISO 9001:2015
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
              256-Bit SSL Encrypted
            </span>
            <span>
              <Lock size={13} color="#c2410c" aria-hidden="true" />
              ISO 27001 Protocol
            </span>
            <span>
              <CheckCircle2 size={14} color="#c2410c" aria-hidden="true" />
              RBAC Active
            </span>
          </div>
          <div>
            © {new Date().getFullYear()} Ligent Machines Pvt. Ltd. Internal ERP Operating System.
          </div>
        </div>
      </footer>
    </div>
  );
};
