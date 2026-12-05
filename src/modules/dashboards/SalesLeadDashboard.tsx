import React from 'react';
import {
  Plus,
  DollarSign,
  FileText,
  PiggyBank,
  CheckCircle,
  Users,
  Rocket,
  ArrowRight,
  Clock,
  PhoneCall,
  ShieldAlert
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { NavigationIntent } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { DonutVisualCard, HorizontalBarsCard } from '../../components/dashboards/RoleCharts';

interface SalesLeadDashboardProps {
  onNavigateToTab: (target: NavigationIntent | any) => void;
}

export const SalesLeadDashboard: React.FC<SalesLeadDashboardProps> = ({ onNavigateToTab }) => {
  const currentUser = industrialStore.getCurrentUser();
  const leads = industrialStore.getLeads();
  const quotations = industrialStore.getQuotations();
  const customerPOs = industrialStore.getCustomerPOs();
  const sysSettings = industrialStore.getSystemSettings();

  const activeLeads = leads.filter(l => l.stage !== 'Lost' && l.stage !== 'Won');
  const wonLeads = leads.filter(l => l.stage === 'Won');
  const lostLeads = leads.filter(l => l.stage === 'Lost');
  const pipelineTotal = activeLeads.reduce((sum, l) => sum + l.estimatedValue, 0);
  const wonDealsTotal = wonLeads.reduce((sum, l) => sum + l.estimatedValue, 0);
  const quotesTotal = quotations.reduce((sum, q) => sum + q.totalAmount, 0);

  const avgQuoteMargin = quotations.length > 0
    ? quotations.reduce((sum, q) => sum + (q.grossMarginPercent || 0), 0) / quotations.length
    : 0;
  const pendingApprovalQuotes = quotations.filter(q => q.status === 'Pending Approval');
  const pendingPoHandovers = customerPOs.filter(po => !po.convertedProjectCode);
  const sortedFollowups = [...activeLeads].sort((a, b) => a.nextActionDate.localeCompare(b.nextActionDate));

  const funnelTop = Math.max(1, pipelineTotal + wonDealsTotal);
  const attentionCount = pendingApprovalQuotes.length + pendingPoHandovers.length;

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={attentionCount}
        clearLabel="Pipeline Moving Smoothly"
        attentionLabel={`${attentionCount} Sales Items Need Follow-Up`}
        leftExtra={
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Signed in as <strong style={{ color: 'var(--text-main)' }}>{currentUser.name}</strong>
          </span>
        }
        rightActions={
          <>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'master-data', subTab: 'customers' })}
            >
              <Users size={13} aria-hidden="true" />
              <span>Customers</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '6px 13px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'leads', openCreateModal: true })}
            >
              <Plus size={13} aria-hidden="true" />
              <span>New Inquiry</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes', openCreateModal: true })}
            >
              <Plus size={13} aria-hidden="true" />
              <span>New Price Quote</span>
            </button>
          </>
        }
        items={[
          {
            id: 'calls',
            title: 'Next Follow-Up Calls',
            subtitle: sortedFollowups[0] ? `Next: ${sortedFollowups[0].companyName}` : 'No calls pending',
            icon: <PhoneCall size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'leads' })
          },
          {
            id: 'quotes-wait',
            title: 'Quotes Waiting Approval',
            subtitle: pendingApprovalQuotes.length > 0 ? `${pendingApprovalQuotes.length} waiting Director Yes/No` : 'All quotes approved',
            icon: <ShieldAlert size={15} aria-hidden="true" />,
            toneBg: pendingApprovalQuotes.length > 0 ? '#fffbeb' : '#ecfdf5',
            toneColor: pendingApprovalQuotes.length > 0 ? '#d97706' : '#059669',
            onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })
          },
          {
            id: 'handovers',
            title: 'Orders to Start Work',
            subtitle: pendingPoHandovers.length > 0 ? `${pendingPoHandovers.length} ready to send to Projects` : `${customerPOs.length} orders handed over`,
            icon: <Rocket size={15} aria-hidden="true" />,
            toneBg: '#ecfdf5',
            toneColor: '#059669',
            onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'customer-pos' })
          }
        ]}
      />

      {/* PART 2A: 4 Simple Sales Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'pipeline',
            label: 'Active Deals',
            value: `₹${(pipelineTotal / 100000).toFixed(1)} L`,
            sublabel: `${activeLeads.length} open customer inquiries`,
            badgeText: `${activeLeads.length} Open`,
            badgeTone: 'info',
            icon: <DollarSign size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          },
          {
            id: 'quotes',
            label: 'Price Quotes Sent',
            value: `${quotations.length} Quotes`,
            sublabel: 'Saved safely with revision numbers',
            badgeText: pendingApprovalQuotes.length > 0 ? `${pendingApprovalQuotes.length} Pending` : 'Active',
            badgeTone: pendingApprovalQuotes.length > 0 ? 'warning' : 'completed',
            icon: <FileText size={14} aria-hidden="true" />,
            iconBg: '#fff7ed',
            iconColor: '#c2410c'
          },
          {
            id: 'margin',
            label: 'Average Profit %',
            value: `${avgQuoteMargin.toFixed(1)}%`,
            sublabel: `Company minimum target is ${sysSettings.marginFloor}%`,
            badgeText: avgQuoteMargin >= sysSettings.marginFloor ? 'Healthy' : 'Low',
            badgeTone: avgQuoteMargin >= sysSettings.marginFloor ? 'completed' : 'alert',
            icon: <PiggyBank size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'won',
            label: 'Confirmed Orders Won',
            value: `₹${(wonDealsTotal / 100000).toFixed(1)} L`,
            sublabel: `${customerPOs.length} customer orders received`,
            badgeText: `${wonLeads.length} Won`,
            badgeTone: 'completed',
            icon: <CheckCircle size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          }
        ]}
      />

      {/* PART 2B: 2 Easy Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <HorizontalBarsCard
          colSpan="col-7"
          title="Sales Pipeline: From Inquiry to Confirmed Order"
          subtitle="See how deals move step by step"
          actionLabel="Pipeline View"
          onAction={() => onNavigateToTab('commercial')}
          rows={[
            {
              id: 'stage-inquiries',
              label: '1. Customer Inquiries (Leads)',
              sublabel: `${leads.length} total inquiries`,
              valueText: `₹${((pipelineTotal + wonDealsTotal) / 100000).toFixed(1)}L`,
              percent: 100,
              color: '#0284c7',
              onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'leads' })
            },
            {
              id: 'stage-quotes',
              label: '2. Price Quotes Sent',
              sublabel: `${quotations.length} quotes prepared`,
              valueText: `₹${(quotesTotal / 100000).toFixed(1)}L`,
              percent: Math.min(100, Math.round((quotesTotal / funnelTop) * 100)),
              color: '#fd6702',
              onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })
            },
            {
              id: 'stage-won',
              label: '3. Orders Won & Confirmed',
              sublabel: `${customerPOs.length} customer orders ready`,
              valueText: `₹${(wonDealsTotal / 100000).toFixed(1)}L`,
              percent: Math.min(100, Math.round((wonDealsTotal / funnelTop) * 100)),
              color: '#059669',
              onClick: () => onNavigateToTab({ tab: 'commercial', subTab: 'customer-pos' })
            }
          ]}
        />

        <DonutVisualCard
          colSpan="col-5"
          title="Deals Status"
          subtitle="Open deals vs. won vs. lost"
          centerValue={`${leads.length}`}
          centerLabel="Total Deals"
          actionLabel="All Leads"
          onAction={() => onNavigateToTab({ tab: 'commercial', subTab: 'leads' })}
          segments={[
            { label: 'In Progress', value: activeLeads.length, color: '#0284c7', sublabel: `${activeLeads.length} open` },
            { label: 'Won Orders', value: wonLeads.length, color: '#059669', sublabel: `${wonLeads.length} won` },
            { label: 'Lost', value: lostLeads.length, color: '#dc2626', sublabel: `${lostLeads.length} lost` }
          ]}
        />
      </div>

      {/* PART 3: Next 5 Things To Do */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Recent Price Quotes</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Quotes under {sysSettings.marginFloor}% profit go to the Director for quick approval
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary"
              style={{ fontSize: '11px', padding: '4px 10px' }}
              onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes' })}
            >
              All Quotes →
            </button>
          </div>
          <div className="table-container" tabIndex={0} role="region" aria-label="Recent price quotes">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Quote No</th>
                  <th scope="col">Customer</th>
                  <th scope="col" style={{ textAlign: 'right' }}>Total</th>
                  <th scope="col">Profit %</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {quotations.slice(0, 5).map(q => (
                  <tr key={q.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'var(--font-family-mono)' }}>{q.quotationNumber}</div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Rev {q.revisionNumber}</div>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--text-main)' }}>{q.customerName}</td>
                    <td className="cell-amount">₹{(q.totalAmount / 100000).toFixed(2)}L</td>
                    <td style={{ fontWeight: 600, color: q.grossMarginPercent < sysSettings.marginFloor ? '#dc2626' : '#059669' }}>
                      {q.grossMarginPercent.toFixed(1)}%
                    </td>
                    <td>
                      <span className={`status-pill ${q.status === 'Accepted' || q.status === 'Approved' ? 'completed' : q.status === 'Pending Approval' ? 'warning' : 'pending'}`}>
                        {q.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-lime"
                        style={{ padding: '4px 10px', fontSize: '11px', borderRadius: '9999px' }}
                        onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'quotes', quotationId: q.id })}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Next Follow-Ups &amp; Handovers</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'leads' })}
            >
              All ({sortedFollowups.length}) →
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {sortedFollowups.slice(0, 3).map(lead => (
              <div
                key={lead.id}
                style={{
                  background: '#faf6f3',
                  border: '1px solid rgba(94,32,4,0.08)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '9px 11px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <div style={{ minInlineSize: 0 }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>{lead.companyName}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    <Clock size={10} style={{ verticalAlign: '-1px', marginRight: '3px' }} aria-hidden="true" />
                    Call by {lead.nextActionDate} • {lead.stage} • ₹{(lead.estimatedValue / 100000).toFixed(1)}L
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ fontSize: '10.5px', padding: '4px 9px', flexShrink: 0 }}
                  onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'leads', leadId: lead.id })}
                >
                  Open
                </button>
              </div>
            ))}
          </div>

          <div style={{ background: '#ecfdf5', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 'var(--radius-sm)', padding: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Rocket size={14} color="#059669" aria-hidden="true" />
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#065f46' }}>Customer Orders → Start Job</span>
              </div>
              <span className="status-pill completed" style={{ fontSize: '10px' }}>{customerPOs.length} Orders</span>
            </div>
            {customerPOs.slice(0, 2).map(po => (
              <div key={po.id} style={{ fontSize: '11.5px', color: '#047857', padding: '4px 0', borderBottom: '1px solid rgba(5,150,105,0.12)' }}>
                <strong>{po.poNumber}</strong> ({po.customerName}) → {po.convertedProjectCode || 'Ready to Hand Over'}
              </div>
            ))}
            <button
              type="button"
              className="btn-lime"
              style={{ marginTop: '8px', fontSize: '11px', padding: '6px 10px', width: '100%', justifyContent: 'center', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab({ tab: 'commercial', subTab: 'customer-pos' })}
            >
              <span>Hand Over Order to Project Team</span>
              <ArrowRight size={11} aria-hidden="true" />
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
