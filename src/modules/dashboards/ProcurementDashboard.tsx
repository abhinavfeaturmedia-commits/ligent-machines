import React from 'react';
import {
  Briefcase,
  Layers,
  Lock,
  Truck,
  Plus,
  ArrowRight,
  Building2,
  PackageCheck,
  AlertTriangle
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { BusinessScope, NavigationIntent } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { HorizontalBarsCard, StackedHealthCard } from '../../components/dashboards/RoleCharts';

interface ProcurementDashboardProps {
  businessScope: BusinessScope;
  onNavigateToTab: (target: NavigationIntent | any) => void;
}

export const ProcurementDashboard: React.FC<ProcurementDashboardProps> = ({
  businessScope,
  onNavigateToTab
}) => {
  const currentUser = industrialStore.getCurrentUser();
  const projects = industrialStore.getProjects();
  const purchaseOrders = industrialStore.getPurchaseOrders();
  const requisitions = industrialStore.getRequisitions();
  const iprs = industrialStore.getIprs();
  const suppliers = industrialStore.getSuppliers();
  const approvals = industrialStore.getApprovals();

  const scopedRequisitions = businessScope === 'ALL'
    ? requisitions
    : requisitions.filter(r => projects.some(p => p.code === r.projectCode));

  const pendingPrs = scopedRequisitions.filter(r => r.status === 'Draft' || r.status === 'Yard Stock Reserved');
  const pendingIprs = iprs.filter(r => r.status === 'Approved');
  const lockedPos = purchaseOrders.filter(po => po.status === 'Locked: Overrun');
  const openDeliveries = purchaseOrders.filter(po => po.status === 'Approved' || po.status === 'Issued');
  const completedPos = purchaseOrders.filter(po => po.status === 'Completed');
  const totalCommitted = purchaseOrders.reduce((sum, po) => sum + po.totalAmount, 0);
  const pendingPoApprovals = approvals.filter(
    a => a.status === 'Pending' && (a.type === 'Budget Overrun Lock' || a.type === 'High-Value PO')
  );

  // Spend by top suppliers
  const spendBySupplier = Object.entries(
    purchaseOrders.reduce<Record<string, number>>((acc, po) => {
      acc[po.supplierName] = (acc[po.supplierName] || 0) + po.totalAmount;
      return acc;
    }, {})
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const maxSupplierSpend = Math.max(1, ...spendBySupplier.map(([, val]) => val));

  const attentionCount = pendingPrs.length + pendingIprs.length + lockedPos.length;

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="All Orders On Track"
        attentionLabel={`${attentionCount} Buying Items Need Action`}
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong> ({businessScope})
          </span>
        }
        rightActions={
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'master-data', subTab: 'suppliers' })}
            >
              <Building2 size={13} aria-hidden="true" />
              <span>Suppliers ({suppliers.length})</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'comparison' })}
            >
              <span>Compare Quotes</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })}
            >
              <Plus size={13} aria-hidden="true" />
              <span>Create Supplier Order</span>
            </button>
          </>
        }
        items={[
          {
            id: 'proc-prs',
            title: 'New Material Requests',
            subtitle: `${pendingPrs.length + pendingIprs.length} people asked to buy`,
            icon: <Layers size={15} aria-hidden="true" />,
            toneBg: '#fff7ed',
            toneColor: '#c2410c',
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })
          },
          {
            id: 'proc-locked',
            title: 'Over-Budget Locked',
            subtitle: lockedPos.length > 0 ? `${lockedPos.length} waiting Director Yes/No` : 'All orders inside budget',
            icon: <Lock size={15} aria-hidden="true" />,
            toneBg: lockedPos.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: lockedPos.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab('approvals')
          },
          {
            id: 'proc-transit',
            title: 'On The Way to Yard',
            subtitle: `${openDeliveries.length} deliveries coming in`,
            icon: <Truck size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })
          }
        ]}
      />

      {/* PART 2A: 4 Simple Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'kpi-reqs',
            label: 'Requests to Buy',
            value: `${pendingPrs.length + pendingIprs.length} Items`,
            sublabel: 'Material & job purchase requests',
            badgeText: pendingPrs.length + pendingIprs.length > 0 ? 'Action Needed' : 'Clear',
            badgeTone: pendingPrs.length + pendingIprs.length > 0 ? 'warning' : 'completed',
            icon: <Layers size={14} aria-hidden="true" />,
            iconBg: '#fff7ed',
            iconColor: '#c2410c'
          },
          {
            id: 'kpi-spend',
            label: 'Total Ordered',
            value: `₹${(totalCommitted / 100000).toFixed(2)} L`,
            sublabel: `Across ${purchaseOrders.length} supplier orders`,
            badgeText: `${purchaseOrders.length} Orders`,
            badgeTone: 'completed',
            icon: <Briefcase size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'kpi-locked',
            label: 'Budget-Locked Orders',
            value: `${lockedPos.length} Locked`,
            sublabel: `${pendingPoApprovals.length} waiting Director approval`,
            badgeText: lockedPos.length > 0 ? 'Director Gate' : 'Safe',
            badgeTone: lockedPos.length > 0 ? 'alert' : 'completed',
            icon: <Lock size={14} aria-hidden="true" />,
            iconBg: lockedPos.length > 0 ? '#fef2f2' : '#ecfdf5',
            iconColor: lockedPos.length > 0 ? '#dc2626' : '#059669'
          },
          {
            id: 'kpi-transit',
            label: 'Waiting at Gate',
            value: `${openDeliveries.length} Orders`,
            sublabel: 'Sent to Storekeeper for delivery check-in',
            badgeText: 'In Transit',
            badgeTone: 'info',
            icon: <Truck size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          }
        ]}
      />

      {/* PART 2B: 2 Simple Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <HorizontalBarsCard
          colSpan="col-7"
          title="Top Suppliers by Order Spend"
          subtitle="Where most of your buying budget is going"
          actionLabel="Compare Quotes"
          onAction={() => onNavigateToTab({ tab: 'procurement', subTab: 'comparison' })}
          emptyText="No supplier orders placed yet."
          rows={spendBySupplier.map(([name, amt]) => ({
            id: name,
            label: name,
            valueText: `₹${(amt / 100000).toFixed(2)} L`,
            percent: Math.round((amt / maxSupplierSpend) * 100),
            color: '#fd6702',
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })
          }))}
        />

        <StackedHealthCard
          colSpan="col-5"
          title="Buying Pipeline Status"
          subtitle="From request to warehouse check-in"
          totalLabel={`${purchaseOrders.length + pendingPrs.length} Active`}
          actionLabel="All Orders"
          onAction={() => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })}
          slices={[
            {
              label: 'New Requests',
              value: pendingPrs.length + pendingIprs.length,
              amountText: `${pendingPrs.length + pendingIprs.length} reqs`,
              color: '#d97706',
              onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })
            },
            {
              label: 'Budget Locked',
              value: lockedPos.length,
              amountText: `${lockedPos.length} locked`,
              color: '#dc2626',
              onClick: () => onNavigateToTab('approvals')
            },
            {
              label: 'On The Way',
              value: openDeliveries.length,
              amountText: `${openDeliveries.length} open`,
              color: '#0284c7',
              onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'pos' })
            },
            {
              label: 'Delivered',
              value: completedPos.length,
              amountText: `${completedPos.length} done`,
              color: '#059669'
            }
          ]}
          footerNote="Always check the green 'In Stock' tag before placing a vendor order."
        />
      </div>

      {/* PART 3: Unified Requests to Buy + Safeguards */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">People Asked Me To Buy (Material Requests)</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Stock shortages from Storekeeper &amp; Project Leads ready to order
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })}
            >
              All Requests →
            </button>
          </div>

          <div className="table-container" tabIndex={0} role="region" aria-label="Material requests queue">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Request &amp; Job</th>
                  <th scope="col">What Is Needed</th>
                  <th scope="col">Warehouse Check</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {scopedRequisitions.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                      No requests waiting in {businessScope}.
                    </td>
                  </tr>
                ) : (
                  scopedRequisitions.map(pr => (
                    <tr key={pr.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', fontSize: '12px' }}>{pr.prNumber}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{pr.projectCode} • {pr.requester.split('(')[0]}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-main)' }}>{pr.itemName}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Need {pr.qtyRequired} {pr.uom} by {pr.dateRequired}</div>
                      </td>
                      <td>
                        {pr.stockAvailability.deficitQty > 0 ? (
                          <span style={{ fontWeight: 600, color: '#dc2626', fontSize: '12px' }}>
                            Buy {pr.stockAvailability.deficitQty} {pr.uom}
                          </span>
                        ) : (
                          <span style={{ fontWeight: 600, color: '#059669', fontSize: '12px' }}>
                            In Stock ({pr.stockAvailability.availableInYard})
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`status-pill ${pr.status === 'PO Issued' || pr.status === 'Fulfilled' ? 'completed' : 'warning'}`}>
                          {pr.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn-lime"
                          style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                          onClick={() => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })}
                        >
                          Order
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Safety Locks &amp; Incoming Deliveries</h2>
          </div>

          {lockedPos.length > 0 ? (
            <div style={{ background: '#fef2f2', border: '1px solid rgba(239,68,68,0.22)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <AlertTriangle size={14} color="#dc2626" aria-hidden="true" />
                <strong style={{ fontSize: '12px', color: '#991b1b' }}>
                  Orders Paused (Over Job Budget)
                </strong>
              </div>
              {lockedPos.map(po => (
                <div key={po.id} style={{ background: '#ffffff', padding: '8px 10px', borderRadius: '8px', marginBottom: '6px', border: '1px solid rgba(239,68,68,0.16)', fontSize: '11.5px' }}>
                  <div style={{ fontWeight: 600 }}>{po.poNumber} • ₹{(po.totalAmount / 100000).toFixed(2)}L</div>
                  <div style={{ fontSize: '10.5px', color: '#b91c1c' }}>
                    {po.supplierName} ({po.projectCode}) • {po.budgetCheck.resultingUtilization}% budget used
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="btn-secondary"
                style={{ fontSize: '11px', padding: '4px 10px', width: '100%', justifyContent: 'center' }}
                onClick={() => onNavigateToTab('approvals')}
              >
                Check Approval Status →
              </button>
            </div>
          ) : (
            <div style={{ background: '#f0fdf4', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 'var(--radius-sm)', padding: '12px', fontSize: '11.5px', color: '#166534' }}>
              All active supplier orders are within project budgets.
            </div>
          )}

          <div style={{ background: '#faf6f3', border: '1px solid rgba(94,32,4,0.08)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <PackageCheck size={14} color="#0284c7" aria-hidden="true" />
                <span style={{ fontSize: '12px', fontWeight: 600 }}>Open Orders Sent to Warehouse</span>
              </div>
              <span className="status-pill info" style={{ fontSize: '10px' }}>{openDeliveries.length} Open</span>
            </div>
            {openDeliveries.slice(0, 3).map(po => (
              <div key={po.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid rgba(15,23,42,0.05)', fontSize: '11.5px' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{po.poNumber}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{po.supplierName} • ETA {po.expectedDelivery}</div>
                </div>
                <span style={{ fontWeight: 600, color: '#0284c7' }}>₹{(po.totalAmount / 100000).toFixed(2)}L</span>
              </div>
            ))}
            <button
              type="button"
              className="btn-secondary"
              style={{ marginTop: '8px', fontSize: '11px', padding: '5px 10px', width: '100%', justifyContent: 'center' }}
              onClick={() => onNavigateToTab('inventory')}
            >
              Check Shelf Stock First <ArrowRight size={11} aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
