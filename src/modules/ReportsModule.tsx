// Ligent Machines — Universal Reports & Operations Audit Center
// Apple-Inspired Design: Porcelain Cards, Optical Hierarchy, Glassmorphic Modals, Zero-Jargon Simplicity
// Features 9 comprehensive operational reports, multi-vertical filtering, CSV export, print layout, and bi-directional deep linkages

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  Copy,
  Check,
  Search,
  Filter,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Building2,
  Boxes,
  Briefcase,
  CreditCard,
  FileText,
  ArrowRight,
  Eye,
  X,
  Sparkles,
  Layers,
  Calendar,
  ChevronDown,
  Percent,
  RefreshCw,
  Info,
  DollarSign,
  Package,
  Award,
  ChevronRight,
  ShieldCheck,
  Table2
} from 'lucide-react';
import { industrialStore } from '../services/store';
import { filterApprovalsForRole, getRolePolicy } from '../services/rbac';
import { isStatutoryTaxInvoice } from '../utils/documentFormatting';
import { downloadCsvFile, downloadXlsxFile, ExportCellValue } from '../utils/exportUtils';
import { AuditLogViewer } from '../components/AuditLogViewer';
import { NativeModalDialog } from '../components/project-detail/NativeModalDialog';
import {
  BusinessScope,
  BusinessVertical,
  Project,
  Quotation,
  Lead,
  CustomerInvoice,
  PurchaseOrder,
  InventoryItem,
  ApprovalRequest,
  CostSavingIncentiveRecord,
  ProjectExpense,
  NavigationIntent
} from '../types';
import { NavTab } from '../components/Sidebar';

export type ReportCategory = 
  | 'overview'
  | 'commercial'
  | 'projects'
  | 'financials'
  | 'receivables'
  | 'procurement'
  | 'inventory'
  | 'approvals'
  | 'incentives'
  | 'audit';

export type ReportTimeframe = 'all' | 'fy26' | 'q3' | '90d' | '30d';

interface ReportsModuleProps {
  onNavigateToTab: (tab: NavTab | NavigationIntent) => void;
  initialCategory?: ReportCategory;
}

