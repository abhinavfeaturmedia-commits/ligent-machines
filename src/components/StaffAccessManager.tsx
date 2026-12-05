import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { BusinessScope, UserRole } from '../types';
import { industrialStore } from '../services/store';
import {
  createAdminUser,
  deleteAdminUser,
  fetchAdminUsers,
  updateAdminUser,
  type StaffAdminUser,
} from '../services/authClient';
import { useToast } from './ui/ToastContext';

const ALL_STAFF_ROLES: UserRole[] = [
  'Project Manager',
  'Shop Supervisor',
  'Storekeeper',
  'Procurement Officer',
  'Finance Lead',
  'Sales Lead',
  'Admin',
  'Director',
];

const DIVISION_SCOPES: BusinessScope[] = [
  'ALL',
  'Civil Construction',
  'Machine Repair & Selling',
  'Fabrication',
  'Machine Shop',
];

const ROLE_ACCESS_SUMMARY: Record<UserRole, string> = {
  Director:
    'Full company access across all 4 divisions, profit margins, budget overrides, approvals, settings, and team accounts.',
  Admin:
    'Manages staff logins, role permissions, GST details, document numbers, and backups without financial profit overrides.',
  'Project Manager':
    'Manages jobs, project plans, kickoff checklists, stage budgets, and team material requests (IPRs) in their division.',
  'Shop Supervisor':
    'Sees assigned shop-floor tasks, daily progress updates, and field/shop expense entries for their division.',
  'Procurement Officer':
    'Manages supplier RFQs, vendor comparison, purchase orders, and 3-way bill checks for their division.',
  Storekeeper:
    'Controls warehouse inventory, stock reservations, issue slips, and Goods Receipt Notes (GRN).',
  'Finance Lead':
    'Manages budgets, customer tax invoices, GST E-Invoice / E-Way Bills, and supplier payment tracking.',
  'Sales Lead':
    'Handles incoming customer web RFQs, commercial leads, quotations, and Customer PO handovers.',
};

function generateStrongStaffPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%';
  const all = upper + lower + digits + symbols;

  const pick = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  };

  const chars = [
    pick(upper),
    pick(lower),
    pick(digits),
    pick(symbols),
    ...Array.from({ length: 8 }, () => pick(all)),
  ];

  // Fisher-Yates shuffle using crypto randomness
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function validatePasswordClient(pwd: string): string | null {
  if (pwd.length < 8 || pwd.length > 128) {
    return 'Password must be between 8 and 128 characters.';
  }
  if (pwd.trim() !== pwd) {
    return 'Password cannot begin or end with spaces.';
  }
  if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
    return 'Password must contain at least 1 letter and 1 number.';
  }
  return null;
}

interface AllocatedCredentialsBanner {
  actionLabel: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  assignedBusiness: BusinessScope;
}

