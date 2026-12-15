import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Provide lightweight browser storage globals for Node test execution
if (typeof (globalThis as any).localStorage === 'undefined') {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => { mem.set(k, String(v)); },
    removeItem: (k: string) => { mem.delete(k); },
    clear: () => { mem.clear(); },
  };
}
(globalThis as any).fetch = async () => ({
  ok: true,
  status: 200,
  json: async () => ({ ok: true, version: 1, updatedAt: new Date().toISOString() }),
});

import { generateDefaultStages, industrialStore } from '../src/services/store';
import { computeMultiLevelBudgetSummary } from '../src/services/budgetEngine';
import { buildProjectClosureReport } from '../src/services/closureReportEngine';
import { computeDocumentTaxSummary, isStatutoryTaxInvoice, resolveGstStateInfo } from '../src/utils/documentFormatting';
import { generateQrSvgDataUri } from '../src/utils/qrGenerator';
import { einvoiceService } from '../src/services/einvoiceService';
import { buildCsvContent, formatCsvField, sanitizeSpreadsheetCell } from '../src/utils/exportUtils';
import { filterApprovalsForRole, getRolePolicy } from '../src/services/rbac';
import { buildPoFallbackResult, matchCustomerFromText, parseCsvRows } from '../src/services/documentExtractor';
import { parseAndValidateBackupJson, sanitizeWorkspaceBackupSnapshot } from '../src/utils/backupUtils';
import { chooseBestFreeModelsForDocument } from '../server/aiConfig';
import type { UserRole } from '../src/types';

function signInAs(role: UserRole, name: string) {
  const snap = industrialStore.getWorkspaceSnapshot();
  const user: any = {
    id: `usr-${role.replace(/\s+/g, '-')}`,
    name,
    email: `${role.toLowerCase().replace(/\s+/g, '.')}@ligent.test`,
    role,
    assignedBusiness: 'ALL',
    designation: role,
    avatar: name.slice(0, 2).toUpperCase(),
    isActive: true,
  };
  industrialStore.hydrateAuthenticatedWorkspace(user, {
    user,
    directory: [user],
    state: snap,
    version: 1,
    updatedAt: new Date().toISOString(),
  } as any);
}

