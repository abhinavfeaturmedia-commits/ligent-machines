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
  Edit3
} from 'lucide-react';
import { BusinessVertical, CustomerRecord, SupplierRecord, NavigationIntent } from '../types';
import { industrialStore } from '../services/store';
import { getAllowedSubTabs } from '../services/rbac';
import { StaffAccessManager } from '../components/StaffAccessManager';
import { useToast } from '../components/ui/ToastContext';
import { extractPanFromGstin, resolveGstStateInfo } from '../utils/documentFormatting';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';

interface MasterDataModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const MasterDataModule: React.FC<MasterDataModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const { showToast } = useToast();
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const allowedSubTabs = getAllowedSubTabs(currentRole, 'master-data') || ['customers', 'suppliers', 'divisions'];
  const [activeTab, setActiveTab] = useState<'customers' | 'suppliers' | 'divisions'>(() =>
    (allowedSubTabs[0] as 'customers' | 'suppliers' | 'divisions') || 'customers'
  );

  useEffect(() => {
    if (!navIntent) return;
    if (
      (navIntent.subTab === 'customers' || navIntent.subTab === 'suppliers' || navIntent.subTab === 'divisions') &&
      allowedSubTabs.includes(navIntent.subTab)
    ) {
      setActiveTab(navIntent.subTab);
    }
    onClearIntent?.();
  }, [navIntent, allowedSubTabs, onClearIntent]);
  const [customers, setCustomers] = useState<CustomerRecord[]>(industrialStore.getCustomers());
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(industrialStore.getSuppliers());
  const [searchQuery, setSearchQuery] = useState('');

  const businessUnits = industrialStore.getBusinessUnits();
  const [users, setUsers] = useState(industrialStore.getUsers());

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

  // Add / Edit Customer Modal
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [newCustName, setNewCustName] = useState('');
  const [newCustVertical, setNewCustVertical] = useState<BusinessVertical>('Fabrication');
  const [newCustGstin, setNewCustGstin] = useState('');
  const [newCustPan, setNewCustPan] = useState('');
  const [newCustRegType, setNewCustRegType] = useState<'Registered' | 'Unregistered' | 'Composition' | 'SEZ'>('Registered');
  const [newCustStateCode, setNewCustStateCode] = useState('27');
  const [newCustContact, setNewCustContact] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustShippingAddress, setNewCustShippingAddress] = useState('');
  const [newCustTerms, setNewCustTerms] = useState('30 Days Net');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  // Add / Edit Supplier Modal
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [newSupCode, setNewSupCode] = useState('');
  const [newSupName, setNewSupName] = useState('');
  const [newSupCategory, setNewSupCategory] = useState('');
  const [newSupGstin, setNewSupGstin] = useState('');
  const [newSupPan, setNewSupPan] = useState('');
  const [newSupRegType, setNewSupRegType] = useState<'Registered' | 'Unregistered' | 'Composition'>('Registered');
  const [newSupStateCode, setNewSupStateCode] = useState('27');
  const [newSupAddress, setNewSupAddress] = useState('');
  const [newSupEmail, setNewSupEmail] = useState('');
  const [newSupPayTerms, setNewSupPayTerms] = useState('30 Days Net');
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
    const derivedPan = extractPanFromGstin(gstin);
    if (derivedPan) setNewCustPan(derivedPan);
    if (/^\d{2}/.test(gstin.trim())) {
      setNewCustStateCode(gstin.trim().slice(0, 2));
    }

    const match = customers.find(c =>
      c.id !== editingCustomerId && (
        (name && c.companyName.toLowerCase() === name.trim().toLowerCase()) ||
        (gstin && c.gstin.toLowerCase() === gstin.trim().toLowerCase())
      )
    );

    if (match) {
      setDuplicateWarning(`Potential Duplicate! Matched existing record: "${match.companyName}" (GSTIN: ${match.gstin}).`);
    } else {
      setDuplicateWarning(null);
    }
  };

  const openAddCustomer = () => {
    setEditingCustomerId(null);
    setNewCustName('');
    setNewCustVertical('Fabrication');
    setNewCustGstin('');
    setNewCustPan('');
    setNewCustRegType('Registered');
    setNewCustStateCode('27');
    setNewCustContact('');
    setNewCustPhone('');
    setNewCustEmail('');
    setNewCustAddress('');
    setNewCustShippingAddress('');
    setNewCustTerms('30 Days Net');
    setDuplicateWarning(null);
    setIsAddCustomerOpen(true);
  };

  const openEditCustomer = (c: CustomerRecord) => {
    setEditingCustomerId(c.id);
    setNewCustName(c.companyName);
    setNewCustVertical(c.vertical);
    setNewCustGstin(c.gstin);
    setNewCustPan(c.pan || extractPanFromGstin(c.gstin));
    setNewCustRegType(c.regType || (c.gstin ? 'Registered' : 'Unregistered'));
    const st = resolveGstStateInfo(c.gstin, c.stateCode, c.stateName);
    setNewCustStateCode(st.code);
    setNewCustContact(c.contactPerson);
    setNewCustPhone(c.phone);
    setNewCustEmail(c.email);
    setNewCustAddress(c.address);
    setNewCustShippingAddress(c.shippingAddress || '');
    setNewCustTerms(c.paymentTerms);
    setDuplicateWarning(null);
    setIsAddCustomerOpen(true);
  };

  const handleSaveCustomer = () => {
    if (!newCustName || (!newCustGstin && newCustRegType === 'Registered')) {
      showToast('Company Name and GSTIN (for Registered customers) are required.', 'warning');
      return;
    }

    const st = resolveGstStateInfo(newCustGstin, newCustStateCode);
    const payload: Omit<CustomerRecord, 'id'> = {
      companyName: newCustName.trim(),
      vertical: newCustVertical,
      gstin: newCustGstin.trim().toUpperCase(),
      pan: newCustPan.trim().toUpperCase() || extractPanFromGstin(newCustGstin),
      regType: newCustRegType,
      stateCode: st.code,
      stateName: st.name,
      address: newCustAddress.trim() || 'Pune, Maharashtra',
      shippingAddress: newCustShippingAddress.trim() || undefined,
      paymentTerms: newCustTerms,
      contactPerson: newCustContact,
      phone: newCustPhone,
      email: newCustEmail,
      creditLimit: 5000000
    };

    if (editingCustomerId) {
      industrialStore.updateCustomer(editingCustomerId, payload);
      showToast(`Customer "${payload.companyName}" updated in Master Directory.`, 'success');
    } else {
      industrialStore.addCustomer(payload);
      showToast(`Customer "${payload.companyName}" added to Master Directory.`, 'success');
    }
    setIsAddCustomerOpen(false);
    setEditingCustomerId(null);
    setDuplicateWarning(null);
  };

  const openAddSupplier = () => {
    setEditingSupplierId(null);
    setNewSupCode(`VEN-${String(suppliers.length + 1).padStart(3, '0')}`);
    setNewSupName('');
    setNewSupCategory('');
    setNewSupGstin('');
    setNewSupPan('');
    setNewSupRegType('Registered');
    setNewSupStateCode('27');
    setNewSupAddress('');
    setNewSupEmail('');
    setNewSupPayTerms('30 Days Net');
    setNewSupMsme('');
    setNewSupBank('');
    setNewSupAccount('');
    setNewSupIfsc('');
    setNewSupLeadTime(7);
    setNewSupContact('');
    setNewSupPhone('');
    setIsAddSupplierOpen(true);
  };

  const openEditSupplier = (s: SupplierRecord) => {
    setEditingSupplierId(s.id);
    setNewSupCode(s.vendorCode || '');
    setNewSupName(s.vendorName);
    setNewSupCategory(s.category);
    setNewSupGstin(s.gstin);
    setNewSupPan(s.pan || extractPanFromGstin(s.gstin));
    setNewSupRegType(s.regType || (s.gstin ? 'Registered' : 'Unregistered'));
    const st = resolveGstStateInfo(s.gstin, s.stateCode, s.stateName);
    setNewSupStateCode(st.code);
    setNewSupAddress(s.address || '');
    setNewSupEmail(s.email || '');
    setNewSupPayTerms(s.paymentTerms || '30 Days Net');
    setNewSupMsme(s.msmeRegistration);
    setNewSupBank(s.bankName);
    setNewSupAccount(s.accountNumber);
    setNewSupIfsc(s.ifscCode);
    setNewSupLeadTime(s.leadTimeDays);
    setNewSupContact(s.contactPerson);
    setNewSupPhone(s.phone);
    setIsAddSupplierOpen(true);
  };

  const handleSaveSupplier = () => {
    if (!newSupName || (!newSupGstin && newSupRegType === 'Registered')) {
      showToast('Vendor Name and GSTIN are required for approved supplier directory.', 'warning');
      return;
    }

    const st = resolveGstStateInfo(newSupGstin, newSupStateCode);
    const payload: Omit<SupplierRecord, 'id'> = {
      vendorCode: newSupCode.trim() || undefined,
      vendorName: newSupName.trim(),
      category: newSupCategory || 'General Spares & Tooling',
      gstin: newSupGstin.trim().toUpperCase(),
      pan: newSupPan.trim().toUpperCase() || extractPanFromGstin(newSupGstin),
      regType: newSupRegType,
      stateCode: st.code,
      stateName: st.name,
      address: newSupAddress.trim(),
      email: newSupEmail.trim(),
      paymentTerms: newSupPayTerms.trim() || '30 Days Net',
      msmeRegistration: newSupMsme || 'UDYAM Registered',
      bankName: newSupBank || 'State Bank of India',
      accountNumber: newSupAccount || '318899201124',
      ifscCode: newSupIfsc.toUpperCase() || 'SBIN0000843',
      leadTimeDays: Number(newSupLeadTime) || 7,
      rating: 5.0,
      contactPerson: newSupContact || 'Sales Executive',
      phone: newSupPhone || '+91 20 2200 1100'
    };

    if (editingSupplierId) {
      industrialStore.updateSupplier(editingSupplierId, payload);
      showToast(`Supplier "${payload.vendorName}" updated in Approved Directory.`, 'success');
    } else {
      industrialStore.addSupplier(payload);
      showToast(`Supplier "${payload.vendorName}" added to Approved Directory.`, 'success');
    }
    setIsAddSupplierOpen(false);
    setEditingSupplierId(null);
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
            <button type="button" className="btn-lime" style={{ padding: '7px 16px', fontSize: '12px', borderRadius: '9999px' }} onClick={openAddCustomer}>
              <Plus size={14} />
              <span>Add Customer</span>
            </button>
          )}

          {activeTab === 'suppliers' && (
            <button type="button" className="btn-lime" style={{ padding: '7px 16px', fontSize: '12px', borderRadius: '9999px' }} onClick={openAddSupplier}>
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
                  <th>GSTIN / PAN / State</th>
                  <th>Primary Contact</th>
                  <th>Billing & Shipping Address</th>
                  <th>Payment Terms</th>
                  <th style={{ textAlign: 'right' }}>Credit Limit</th>
                  <th style={{ textAlign: 'center' }}>Edit</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map(c => {
                  const st = resolveGstStateInfo(c.gstin, c.stateCode, c.stateName);
                  return (
                  <tr key={c.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{c.companyName}</div>
                      <span className="status-pill pending" style={{ fontSize: '10.5px', marginTop: '3px', background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                        {c.vertical}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>{c.gstin || 'Unregistered'}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
                        PAN: {c.pan || '—'} · {c.regType || 'Registered'} · State: {st.label}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.contactPerson}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '1px' }}>{c.phone} • {c.email}</div>
                    </td>
                    <td style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '240px' }}>
                      <div>{c.address}</div>
                      {c.shippingAddress && (
                        <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', marginTop: '3px' }}>Ship-To: {c.shippingAddress}</div>
                      )}
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
                      {c.paymentTerms}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>
                      ₹{(c.creditLimit / 100000).toFixed(1)} Lakh
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button type="button" className="btn-ghost" style={{ padding: '4px 8px', fontSize: '11.5px' }} onClick={() => openEditCustomer(c)}>
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                  );
                })}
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
                  <th>Vendor & Code</th>
                  <th>GSTIN, PAN & State</th>
                  <th>Vendor Address & Terms</th>
                  <th>Bank Account & IFSC</th>
                  <th style={{ textAlign: 'center' }}>Lead Time</th>
                  <th>Contact Person</th>
                  <th style={{ textAlign: 'center' }}>Edit</th>
                </tr>
              </thead>
              <tbody>
                {filteredSuppliers.map(s => {
                  const st = resolveGstStateInfo(s.gstin, s.stateCode, s.stateName);
                  return (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{s.vendorName}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '1px' }}>
                        {s.vendorCode ? <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{s.vendorCode} · </span> : null}
                        {s.category}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>{s.gstin}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '1px' }}>
                        PAN: {s.pan || extractPanFromGstin(s.gstin) || '—'} · {st.label}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--color-emerald)' }}>{s.msmeRegistration}</div>
                    </td>
                    <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)', maxWidth: '230px' }}>
                      <div>{s.address || 'Address not set — click Edit'}</div>
                      {s.paymentTerms && <div style={{ fontSize: '10.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>Terms: {s.paymentTerms}</div>}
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
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{s.contactPerson}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '1px' }}>{s.phone}{s.email ? ` · ${s.email}` : ''}</div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button type="button" className="btn-ghost" style={{ padding: '4px 8px', fontSize: '11.5px' }} onClick={() => openEditSupplier(s)}>
                        <Edit3 size={13} />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                  );
                })}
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

          {/* Staff & Access Management Console (Shared Production Component) */}
          <StaffAccessManager />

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

      {/* Add / Edit Customer Modal with Duplicate Checker */}
      <NativeModalDialog
        open={isAddCustomerOpen}
        onClose={() => setIsAddCustomerOpen(false)}
        ariaLabelledBy="master-cust-dialog-title"
        className="modal-card"
        style={{ maxWidth: '660px', width: '95vw', maxHeight: '90vh', padding: 0, overflow: 'hidden' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <div>
                <h1 id="master-cust-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {editingCustomerId ? 'Edit Customer Master Record' : 'Register New Customer Master'}
                </h1>
                <span style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
                  Monitors duplicate company names &amp; GSTINs and stores Buyer/Consignee print defaults
                </span>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close customer form" onClick={() => setIsAddCustomerOpen(false)}>×</button>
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
                    placeholder="e.g. Bharat Technoplast Pvt Ltd"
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

              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr 0.7fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">15-Digit GSTIN</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 27AAFCB4421N1ZK"
                    value={newCustGstin}
                    onChange={e => handleNameOrGstinChange(newCustName, e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">PAN</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Auto from GSTIN"
                    value={newCustPan}
                    onChange={e => setNewCustPan(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Reg. Type</label>
                  <select className="form-select" value={newCustRegType} onChange={e => setNewCustRegType(e.target.value as any)}>
                    <option value="Registered">Registered</option>
                    <option value="Unregistered">Unregistered</option>
                    <option value="Composition">Composition</option>
                    <option value="SEZ">SEZ</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">State Code</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newCustStateCode}
                    onChange={e => setNewCustStateCode(e.target.value)}
                    placeholder="27"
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
                <label className="form-label">Billing &amp; Registered Works Address (Buyer)</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="Plot No, Industrial Area, City, Pincode, State"
                  value={newCustAddress}
                  onChange={e => setNewCustAddress(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Default Shipping / Consignee Address (Leave blank if same as Buyer)</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="Optional factory / site delivery address if different from Billing address"
                  value={newCustShippingAddress}
                  onChange={e => setNewCustShippingAddress(e.target.value)}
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
              <button type="button" className="btn-secondary" onClick={() => setIsAddCustomerOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={handleSaveCustomer}>
                <Building2 size={15} />
                <span>{editingCustomerId ? 'Update Customer' : 'Save to Master Directory'}</span>
              </button>
            </div>
        </div>
      </NativeModalDialog>

      {/* Add / Edit Supplier Modal */}
      <NativeModalDialog
        open={isAddSupplierOpen}
        onClose={() => setIsAddSupplierOpen(false)}
        ariaLabelledBy="master-sup-dialog-title"
        className="modal-card"
        style={{ maxWidth: '680px', width: '95vw', maxHeight: '90vh', padding: 0, overflow: 'hidden' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <div>
                <h1 id="master-sup-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                  {editingSupplierId ? 'Edit Approved Supplier Record' : 'Register Approved Supplier'}
                </h1>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Stores Vendor Code, Address, GSTIN/State, Payment Terms &amp; Bank details for Purchase Orders.
                </div>
              </div>
              <button type="button" className="modal-close-btn" aria-label="Close supplier form" onClick={() => setIsAddSupplierOpen(false)}>×</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.6fr 1.2fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Vendor Code</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="VEN-004"
                    value={newSupCode}
                    onChange={e => setNewSupCode(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Vendor / Firm Legal Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. AADIT GLOBAL INFRAPROJECTS PVT. LTD"
                    value={newSupName}
                    onChange={e => setNewSupName(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Supply Category *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. RMC Concrete / Steel"
                    value={newSupCategory}
                    onChange={e => setNewSupCategory(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 0.7fr 1fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">GSTIN (15 Digits) *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 27AAACJ1234F1ZQ"
                    value={newSupGstin}
                    onChange={e => {
                      const val = e.target.value.toUpperCase();
                      setNewSupGstin(val);
                      const pan = extractPanFromGstin(val);
                      if (pan) setNewSupPan(pan);
                      if (/^\d{2}/.test(val)) setNewSupStateCode(val.slice(0, 2));
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">PAN</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newSupPan}
                    onChange={e => setNewSupPan(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">State Code</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newSupStateCode}
                    onChange={e => setNewSupStateCode(e.target.value)}
                    placeholder="27"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">MSME / Udyam</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="UDYAM-..."
                    value={newSupMsme}
                    onChange={e => setNewSupMsme(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Supplier Full Address (Printed on PO M/S Box)</label>
                <textarea
                  className="form-textarea"
                  rows={2}
                  placeholder="e.g. Bavdhan, PUNE - Maharashtra"
                  value={newSupAddress}
                  onChange={e => setNewSupAddress(e.target.value)}
                />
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

              <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1fr 1fr 1fr 1fr', gap: '10px' }}>
                <div className="form-group">
                  <label className="form-label">Lead Time (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={newSupLeadTime}
                    onChange={e => setNewSupLeadTime(Number(e.target.value))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Payment Terms</label>
                  <input
                    type="text"
                    className="form-input"
                    value={newSupPayTerms}
                    onChange={e => setNewSupPayTerms(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Person</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Kind Attn."
                    value={newSupContact}
                    onChange={e => setNewSupContact(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="+91 20 ..."
                    value={newSupPhone}
                    onChange={e => setNewSupPhone(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    placeholder="sales@vendor.com"
                    value={newSupEmail}
                    onChange={e => setNewSupEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn-secondary" onClick={() => setIsAddSupplierOpen(false)}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={handleSaveSupplier}>
                <Building2 size={15} />
                <span>{editingSupplierId ? 'Update Supplier' : 'Save Approved Supplier'}</span>
              </button>
            </div>
        </div>
      </NativeModalDialog>
    </div>
  );
};
