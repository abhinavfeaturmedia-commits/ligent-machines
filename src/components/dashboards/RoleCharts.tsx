import React from 'react';
import { ArrowRight } from 'lucide-react';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

interface DonutVisualCardProps {
  title: string;
  subtitle: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegment[];
  colSpan?: 'col-5' | 'col-6' | 'col-7';
  actionLabel?: string;
  onAction?: () => void;
}

export const DonutVisualCard: React.FC<DonutVisualCardProps> = ({
  title,
  subtitle,
  centerValue,
  centerLabel,
  segments,
  colSpan = 'col-5',
  actionLabel,
  onAction
}) => {
  const total = segments.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const safeTotal = total > 0 ? total : 1;
  const r = 38;
  const c = 2 * Math.PI * r;
  const gap = segments.filter(s => s.value > 0).length > 1 ? 2.5 : 0;
  const activeCount = segments.filter(s => s.value > 0).length;
  const available = Math.max(10, c - activeCount * gap);
  let cumulative = 0;

  return (
    <article className={`bento-card ${colSpan} simple-chart-card`}>
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">{title}</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>
        {actionLabel && onAction && (
          <button
            type="button"
            className="btn-ghost"
            style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(15,23,42,0.08)', borderRadius: '9999px' }}
            onClick={onAction}
          >
            <span>{actionLabel}</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="simple-donut-layout">
        <div style={{ position: 'relative', inlineSize: '132px', blockSize: '132px', flexShrink: 0, marginInline: 'auto' }}>
          <svg
            viewBox="0 0 100 100"
            role="img"
            aria-label={`${title}: ${segments.map(s => `${s.label} ${s.value}`).join(', ')}`}
            style={{ inlineSize: '100%', blockSize: '100%', display: 'block', transform: 'rotate(-90deg)' }}
          >
            <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(94, 32, 4, 0.08)" strokeWidth="9" />
            {total === 0 ? (
              <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(94, 32, 4, 0.14)" strokeWidth="9" strokeDasharray={`${c} 0`} />
            ) : (
              segments.map((seg) => {
                if (seg.value <= 0) return null;
                const segLen = (seg.value / safeTotal) * available;
                const dashArray = `${segLen} ${c - segLen}`;
                const offset = -cumulative;
                cumulative += segLen + gap;
                return (
                  <circle
                    key={seg.label}
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="9"
                    strokeDasharray={dashArray}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                  />
                );
              })
            )}
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              pointerEvents: 'none'
            }}
          >
            <span style={{ fontSize: '19px', fontWeight: 700, fontFamily: 'var(--font-family-number)', color: 'var(--text-main)', lineHeight: 1.1 }}>
              {centerValue}
            </span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>{centerLabel}</span>
          </div>
        </div>

        <div style={{ flex: 1, minInlineSize: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {segments.map(seg => {
            const pct = total > 0 ? Math.round((seg.value / safeTotal) * 100) : 0;
            return (
              <div key={seg.label} className="simple-bar-row" style={{ padding: '7px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '12px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--text-main)' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: seg.color, flexShrink: 0 }} aria-hidden="true" />
                    <span>{seg.label}</span>
                  </span>
                  <strong style={{ fontFamily: 'var(--font-family-number)', fontVariantNumeric: 'tabular-nums' }}>
                    {seg.sublabel || `${seg.value} (${pct}%)`}
                  </strong>
                </div>
                <div className="simple-bar-track" style={{ blockSize: '5px' }}>
                  <div className="simple-bar-fill" style={{ inlineSize: `${seg.value > 0 ? Math.max(6, pct) : 0}%`, background: seg.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
};

export interface HorizontalBarRow {
  id: string;
  label: string;
  accentDotColor?: string;
  sublabel?: string;
  valueText: string;
  percent: number;
  color: string;
  secondaryLabel?: string;
  secondaryPercent?: number;
  secondaryColor?: string;
  statusText?: string;
  statusTone?: 'completed' | 'warning' | 'alert' | 'info' | 'neutral';
  isSelected?: boolean;
  onClick?: () => void;
}

interface HorizontalBarsCardProps {
  title: string;
  subtitle: string;
  rows: HorizontalBarRow[];
  colSpan?: 'col-5' | 'col-6' | 'col-7';
  actionLabel?: string;
  onAction?: () => void;
  emptyText?: string;
  legend?: { label: string; color: string }[];
}

export const HorizontalBarsCard: React.FC<HorizontalBarsCardProps> = ({
  title,
  subtitle,
  rows,
  colSpan = 'col-7',
  actionLabel,
  onAction,
  emptyText = 'Nothing to show right now.',
  legend
}) => {
  return (
    <article className={`bento-card ${colSpan} simple-chart-card`}>
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h2 className="card-title">{title}</h2>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {legend && legend.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: 'var(--text-secondary)' }}>
              {legend.map(item => (
                <span key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: item.color }} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          )}
          {actionLabel && onAction && (
            <button
              type="button"
              className="btn-ghost"
              style={{ fontSize: '11.5px', padding: '4px 10px', border: '1px solid rgba(15,23,42,0.08)', borderRadius: '9999px' }}
              onClick={onAction}
            >
              <span>{actionLabel}</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div style={{ padding: '22px', textAlign: 'center', background: '#faf6f3', borderRadius: 'var(--radius-md)', fontSize: '12px', color: 'var(--text-muted)' }}>
          {emptyText}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {rows.map(row => {
            const inner = (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ minInlineSize: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', fontWeight: 600, color: 'var(--text-main)' }}>
                      {row.accentDotColor && (
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: row.accentDotColor,
                            flexShrink: 0
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{row.label}</span>
                    </div>
                    {row.sublabel && <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '1px' }}>{row.sublabel}</div>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <strong style={{ fontSize: '12px', fontFamily: 'var(--font-family-number)', color: 'var(--text-main)' }}>
                      {row.valueText}
                    </strong>
                    {row.statusText && (
                      <span className={`status-pill ${row.statusTone || 'info'}`} style={{ fontSize: '10px' }}>
                        {row.statusText}
                      </span>
                    )}
                  </div>
                </div>
                <div className="simple-bar-track">
                  <div
                    className="simple-bar-fill"
                    style={{
                      inlineSize: `${row.percent > 0 ? Math.max(4, Math.min(100, row.percent)) : 0}%`,
                      background: row.color
                    }}
                  />
                </div>
                {row.secondaryPercent !== undefined && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div className="simple-bar-track" style={{ blockSize: '6px', flex: 1 }}>
                      <div
                        className="simple-bar-fill"
                        style={{
                          inlineSize: `${row.secondaryPercent > 0 ? Math.max(4, Math.min(100, row.secondaryPercent)) : 0}%`,
                          background: row.secondaryColor || '#d97706'
                        }}
                      />
                    </div>
                    {row.secondaryLabel && (
                      <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', flexShrink: 0 }}>{row.secondaryLabel}</span>
                    )}
                  </div>
                )}
              </>
            );

            if (row.onClick) {
              return (
                <button
                  key={row.id}
                  type="button"
                  className="simple-bar-row is-clickable"
                  onClick={row.onClick}
                  style={row.isSelected ? { borderColor: '#fd6702', background: '#fff4ec', boxShadow: '0 0 0 1px rgba(253,103,2,0.18)' } : undefined}
                >
                  {inner}
                </button>
              );
            }

            return (
              <div key={row.id} className="simple-bar-row">
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
};

export interface HealthSlice {
  label: string;
  value: number;
  amountText: string;
  color: string;
  onClick?: () => void;
}

interface StackedHealthCardProps {
  title: string;
  subtitle: string;
  totalLabel: string;
  slices: HealthSlice[];
  footerNote?: string;
  colSpan?: 'col-5' | 'col-6' | 'col-7';
  actionLabel?: string;
  onAction?: () => void;
  badgeText?: string;
  badgeTone?: 'completed' | 'warning' | 'alert' | 'info' | 'neutral';
  metaChips?: Array<{ label: string; value: string; tone?: 'completed' | 'warning' | 'alert' | 'info' | 'neutral' }>;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export const StackedHealthCard: React.FC<StackedHealthCardProps> = React.memo(({
  title,
  subtitle,
  totalLabel,
  slices,
  footerNote,
  colSpan = 'col-5',
  actionLabel,
  onAction,
  badgeText,
  badgeTone = 'neutral',
  metaChips,
  emptyMessage = 'No customer bills issued yet. Paid, coming due, and overdue splits appear here automatically.',
  emptyActionLabel,
  onEmptyAction
}) => {
  const rawTotal = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const total = rawTotal || 1;

  return (
    <article className={`bento-card ${colSpan} simple-chart-card`}>
      <div className="card-header-row" style={{ marginBottom: 0, flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ minInlineSize: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
            <h2 className="card-title">{title}</h2>
            {badgeText && (
              <span className={`status-pill ${badgeTone}`} style={{ fontSize: '10px' }}>
                {badgeText}
              </span>
            )}
          </div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>{subtitle}</div>
        </div>
        {actionLabel && onAction && (
          <button
            type="button"
            className="btn-ghost dash-chip-link"
            onClick={onAction}
          >
            <span>{actionLabel}</span>
            <ArrowRight size={12} aria-hidden="true" />
          </button>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-card-subtle)',
            border: '1px solid rgba(94, 32, 4, 0.065)'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Total Tracked</span>
            <strong style={{ fontSize: '20px', fontFamily: 'var(--font-family-number)', fontVariantNumeric: 'tabular-nums', color: 'var(--color-primary-dark)', lineHeight: 1.15 }}>
              {totalLabel}
            </strong>
          </div>
          {metaChips && metaChips.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {metaChips.map(chip => (
                <div key={chip.label} className="stacked-meta-chip">
                  <span>{chip.label}</span>
                  <strong>{chip.value}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className={`stacked-health-track${rawTotal === 0 ? ' is-empty' : ''}`}
          role="img"
          aria-label={`${title}: ${slices.map(s => `${s.label} ${s.amountText}`).join(', ')}`}
        >
          {slices.map(s => {
            const pct = (Math.max(0, s.value) / total) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={s.label}
                title={`${s.label}: ${s.amountText}`}
                style={{ inlineSize: `${pct}%`, blockSize: '100%', background: s.color }}
              />
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: '8px' }}>
          {slices.map(s => {
            const pct = rawTotal > 0 ? Math.round((Math.max(0, s.value) / rawTotal) * 100) : 0;
            const content = (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', fontSize: '11px', color: 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minInlineSize: 0 }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: s.color, flexShrink: 0 }} aria-hidden="true" />
                    <span className="dash-truncate">{s.label}</span>
                  </span>
                  {rawTotal > 0 && (
                    <span style={{ fontSize: '10px', fontWeight: 600, fontFamily: 'var(--font-family-number)' }}>
                      {pct}%
                    </span>
                  )}
                </div>
                <strong style={{ fontSize: '14px', fontFamily: 'var(--font-family-number)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-main)' }}>
                  {s.amountText}
                </strong>
              </>
            );
            return s.onClick ? (
              <button
                key={s.label}
                type="button"
                className="simple-bar-row is-clickable"
                style={{ padding: '9px 10px' }}
                onClick={s.onClick}
              >
                {content}
              </button>
            ) : (
              <div key={s.label} className="simple-bar-row" style={{ padding: '9px 10px' }}>
                {content}
              </div>
            );
          })}
        </div>

        {rawTotal === 0 && (
          <div className="dash-quiet-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', marginTop: 'auto' }}>
            <span style={{ flex: '1 1 200px' }}>{emptyMessage}</span>
            {emptyActionLabel && onEmptyAction && (
              <button
                type="button"
                className="btn-ghost dash-inline-link"
                onClick={onEmptyAction}
              >
                {emptyActionLabel} →
              </button>
            )}
          </div>
        )}

        {footerNote && (
          <div style={{ marginTop: 'auto', fontSize: '11.5px', color: 'var(--text-muted)', paddingTop: '10px', borderTop: '1px dashed rgba(94, 32, 4, 0.11)' }}>
            {footerNote}
          </div>
        )}
      </div>
    </article>
  );
});