describe('Task 1.2 — Project Execution Sync, Zero Fake Starts & Closure Rules', () => {
  it('initializes generateDefaultStages cleanly at 0% with zero fake costs or proofs', () => {
    const stages = generateDefaultStages('Fabrication', undefined, false, ['Kavita M.'], 1000000);
    assert.ok(stages.length > 0);
    for (const st of stages) {
      assert.equal(st.status, 'Pending');
      assert.equal(st.actualCost, 0);
      assert.equal(st.committedCost, 0);
      for (const tk of st.tasks) {
        assert.equal(tk.completed, false);
        assert.equal(tk.proofAttachments, undefined);
      }
    }
  });

  it('starts converted PO projects honestly at 0% and syncs stages <-> planTasks <-> closure + incentives', () => {
    signInAs('Director', 'Andrew Forbat');

    const proj = industrialStore.convertPOToProject({
      poNumber: 'PO-TEST-102',
      customerName: 'Apex Heavy Engineering',
      projectName: 'Test Frame Machining',
      vertical: 'Fabrication',
      budgetApproved: 1000000,
      poValue: 1300000,
      owner: 'Vikram Menon',
      targetWeeks: 6,
      startDate: '2026-12-01',
    });

    assert.equal(proj.progressPercent, 0);
    assert.equal(proj.actualCost, 0);
    assert.equal(proj.committedCost, 0);
    assert.ok((proj.preProjectChecklist || []).every(c => c.status === 'Pending'));

    // Toggle an unproofed task and verify planTasks mirrors it
    const firstStage = proj.stages![0];
    const unproofedIdx = firstStage.tasks.findIndex(t => !t.proofRequired);
    if (unproofedIdx >= 0) {
      const tk = firstStage.tasks[unproofedIdx];
      const toggleRes = industrialStore.toggleStageTask(proj.id, firstStage.id, tk.id, 'Vikram Menon');
      assert.equal(toggleRes.success, true);
      const updated = industrialStore.getProjects().find(p => p.id === proj.id)!;
      const syncedPt = (updated.planTasks || []).find(pt => pt.title === tk.title);
      assert.equal(syncedPt?.status, 'Completed');
      assert.equal(syncedPt?.progressPercent, 100);
    }

    // Proof gate: advancing stage with incomplete proof-required task fails when bypassProofCheck is false
    const blockedAdvance = industrialStore.advanceProjectStage(proj.id, 'Vikram Menon', false);
    assert.equal(blockedAdvance.success, false);
    assert.equal(blockedAdvance.requiresProof, true);

    // Log completion across all plan tasks via logDailyTaskProgress -> syncs stages to 100%
    const liveProj = industrialStore.getProjects().find(p => p.id === proj.id)!;
    for (const pt of liveProj.planTasks || []) {
      industrialStore.logDailyTaskProgress(proj.id, pt.id, {
        status: 'Completed',
        progressPercent: 100,
        workCompleted: 'Verified in automated test',
        updatedBy: 'Vikram Menon',
      });
    }
    for (const chk of liveProj.preProjectChecklist || []) {
      industrialStore.updateChecklistItem(
        proj.id,
        chk.id,
        {
          status: 'Completed',
          documents: chk.requiresDocument
            ? [{ id: `d-${chk.id}`, name: 'gate-proof.pdf', type: 'document', uploadedAt: '2026-12-01 10:00', uploadedBy: 'Vikram Menon', size: '1.0 MB' }]
            : [],
        },
        'Vikram Menon'
      );
    }

    const doneProj = industrialStore.getProjects().find(p => p.id === proj.id)!;
    assert.equal(doneProj.progressPercent, 100);
    assert.ok((doneProj.stages || []).every(s => s.status === 'Completed'));

    // Non-Director SCO must stay Pending Review until Director approves
    signInAs('Project Manager', 'Vikram Menon');
    const pendingSco = industrialStore.addScopeChangeOrder({
      projectCode: doneProj.code,
      title: 'Extra Lifting Lugs',
      customerApprovalRef: 'APEX/SCO/09',
      costImpact: 100000,
      scheduleDaysImpact: 4,
      submittedBy: 'Vikram Menon',
    });
    assert.equal(pendingSco.status, 'Pending Review');
    assert.equal(industrialStore.getProjects().find(p => p.id === proj.id)!.budgetApproved, 1000000);

    // Project Manager CANNOT approve Director-tier Project Scope Change
    const scoAppr = industrialStore.getApprovals().find(a => a.metadata?.scoId === pendingSco.id)!;
    const pmScoAppr = industrialStore.resolveApproval(scoAppr.id, 'Approved', 'Trying self-approve', 'Vikram Menon');
    assert.equal(pmScoAppr.success, false);

    // Director approves SCO -> expands budget & target date
    signInAs('Director', 'Andrew Forbat');
    const apprRes = industrialStore.resolveApproval(scoAppr.id, 'Approved', 'Approved by MD', 'Andrew Forbat');
    assert.equal(apprRes.success, true, apprRes.message);
    assert.equal(industrialStore.getProjects().find(p => p.id === proj.id)!.budgetApproved, 1100000);

    // Issue settled customer invoice so statutory savings gates pass
    const invRes = industrialStore.createCustomerInvoice({
      projectIdOrCode: doneProj.id,
      milestoneTitle: 'Final Delivery',
      customerGstin: '27AAACB1234F1Z2',
      invoiceType: 'Tax Invoice',
      issueDate: '2026-12-10',
      dueDate: '2026-12-25',
      lineItems: [{ itemNo: 1, description: 'Machining Delivery', hsnSac: '8466', qty: 1, uom: 'Job', unitPrice: 1000000, taxRate: 18 }],
    });
    assert.equal(invRes.success, true, invRes.message);
    const inv = invRes.invoice!;
    industrialStore.markInvoicePaid(inv.id, 'UTR-TEST-01');

    // Non-Director cannot override closure gates
    signInAs('Project Manager', 'Vikram Menon');
    const pmOverride = industrialStore.closeProject(doneProj.id, {
      lessonsLearned: 'Good',
      deviationsSummary: 'None',
      overrideIncompleteGate: true,
    });
    assert.equal(pmOverride.success, false);

    // Director closes formally with client sign-off -> status Closed STILL keeps Cost-Saving Incentive eligible!
    signInAs('Director', 'Andrew Forbat');
    const closeRes = industrialStore.closeProject(doneProj.id, {
      clientSignOffRef: 'FAT-SIGN-102',
      lessonsLearned: 'Smooth build',
      deviationsSummary: 'None',
      closedBy: 'Andrew Forbat',
    });
    assert.equal(closeRes.success, true, `${closeRes.message}: ${(closeRes.warnings || []).join('; ')}`);
    const closedProj = industrialStore.getProjects().find(p => p.id === proj.id)!;
    assert.equal(closedProj.status, 'Closed');

    const savings = industrialStore.calculateProjectSavings(closedProj);
    assert.equal(savings.isOfficiallyDone, true);
    assert.equal(savings.isCostSavingApplied, true);
    assert.ok(savings.incentiveAmount > 0);
  });

  it('reconciles direct expenses in budgetEngine and PO liabilities in closureReportEngine', () => {
    const mockProj = {
      id: 'p-eng',
      code: 'LGT-ENG-99',
      name: 'Budget Audit Check',
      vertical: 'Fabrication' as const,
      customerName: 'Demo Client',
      owner: 'Vikram Menon',
      status: 'Active' as const,
      startDate: '2026-11-01',
      targetDate: '2026-12-30',
      budgetApproved: 500000,
      actualCost: 120000,
      committedCost: 80000,
      forecastCost: 500000,
      progressPercent: 50,
      currentMilestone: 'Assembly',
      teamMembers: ['Vikram Menon'],
    };

    const summary = computeMultiLevelBudgetSummary(
      mockProj,
      [],
      [{ id: 'po-1', poNumber: 'PO-1', supplierName: 'S1', projectCode: 'LGT-ENG-99', date: '2026-11-10', items: [], totalAmount: 80000, budgetCheck: { approvedBudget: 500000, spentBeforePO: 120000, resultingUtilization: 40, isOverBudget: false }, status: 'Issued' }],
      [{ id: 'e-1', projectCode: 'LGT-ENG-99', category: 'Site Travel', description: 'Site visit', amount: 25000, date: '2026-11-12', incurredBy: 'Vikram Menon' }],
      { defaultIncentivePercentage: 10, companyName: 'Ligent', companyGstin: '27AACCL8889K1ZN', companyStateCode: '27', marginFloor: 15, maxDiscountWithoutApproval: 5, budgetWarningThreshold: 80, budgetLockThreshold: 100, pmIprApprovalLimit: 100000, quotationPrefix: 'QT', invoicePrefix: 'INV' }
    );
    assert.equal(summary.departments[0].actual, 120000);
    assert.equal(summary.departments[0].committed, 80000);

    const report = buildProjectClosureReport({
      project: mockProj,
      quotations: [],
      customerPOs: [],
      iprs: [],
      expenses: [],
      invoices: [],
      changeOrders: [],
      documents: [],
      purchaseOrders: [{ id: 'po-1', poNumber: 'PO-1', supplierName: 'Tata Steel', projectCode: 'LGT-ENG-99', date: '2026-11-10', items: [], totalAmount: 80000, budgetCheck: { approvedBudget: 500000, spentBeforePO: 0, resultingUtilization: 16, isOverBudget: false }, status: 'Issued' }],
      threeWayMatches: [],
    });
    assert.equal(report.vendorPayablesTotal, 80000);
    assert.equal(report.vendorOutstandingLiabilities, 80000);
  });
});

