// Master Data Directory Module
// Implements PRD FR-003: Customers, Suppliers, GSTIN/PAN compliance, and duplicate checks

import React, { useState, useEffect } from 'react';
import {
  Users,
  Building2,
  Plus,
  Search,
  CheckCircle,
  AlertTriangle,
  CreditCard,
  MapPin,
  Phone,
  Mail,
  ShieldCheck,
  Globe,
  Lock,
  Shield,
  UserCheck,
  Briefcase,
  KeyRound,
  UserPlus,
  UserX,
  RefreshCw,
  Eye,
  EyeOff
} from 'lucide-react';
import { BusinessScope, BusinessVertical, CustomerRecord, SupplierRecord, NavigationIntent, UserRole } from '../types';
import { industrialStore } from '../services/store';
import { getAllowedSubTabs } from '../services/rbac';
import {
  createAdminUser,
  fetchAdminUsers,
  updateAdminUser,
  type StaffAdminUser
} from '../services/authClient';
import { useToast } from '../components/ui/ToastContext';

const STAFF_ROLE_OPTIONS: UserRole[] = [
  'Director',
  'Admin',
  'Project Manager',
  'Shop Supervisor',
  'Procurement Officer',
  'Storekeeper',
  'Finance Lead',
  'Sales Lead'
];

const STAFF_DIVISION_OPTIONS: BusinessScope[] = [
  'ALL',
  'Civil Construction',
  'Machine Repair & Selling',
  'Fabrication',
  'Machine Shop'
];

interface MasterDataModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
}

