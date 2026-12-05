import React from 'react';
import {
  Settings,
  Users,
  ShieldCheck,
  Database,
  ArrowRight,
  Building2,
  Truck,
  CheckCircle2,
  FileCode
} from 'lucide-react';
import { industrialStore } from '../../services/store';
import { NavigationIntent } from '../../types';
import { PriorityStrip, KpiSummaryGrid } from '../../components/dashboards/DashboardPrimitives';
import { HorizontalBarsCard } from '../../components/dashboards/RoleCharts';

interface AdminDashboardProps {
  onNavigateToTab: (target: NavigationIntent | any) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigateToTab }) => {
  const currentUser = industrialStore.getCurrentUser();
  const users = industrialStore.getUsers();
  const businessUnits = industrialStore.getBusinessUnits();
  const sysSettings = industrialStore.getSystemSettings();
  const einvoiceConfig = industrialStore.getEInvoiceConfig();

  const staffByScope = [
    {
      id: 'all',
      label: 'All-Company Roles (Director, Sales, Finance, Admin)',
      count: users.filter(u => u.assignedBusiness === 'ALL').length,
      color: '#5e2004'
    },
    ...businessUnits.map(u => ({
      id: u.id,
      label: u.name,
      count: users.filter(usr => usr.assignedBusiness === u.name).length,
      color: u.color || '#fd6702'
    }))
  ];
  const maxCount = Math.max(1, ...staffByScope.map(s => s.count));

  return (
    <div className="role-bento-scope" style={{ gap: '18px' }}>
      {/* PART 1: Today's Priorities Strip */}
      <PriorityStrip
        attentionCount={0}
        clearLabel="All System Checks Green"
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
              onClick={() => onNavigateToTab({ tab: 'master-data', subTab: 'divisions' })}
            >
              <Users size={13} aria-hidden="true" />
              <span>Team &amp; Divisions</span>
            </button>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('settings')}
            >
              <span>Safety Limits &amp; Backup</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </>
        }
        items={[
          {
            id: 'adm-users',
            title: 'Staff Logins',
            subtitle: `${users.length} active staff accounts`,
            icon: <Users size={15} aria-hidden="true" />,
            toneBg: '#f1f5f9',
            toneColor: '#0f172a',
            onClick: () => onNavigateToTab({ tab: 'master-data', subTab: 'divisions' })
          },
          {
            id: 'adm-rules',
            title: 'Safety Limits',
            subtitle: `Min ${sysSettings.marginFloor}% profit • ${sysSettings.budgetLockThreshold}% lock`,
            icon: <ShieldCheck size={15} aria-hidden="true" />,
            toneBg: '#f0f9ff',
            toneColor: '#0284c7',
            onClick: () => onNavigateToTab('settings')
          },
          {
            id: 'adm-backup',
            title: 'Save Safety Backup',
            subtitle: 'Download a full copy of all company data',
            icon: <Database size={15} aria-hidden="true" />,
            toneBg: '#ecfdf5',
            toneColor: '#059669',
            onClick: () => onNavigateToTab('settings')
          }
        ]}
      />

      {/* PART 2A: 4 Simple Numbers */}
      <KpiSummaryGrid
        items={[
          {
            id: 'adm-kpi-users',
            label: 'Staff Accounts',
            value: `${users.length} Users`,
            sublabel: 'Across 8 job roles',
            badgeText: 'Access Rules On',
            badgeTone: 'completed',
            icon: <Users size={14} aria-hidden="true" />,
            iconBg: '#f1f5f9',
            iconColor: '#0f172a'
          },
          {
            id: 'adm-kpi-units',
            label: 'Business Divisions',
            value: `${businessUnits.length} Divisions`,
            sublabel: 'Each team sees only its own work',
            badgeText: 'Separated',
            badgeTone: 'info',
            icon: <Building2 size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          },
          {
            id: 'adm-kpi-rules',
            label: 'Profit & Budget Locks',
            value: `${sysSettings.marginFloor}% / ${sysSettings.budgetLockThreshold}%`,
            sublabel: 'Lowest profit % / Max budget %',
            badgeText: 'Protected',
            badgeTone: 'completed',
            icon: <ShieldCheck size={14} aria-hidden="true" />,
            iconBg: '#f0f9ff',
            iconColor: '#0284c7'
          },
          {
            id: 'adm-kpi-gst',
            label: 'GST E-Invoice Link',
            value: einvoiceConfig.provider.toUpperCase(),
            sublabel: `GST No: ${sysSettings.companyGstin}`,
            badgeText: einvoiceConfig.environment,
            badgeTone: 'info',
            icon: <Truck size={14} aria-hidden="true" />,
            iconBg: '#ecfdf5',
            iconColor: '#059669'
          }
        ]}
      />

      {/* PART 2B: 2 Simple Visual Charts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <HorizontalBarsCard
          colSpan="col-7"
          title="Staff Accounts by Division"
          subtitle="How team members are spread across the company"
          actionLabel="Divisions"
          onAction={() => onNavigateToTab({ tab: 'master-data', subTab: 'divisions' })}
          rows={staffByScope.map(s => ({
            id: s.id,
            label: s.label,
            valueText: `${s.count} Account${s.count === 1 ? '' : 's'}`,
            percent: Math.round((s.count / maxCount) * 100),
            color: s.color,
            onClick: () => onNavigateToTab({ tab: 'master-data', subTab: 'divisions' })
          }))}
        />

        <article className="bento-card col-5 simple-chart-card">
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">System Health Lights</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Quick check that company rules are on</div>
            </div>
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(15,23,42,0.08)', borderRadius: '9999px' }}
              onClick={() => onNavigateToTab('settings')}
            >
              <span>Settings</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              { title: 'Staff Access Rules Active', note: 'Every login sees only its own allowed pages' },
              { title: 'Profit & Budget Safeguards On', note: `Alerts below ${sysSettings.marginFloor}% profit or above ${sysSettings.budgetLockThreshold}% budget` },
              { title: 'GST E-Invoice Ready', note: `Connected via ${einvoiceConfig.provider.toUpperCase()} (${einvoiceConfig.environment})` },
              { title: 'Safety Backup Available', note: 'Download or restore all data anytime in 1 click' }
            ].map(check => (
              <div key={check.title} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 11px', borderRadius: 'var(--radius-sm)', background: '#f0fdf4', border: '1px solid rgba(5,150,105,0.18)' }}>
                <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0 }} aria-hidden="true" />
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#065f46' }}>{check.title}</div>
                  <div style={{ fontSize: '11px', color: '#047857' }}>{check.note}</div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* PART 3: Staff Accounts & Backup Shortcuts */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        <article className="bento-card col-7">
          <div className="card-header-row">
            <div>
              <h2 className="card-title">Staff Login Directory</h2>
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Admins manage setup; money and quote approvals stay with the Director
              </div>
            </div>
          </div>
          <div className="table-container" tabIndex={0} role="region" aria-label="Staff role registry">
            <table className="modern-table">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Role</th>
                  <th scope="col">Division</th>
                  <th scope="col">Email</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{u.designation}</div>
                    </td>
                    <td>
                      <span className={`status-pill ${u.role === 'Director' ? 'completed' : 'info'}`}>{u.role}</span>
                    </td>
                    <td style={{ fontSize: '12px', fontWeight: 500 }}>
                      {u.assignedBusiness === 'ALL' ? 'All Divisions' : u.assignedBusiness}
                    </td>
                    <td style={{ fontSize: '11.5px', fontFamily: 'var(--font-family-mono)', color: 'var(--text-muted)' }}>
                      {u.email}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="bento-card col-5" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="card-header-row" style={{ marginBottom: 0 }}>
            <h2 className="card-title">Setup &amp; Safety Copies</h2>
          </div>

          <div style={{ background: '#faf6f3', border: '1px solid rgba(94,32,4,0.08)', borderRadius: 'var(--radius-sm)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '12px' }}>
              <FileCode size={14} color="#0284c7" aria-hidden="true" />
              <span>Automatic Document Numbering</span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
              Quotes: <code>{sysSettings.qtnPrefix}</code> • Orders: <code>{sysSettings.poPrefix}</code> • Jobs: <code>{sysSettings.projPrefix}</code>
            </div>
          </div>

          <div style={{ background: '#ecfdf5', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 'var(--radius-sm)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '12px', color: '#065f46' }}>
              <Database size={14} color="#059669" aria-hidden="true" />
              <span>Save or Restore a Safety Copy</span>
            </div>
            <div style={{ fontSize: '11.5px', color: '#047857' }}>
              Download a backup file of all company records, checklists, and safety limits anytime.
            </div>
            <button
              type="button"
              className="btn-lime"
              style={{ fontSize: '11.5px', padding: '6px 14px', borderRadius: '9999px', alignSelf: 'flex-start' }}
              onClick={() => onNavigateToTab('settings')}
            >
              <Settings size={13} aria-hidden="true" />
              <span>Open Settings &amp; Backups</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
};