export const StaffAccessManager: React.FC = () => {
  const { showToast, confirmAction } = useToast();
  const currentUser = industrialStore.getCurrentUser();
  const isCurrentDirector = currentUser.role === 'Director';
  const canManageStaff = currentUser.role === 'Director' || currentUser.role === 'Admin';

  const formHeadingId = useId();
  const searchInputId = useId();

  const [staffDirectory, setStaffDirectory] = useState<StaffAdminUser[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Add Staff & Allocate Login Form
  const [showAddForm, setShowAddForm] = useState(true);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDesignation, setNewDesignation] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Project Manager');
  const [newDivision, setNewDivision] = useState<BusinessScope>('Fabrication');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // One-Time Allocated Credentials Banner (held strictly in memory until dismissed)
  const [allocatedCreds, setAllocatedCreds] = useState<AllocatedCredentialsBanner | null>(null);
  const [showAllocatedPwd, setShowAllocatedPwd] = useState(true);
  const [copiedBanner, setCopiedBanner] = useState(false);

  // Inline Edit Info / Reset Password States
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editEmail, setEditEmail] = useState('');

  const [resetPwdMemberId, setResetPwdMemberId] = useState<string | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);

  const availableRoleOptions = useMemo(
    () =>
      ALL_STAFF_ROLES.filter((role) =>
        isCurrentDirector ? true : role !== 'Director'
      ),
    [isCurrentDirector]
  );

  const loadLiveDirectory = async () => {
    if (!canManageStaff) return;
    setStaffLoading(true);
    setStaffError('');
    try {
      const liveUsers = await fetchAdminUsers();
      setStaffDirectory(liveUsers);
      industrialStore.setStaffDirectory(liveUsers.filter((u) => u.isActive));
    } catch (err: any) {
      setStaffError(err?.message || 'Unable to load staff accounts from Neon Postgres.');
    } finally {
      setStaffLoading(false);
    }
  };

  useEffect(() => {
    void loadLiveDirectory();
  }, [canManageStaff]);

  const handleRoleSelectForNewStaff = (selectedRole: UserRole) => {
    setNewRole(selectedRole);
    if (selectedRole === 'Director' || selectedRole === 'Admin') {
      setNewDivision('ALL');
    } else if (newDivision === 'ALL') {
      setNewDivision('Fabrication');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    setStaffError('');

    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanDesig = newDesignation.trim() || newRole;

    if (cleanName.length < 2) {
      setStaffError('Please enter the staff member’s full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setStaffError('Please enter a valid corporate email address for their login.');
      return;
    }
    const pwdIssue = validatePasswordClient(newPassword);
    if (pwdIssue) {
      setStaffError(pwdIssue);
      return;
    }

    setIsCreating(true);
    try {
      const created = await createAdminUser({
        name: cleanName,
        email: cleanEmail,
        password: newPassword,
        role: newRole,
        assignedBusiness: newDivision,
        designation: cleanDesig,
      });

      setAllocatedCreds({
        actionLabel: 'New Staff Login Created',
        name: created.name,
        email: created.email,
        password: newPassword,
        role: created.role,
        assignedBusiness: created.assignedBusiness,
      });
      setShowAllocatedPwd(true);
      setCopiedBanner(false);

      setNewName('');
      setNewEmail('');
      setNewDesignation('');
      setNewPassword('');
      setShowNewPassword(false);

      showToast(`Login and password allocated for ${created.name}.`, 'success');
      await loadLiveDirectory();
    } catch (err: any) {
      setStaffError(err?.message || 'Unable to create staff login.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSaveMemberProfile = async (member: StaffAdminUser) => {
    setStaffError('');
    const cleanName = editName.trim();
    const cleanEmail = editEmail.trim().toLowerCase();
    const cleanDesig = editDesignation.trim() || member.role;

    if (cleanName.length < 2) {
      setStaffError('Staff name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setStaffError('Please provide a valid login email address.');
      return;
    }

    setBusyUserId(member.id);
    try {
      await updateAdminUser({
        userId: member.id,
        name: cleanName,
        designation: cleanDesig,
        email: cleanEmail,
      });
      setEditingMemberId(null);
      showToast(`Updated details for ${cleanName}.`, 'success');
      await loadLiveDirectory();
    } catch (err: any) {
      setStaffError(err?.message || 'Unable to update staff profile.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleAllocateNewPassword = async (member: StaffAdminUser) => {
    setStaffError('');
    const pwdIssue = validatePasswordClient(resetPwdValue);
    if (pwdIssue) {
      setStaffError(pwdIssue);
      return;
    }

    setBusyUserId(member.id);
    try {
      await updateAdminUser({
        userId: member.id,
        newPassword: resetPwdValue,
      });

      setAllocatedCreds({
        actionLabel: 'New Password Allocated',
        name: member.name,
        email: member.email,
        password: resetPwdValue,
        role: member.role,
        assignedBusiness: member.assignedBusiness,
      });
      setShowAllocatedPwd(true);
      setCopiedBanner(false);
      setResetPwdMemberId(null);
      setResetPwdValue('');
      setShowResetPwd(false);

      showToast(`New password saved for ${member.name}. Previous sessions signed out.`, 'success');
      await loadLiveDirectory();
    } catch (err: any) {
      setStaffError(err?.message || 'Password update failed.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteStaff = async (member: StaffAdminUser) => {
    const ok = await confirmAction({
      title: `Remove ${member.name}?`,
      message: `This permanently deletes "${member.email}" and revokes all access to Ligent ERP. Existing project logs and records remain intact.`,
      confirmLabel: 'Delete Staff Login',
      tone: 'danger',
    });
    if (!ok) return;

    setBusyUserId(member.id);
    setStaffError('');
    try {
      await deleteAdminUser(member.id);
      if (allocatedCreds?.email === member.email) {
        setAllocatedCreds(null);
      }
      showToast(`Removed login for ${member.name}.`, 'success');
      await loadLiveDirectory();
    } catch (err: any) {
      setStaffError(err?.message || 'Unable to delete staff member.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCopyCredentials = async () => {
    if (!allocatedCreds) return;
    const portalUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/login` : 'https://ligent-machines.vercel.app/login';
    const message = [
      `Ligent Machines ERP — Staff Login Credentials`,
      `Name: ${allocatedCreds.name}`,
      `Role: ${allocatedCreds.role}`,
      `Division Access: ${allocatedCreds.assignedBusiness === 'ALL' ? 'All Divisions' : allocatedCreds.assignedBusiness}`,
      `Sign-In Link: ${portalUrl}`,
      `Login Email: ${allocatedCreds.email}`,
      `Password: ${allocatedCreds.password}`,
      `Tip: Sign in and update your personal password anytime from the top-right profile menu.`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(message);
      setCopiedBanner(true);
      showToast('Login credentials copied to clipboard.', 'success');
    } catch {
      showToast('Could not access clipboard automatically—copy from the card directly.', 'warning');
    }
  };

  if (!canManageStaff) {
    return (
      <div className="bento-card col-12" style={{ padding: '28px', textAlign: 'center' }}>
        <Lock size={28} color="#c2410c" style={{ margin: '0 auto 10px' }} />
        <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px' }}>Director or Admin Permission Required</h2>
        <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
          Only the Managing Director or ERP Administrator can add colleagues and allocate login credentials.
        </p>
      </div>
    );
  }

  const activeCount = staffDirectory.filter((u) => u.isActive).length;
  const globalCount = staffDirectory.filter((u) => u.isActive && u.assignedBusiness === 'ALL').length;
  const scopedCount = staffDirectory.filter((u) => u.isActive && u.assignedBusiness !== 'ALL').length;

  const filteredStaff = staffDirectory.filter((m) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      m.role.toLowerCase().includes(q) ||
      m.designation.toLowerCase().includes(q) ||
      m.assignedBusiness.toLowerCase().includes(q)
    );
  });

  const passwordValidLive = validatePasswordClient(newPassword) === null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Active Staff Logins</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#ecfdf5', color: 'var(--color-emerald)' }}>
              <UserCheck size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: 'var(--color-emerald)' }}>
            {activeCount} Active
          </div>
          <span className="apple-kpi-sub">{staffDirectory.length} total accounts in database</span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Cross-Division Access</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#fff3eb', color: '#c2410c' }}>
              <Globe size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">{globalCount} Users</div>
          <span className="apple-kpi-sub">Directors, Admins &amp; group leads</span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Division-Scoped Staff</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0284c7' }}>
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">{scopedCount} Staff</div>
          <span className="apple-kpi-sub">Locked strictly to 1 business unit</span>
        </div>
      </div>

      {/* One-Time Shareable Credentials Card (Memory-only right after creation/reset) */}
      {allocatedCreds && (
        <div
          role="status"
          aria-live="polite"
          style={{
            background: '#f0fdf4',
            border: '1px solid rgba(22, 163, 74, 0.35)',
            borderRadius: '14px',
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CheckCircle2 size={20} color="#16a34a" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '14px', color: '#14532d' }}>
                  {allocatedCreds.actionLabel}: {allocatedCreds.name}
                </div>
                <div style={{ fontSize: '12px', color: '#166534' }}>
                  Share these login details with your team member now. For security, this password will not be visible again once you close this box.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ fontSize: '12px', padding: '7px 14px', background: '#16a34a' }}
                onClick={() => void handleCopyCredentials()}
              >
                {copiedBanner ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedBanner ? 'Copied Login Card' : 'Copy Login & Password'}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '12px', padding: '7px 12px' }}
                onClick={() => setAllocatedCreds(null)}
              >
                Dismiss
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '10px',
              background: '#ffffff',
              borderRadius: '10px',
              padding: '12px 14px',
              border: '1px solid rgba(22, 163, 74, 0.2)',
              fontSize: '12.5px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Login Email</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>{allocatedCreds.email}</div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Allocated Password</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#0f172a' }}>
                  {showAllocatedPwd ? allocatedCreds.password : '••••••••••••'}
                </span>
                <button
                  type="button"
                  aria-label={showAllocatedPwd ? 'Hide allocated password' : 'Show allocated password'}
                  onClick={() => setShowAllocatedPwd((p) => !p)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569', padding: '2px' }}
                >
                  {showAllocatedPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Role &amp; Division Scope</div>
              <div style={{ fontWeight: 700, color: '#0f172a' }}>
                {allocatedCreds.role} &bull; {allocatedCreds.assignedBusiness === 'ALL' ? 'All Divisions' : allocatedCreds.assignedBusiness}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div className="card-header-row" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#fff3eb',
                color: '#c2410c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Users size={18} />
            </div>
            <div>
              <h2 className="card-title" style={{ fontSize: '15.5px' }}>
                Staff Directory &amp; Login Allocation
              </h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Add staff members, allocate their email login and password, set role &amp; division limits, or revoke access anytime.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="search-pill-container" style={{ width: '220px' }}>
              <Search size={13} className="search-icon" aria-hidden="true" />
              <input
                id={searchInputId}
                type="text"
                className="search-input"
                aria-label="Filter staff members"
                placeholder="Search name, email, role..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => void loadLiveDirectory()}
              disabled={staffLoading}
              style={{ fontSize: '12px', padding: '7px 12px' }}
            >
              <RefreshCw size={14} />
              <span>{staffLoading ? 'Syncing...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setStaffError('');
                setShowAddForm((prev) => !prev);
              }}
              style={{ fontSize: '12px', padding: '8px 15px' }}
            >
              <UserPlus size={14} />
              <span>{showAddForm ? 'Hide Add Staff Form' : 'Add Staff & Allocate Login'}</span>
            </button>
          </div>
        </div>

        {staffError && (
          <div className="explain-banner alert" role="alert" aria-live="polite">
            <AlertTriangle size={16} />
            <span>{staffError}</span>
          </div>
        )}

        {/* Create Staff & Allocate Credentials Panel */}
        {showAddForm && (
          <form
            aria-labelledby={formHeadingId}
            onSubmit={handleCreateStaff}
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h3 id={formHeadingId} style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Allocate New Staff Member Login &amp; Password
              </h3>
              <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                Stored securely with Better Auth scrypt hashing in Neon Postgres
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  className="form-input"
                  placeholder="e.g. Vikram Kulkarni"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                  Job Title / Designation
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={`e.g. ${newRole}`}
                  value={newDesignation}
                  onChange={(e) => setNewDesignation(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                  Login Email Address *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type="email"
                    required
                    autoComplete="off"
                    spellCheck={false}
                    className="form-input"
                    placeholder="vikram@ligentmachines.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                  ERP Role Permission *
                </label>
                <select
                  className="form-input"
                  value={newRole}
                  onChange={(e) => handleRoleSelectForNewStaff(e.target.value as UserRole)}
                >
                  {availableRoleOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>
                  Division Boundary *
                </label>
                <select
                  className="form-input"
                  value={newDivision}
                  onChange={(e) => setNewDivision(e.target.value as BusinessScope)}
                >
                  {DIVISION_SCOPES.map((d) => (
                    <option key={d} value={d}>
                      {d === 'ALL' ? 'All Divisions (Global Scope)' : `${d} (Isolated)`}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label className="form-label" style={{ margin: 0, fontSize: '12px' }}>
                    Allocate Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateStrongStaffPassword());
                      setShowNewPassword(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#c2410c',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: 0,
                    }}
                  >
                    <Sparkles size={12} />
                    <span>Generate Strong</span>
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    className="form-input"
                    placeholder="8+ chars, letter + number"
                    style={{ paddingRight: '36px', fontFamily: showNewPassword ? 'var(--font-mono)' : undefined }}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Hide allocated password' : 'Show allocated password'}
                    aria-pressed={showNewPassword}
                    onClick={() => setShowNewPassword((p) => !p)}
                    style={{
                      position: 'absolute',
                      right: '6px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--text-tertiary)',
                      padding: '4px',
                    }}
                  >
                    {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Role Permission & Password Rule Helper Bar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '10px',
                padding: '10px 14px',
                fontSize: '12px',
              }}
            >
              <div style={{ color: 'var(--text-secondary)', flex: '1 1 320px' }}>
                <strong style={{ color: '#5e2004' }}>{newRole} access:</strong> {ROLE_ACCESS_SUMMARY[newRole]}{' '}
                <span style={{ color: newDivision === 'ALL' ? '#c2410c' : '#0284c7', fontWeight: 600 }}>
                  ({newDivision === 'ALL' ? 'Sees all 4 divisions' : `Strictly locked to ${newDivision}`})
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {newPassword && (
                  <span
                    className={`status-pill ${passwordValidLive ? 'completed' : 'warning'}`}
                    style={{ fontSize: '11px' }}
                  >
                    {passwordValidLive ? 'Password Strong (8+ chars, letter + digit)' : 'Needs 8+ chars with letter & number'}
                  </span>
                )}
                <button type="submit" className="btn-primary" disabled={isCreating}>
                  <UserPlus size={14} />
                  <span>{isCreating ? 'Creating Login...' : 'Create Staff Login'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Staff Directory Table */}
        <div className="table-container">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Staff Member &amp; Login</th>
                <th>Role Permission</th>
                <th>Division Scope</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Manage Access</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.map((member) => {
                const isSelf = member.id === currentUser.id;
                const isBusy = busyUserId === member.id;
                const isTargetDirector = member.role === 'Director';
                const canModifyTarget = isCurrentDirector || !isTargetDirector;
                const isEditingRow = editingMemberId === member.id;
                const isResettingRow = resetPwdMemberId === member.id;

                return (
                  <tr key={member.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            background: isTargetDirector ? '#5e2004' : '#fff3eb',
                            color: isTargetDirector ? '#fda204' : '#c2410c',
                            fontWeight: 700,
                            fontSize: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {member.avatar}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>
                            {member.name} {isSelf && <span style={{ fontSize: '10.5px', color: '#c2410c' }}>(You)</span>}
                          </div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{member.designation}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                            <Mail size={11} aria-hidden="true" />
                            <span style={{ fontFamily: 'var(--font-mono)' }}>{member.email}</span>
                          </div>

                          {/* Inline Profile & Email Editor */}
                          {isEditingRow && (
                            <div
                              style={{
                                marginTop: '10px',
                                padding: '10px',
                                background: 'var(--bg-secondary)',
                                borderRadius: '10px',
                                border: '1px solid var(--border-subtle)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px',
                                maxWidth: '340px',
                              }}
                            >
                              <input
                                type="text"
                                className="form-input"
                                style={{ fontSize: '12px', padding: '6px 8px' }}
                                placeholder="Full Name"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                              />
                              <input
                                type="text"
                                className="form-input"
                                style={{ fontSize: '12px', padding: '6px 8px' }}
                                placeholder="Designation"
                                value={editDesignation}
                                onChange={(e) => setEditDesignation(e.target.value)}
                              />
                              <input
                                type="email"
                                className="form-input"
                                style={{ fontSize: '12px', padding: '6px 8px' }}
                                placeholder="Login Email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                              />
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  disabled={isBusy}
                                  style={{ fontSize: '11.5px', padding: '5px 12px' }}
                                  onClick={() => void handleSaveMemberProfile(member)}
                                >
                                  Save Details
                                </button>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  style={{ fontSize: '11.5px', padding: '5px 10px' }}
                                  onClick={() => setEditingMemberId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Inline Password Allocation Panel */}
                          {isResettingRow && (
                            <div
                              style={{
                                marginTop: '10px',
                                padding: '10px',
                                background: 'var(--bg-secondary)',
                                borderRadius: '10px',
                                border: '1px solid var(--border-subtle)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '8px',
                                maxWidth: '340px',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                                  Allocate New Login Password
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetPwdValue(generateStrongStaffPassword());
                                    setShowResetPwd(true);
                                  }}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    color: '#c2410c',
                                    fontSize: '11px',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Generate
                                </button>
                              </div>
                              <div style={{ position: 'relative' }}>
                                <input
                                  type={showResetPwd ? 'text' : 'password'}
                                  minLength={8}
                                  autoComplete="new-password"
                                  placeholder="8+ chars with letter & number"
                                  className="form-input"
                                  style={{
                                    fontSize: '12px',
                                    padding: '6px 32px 6px 8px',
                                    fontFamily: showResetPwd ? 'var(--font-mono)' : undefined,
                                  }}
                                  value={resetPwdValue}
                                  onChange={(e) => setResetPwdValue(e.target.value)}
                                />
                                <button
                                  type="button"
                                  aria-label={showResetPwd ? 'Hide password' : 'Show password'}
                                  onClick={() => setShowResetPwd((p) => !p)}
                                  style={{
                                    position: 'absolute',
                                    right: '6px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: 'var(--text-tertiary)',
                                  }}
                                >
                                  {showResetPwd ? <EyeOff size={13} /> : <Eye size={13} />}
                                </button>
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  disabled={isBusy || validatePasswordClient(resetPwdValue) !== null}
                                  style={{ fontSize: '11.5px', padding: '5px 12px' }}
                                  onClick={() => void handleAllocateNewPassword(member)}
                                >
                                  Set Password
                                </button>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  style={{ fontSize: '11.5px', padding: '5px 10px' }}
                                  onClick={() => {
                                    setResetPwdMemberId(null);
                                    setResetPwdValue('');
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td>
                      <select
                        aria-label={`Role for ${member.name}`}
                        className="form-input"
                        style={{ fontSize: '12px', padding: '6px 8px', minWidth: '155px' }}
                        value={member.role}
                        disabled={isBusy || isSelf || !canModifyTarget}
                        onChange={async (e) => {
                          const nextRole = e.target.value as UserRole;
                          const nextDiv =
                            (nextRole === 'Director' || nextRole === 'Admin') && member.assignedBusiness !== 'ALL'
                              ? 'ALL'
                              : member.assignedBusiness;
                          setBusyUserId(member.id);
                          setStaffError('');
                          try {
                            await updateAdminUser({
                              userId: member.id,
                              role: nextRole,
                              assignedBusiness: nextDiv,
                            });
                            showToast(`Updated ${member.name} to ${nextRole}.`, 'success');
                            await loadLiveDirectory();
                          } catch (err: any) {
                            setStaffError(err?.message || 'Unable to change role.');
                          } finally {
                            setBusyUserId(null);
                          }
                        }}
                      >
                        {ALL_STAFF_ROLES.map((r) => (
                          <option
                            key={r}
                            value={r}
                            disabled={r === 'Director' && !isCurrentDirector}
                          >
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <select
                        aria-label={`Division scope for ${member.name}`}
                        className="form-input"
                        style={{ fontSize: '12px', padding: '6px 8px', minWidth: '175px' }}
                        value={member.assignedBusiness}
                        disabled={isBusy || !canModifyTarget}
                        onChange={async (e) => {
                          const nextDiv = e.target.value as BusinessScope;
                          setBusyUserId(member.id);
                          setStaffError('');
                          try {
                            await updateAdminUser({
                              userId: member.id,
                              assignedBusiness: nextDiv,
                            });
                            showToast(`Updated division access for ${member.name}.`, 'success');
                            await loadLiveDirectory();
                          } catch (err: any) {
                            setStaffError(err?.message || 'Unable to change division.');
                          } finally {
                            setBusyUserId(null);
                          }
                        }}
                      >
                        {DIVISION_SCOPES.map((d) => (
                          <option key={d} value={d}>
                            {d === 'ALL' ? 'All Divisions' : d}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td>
                      <span className={`status-pill ${member.isActive ? 'completed' : 'overdue'}`}>
                        {member.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>

                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {canModifyTarget && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ fontSize: '11.5px', padding: '5px 9px' }}
                            disabled={isBusy}
                            onClick={() => {
                              setResetPwdMemberId(null);
                              if (isEditingRow) {
                                setEditingMemberId(null);
                              } else {
                                setEditingMemberId(member.id);
                                setEditName(member.name);
                                setEditDesignation(member.designation);
                                setEditEmail(member.email);
                              }
                            }}
                          >
                            <Edit3 size={12} />
                            <span>Edit</span>
                          </button>
                        )}

                        {canModifyTarget && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ fontSize: '11.5px', padding: '5px 9px' }}
                            disabled={isBusy}
                            onClick={() => {
                              setEditingMemberId(null);
                              if (isResettingRow) {
                                setResetPwdMemberId(null);
                              } else {
                                setResetPwdMemberId(member.id);
                                setResetPwdValue('');
                                setShowResetPwd(false);
                              }
                            }}
                          >
                            <KeyRound size={12} />
                            <span>Set Password</span>
                          </button>
                        )}

                        {!isSelf && canModifyTarget && (
                          <>
                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={isBusy}
                              style={{
                                fontSize: '11.5px',
                                padding: '5px 9px',
                                color: member.isActive ? '#b45309' : 'var(--color-emerald)',
                              }}
                              onClick={async () => {
                                setBusyUserId(member.id);
                                setStaffError('');
                                try {
                                  await updateAdminUser({
                                    userId: member.id,
                                    isActive: !member.isActive,
                                  });
                                  showToast(
                                    member.isActive
                                      ? `Suspended ${member.name}. Active sessions revoked.`
                                      : `Reactivated login for ${member.name}.`,
                                    'success'
                                  );
                                  await loadLiveDirectory();
                                } catch (err: any) {
                                  setStaffError(err?.message || 'Unable to change staff status.');
                                } finally {
                                  setBusyUserId(null);
                                }
                              }}
                            >
                              <UserX size={12} />
                              <span>{member.isActive ? 'Suspend' : 'Activate'}</span>
                            </button>

                            <button
                              type="button"
                              className="btn-secondary"
                              disabled={isBusy}
                              aria-label={`Delete ${member.name}`}
                              style={{
                                fontSize: '11.5px',
                                padding: '5px 8px',
                                color: 'var(--color-red)',
                              }}
                              onClick={() => void handleDeleteStaff(member)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredStaff.length === 0 && !staffLoading && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '24px' }}>
                    {staffDirectory.length === 0
                      ? 'No staff accounts loaded yet. Use the form above to add your first colleague.'
                      : 'No staff accounts matched your search filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
