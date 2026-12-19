import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';

export interface PriorityActionItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  toneBg: string;
  toneColor: string;
  count?: number;
  isUrgent?: boolean;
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
  const defaultAttention =
    attentionCount === 1
      ? '1 Item Needs Attention'
      : `${attentionCount} Items Need Attention`;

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
                <AlertTriangle size={12} aria-hidden="true" /> {attentionLabel || defaultAttention}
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
          <button
            key={item.id}
            type="button"
            className={`calm-priority-btn${item.isUrgent ? ' is-urgent' : ''}`}
            onClick={item.onClick}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minInlineSize: 0 }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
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
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.25 }}>{item.title}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.3, marginTop: '1px' }}>{item.subtitle}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              {item.count !== undefined && item.count > 0 && (
                <span
                  className="calm-priority-count"
                  style={{ background: item.toneBg, color: item.toneColor }}
                >
                  {item.count}
                </span>
              )}
              <ArrowRight size={14} className="calm-priority-arrow" aria-hidden="true" />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};

export interface KpiMeterSegment {
  pct: number;
  color: string;
  label?: string;
}

export interface KpiMeterConfig {
  segments: KpiMeterSegment[];
  targetMarkPercent?: number;
  caption?: string;
}

export interface KpiCardItem {
  id: string;
  label: string;
  value: string;
  valueUnit?: string;
  sublabel: string;
  badgeText: string;
  badgeTone: 'completed' | 'warning' | 'alert' | 'info' | 'neutral';
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  valueColor?: string;
  meter?: KpiMeterConfig;
  onClick?: () => void;
}

export const KpiSummaryGrid: React.FC<{ items: KpiCardItem[] }> = ({ items }) => {
  return (
    <section aria-label="Key numbers" className="apple-kpi-grid-4">
      {items.map(kpi => {
        const inner = (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', width: '100%' }}>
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
                display: 'flex',
                alignItems: 'baseline',
                gap: '6px',
                fontSize: 'clamp(1.375rem, 1.15rem + 0.5vw, 1.6rem)',
                fontWeight: 700,
                fontFamily: 'var(--font-family-number)',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.025em',
                lineHeight: 1.15,
                color: kpi.valueColor || 'var(--color-primary-dark)'
              }}
            >
              <span>{kpi.value}</span>
              {kpi.valueUnit && (
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '-0.01em' }}>
                  {kpi.valueUnit}
                </span>
              )}
            </div>

            {kpi.meter && (
              <div className="kpi-meter-wrap">
                <div className="kpi-meter-track">
                  {kpi.meter.segments.map((seg, i) => {
                    const widthPct = Math.max(0, Math.min(100, seg.pct));
                    if (widthPct <= 0) return null;
                    return (
                      <div
                        key={i}
                        title={seg.label}
                        className="kpi-meter-seg"
                        style={{ inlineSize: `${widthPct}%`, background: seg.color }}
                      />
                    );
                  })}
                  {kpi.meter.targetMarkPercent !== undefined && (
                    <span
                      className="kpi-meter-target"
                      style={{ insetInlineStart: `${Math.max(4, Math.min(96, kpi.meter.targetMarkPercent))}%` }}
                      aria-hidden="true"
                    />
                  )}
                </div>
                {kpi.meter.caption && (
                  <span className="kpi-meter-caption">{kpi.meter.caption}</span>
                )}
              </div>
            )}

            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.35 }}>{kpi.sublabel}</span>
          </>
        );

        if (kpi.onClick) {
          return (
            <button
              key={kpi.id}
              type="button"
              className="apple-kpi-card is-interactive"
              onClick={kpi.onClick}
            >
              {inner}
            </button>
          );
        }

        return (
          <article key={kpi.id} className="apple-kpi-card">
            {inner}
          </article>
        );
      })}
    </section>
  );
};