describe('Task 1.3 — Sales Margin Locks, Customer Dedup & PO Kickoff', () => {
  it('blocks low-margin Draft quotes from becoming Sent via Share and re-triggers approval on edits', () => {
    signInAs('Sales Lead', 'Anand Kumar');
    const lead = industrialStore.addLead({
      companyName: 'Bharat Gears Test Ltd',
      contactPerson: 'Suresh Nair',
      email: 'suresh@bharatgears.test',
      phone: '+91 98220 11111',
      vertical: 'Fabrication',
      estimatedValue: 500000,
      stage: 'RFQ Received',
      owner: 'Anand Kumar (Sales Lead)',
      nextActionDate: '2026-12-20',
      notes: 'Gearbox housing',
    });

    // Draft quote with low margin (10% < 20% marginFloor)
    const draftQ = industrialStore.createQuotation({
      leadId: lead.id,
      customerName: lead.companyName,
      contactPerson: lead.contactPerson,
      vertical: 'Fabrication',
      status: 'Draft',
      date: '2026-12-10',
      validityDays: 30,
      items: [{ id: 'li-1', description: 'Gear Housing', uom: 'Nos', qty: 1, unitCost: 90000, unitPrice: 100000, totalCost: 90000, totalPrice: 100000, marginPercent: 10, taxRate: 18 }],
      subtotal: 100000,
      taxAmount: 18000,
      totalAmount: 118000,
      totalCost: 90000,
      grossMarginPercent: 10,
      discountPercent: 0,
      paymentTerms: 'Net 30',
      deliveryWeeks: 4,
      requiresCommercialApproval: false,
      costingVerified: true,
    });
    assert.equal(draftQ.status, 'Draft');
    assert.equal(industrialStore.getLeads().find(l => l.id === lead.id)!.stage, 'RFQ Received');

    // Attempt Draft -> Sent bypass via Share
    const commAttempt = industrialStore.logQuotationCommunication(draftQ.id, {
      channel: 'Email',
      recipient: 'Suresh Nair',
      recipientContact: 'suresh@bharatgears.test',
      messagePreview: 'Here is our quote',
      attachments: [],
      quotationVersion: draftQ.versionCode || draftQ.quotationNumber,
      status: 'Sent',
    });
    assert.equal(commAttempt, null);
    assert.equal(industrialStore.getQuotations().find(q => q.id === draftQ.id)!.status, 'Pending Approval');

    // Create R2 with compliant margin (25%) -> Sent, then edit discount to 20% (> 10% limit) -> drops back to Pending Approval
    const r2 = industrialStore.createQuotationRevision(
      draftQ.id,
      {
        items: [{ id: 'li-1', description: 'Gear Housing', uom: 'Nos', qty: 1, unitCost: 75000, unitPrice: 100000, totalCost: 75000, totalPrice: 100000, marginPercent: 25, taxRate: 18 }],
        discountPercent: 0,
        status: 'Sent',
      },
      'Revised pricing'
    )!;
    assert.equal(r2.status, 'Sent');

    const editRes = industrialStore.updateQuotation(r2.id, { discountPercent: 20 }, false);
    assert.equal(editRes.success, true);
    assert.equal(editRes.quotation?.status, 'Pending Approval');

    // Director approves exact R2 via metadata.quotationId
    signInAs('Director', 'Andrew Forbat');
    const qAppr = industrialStore.getApprovals().find(a => a.metadata?.quotationId === r2.id && a.status === 'Pending')!;
    const resAppr = industrialStore.resolveApproval(qAppr.id, 'Approved', 'Approved R2', 'Andrew Forbat');
    assert.equal(resAppr.success, true);
    assert.equal(industrialStore.getQuotations().find(q => q.id === r2.id)!.status, 'Approved');
    assert.equal(industrialStore.getQuotations().find(q => q.id === draftQ.id)!.status, 'Pending Approval');

    // Deduplicate customers by GSTIN and convert PO with -R2 suffix -> creates CustomerPO & marks Lead Won
    const cust1 = industrialStore.addCustomer({
      companyName: 'Bharat Gears Test Ltd',
      contactPerson: 'Suresh Nair',
      phone: '+91 98220 11111',
      email: 'suresh@bharatgears.test',
      gstin: '27AAACB9999K1Z5',
      pan: 'AAACB9999K',
      address: 'Pune MIDC',
      vertical: 'Fabrication',
      paymentTerms: 'Net 30',
      creditLimit: 0,
    });
    const custCountBefore = industrialStore.getCustomers().length;
    const proj = industrialStore.convertPOToProject({
      poNumber: 'PO-BGL-2026-01',
      quotationId: r2.id,
      quotationNumber: `${r2.quotationNumber}-R2`,
      customerName: 'Bharat Gears Test Ltd.',
      customerGstin: '27AAACB9999K1Z5',
      vertical: 'Fabrication',
      projectName: 'Bharat Gear Housing',
      budgetApproved: 75000,
      poValue: 100000,
      owner: 'Vikram Menon',
      targetWeeks: 4,
    });
    assert.equal(industrialStore.getCustomers().length, custCountBefore);
    assert.ok(cust1.id);
    assert.ok(industrialStore.getCustomerPOs().some(p => p.poNumber === 'PO-BGL-2026-01' && p.convertedProjectCode === proj.code));
    assert.equal(industrialStore.getLeads().find(l => l.id === lead.id)!.stage, 'Won');
  });
});

