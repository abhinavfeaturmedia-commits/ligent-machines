// Finance & Cost Control Module
// Features:
// 1. Approved Budget vs Actual vs Committed vs Forecast Cost
// 2. Customer Milestone Invoices & Receivables Aging
// 3. 3-Way Matching for Supplier Invoices: PO vs GRN vs Vendor Bill (PRD FR-023)

import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Plus,
  CheckCircle,
  Clock,
  AlertTriangle,
  Receipt,
  FileCheck,
  Scale,
  ShieldCheck,
  Building,
  Check,
  XCircle,
  ArrowRight,
  Printer,
  Download,
  Trophy,
  Award,
  Sparkles,
  ChevronDown,
  Layers,
  PieChart,
  FileSpreadsheet,
  Truck,
  Calendar
} from 'lucide-react';
import { CustomerInvoice, Project, CostSavingIncentiveRecord, ThreeWayMatchRecord, NavigationIntent } from '../types';
import { industrialStore } from '../services/store';
import { PrintInvoiceModal } from '../components/PrintInvoiceModal';
import { ProjectDetailModal } from '../components/ProjectDetailModal';
import { CrmCalendarView, CrmCalendarEvent } from '../components/ui/CrmCalendarView';
import { UnifiedIprQueuePanel } from '../components/UnifiedIprQueuePanel';
import { CustomerInvoiceBuilderModal, CustomerPaymentModal } from '../components/CustomerInvoiceBuilderModal';

interface FinanceModuleProps {
  onNavigateToTab?: (tab: any) => void;
  navIntent?: NavigationIntent | null;
  onClearIntent?: () => void;
}

