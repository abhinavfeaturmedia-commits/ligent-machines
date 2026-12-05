// Global Command Palette & Universal Search Modal (Ctrl+K)
// Implements PRD FR-034: Instant search across quotes, projects, inventory, POs, customers, suppliers, and invoices

import React, { useState, useEffect } from 'react';
import { 
  Search, 
  X, 
  FileText, 
  Boxes, 
  Briefcase, 
  CreditCard, 
  ArrowRight, 
  Layers, 
  Users, 
  Building2, 
  Receipt,
  ShoppingCart,
  TrendingUp,
  FileSpreadsheet,
  Truck
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { getRolePolicy } from '../services/rbac';
import { NavTab } from './Sidebar';
import { NavigationIntent } from '../types';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTo: (target: NavTab | NavigationIntent) => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onNavigateTo
}) => {
  const [query, setQuery] = useState('');

  // Keyboard shortcut listener for Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentRole = industrialStore.getCurrentRole();
  const policy = getRolePolicy(currentRole);
  const canSearch = (entity: typeof policy.searchableEntities[number]) =>
    policy.searchableEntities.includes(entity);

  const quotations = canSearch('quotes') ? industrialStore.getQuotations() : [];
  const projects = canSearch('projects') ? industrialStore.getProjects() : [];
  const inventory = canSearch('inventory') ? industrialStore.getInventory() : [];
  const purchaseOrders = canSearch('pos') ? industrialStore.getPurchaseOrders() : [];
  const customers = canSearch('customers') ? industrialStore.getCustomers() : [];
  const suppliers = canSearch('suppliers') ? industrialStore.getSuppliers() : [];
  const invoices = canSearch('invoices') ? industrialStore.getInvoices() : [];
  const leads = canSearch('leads') ? industrialStore.getLeads() : [];

  const q = query.toLowerCase().trim();

  const matchedProjects = q ? projects.filter(item => 
    item.code.toLowerCase().includes(q) || 
    item.name.toLowerCase().includes(q) ||
    item.customerName.toLowerCase().includes(q) ||
    item.vertical.toLowerCase().includes(q)
  ) : projects.slice(0, 2);

  const matchedQuotes = q ? quotations.filter(item => 
    item.quotationNumber.toLowerCase().includes(q) || 
    item.customerName.toLowerCase().includes(q) ||
    item.vertical.toLowerCase().includes(q)
  ) : quotations.slice(0, 2);

  const matchedLeads = q ? leads.filter(item =>
    item.companyName.toLowerCase().includes(q) ||
    item.contactPerson.toLowerCase().includes(q) ||
    (item.rfqNumber || '').toLowerCase().includes(q) ||
    (item.rfqTitle || '').toLowerCase().includes(q) ||
    (item.assignedTo || [item.owner]).some(a => a.toLowerCase().includes(q))
  ) : leads.slice(0, 2);

  const matchedCustomers = q ? customers.filter(c =>
    c.companyName.toLowerCase().includes(q) ||
    c.vertical.toLowerCase().includes(q) ||
    c.address.toLowerCase().includes(q) ||
    c.gstin.toLowerCase().includes(q)
  ) : (q ? [] : customers.slice(0, 2));

  const matchedSuppliers = q ? suppliers.filter(s =>
    s.vendorName.toLowerCase().includes(q) ||
    s.category.toLowerCase().includes(q) ||
    s.gstin.toLowerCase().includes(q)
  ) : (q ? [] : suppliers.slice(0, 2));

  const matchedPOs = q ? purchaseOrders.filter(po => 
    po.poNumber.toLowerCase().includes(q) || 
    po.supplierName.toLowerCase().includes(q) ||
    po.projectCode.toLowerCase().includes(q)
  ) : (q ? [] : purchaseOrders.slice(0, 2));

  const matchedInvoices = q ? invoices.filter(inv =>
    inv.invoiceNumber.toLowerCase().includes(q) ||
    inv.customerName.toLowerCase().includes(q) ||
    inv.projectCode.toLowerCase().includes(q) ||
    inv.milestoneTitle.toLowerCase().includes(q)
  ) : (q ? [] : invoices.slice(0, 2));

  const matchedInventory = q ? inventory.filter(item => 
    item.name.toLowerCase().includes(q) || 
    item.code.toLowerCase().includes(q) ||
    item.warehouseLocation.toLowerCase().includes(q)
  ) : inventory.slice(0, 2);

  const totalResults = matchedProjects.length + matchedQuotes.length + matchedLeads.length + matchedCustomers.length + 
                       matchedSuppliers.length + matchedPOs.length + matchedInvoices.length + matchedInventory.length;

  const handleSelect = (target: NavTab | NavigationIntent) => {
    onNavigateTo(target);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: '80px', zIndex: 9999 }}>
      <div 
        className="modal-card" 
        style={{ maxWidth: '680px', borderRadius: '16px', overflow: 'hidden', boxShadow: 'var(--shadow-xl)', border: '1px solid var(--border-subtle)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', gap: '12px', background: 'var(--bg-card)' }}>
          <Search size={20} color="var(--color-emerald)" />
          <input
            autoFocus
            type="text"
            placeholder="Search projects, quotes, clients, vendors, POs, invoices, or inventory... (Esc to close)"
            value={query}
            onChange={e => setQuery(e.target.value)}
            style={{
              border: 'none',
              outline: 'none',
              width: '100%',
              fontSize: '15px',
              fontFamily: 'inherit',
              color: 'var(--text-primary)',
              background: 'transparent'
            }}
          />
          {query ? (
            <button 
              onClick={() => setQuery('')} 
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: 'var(--text-tertiary)' }}
            >
              <X size={16} />
            </button>
          ) : (
            <span style={{ fontSize: '11px', background: 'var(--bg-secondary)', padding: '3px 8px', borderRadius: '6px', color: 'var(--text-secondary)', fontWeight: 600, border: '1px solid var(--border-subtle)' }}>
              ⌘K
            </span>
          )}
        </div>

        {/* Results Stream */}
        <div style={{ maxHeight: '460px', overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Quick Analytics Direct Jump */}
          {canSearch('analytics') && (!q || 'business analytics intelligence profit margin kpi forecast revenue trajectory dso leak'.includes(q)) && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px' }}>
                Executive Intelligence
              </div>
              <div
                onClick={() => handleSelect('analytics')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'linear-gradient(90deg, #fff3eb 0%, #ffffff 100%)',
                  border: '1px solid rgba(253,103,2,0.28)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = '#fd6702'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(253,103,2,0.28)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#5e2004', color: '#fda204', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <TrendingUp size={15} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13px', color: '#240d03' }}>
                      Executive Business Analytics & Intelligence
                    </div>
                    <div style={{ fontSize: '11px', color: '#c2410c' }}>
                      Forward trajectory, vertical rankings, client Pareto, profit leaks & sensitivity simulator
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} color="#c2410c" />
              </div>
            </div>
          )}

          {/* Quick Reports Center Direct Jump */}
          {canSearch('reports') && (!q || 'reports report excel csv pdf audit ledger p&l reconciliation aging inventory financial statement statement'.includes(q)) && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px' }}>
                Operational & Financial Audits
              </div>
              <div
                onClick={() => handleSelect('reports')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'linear-gradient(90deg, #fff7f2 0%, #ffffff 100%)',
                  border: '1px solid rgba(253,103,2,0.28)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = '#fd6702'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(253,103,2,0.28)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#5e2004', color: '#fda204', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <FileSpreadsheet size={15} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13px', color: '#240d03' }}>
                      Universal Reports & Audit Center
                    </div>
                    <div style={{ fontSize: '11px', color: '#c2410c' }}>
                      P&L ledger, milestone receivables aging, PO commitments, Peenya yard valuation & 1-click CSV
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} color="#c2410c" />
              </div>
            </div>
          )}

          {/* Quick E-Invoice & E-Way Bill Center Direct Jump */}
          {canSearch('einvoice') && (!q || 'einvoice eway bill irn qr vehicle truck dispatch transit nic cleartax gsp compliance statutory road'.includes(q)) && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px' }}>
                Statutory GST & Logistics
              </div>
              <div
                onClick={() => handleSelect('einvoice')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  background: 'linear-gradient(90deg, #f0fdf4 0%, #ffffff 100%)',
                  border: '1px solid rgba(16,185,129,0.25)',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = '#10b981'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(16,185,129,0.25)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#0f172a', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Truck size={15} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                      E-Invoice & E-Way Bill Management Center
                    </div>
                    <div style={{ fontSize: '11px', color: '#059669' }}>
                      Rule 48(4) IRN generation, signed QR codes, Part-B truck updates & Free NIC/Paid GSP gateway
                    </div>
                  </div>
                </div>
                <ArrowRight size={14} color="#059669" />
              </div>
            </div>
          )}

          {totalResults === 0 && !('business analytics intelligence profit margin kpi forecast revenue trajectory dso leak reports report excel csv pdf audit ledger p&l reconciliation aging inventory financial statement'.includes(q)) && (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: '#94a3b8' }}>
              <Search size={32} style={{ margin: '0 auto 8px auto', opacity: 0.4 }} />
              <div style={{ fontWeight: 600, fontSize: '14px' }}>No matches found for "{query}"</div>
              <div style={{ fontSize: '12px' }}>Try searching by project code, client name, PO number, or GSTIN.</div>
            </div>
          )}

          {/* Projects */}
          {matchedProjects.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Projects & Work Orders</span>
                <span>{matchedProjects.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedProjects.map(p => (
                  <div
                    key={p.id}
                    onClick={() => handleSelect({ tab: 'projects', projectCode: p.code })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Layers size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {p.code} — {p.name}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {p.customerName} • {p.vertical}
                          {policy.capabilities.canViewFinancialMargins ? ` • Budget: ₹${(p.budgetApproved / 100000).toFixed(1)}L` : ''}
                          {' '}• Progress: {p.progressPercent}%
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quotations */}
          {matchedQuotes.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Commercial Quotations</span>
                <span>{matchedQuotes.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedQuotes.map(qItem => (
                  <div
                    key={qItem.id}
                    onClick={() => handleSelect({ tab: 'commercial', subTab: 'quotes', quotationId: qItem.id })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#f0fdf4', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <FileText size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {qItem.quotationNumber} (Rev {qItem.revisionNumber})
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {qItem.customerName} • ₹{(qItem.totalAmount / 100000).toFixed(2)} Lakh • Margin: {qItem.grossMarginPercent.toFixed(1)}% • Status: {qItem.status}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RFQ Inquiries & Leads with Assigned Teams */}
          {matchedLeads.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Inquiries & Leads (Assigned Teams)</span>
                <span>{matchedLeads.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedLeads.map(lead => {
                  const team = lead.assignedTo && lead.assignedTo.length > 0 ? lead.assignedTo : [lead.owner];
                  return (
                    <div
                      key={lead.id}
                      onClick={() => handleSelect({ tab: 'commercial', subTab: 'leads', leadId: lead.id })}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#ecfdf5', color: '#047857', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Users size={15} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                            {lead.companyName} — {lead.rfqNumber || 'RFQ Inbound'}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {lead.vertical} • ₹{(lead.estimatedValue / 100000).toFixed(1)}L • Team ({team.length}): {team.join(', ')}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} color="#94a3b8" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Master Data: Customers */}
          {matchedCustomers.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Customers & Accounts</span>
                <span>{matchedCustomers.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedCustomers.map(cust => (
                  <div
                    key={cust.id}
                    onClick={() => handleSelect({ tab: 'master-data', subTab: 'customers' })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#ede9fe', color: '#6d28d9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Users size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {cust.companyName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {cust.vertical} • {cust.address} • GSTIN: {cust.gstin}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Master Data: Suppliers */}
          {matchedSuppliers.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Suppliers & Industrial Vendors</span>
                <span>{matchedSuppliers.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedSuppliers.map(sup => (
                  <div
                    key={sup.id}
                    onClick={() => handleSelect({ tab: 'master-data', subTab: 'suppliers' })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#ffedd5', color: '#c2410c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Building2 size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {sup.vendorName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {sup.category} • Rating: {sup.rating} ★ • GSTIN: {sup.gstin}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Purchase Orders */}
          {matchedPOs.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Purchase Orders & Commitments</span>
                <span>{matchedPOs.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedPOs.map(po => (
                  <div
                    key={po.id}
                    onClick={() => handleSelect({ tab: 'procurement', subTab: 'pos', poNumber: po.poNumber })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#fee2e2', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ShoppingCart size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {po.poNumber} — {po.supplierName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Project: {po.projectCode} • ₹{(po.totalAmount / 100000).toFixed(2)} Lakh • Status: {po.status}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Invoices */}
          {matchedInvoices.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Customer Invoices & Billing</span>
                <span>{matchedInvoices.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedInvoices.map(inv => (
                  <div
                    key={inv.id}
                    onClick={() => handleSelect({ tab: 'finance', subTab: 'invoices', invoiceId: inv.id })}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#e0e7ff', color: '#4338ca', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Receipt size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {inv.invoiceNumber} — {inv.customerName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {inv.milestoneTitle} • ₹{(inv.totalAmount / 100000).toFixed(2)} Lakh • Status: {inv.status}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Warehouse Inventory */}
          {matchedInventory.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', marginBottom: '6px', paddingLeft: '6px', display: 'flex', justifyContent: 'space-between' }}>
                <span>Warehouse Inventory</span>
                <span>{matchedInventory.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {matchedInventory.map(inv => (
                  <div
                    key={inv.id}
                    onClick={() => handleSelect('inventory')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'background 0.15s ease'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#fef3c7', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Boxes size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                          {inv.code} — {inv.name}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          {inv.warehouseLocation} • Available: {inv.available} {inv.uom}
                        </div>
                      </div>
                    </div>
                    <ArrowRight size={14} color="#94a3b8" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
          <span>Tip: Type client name, project code, PO#, or invoice to jump anywhere</span>
          <span>Press <strong style={{ color: 'var(--text-primary)' }}>Esc</strong> to close</span>
        </div>
      </div>
    </div>
  );
};