describe('Task 1.4 — Purchasing, Quote Matrix, GRN, 3-Way Match & Site Expenses', () => {
  it('reconciles tax-matched GRN, duplicate challans, 3-way match vendor billing, IPR invoice caps, supplier quotes, and site expenses', () => {
    industrialStore.clearSessionAndReset();
    signInAs('Director', 'Andrew Forbat');
    const proj = industrialStore.convertPOToProject({
      poNumber: 'PO-GRN-TEST-01',
      customerName: 'Apex Engineering',
      vertical: 'Fabrication',
      projectName: 'GRN & IPR Accounting Job',
      budgetApproved: 200000,
      poValue: 250000,
      owner: 'Vikram Menon',
      targetWeeks: 8,
    });

    // 1. Store-backed Supplier Quotes & Awarding
    signInAs('Procurement Officer', 'Karthik Rao');
    const q1 = industrialStore.addSupplierQuote({
      projectCode: proj.code,
      itemName: 'SS304 Gusset Plates',
      uom: 'MT',
      qty: 2,
      vendorName: 'SAIL Steel',
      unitPrice: 50000,
      leadTimeDays: 10,
      paymentTerms: '30 Days Net',
    });
    const q2 = industrialStore.addSupplierQuote({
      projectCode: proj.code,
      itemName: 'SS304 Gusset Plates',
      uom: 'MT',
      qty: 2,
      vendorName: 'Tata Steel',
      unitPrice: 48000,
      leadTimeDays: 6,
      paymentTerms: '15 Days Net',
    });
    assert.equal(q1.success && q2.success, true);

    const po = industrialStore.createPurchaseOrder({
      supplierName: 'Tata Steel',
      projectCode: proj.code,
      items: [{ itemId: 'i1', itemName: 'SS304 Gusset Plates', hsnSac: '7208', uom: 'MT', qty: 2, unitPrice: 48000, discountPercent: 0, taxRate: 18, total: 96000 }],
    })!;
    assert.ok(po);
    // Basic 96,000 + 18% GST = 113,280 committed on project
    assert.equal(po.totalAmount, 113280);
    assert.equal(industrialStore.getProjects().find(p => p.id === proj.id)!.committedCost, 113280);

    const awardRes = industrialStore.awardSupplierQuote(q2.quote!.id, po.poNumber);
    assert.equal(awardRes.success, true);
    assert.equal(industrialStore.getSupplierQuotes().find(q => q.id === q1.quote!.id)!.status, 'Archived');

    // 2. GRN validation & exact tax-matched cost release
    const badReject = industrialStore.createGoodsReceiptNote({
      poNumber: po.poNumber,
      supplierName: 'Tata Steel',
      challanNumber: 'DC-TS-01',
      warehouseLocation: 'Peenya Yard',
      receivedBy: 'Gururaj P.',
      items: [{ itemName: 'SS304 Gusset Plates', orderedQty: 2, receivedQty: 2, acceptedQty: 1, rejectedQty: 1 }],
    });
    assert.equal(badReject.success, false);

    const goodGrn = industrialStore.createGoodsReceiptNote({
      poNumber: po.poNumber,
      supplierName: 'Tata Steel',
      challanNumber: 'DC-TS-01',
      warehouseLocation: 'Peenya Yard',
      receivedBy: 'Gururaj P.',
      items: [{ itemName: 'SS304 Gusset Plates', orderedQty: 2, receivedQty: 2, acceptedQty: 2, rejectedQty: 0 }],
    });
    assert.equal(goodGrn.success, true);
    const updatedProj = industrialStore.getProjects().find(p => p.id === proj.id)!;
    assert.equal(updatedProj.committedCost, 0);
    assert.equal(updatedProj.actualCost, 113280);
    const invItem = industrialStore.getInventory().find(i => i.name === 'SS304 Gusset Plates')!;
    assert.equal(invItem.unitCost, 48000); // inventory valuation excludes recoverable GST

    // Duplicate challan blocked
    const dupGrn = industrialStore.createGoodsReceiptNote({
      poNumber: po.poNumber,
      supplierName: 'Tata Steel',
      challanNumber: 'DC-TS-01',
      warehouseLocation: 'Peenya Yard',
      receivedBy: 'Gururaj P.',
      items: [{ itemName: 'SS304 Gusset Plates', orderedQty: 2, receivedQty: 1, acceptedQty: 1, rejectedQty: 0 }],
    });
    assert.equal(dupGrn.success, false);

    // 3. 3-Way Match Vendor Bill Entry + Credit Note + Finance-only Settlement
    const match = industrialStore.getThreeWayMatches().find(m => m.poNumber === po.poNumber)!;
    assert.equal(match.uom, 'MT');
    const billWithRateOvercharge = industrialStore.recordVendorBillForThreeWayMatch(match.id, {
      supplierInvoiceNumber: 'INV-TS-889',
      invoiceBilledQty: 2,
      invoiceBilledRate: 51000,
    });
    assert.equal(billWithRateOvercharge.success, true);
    assert.equal(billWithRateOvercharge.record?.status, 'Discrepancy Flagged');

    // Procurement cannot approve or pay 3-way match
    assert.equal(industrialStore.applyThreeWayCreditNote(match.id).success, false);
    signInAs('Finance Lead', 'Meera Joshi');
    assert.equal(industrialStore.approveThreeWayMatchPayment(match.id).success, false); // blocked while discrepant
    assert.equal(industrialStore.applyThreeWayCreditNote(match.id).success, true);
    assert.equal(industrialStore.approveThreeWayMatchPayment(match.id).success, true);

    // 4. Site Expense safeguards (rejects fake receipt, budget breach & duplicates)
    const fakeRec = industrialStore.addProjectExpense({
      projectCode: proj.code,
      category: 'Transport & Logistics',
      amount: 10000,
      vendorName: 'KPN Freight',
      billNumber: 'LR-100',
      notes: 'Freight',
      receiptUrl: 'Receipt_Scan_Oct26.pdf',
    });
    assert.equal(fakeRec.success, false);

    const breachExp = industrialStore.addProjectExpense({
      projectCode: proj.code,
      category: 'Transport & Logistics',
      amount: 120000, // 113,280 + 120,000 > 200,000 budgetApproved
      vendorName: 'KPN Freight',
      billNumber: 'LR-101',
      notes: 'Heavy crane',
      receiptUrl: 'kpn-lr-101.pdf',
    });
    assert.equal(breachExp.success, false);

    const validExp = industrialStore.addProjectExpense({
      projectCode: proj.code,
      category: 'Transport & Logistics',
      amount: 10000,
      vendorName: 'KPN Freight',
      billNumber: 'LR-101',
      notes: 'Site delivery',
      receiptUrl: 'kpn-lr-101.pdf',
    });
    assert.equal(validExp.success, true);

    const dupExp = industrialStore.addProjectExpense({
      projectCode: proj.code,
      category: 'Transport & Logistics',
      amount: 5000,
      vendorName: 'KPN Freight',
      billNumber: 'LR-101',
      notes: 'Duplicate',
      receiptUrl: 'kpn-lr-101b.pdf',
    });
    assert.equal(dupExp.success, false);

    // 5. IPR invoice logging overrun & payment cap
    signInAs('Project Manager', 'Vikram Menon');
    const iprRes = industrialStore.createIpr({
      projectIdOrCode: proj.id,
      department: 'Fabrication',
      responsiblePerson: 'Vikram Menon',
      category: 'Consumables',
      description: 'Welding Electrodes E7018',
      qty: 10,
      uom: 'Boxes',
      estimatedRate: 2000, // 20,000 total (< 80% with 123,280 -> 143,280 / 200k = 71.6%)
      requiredDate: '2027-01-15',
      justification: 'Shop floor Welding',
    });
    assert.equal(iprRes.success, true);
    signInAs('Director', 'Andrew Forbat');
    const iprAppr = industrialStore.getApprovals().find(a => a.metadata?.iprId === iprRes.ipr!.id)!;
    assert.equal(industrialStore.resolveApproval(iprAppr.id, 'Approved', 'OK', 'Andrew Forbat').success, true);

    signInAs('Procurement Officer', 'Karthik Rao');
    const invTooHigh = industrialStore.recordIprProcurementInvoice(iprRes.ipr!.id, {
      vendorName: 'ESAB India',
      purchaseInvoiceNumber: 'ESAB-99',
      invoiceDate: '2026-12-12',
      actualCost: 90000,
      taxAmount: 10000,
      totalInvoiceAmount: 100000, // pushes actualCost over 200k cap
    });
    assert.equal(invTooHigh.success, false);

    const invOk = industrialStore.recordIprProcurementInvoice(iprRes.ipr!.id, {
      vendorName: 'ESAB India',
      purchaseInvoiceNumber: 'ESAB-100',
      invoiceDate: '2026-12-12',
      actualCost: 15000,
      taxAmount: 2700,
      totalInvoiceAmount: 17700,
    });
    assert.equal(invOk.success, true);

    // Procurement cannot Verify & Pay
    assert.equal(industrialStore.verifyAndPayIpr(iprRes.ipr!.id, { paymentDate: '2026-12-13', transactionRef: 'UTR-1', paymentMode: 'NEFT', paidAmount: 17700 }).success, false);
    signInAs('Finance Lead', 'Meera Joshi');
    // Cannot pay more than invoice total
    assert.equal(industrialStore.verifyAndPayIpr(iprRes.ipr!.id, { paymentDate: '2026-12-13', transactionRef: 'UTR-1', paymentMode: 'NEFT', paidAmount: 25000 }).success, false);
    assert.equal(industrialStore.verifyAndPayIpr(iprRes.ipr!.id, { paymentDate: '2026-12-13', transactionRef: 'UTR-1', paymentMode: 'NEFT', paidAmount: 17700 }).success, true);
  });
});