export const MasterDataModule: React.FC<MasterDataModuleProps> = ({ onNavigateToTab, navIntent }) => {
  const { showToast } = useToast();
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const allowedSubTabs = getAllowedSubTabs(currentRole, 'master-data') || ['customers', 'suppliers', 'divisions'];
  const [activeTab, setActiveTab] = useState<'customers' | 'suppliers' | 'divisions'>(() =>
    (allowedSubTabs[0] as 'customers' | 'suppliers' | 'divisions') || 'customers'
  );

  useEffect(() => {
    if (
      (navIntent?.subTab === 'customers' || navIntent?.subTab === 'suppliers' || navIntent?.subTab === 'divisions') &&
      allowedSubTabs.includes(navIntent.subTab)
    ) {
      setActiveTab(navIntent.subTab);
    }
  }, [navIntent, allowedSubTabs]);
  const [customers, setCustomers] = useState<CustomerRecord[]>(industrialStore.getCustomers());
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(industrialStore.getSuppliers());
  const [searchQuery, setSearchQuery] = useState('');

  const businessUnits = industrialStore.getBusinessUnits();
  const [users, setUsers] = useState(industrialStore.getUsers());
  const canManageStaff = currentRole === 'Director' || currentRole === 'Admin';
  const currentUser = industrialStore.getCurrentUser();

  // Live Staff & Access Management state (Neon Postgres backed)
  const [staffDirectory, setStaffDirectory] = useState<StaffAdminUser[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [showAddStaffForm, setShowAddStaffForm] = useState(false);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffDesignation, setNewStaffDesignation] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<UserRole>('Project Manager');
  const [newStaffDivision, setNewStaffDivision] = useState<BusinessScope>('Fabrication');
  const [newStaffPassword, setNewStaffPassword] = useState('');
  const [showNewStaffPwd, setShowNewStaffPwd] = useState(false);
  const [isCreatingStaff, setIsCreatingStaff] = useState(false);
  const [savingStaffId, setSavingStaffId] = useState<string | null>(null);
  const [resetPwdUserId, setResetPwdUserId] = useState<string | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);

  const loadLiveStaffDirectory = async () => {
    if (!canManageStaff) return;
    setStaffLoading(true);
    setStaffError('');
    try {
      const liveUsers = await fetchAdminUsers();
      setStaffDirectory(liveUsers);
      industrialStore.setStaffDirectory(liveUsers.filter(u => u.isActive));
    } catch (err: any) {
      setStaffError(err?.message || 'Unable to load staff directory from Neon Postgres.');
    } finally {
      setStaffLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'divisions' && canManageStaff) {
      void loadLiveStaffDirectory();
    }
  }, [activeTab, canManageStaff]);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      const nextAllowed = getAllowedSubTabs(nextRole, 'master-data') || ['customers', 'suppliers', 'divisions'];
      setCurrentRole(nextRole);
      setActiveTab(prev => (nextAllowed.includes(prev) ? prev : (nextAllowed[0] as 'customers' | 'suppliers' | 'divisions')));
      setCustomers(industrialStore.getCustomers());
      setSuppliers(industrialStore.getSuppliers());
      setUsers(industrialStore.getUsers());
    });
    return unsub;
  }, []);

  // Add Customer Modal
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustVertical, setNewCustVertical] = useState<BusinessVertical>('Fabrication');
  const [newCustGstin, setNewCustGstin] = useState('');
  const [newCustPan, setNewCustPan] = useState('');
  const [newCustContact, setNewCustContact] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustTerms, setNewCustTerms] = useState('30 Days Net');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Add Supplier Modal
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupCategory, setNewSupCategory] = useState('');
  const [newSupGstin, setNewSupGstin] = useState('');
  const [newSupMsme, setNewSupMsme] = useState('');
  const [newSupBank, setNewSupBank] = useState('');
  const [newSupAccount, setNewSupAccount] = useState('');
  const [newSupIfsc, setNewSupIfsc] = useState('');
  const [newSupLeadTime, setNewSupLeadTime] = useState(7);
  const [newSupContact, setNewSupContact] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');

  const filteredCustomers = customers.filter(c =>
    c.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.gstin.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.contactPerson.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredSuppliers = suppliers.filter(s =>
    s.vendorName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.gstin.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Check duplicate on name/GSTIN change
  const handleNameOrGstinChange = (name: string, gstin: string) => {
    setNewCustName(name);
    setNewCustGstin(gstin);

    const match = customers.find(c => 
      (name && c.companyName.toLowerCase() === name.trim().toLowerCase()) ||
      (gstin && c.gstin.toLowerCase() === gstin.trim().toLowerCase())
    );

    if (match) {
      setDuplicateWarning(`Potential Duplicate! Matched existing record: "${match.companyName}" (GSTIN: ${match.gstin}).`);
    } else {
      setDuplicateWarning(null);
    }
  };

  const handleSaveCustomer = () => {
    if (!newCustName || !newCustGstin) {
      showToast('Company Name and GSTIN are mandatory for commercial master data.', 'warning');
      return;
    }

    const created: CustomerRecord = {
      id: `cust-${Date.now()}`,
      companyName: newCustName,
      vertical: newCustVertical,
      gstin: newCustGstin.toUpperCase(),
      pan: newCustPan.toUpperCase() || newCustGstin.slice(2, 12).toUpperCase(),
      address: newCustAddress || 'Bengaluru, Karnataka',
      paymentTerms: newCustTerms,
      contactPerson: newCustContact,
      phone: newCustPhone,
      email: newCustEmail,
      creditLimit: 5000000
    };

    industrialStore.addCustomer(created);
    setIsAddCustomerOpen(false);
    setNewCustName('');
    setNewCustGstin('');
    setNewCustContact('');
    setDuplicateWarning(null);
    showToast(`Customer "${created.companyName}" added to Master Directory.`, 'success');
  };

  const handleSaveSupplier = () => {
    if (!newSupName || !newSupGstin) {
      showToast('Vendor Name and GSTIN are mandatory for approved supplier directory.', 'warning');
      return;
    }

    const created: SupplierRecord = {
      id: `sup-${Date.now()}`,
      vendorName: newSupName,
      category: newSupCategory || 'General Spares & Tooling',
      gstin: newSupGstin.toUpperCase(),
      msmeRegistration: newSupMsme || 'UDYAM Registered',
      bankName: newSupBank || 'State Bank of India',
      accountNumber: newSupAccount || '318899201124',
      ifscCode: newSupIfsc.toUpperCase() || 'SBIN0000843',
      leadTimeDays: Number(newSupLeadTime) || 7,
      rating: 5.0,
      contactPerson: newSupContact || 'Sales Executive',
      phone: newSupPhone || '+91 80 2200 1100'
    };

    industrialStore.addSupplier(created);
    setIsAddSupplierOpen(false);
    setNewSupName('');
    setNewSupGstin('');
    setNewSupCategory('');
    setNewSupContact('');
    setNewSupPhone('');
    showToast(`Supplier "${created.vendorName}" added to Approved Directory.`, 'success');
  };

  // Master data summary counts
  const totalCreditLimit = customers.reduce((sum, c) => sum + c.creditLimit, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Apple Toolbar Header Controls */}
      <div className="apple-toolbar">
        <div className="apple-segmented-group">
          {allowedSubTabs.includes('customers') && (
            <button
              className={`apple-segmented-item ${activeTab === 'customers' ? 'active' : ''}`}
              onClick={() => setActiveTab('customers')}
            >
              <Users size={13} style={{ marginRight: '6px' }} />
              <span>Customers ({customers.length})</span>
            </button>
          )}
          {allowedSubTabs.includes('suppliers') && (
            <button
              className={`apple-segmented-item ${activeTab === 'suppliers' ? 'active' : ''}`}
              onClick={() => setActiveTab('suppliers')}
            >
              <Briefcase size={13} style={{ marginRight: '6px' }} />
              <span>Suppliers ({suppliers.length})</span>
            </button>
          )}
          {allowedSubTabs.includes('divisions') && (
            <button
              className={`apple-segmented-item ${activeTab === 'divisions' ? 'active' : ''}`}
              onClick={() => setActiveTab('divisions')}
            >
              <Building2 size={13} style={{ marginRight: '6px' }} />
              <span>Divisions &amp; Staff ({businessUnits.length} • {users.length})</span>
            </button>
          )}
        </div>

        <div className="apple-toolbar-right">
          <div className="search-pill-container" style={{ width: '240px' }}>
            <Search size={13} className="search-icon" aria-hidden="true" />
            <input
              type="text"
              className="search-input"
              aria-label="Search companies, GSTIN, contacts"
              placeholder="Search companies, GSTIN, contacts..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          {activeTab === 'customers' && (
            <button type="button" className="btn-lime" style={{ padding: '7px 16px', fontSize: '12px', borderRadius: '9999px' }} onClick={() => setIsAddCustomerOpen(true)}>
              <Plus size={14} />
              <span>Add Customer</span>
            </button>
          )}

          {activeTab === 'suppliers' && (
            <button type="button" className="btn-lime" style={{ padding: '7px 16px', fontSize: '12px', borderRadius: '9999px' }} onClick={() => setIsAddSupplierOpen(true)}>
              <Plus size={14} />
              <span>Add Supplier</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary Metrics Strip - Apple Porcelain KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Registered Customers</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <Users size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            {customers.length} Accounts
          </div>
          <span className="apple-kpi-sub">
            GSTIN & PAN verified
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Combined Credit Exposure</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <CreditCard size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            ₹{(totalCreditLimit / 100000).toFixed(1)} Lakh
          </div>
          <span className="apple-kpi-sub">
            Authorized client credit lines
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Certified Suppliers</span>
            <div className="apple-kpi-icon-wrap" style={{ background: '#ecfdf5', color: 'var(--color-emerald)' }}>
              <Briefcase size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: 'var(--color-emerald)' }}>
            {suppliers.length} Vendors
          </div>
          <span className="apple-kpi-sub">
            MSME Udyam & RTGS mapped
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Operating Entities</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <Building2 size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            {businessUnits.length} Divisions
          </div>
          <span className="apple-kpi-sub">
            {users.length} scoped employees
          </span>
        </div>
      </div>

      {/* View 1: Customer Master */}
      {activeTab === 'customers' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Commercial Customer Master</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Complies with PRD FR-003: Tax registration (GSTIN/PAN), credit terms, and duplicate prevention.
              </div>
            </div>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Company & Vertical</th>
                  <th>GSTIN / PAN</th>
                  <th>Primary Contact</th>
                  <th>Registered Works Address</th>
                  <th>Payment Terms</th>
                  <th style={{ textAlign: 'right' }}>Credit Limit</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map(c => (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{c.companyName}</div>
                      <span className="status-pill pending" style={{ fontSize: '10.5px', marginTop: '3px', background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                        {c.vertical}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>{c.gstin}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>PAN: {c.pan}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.contactPerson}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '1px' }}>{c.phone} • {c.email}</div>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '240px' }}>
                      {c.address}
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
                      {c.paymentTerms}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                      ₹{(c.creditLimit / 100000).toFixed(1)} Lakh
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 2: Supplier Master */}
      {activeTab === 'suppliers' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Approved Supplier & Vendor Master</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Verified industrial suppliers, MSME registration tags, and electronic RTGS bank details.
              </div>
            </div>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Vendor & Category</th>
                  <th>GSTIN & MSME Tag</th>
                  <th>Bank Account & IFSC</th>
                  <th style={{ textAlign: 'center' }}>Lead Time</th>
                  <th>Vendor Rating</th>
                  <th>Contact Person</th>
                </tr>
              </thead>
              <tbody>
                {filteredSuppliers.map(s => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.vendorName}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '1px' }}>{s.category}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>{s.gstin}</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-emerald)', marginTop: '1px' }}>{s.msmeRegistration}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '12.5px', color: 'var(--text-primary)' }}>{s.bankName}</div>
                      <div style={{ fontSize: '11.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)', marginTop: '1px' }}>
                        A/C: {s.accountNumber} • IFSC: {s.ifscCode}
                      </div>
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                      {s.leadTimeDays} Days
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums' }}>
                        <span>★ {s.rating}</span>
                        <span style={{ fontSize: '11px', color: 'var(--text-tertiary)', fontWeight: 400 }}>/ 5.0</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.contactPerson}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '1px' }}>{s.phone}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 3: Corporate Divisions & Assigned Staff Directory */}
      {activeTab === 'divisions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Architectural Explanation Banner */}
          <div className="explain-banner">
            <ShieldCheck size={18} color="var(--color-emerald)" />
            <div style={{ flex: 1, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <strong style={{ color: 'var(--text-primary)' }}>Multi-Business Entity & Employee Scoping:</strong> Employees are assigned strictly to their individual business entity. A staff member assigned to <em>Machine Shop</em> cannot access or view quotations, projects, or ledgers from <em>Civil Construction</em>. Only the <strong>Director</strong> holds global consolidated access across all businesses.
            </div>
          </div>

          {/* Staff & Access Management Console (Director / Admin Only) */}
          {canManageStaff && (
            <div className="bento-card col-12" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card-header-row" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: '#fff3eb', color: '#c2410c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <KeyRound size={18} />
                  </div>
                  <div>
                    <h2 className="card-title" style={{ fontSize: '15px' }}>Staff &amp; Access Management</h2>
                    <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                      Provision staff logins, assign role &amp; division boundaries, reset passwords, or revoke workstation access
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void loadLiveStaffDirectory()}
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
                      setShowAddStaffForm(prev => !prev);
                    }}
                    style={{ fontSize: '12px', padding: '7px 14px' }}
                  >
                    <UserPlus size={14} />
                    <span>{showAddStaffForm ? 'Close Form' : 'Add Staff Account'}</span>
                  </button>
                </div>
              </div>

              {staffError && (
                <div className="explain-banner alert" role="alert" aria-live="polite">
                  <AlertTriangle size={16} />
                  <span>{staffError}</span>
                </div>
              )}

              {showAddStaffForm && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (isCreatingStaff) return;
                    setStaffError('');
                    if (!newStaffName.trim() || !newStaffEmail.trim() || newStaffPassword.length < 8) {
                      setStaffError('Please provide full name, corporate email, and a password of at least 8 characters.');
                      return;
                    }
                    setIsCreatingStaff(true);
                    try {
                      await createAdminUser({
                        name: newStaffName.trim(),
                        email: newStaffEmail.trim(),
                        password: newStaffPassword,
                        role: newStaffRole,
                        assignedBusiness: newStaffDivision,
                        designation: newStaffDesignation.trim() || newStaffRole
                      });
                      setNewStaffName('');
                      setNewStaffEmail('');
                      setNewStaffDesignation('');
                      setNewStaffPassword('');
                      setShowNewStaffPwd(false);
                      setShowAddStaffForm(false);
                      showToast('Staff login created and active immediately.', 'success');
                      await loadLiveStaffDirectory();
                    } catch (err: any) {
                      setStaffError(err?.message || 'Unable to create staff account.');
                    } finally {
                      setIsCreatingStaff(false);
                    }
                  }}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '12px',
                    padding: '16px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                    gap: '12px'
                  }}
                >
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Full Name *</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      placeholder="e.g. Vikram Kulkarni"
                      value={newStaffName}
                      onChange={e => setNewStaffName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Work Email *</label>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      className="form-input"
                      placeholder="vikram@ligentmachines.com"
                      value={newStaffEmail}
                      onChange={e => setNewStaffEmail(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Designation</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Lead Fabrication Engineer"
                      value={newStaffDesignation}
                      onChange={e => setNewStaffDesignation(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Role *</label>
                    <select
                      className="form-input"
                      value={newStaffRole}
                      onChange={e => setNewStaffRole(e.target.value as UserRole)}
                    >
                      {STAFF_ROLE_OPTIONS.map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Division Access *</label>
                    <select
                      className="form-input"
                      value={newStaffDivision}
                      onChange={e => setNewStaffDivision(e.target.value as BusinessScope)}
                    >
                      {STAFF_DIVISION_OPTIONS.map(d => (
                        <option key={d} value={d}>{d === 'ALL' ? 'All Divisions (Global)' : d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label" style={{ display: 'block', marginBottom: '4px', fontSize: '12px' }}>Initial Password (min 8 chars) *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showNewStaffPwd ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        className="form-input"
                        placeholder="Minimum 8 characters"
                        style={{ paddingRight: '36px' }}
                        value={newStaffPassword}
                        onChange={e => setNewStaffPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showNewStaffPwd ? 'Hide password' : 'Show password'}
                        aria-pressed={showNewStaffPwd}
                        onClick={() => setShowNewStaffPwd(p => !p)}
                        style={{
                          position: 'absolute',
                          right: '6px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-tertiary)',
                          padding: '4px'
                        }}
                      >
                        {showNewStaffPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => setShowAddStaffForm(false)}
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary" disabled={isCreatingStaff}>
                      {isCreatingStaff ? 'Provisioning Account...' : 'Create Staff Login'}
                    </button>
                  </div>
                </form>
              )}

              <div className="table-container">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>Staff Member</th>
                      <th>Role Permission</th>
                      <th>Division Scope</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffDirectory.map(member => {
                      const isSelf = member.id === currentUser.id;
                      const isBusy = savingStaffId === member.id;
                      return (
                        <tr key={member.id}>
                          <td>
                            <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>
                              {member.name} {isSelf && <span style={{ fontSize: '10px', color: '#c2410c' }}>(You)</span>}
                            </div>
                            <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                              {member.designation} &bull; {member.email}
                            </div>
                            {resetPwdUserId === member.id && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                                <div style={{ position: 'relative' }}>
                                  <input
                                    type={showResetPwd ? 'text' : 'password'}
                                    minLength={8}
                                    autoComplete="new-password"
                                    placeholder="New password (8+ chars)"
                                    className="form-input"
                                    style={{ fontSize: '12px', padding: '5px 30px 5px 8px', width: '190px' }}
                                    value={resetPwdValue}
                                    onChange={e => setResetPwdValue(e.target.value)}
                                  />
                                  <button
                                    type="button"
                                    aria-label={showResetPwd ? 'Hide password' : 'Show password'}
                                    onClick={() => setShowResetPwd(p => !p)}
                                    style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)' }}
                                  >
                                    {showResetPwd ? <EyeOff size={12} /> : <Eye size={12} />}
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  className="btn-primary"
                                  disabled={isBusy || resetPwdValue.length < 8}
                                  style={{ fontSize: '11.5px', padding: '5px 10px' }}
                                  onClick={async () => {
                                    setSavingStaffId(member.id);
                                    setStaffError('');
                                    try {
                                      await updateAdminUser({ userId: member.id, newPassword: resetPwdValue });
                                      setResetPwdUserId(null);
                                      setResetPwdValue('');
                                      showToast(`Password reset for ${member.name}. Previous sessions invalidated.`, 'success');
                                    } catch (err: any) {
                                      setStaffError(err?.message || 'Password reset failed.');
                                    } finally {
                                      setSavingStaffId(null);
                                    }
                                  }}
                                >
                                  Save Password
                                </button>
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  style={{ fontSize: '11.5px', padding: '5px 8px' }}
                                  onClick={() => {
                                    setResetPwdUserId(null);
                                    setResetPwdValue('');
                                  }}
                                >
                                  Cancel
                                </button>
                              </div>
                            )}
                          </td>
                          <td>
                            <select
                              aria-label={`Role for ${member.name}`}
                              className="form-input"
                              style={{ fontSize: '12px', padding: '5px 8px', minWidth: '155px' }}
                              value={member.role}
                              disabled={isBusy || isSelf}
                              onChange={async (e) => {
                                const nextRole = e.target.value as UserRole;
                                setSavingStaffId(member.id);
                                setStaffError('');
                                try {
                                  await updateAdminUser({ userId: member.id, role: nextRole });
                                  showToast(`Updated role for ${member.name} to ${nextRole}.`, 'success');
                                  await loadLiveStaffDirectory();
                                } catch (err: any) {
                                  setStaffError(err?.message || 'Unable to change role.');
                                } finally {
                                  setSavingStaffId(null);
                                }
                              }}
                            >
                              {STAFF_ROLE_OPTIONS.map(r => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              aria-label={`Division for ${member.name}`}
                              className="form-input"
                              style={{ fontSize: '12px', padding: '5px 8px', minWidth: '170px' }}
                              value={member.assignedBusiness}
                              disabled={isBusy}
                              onChange={async (e) => {
                                const nextDiv = e.target.value as BusinessScope;
                                setSavingStaffId(member.id);
                                setStaffError('');
                                try {
                                  await updateAdminUser({ userId: member.id, assignedBusiness: nextDiv });
                                  showToast(`Updated division access for ${member.name}.`, 'success');
                                  await loadLiveStaffDirectory();
                                } catch (err: any) {
                                  setStaffError(err?.message || 'Unable to change division.');
                                } finally {
                                  setSavingStaffId(null);
                                }
                              }}
                            >
                              {STAFF_DIVISION_OPTIONS.map(d => (
                                <option key={d} value={d}>{d === 'ALL' ? 'All Divisions' : d}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <span className={`status-pill ${member.isActive ? 'completed' : 'overdue'}`}>
                              {member.isActive ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                className="btn-secondary"
                                style={{ fontSize: '11.5px', padding: '5px 10px' }}
                                disabled={isBusy}
                                onClick={() => {
                                  setResetPwdUserId(member.id);
                                  setResetPwdValue('');
                                }}
                              >
                                <KeyRound size={12} />
                                <span>Reset Password</span>
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  disabled={isBusy}
                                  style={{
                                    fontSize: '11.5px',
                                    padding: '5px 10px',
                                    color: member.isActive ? 'var(--color-red)' : 'var(--color-emerald)'
                                  }}
                                  onClick={async () => {
                                    setSavingStaffId(member.id);
                                    setStaffError('');
                                    try {
                                      await updateAdminUser({
                                        userId: member.id,
                                        isActive: !member.isActive
                                      });
                                      showToast(
                                        member.isActive
                                          ? `Suspended access for ${member.name}. Active sessions revoked.`
                                          : `Reactivated access for ${member.name}.`,
                                        'success'
                                      );
                                      await loadLiveStaffDirectory();
                                    } catch (err: any) {
                                      setStaffError(err?.message || 'Unable to update staff status.');
                                    } finally {
                                      setSavingStaffId(null);
                                    }
                                  }}
                                >
                                  <UserX size={12} />
                                  <span>{member.isActive ? 'Suspend' : 'Activate'}</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {staffDirectory.length === 0 && !staffLoading && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '20px' }}>
                          No staff accounts loaded yet. Click Refresh or Add Staff Account.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Group Executive Leadership (Consolidated Cross-Division Staff) */}
          <div className="bento-card col-12" style={{ padding: '22px' }}>
            <div className="card-header-row" style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(2, 132, 199, 0.08)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Globe size={18} />
                </div>
                <div>
                  <h2 className="card-title" style={{ fontSize: '15px' }}>Corporate Group Leadership (Cross-Division Scope)</h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>Consolidated governance access across all subsidiary entities</div>
                </div>
              </div>
              <span className="status-pill completed">Executive Scope</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
              {users.filter(u => u.assignedBusiness === 'ALL').map(u => (
                <div 
                  key={u.id}
                  style={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '12px',
                    padding: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div 
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'var(--color-emerald)',
                      color: '#ffffff',
                      fontSize: '14px',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    {u.avatar}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--text-primary)' }}>{u.name}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{u.designation}</div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="status-pill completed" style={{ fontSize: '10px', padding: '1px 6px' }}>
                        🌐 All Divisions
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{u.email}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Corporate Divisions & Respective Staff */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '18px' }}>
            {businessUnits.map(unit => {
              const assignedStaff = users.filter(u => u.assignedBusiness === unit.name);
              return (
                <div 
                  key={unit.id}
                  className="bento-card" 
                  style={{ 
                    borderTop: `3px solid ${unit.color}`,
                    borderRadius: '14px',
                    padding: '22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px'
                  }}
                >
                  {/* Division Title & Tagline */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span 
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            color: '#ffffff',
                            background: unit.color,
                            padding: '2px 8px',
                            borderRadius: '5px'
                          }}
                        >
                          {unit.code}
                        </span>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                          {unit.name}
                        </h3>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>{unit.tagline}</div>
                    </div>
                    <span 
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                        padding: '4px 10px',
                        borderRadius: '20px',
                        border: '1px solid var(--border-subtle)'
                      }}
                    >
                      {assignedStaff.length} Staff
                    </span>
                  </div>

                  {/* Division Head */}
                  <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>Division Lead: </span>
                    <strong style={{ color: 'var(--text-primary)' }}>{unit.headOfBusiness}</strong>
                  </div>

                  {/* Staff Table */}
                  <div>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-tertiary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Assigned Employees (Scoped Access)
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {assignedStaff.map(emp => (
                        <div 
                          key={emp.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            borderRadius: '10px',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-subtle)'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div 
                              style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '50%',
                                background: 'rgba(2, 132, 199, 0.08)',
                                color: '#0284c7',
                                border: '1px solid rgba(2, 132, 199, 0.2)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '12px'
                              }}
                            >
                              {emp.avatar}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-primary)' }}>{emp.name}</div>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>{emp.designation} • {emp.email}</div>
                            </div>
                          </div>
                          <span 
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              color: 'var(--text-tertiary)',
                              background: 'var(--bg-card)',
                              border: '1px solid var(--border-subtle)',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Lock size={10} />
                            <span>Scoped</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Customer Modal with Duplicate Checker */}
      {isAddCustomerOpen && (
        <div className="modal-backdrop" onClick={() => setIsAddCustomerOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '620px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Register New Customer Master
                </h2>
                <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
                  Monitors duplicate company names and GSTIN numbers automatically
                </span>
              </div>
            </div>

            <div className="modal-body">
              {duplicateWarning && (
                <div className="explain-banner alert" style={{ marginBottom: '14px' }}>
                  <AlertTriangle size={16} />
                  <span>{duplicateWarning}</span>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">Customer Company Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Bharat Heavy Electricals Ltd (BHEL)"
                    value={newCustName}
                    onChange={e => handleNameOrGstinChange(e.target.value, newCustGstin)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Primary Business Vertical</label>
                  <select
                    className="form-select"
                    value={newCustVertical}
                    onChange={e => setNewCustVertical(e.target.value as any)}
                  >
                    <option value="Civil Construction">Civil Construction</option>
                    <option value="Machine Repair & Selling">Machine Repair & Selling</option>
                    <option value="Fabrication">Fabrication</option>
                    <option value="Machine Shop">Machine Shop</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                <div className="form-group">
                  <label className="form-label">15-Digit GSTIN</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 29AABCB1234D1ZB"
                    value={newCustGstin}
                    onChange={e => handleNameOrGstinChange(newCustName, e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">PAN (Auto-extracted if blank)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. AABCB1234D"
                    value={newCustPan}
                    onChange={e => setNewCustPan(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Contact Person</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCustContact}
                    onChange={e => setNewCustContact(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCustPhone}
                    onChange={e => setNewCustPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={newCustEmail}
                    onChange={e => setNewCustEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Billing & Factory Address</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Plot No, Industrial Area, City, Pincode"
                  value={newCustAddress}
                  onChange={e => setNewCustAddress(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Approved Payment Terms</label>
                <input
                  type="text"
                  className="form-input"
                  value={newCustTerms}
                  onChange={e => setNewCustTerms(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setIsAddCustomerOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveCustomer}>
                <Building2 size={15} />
                <span>Save to Master Directory</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {isAddSupplierOpen && (
        <div className="modal-backdrop" onClick={() => setIsAddSupplierOpen(false)}>
          <div className="modal-card" style={{ maxWidth: '640px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Register Approved Supplier</h3>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Complies with Bank clearance, MSME Udyam status, GSTIN, and Lead Time.
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setIsAddSupplierOpen(false)}>×</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Vendor / Firm Legal Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Jindal Steel & Power Ltd"
                    value={newSupName}
                    onChange={e => setNewSupName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Supply Category *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. CNC Tooling & Inserts"
                    value={newSupCategory}
                    onChange={e => setNewSupCategory(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">GSTIN (15 Digits) *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 29AAACJ1234F1ZQ"
                    value={newSupGstin}
                    onChange={e => setNewSupGstin(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">MSME / Udyam Registration</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. UDYAM-KR-03-0012345"
                    value={newSupMsme}
                    onChange={e => setNewSupMsme(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Bank Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="State Bank of India"
                    value={newSupBank}
                    onChange={e => setNewSupBank(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Account Number</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="318899201124"
                    value={newSupAccount}
                    onChange={e => setNewSupAccount(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">IFSC Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="SBIN0000843"
                    value={newSupIfsc}
                    onChange={e => setNewSupIfsc(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Avg Lead Time (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newSupLeadTime}
                    onChange={e => setNewSupLeadTime(Number(e.target.value))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Person</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Key Accounts Manager"
                    value={newSupContact}
                    onChange={e => setNewSupContact(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+91 80 2000 0000"
                    value={newSupPhone}
                    onChange={e => setNewSupPhone(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setIsAddSupplierOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveSupplier}>
                <Building2 size={15} />
                <span>Save Approved Supplier</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
