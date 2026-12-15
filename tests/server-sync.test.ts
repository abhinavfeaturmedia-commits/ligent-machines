import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterSnapshotForUser, mergeWorkspaceChanges } from '../api/workspace/state.js';
import { createCleanWorkspaceSnapshot } from '../server/workspaceDefaults.js';
import type { AuthenticatedStaffUser } from '../server/security.js';

function makeUser(overrides: Partial<AuthenticatedStaffUser>): AuthenticatedStaffUser {
  return {
    id: 'usr-1',
    name: 'Test User',
    email: 'test@ligentmachines.com',
    role: 'Director',
    assignedBusiness: 'ALL',
    designation: 'Tester',
    avatar: 'TU',
    isActive: true,
    ...overrides,
  };
}

describe('Server Sync, Concurrency & RBAC Governance (api/workspace/state)', () => {
  it('preserves Director and cross-division notifications when a division-scoped user saves', () => {
    const base = createCleanWorkspaceSnapshot();
    base.notifications = [
      { id: 'n-dir', recipientRole: 'Director', title: 'Director Only Alert', read: false },
      {
        id: 'n-civ',
        recipientRole: 'All',
        title: 'Civil Alert',
        read: false,
        metadata: { vertical: 'Civil Construction' },
      },
      {
        id: 'n-fab',
        recipientRole: 'All',
        title: 'Fab Alert',
        read: false,
        metadata: { vertical: 'Fabrication' },
      },
    ];

    const fabSup = makeUser({
      id: 'usr-fab',
      name: 'Kavita M.',
      role: 'Shop Supervisor',
      assignedBusiness: 'Fabrication',
    });

    const filteredForSup = filterSnapshotForUser(base, fabSup);
    assert.equal(filteredForSup.notifications.some((n) => n.id === 'n-dir'), false);
    assert.equal(filteredForSup.notifications.some((n) => n.id === 'n-civ'), false);
    assert.equal(filteredForSup.notifications.some((n) => n.id === 'n-fab'), true);

    // Supervisor marks n-fab as read and adds n-fab-2, then saves their filtered view
    const incoming = {
      notifications: [
        { ...filteredForSup.notifications[0], read: true },
        {
          id: 'n-fab-2',
          recipientRole: 'All',
          title: 'New Fab Alert',
          read: false,
          metadata: { vertical: 'Fabrication' },
        },
      ],
    };

    const merged = mergeWorkspaceChanges(base, incoming, fabSup);
    assert.equal(merged.notifications.some((n) => n.id === 'n-dir'), true, 'Director notification preserved');
    assert.equal(merged.notifications.some((n) => n.id === 'n-civ'), true, 'Cross-division notification preserved');
    assert.equal(merged.notifications.find((n) => n.id === 'n-fab')?.read, true, 'Scoped update applied');
    assert.equal(merged.notifications.some((n) => n.id === 'n-fab-2'), true, 'New notification appended');
  });

  it('merges global arrays by ID instead of blindly dropping concurrent additions from other users', () => {
    const base = createCleanWorkspaceSnapshot();
    base.customers = [
      { id: 'cust-1', companyName: 'Tata Projects Ltd' },
      { id: 'cust-concurrent', companyName: 'Concurrent Added Client' },
    ];
    const salesUser = makeUser({ role: 'Sales Lead', assignedBusiness: 'ALL' });

    const merged = mergeWorkspaceChanges(
      base,
      {
        customers: [
          { id: 'cust-1', companyName: 'Tata Projects Ltd' },
          { id: 'cust-2', companyName: 'New Local Client' },
        ],
      },
      salesUser
    );

    const ids = merged.customers.map((c) => c.id);
    assert.ok(ids.includes('cust-1'));
    assert.ok(ids.includes('cust-2'));
    assert.ok(ids.includes('cust-concurrent'));
  });

  it('prevents Admin from modifying Director financial thresholds while allowing company profile edits', () => {
    const base = createCleanWorkspaceSnapshot();
    const admin = makeUser({ id: 'usr-adm', name: 'Vikram Sethi', role: 'Admin', assignedBusiness: 'ALL' });

    const merged = mergeWorkspaceChanges(
      base,
      {
        defaultIncentivePercentage: 95,
        systemSettings: {
          ...base.systemSettings,
          marginFloor: 1,
          maxDiscountWithoutApproval: 99,
          budgetWarningThreshold: 99,
          budgetLockThreshold: 500,
          pmIprApprovalLimit: 99999999,
          companyPhone: '+91 98902 48118',
        },
      },
      admin
    );

    assert.equal(merged.defaultIncentivePercentage, 20);
    assert.equal(merged.systemSettings.marginFloor, 20);
    assert.equal(merged.systemSettings.maxDiscountWithoutApproval, 10);
    assert.equal(merged.systemSettings.budgetWarningThreshold, 80);
    assert.equal(merged.systemSettings.budgetLockThreshold, 100);
    assert.equal(merged.systemSettings.pmIprApprovalLimit, 100000);
    assert.equal(merged.systemSettings.companyPhone, '+91 98902 48118');
  });

  it('blocks non-Director roles from approving quotations or Director-tier approvals on server', () => {
    const base = createCleanWorkspaceSnapshot();
    base.quotations = [
      { id: 'qt-1', quotationNumber: 'LGT-QT-2026-001', status: 'Pending Approval', grossMarginPercent: 12, discountPercent: 15, costingVerified: false },
    ];
    base.approvals = [
      { id: 'appr-1', type: 'Discount & Margin', status: 'Pending', requester: 'Anand Kumar', amount: 500000 },
      { id: 'appr-2', type: 'Internal Purchase Request (IPR)', status: 'Pending', requester: 'Kavita M.', amount: 250000, metadata: { requiredApproverRole: 'Director' } },
    ];

    const salesLead = makeUser({ id: 'usr-sl', name: 'Anand Kumar', role: 'Sales Lead', assignedBusiness: 'ALL' });
    const pm = makeUser({ id: 'usr-pm', name: 'Naresh G.', role: 'Project Manager', assignedBusiness: 'ALL' });

    const afterSalesAttempt = mergeWorkspaceChanges(
      base,
      {
        quotations: [{ ...base.quotations[0], status: 'Approved' }],
        approvals: [
          { ...base.approvals[0], status: 'Approved', reviewedBy: 'Anand Kumar' },
          base.approvals[1],
        ],
      },
      salesLead
    );
    assert.equal(afterSalesAttempt.quotations[0].status, 'Pending Approval');
    assert.equal(afterSalesAttempt.approvals[0].status, 'Pending');

    const afterPmAttempt = mergeWorkspaceChanges(
      base,
      {
        approvals: [
          base.approvals[0],
          { ...base.approvals[1], status: 'Approved', reviewedBy: 'Naresh G.' },
        ],
      },
      pm
    );
    assert.equal(afterPmAttempt.approvals[1].status, 'Pending');
  });
});