describe('Task 1.5 — GST Math, Proforma Exclusion, E-Invoice JSON & Offline QR', () => {
  it('splits odd-paisa CGST/SGST accurately and infers interstate unregistered addresses correctly', () => {
    // 5.61 * 18% = 1.0098 -> 101 paise total tax -> CGST 0.50 + SGST 0.51 = 1.01
    const oddLocal = computeDocumentTaxSummary(
      [{ qty: 1, rate: 5.61, discountPercent: 0, taxRate: 18 }],
      '27',
      '27'
    );
    assert.equal(oddLocal.isLocal, true);
    assert.equal(oddLocal.cgstTotal, 0.5);
    assert.equal(oddLocal.sgstTotal, 0.51);
    assert.equal(oddLocal.totalTax, 1.01);
    assert.equal(Number((oddLocal.cgstTotal + oddLocal.sgstTotal).toFixed(2)), oddLocal.totalTax);

    // Unregistered buyer in Bengaluru should infer Karnataka ('29') -> IGST, not Maharashtra ('27')
    const buyerState = resolveGstStateInfo('', undefined, undefined, '27', 'Peenya Industrial Area, Bengaluru');
    assert.equal(buyerState.code, '29');
    const igstSummary = computeDocumentTaxSummary([{ qty: 1, rate: 100000, taxRate: 18 }], '27', buyerState.code);
    assert.equal(igstSummary.isLocal, false);
    assert.equal(igstSummary.cgstTotal, 0);
    assert.equal(igstSummary.sgstTotal, 0);
    assert.equal(igstSummary.igstTotal, 18000);
  });

  it('generates offline vector SVG QR codes and multi-slab IGST/CGST NIC JSON while blocking Proforma E-Invoicing', async () => {
    industrialStore.clearSessionAndReset();
    signInAs('Finance Lead', 'Meera Joshi');

    const proj = industrialStore.convertPOToProject({
      poNumber: 'PO-EIN-2026-01',
      customerName: 'JSW Steel Ballari',
      customerGstin: '29AAACJ4321K1Z8',
      vertical: 'Fabrication',
      projectName: 'Ballari Kiln Shell',
      budgetApproved: 400000,
      poValue: 500000,
      owner: 'Vikram Menon',
      targetWeeks: 8,
    });

    // Proforma Invoice does not appear in statutory metrics and converts cleanly with FY suffix + Converted lock
    industrialStore.updateSystemSettings({ invFySuffix: '/26-27' });
    const piRes = industrialStore.createCustomerInvoice({
      projectIdOrCode: proj.id,
      invoiceType: 'Proforma Invoice',
      milestoneTitle: 'Advance Proforma',
      customerGstin: '29AAACJ4321K1Z8',
      customerAddress: 'Toranagallu, Ballari, Karnataka',
      lineItems: [{ description: 'Kiln Shell Fabrication', hsnSac: '998898', uom: 'Set', qty: 1, rate: 200000, discountPercent: 0, taxRate: 18 }],
      issueDate: '2026-12-10',
      dueDate: '2026-12-20',
    });
    assert.equal(piRes.success, true);
    assert.equal(isStatutoryTaxInvoice(piRes.invoice!), false);
    assert.equal(industrialStore.getBusinessMetricsSummary().group.totalIncome, 0);

    // Reject E-Invoice on Proforma directly
    await assert.rejects(() =>
      einvoiceService.generateEInvoiceAndEwayBill({
        invoice: piRes.invoice!,
        sellerGstin: '27AACCL8889K1ZN',
        sellerLegalName: 'Ligent Machines Pvt. Ltd.',
        sellerAddress: 'Moi, Pune - 410501, Maharashtra',
        sellerPincode: '410501',
        sellerStateCode: '27',
        buyerGstin: '29AAACJ4321K1Z8',
        buyerAddress: 'Ballari, Karnataka',
        buyerPincode: '583275',
        buyerStateCode: '29',
        hsnCode: '998898',
        itemDescription: 'Kiln Shell Fabrication',
        generateEwayBill: false,
      })
    );

    // Convert PI -> Tax Invoice (marks PI Converted, preserves balance without doubling, appends /26-27)
    const convRes = industrialStore.convertProformaToTaxInvoice(piRes.invoice!.id);
    assert.equal(convRes.success, true);
    assert.ok(convRes.invoice!.invoiceNumber.endsWith('/26-27'));
    assert.equal(industrialStore.getInvoices().find(i => i.id === piRes.invoice!.id)!.status, 'Converted');
    assert.equal(industrialStore.getInvoices().find(i => i.id === piRes.invoice!.id)!.balanceDue, 0);

    // Cannot over-bill beyond PO value ceiling (non-Director)
    const overBillRes = industrialStore.createCustomerInvoice({
      projectIdOrCode: proj.id,
      invoiceType: 'Tax Invoice',
      milestoneTitle: 'Excess Overbill',
      lineItems: [{ description: 'Excess Claim', hsnSac: '998898', uom: 'Set', qty: 1, rate: 500000, discountPercent: 0, taxRate: 18 }],
      issueDate: '2026-12-11',
      dueDate: '2026-12-25',
    });
    assert.equal(overBillRes.success, false);

    // Collect partial payment + TDS cleanly; reject over-collection > balanceDue
    const taxInv = convRes.invoice!;
    const badPay = industrialStore.recordCustomerInvoicePayment(taxInv.id, {
      amount: taxInv.totalAmount + 500,
      paymentDate: '2026-12-12',
      paymentMode: 'NEFT',
      transactionRef: 'UTR-OVERPAY',
    });
    assert.equal(badPay.success, false);

    const tdsPay = industrialStore.recordCustomerInvoicePayment(taxInv.id, {
      amount: 232000,
      tdsDeducted: 4000,
      paymentDate: '2026-12-12',
      paymentMode: 'NEFT',
      transactionRef: 'UTR-TDS-OK',
    });
    assert.equal(tdsPay.success, true);
    assert.equal(industrialStore.getInvoices().find(i => i.id === taxInv.id)!.status, 'Paid');

    // Generate E-Invoice for interstate KA buyer (29) vs MH seller (27) -> IgstVal > 0, CgstVal = 0, local SVG QR (no external network URL)
    const eInvRes = await einvoiceService.generateEInvoiceAndEwayBill({
      invoice: taxInv,
      sellerGstin: '27AACCL8889K1ZN',
      sellerLegalName: 'Ligent Machines Pvt. Ltd.',
      sellerAddress: 'Moi, Pune - 410501, Maharashtra',
      sellerPincode: '410501',
      sellerStateCode: '27',
      buyerGstin: '29AAACJ4321K1Z8',
      buyerAddress: 'Toranagallu, Ballari, Karnataka',
      buyerPincode: '583275',
      buyerStateCode: '29',
      hsnCode: '998898',
      itemDescription: 'Kiln Shell Fabrication',
      generateEwayBill: true,
      distanceKm: 420,
    });
    assert.equal(eInvRes.success, true);
    assert.ok(eInvRes.signedQrCode.startsWith('data:image/svg+xml;utf8,'));
    assert.equal(eInvRes.signedQrCode.includes('api.qrserver.com'), false);
    const nic = JSON.parse(eInvRes.nicPayloadJson);
    assert.equal(nic.ValDtls.IgstVal, 36000);
    assert.equal(nic.ValDtls.CgstVal, 0);
    assert.equal(eInvRes.ewayBillRecord?.igstAmount, 36000);

    // Offline QR utility directly generates crisp SVG
    const directQr = generateQrSvgDataUri('IRN:TEST|VAL:236000');
    assert.ok(directQr.startsWith('data:image/svg+xml;utf8,'));
  });
});