export const ReportsModule: React.FC<ReportsModuleProps> = ({
  onNavigateToTab,
  initialCategory = 'overview'
}) => {
  const [currentRole, setCurrentRole] = useState(industrialStore.getCurrentRole());
  const policy = getRolePolicy(currentRole);
  const allowedCategories = policy.allowedReportCategories;
  const [activeCategory, setActiveCategory] = useState<ReportCategory>(() =>
    allowedCategories.includes(initialCategory)
      ? initialCategory
      : ((allowedCategories[0] as ReportCategory) || 'overview')
  );
  const [selectedScope, setSelectedScope] = useState<BusinessScope>(industrialStore.getBusinessScope());
  const [timeframe, setTimeframe] = useState<ReportTimeframe>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);
  const [inspectItem, setInspectItem] = useState<{
    type: string;
    title: string;
    data: any;
    mathExplanation?: string;
    targetIntent?: NavTab | NavigationIntent;
    targetTabLabel?: string;
  } | null>(null);

  // Sync with store updates & enforce role report scope
  const [storeTick, setStoreTick] = useState(0);
  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      const nextRole = industrialStore.getCurrentRole();
      const nextAllowed = getRolePolicy(nextRole).allowedReportCategories;
      setCurrentRole(nextRole);
      setSelectedScope(industrialStore.getBusinessScope());
      setActiveCategory(prev =>
        nextAllowed.includes(prev) ? prev : ((nextAllowed[0] as ReportCategory) || 'overview')
      );
      setStoreTick(t => t + 1);
    });
    return unsub;
  }, []);

  const canViewFinancialMargins = policy.capabilities.canViewFinancialMargins;
  const businessUnits = industrialStore.getBusinessUnits();

  // Primary Datasets (live & role-scoped)
  const projects = useMemo(() => industrialStore.getProjects(selectedScope), [selectedScope, storeTick]);
  const quotations = useMemo(() => industrialStore.getQuotations(selectedScope), [selectedScope, storeTick]);
  const invoices = useMemo(() => industrialStore.getInvoices(selectedScope), [selectedScope, storeTick]);
  const statutoryInvoices = useMemo(() => invoices.filter(isStatutoryTaxInvoice), [invoices]);
  const purchaseOrders = useMemo(() => industrialStore.getPurchaseOrders(selectedScope), [selectedScope, storeTick]);
  const inventory = useMemo(() => industrialStore.getInventory(selectedScope), [selectedScope, storeTick]);
  const approvals = useMemo(
    () => filterApprovalsForRole(industrialStore.getApprovals(selectedScope), currentRole),
    [selectedScope, currentRole, storeTick]
  );
  const incentives = useMemo(() => industrialStore.getCostSavingIncentiveRecords(selectedScope), [selectedScope, storeTick]);
  const siteExpenses = useMemo(() => industrialStore.getProjectExpenses(selectedScope), [selectedScope, storeTick]);

  const nowDate = useMemo(() => new Date(), [storeTick]);
  const activeFyStartYear = nowDate.getMonth() >= 3 ? nowDate.getFullYear() : nowDate.getFullYear() - 1;
  const activeFyLabel = `FY ${activeFyStartYear}-${String(activeFyStartYear + 1).slice(-2)}`;
  const activeQuarterNumber = Math.floor(nowDate.getMonth() / 3) + 1;

  // Date filtering helper
  const isDateInTimeframe = (dateStr?: string) => {
    if (!dateStr || timeframe === 'all') return true;
    try {
      const itemDate = new Date(dateStr).getTime();
      if (Number.isNaN(itemDate)) return true;
      const now = new Date();
      const daysDiff = (now.getTime() - itemDate) / (1000 * 3600 * 24);

      if (timeframe === '30d') return daysDiff <= 30 && daysDiff >= -2;
      if (timeframe === '90d') return daysDiff <= 90 && daysDiff >= -2;
      if (timeframe === 'q3') {
        const d = new Date(dateStr);
        return (
          d.getFullYear() === now.getFullYear() &&
          Math.floor(d.getMonth() / 3) === Math.floor(now.getMonth() / 3)
        );
      }
      if (timeframe === 'fy26') {
        const d = new Date(dateStr);
        const y = d.getFullYear();
        const m = d.getMonth();
        return (y === activeFyStartYear && m >= 3) || (y === activeFyStartYear + 1 && m <= 2);
      }
      return true;
    } catch {
      return true;
    }
  };

  // Unified filtered datasets (timeframe + searchQuery) driving Overview, KPIs, Insights, Tables & Exports
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredQuotations = useMemo(
    () =>
      quotations.filter(q => {
        if (!isDateInTimeframe(q.date)) return false;
        if (!normalizedQuery) return true;
        return (
          q.quotationNumber.toLowerCase().includes(normalizedQuery) ||
          q.customerName.toLowerCase().includes(normalizedQuery) ||
          q.vertical.toLowerCase().includes(normalizedQuery) ||
          (q.contactPerson && q.contactPerson.toLowerCase().includes(normalizedQuery))
        );
      }),
    [quotations, timeframe, normalizedQuery]
  );

  const filteredProjects = useMemo(
    () =>
      projects.filter(p => {
        if (!isDateInTimeframe(p.startDate)) return false;
        if (!normalizedQuery) return true;
        return (
          p.code.toLowerCase().includes(normalizedQuery) ||
          p.name.toLowerCase().includes(normalizedQuery) ||
          p.customerName.toLowerCase().includes(normalizedQuery) ||
          p.vertical.toLowerCase().includes(normalizedQuery)
        );
      }),
    [projects, timeframe, normalizedQuery]
  );

  const filteredInvoices = useMemo(
    () =>
      statutoryInvoices.filter(inv => {
        if (!isDateInTimeframe(inv.issueDate)) return false;
        if (!normalizedQuery) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(normalizedQuery) ||
          inv.customerName.toLowerCase().includes(normalizedQuery) ||
          inv.projectCode.toLowerCase().includes(normalizedQuery) ||
          inv.milestoneTitle.toLowerCase().includes(normalizedQuery) ||
          (inv.vertical && inv.vertical.toLowerCase().includes(normalizedQuery))
        );
      }),
    [statutoryInvoices, timeframe, normalizedQuery]
  );

  const filteredPOs = useMemo(
    () =>
      purchaseOrders.filter(po => {
        if (!isDateInTimeframe(po.issueDate)) return false;
        if (!normalizedQuery) return true;
        return (
          po.poNumber.toLowerCase().includes(normalizedQuery) ||
          po.supplierName.toLowerCase().includes(normalizedQuery) ||
          po.projectCode.toLowerCase().includes(normalizedQuery) ||
          (po.vertical && po.vertical.toLowerCase().includes(normalizedQuery))
        );
      }),
    [purchaseOrders, timeframe, normalizedQuery]
  );

  const filteredExpenses = useMemo(
    () =>
      siteExpenses.filter(exp => {
        if (!isDateInTimeframe(exp.date)) return false;
        if (!normalizedQuery) return true;
        return (
          exp.projectCode.toLowerCase().includes(normalizedQuery) ||
          exp.expenseNumber.toLowerCase().includes(normalizedQuery) ||
          exp.vendorName.toLowerCase().includes(normalizedQuery) ||
          exp.billNumber.toLowerCase().includes(normalizedQuery) ||
          exp.category.toLowerCase().includes(normalizedQuery) ||
          (exp.stageTitle && exp.stageTitle.toLowerCase().includes(normalizedQuery)) ||
          (exp.vertical && exp.vertical.toLowerCase().includes(normalizedQuery))
        );
      }),
    [siteExpenses, timeframe, normalizedQuery]
  );

  const filteredInventory = useMemo(
    () =>
      inventory.filter(item => {
        if (!normalizedQuery) return true;
        return (
          item.code.toLowerCase().includes(normalizedQuery) ||
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery) ||
          item.warehouseLocation.toLowerCase().includes(normalizedQuery)
        );
      }),
    [inventory, normalizedQuery]
  );

  const filteredApprovals = useMemo(
    () =>
      approvals.filter(appr => {
        if (!isDateInTimeframe(appr.timestamp)) return false;
        if (!normalizedQuery) return true;
        return (
          appr.id.toLowerCase().includes(normalizedQuery) ||
          appr.type.toLowerCase().includes(normalizedQuery) ||
          appr.title.toLowerCase().includes(normalizedQuery) ||
          appr.requester.toLowerCase().includes(normalizedQuery) ||
          appr.department.toLowerCase().includes(normalizedQuery) ||
          (appr.projectCode && appr.projectCode.toLowerCase().includes(normalizedQuery))
        );
      }),
    [approvals, timeframe, normalizedQuery]
  );

  const filteredIncentives = useMemo(
    () =>
      incentives.filter(inc => {
        if (!isDateInTimeframe(inc.approvalDate || inc.claimDate)) return false;
        if (!normalizedQuery) return true;
        return (
          inc.projectCode.toLowerCase().includes(normalizedQuery) ||
          inc.projectName.toLowerCase().includes(normalizedQuery) ||
          inc.poNumber.toLowerCase().includes(normalizedQuery) ||
          inc.vertical.toLowerCase().includes(normalizedQuery)
        );
      }),
    [incentives, timeframe, normalizedQuery]
  );

  const filteredBusinessUnits = useMemo(
    () =>
      businessUnits.filter(unit => {
        if (selectedScope !== 'ALL' && unit.name !== selectedScope) return false;
        if (!normalizedQuery) return true;
        const unitMatch =
          unit.name.toLowerCase().includes(normalizedQuery) ||
          unit.code.toLowerCase().includes(normalizedQuery) ||
          unit.headOfBusiness.toLowerCase().includes(normalizedQuery);
        if (unitMatch) return true;
        return (
          filteredProjects.some(p => p.vertical === unit.name) ||
          filteredQuotations.some(q => q.vertical === unit.name) ||
          filteredInvoices.some(i => i.vertical === unit.name) ||
          filteredPOs.some(po => po.vertical === unit.name) ||
          filteredExpenses.some(e => e.vertical === unit.name)
        );
      }),
    [businessUnits, selectedScope, normalizedQuery, filteredProjects, filteredQuotations, filteredInvoices, filteredPOs, filteredExpenses]
  );

  /* =========================================================================
     EXECUTIVE SUMMARY METRICS
     ========================================================================= */
  const metrics = useMemo(() => {
    // 1. Invoiced & Cash (exclude Proforma & Converted drafts from realized revenue & receivables)
    const totalInvoiced = filteredInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const totalCollected = filteredInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
    const totalOutstanding = filteredInvoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
    const overdueInvoices = filteredInvoices.filter(inv => inv.status === 'Overdue');
    const totalOverdueAmount = overdueInvoices.reduce((sum, inv) => sum + inv.balanceDue, 0);
    const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

    // 2. Sales Pipeline
    const currentQuotes = filteredQuotations.filter(q => q.isCurrent);
    const totalPipelineValue = currentQuotes.reduce((sum, q) => sum + q.totalAmount, 0);
    const wonQuotes = currentQuotes.filter(q => q.status === 'Accepted');
    const winRate = currentQuotes.length > 0 ? (wonQuotes.length / currentQuotes.length) * 100 : 0;

    // 3. Projects Execution
    const activeProjects = filteredProjects.filter(p => p.status === 'Active' || p.status === 'At Risk');
    const totalApprovedBudget = activeProjects.reduce((sum, p) => sum + p.budgetApproved, 0);
    const totalActualCost = activeProjects.reduce((sum, p) => sum + p.actualCost, 0);
    const totalCommittedCost = activeProjects.reduce((sum, p) => sum + p.committedCost, 0);
    const totalIncurredAndCommitted = totalActualCost + totalCommittedCost;
    const avgProgress = activeProjects.length > 0 
      ? Math.round(activeProjects.reduce((sum, p) => sum + p.progressPercent, 0) / activeProjects.length) 
      : 0;

    // 4. Warehouse Valuation
    const totalStockValuation = filteredInventory.reduce((sum, item) => sum + (item.onHand * item.unitCost), 0);
    const lowStockCount = filteredInventory.filter(i => i.available <= i.minThreshold).length;

    // 5. Governance & Approvals
    const pendingApprovalsCount = filteredApprovals.filter(a => a.status === 'Pending').length;

    // 6. Cost Savings
    const totalSavings = filteredIncentives.reduce((sum, inc) => sum + inc.savingsAchieved, 0);
    const totalRetained = filteredIncentives.reduce((sum, inc) => sum + inc.retainedCompanyGain, 0);

    return {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      totalOverdueAmount,
      overdueCount: overdueInvoices.length,
      collectionRate,
      totalPipelineValue,
      openQuotesCount: currentQuotes.length,
      winRate,
      activeProjectsCount: activeProjects.length,
      totalApprovedBudget,
      totalIncurredAndCommitted,
      avgProgress,
      totalStockValuation,
      lowStockCount,
      pendingApprovalsCount,
      totalSavings,
      totalRetained
    };
  }, [filteredInvoices, filteredQuotations, filteredProjects, filteredInventory, filteredApprovals, filteredIncentives]);

  /* =========================================================================
     SMART NARRATIVE INSIGHTS
     ========================================================================= */
  const smartInsights = useMemo(() => {
    const lines: { text: string; tag: 'success' | 'warning' | 'info'; icon: any }[] = [];

    if (canViewFinancialMargins) {
      if (metrics.overdueCount > 0) {
        lines.push({
          text: `Receivables Alert: ₹${(metrics.totalOverdueAmount / 100000).toFixed(2)} Lakh across ${metrics.overdueCount} customer invoice(s) is past payment terms. Priority followup required.`,
          tag: 'warning',
          icon: AlertTriangle
        });
      } else {
        lines.push({
          text: `Cashflow Health: All filtered tax invoices are settled or within terms. Collection rate: ${metrics.collectionRate.toFixed(1)}%.`,
          tag: 'success',
          icon: CheckCircle2
        });
      }
    }

    // Projects Execution
    const atRisk = filteredProjects.filter(p => p.status === 'At Risk' || (p.actualCost + p.committedCost > p.budgetApproved));
    if (atRisk.length > 0) {
      lines.push({
        text: `Execution Flag: Project ${atRisk[0].code} (${atRisk[0].name}) is flagged for attention. Milestone: "${atRisk[0].currentMilestone}".`,
        tag: 'warning',
        icon: ShieldAlert
      });
    } else {
      lines.push({
        text: `Production Velocity: ${metrics.activeProjectsCount} industrial contracts executing with average ${metrics.avgProgress}% completion rate.`,
        tag: 'info',
        icon: Boxes
      });
    }

    // Governance Signal for Admin / Reviewers
    if (!canViewFinancialMargins) {
      lines.push({
        text: `Governance Queue: ${metrics.pendingApprovalsCount} approval request(s) visible in current filter scope.`,
        tag: metrics.pendingApprovalsCount > 0 ? 'warning' : 'info',
        icon: ShieldCheck
      });
    }

    // Yard & Inventory
    if (metrics.lowStockCount > 0) {
      lines.push({
        text: `Warehouse Alert: ${metrics.lowStockCount} raw material/tooling SKU(s) reached minimum reorder thresholds.`,
        tag: 'warning',
        icon: AlertTriangle
      });
    } else {
      lines.push({
        text: `Warehouse Integrity: ${filteredInventory.length} distinct SKU(s) in current filter with zero low-stock alerts.`,
        tag: 'success',
        icon: CheckCircle2
      });
    }

    return lines;
  }, [metrics, filteredProjects, filteredInventory, canViewFinancialMargins]);

  /* =========================================================================
     UNIFIED SAFE EXPORT DATASET BUILDER (CSV + XLSX)
     ========================================================================= */
  const buildActiveReportDataset = (): {
    headers: string[];
    rows: ExportCellValue[][];
    filenameBase: string;
    sheetName: string;
  } => {
    const dateStamp = new Date().toISOString().split('T')[0];
    const filenameBase = `ligent-report-${activeCategory}-${dateStamp}`;
    const now = new Date();

    if (activeCategory === 'commercial') {
      return {
        filenameBase,
        sheetName: 'Commercial Pipeline',
        headers: [
          'Quote Ref',
          'Customer Name',
          'Vertical',
          'Value (INR)',
          'Estimated Cost (INR)',
          ...(canViewFinancialMargins ? ['Gross Margin %'] : []),
          'Revisions',
          'Status',
          'Date'
        ],
        rows: filteredQuotations.map(q => [
          q.quotationNumber,
          q.customerName,
          q.vertical,
          q.totalAmount,
          q.totalCost,
          ...(canViewFinancialMargins ? [Number(q.grossMarginPercent.toFixed(1))] : []),
          q.revisionNumber,
          q.status,
          q.date
        ])
      };
    }

    if (activeCategory === 'projects') {
      return {
        filenameBase,
        sheetName: 'Projects Execution',
        headers: [
          'Project Code',
          'Project Name',
          'Client',
          'Vertical',
          'Milestone',
          'Progress %',
          'Approved Budget (INR)',
          'Actual Cost (INR)',
          'Committed Cost (INR)',
          'Status'
        ],
        rows: filteredProjects.map(p => [
          p.code,
          p.name,
          p.customerName,
          p.vertical,
          p.currentMilestone,
          p.progressPercent,
          p.budgetApproved,
          p.actualCost,
          p.committedCost,
          p.status
        ])
      };
    }

    if (activeCategory === 'financials') {
      return {
        filenameBase,
        sheetName: 'Project Financials',
        headers: [
          'Project / Account',
          'Vertical',
          'Invoiced Revenue (INR)',
          'PO Direct Costs (INR)',
          'Site Expenses (INR)',
          'Net Profit (INR)',
          'Margin %'
        ],
        rows: filteredProjects.map(p => {
          const pInvoices = filteredInvoices.filter(i => i.projectCode === p.code);
          const pPOs = filteredPOs.filter(po => po.projectCode === p.code);
          const pExps = filteredExpenses.filter(e => e.projectCode === p.code);
          const rev = pInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
          const poCosts = pPOs.reduce((sum, po) => sum + po.totalAmount, 0);
          const expCosts = pExps.reduce((sum, e) => sum + e.amount, 0);
          const totalCost = poCosts + expCosts;
          const netProfit = rev - totalCost;
          const margin = rev > 0 ? Number(((netProfit / rev) * 100).toFixed(1)) : 0;
          return [p.code, p.vertical, rev, poCosts, expCosts, netProfit, margin];
        })
      };
    }

    if (activeCategory === 'receivables') {
      return {
        filenameBase,
        sheetName: 'Receivables Aging',
        headers: [
          'Invoice Number',
          'Customer Name',
          'Project Code',
          'Vertical',
          'Issue Date',
          'Due Date',
          'Total Amount (INR)',
          'GST Tax Amount (INR)',
          'Paid (INR)',
          'Balance Due (INR)',
          'IRN Status',
          'IRN Hash',
          'E-Way Bill Number',
          'Days Overdue',
          'Status'
        ],
        rows: filteredInvoices.map(inv => {
          const isOverdue = inv.status === 'Overdue';
          const dueDate = new Date(inv.dueDate);
          const diffDays = Number.isNaN(dueDate.getTime())
            ? 0
            : Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 3600 * 24)));
          return [
            inv.invoiceNumber,
            inv.customerName,
            inv.projectCode,
            inv.vertical || 'Commercial',
            inv.issueDate,
            inv.dueDate,
            inv.totalAmount,
            inv.taxAmount,
            inv.amountPaid,
            inv.balanceDue,
            inv.irnStatus || 'Not Generated',
            inv.irn || 'N/A',
            inv.ewbNumber || 'N/A',
            isOverdue ? diffDays : 0,
            inv.status
          ];
        })
      };
    }

    if (activeCategory === 'procurement') {
      return {
        filenameBase,
        sheetName: 'Procurement POs',
        headers: ['PO Number', 'Supplier Name', 'Project Code', 'PO Amount (INR)', 'Status', 'Issue Date', 'Expected Delivery', 'Budget Overrun Flag'],
        rows: filteredPOs.map(po => [
          po.poNumber,
          po.supplierName,
          po.projectCode,
          po.totalAmount,
          po.status,
          po.issueDate,
          po.expectedDelivery,
          po.budgetCheck?.isOverBudget ? 'OVERRUN LOCKED' : 'CLEAR'
        ])
      };
    }

    if (activeCategory === 'inventory') {
      return {
        filenameBase,
        sheetName: 'Warehouse Stock',
        headers: ['Part Code', 'Material Name', 'Category', 'Warehouse Bay', 'On Hand', 'Reserved', 'Available', 'Unit Purchase Cost (INR)', 'Valuation (INR)', 'Threshold', 'Health'],
        rows: filteredInventory.map(item => [
          item.code,
          item.name,
          item.category,
          item.warehouseLocation,
          item.onHand,
          item.reserved,
          item.available,
          item.unitCost,
          item.onHand * item.unitCost,
          item.minThreshold,
          item.available <= item.minThreshold ? 'LOW STOCK' : 'HEALTHY'
        ])
      };
    }

    if (activeCategory === 'approvals') {
      return {
        filenameBase,
        sheetName: 'Approvals Ledger',
        headers: ['Approval ID', 'Type', 'Requester', 'Department', 'Reference', 'Amount (INR)', 'Status', 'Timestamp'],
        rows: filteredApprovals.map(appr => [
          appr.id,
          appr.type,
          appr.requester,
          appr.department,
          appr.projectCode || 'N/A',
          appr.amount,
          appr.status,
          appr.timestamp
        ])
      };
    }

    if (activeCategory === 'incentives') {
      return {
        filenameBase,
        sheetName: 'Cost Savings Ledger',
        headers: ['Project Code', 'PO Value (INR)', 'Director Expense Cap (INR)', 'Actual Final Cost (INR)', 'Savings Achieved (INR)', 'Gainshare %', 'Incentive Pool (INR)', 'Retained Company Profit (INR)', 'Status'],
        rows: filteredIncentives.map(inc => [
          inc.projectCode,
          inc.poValue,
          inc.expenseLimit,
          inc.actualCost,
          inc.savingsAchieved,
          inc.incentivePercentage,
          inc.incentiveAmount,
          inc.retainedCompanyGain,
          inc.status
        ])
      };
    }

    // Overview Multi-Vertical (respects canViewFinancialMargins for Admin role)
    return {
      filenameBase,
      sheetName: '360 Overview',
      headers: canViewFinancialMargins
        ? ['Vertical Unit', 'Head of Unit', 'Active Projects', 'Open Quotes', 'Invoiced Revenue (INR)', 'Operational Costs (INR)', 'Net Profit (INR)', 'Margin %', 'Health Status']
        : ['Vertical Unit', 'Head of Unit', 'Active Projects', 'Open Quotes', 'Health Status'],
      rows: filteredBusinessUnits.map(unit => {
        const pList = filteredProjects.filter(p => p.vertical === unit.name);
        const qList = filteredQuotations.filter(q => q.vertical === unit.name && q.isCurrent);
        const health = pList.some(p => Boolean(p.mainBlocker)) ? 'At Risk' : 'Healthy';
        if (!canViewFinancialMargins) {
          return [unit.name, unit.headOfBusiness, pList.length, qList.length, health];
        }
        const invList = filteredInvoices.filter(i => i.vertical === unit.name);
        const poList = filteredPOs.filter(po => po.vertical === unit.name);
        const expList = filteredExpenses.filter(e => e.vertical === unit.name);
        const rev = invList.reduce((sum, i) => sum + i.totalAmount, 0);
        const costs = poList.reduce((sum, po) => sum + po.totalAmount, 0) + expList.reduce((sum, e) => sum + e.amount, 0);
        const net = rev - costs;
        const margin = rev > 0 ? Number(((net / rev) * 100).toFixed(1)) : 0;
        return [unit.name, unit.headOfBusiness, pList.length, qList.length, rev, costs, net, margin, health];
      })
    };
  };

  const handleExportCSV = () => {
    if (activeCategory === 'audit') return;
    const { filenameBase, headers, rows } = buildActiveReportDataset();
    downloadCsvFile(`${filenameBase}.csv`, headers, rows);
  };

  const handleExportXLSX = async () => {
    if (activeCategory === 'audit') return;
    const { filenameBase, sheetName, headers, rows } = buildActiveReportDataset();
    await downloadXlsxFile(`${filenameBase}.xlsx`, sheetName, headers, rows);
  };

  /* =========================================================================
     PRINT GENERATOR
     ========================================================================= */
  const handlePrint = () => {
    window.print();
  };

  /* =========================================================================
     COPY EXECUTIVE SUMMARY
     ========================================================================= */
  const handleCopySummary = () => {
    const teamUsers = industrialStore.getUsers();
    const currentUser = industrialStore.getCurrentUser();
    const directorName = teamUsers.find(u => u.role === 'Director')?.name || 'Director';
    const financeLeadName = teamUsers.find(u => u.role === 'Finance Lead')?.name || 'Finance Lead';
    const financialSummaryLines = canViewFinancialMargins
      ? `• Invoiced Revenue: ₹${(metrics.totalInvoiced / 100000).toFixed(2)} Lakh (Realization: ${metrics.collectionRate.toFixed(1)}%)\n• Commercial Pipeline: ₹${(metrics.totalPipelineValue / 100000).toFixed(2)} Lakh (${metrics.openQuotesCount} Active Quotes, ${metrics.winRate.toFixed(1)}% Win Rate)\n• Receivables Aging: ₹${(metrics.totalOutstanding / 100000).toFixed(2)} Lakh Due (Overdue: ₹${(metrics.totalOverdueAmount / 100000).toFixed(2)} Lakh across ${metrics.overdueCount} bills)\n• Cost Savings Retained: ₹${(metrics.totalRetained / 100000).toFixed(2)} Lakh verified company savings\n`
      : `• Pending Governance Approvals: ${metrics.pendingApprovalsCount} request(s) awaiting action\n`;

    const summaryText = `Ligent Machines ERP — ${activeCategory.toUpperCase()} REPORT SUMMARY (${selectedScope} | ${timeframe.toUpperCase()})
Generated on: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
----------------------------------------------------------------------
${financialSummaryLines}• Active Contracts: ${metrics.activeProjectsCount} Projects (Average Progress: ${metrics.avgProgress}%)
• Warehouse SKUs: ${filteredInventory.length} tracked item(s) (${metrics.lowStockCount} Low-Stock Alerts)
----------------------------------------------------------------------
Prepared by: ${currentUser?.name || currentRole} (${currentRole}) | Director: ${directorName} | Finance: ${financeLeadName}`;

    navigator.clipboard.writeText(summaryText);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2500);
  };

  const allCategories = [
    { id: 'overview', label: '360° Overview', icon: Layers },
    { id: 'commercial', label: 'Commercial & Sales', icon: FileText, badge: filteredQuotations.length },
    { id: 'projects', label: 'Projects Execution', icon: Boxes, badge: filteredProjects.length },
    { id: 'financials', label: 'Financials & P&L', icon: DollarSign },
    { id: 'receivables', label: 'Receivables & Aging', icon: CreditCard, badge: metrics.overdueCount > 0 ? `${metrics.overdueCount} Overdue` : undefined, alert: metrics.overdueCount > 0 },
    { id: 'procurement', label: 'Procurement & POs', icon: Briefcase, badge: filteredPOs.length },
    { id: 'inventory', label: 'Warehouse & Stock', icon: Package, badge: metrics.lowStockCount > 0 ? `${metrics.lowStockCount} Low` : undefined, alert: metrics.lowStockCount > 0 },
    { id: 'approvals', label: 'Approvals & Governance', icon: ShieldAlert, badge: metrics.pendingApprovalsCount > 0 ? metrics.pendingApprovalsCount : undefined },
    { id: 'incentives', label: 'Cost Savings Ledger', icon: Award, badge: filteredIncentives.length },
    { id: 'audit', label: 'System Audit Log', icon: ShieldCheck }
  ];
  const categories = allCategories.filter(cat => allowedCategories.includes(cat.id));

  return (
    <div className="reports-page-container" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* =====================================================================
          1. FLOATING GLASS FILTER & EXPORT TOOLBAR (No Duplicate Title)
          ===================================================================== */}
      <div className="apple-toolbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '12px', padding: '14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          {/* Left: Scopes, Timeframes & Live Sync Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span className="badge-tag-pill" style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid rgba(16,185,129,0.25)' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
              Live Audit Ledger
            </span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Vertical:</span>
              <select
                value={selectedScope}
                disabled={!policy.capabilities.canViewAllDivisions}
                onChange={(e) => {
                  const newScope = e.target.value as BusinessScope;
                  setSelectedScope(newScope);
                  industrialStore.setBusinessScope(newScope);
                }}
                className="card-dropdown-select"
                aria-label="Filter reports by vertical"
              >
                <option value="ALL">All Verticals (Consolidated)</option>
                {businessUnits.map(u => (
                  <option key={u.id} value={u.name}>{u.code} — {u.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Period:</span>
              <select
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as ReportTimeframe)}
                className="card-dropdown-select"
                aria-label="Filter reports by timeframe"
              >
                <option value="all">All Time</option>
                <option value="fy26">{activeFyLabel} (Current Fiscal)</option>
                <option value="q3">Current Quarter (Q{activeQuarterNumber})</option>
                <option value="90d">Last 90 Days</option>
                <option value="30d">Last 30 Days</option>
              </select>
            </div>
          </div>

          {/* Right: Search & Quick Actions (Export, Print, Copy) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div className="search-pill-container" style={{ width: '220px' }}>
              <Search size={13} className="search-icon" aria-hidden="true" />
              <input
                type="text"
                className="search-input"
                aria-label="Search active report"
                placeholder="Search active report..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear report search"
                  onClick={() => setSearchQuery('')}
                  style={{ color: 'var(--text-muted)', display: 'inline-flex', padding: '2px' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn-secondary"
              onClick={handleCopySummary}
              title="Copy executive summary to clipboard"
              style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: '9999px' }}
            >
              {copiedToast ? <Check size={13} color="#059669" /> : <Copy size={13} />}
              <span>{copiedToast ? 'Copied' : 'Copy Summary'}</span>
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={handlePrint}
              title="Print styled report or Save to PDF"
              style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: '9999px' }}
            >
              <Printer size={13} />
              <span>Print / PDF</span>
            </button>

            {activeCategory !== 'audit' && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleExportCSV}
                  title="Download active report table as CSV spreadsheet"
                  style={{ fontSize: '11.5px', padding: '6px 12px', borderRadius: '9999px' }}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  className="btn-lime"
                  onClick={handleExportXLSX}
                  title="Download active report table as Excel (.xlsx) workbook"
                  style={{ fontSize: '11.5px', padding: '6px 14px', borderRadius: '9999px' }}
                >
                  <FileSpreadsheet size={13} aria-hidden="true" />
                  <span>Export .XLSX</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          2. FIVE-METRIC PORCELAIN KPI RIBBON
          ===================================================================== */}
      <div 
        style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
          gap: '12px' 
        }}
      >
        {canViewFinancialMargins ? (
          <>
            {/* Metric 1: Invoiced Revenue */}
            <div 
              style={{
                background: '#ffffff',
                border: 'var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Total Invoiced
                </span>
                <div style={{ width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
                  <CreditCard size={13} />
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                ₹{(metrics.totalInvoiced / 100000).toFixed(2)} Lakh
              </div>
              <div style={{ fontSize: '11px', color: '#059669', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <span>₹{(metrics.totalCollected / 100000).toFixed(2)}L Collected</span>
                <span style={{ color: 'var(--text-light)' }}>•</span>
                <span style={{ color: 'var(--text-secondary)' }}>{metrics.collectionRate.toFixed(0)}% Rate</span>
              </div>
            </div>

            {/* Metric 2: Open Commercial Pipeline */}
            <div 
              style={{
                background: '#ffffff',
                border: 'var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Open Pipeline
                </span>
                <div style={{ width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', background: '#f0f9ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284c7' }}>
                  <TrendingUp size={13} />
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                ₹{(metrics.totalPipelineValue / 100000).toFixed(2)} Lakh
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span>{metrics.openQuotesCount} Current Quotes</span>
                <span style={{ margin: '0 4px', color: 'var(--text-light)' }}>•</span>
                <span style={{ color: '#0284c7' }}>{metrics.winRate.toFixed(0)}% Win Rate</span>
              </div>
            </div>

            {/* Metric 3: Active Contracts Execution */}
            <div 
              style={{
                background: '#ffffff',
                border: 'var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Active Contracts
                </span>
                <div style={{ width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706' }}>
                  <Boxes size={13} />
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                {metrics.activeProjectsCount} Projects
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span>Avg {metrics.avgProgress}% Complete</span>
                <span style={{ margin: '0 4px', color: 'var(--text-light)' }}>•</span>
                <span style={{ color: '#d97706' }}>₹{(metrics.totalIncurredAndCommitted / 100000).toFixed(1)}L Spent</span>
              </div>
            </div>

            {/* Metric 4: Outstanding Receivables */}
            <div 
              style={{
                background: '#ffffff',
                border: metrics.overdueCount > 0 ? '1px solid rgba(239, 68, 68, 0.3)' : 'var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Receivables Balance
                </span>
                <div style={{ width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', background: metrics.overdueCount > 0 ? '#fee2e2' : '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: metrics.overdueCount > 0 ? '#dc2626' : '#64748b' }}>
                  <AlertTriangle size={13} />
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: metrics.overdueCount > 0 ? '#dc2626' : 'var(--text-main)', letterSpacing: '-0.02em' }}>
                ₹{(metrics.totalOutstanding / 100000).toFixed(2)} Lakh
              </div>
              <div style={{ fontSize: '11px', color: metrics.overdueCount > 0 ? '#b91c1c' : '#059669', fontWeight: 500 }}>
                {metrics.overdueCount > 0 ? `⚠️ ₹${(metrics.totalOverdueAmount / 100000).toFixed(2)}L Overdue (${metrics.overdueCount} bills)` : '✓ All accounts within terms'}
              </div>
            </div>

            {/* Metric 5: Warehouse Yard Valuation */}
            <div 
              style={{
                background: '#ffffff',
                border: metrics.lowStockCount > 0 ? '1px solid rgba(245, 158, 11, 0.3)' : 'var(--border-hairline)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 16px',
                boxShadow: 'var(--shadow-xs)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Yard Stock Value
                </span>
                <div style={{ width: '24px', height: '24px', borderRadius: 'var(--radius-xs)', background: '#faf5ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9333ea' }}>
                  <Package size={13} />
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                ₹{(metrics.totalStockValuation / 100000).toFixed(2)} Lakh
              </div>
              <div style={{ fontSize: '11px', color: metrics.lowStockCount > 0 ? '#d97706' : '#059669', fontWeight: 500 }}>
                {metrics.lowStockCount > 0 ? `⚠️ ${metrics.lowStockCount} SKUs below threshold` : `✓ ${filteredInventory.length} distinct items stocked`}
              </div>
            </div>
          </>
        ) : (
          <>
            <div style={{ background: '#ffffff', border: 'var(--border-hairline)', borderRadius: 'var(--radius-md)', padding: '14px 16px', boxShadow: 'var(--shadow-xs)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Business Verticals</span>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)' }}>{filteredBusinessUnits.length} Units</div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{metrics.activeProjectsCount} Active Contracts ({metrics.avgProgress}% avg)</div>
            </div>
            <div style={{ background: '#ffffff', border: 'var(--border-hairline)', borderRadius: 'var(--radius-md)', padding: '14px 16px', boxShadow: 'var(--shadow-xs)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Pending Approvals</span>
              <div style={{ fontSize: '20px', fontWeight: 700, color: metrics.pendingApprovalsCount > 0 ? '#d97706' : 'var(--text-main)' }}>{metrics.pendingApprovalsCount} Requests</div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Governance queue in current scope</div>
            </div>
            <div style={{ background: '#ffffff', border: 'var(--border-hairline)', borderRadius: 'var(--radius-md)', padding: '14px 16px', boxShadow: 'var(--shadow-xs)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Warehouse Stock Health</span>
              <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-main)' }}>{filteredInventory.length} SKUs</div>
              <div style={{ fontSize: '11px', color: metrics.lowStockCount > 0 ? '#d97706' : '#059669' }}>
                {metrics.lowStockCount > 0 ? `${metrics.lowStockCount} below minimum buffer` : 'All stock buffers healthy'}
              </div>
            </div>
          </>
        )}
      </div>

      {/* =====================================================================
          3. PLAIN-ENGLISH SMART INSIGHTS EXECUTIVE BAR
          ===================================================================== */}
      <div 
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          border: '1px solid rgba(15, 23, 42, 0.08)',
          borderRadius: 'var(--radius-md)',
          padding: '12px 18px',
          boxShadow: 'var(--shadow-xs)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={15} color="#059669" />
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
            Director Executive Briefing & Operational Signals
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
          {smartInsights.map((insight, idx) => {
            const Icon = insight.icon;
            const bg = insight.tag === 'warning' ? '#fffbeb' : (insight.tag === 'success' ? '#f0fdf4' : '#f0f9ff');
            const textColor = insight.tag === 'warning' ? '#92400e' : (insight.tag === 'success' ? '#166534' : '#075985');
            const borderColor = insight.tag === 'warning' ? 'rgba(245,158,11,0.2)' : (insight.tag === 'success' ? 'rgba(34,197,94,0.2)' : 'rgba(14,165,233,0.2)');

            return (
              <div 
                key={idx}
                style={{
                  background: bg,
                  border: `1px solid ${borderColor}`,
                  borderRadius: 'var(--radius-sm)',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px'
                }}
              >
                <Icon size={14} color={textColor} style={{ marginTop: '2px', flexShrink: 0 }} />
                <span style={{ fontSize: '11.5px', color: textColor, lineHeight: 1.45 }}>
                  {insight.text}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          4. CATEGORY SELECTOR PILLS
          ===================================================================== */}
      <div 
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          overflowX: 'auto',
          paddingBottom: '4px',
          scrollbarWidth: 'thin'
        }}
      >
        {categories.map(cat => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.id;

          return (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id as ReportCategory);
                setSearchQuery('');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '8px 14px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: isActive ? 600 : 500,
                background: isActive ? '#0f172a' : '#ffffff',
                color: isActive ? '#ffffff' : 'var(--text-secondary)',
                border: isActive ? '1px solid #0f172a' : '1px solid rgba(15, 23, 42, 0.08)',
                boxShadow: isActive ? '0 2px 8px rgba(15, 23, 42, 0.15)' : 'var(--shadow-xs)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.16s ease'
              }}
            >
              <Icon size={14} color={isActive ? '#10b981' : undefined} />
              <span>{cat.label}</span>
              {cat.badge !== undefined && (
                <span 
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '1px 6px',
                    borderRadius: '9999px',
                    background: cat.alert 
                      ? '#fee2e2' 
                      : (isActive ? 'rgba(255,255,255,0.2)' : '#f1f5f9'),
                    color: cat.alert 
                      ? '#dc2626' 
                      : (isActive ? '#ffffff' : 'var(--text-secondary)')
                  }}
                >
                  {cat.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          5. ACTIVE REPORT CONTENT VIEW
          ===================================================================== */}
      <div 
        style={{
          background: '#ffffff',
          border: 'var(--border-hairline)',
          borderRadius: 'var(--radius-lg)',
          padding: '20px',
          boxShadow: 'var(--shadow-card)',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px'
        }}
      >
        {/* Report Section Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '-0.01em' }}>
              {activeCategory === 'overview' && '🏢 Consolidated Multi-Vertical Executive Ledger'}
              {activeCategory === 'commercial' && '📄 Commercial Pipeline & Quotation Margins Report'}
              {activeCategory === 'projects' && '⚙️ Industrial Projects Execution & Milestones Ledger'}
              {activeCategory === 'financials' && '💰 Financial Profit & Loss (P&L) & Cost Breakdown'}
              {activeCategory === 'receivables' && '💳 Accounts Receivable & Milestone Aging Ledger'}
              {activeCategory === 'procurement' && '📦 Procurement & Purchase Orders (POs) Ledger'}
              {activeCategory === 'inventory' && '🏭 Warehouse Inventory & Asset Valuation'}
              {activeCategory === 'approvals' && '🛡️ Commercial Approvals & Governance Audit Trail'}
              {activeCategory === 'incentives' && '🏆 Cost Savings Gainsharing & Incentive Disbursement Ledger'}
              {activeCategory === 'audit' && '🛡️ Security & System Audit Log (Server Events)'}
            </h3>
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              Showing {selectedScope === 'ALL' ? 'all corporate business verticals' : selectedScope} • Click any row or ref to inspect full mathematical details or jump to module
            </span>
          </div>

          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', background: '#f8fafc', padding: '4px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(15,23,42,0.06)' }}>
            Filter: <strong>{timeframe === 'all' ? 'All Time' : (timeframe === 'fy26' ? activeFyLabel : (timeframe === 'q3' ? `Current Quarter (Q${activeQuarterNumber})` : timeframe))}</strong>
          </div>
        </div>

        {/* -------------------------------------------------------------------
            SUB-VIEW: 1. OVERVIEW 360° SCORECARD
            ------------------------------------------------------------------- */}
        {activeCategory === 'overview' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Business Unit</th>
                  <th>Head of Unit</th>
                  <th>Active Jobs</th>
                  <th>Open Quotes</th>
                  {canViewFinancialMargins && (
                    <>
                      <th style={{ textAlign: 'right' }}>Invoiced (₹)</th>
                      <th style={{ textAlign: 'right' }}>Total Costs (₹)</th>
                      <th style={{ textAlign: 'right' }}>Net Profit (₹)</th>
                      <th style={{ textAlign: 'center' }}>Gross Margin</th>
                    </>
                  )}
                  <th style={{ textAlign: 'center' }}>Health</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredBusinessUnits.map(unit => {
                  const pList = filteredProjects.filter(p => p.vertical === unit.name);
                  const qList = filteredQuotations.filter(q => q.vertical === unit.name && q.isCurrent);
                  const invList = filteredInvoices.filter(i => i.vertical === unit.name);
                  const poList = filteredPOs.filter(po => po.vertical === unit.name);
                  const expList = filteredExpenses.filter(e => e.vertical === unit.name);

                  const rev = invList.reduce((sum, i) => sum + i.totalAmount, 0);
                  const costs = poList.reduce((sum, po) => sum + po.totalAmount, 0) + expList.reduce((sum, e) => sum + e.amount, 0);
                  const net = rev - costs;
                  const margin = rev > 0 ? (net / rev) * 100 : 0;
                  const hasBlocker = pList.some(p => Boolean(p.mainBlocker));

                  return (
                    <tr key={unit.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span 
                            style={{ 
                              padding: '2px 7px', 
                              borderRadius: '4px', 
                              fontSize: '11px', 
                              fontWeight: 700, 
                              background: unit.badgeBg, 
                              color: unit.badgeText, 
                              border: `1px solid ${unit.badgeBorder}` 
                            }}
                          >
                            {unit.code}
                          </span>
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '13px' }}>{unit.name}</div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{unit.tagline}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{unit.headOfBusiness}</td>
                      <td>
                        <span className="status-pill info" style={{ fontSize: '11px' }}>
                          {pList.length} Active
                        </span>
                      </td>
                      <td>
                        <span className="status-pill completed" style={{ fontSize: '11px' }}>
                          {qList.length} Quotes
                        </span>
                      </td>
                      {canViewFinancialMargins && (
                        <>
                          <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '13px' }}>
                            ₹{(rev / 100000).toFixed(2)}L
                          </td>
                          <td style={{ textAlign: 'right', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                            ₹{(costs / 100000).toFixed(2)}L
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, color: net >= 0 ? '#059669' : '#dc2626', fontSize: '13px' }}>
                            ₹{(net / 100000).toFixed(2)}L
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ fontWeight: 700, color: margin < 0 ? '#dc2626' : (margin >= 25 ? '#059669' : '#d97706'), fontSize: '12px' }}>
                              {margin.toFixed(1)}%
                            </span>
                          </td>
                        </>
                      )}
                      <td style={{ textAlign: 'center' }}>
                        {hasBlocker ? (
                          <span className="status-pill warning" style={{ fontSize: '10.5px' }}>At Risk</span>
                        ) : (
                          <span className="status-pill completed" style={{ fontSize: '10.5px' }}>Healthy</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          className="btn-ghost" 
                          style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                          onClick={() => {
                            setSelectedScope(unit.name);
                            industrialStore.setBusinessScope(unit.name);
                            if (allowedCategories.includes('projects')) {
                              setActiveCategory('projects');
                            } else {
                              setActiveCategory('approvals');
                            }
                          }}
                        >
                          <span>Inspect Unit</span>
                          <ChevronRight size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 2. COMMERCIAL & SALES REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'commercial' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Quote / Lead Ref</th>
                  <th>Customer Name</th>
                  <th>Vertical</th>
                  <th>Quotation Value</th>
                  <th>Est. Cost</th>
                  <th style={{ textAlign: 'center' }}>Gross Margin</th>
                  <th style={{ textAlign: 'center' }}>Rev.</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuotations.map(q => {
                    const margin = q.grossMarginPercent;
                    const marginColor = margin >= 30 ? '#059669' : (margin >= 20 ? '#d97706' : '#dc2626');

                    return (
                      <tr key={q.id}>
                        <td>
                          <button 
                            className="cell-link"
                            style={{ fontWeight: 600, color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}
                            onClick={() => {
                              setInspectItem({
                                type: 'Commercial Quotation',
                                title: q.quotationNumber,
                                data: q,
                                mathExplanation: `Quotation Value (₹${q.totalAmount.toLocaleString('en-IN')}) - Direct Cost (₹${q.totalCost.toLocaleString('en-IN')}) = Commercial Net Margin of ₹${(q.totalAmount - q.totalCost).toLocaleString('en-IN')} (${q.grossMarginPercent.toFixed(1)}%). Requires Director sign-off if below ${industrialStore.getSystemSettings().marginFloor}%.`,
                                targetIntent: { tab: 'commercial', subTab: 'quotes', quotationId: q.id },
                                targetTabLabel: 'COMMERCIAL'
                              });
                            }}
                          >
                            {q.quotationNumber}
                          </button>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{q.customerName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{q.contactPerson}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{q.vertical}</span>
                        </td>
                        <td style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-main)' }}>
                          ₹{(q.totalAmount / 100000).toFixed(2)} Lakh
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          ₹{(q.totalCost / 100000).toFixed(2)} Lakh
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontWeight: 700, color: marginColor, fontSize: '12px' }}>
                            {margin.toFixed(1)}%
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                            R{q.revisionNumber}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill ${q.status === 'Accepted' || q.status === 'Approved' ? 'completed' : (q.status === 'Pending Approval' ? 'warning' : 'info')}`} style={{ fontSize: '10.5px' }}>
                            {q.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{q.date}</td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes', quotationId: q.id })}
                            title="Open in Leads and Quotations Hub"
                          >
                            <span>Open</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 3. PROJECTS & PRODUCTION EXECUTION REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'projects' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Job Code</th>
                  <th>Project Name & Client</th>
                  <th>Vertical</th>
                  <th>Milestone Phase</th>
                  <th style={{ width: '130px' }}>Progress</th>
                  <th style={{ textAlign: 'right' }}>Budget (₹)</th>
                  <th style={{ textAlign: 'right' }}>Incurred (₹)</th>
                  <th style={{ textAlign: 'right' }}>Committed (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map(p => {
                    const totalSpent = p.actualCost + p.committedCost;
                    const isOverBudget = totalSpent > p.budgetApproved;
                    const utilPct = p.budgetApproved > 0 ? ((totalSpent / p.budgetApproved) * 100).toFixed(1) : '0.0';

                    return (
                      <tr key={p.id}>
                        <td>
                          <button 
                            className="cell-link"
                            style={{ fontWeight: 700, color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}
                            onClick={() => {
                              setInspectItem({
                                type: 'Project Contract',
                                title: `${p.code} — ${p.name}`,
                                data: p,
                                mathExplanation: `Approved Baseline Budget: ₹${p.budgetApproved.toLocaleString('en-IN')}. Actual Site Costs Incurred: ₹${p.actualCost.toLocaleString('en-IN')}. Open PO Commitments: ₹${p.committedCost.toLocaleString('en-IN')}. Total Exposure: ₹${totalSpent.toLocaleString('en-IN')} (${utilPct}% of budget). Headroom Remaining: ₹${Math.max(0, p.budgetApproved - totalSpent).toLocaleString('en-IN')}.`,
                                targetIntent: { tab: 'projects', projectCode: p.code },
                                targetTabLabel: 'PROJECTS'
                              });
                            }}
                          >
                            {p.code}
                          </button>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{p.name}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.customerName}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{p.vertical}</span>
                        </td>
                        <td>
                          <div style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-main)' }}>{p.currentMilestone}</div>
                          {p.mainBlocker && (
                            <div style={{ fontSize: '10.5px', color: '#dc2626', display: 'flex', alignItems: 'center', gap: '3px' }}>
                              <AlertTriangle size={10} /> {p.mainBlocker}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div style={{ flex: 1, height: '6px', background: '#f1f5f9', borderRadius: '9999px', overflow: 'hidden' }}>
                              <div 
                                style={{ 
                                  height: '100%', 
                                  width: `${p.progressPercent}%`, 
                                  background: p.progressPercent === 100 ? '#10b981' : (p.status === 'At Risk' ? '#ef4444' : '#0284c7'),
                                  borderRadius: '9999px' 
                                }} 
                              />
                            </div>
                            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                              {p.progressPercent}%
                            </span>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>
                          ₹{(p.budgetApproved / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontSize: '12px' }}>
                          ₹{(p.actualCost / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontSize: '12px' }}>
                          ₹{(p.committedCost / 100000).toFixed(2)}L
                        </td>
                        <td>
                          <span className={`status-pill ${p.status === 'Completed' ? 'completed' : (isOverBudget || p.status === 'At Risk' ? 'warning' : 'info')}`} style={{ fontSize: '10.5px' }}>
                            {isOverBudget ? 'Over Budget' : p.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'projects', projectCode: p.code })}
                            title="Open in Projects Execution"
                          >
                            <span>Open</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 4. FINANCIAL P&L & SITE EXPENSES REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'financials' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Project / Cost Center</th>
                  <th>Vertical</th>
                  <th style={{ textAlign: 'right' }}>Invoiced Revenue (₹)</th>
                  <th style={{ textAlign: 'right' }}>Direct PO Costs (₹)</th>
                  <th style={{ textAlign: 'right' }}>Site Expenses (₹)</th>
                  <th style={{ textAlign: 'right' }}>Total Cost (₹)</th>
                  <th style={{ textAlign: 'right' }}>Net Margin (₹)</th>
                  <th style={{ textAlign: 'center' }}>Margin %</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map(p => {
                    const pInvoices = filteredInvoices.filter(i => i.projectCode === p.code);
                    const pPOs = filteredPOs.filter(po => po.projectCode === p.code);
                    const pExps = filteredExpenses.filter(e => e.projectCode === p.code);

                    const rev = pInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
                    const poCosts = pPOs.reduce((sum, po) => sum + po.totalAmount, 0);
                    const expCosts = pExps.reduce((sum, e) => sum + e.amount, 0);
                    const totalCost = poCosts + expCosts;
                    const netProfit = rev - totalCost;
                    const margin = rev > 0 ? (netProfit / rev) * 100 : 0;

                    return (
                      <tr key={p.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{p.code}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{p.name}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{p.vertical}</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '13px' }}>
                          ₹{(rev / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-secondary)' }}>
                          ₹{(poCosts / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-secondary)' }}>
                          ₹{(expCosts / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '12.5px', color: 'var(--text-main)' }}>
                          ₹{(totalCost / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: netProfit >= 0 ? '#059669' : '#dc2626', fontSize: '13px' }}>
                          ₹{(netProfit / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span style={{ fontWeight: 700, color: margin < 0 ? '#dc2626' : (margin >= 20 ? '#059669' : '#d97706'), fontSize: '12px' }}>
                            {margin.toFixed(1)}%
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'budget', projectCode: p.code })}
                            title="Open in Finance Module"
                          >
                            <span>Finance</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 5. RECEIVABLES & AGING LEDGER
            ------------------------------------------------------------------- */}
        {activeCategory === 'receivables' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Customer Name</th>
                  <th>Project Code</th>
                  <th>Milestone Title</th>
                  <th style={{ textAlign: 'right' }}>Total (₹)</th>
                  <th style={{ textAlign: 'right' }}>Paid (₹)</th>
                  <th style={{ textAlign: 'right' }}>Balance Due (₹)</th>
                  <th>Due Date</th>
                  <th style={{ textAlign: 'center' }}>Aging Category</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map(inv => {
                    const isOverdue = inv.status === 'Overdue';
                    const dueDate = new Date(inv.dueDate);
                    const now = new Date();
                    const diffDays = Number.isNaN(dueDate.getTime())
                      ? 0
                      : Math.max(0, Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 3600 * 24)));

                    let agingBucket = 'Current (0-30d)';
                    if (isOverdue) {
                      if (diffDays <= 30) agingBucket = '1-30 Days Overdue';
                      else if (diffDays <= 60) agingBucket = '31-60 Days Overdue';
                      else agingBucket = '60+ Days Overdue';
                    }

                    return (
                      <tr key={inv.id}>
                        <td>
                          <button 
                            className="cell-link"
                            style={{ fontWeight: 700, color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}
                            onClick={() => {
                              setInspectItem({
                                type: 'Customer Invoice',
                                title: inv.invoiceNumber,
                                data: inv,
                                mathExplanation: `Invoice total: ₹${inv.totalAmount.toLocaleString('en-IN')} (Base: ₹${inv.amount.toLocaleString('en-IN')} + GST: ₹${inv.taxAmount.toLocaleString('en-IN')}). Amount received: ₹${inv.amountPaid.toLocaleString('en-IN')}. Outstanding balance due: ₹${inv.balanceDue.toLocaleString('en-IN')}. Issued: ${inv.issueDate}, Due: ${inv.dueDate} (${isOverdue ? `${diffDays} days past due date` : 'Within standard terms'}).`,
                                targetIntent: { tab: 'finance', subTab: 'invoices', invoiceId: inv.id },
                                targetTabLabel: 'FINANCE'
                              });
                            }}
                          >
                            {inv.invoiceNumber}
                          </button>
                          {inv.irn && (
                            <div style={{ fontSize: '10px', color: '#16a34a', fontWeight: 600, marginTop: '2px' }}>
                              ✓ IRN {inv.ewbNumber && '• 🚛 EWB'}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{inv.customerName}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{inv.projectCode}</span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{inv.milestoneTitle}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '13px' }}>
                          ₹{(inv.totalAmount / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: '#059669' }}>
                          ₹{(inv.amountPaid / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: inv.balanceDue > 0 ? '#dc2626' : '#059669', fontSize: '13px' }}>
                          ₹{(inv.balanceDue / 100000).toFixed(2)}L
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{inv.dueDate}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span 
                            style={{
                              fontSize: '10.5px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '9999px',
                              background: isOverdue ? '#fee2e2' : '#f0fdf4',
                              color: isOverdue ? '#b91c1c' : '#166534',
                              border: isOverdue ? '1px solid rgba(239,68,68,0.2)' : '1px solid rgba(34,197,94,0.2)'
                            }}
                          >
                            {agingBucket}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill ${inv.status === 'Paid' ? 'completed' : (isOverdue ? 'warning' : 'info')}`} style={{ fontSize: '10.5px' }}>
                            {inv.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'invoices', invoiceId: inv.id })}
                            title="Open Invoice in Finance Module"
                          >
                            <span>Finance</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 6. PROCUREMENT & VENDOR POs REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'procurement' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Supplier Name</th>
                  <th>Project Code</th>
                  <th>Milestone Stage</th>
                  <th>Items Count</th>
                  <th style={{ textAlign: 'right' }}>Total Value (₹)</th>
                  <th>Issue Date</th>
                  <th>Delivery Target</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredPOs.map(po => {
                    const isOverrun = po.budgetCheck?.isOverBudget;

                    return (
                      <tr key={po.id}>
                        <td>
                          <button 
                            className="cell-link"
                            style={{ fontWeight: 700, color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}
                            onClick={() => {
                              setInspectItem({
                                type: 'Purchase Order',
                                title: po.poNumber,
                                data: po,
                                mathExplanation: `Purchase Order issued to ${po.supplierName} under contract ${po.projectCode}. Approved baseline budget: ₹${po.budgetCheck?.approvedBudget?.toLocaleString('en-IN') || 'N/A'}. Resulting spent and committed: ₹${po.budgetCheck?.currentSpentAndCommitted?.toLocaleString('en-IN') || 'N/A'} (${po.budgetCheck?.resultingUtilization || 0}% utilization). Overrun flag: ${isOverrun ? 'LOCKED BY SYSTEM' : 'CLEAR'}.`,
                                targetIntent: { tab: 'procurement', subTab: 'pos', poNumber: po.poNumber },
                                targetTabLabel: 'PROCUREMENT'
                              });
                            }}
                          >
                            {po.poNumber}
                          </button>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{po.supplierName}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{po.projectCode}</span>
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{po.stageTitle || 'General PO'}</td>
                        <td style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{po.items?.length || 1} SKU(s)</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '13px', color: 'var(--text-main)' }}>
                          ₹{(po.totalAmount / 100000).toFixed(2)} Lakh
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{po.issueDate}</td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{po.expectedDelivery}</td>
                        <td>
                          <span className={`status-pill ${isOverrun ? 'warning' : (po.status === 'Completed' ? 'completed' : 'info')}`} style={{ fontSize: '10.5px' }}>
                            {isOverrun ? 'Locked: Overrun' : po.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'pos', poNumber: po.poNumber })}
                            title="Open in Procurement Module"
                          >
                            <span>Open</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 7. WAREHOUSE & STOCK REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'inventory' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Part / SKU Code</th>
                  <th>Material Description</th>
                  <th>Category</th>
                  <th>Peenya Yard Bay</th>
                  <th style={{ textAlign: 'right' }}>On Hand</th>
                  <th style={{ textAlign: 'right' }}>Reserved</th>
                  <th style={{ textAlign: 'right' }}>Available</th>
                  <th style={{ textAlign: 'right' }}>Unit Purchase Cost (₹)</th>
                  <th style={{ textAlign: 'right' }}>Asset Value (₹)</th>
                  <th style={{ textAlign: 'center' }}>Stock Health</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredInventory.map(item => {
                    const isLowStock = item.available <= item.minThreshold;
                    const valuation = item.onHand * item.unitCost;

                    return (
                      <tr key={item.id}>
                        <td>
                          <button 
                            className="cell-link"
                            style={{ fontWeight: 700, color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0 }}
                            onClick={() => {
                              setInspectItem({
                                type: 'Inventory Asset',
                                title: `${item.code} — ${item.name}`,
                                data: item,
                                mathExplanation: `Total On-Hand: ${item.onHand} ${item.uom}. Reserved for Job Orders: ${item.reserved} ${item.uom}. Available for Consumption: ${item.available} ${item.uom}. Unit Purchase Cost: ₹${item.unitCost.toLocaleString('en-IN')}. Total Asset Value in Yard: ₹${valuation.toLocaleString('en-IN')}. Minimum Safety Threshold: ${item.minThreshold} ${item.uom} (${isLowStock ? 'BELOW SAFETY THRESHOLD' : 'HEALTHY BUFFER'}).`,
                                targetIntent: 'inventory',
                                targetTabLabel: 'INVENTORY'
                              });
                            }}
                          >
                            {item.code}
                          </button>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{item.name}</div>
                        </td>
                        <td>
                          <span style={{ fontSize: '11px', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-secondary)' }}>
                            {item.category}
                          </span>
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{item.warehouseLocation}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{item.onHand} {item.uom}</td>
                        <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontSize: '12px' }}>{item.reserved} {item.uom}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: isLowStock ? '#dc2626' : '#059669', fontSize: '12.5px' }}>
                          {item.available} {item.uom}
                        </td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-secondary)' }}>
                          ₹{item.unitCost.toLocaleString('en-IN')}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '13px', color: 'var(--text-main)' }}>
                          ₹{(valuation / 100000).toFixed(2)}L
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {isLowStock ? (
                            <span className="status-pill warning" style={{ fontSize: '10.5px' }}>Low Stock</span>
                          ) : (
                            <span className="status-pill completed" style={{ fontSize: '10.5px' }}>Adequate</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab('inventory')}
                            title="Open in Warehouse Module"
                          >
                            <span>Yard</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 8. APPROVALS & GOVERNANCE AUDIT TRAIL
            ------------------------------------------------------------------- */}
        {activeCategory === 'approvals' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Approval Category</th>
                  <th>Project / PO Ref</th>
                  <th>Requester</th>
                  <th>Department</th>
                  <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                  <th>Triggered Rule</th>
                  <th>Decision Status</th>
                  <th>Timestamp</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredApprovals.map(appr => {
                    return (
                      <tr key={appr.id}>
                        <td style={{ fontWeight: 600, color: '#0284c7' }}>{appr.id}</td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{appr.type}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{appr.title}</div>
                        </td>
                        <td style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {appr.projectCode || 'N/A'}
                        </td>
                        <td style={{ fontSize: '12px', color: 'var(--text-main)' }}>{appr.requester}</td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{appr.department}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, fontSize: '12.5px' }}>
                          ₹{appr.amount.toLocaleString('en-IN')}
                        </td>
                        <td style={{ fontSize: '11px', color: 'var(--text-secondary)', maxWidth: '200px' }}>
                          {appr.triggeredRule}
                        </td>
                        <td>
                          <span className={`status-pill ${appr.status === 'Approved' ? 'completed' : (appr.status === 'Pending' ? 'warning' : 'negative')}`} style={{ fontSize: '10.5px' }}>
                            {appr.status}
                          </span>
                        </td>
                        <td style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{appr.timestamp}</td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab('approvals')}
                            title="Open Approvals Hub"
                          >
                            <span>Review</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 9. COST SAVINGS & GAINSHARING REPORT
            ------------------------------------------------------------------- */}
        {activeCategory === 'incentives' && (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Job Code</th>
                  <th>Project Name</th>
                  <th>Vertical</th>
                  <th style={{ textAlign: 'right' }}>Customer PO (₹)</th>
                  <th style={{ textAlign: 'right' }}>Mandated Cap (₹)</th>
                  <th style={{ textAlign: 'right' }}>Actual Cost (₹)</th>
                  <th style={{ textAlign: 'right' }}>Savings (₹)</th>
                  <th style={{ textAlign: 'center' }}>Incentive %</th>
                  <th style={{ textAlign: 'right' }}>Incentive Pool (₹)</th>
                  <th style={{ textAlign: 'right' }}>Retained Profit (₹)</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredIncentives.map(inc => {
                    return (
                      <tr key={inc.id}>
                        <td style={{ fontWeight: 700, color: '#0284c7' }}>{inc.projectCode}</td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '12.5px' }}>{inc.projectName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>PO: {inc.poNumber}</div>
                        </td>
                        <td style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{inc.vertical}</td>
                        <td style={{ textAlign: 'right', fontSize: '12px' }}>₹{(inc.poValue / 100000).toFixed(2)}L</td>
                        <td style={{ textAlign: 'right', fontSize: '12px' }}>₹{(inc.expenseLimit / 100000).toFixed(2)}L</td>
                        <td style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-secondary)' }}>₹{(inc.actualCost / 100000).toFixed(2)}L</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669', fontSize: '13px' }}>
                          ₹{inc.savingsAchieved.toLocaleString('en-IN')}
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 600 }}>{inc.incentivePercentage}%</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: '#d97706', fontSize: '12.5px' }}>
                          ₹{inc.incentiveAmount.toLocaleString('en-IN')}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#059669', fontSize: '13px' }}>
                          ₹{inc.retainedCompanyGain.toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span className={`status-pill ${inc.status === 'Disbursed' || inc.status === 'Director Approved' ? 'completed' : 'warning'}`} style={{ fontSize: '10.5px' }}>
                            {inc.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button 
                            className="btn-ghost"
                            style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '4px' }}
                            onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'incentives', projectCode: inc.projectCode })}
                            title="Open Gainsharing in Finance"
                          >
                            <span>Inspect</span>
                            <ArrowRight size={11} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}

        {/* -------------------------------------------------------------------
            SUB-VIEW: 10. SYSTEM AUDIT LOG (SERVER EVENTS)
            ------------------------------------------------------------------- */}
        {activeCategory === 'audit' && <AuditLogViewer />}

      </div>

      {/* =====================================================================
          6. LINE-ITEM INSPECTION DRAWER / MODAL
          ===================================================================== */}
      <NativeModalDialog
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        ariaLabelledBy="report-inspect-dialog-title"
        className="modal-card"
        style={{ maxWidth: '620px', width: '95vw', padding: 0 }}
      >
        {inspectItem && (
          <div
            style={{
              padding: '24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              maxHeight: '88vh',
              overflowY: 'auto'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: '11px', fontWeight: 600, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {inspectItem.type} Audit Inspection
                </span>
                <h1 id="report-inspect-dialog-title" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-main)', margin: '2px 0 0' }}>
                  {inspectItem.title}
                </h1>
              </div>
              <button 
                type="button"
                aria-label="Close inspection dialog"
                onClick={() => setInspectItem(null)}
                className="modal-close-btn"
              >
                ×
              </button>
            </div>

            {/* Plain-English Mathematical / Business Logic Explanation */}
            {inspectItem.mathExplanation && (
              <div 
                style={{
                  background: '#f8fafc',
                  border: '1px solid rgba(15, 23, 42, 0.08)',
                  borderRadius: 'var(--radius-md)',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px'
                }}
              >
                <Info size={16} color="#0284c7" style={{ marginTop: '2px', flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
                    Business Rule & Calculation Reasoning:
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px', lineHeight: 1.5 }}>
                    {inspectItem.mathExplanation}
                  </div>
                </div>
              </div>
            )}

            {/* Structured Key-Value Data Preview */}
            <div 
              style={{
                background: '#f8fafc',
                borderRadius: 'var(--radius-md)',
                padding: '12px 16px',
                maxHeight: '260px',
                overflowY: 'auto',
                fontSize: '11.5px',
                fontFamily: 'var(--font-family-mono)',
                color: 'var(--text-main)',
                lineHeight: 1.6,
                border: '1px solid rgba(15, 23, 42, 0.06)'
              }}
            >
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                {JSON.stringify(inspectItem.data, null, 2)}
              </pre>
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', paddingTop: '8px', borderTop: '1px solid rgba(15, 23, 42, 0.06)' }}>
              <button 
                className="btn-ghost"
                onClick={() => setInspectItem(null)}
                style={{ fontSize: '12px', padding: '6px 14px' }}
              >
                Close
              </button>
              {inspectItem.targetIntent && (
                <button 
                  type="button"
                  className="btn-lime"
                  onClick={() => {
                    const target = inspectItem.targetIntent!;
                    setInspectItem(null);
                    onNavigateToTab(target);
                  }}
                  style={{ fontSize: '12px', padding: '6px 16px', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>Open in {inspectItem.targetTabLabel || 'Target'} Module</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          </div>
        )}
      </NativeModalDialog>

    </div>
  );
};
