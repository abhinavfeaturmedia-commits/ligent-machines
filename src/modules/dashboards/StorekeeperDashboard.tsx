import React, { useState } from 'react';
import {
  Truck,
  AlertTriangle,
  Boxes,
  Lock,
  Plus,
  ArrowRight,
  PackageCheck
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { NavigationIntent } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { DonutVisualCard, HorizontalBarsCard } from '../../components/dashboards/RoleCharts';

interface StorekeeperDashboardProps {
  onNavigateToTab: (target: NavigationIntent | any) => void;
  onOpenGrnModal?: (poNumber?: string) => void;
}

export const StorekeeperDashboard: React.FC<StorekeeperDashboardProps> = ({
  onNavigateToTab,
  onOpenGrnModal
}) => {
  const [queueTab, setQueueTab] = useState<'incoming' | 'low-stock'>('incoming');

  const currentUser = industrialStore.getCurrentUser();
  const inventory = industrialStore.getInventory();
  const projects = industrialStore.getProjects();
  const grns = industrialStore.getGoodsReceiptNotes();
  const purchaseOrders = industrialStore.getPurchaseOrders();
  const allocations = industrialStore.getMaterialAllocations().filter(a => a.status === 'Pending Approval');

  const outOfStockItems = inventory.filter(i => i.available === 0);
  const lowStockItems = inventory.filter(i => i.available <= i.minThreshold && i.available > 0);
  const healthyStockItems = inventory.filter(i => i.available > i.minThreshold);
  const needsReorderItems = inventory.filter(i => i.available <= i.minThreshold);

  const totalReservedUnits = inventory.reduce((sum, item) => sum + item.reserved, 0);
  const openInwardPos = purchaseOrders.filter(po => po.status === 'Approved' || po.status === 'Issued');
  const inwardVendors = Array.from(new Set(openInwardPos.map(po => po.supplierName.split(' ')[0])));
  const attentionCount = needsReorderItems.length + openInwardPos.length;

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="Warehouse Shelves Healthy"
        attentionLabel={`${attentionCount} Warehouse Tasks Today`}
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong>
          </span>
        }
        rightActions={
          <>
            {onOpenGrnModal && (
              <button
                type="button"
                className="btn-lime"
                style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
                onClick={() => onOpenGrnModal()}
              >
                <Plus size={13} aria-hidden="true" />
                <span>Check In Delivery</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('inventory')}
            >
              <span>All Shelf Stock</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </>
        }
        items={[
          {
            id: 'sk-gate',
            title: 'Trucks / Deliveries Coming',
            subtitle: openInwardPos.length > 0 ? `${openInwardPos.length} orders waiting check-in` : 'No deliveries waiting',
            icon: <Truck size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => setQueueTab('incoming')
          },
          {
            id: 'sk-low',
            title: 'Low / Empty Shelves',
            subtitle: needsReorderItems.length > 0 ? `${needsReorderItems.length} items need reorder` : 'All shelves stocked',
            icon: <AlertTriangle size={15} aria-hidden="true" />,
            toneBg: needsReorderItems.length > 0 ? '#fef2f2' : '#ecfdf5',
            toneColor: needsReorderItems.length > 0 ? '#dc2626' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'inventory', statusFilter: needsReorderItems.length > 0 ? 'low' : 'all' })
          },
          {
            id: 'sk-pickups',
            title: 'Team Material Pickups',
            subtitle: allocations.length > 0 ? `${allocations.length} waiting PM sign-off` : 'No pending pickups',
            icon: <Lock size={15} aria-hidden="true" />,
            toneBg: '#fffbeb',
            toneColor: '#d97706',
            onClick: () => onNavigateToTab({ tab: 'procurement', subTab: 'requisitions' })
          }
        ]}
      />

      {/* PART 2A: 4 Simple Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'sk-kpi-low',
            label: 'Low Stock Alerts',
            value: `${needsReorderItems.length} Items`,
            sublabel: `${outOfStockItems.length} completely out of stock`,
            badgeText: needsReorderItems.length > 0 ? 'Reorder' : 'Healthy',
            badgeTone: needsReorderItems.length > 0 ? 'alert' : 'completed',
            icon: <AlertTriangle size={14} aria-hidden="true" />,
            iconBg: '#fef2f2',
            iconColor: '#dc2626'
          },
          {
            id: 'sk-kpi-total',
            label: 'Items on Shelves',
            value: `${inventory.length} Items`,
            sublabel: 'Peenya Yard & Central Depot',
            badgeText: 'Tracked',
            badgeTone: 'completed',
            icon: <Boxes size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'sk-kpi-res',
            label: 'Set Aside for Jobs',
            value: `${totalReservedUnits.toLocaleString('en-IN')} Units`,
            sublabel: `For ${projects.filter(p => p.status !== 'Completed').length} active jobs`,
            badgeText: 'Reserved',
            badgeTone: 'info',
            icon: <Lock size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          },
          {
            id: 'sk-kpi-inward',
            label: 'Arriving Orders',
            value: inwardVendors.length > 0 ? `${openInwardPos.length} Trucks` : 'All Clear',
            sublabel: openInwardPos.length > 0 ? `From ${inwardVendors.slice(0, 2).join(' & ')}` : 'No incoming deliveries',
            badgeText: `${openInwardPos.length} Open`,
            badgeTone: openInwardPos.length > 0 ? 'warning' : 'completed',
            icon: <Truck size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          }
        ]}
      />

      {/* PART 2B: 2 Simple Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <DonutVisualCard
          colSpan="col-5"
          title="Warehouse Stock Health"
          subtitle="How full are your shelves today?"
          centerValue={`${inventory.length}`}
          centerLabel="Total Items"
          actionLabel="View All Stock"
          onAction={() => onNavigateToTab('inventory')}
          segments={[
            { label: 'Plenty on Shelf', value: healthyStockItems.length, color: '#059669', sublabel: `${healthyStockItems.length} healthy` },
            { label: 'Running Low', value: lowStockItems.length, color: '#d97706', sublabel: `${lowStockItems.length} low` },
            { label: 'Out of Stock', value: outOfStockItems.length, color: '#dc2626', sublabel: `${outOfStockItems.length} empty` }
          ]}
        />

        <HorizontalBarsCard
          colSpan="col-7"
          title="Shelves That Need Refilling Most"
          subtitle="Tap any item below to send a reorder request to Buyer"
          actionLabel="Low Stock List"
          onAction={() => onNavigateToTab({ tab: 'inventory', statusFilter: 'low' })}
          emptyText="Every single item in the warehouse is safely stocked!"
          rows={needsReorderItems.slice(0, 4).map(it => {
            const pct = it.minThreshold > 0 ? Math.min(100, Math.round((it.available / it.minThreshold) * 100)) : 0;
            return {
              id: it.id,
              label: `${it.code} — ${it.name}`,
              sublabel: `${it.warehouseLocation} • Minimum safety level: ${it.minThreshold} ${it.uom}`,
              valueText: `${it.available} ${it.uom} left`,
              percent: Math.max(4, pct),
              color: it.available === 0 ? '#dc2626' : '#d97706',
              statusText: it.available === 0 ? 'Empty' : 'Low',
              statusTone: it.available === 0 ? 'alert' : 'warning',
              onClick: () =>
                onNavigateToTab({
                  tab: 'procurement',
                  subTab: 'requisitions',
                  prItemName: it.name,
                  prQty: it.reorderQty || it.minThreshold,
                  prUom: it.uom,
                  openCreateModal: true
                })
            };
          })}
        />
      </div>

      {/* PART 3: Single Tabbed Action Card + Recent Check-Ins */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="role-underline-tabs" role="tablist" aria-label="Warehouse queues">
            <button
              type="button"
              role="tab"
              aria-selected={queueTab === 'incoming'}
              className="role-underline-tab"
              onClick={() => setQueueTab('incoming')}
            >
              Arriving Deliveries ({openInwardPos.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={queueTab === 'low-stock'}
              className="role-underline-tab"
              onClick={() => setQueueTab('low-stock')}
            >
              Low Stock to Reorder ({needsReorderItems.length})
            </button>
          </div>

          <div role="tabpanel" hidden={queueTab !== 'incoming'}>
            {openInwardPos.length === 0 ? (
              <div style={{ padding: '18px', background: '#f8fafc', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--text-muted)' }}>
                No supplier deliveries waiting at the gate right now.
              </div>
            ) : (
              <div className="table-container" tabIndex={0} role="region" aria-label="Incoming deliveries">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th scope="col">Order No</th>
                      <th scope="col">Supplier &amp; Job</th>
                      <th scope="col">Items</th>
                      <th scope="col">Expected</th>
                      <th scope="col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openInwardPos.map(po => (
                      <tr key={po.id}>
                        <td style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)' }}>{po.poNumber}</td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '12px' }}>{po.supplierName}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>For {po.projectCode}</div>
                        </td>
                        <td style={{ fontSize: '11.5px' }}>{po.items[0]?.itemName} ({po.items.length} line)</td>
                        <td style={{ fontSize: '11.5px' }}>{po.expectedDelivery}</td>
                        <td>
                          {onOpenGrnModal && (
                            <button
                              type="button"
                              className="btn-lime"
                              style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                              onClick={() => onOpenGrnModal(po.poNumber)}
                            >
                              Check In
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div role="tabpanel" hidden={queueTab !== 'low-stock'}>
            <div className="table-container" tabIndex={0} role="region" aria-label="Low stock reorder list">
              <table className="modern-table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Shelf Location</th>
                    <th scope="col">On Shelf</th>
                    <th scope="col">Min Needed</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {needsReorderItems.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', color: '#16a34a', padding: '20px' }}>All warehouse stock levels are healthy!</td></tr>
                  ) : (
                    needsReorderItems.map(it => (
                      <tr key={it.id}>
                        <td>
                          <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)' }}>{it.code}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{it.name}</div>
                        </td>
                        <td style={{ fontSize: '11.5px' }}>{it.warehouseLocation}</td>
                        <td style={{ fontWeight: 600, color: '#dc2626' }}>{it.available} {it.uom}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{it.minThreshold} {it.uom}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '11px' }}
                            onClick={() => onNavigateToTab({
                              tab: 'procurement',
                              subTab: 'requisitions',
                              prItemName: it.name,
                              prQty: it.reorderQty || it.minThreshold,
                              prUom: it.uom,
                              openCreateModal: true
                            })}
                          >
                            Ask Buyer →
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Recent Delivery Check-Ins (GRN)</h2>
            {onOpenGrnModal && (
              <button type="button" className="btn-lime" style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }} onClick={() => onOpenGrnModal()}>
                <Plus size={12} aria-hidden="true" />
                <span>Check In</span>
              </button>
            )}
          </div>

          {allocations.length > 0 && (
            <div style={{ background: '#fffbeb', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 'var(--radius-sm)', padding: '10px 12px', fontSize: '11.5px', color: '#92400e' }}>
              <strong>{allocations.length} Team Pickup Request(s)</strong> waiting Project Lead sign-off before handing out.
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {grns.slice(0, 4).map(g => (
              <div key={g.id} style={{ background: '#faf6f3', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(94,32,4,0.07)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)', fontSize: '12px' }}>{g.grnNumber}</span>
                  <span className="status-pill completed">{g.receiptDate}</span>
                </div>
                <div style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-main)' }}>{g.supplierName} • Slip: {g.challanNumber}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  <PackageCheck size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} aria-hidden="true" />
                  {g.items[0]?.itemName} ({g.items[0]?.acceptedQty} accepted)
                </div>
                {g.items[0]?.rejectedQty ? (
                  <div style={{ fontSize: '10.5px', color: '#dc2626', fontWeight: 500 }}>
                    {g.items[0]?.rejectedQty} damaged/rejected (sent to Finance Bill Check)
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
};