describe('Task 2.1 — Honest Zero-Baseline Analytics & Expense Rings', () => {
  it('returns strictly zero baselines and empty recommendations when workspace has no transactions', () => {
    industrialStore.clearSessionAndReset();
    signInAs('Director', 'Andrew Forbat');

    const summary = industrialStore.getBusinessMetricsSummary();
    assert.equal(summary.group.totalIncome, 0);
    assert.equal(summary.group.totalExpense, 0);
    assert.equal(summary.group.avgMarginPercent, 0);
    assert.ok(summary.verticals.every(v => v.marginPercent === 0 && v.invoicedRevenue === 0));

    const cf = industrialStore.getDynamicCashflow('7d', 'ALL');
    assert.equal(cf.totalBalance, 0);
    assert.ok(cf.points.every(p => p.income === 0 && p.expense === 0));

    const expBreak = industrialStore.getDynamicExpenseBreakdown('Month', 'ALL');
    assert.equal(expBreak.totalExpense, 0);
    assert.ok(expBreak.categories.every(c => c.percent === 0 && c.rawAmount === 0));

    const exec = industrialStore.getExecutiveAnalytics('fy', 'ALL');
    assert.equal(exec.kpis.totalInvoicedRevenue, 0);
    assert.equal(exec.kpis.netProfit, 0);
    assert.equal(exec.kpis.netMarginPercent, 0);
    assert.equal(exec.kpis.quoteWinRatePercent, 0);
    assert.equal(exec.kpis.averageDealSize, 0);
    assert.equal(exec.kpis.avgDsoDays, 0);
    assert.equal(exec.topClients.length, 0);
    assert.equal(exec.receivablesAging.totalReceivables, 0);
    assert.equal(exec.receivablesAging.highRiskInvoices.length, 0);
    assert.equal(exec.dormantYardStockValue, 0);
    assert.equal(exec.dormantItemsCount, 0);
    assert.equal(exec.recommendations.length, 0);
  });
});

