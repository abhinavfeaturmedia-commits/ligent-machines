import React from 'react';
import { Building2, Globe, Lock, ShieldCheck } from 'lucide-react';
import { StaffAccessManager } from '../components/StaffAccessManager';
import { industrialStore } from '../services/store';

export const StaffManagementModule: React.FC = () => {
  const businessUnits = industrialStore.getBusinessUnits();
  const users = industrialStore.getUsers();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="explain-banner">
        <ShieldCheck size={18} color="var(--color-emerald)" />
        <div style={{ flex: 1, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Role &amp; Division Isolation Security:</strong>{' '}
          Create corporate logins here and allocate each team member&apos;s email, password, role permissions, and company division. Scoped employees strictly see only their assigned division, while Directors oversee the entire group.
        </div>
      </div>

      <StaffAccessManager />

      {/* Corporate Operating Entities Reference */}
      <div className="bento-card col-12" style={{ padding: '22px' }}>
        <div className="card-header-row" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(2, 132, 199, 0.08)',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Globe size={17} />
            </div>
            <div>
              <h2 className="card-title" style={{ fontSize: '15px' }}>
                Operating Business Divisions
              </h2>
              <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>
                Live active headcount currently allocated across each division
              </div>
            </div>
          </div>
          <span className="status-pill completed">{businessUnits.length} Divisions</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          {businessUnits.map((unit) => {
            const count = users.filter((u) => u.assignedBusiness === unit.name).length;
            return (
              <div
                key={unit.id}
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-subtle)',
                  borderTop: `3px solid ${unit.color}`,
                  borderRadius: '12px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: '#ffffff',
                      background: unit.color,
                      padding: '2px 8px',
                      borderRadius: '5px',
                    }}
                  >
                    {unit.code}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Lock size={11} />
                    {count} Active Staff
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Building2 size={14} color={unit.color} />
                  <span>{unit.name}</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-tertiary)' }}>{unit.tagline}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
