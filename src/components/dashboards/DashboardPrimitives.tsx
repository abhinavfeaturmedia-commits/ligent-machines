import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

export interface PriorityActionItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  toneBg: string;
  toneColor: string;
  onClick: () => void;
}

interface PriorityStripProps {
  attentionCount: number;
  clearLabel?: string;
  attentionLabel?: string;
  leftExtra?: React.ReactNode;
  rightActions?: React.ReactNode;
  items: PriorityActionItem[];
}

export const PriorityStrip: React.FC<PriorityStripProps> = ({
  attentionCount,
  clearLabel = 'All Clear Today',
  attentionLabel,
  leftExtra,
  rightActions,
  items
}) => {
  return (
    <section aria-label="Today's priorities" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className={`status-pill ${attentionCount === 0 ? 'completed' : 'warning'}`}>
            {attentionCount === 0 ? (
              <>
                <CheckCircle2 size={12} aria-hidden="true" /> {clearLabel}
              </>
            ) : (
              <>
                <AlertTriangle size={12} aria-hidden="true" /> {attentionLabel || `${attentionCount} Items Need Attention`}
              </>
            )}
          </span>
          {leftExtra}
        </div>
        {rightActions && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {rightActions}
          </div>
        )}
      </div>

      <div className="calm-priority-strip">
        {items.map(item => (
          <button key={item.id} type="button" className="calm-priority-btn" onClick={item.onClick}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minInlineSize: 0 }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '9px',
                  background: item.toneBg,
                  color: item.toneColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {item.icon}
              </div>
              <div style={{ minInlineSize: 0 }}>
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>{item.title}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.subtitle}</div>
              </div>
            </div>
            <ArrowRight size={14} color="#94a3b8" aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
};

export interface KpiCardItem {
  id: string;
  label: string;
  value: string;
  sublabel: string;
  badgeText: string;
  badgeTone: 'completed' | 'warning' | 'alert' | 'info' | 'neutral';
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  valueColor?: string;
}

export const KpiSummaryGrid: React.FC<{ items: KpiCardItem[] }> = ({ items }) => {
  return (
    <section aria-label="Key numbers" className="apple-kpi-grid-4">
      {items.map(kpi => (
        <article key={kpi.id} className="apple-kpi-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', minInlineSize: 0 }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  background: kpi.iconBg,
                  color: kpi.iconColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {kpi.icon}
              </div>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                {kpi.label}
              </span>
            </div>
            <span className={`status-pill ${kpi.badgeTone}`} style={{ fontSize: '10px', flexShrink: 0 }}>
              {kpi.badgeText}
            </span>
          </div>
          <div
            style={{
              fontSize: '23px',
              fontWeight: 700,
              fontFamily: 'var(--font-family-number)',
              color: kpi.valueColor || 'var(--text-main)'
            }}
          >
            {kpi.value}
          </div>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{kpi.sublabel}</span>
        </article>
      ))}
    </section>
  );
};