describe('Task 2.2 — Safe Spreadsheet Exports & Role Report Redaction', () => {
  it('neutralizes CSV/XLSX formula injection prefixes and quotes RFC-4180 fields cleanly', () => {
    assert.equal(sanitizeSpreadsheetCell('=CMD|"/C calc"!A0'), "'=CMD|\"/C calc\"!A0");
    assert.equal(sanitizeSpreadsheetCell('+1+2'), "'+1+2");
    assert.equal(sanitizeSpreadsheetCell('-2+3'), "'-2+3");
    assert.equal(sanitizeSpreadsheetCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
    assert.equal(sanitizeSpreadsheetCell('\t=1+1'), "'\t=1+1");
    assert.equal(sanitizeSpreadsheetCell('\r+1'), "'\r+1");
    assert.equal(sanitizeSpreadsheetCell('  =HYPERLINK("http://bad")'), "'  =HYPERLINK(\"http://bad\")");
    assert.equal(sanitizeSpreadsheetCell(-12500), -12500);
    assert.equal(formatCsvField('Acme, "Steel" Works'), '"Acme, ""Steel"" Works"');

    const csv = buildCsvContent(
      ['Name', 'FormulaAttempt', 'NetProfit'],
      [['Ligent "Pune", Pvt', '=1+1', -50000]]
    );
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('"Ligent ""Pune"", Pvt"'));
    assert.ok(csv.includes('"\'=1+1"'));
    assert.ok(csv.includes('"-50000"'));
  });

  it('enforces Admin financial redaction and allows Audit Log report access for Director & Admin', () => {
    const adminPolicy = getRolePolicy('Admin');
    assert.equal(adminPolicy.capabilities.canViewFinancialMargins, false);
    assert.ok(adminPolicy.allowedReportCategories.includes('audit'));
    assert.ok(getRolePolicy('Director').allowedReportCategories.includes('audit'));
    assert.equal(getRolePolicy('Sales Lead').allowedReportCategories.includes('audit'), false);

    const sampleApprovals: any[] = [
      { id: 'A1', type: 'Discount & Margin', department: 'Sales', status: 'Pending' },
      { id: 'A2', type: 'Material Allocation', department: 'Projects', status: 'Pending' },
    ];
    assert.equal(filterApprovalsForRole(sampleApprovals, 'Admin').length, 0);
    assert.equal(filterApprovalsForRole(sampleApprovals, 'Sales Lead').length, 1);
    assert.equal(filterApprovalsForRole(sampleApprovals, 'Director').length, 2);
  });
});