export const FinanceModule: React.FC<FinanceModuleProps> = ({ onNavigateToTab, navIntent, onClearIntent }) => {
  const [activeTab, setActiveTab] = useState<'budget' | 'invoices' | 'vendor-iprs' | '3-way-match' | 'incentives'>('budget');
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'overdue' | 'sent' | 'paid'>('all');
  const [invoiceViewMode, setInvoiceViewMode] = useState<'ledger' | 'calendar'>('ledger');
  const [projects, setProjects] = useState<Project[]>(industrialStore.getProjects());
  const [invoices, setInvoices] = useState<CustomerInvoice[]>(industrialStore.getInvoices());
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<CustomerInvoice | null>(null);
  const [financeToast, setFinanceToast] = useState<string>('');
  const [incentiveRecords, setIncentiveRecords] = useState<CostSavingIncentiveRecord[]>(industrialStore.getCostSavingIncentiveRecords());
  const [threeWayMatches, setThreeWayMatches] = useState<ThreeWayMatchRecord[]>(industrialStore.getThreeWayMatches());
  const [isNewInvoiceOpen, setIsNewInvoiceOpen] = useState(false);
  const [isPrintInvoiceOpen, setIsPrintInvoiceOpen] = useState(false);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<CustomerInvoice | null>(null);
  const [selectedProjectForDetail, setSelectedProjectForDetail] = useState<Project | null>(null);
  const [selectedStageProject, setSelectedStageProject] = useState<Project | null>(null);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setProjects(industrialStore.getProjects());
      setInvoices(industrialStore.getInvoices());
      setIncentiveRecords(industrialStore.getCostSavingIncentiveRecords());
      setThreeWayMatches(industrialStore.getThreeWayMatches());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!navIntent) return;
    if (navIntent.subTab === 'budget' || navIntent.subTab === 'invoices' || navIntent.subTab === 'vendor-iprs' || navIntent.subTab === '3-way-match' || navIntent.subTab === 'incentives') {
      setActiveTab(navIntent.subTab);
    }
    if (navIntent.statusFilter === 'all' || navIntent.statusFilter === 'overdue' || navIntent.statusFilter === 'sent' || navIntent.statusFilter === 'paid') {
      setInvoiceFilter(navIntent.statusFilter);
    }
    if (navIntent.projectCode) {
      setSelectedProjCode(navIntent.projectCode);
    }
    if (navIntent.openCreateModal) {
      setActiveTab('invoices');
      setIsNewInvoiceOpen(true);
    }
    onClearIntent?.();
  }, [navIntent]);

  // New Invoice Form state
  const [selectedProjCode, setSelectedProjCode] = useState('LGT-FAB-2026-018');
  const [milestoneTitle, setMilestoneTitle] = useState('NDT Weld Inspection & Heat Treatment Stage');
  const [invoiceAmount, setInvoiceAmount] = useState(1250000);

  const handleRecordPayment = (inv: CustomerInvoice) => {
    setPaymentModalInvoice(inv);
  };

  const exportInvoicesCSV = () => {
    const headers = ['Invoice Number', 'Project Code', 'Customer Name', 'Milestone', 'Taxable Base Amount', 'GST 18%', 'Total Amount', 'Due Date', 'Status', 'Balance Due'];
    const rows = invoices.map(i => [
      i.invoiceNumber,
      i.projectCode,
      `"${i.customerName}"`,
      `"${i.milestoneTitle}"`,
      i.amount,
      i.taxAmount,
      i.totalAmount,
      i.dueDate,
      i.status,
      i.balanceDue
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Customer_Invoices_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportBudgetCSV = () => {
    const headers = ['Project Code', 'Project Name', 'Vertical', 'Approved Budget', 'Actual Cost', 'Committed Cost', 'Forecast Cost', 'Available Budget', 'Utilization %'];
    const rows = projects.map(p => {
      const avail = p.budgetApproved - (p.actualCost + p.committedCost);
      const util = Math.round(((p.actualCost + p.committedCost) / p.budgetApproved) * 100);
      return [
        p.code,
        `"${p.name}"`,
        p.vertical,
        p.budgetApproved,
        p.actualCost,
        p.committedCost,
        p.forecastCost,
        avail,
        `${util}%`
      ];
    });
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Project_Budget_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportIncentivesCSV = () => {
    const headers = ['Record ID', 'Project Code', 'Project Name', 'PO Value', 'Expense Limit', 'Actual Incurred Cost', 'Cost Savings Achieved', 'Incentive %', 'Team Incentive Amount', 'Company Retained Profit', 'Status', 'Approved By', 'Approval Date', 'Payment Voucher Ref'];
    const rows = incentiveRecords.map(r => [
      r.id,
      r.projectCode,
      `"${r.projectName}"`,
      r.poValue,
      r.expenseLimit,
      r.actualCost,
      r.savingsAchieved,
      `${r.incentivePercentage}%`,
      r.incentiveAmount,
      r.retainedCompanyGain,
      r.status,
      `"${r.approvedBy || 'Pending'}"`,
      r.approvalDate || 'Pending',
      r.disbursementVoucher || 'Pending'
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Ligent_Cost_Saving_Incentives_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateInvoice = () => {
    const proj = projects.find(p => p.code === selectedProjCode);
    const tax = invoiceAmount * 0.18;
    const total = invoiceAmount + tax;

    const newInv: CustomerInvoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: `LGT-INV-2026-${String(Math.floor(Math.random() * 900) + 100)}`,
      projectId: proj ? proj.id : 'proj-1',
      projectCode: selectedProjCode,
      vertical: proj?.vertical,
      customerName: proj ? proj.customerName : 'Tata Projects Ltd.',
      milestoneTitle,
      amount: invoiceAmount,
      taxAmount: tax,
      totalAmount: total,
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      status: 'Sent',
      amountPaid: 0,
      balanceDue: total
    };

    industrialStore.addInvoice(newInv);
    setInvoices(industrialStore.getInvoices());
    setIsNewInvoiceOpen(false);
  };

  // 3-Way Match: Approve for Payment (persisted in store)
  const handleApproveMatch = (recordId: string) => {
    industrialStore.approveThreeWayMatchPayment(recordId);
    setThreeWayMatches(industrialStore.getThreeWayMatches());
  };

  // 3-Way Match: Apply Credit Note to fix discrepancy (persisted in store)
  const handleApplyCreditNote = (recordId: string) => {
    industrialStore.applyThreeWayCreditNote(recordId);
    setThreeWayMatches(industrialStore.getThreeWayMatches());
  };

  // Portfolio aggregation metrics
  const totalApprovedBudget = projects.reduce((sum, p) => sum + p.budgetApproved, 0);
  const totalActualCost = projects.reduce((sum, p) => sum + p.actualCost, 0);
  const totalCommittedCost = projects.reduce((sum, p) => sum + p.committedCost, 0);
  const totalReceivablesDue = invoices.reduce((sum, inv) => sum + inv.balanceDue, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Apple Toolbar Switcher & Action */}
      <div className="apple-toolbar">
        <div className="apple-segmented-group" role="tablist" aria-label="Finance sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'budget'}
            className={`apple-segmented-item ${activeTab === 'budget' ? 'active' : ''}`}
            onClick={() => setActiveTab('budget')}
          >
            <Scale size={13} style={{ marginRight: '6px' }} />
            <span>Job Budgets</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'invoices'}
            className={`apple-segmented-item ${activeTab === 'invoices' ? 'active' : ''}`}
            onClick={() => setActiveTab('invoices')}
          >
            <Receipt size={13} style={{ marginRight: '6px' }} />
            <span>Customer Bills ({invoices.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '3-way-match'}
            className={`apple-segmented-item ${activeTab === '3-way-match' ? 'active' : ''}`}
            onClick={() => setActiveTab('3-way-match')}
          >
            <ShieldCheck size={13} style={{ marginRight: '6px' }} />
            <span>Check Supplier Bills</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vendor-iprs'}
            className={`apple-segmented-item ${activeTab === 'vendor-iprs' ? 'active' : ''}`}
            onClick={() => setActiveTab('vendor-iprs')}
          >
            <Receipt size={13} style={{ marginRight: '6px' }} />
            <span>Supplier Bills to Pay ({industrialStore.getIprs().filter(r => r.status === 'Procured - Invoice Pending Verification').length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'incentives'}
            className={`apple-segmented-item ${activeTab === 'incentives' ? 'active' : ''}`}
            onClick={() => setActiveTab('incentives')}
          >
            <Award size={13} style={{ marginRight: '6px' }} />
            <span>Team Savings Bonus ({incentiveRecords.length})</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {onNavigateToTab && (
            <button
              type="button"
              className="apple-filter-pill"
              onClick={() => onNavigateToTab('reports')}
              title="Open Financial Report"
            >
              <FileSpreadsheet size={13} color="#059669" />
              <span>Financial Report</span>
            </button>
          )}
          {activeTab === 'invoices' && (
            <button type="button" className="btn-lime" style={{ padding: '8px 16px', fontSize: '12.5px', borderRadius: '10px' }} onClick={() => setIsNewInvoiceOpen(true)}>
              <Plus size={14} />
              <span>New Customer Bill</span>
            </button>
          )}
        </div>
      </div>

      {financeToast && (
        <div role="status" aria-live="polite" style={{ padding: '10px 14px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '12.5px', fontWeight: 600 }}>
          {financeToast}
        </div>
      )}

      {/* Financial Health Metrics Strip - Apple Porcelain KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Portfolio Baseline Budget</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <Scale size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            ₹{(totalApprovedBudget / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub">
            Across {projects.length} contracted work orders
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Incurred Actual Cost</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(15, 23, 42, 0.04)', color: 'var(--text-secondary)' }}>
              <Receipt size={16} />
            </div>
          </div>
          <div className="apple-kpi-val">
            ₹{(totalActualCost / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub">
            {((totalActualCost / totalApprovedBudget) * 100).toFixed(1)}% of total capital consumed
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Open PO Commitments</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(217, 119, 6, 0.1)', color: 'var(--color-amber)' }}>
              <Clock size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: 'var(--color-amber)' }}>
            ₹{(totalCommittedCost / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub">
            Committed but pending GRN delivery
          </span>
        </div>

        <div className="apple-kpi-card">
          <div className="apple-kpi-meta">
            <span className="apple-kpi-label">Outstanding Receivables</span>
            <div className="apple-kpi-icon-wrap" style={{ background: 'rgba(5, 150, 105, 0.1)', color: 'var(--color-emerald)' }}>
              <CheckCircle size={16} />
            </div>
          </div>
          <div className="apple-kpi-val" style={{ color: totalReceivablesDue > 0 ? 'var(--color-emerald)' : 'var(--text-primary)' }}>
            ₹{(totalReceivablesDue / 100000).toFixed(2)} Lakh
          </div>
          <span className="apple-kpi-sub">
            {invoices.filter(i => i.status === 'Overdue').length} overdue client payments
          </span>
        </div>

        {/* Card 5: Cost-Saving Incentive Spotlight (USP) */}
        {(() => {
          const savingsSummary = industrialStore.getTotalCostSavingsSummary();
          return (
            <div
              className="apple-kpi-card"
              style={{
                background: 'linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)',
                borderColor: 'rgba(5, 150, 105, 0.25)',
                cursor: 'pointer'
              }}
              onClick={() => setActiveTab('incentives')}
              title="Click to inspect Cost-Saving Incentives Ledger"
            >
              <div className="apple-kpi-meta">
                <span className="apple-kpi-label" style={{ color: '#047857' }}>Cost Savings (Gainsharing USP)</span>
                <div className="apple-kpi-icon-wrap" style={{ background: '#dcfce7', color: '#059669' }}>
                  <Trophy size={16} />
                </div>
              </div>
              <div className="apple-kpi-val" style={{ color: '#065f46' }}>
                ₹{savingsSummary.totalSavings.toLocaleString('en-IN')}
              </div>
              <span className="apple-kpi-sub" style={{ color: '#047857' }}>
                ₹{savingsSummary.totalIncentivesDisbursed.toLocaleString('en-IN')} Team Award • ₹{savingsSummary.totalRetainedGain.toLocaleString('en-IN')} Retained
              </span>
            </div>
          );
        })()}
      </div>

      {/* View 1: Cost Control Ledger */}
      {activeTab === 'budget' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Project Cost Control Center</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Complies with PRD Section 7: Separate tracking for Incurred Actuals, Open PO Commitments, and Forecast at Completion.
              </div>
            </div>
            <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={exportBudgetCSV}>
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Project Code & Name</th>
                  <th>Vertical</th>
                  <th style={{ textAlign: 'right' }}>Approved Budget</th>
                  <th style={{ textAlign: 'right' }}>Actual Incurred</th>
                  <th style={{ textAlign: 'right' }}>PO Commitments</th>
                  <th style={{ textAlign: 'right' }}>Forecast Final Cost</th>
                  <th style={{ textAlign: 'right' }}>Available Budget</th>
                  <th style={{ textAlign: 'center' }}>Utilization</th>
                </tr>
              </thead>
              <tbody>
                {projects.map(p => {
                  const totalSpentAndCommitted = p.actualCost + p.committedCost;
                  const availableBudget = p.budgetApproved - totalSpentAndCommitted;
                  const utilization = Number(((totalSpentAndCommitted / p.budgetApproved) * 100).toFixed(1));
                  const isOver = utilization > 100;

                  return (
                    <React.Fragment key={p.id}>
                      <tr>
                        <td>
                          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>
                            {p.code}
                          </div>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginTop: '2px' }}>{p.name}</div>
                          {(() => {
                            const savingsCalc = industrialStore.calculateProjectSavings(p);
                            if (!savingsCalc.isCostSavingApplied) return null;
                            return (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '3px', color: '#047857', fontSize: '10.5px', fontWeight: 600, background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(5, 150, 105, 0.2)' }}>
                                <Trophy size={10} color="#059669" />
                                <span>₹{savingsCalc.savingsAchieved.toLocaleString('en-IN')} Settled Savings (Gainshared)</span>
                              </div>
                            );
                          })()}

                          {/* Budgeting Mode Badge & Stage Breakdown Toggle */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '4px', background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                              {p.budgetingMode || 'Stage-Wise'}
                            </span>
                            {p.stages && p.stages.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedStageProject(prev => prev?.id === p.id ? null : p)}
                                style={{
                                  background: 'transparent',
                                  border: 'none',
                                  color: '#0369a1',
                                  cursor: 'pointer',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  padding: 0
                                }}
                              >
                                <span>{selectedStageProject?.id === p.id ? 'Hide Stage Breakdown' : `View ${p.stages.length} Stages`}</span>
                                <ChevronDown size={11} style={{ transform: selectedStageProject?.id === p.id ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
                              </button>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="status-pill pending" style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', borderColor: 'rgba(2, 132, 199, 0.2)' }}>
                            {p.vertical}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          ₹{(p.budgetApproved / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--text-primary)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                          ₹{(p.actualCost / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--color-amber)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                          ₹{(p.committedCost / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                          ₹{(p.forecastCost / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: availableBudget < 0 ? 'var(--color-red)' : 'var(--color-emerald)', fontVariantNumeric: 'tabular-nums' }}>
                          ₹{(availableBudget / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: isOver ? 'var(--color-red)' : utilization > 75 ? 'var(--color-amber)' : 'var(--color-emerald)', fontSize: '12.5px' }}>
                            {utilization}%
                          </div>
                          <div className="progress-track" style={{ height: '5px', width: '70px', margin: '4px auto 0' }}>
                            <div
                              className={`progress-fill ${isOver ? 'red' : utilization > 75 ? 'amber' : 'green'}`}
                              style={{ width: `${Math.min(utilization, 100)}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Flat Stage-by-Stage Cost Panel (separated from main table for accessibility & clarity) */}
          {selectedStageProject && selectedStageProject.stages && selectedStageProject.stages.length > 0 && (
            <div style={{
              marginTop: '16px',
              background: 'var(--bg-canvas)',
              borderRadius: '12px',
              border: '1px solid var(--border-subtle)',
              padding: '16px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Layers size={14} color="var(--color-brand-cyan)" />
                  <span>Stage Budget Breakdown — {selectedStageProject.code} ({selectedStageProject.name})</span>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ fontSize: '12px', padding: '4px 10px' }}
                  onClick={() => setSelectedStageProject(null)}
                >
                  Close Breakdown
                </button>
              </div>
              <div className="table-container" tabIndex={0}>
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>Stage</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Budget</th>
                      <th style={{ textAlign: 'right' }}>Spent</th>
                      <th style={{ textAlign: 'right' }}>Open POs</th>
                      <th style={{ textAlign: 'right' }}>Total Used</th>
                      <th style={{ textAlign: 'right' }}>Remaining</th>
                      <th style={{ textAlign: 'center' }}>Health</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStageProject.stages.map((st, idx) => {
                      const stBudget = st.budgetAllocated || 0;
                      const stActual = st.actualCost || 0;
                      const stCommitted = st.committedCost || 0;
                      const stTotal = stActual + stCommitted;
                      const stHeadroom = stBudget - stTotal;
                      const stOver = stBudget > 0 && stTotal > stBudget;
                      const stUtil = stBudget > 0 ? Math.round((stTotal / stBudget) * 100) : 0;

                      return (
                        <tr key={st.id || idx}>
                          <td style={{ fontWeight: 600 }}>Stage 0{idx + 1}: {st.title}</td>
                          <td>
                            <span style={{
                              fontSize: '11px',
                              padding: '2px 7px',
                              borderRadius: '4px',
                              fontWeight: 700,
                              background: st.status === 'Completed' ? '#dcfce7' : st.status === 'In Progress' ? '#fef3c7' : '#f1f5f9',
                              color: st.status === 'Completed' ? '#166534' : st.status === 'In Progress' ? '#92400e' : '#64748b'
                            }}>
                              {st.status}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>₹{(stBudget / 100000).toFixed(2)}L</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>₹{(stActual / 100000).toFixed(2)}L</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--color-amber)' }}>₹{(stCommitted / 100000).toFixed(2)}L</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>₹{(stTotal / 100000).toFixed(2)}L</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: stOver ? 'var(--color-red)' : 'var(--color-emerald)' }}>
                            {stHeadroom >= 0 ? `+₹${(stHeadroom / 100000).toFixed(2)}L` : `-₹${(Math.abs(stHeadroom) / 100000).toFixed(2)}L`}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: '4px',
                              background: stOver ? '#fee2e2' : stUtil > 80 ? '#fef3c7' : '#dcfce7',
                              color: stOver ? '#dc2626' : stUtil > 80 ? '#d97706' : '#166534'
                            }}>
                              {stOver ? `Over (${stUtil}%)` : `${stUtil}% On Track`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View 2: Customer Invoices & Receivables */}
      {activeTab === 'invoices' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '18px' }}>
            <div>
              <h2 className="card-title">Customer Billing & Receivables Aging</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Track milestones invoiced, payment dues, and overdue collection follow-ups.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={exportInvoicesCSV}>
                <Download size={14} />
                <span>Export CSV</span>
              </button>
              <button className="btn-lime" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={() => setIsNewInvoiceOpen(true)}>
                <Plus size={14} />
                <span>Issue Milestone Invoice</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Filter:</span>
              <button
                type="button"
                className={`apple-filter-pill ${invoiceFilter === 'all' ? 'active' : ''}`}
                onClick={() => setInvoiceFilter('all')}
              >
                All Invoices ({invoices.length})
              </button>
              <button
                type="button"
                className={`apple-filter-pill ${invoiceFilter === 'overdue' ? 'active' : ''}`}
                onClick={() => setInvoiceFilter('overdue')}
              >
                Overdue ({invoices.filter(i => i.status === 'Overdue').length})
              </button>
              <button
                type="button"
                className={`apple-filter-pill ${invoiceFilter === 'sent' ? 'active' : ''}`}
                onClick={() => setInvoiceFilter('sent')}
              >
                Pending ({invoices.filter(i => i.status === 'Sent').length})
              </button>
              <button
                type="button"
                className={`apple-filter-pill ${invoiceFilter === 'paid' ? 'active' : ''}`}
                onClick={() => setInvoiceFilter('paid')}
              >
                Settled Paid ({invoices.filter(i => i.status === 'Paid').length})
              </button>
            </div>

            <div className="apple-segmented-group">
              <button
                type="button"
                className={`apple-segmented-btn ${invoiceViewMode === 'ledger' ? 'active' : ''}`}
                onClick={() => setInvoiceViewMode('ledger')}
              >
                Ledger Table
              </button>
              <button
                type="button"
                className={`apple-segmented-btn ${invoiceViewMode === 'calendar' ? 'active' : ''}`}
                onClick={() => setInvoiceViewMode('calendar')}
              >
                <Calendar size={12} style={{ marginRight: '5px', verticalAlign: '-1px' }} />
                Due Calendar
              </button>
            </div>
          </div>

          {invoiceViewMode === 'calendar' ? (
            <CrmCalendarView
              title="Receivables Due Date Calendar"
              subtitle="Track upcoming and overdue customer milestone invoice due dates"
              events={invoices.map((inv): CrmCalendarEvent => ({
                id: `inv-due-${inv.id}`,
                date: inv.dueDate,
                title: `${inv.invoiceNumber} — ${inv.customerName}`,
                subtitle: inv.milestoneTitle,
                category: 'invoice',
                statusLabel: inv.status,
                valueLabel: `₹${(inv.totalAmount / 100000).toFixed(2)}L`,
                urgency: inv.status === 'Paid' ? 'done' : inv.status === 'Overdue' ? 'overdue' : undefined,
                payload: inv
              }))}
              allowedCategories={['invoice']}
              onSelectEvent={(ev) => {
                if (ev.payload) {
                  setSelectedInvoiceForPrint(ev.payload);
                  setIsPrintInvoiceOpen(true);
                }
              }}
            />
          ) : (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Invoice No & Project</th>
                  <th>Customer</th>
                  <th>Milestone Stage</th>
                  <th style={{ textAlign: 'right' }}>Total (GST incl.)</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.filter(inv => {
                  if (invoiceFilter === 'overdue') return inv.status === 'Overdue';
                  if (invoiceFilter === 'sent') return inv.status === 'Sent' || inv.status === 'Partially Paid';
                  if (invoiceFilter === 'paid') return inv.status === 'Paid';
                  return true;
                }).map(inv => (
                  <tr key={inv.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: '12.5px', color: 'var(--color-emerald)' }}>
                          {inv.invoiceNumber}
                        </span>
                        <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '9999px', background: inv.invoiceType === 'Proforma Invoice' ? '#fef3c7' : '#f1f5f9', color: inv.invoiceType === 'Proforma Invoice' ? '#92400e' : '#334155', fontWeight: 700 }}>
                          {inv.invoiceType || 'Tax Invoice'}
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                        {inv.projectCode} {inv.poNumber ? `· PO ${inv.poNumber}` : ''}
                      </div>
                      {inv.irn ? (
                        <div style={{ fontSize: '10.5px', color: '#16a34a', marginTop: '3px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <span>✓ IRN Registered</span>
                          {inv.ewbNumber && <span>• 🚛 EWB</span>}
                        </div>
                      ) : (
                        <div style={{ fontSize: '10px', color: '#d97706', marginTop: '3px', fontWeight: 600 }}>
                          ⚡ Pending E-Invoice
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{inv.customerName}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>{inv.milestoneTitle}</div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text-primary)' }}>₹{(inv.totalAmount / 100000).toFixed(2)} Lakh</div>
                      {inv.balanceDue > 0 && (
                        <div style={{ fontSize: '11px', color: 'var(--color-red)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                          Due: ₹{(inv.balanceDue / 100000).toFixed(2)}L
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '12px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                      {inv.dueDate}
                    </td>
                    <td>
                      <span className={`status-pill ${
                        inv.status === 'Paid' ? 'completed' :
                        inv.status === 'Overdue' ? 'alert' : 'pending'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                        <button
                          className="btn-secondary"
                          style={{ padding: '5px 8px', fontSize: '11px' }}
                          title={inv.irn ? 'View Registered E-Invoice & E-Way Bill' : 'Generate Statutory E-Invoice & E-Way Bill'}
                          onClick={() => {
                            if (onNavigateToTab) onNavigateToTab({ tab: 'einvoice', invoiceId: inv.id });
                          }}
                        >
                          <Truck size={12} />
                          <span>{inv.irn ? 'E-Inv ✓' : 'Gen E-Inv'}</span>
                        </button>
                        <button
                          className="btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '11.5px' }}
                          title="Print Official GST Tax Invoice with IRN & QR"
                          onClick={() => {
                            setSelectedInvoiceForPrint(inv);
                            setIsPrintInvoiceOpen(true);
                          }}
                        >
                          <Printer size={12} />
                          <span>PDF</span>
                        </button>
                        {inv.invoiceType === 'Proforma Invoice' && (
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '5px 8px', fontSize: '11px' }}
                            title="Convert Proforma Invoice into Official Tax Invoice"
                            onClick={() => {
                              const res = industrialStore.convertProformaToTaxInvoice(inv.id);
                              setInvoices(industrialStore.getInvoices());
                              setFinanceToast(res.message);
                            }}
                          >
                            PI → Tax
                          </button>
                        )}
                        {inv.status !== 'Paid' ? (
                          <button
                            className="btn-lime"
                            style={{ padding: '5px 10px', fontSize: '11.5px' }}
                            onClick={() => handleRecordPayment(inv)}
                          >
                            <Receipt size={12} />
                            <span>Collect / Settle</span>
                          </button>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--color-emerald)', fontSize: '11.5px', fontWeight: 600 }}>
                            <CheckCircle size={13} />
                            <span>Paid</span>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </div>
      )}

      {/* View 2B: Vendor IPR Bills & Payable Settlements (#17e, #19, #20) */}
      {activeTab === 'vendor-iprs' && (
        <UnifiedIprQueuePanel
          mode="finance"
          onUpdated={() => {
            setProjects(industrialStore.getProjects());
            setInvoices(industrialStore.getInvoices());
          }}
        />
      )}

      {/* View 3: 3-Way Matching for Supplier Invoices (FR-023) */}
      {activeTab === '3-way-match' && (
        <div className="bento-card col-12" style={{ padding: '22px' }}>
          <div className="card-header-row" style={{ marginBottom: '20px' }}>
            <div>
              <h2 className="card-title">Check Supplier Bills Before Paying</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                Automatically matches 3 items: what we ordered (PO), what arrived at the warehouse (GRN), and what the supplier billed.
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {threeWayMatches.map(record => {
              const isDiscrepant = record.status === 'Discrepancy Flagged';
              const isSettled = record.status === 'Payment Settled';

              return (
                <div
                  key={record.id}
                  className="bento-card"
                  style={{
                    background: isDiscrepant ? 'rgba(239, 68, 68, 0.02)' : 'var(--bg-card)',
                    border: `1.5px solid ${isDiscrepant ? 'rgba(239, 68, 68, 0.25)' : 'var(--border-subtle)'}`,
                    borderRadius: '18px',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px'
                  }}
                >
                  {/* Top Bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <strong style={{ fontSize: '15px', color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{record.supplierName}</strong>
                        <span className={`status-pill ${isDiscrepant ? 'alert' : isSettled ? 'info' : 'completed'}`}>
                          {record.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                        Item: <strong style={{ color: 'var(--color-slate-900)' }}>{record.itemName}</strong>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Total Billed Value</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', marginTop: '2px' }}>
                        ₹{(record.totalBilledAmount / 100000).toFixed(2)} Lakh
                      </div>
                    </div>
                  </div>

                  {/* 3-Way Comparison Pillars */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                    {/* Pillar 1: Purchase Order */}
                    <div style={{ background: 'var(--bg-canvas)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
                        1. Purchase Order (Agreed)
                      </div>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--color-emerald)', marginTop: '4px', fontSize: '12.5px' }}>
                        {record.poNumber}
                      </div>
                      <div style={{ fontSize: '12.5px', marginTop: '6px', color: 'var(--text-primary)' }}>
                        Ordered: <strong>{record.poQty} MT</strong>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                        Agreed Rate: ₹{record.poRate.toLocaleString('en-IN')}/MT
                      </div>
                    </div>

                    {/* Pillar 2: GRN Store Receipt */}
                    <div style={{
                      background: isDiscrepant ? 'rgba(239, 68, 68, 0.05)' : 'rgba(5, 150, 105, 0.05)',
                      padding: '14px',
                      borderRadius: '12px',
                      border: `1px solid ${isDiscrepant ? 'rgba(239, 68, 68, 0.2)' : 'rgba(5, 150, 105, 0.2)'}`
                    }}>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: isDiscrepant ? 'var(--color-red)' : 'var(--color-emerald)', letterSpacing: '0.04em' }}>
                        2. Goods Receipt Note (Actual)
                      </div>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginTop: '4px', fontSize: '12.5px' }}>
                        {record.grnNumber}
                      </div>
                      <div style={{ fontSize: '12.5px', marginTop: '6px', color: 'var(--text-primary)' }}>
                        Accepted: <strong style={{ color: 'var(--color-emerald)' }}>{record.grnAcceptedQty} MT</strong>
                      </div>
                      <div style={{ fontSize: '11.5px', color: record.grnRejectedQty > 0 ? 'var(--color-red)' : 'var(--text-tertiary)', marginTop: '2px', fontWeight: record.grnRejectedQty > 0 ? 600 : 400 }}>
                        Rejected: {record.grnRejectedQty} MT {record.grnRejectedQty > 0 ? '(Surface defect)' : ''}
                      </div>
                    </div>

                    {/* Pillar 3: Supplier Tax Invoice */}
                    <div style={{ background: 'var(--bg-canvas)', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', fontWeight: 600, color: 'var(--text-tertiary)', letterSpacing: '0.04em' }}>
                        3. Vendor Tax Invoice
                      </div>
                      <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--color-emerald)', marginTop: '4px', fontSize: '12.5px' }}>
                        {record.supplierInvoiceNumber}
                      </div>
                      <div style={{ fontSize: '12.5px', marginTop: '6px', color: 'var(--text-primary)' }}>
                        Billed Qty: <strong style={{ color: record.varianceQty > 0 ? 'var(--color-red)' : 'var(--text-primary)' }}>{record.invoiceBilledQty} MT</strong>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                        Billed Rate: ₹{record.invoiceBilledRate.toLocaleString('en-IN')}/MT
                      </div>
                    </div>
                  </div>

                  {/* Discrepancy Note or Payment Stamp */}
                  {record.discrepancyReason && (
                    <div className="explain-banner alert" style={{ margin: 0 }}>
                      <AlertTriangle size={16} />
                      <span style={{ fontSize: '12px' }}>{record.discrepancyReason}</span>
                    </div>
                  )}

                  {record.paymentRef && (
                    <div className="explain-banner success" style={{ margin: 0 }}>
                      <CheckCircle size={16} />
                      <span style={{ fontSize: '12px' }}>Disbursed via Electronic Bank Transfer. Ref: <strong style={{ fontFamily: 'var(--font-mono)' }}>{record.paymentRef}</strong></span>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', paddingTop: '4px' }}>
                    {isDiscrepant && (
                      <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '12.5px' }} onClick={() => handleApplyCreditNote(record.id)}>
                        <Scale size={14} />
                        <span>Apply Vendor Credit Note for {record.varianceQty} MT</span>
                      </button>
                    )}

                    {!isSettled && (
                      <button
                        className={isDiscrepant ? "btn-secondary" : "btn-lime"}
                        disabled={isDiscrepant}
                        style={{ opacity: isDiscrepant ? 0.6 : 1, padding: '8px 14px', fontSize: '12.5px' }}
                        onClick={() => handleApproveMatch(record.id)}
                      >
                        <ShieldCheck size={14} />
                        <span>{isDiscrepant ? "Payment Blocked (Discrepancy)" : "Approve Electronic RTGS Settlement"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* View 4: Cost-Saving Incentives Ledger (USP) */}
      {activeTab === 'incentives' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Executive Directorial Policy Banner */}
          <div style={{
            background: '#ffffff',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 24px',
            border: '1px solid rgba(5, 150, 105, 0.2)',
            boxShadow: 'var(--shadow-xs)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '12px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Trophy size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.01em' }}>
                    Project Cost-Saving Gainsharing Ledger (USP Engine)
                  </h2>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Director-authorized gainsharing protocol rewarding site and plant execution teams for completing work below authorized expense limits.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="btn-secondary" style={{ padding: '7px 14px', fontSize: '12px' }} onClick={exportIncentivesCSV}>
                  <Download size={13} />
                  <span>Export Incentive Ledger (CSV)</span>
                </button>
              </div>
            </div>

            {/* Benchmark Showcase Story Box */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid rgba(15, 23, 42, 0.06)',
              borderRadius: 'var(--radius-md)',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Sparkles size={16} color="#d97706" />
                <span style={{ fontSize: '12.5px', color: 'var(--text-main)', lineHeight: '1.4' }}>
                  <strong>Live Benchmark Illustration:</strong> Customer PO = <strong>₹10.00 Lakh</strong> (100% Paid) • Director Expense Limit = <strong>₹8.00 Lakh</strong> • Incurred Expense = <strong>₹7.50 Lakh</strong> • Open Liabilities = <strong>₹0.00</strong> → <strong>₹50,000 Cost Saved</strong>.<br />
                  Execution Team receives <strong>₹10,000 (20%)</strong> incentive bonus; Ligent Machines permanently captures <strong>₹40,000 (80%)</strong> margin expansion after passing all 4 statutory settlement gates.
                </span>
              </div>
              <button
                className="btn-lime"
                disabled={projects.length === 0}
                style={{ padding: '6px 14px', fontSize: '12px', borderRadius: '9999px', whiteSpace: 'nowrap', opacity: projects.length === 0 ? 0.55 : 1 }}
                onClick={() => {
                  const benchmarkProj = projects.find(p => p.code === 'LGT-REP-2026-042') || projects[0];
                  if (benchmarkProj) setSelectedProjectForDetail(benchmarkProj);
                }}
              >
                <span>{projects.length === 0 ? 'Benchmark Ready (Add First Project)' : 'Inspect Benchmark Project'}</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Ledger Table */}
          <div className="bento-card col-12" style={{ padding: '22px' }}>
            <div className="table-container">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th>Project Code & Name</th>
                    <th style={{ textAlign: 'right' }}>Customer PO</th>
                    <th style={{ textAlign: 'right' }}>Director Limit</th>
                    <th style={{ textAlign: 'right' }}>Actual Incurred</th>
                    <th style={{ textAlign: 'right' }}>Cost Savings</th>
                    <th style={{ textAlign: 'center' }}>Incentive %</th>
                    <th style={{ textAlign: 'right' }}>Team Award</th>
                    <th style={{ textAlign: 'right' }}>Company Retained</th>
                    <th>Status</th>
                    <th>Approval & Voucher</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {incentiveRecords.map(rec => {
                    const statusClass = rec.status === 'Disbursed' ? 'completed' : rec.status === 'Director Approved' ? 'info' : 'pending';
                    return (
                      <tr key={rec.id}>
                        <td>
                          <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                            {rec.projectCode}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {rec.projectName}
                          </div>
                        </td>
                        <td className="cell-amount">
                          ₹{(rec.poValue / 100000).toFixed(2)}L
                        </td>
                        <td className="cell-amount">
                          <strong style={{ color: 'var(--text-main)' }}>₹{(rec.expenseLimit / 100000).toFixed(2)}L</strong>
                        </td>
                        <td className="cell-amount">
                          ₹{(rec.actualCost / 100000).toFixed(2)}L
                        </td>
                        <td className="cell-amount">
                          <strong style={{ color: '#059669' }}>+₹{rec.savingsAchieved.toLocaleString('en-IN')}</strong>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {rec.incentivePercentage}%
                        </td>
                        <td className="cell-amount">
                          <strong style={{ color: '#047857' }}>₹{rec.incentiveAmount.toLocaleString('en-IN')}</strong>
                        </td>
                        <td className="cell-amount">
                          <strong style={{ color: '#0284c7' }}>+₹{rec.retainedCompanyGain.toLocaleString('en-IN')}</strong>
                        </td>
                        <td>
                          <span className={`status-pill ${statusClass}`}>
                            {rec.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-main)', fontWeight: 500 }}>
                            {rec.disbursementVoucher || rec.approvedBy || 'Pending Director Sign-off'}
                          </div>
                          {rec.approvalDate && (
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                              Approved: {rec.approvalDate}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className="btn-lime"
                            style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                            onClick={() => {
                              const proj = projects.find(p => p.code === rec.projectCode);
                              if (proj) setSelectedProjectForDetail(proj);
                            }}
                          >
                            <span>Inspect 360°</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Proforma / Tax / Final Customer Invoice Builder Modal (#20a-c) */}
      <CustomerInvoiceBuilderModal
        open={isNewInvoiceOpen}
        initialProjectCode={selectedProjCode}
        onClose={() => setIsNewInvoiceOpen(false)}
        onCreated={(inv) => {
          setInvoices(industrialStore.getInvoices());
          setFinanceToast(`✓ ${inv.invoiceType || 'Invoice'} ${inv.invoiceNumber} issued for ₹${inv.totalAmount.toLocaleString('en-IN')}.`);
        }}
      />

      {/* Customer Payment Collection Modal (Partial & 100% Reconciliation) */}
      <CustomerPaymentModal
        invoice={paymentModalInvoice}
        onClose={() => setPaymentModalInvoice(null)}
        onRecorded={(msg) => {
          setInvoices(industrialStore.getInvoices());
          setFinanceToast(msg);
        }}
      />

      {/* Official Printable GST Tax Invoice Modal */}
      <PrintInvoiceModal
        invoice={selectedInvoiceForPrint}
        isOpen={isPrintInvoiceOpen}
        onClose={() => setIsPrintInvoiceOpen(false)}
      />

      {/* 360° Project Detail Modal */}
      {selectedProjectForDetail && (
        <ProjectDetailModal
          project={selectedProjectForDetail}
          onClose={() => setSelectedProjectForDetail(null)}
          onNavigateToTab={onNavigateToTab}
        />
      )}
    </div>
  );
};