describe('Task 2.3 — Hardened AI Document Extraction & Routing', () => {
  it('never clones Quotation items into buildPoFallbackResult when PO yields 0 detected items', () => {
    const sampleQuote: any = {
      id: 'qt-x',
      quotationNumber: 'QTN-X',
      customerName: 'Thermax Pune Ltd',
      customerEmail: 'buyer@thermaxglobal.com',
      paymentTerms: 'Net 30',
      deliveryWeeks: 4,
      discountPercent: 0,
      items: [
        { id: 'qi-1', description: 'Boiler Drum Shell', uom: 'Nos', qty: 2, unitPrice: 500000, taxRate: 18 },
      ],
    };
    const res = buildPoFallbackResult({
      text: 'PO Number: PO-EMPTY-001\nConfirmed purchase order attached as scan.',
      rows: [],
      sheets: [],
      fileName: 'scan_only.pdf',
      formatLabel: 'PDF',
      quotation: sampleQuote,
      customers: [],
    });

    assert.equal(res.items.length, 0);
    assert.equal(res.orderValue, 0);
    assert.ok(res.missingFields.some(f => /0 items detected/i.test(f)));
    assert.ok(res.differenceFlags.some(f => /0 PO line items/i.test(f)));
  });

  it('prevents generic single-word customer false positives and parses RFC-4180 multiline CSV cleanly', () => {
    const customers: any[] = [
      { id: 'c1', companyName: 'Apex Steel & Engineering Works Pvt Ltd', email: 'rfq@apexsteel.in', gstin: '27AAACA1111A1Z5' },
      { id: 'c2', companyName: 'Bharat Heavy Precisions Ltd', email: 'proc@gmail.com', gstin: '29AAACB2222B1Z2' },
    ];
    // Generic corporate words ("Steel", "Engineering", "Works", "Heavy") must NOT falsely match
    assert.equal(
      matchCustomerFromText('RFQ for Steel Engineering Works Heavy Plates Ltd', customers, 'someone@gmail.com', ''),
      undefined
    );
    // Exact GSTIN or unambiguous distinctive company name matches reliably
    assert.equal(
      matchCustomerFromText('Inquiry with GSTIN 27AAACA1111A1Z5', customers, '', '')?.id,
      'c1'
    );
    assert.equal(
      matchCustomerFromText('Purchase inquiry from Apex Steel for turbine housing', customers, '', '')?.id,
      'c1'
    );

    const parsed = parseCsvRows('\uFEFFItem,Specs,Qty\r\n"Box ""Main"" Girder","Roll 40mm\nStress Relieved",2\r\n"Flange; DN50","IS 2062",4');
    assert.equal(parsed.length, 3);
    assert.equal(parsed[1][0], 'Box "Main" Girder');
    assert.equal(parsed[1][1], 'Roll 40mm\nStress Relieved');
    assert.equal(parsed[2][0], 'Flange; DN50');
  });

  it('routes vision, spreadsheet, digital document, and text messages to distinct specialized free models', () => {
    const visionPlan = chooseBestFreeModelsForDocument({
      documentType: 'po',
      formatLabel: 'IMAGE',
      rawTextLength: 0,
      hasImages: true,
      routingMode: 'auto_by_file',
      manualModel: '',
      freeModelsOnly: true,
    });
    const sheetPlan = chooseBestFreeModelsForDocument({
      documentType: 'rfq',
      formatLabel: 'XLSX',
      rawTextLength: 4200,
      hasImages: false,
      routingMode: 'auto_by_file',
      manualModel: '',
      freeModelsOnly: true,
    });
    const pdfPlan = chooseBestFreeModelsForDocument({
      documentType: 'quotation',
      formatLabel: 'PDF',
      rawTextLength: 6000,
      hasImages: false,
      routingMode: 'auto_by_file',
      manualModel: '',
      freeModelsOnly: true,
    });
    const msgPlan = chooseBestFreeModelsForDocument({
      documentType: 'inquiry',
      formatLabel: 'TEXT',
      rawTextLength: 450,
      hasImages: false,
      routingMode: 'auto_by_file',
      manualModel: '',
      freeModelsOnly: true,
    });

    assert.equal(visionPlan.primaryModel, 'nvidia/nemotron-3.5-super-vl:free');
    assert.equal(sheetPlan.primaryModel, 'recursive/flint-v1.1:free');
    assert.equal(pdfPlan.primaryModel, 'google/gemma-4-31b-it:free');
    assert.equal(msgPlan.primaryModel, 'google/gemma-4-26b-a4b-it:free');
  });
});

describe('Task 3.1 — Backup Secret Stripping, Schema Validation & Workspace Save', () => {
  it('strips GSP secrets from exported backups and validates required collections strictly', () => {
    const rawSnapshot: any = {
      projects: [],
      quotations: [],
      customers: [],
      leads: [],
      invoices: [],
      purchaseOrders: [],
      systemSettings: { marginFloor: 20 },
      einvoiceConfig: {
        gstin: '27AACCL8889K1ZN',
        clientSecret: 'super-secret-value',
        authKey: 'secret-auth-key',
        password: 'gsp-password',
      },
    };
    const sanitized = sanitizeWorkspaceBackupSnapshot(rawSnapshot);
    assert.equal(sanitized.einvoiceConfig.clientSecret, undefined);
    assert.equal(sanitized.einvoiceConfig.authKey, undefined);
    assert.equal(sanitized.einvoiceConfig.password, undefined);
    assert.equal(sanitized.einvoiceConfig.gstin, '27AACCL8889K1ZN');

    const badSchema = parseAndValidateBackupJson(JSON.stringify({ state: { projects: 'not-array' } }));
    assert.equal(badSchema.valid, false);
    assert.ok(badSchema.error && /projects/i.test(badSchema.error));

    const validSchema = parseAndValidateBackupJson(JSON.stringify({ state: sanitized }));
    assert.equal(validSchema.valid, true);
    assert.ok(validSchema.state);
  });

  it('persists workspace updates cleanly via saveWorkspaceStateNow', async () => {
    industrialStore.clearSessionAndReset();
    signInAs('Director', 'Andrew Forbat');
    const saveRes = await industrialStore.saveWorkspaceStateNow();
    assert.equal(saveRes.ok, true);
  });
});
