// Ligent Machines — Executive Business Analytics & Intelligence Engine
// Apple-Inspired Redesign: Elegance, Subtraction, Optical Balance & Tactile Physics
// Eliminates duplicate headers, features symmetrical 5-column porcelain KPI cards, Apple Card trajectory, and custom minimalist sliders

import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  Briefcase,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Award,
  Trophy,
  ChevronRight,
  Printer,
  Sliders,
  Flame,
  Zap,
  ArrowRight,
  Building2,
  Boxes,
  Percent,
  RotateCcw,
  CheckCircle,
  FileSpreadsheet
} from 'lucide-react';
import { industrialStore } from '../services/store';
import {
  AnalyticsTimeframe,
  BusinessScope,
  ExecutiveAnalyticsData,
  NavigationIntent
} from '../types';
import { NavTab } from '../components/Sidebar';

interface AnalyticsModuleProps {
  onNavigateToTab: (tab: NavTab | NavigationIntent) => void;
}

export const AnalyticsModule: React.FC<AnalyticsModuleProps> = ({ onNavigateToTab }) => {
  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('fy');
  const [selectedScope, setSelectedScope] = useState<BusinessScope>(industrialStore.getBusinessScope());
  const [incentivePct, setIncentivePct] = useState<number>(industrialStore.getDefaultIncentivePercentage());
  const [hoveredTrajectoryIdx, setHoveredTrajectoryIdx] = useState<number | null>(null);

  // What-If Simulator state
  const [simMarginBoost, setSimMarginBoost] = useState<number>(2.0); // % boost
  const [simDsoReduction, setSimDsoReduction] = useState<number>(10); // days faster
  const [simWinRateBoost, setSimWinRateBoost] = useState<number>(5.0); // % higher win rate

  // Store data subscription (syncs scope & incentive policy dynamically)
  const [storeTick, setStoreTick] = useState(0);

  useEffect(() => {
    const unsub = industrialStore.subscribe(() => {
      setStoreTick(t => t + 1);
      setSelectedScope(industrialStore.getBusinessScope());
      setIncentivePct(industrialStore.getDefaultIncentivePercentage());
    });
    return unsub;
  }, []);

  const analytics: ExecutiveAnalyticsData = useMemo(
    () => industrialStore.getExecutiveAnalytics(timeframe, selectedScope),
    [timeframe, selectedScope, storeTick]
  );

  const kpis = analytics.kpis;
  const trajectory = analytics.trajectory;
  const verticals = analytics.verticals;
  const topClients = analytics.topClients;
  const marginLeakage = analytics.marginLeakage;
  const receivablesAging = analytics.receivablesAging;
  const funnel = analytics.funnel;
  const recommendations = analytics.recommendations;

  // Simulator calculations
  const simAnnualProfitGain = useMemo(() => {
    const extraMarginCash = (kpis.totalInvoicedRevenue * (simMarginBoost / 100));
    const extraWinCash = (kpis.activePipelineValue * (simWinRateBoost / 100) * 0.28);
    return Math.round(extraMarginCash + extraWinCash);
  }, [kpis, simMarginBoost, simWinRateBoost]);

  const simLiquidityUnlocked = useMemo(() => {
    const dailyRev = kpis.totalInvoicedRevenue / 365;
    return Math.round(dailyRev * simDsoReduction);
  }, [kpis, simDsoReduction]);

  // Print executive brief
  const handlePrint = () => {
    window.print();
  };

  // Trajectory SVG coordinates
  const svgWidth = 660;
  const svgHeight = 220;
  const padX = 36;
  const padY = 24;
  const chartW = svgWidth - padX * 2;
  const chartH = svgHeight - padY * 2;

  const maxRev = Math.max(...trajectory.map(p => Math.max(p.actualRevenue, p.forecastRevenue))) * 1.15 || 120;
  const getX = (idx: number) => padX + (idx / Math.max(1, trajectory.length - 1)) * chartW;
  const getY = (val: number) => svgHeight - padY - (val / maxRev) * chartH;

  const actualPath = trajectory.reduce((acc, p, i) => {
    const x = getX(i);
    const y = getY(p.actualRevenue);
    if (i === 0) return `M ${x},${y}`;
    const prevX = getX(i - 1);
    const prevY = getY(trajectory[i - 1].actualRevenue);
    const cx = prevX + (x - prevX) / 2;
    return `${acc} C ${cx},${prevY} ${cx},${y} ${x},${y}`;
  }, '');

  const forecastPath = trajectory.reduce((acc, p, i) => {
    const x = getX(i);
    const y = getY(p.forecastRevenue);
    if (i === 0) return `M ${x},${y}`;
    const prevX = getX(i - 1);
    const prevY = getY(trajectory[i - 1].forecastRevenue);
    const cx = prevX + (x - prevX) / 2;
    return `${acc} C ${cx},${prevY} ${cx},${y} ${x},${y}`;
  }, '');

  const actualArea = `${actualPath} L ${getX(trajectory.length - 1)},${svgHeight - padY} L ${getX(0)},${svgHeight - padY} Z`;

  const hoveredPoint = hoveredTrajectoryIdx !== null ? trajectory[hoveredTrajectoryIdx] : null;

  return (
    <div className="analytics-module-container" style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingBottom: '32px' }}>
      
      {/* 1. Sleek Floating Glass Filter Bar (Eliminates Duplicate Header) */}
      <div className="analytics-glass-toolbar">
        {/* Left: Scope Selector with Pulse Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Scope:
            </span>
            <select
              value={selectedScope}
              onChange={(e) => {
                const next = e.target.value as BusinessScope;
                setSelectedScope(next);
                industrialStore.setBusinessScope(next);
              }}
              className="card-dropdown-select"
              aria-label="Filter analytics by business scope"
              style={{
                fontSize: '12.5px',
                padding: '6px 14px'
              }}
            >
              <option value="ALL">Consolidated (All 4 Businesses)</option>
              <option value="Machine Shop">Machine Shop (5-Axis CNC)</option>
              <option value="Fabrication">Fabrication & Heavy Structures</option>
              <option value="Machine Repair & Selling">Machine Repair & Rebuilt Machinery</option>
              <option value="Civil Construction">Civil Construction & Foundations</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', borderLeft: '1px solid rgba(15,23,42,0.08)', paddingLeft: '12px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block', boxShadow: '0 0 0 2px rgba(16,185,129,0.2)' }} />
            <span>Peenya Yard & ERP Live Synced</span>
          </div>
        </div>

        {/* Right: macOS-Style Segmented Timeframe Control & PDF Export */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div className="apple-segmented-group">
            {[
              { id: '30d', label: '30 Days' },
              { id: '90d', label: 'Quarter (Q4)' },
              { id: 'fy', label: 'FY 2026-27' },
              { id: 'all', label: 'All Time' }
            ].map((tf) => (
              <button
                key={tf.id}
                className={`apple-segmented-btn ${timeframe === tf.id ? 'active' : ''}`}
                onClick={() => setTimeframe(tf.id as AnalyticsTimeframe)}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <button
            onClick={handlePrint}
            className="btn-action"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              background: '#ffffff',
              border: '1px solid rgba(15,23,42,0.1)',
              fontSize: '11.5px',
              fontWeight: 600,
              color: 'var(--text-main)',
              cursor: 'pointer',
              boxShadow: 'var(--shadow-xs)'
            }}
            title="Print or Save Executive Brief as PDF"
          >
            <Printer size={13} color="#059669" />
            <span>Executive Brief (PDF)</span>
          </button>
        </div>
      </div>

      {/* 2. Symmetrical 5-Column Porcelain KPI Bar */}
      <div className="analytics-kpi-grid">
        {/* KPI 1: Realized Revenue */}
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: 'var(--color-pill-mint-bg)', color: 'var(--color-brand-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <DollarSign size={15} />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Realized Revenue
              </span>
            </div>
            <span style={{ fontSize: '10px', fontWeight: 700, color: kpis.revenueGrowthYoY >= 0 ? '#059669' : '#dc2626', background: kpis.revenueGrowthYoY >= 0 ? '#ecfdf5' : '#fef2f2', padding: '2px 6px', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '2px' }}>
              <ArrowUpRight size={11} />
              {kpis.revenueGrowthYoY > 0 ? `+${kpis.revenueGrowthYoY}%` : `${kpis.revenueGrowthYoY}%`}
            </span>
          </div>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-primary-dark)', letterSpacing: '-0.03em', fontFamily: 'var(--font-family-number)' }}>
              ₹{(kpis.totalInvoicedRevenue / 10000000).toFixed(2)} Cr
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              ₹{(kpis.totalInvoicedRevenue / 100000).toFixed(1)}L milestone billings
            </div>
          </div>
        </div>

        {/* KPI 2: Net Operating Profit */}
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: 'var(--color-pill-mint-bg)', color: 'var(--color-brand-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Percent size={15} />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Net Profit
              </span>
            </div>
            <span style={{ fontSize: '10px', fontWeight: 700, color: '#059669', background: '#ecfdf5', padding: '2px 6px', borderRadius: '9999px' }}>
              {kpis.netMarginPercent}% Margin
            </span>
          </div>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#059669', letterSpacing: '-0.03em', fontFamily: 'var(--font-family-number)' }}>
              ₹{(kpis.netProfit / 100000).toFixed(1)}L
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {kpis.marginDeltaVsTarget >= 0 ? `+${kpis.marginDeltaVsTarget}%` : `${kpis.marginDeltaVsTarget}%`} vs {analytics.targetMargin ?? 20}% target hurdle
            </div>
          </div>
        </div>

        {/* KPI 3: Active Pipeline & Win Rate */}
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: 'var(--color-info-bg)', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Briefcase size={15} />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Active Pipeline
              </span>
            </div>
            <span style={{ fontSize: '10px', fontWeight: 700, color: '#0284c7', background: '#f0f9ff', padding: '2px 6px', borderRadius: '9999px' }}>
              {kpis.quoteWinRatePercent}% Win
            </span>
          </div>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-primary-dark)', letterSpacing: '-0.03em', fontFamily: 'var(--font-family-number)' }}>
              ₹{(kpis.activePipelineValue / 100000).toFixed(1)}L
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Avg won order: ₹{(kpis.averageDealSize / 100000).toFixed(1)}L
            </div>
          </div>
        </div>

        {/* KPI 4: Liquid Buffer & Cash Balance */}
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: 'var(--color-warning-bg)', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={15} />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Liquid Buffer
              </span>
            </div>
            <span style={{ fontSize: '10px', fontWeight: 700, color: kpis.cashBalance >= 0 ? '#b45309' : '#dc2626', background: kpis.cashBalance >= 0 ? '#fffbeb' : '#fef2f2', padding: '2px 6px', borderRadius: '9999px' }}>
              {kpis.cashBalance > 0 ? 'Positive' : kpis.cashBalance < 0 ? 'Deficit' : 'Neutral'}
            </span>
          </div>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-primary-dark)', letterSpacing: '-0.03em', fontFamily: 'var(--font-family-number)' }}>
              ₹{(kpis.cashBalance / 10000000).toFixed(2)} Cr
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Collections minus PO &amp; site spend
            </div>
          </div>
        </div>

        {/* KPI 5: Cash Conversion Cycle (DSO) */}
        <div className="apple-kpi-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: 'var(--color-pill-mint-bg)', color: 'var(--color-brand-emerald)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Clock size={15} />
              </div>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Avg. Payment Wait
              </span>
            </div>
            <span style={{ fontSize: '10px', fontWeight: 700, color: kpis.dsoHealth === 'Critical' || kpis.dsoHealth === 'Attention' ? '#b45309' : '#059669', background: kpis.dsoHealth === 'Critical' || kpis.dsoHealth === 'Attention' ? '#fffbeb' : '#ecfdf5', padding: '2px 6px', borderRadius: '9999px' }}>
              {kpis.dsoHealth}
            </span>
          </div>
          <div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--color-primary-dark)', letterSpacing: '-0.03em', fontFamily: 'var(--font-family-number)' }}>
              {kpis.avgDsoDays} Days
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Goal: under 45 days
            </div>
          </div>
        </div>
      </div>

      {/* Gainsharing & Value-Engineering Performance (USP Engine) */}
      <div 
        style={{
          background: '#ffffff',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid rgba(5, 150, 105, 0.25)',
          padding: '16px 22px',
          boxShadow: 'var(--shadow-xs)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ width: '38px', height: '38px', borderRadius: '12px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Trophy size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-main)' }}>
                Gainsharing & Value-Engineering Performance (USP)
              </span>
              <span style={{ fontSize: '10.5px', fontWeight: 600, background: '#ecfdf5', color: '#047857', padding: '2px 7px', borderRadius: '9999px', border: '1px solid rgba(5, 150, 105, 0.2)' }}>
                Director Incentive Policy ({incentivePct}%)
              </span>
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Cumulative Cost Savings: <strong style={{ color: '#059669' }}>₹{(kpis.totalCostSavingsAchieved || 0).toLocaleString('en-IN')}</strong> • Team Incentives: <strong style={{ color: '#047857' }}>₹{(kpis.totalIncentivesDisbursed || 0).toLocaleString('en-IN')}</strong> • Net Company Retained: <strong style={{ color: '#0284c7' }}>+₹{(kpis.netRetainedSavings || 0).toLocaleString('en-IN')}</strong>
            </div>
          </div>
        </div>

        <button
          className="btn-lime"
          style={{ fontSize: '11.5px', padding: '6px 14px', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '5px' }}
          onClick={() => onNavigateToTab({ tab: 'finance', subTab: 'incentives' })}
        >
          <span>Open Gainsharing Ledger</span>
          <ArrowRight size={13} />
        </button>
      </div>

      {/* 3. Section 1: Trajectory Chart & Pipeline Funnel */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        {/* Forward Trajectory Multi-Curve Chart (col-8) */}
        <div className="bento-card col-8" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)', letterSpacing: '-0.01em' }}>
                    Revenue & Forecast Trajectory
                  </h2>
                  <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#059669', background: '#ecfdf5', padding: '2px 8px', borderRadius: '9999px' }}>
                    Forward Guidance
                  </span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Realized monthly billings vs budget forecast and gross margin line
                </div>
              </div>

              {/* Legend */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }} />
                  Actual Realized
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ width: '10px', height: '2px', background: '#64748b' }} />
                  Forecast Baseline
                </span>
              </div>
            </div>

            {/* SVG Trajectory Chart */}
            <div style={{ position: 'relative', width: '100%', height: '210px' }}>
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
              >
                <defs>
                  <linearGradient id="appleGreenGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Subtle Grid Lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                  const y = padY + (1 - pct) * chartH;
                  const val = Math.round(pct * maxRev);
                  return (
                    <g key={i}>
                      <line x1={padX} y1={y} x2={svgWidth - padX} y2={y} stroke="rgba(15,23,42,0.05)" strokeDasharray="3 3" />
                      <text x={padX - 8} y={y + 3.5} textAnchor="end" fontSize="9.5" fill="#94a3b8" fontFamily="var(--font-family-mono)">
                        ₹{val}L
                      </text>
                    </g>
                  );
                })}

                {/* Shaded Area under actual */}
                <path d={actualArea} fill="url(#appleGreenGlow)" />

                {/* Forecast Dashed Line */}
                <path d={forecastPath} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="4 4" />

                {/* Actual Curve */}
                <path d={actualPath} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />

                {/* Data points & X Labels */}
                {trajectory.map((p, i) => {
                  const x = getX(i);
                  const yAct = getY(p.actualRevenue);
                  const isHovered = hoveredTrajectoryIdx === i;

                  return (
                    <g key={i} onMouseEnter={() => setHoveredTrajectoryIdx(i)} onMouseLeave={() => setHoveredTrajectoryIdx(null)} style={{ cursor: 'pointer' }}>
                      {/* Month X-Axis Label */}
                      <text x={x} y={svgHeight - 4} textAnchor="middle" fontSize="10.5" fontWeight={isHovered ? 700 : 500} fill={isHovered ? '#0f172a' : '#64748b'}>
                        {p.periodLabel}
                      </text>

                      {/* Interactive Dot with Apple Ping */}
                      <circle cx={x} cy={yAct} r={isHovered ? 5.5 : 3.5} fill="#ffffff" stroke="#10b981" strokeWidth={isHovered ? 2.5 : 2} />
                    </g>
                  );
                })}
              </svg>

              {/* Frosted Glass Hover Tooltip */}
              {hoveredPoint && (
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '12px',
                    background: 'rgba(255, 255, 255, 0.92)',
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    color: 'var(--text-main)',
                    border: '1px solid rgba(15,23,42,0.08)',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    fontSize: '11px',
                    boxShadow: 'var(--shadow-dropdown)',
                    zIndex: 20,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                    pointerEvents: 'none'
                  }}
                >
                  <div style={{ fontWeight: 700, color: 'var(--color-primary-dark)', borderBottom: '1px solid rgba(15,23,42,0.06)', paddingBottom: '3px' }}>
                    {hoveredPoint.periodLabel} Breakdown
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Actual Billed:</span>
                    <strong style={{ color: '#059669' }}>₹{hoveredPoint.actualRevenue} Lakhs</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Forecast Target:</span>
                    <span>₹{hoveredPoint.forecastRevenue} Lakhs</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '14px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Net Margin:</span>
                    <strong style={{ color: 'var(--color-primary-dark)' }}>{hoveredPoint.targetMargin}% (₹{hoveredPoint.netProfit}L)</strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(15,23,42,0.06)', paddingTop: '10px', marginTop: '6px' }}>
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {kpis.totalInvoicedRevenue > 0
                ? <>Rolling 6-month realized margin: <strong>{kpis.netMarginPercent}%</strong> against {analytics.targetMargin ?? 20}% floor.</>
                : 'No realized billings in selected period yet.'}
            </span>
            <button
              onClick={() => onNavigateToTab('finance')}
              style={{ fontSize: '11.5px', fontWeight: 600, color: '#059669', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
            >
              <span>View Cost Ledger</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>

        {/* Stepped Conversion Funnel (col-4) */}
        <div className="bento-card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                Sales Conversion Velocity
              </h2>
              <span className="eyebrow-pill" style={{ color: '#0284c7', background: '#f0f9ff' }}>
                Pipeline Funnel
              </span>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '0 0 14px 0' }}>
              Drop-off rate from technical RFQ to realized cash in bank
            </p>

            {/* Stepped Funnel Blocks */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {funnel.map((step, idx) => {
                const widthPct = Math.max(34, (step.value / (funnel[0].value || 1)) * 100);
                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{step.stage}</span>
                      <span style={{ fontFamily: 'var(--font-family-mono)', color: 'var(--text-secondary)' }}>
                        ₹{(step.value / 100000).toFixed(1)}L
                      </span>
                    </div>
                    {/* Apple Smooth Pill Bar */}
                    <div style={{ width: '100%', height: '6px', background: 'rgba(15,23,42,0.04)', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${widthPct}%`,
                          height: '100%',
                          background: idx === 0 ? '#0f172a' : idx === 1 ? '#0284c7' : idx === 2 ? '#059669' : '#10b981',
                          borderRadius: '9999px',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: 'var(--text-muted)' }}>
                      <span>{step.count} active entries</span>
                      <span>Conversion: {step.conversionRate}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '10px', border: '1px solid rgba(15,23,42,0.06)', marginTop: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Lead-to-Order Yield</div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                {funnel[3]?.count || 0} POs won from {funnel[0]?.count || 0} leads
              </div>
            </div>
            <button
              onClick={() => onNavigateToTab('commercial')}
              className="btn-lime"
              style={{ fontSize: '11px', padding: '5px 12px', borderRadius: '9999px' }}
            >
              Open CRM
            </button>
          </div>
        </div>
      </div>

      {/* 4. Section 2: Star Performers (What is Performing Best?) */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        {/* 4-Vertical Performance & ROI Ranking Matrix (col-7) */}
        <div className="bento-card col-7" style={{ padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={16} color="#f59e0b" />
                <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Vertical Profitability Leaderboard
                </h2>
              </div>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                Comparing margin yields, capital ROI, and project execution delivery across all 4 business lines
              </p>
            </div>
            <span className="eyebrow-pill" style={{ background: '#fef3c7', color: '#92400e' }}>
              STAR PERFORMERS
            </span>
          </div>

          {/* Table / Matrix of Verticals */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {verticals.map((v) => (
              <div
                key={v.code}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(15,23,42,0.06)',
                  background: v.rank === 1 ? 'linear-gradient(90deg, rgba(16,185,129,0.05) 0%, rgba(255,255,255,0.8) 100%)' : '#ffffff',
                  boxShadow: '0 1px 2px rgba(15,23,42,0.02)',
                  transition: 'background var(--transition-fast)'
                }}
              >
                {/* Left: Code, Name, Status Badge */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '38%' }}>
                  <div
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      background: v.rank === 1 ? '#0f172a' : '#f1f5f9',
                      color: v.rank === 1 ? '#10b981' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '10.5px',
                      flexShrink: 0
                    }}
                  >
                    #{v.rank}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '12.5px', color: 'var(--color-primary-dark)' }}>
                      {v.vertical}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                      {v.activeProjectsCount} active jobs • <span style={{ color: v.onTimeDeliveryRate >= 90 ? '#059669' : '#d97706', fontWeight: 600 }}>{v.onTimeDeliveryRate}% on-time</span>
                    </div>
                  </div>
                </div>

                {/* Revenue & Share */}
                <div style={{ textAlign: 'right', width: '22%' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                    ₹{(v.revenue / 100000).toFixed(1)}L
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {v.revenueSharePercent}% of total
                  </div>
                </div>

                {/* Net Margin % */}
                <div style={{ textAlign: 'right', width: '20%' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: v.marginPercent >= 30 ? '#059669' : '#0284c7' }}>
                    {v.marginPercent}%
                  </div>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    ₹{(v.netProfit / 100000).toFixed(1)}L profit
                  </div>
                </div>

                {/* Status Tag */}
                <div style={{ textAlign: 'right', width: '20%' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: '10px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '9999px',
                      background:
                        v.status === 'Star Engine' ? '#ecfdf5' :
                        v.status === 'High Margin' ? '#f0fdf4' :
                        v.status === 'High Volume' ? '#f0f9ff' : '#fffbeb',
                      color:
                        v.status === 'Star Engine' ? '#065f46' :
                        v.status === 'High Margin' ? '#166534' :
                        v.status === 'High Volume' ? '#075985' : '#92400e',
                      border: '1px solid rgba(15,23,42,0.06)'
                    }}
                  >
                    {v.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Client Pareto 80/20 Matrix (col-5) */}
        <div className="bento-card col-5" style={{ padding: '20px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Building2 size={16} color="#0284c7" />
                <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Top Customers (80% of Sales)
                </h2>
              </div>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                Key client accounts driving most of our revenue
              </p>
            </div>
            <span className="eyebrow-pill" style={{ background: '#f0f9ff', color: '#0369a1' }}>
              KEY ACCOUNTS
            </span>
          </div>

          {/* Client List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {topClients.length === 0 ? (
              <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '8px' }}>
                No invoiced client revenue recorded in this scope and timeframe yet.
              </div>
            ) : topClients.slice(0, 5).map((client, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: client.isTopTier ? '#f8fafc' : '#ffffff',
                  border: '1px solid rgba(15,23,42,0.05)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '56%' }}>
                  <div
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      background: client.isTopTier ? '#0f172a' : '#f1f5f9',
                      color: client.isTopTier ? '#10b981' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      flexShrink: 0
                    }}
                  >
                    {idx + 1}
                  </div>
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-primary-dark)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                      {client.customerName}
                    </div>
                    <div style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>
                      {client.vertical} • {client.totalProjectsCount} projects
                    </div>
                  </div>
                </div>

                {/* Revenue & Margin */}
                <div style={{ textAlign: 'right', width: '24%' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, fontFamily: 'var(--font-family-mono)', color: 'var(--color-primary-dark)' }}>
                    ₹{(client.totalRevenue / 100000).toFixed(1)}L
                  </div>
                  <div style={{ fontSize: '9.5px', color: '#059669', fontWeight: 600 }}>
                    {client.grossMarginPercent}% Margin
                  </div>
                </div>

                {/* Punctuality Badge */}
                <div style={{ textAlign: 'right', width: '20%' }}>
                  <span
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 600,
                      color: client.paymentPunctualityScore >= 90 ? '#059669' : '#d97706',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '2px'
                    }}
                  >
                    <CheckCircle size={10} />
                    {client.avgPaymentDays}d pay
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '12px', padding: '7px 10px', borderRadius: '8px', background: 'rgba(16,185,129,0.06)', fontSize: '11px', color: '#065f46', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>Top 3 accounts account for <strong>{analytics.topClientsSharePercent ?? 0}%</strong> of total volume.</span>
            <button
              onClick={() => onNavigateToTab('master-data')}
              style={{ background: 'none', border: 'none', color: '#047857', fontWeight: 600, cursor: 'pointer', fontSize: '11px' }}
            >
              Client Directory →
            </button>
          </div>
        </div>
      </div>

      {/* 5. Section 3: Restrained Profit Leaks & Improvement Areas (No Saturated Alert Slop) */}
      <div className="bento-grid" style={{ marginBottom: 0 }}>
        {/* Leak 1: Margin Leakage Radar (col-4) */}
        <div className="bento-card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#fef2f2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Percent size={12} />
                </div>
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Discount &amp; Cost Losses
                </h3>
              </div>
              <span className="eyebrow-pill" style={{ color: '#dc2626', background: '#fef2f2' }}>
                PROFIT WATCH
              </span>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
              Profit lost through extra discounts and cost overruns
            </p>

            {/* Apple Clean Stat Tile */}
            <div style={{ background: '#ffffff', border: '1px solid rgba(239,68,68,0.15)', padding: '12px 14px', borderRadius: '10px', marginBottom: '12px', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '11px', color: '#991b1b', fontWeight: 600 }}>Total Conceded Discounts:</span>
                <span style={{ fontSize: '20px', fontWeight: 700, color: '#dc2626', fontFamily: 'var(--font-family-number)' }}>
                  ₹{(marginLeakage.totalDiscountGiven / 1000).toFixed(0)}K
                </span>
              </div>
              <div style={{ fontSize: '10.5px', color: '#b91c1c', marginTop: '2px' }}>
                Erodes {marginLeakage.discountErosionPercent}% of potential bottom-line profits
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid rgba(15,23,42,0.05)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Quotes Below {analytics.targetMargin ?? 20}% Target:</span>
                <span style={{ fontWeight: 600, color: '#d97706' }}>{marginLeakage.lowMarginQuotesCount} quotes flagged</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid rgba(15,23,42,0.05)' }}>
                <span style={{ color: 'var(--text-secondary)' }}>PO Budget Overrun Breaches:</span>
                <span style={{ fontWeight: 600, color: '#dc2626' }}>{marginLeakage.poBudgetBreachesCount} PO locked</span>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigateToTab('approvals')}
            className="btn-action"
            style={{
              marginTop: '14px',
              width: '100%',
              padding: '8px 12px',
              borderRadius: '9999px',
              background: '#f8fafc',
              color: 'var(--text-main)',
              fontWeight: 600,
              fontSize: '11.5px',
              border: '1px solid rgba(15,23,42,0.08)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <span>Review Commercial Overrides</span>
            <ArrowRight size={12} color="#059669" />
          </button>
        </div>

        {/* Leak 2: Receivables Aging & Trapped Cash (col-4) */}
        <div className="bento-card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#fffbeb', color: '#b45309', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={12} />
                </div>
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Receivables Aging Waterfall
                </h3>
              </div>
              <span className="eyebrow-pill" style={{ color: '#d97706', background: '#fffbeb' }}>
                TRAPPED CASH
              </span>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
              ₹{(receivablesAging.totalReceivables / 100000).toFixed(1)} Lakhs total customer dues awaiting clearance
            </p>

            {/* Apple Screen Time / Storage Capsule Bar */}
            <div style={{ display: 'flex', height: '8px', borderRadius: '9999px', overflow: 'hidden', gap: '2px', marginBottom: '10px', background: '#f1f5f9' }}>
              <div style={{ width: `${receivablesAging.totalReceivables > 0 ? (receivablesAging.currentUnder30Days / receivablesAging.totalReceivables) * 100 : 0}%`, background: '#10b981' }} title="0-30 Days Current" />
              <div style={{ width: `${receivablesAging.totalReceivables > 0 ? (receivablesAging.aging31To60Days / receivablesAging.totalReceivables) * 100 : 0}%`, background: '#f59e0b' }} title="31-60 Days Overdue" />
              <div style={{ width: `${receivablesAging.totalReceivables > 0 ? (receivablesAging.overdue60PlusDays / receivablesAging.totalReceivables) * 100 : 0}%`, background: '#ef4444' }} title="60+ Days High Risk" />
            </div>

            {/* Tri-Band Breakdown */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', marginBottom: '12px' }}>
              <span style={{ color: '#059669', fontWeight: 600 }}>0-30d: ₹{(receivablesAging.currentUnder30Days / 100000).toFixed(1)}L</span>
              <span style={{ color: '#d97706', fontWeight: 600 }}>31-60d: ₹{(receivablesAging.aging31To60Days / 100000).toFixed(1)}L</span>
              <span style={{ color: '#dc2626', fontWeight: 600 }}>60d+: ₹{(receivablesAging.overdue60PlusDays / 100000).toFixed(1)}L</span>
            </div>

            {/* High-risk Overdue Invoices List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              {receivablesAging.highRiskInvoices.length === 0 ? (
                <div style={{ padding: '10px', textAlign: 'center', fontSize: '11px', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '6px' }}>
                  No overdue customer bills in this scope.
                </div>
              ) : (
                receivablesAging.highRiskInvoices.slice(0, 2).map((inv, idx) => (
                  <div key={idx} style={{ background: '#f8fafc', padding: '6px 8px', borderRadius: '6px', fontSize: '10.5px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontWeight: 600, color: 'var(--color-primary-dark)', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{inv.customerName}</div>
                      <div style={{ color: '#64748b', fontSize: '9.5px' }}>{inv.invoiceNumber} • {inv.daysOverdue} days past due</div>
                    </div>
                    <div style={{ fontWeight: 700, color: '#dc2626', flexShrink: 0 }}>
                      ₹{(inv.amount / 100000).toFixed(1)}L
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigateToTab('finance')}
            className="btn-action"
            style={{
              marginTop: '14px',
              width: '100%',
              padding: '8px 12px',
              borderRadius: '9999px',
              background: '#f8fafc',
              color: 'var(--text-main)',
              fontWeight: 600,
              fontSize: '11.5px',
              border: '1px solid rgba(15,23,42,0.08)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <span>Open Accounts Receivable</span>
            <ArrowRight size={12} color="#059669" />
          </button>
        </div>

        {/* Leak 3: Dormant Stock & Capital Lockup (col-4) */}
        <div className="bento-card col-4" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '20px 22px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '7px', background: '#f0f9ff', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Boxes size={12} />
                </div>
                <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                  Dormant Yard Capital
                </h3>
              </div>
              <span className="eyebrow-pill" style={{ color: '#0369a1', background: '#f0f9ff' }}>
                PEENYA YARD
              </span>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
              Capital locked in physical warehouse stock with 0 movements in 60+ days
            </p>

            <div style={{ background: '#ffffff', border: '1px solid rgba(14,165,233,0.18)', padding: '12px 14px', borderRadius: '10px', marginBottom: '12px', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: '11px', color: '#0369a1', fontWeight: 600 }}>Dormant Stock Value:</span>
                <span style={{ fontSize: '20px', fontWeight: 700, color: '#0284c7', fontFamily: 'var(--font-family-number)' }}>
                  ₹{(analytics.dormantYardStockValue / 100000).toFixed(2)}L
                </span>
              </div>
              <div style={{ fontSize: '10.5px', color: '#0284c7', marginTop: '2px' }}>
                {analytics.dormantItemsCount} material lots unreserved in Central Stores
              </div>
            </div>

            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {(analytics.dormantItemsList || []).length === 0 ? (
                <div style={{ color: 'var(--text-muted)' }}>No unreserved dormant stock lots in this scope.</div>
              ) : (
                (analytics.dormantItemsList || []).map((item, idx) => (
                  <div key={idx}>
                    • <strong>{item.name}:</strong> {item.qtyLabel} at {item.location} (₹{(item.value / 100000).toFixed(2)}L)
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            onClick={() => onNavigateToTab('inventory')}
            className="btn-action"
            style={{
              marginTop: '14px',
              width: '100%',
              padding: '8px 12px',
              borderRadius: '9999px',
              background: '#f8fafc',
              color: 'var(--text-main)',
              fontWeight: 600,
              fontSize: '11.5px',
              border: '1px solid rgba(15,23,42,0.08)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px'
            }}
          >
            <span>Reallocate Peenya Stock</span>
            <ArrowRight size={12} color="#059669" />
          </button>
        </div>
      </div>

      {/* 6. Section 4: Automated Strategic Directives ("AI Executive Copilot") */}
      <div className="bento-card col-12" style={{ padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'var(--color-primary-dark)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={14} />
              </div>
              <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                Strategic Decision Engine & Growth Directives
              </h2>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
              Deterministic actionable directives prioritized by bottom-line profit impact and execution velocity
            </p>
          </div>
          <span className="eyebrow-pill" style={{ background: '#ecfdf5', color: '#065f46' }}>
            {recommendations.length} LIVE DIRECTIVE{recommendations.length === 1 ? '' : 'S'}
          </span>
        </div>

        {/* Live Directives Grid */}
        {recommendations.length === 0 ? (
          <div style={{ padding: '20px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '10px' }}>
            All active metrics are neutral or no transactions logged in this scope yet.
          </div>
        ) : (
        <div className="apple-kpi-grid-4">
          {recommendations.map((rec) => {
            const badgeBg =
              rec.type === 'growth' ? '#ecfdf5' :
              rec.type === 'cashflow' ? '#fffbeb' :
              rec.type === 'risk' ? '#fef2f2' : '#f0f9ff';
            const badgeColor =
              rec.type === 'growth' ? '#065f46' :
              rec.type === 'cashflow' ? '#92400e' :
              rec.type === 'risk' ? '#991b1b' : '#075985';
            const icon =
              rec.type === 'growth' ? <Flame size={12} /> :
              rec.type === 'cashflow' ? <Zap size={12} /> :
              rec.type === 'risk' ? <AlertTriangle size={12} /> : <Boxes size={12} />;

            return (
              <div
                key={rec.id}
                style={{
                  background: '#ffffff',
                  border: '1px solid rgba(15,23,42,0.06)',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: 'var(--shadow-xs)'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: badgeBg, color: badgeColor, fontSize: '9.5px', fontWeight: 700, padding: '2px 7px', borderRadius: '9999px', textTransform: 'uppercase' }}>
                      {icon}
                      {rec.type}
                    </span>
                    <span style={{ fontSize: '10px', fontWeight: 700, color: '#059669', fontFamily: 'var(--font-family-mono)' }}>
                      {rec.potentialGain}
                    </span>
                  </div>

                  <h4 style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--color-primary-dark)', margin: '0 0 6px 0', lineHeight: 1.3 }}>
                    {rec.title}
                  </h4>
                  <p style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.45, margin: 0 }}>
                    {rec.description}
                  </p>
                </div>

                <button
                  onClick={() => onNavigateToTab(rec.actionRoute as NavTab)}
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: '#f8fafc',
                    border: '1px solid rgba(15,23,42,0.06)',
                    fontSize: '10.5px',
                    fontWeight: 600,
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                  onMouseLeave={e => e.currentTarget.style.background = '#f8fafc'}
                >
                  <span>{rec.actionLabel}</span>
                  <ChevronRight size={12} color="#059669" />
                </button>
              </div>
            );
          })}
        </div>
        )}
      </div>

      {/* 7. Section 5: Interactive "What-If" Sensitivity Simulator (Custom Apple Sliders) */}
      <div className="bento-card col-12" style={{ padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Sliders size={14} />
              </div>
              <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--color-primary-dark)' }}>
                Interactive "What-If" Sensitivity Simulator
              </h2>
            </div>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
              Live stress-test levers: adjust target margins, receivables recovery velocity, or conversion rates to project bottom-line results
            </p>
          </div>
          <button
            onClick={() => {
              setSimMarginBoost(2.0);
              setSimDsoReduction(10);
              setSimWinRateBoost(5.0);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: 'none',
              border: 'none',
              fontSize: '11px',
              color: 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={12} />
            <span>Reset Levers</span>
          </button>
        </div>

        {/* Simulator Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '20px', alignItems: 'center' }}>
          {/* Sliders Container (col-7) */}
          <div style={{ gridColumn: 'span 7', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Slider 1: Margin Expansion */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                <span style={{ color: 'var(--color-primary-dark)' }}>Gross Margin Expansion (+{simMarginBoost.toFixed(1)}%)</span>
                <span style={{ color: '#059669', fontFamily: 'var(--font-family-mono)', background: '#ecfdf5', padding: '1px 7px', borderRadius: '4px' }}>
                  Current: {kpis.netMarginPercent}% → Target: {(kpis.netMarginPercent + simMarginBoost).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="6"
                step="0.5"
                value={simMarginBoost}
                onChange={(e) => setSimMarginBoost(parseFloat(e.target.value))}
                className="apple-slider"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>0% (As-is)</span>
                <span>+3% (Tighter quote floor)</span>
                <span>+6% (Aggressive value pricing)</span>
              </div>
            </div>

            {/* Slider 2: DSO Days Reduction */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                <span style={{ color: 'var(--color-primary-dark)' }}>Accelerate Receivables Collection (-{simDsoReduction} Days)</span>
                <span style={{ color: '#0284c7', fontFamily: 'var(--font-family-mono)', background: '#f0f9ff', padding: '1px 7px', borderRadius: '4px' }}>
                  Current: {kpis.avgDsoDays}d → Accelerated: {Math.max(15, kpis.avgDsoDays - simDsoReduction)}d
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="20"
                step="1"
                value={simDsoReduction}
                onChange={(e) => setSimDsoReduction(parseInt(e.target.value))}
                className="apple-slider"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>0 days (Current pace)</span>
                <span>-10 days (Milestone dispatch lock)</span>
                <span>-20 days (Advance terms)</span>
              </div>
            </div>

            {/* Slider 3: Quote Win-Rate Boost */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                <span style={{ color: 'var(--color-primary-dark)' }}>Quote Win-Rate Conversion (+{simWinRateBoost.toFixed(1)}%)</span>
                <span style={{ color: '#7c3aed', fontFamily: 'var(--font-family-mono)', background: '#faf5ff', padding: '1px 7px', borderRadius: '4px' }}>
                  Current: {kpis.quoteWinRatePercent}% → Simulated: {(kpis.quoteWinRatePercent + simWinRateBoost).toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="15"
                step="1"
                value={simWinRateBoost}
                onChange={(e) => setSimWinRateBoost(parseFloat(e.target.value))}
                className="apple-slider"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>0% (As-is)</span>
                <span>+5% (Faster quotes)</span>
                <span>+15% (Competitive bundle)</span>
              </div>
            </div>
          </div>

          {/* Refined Porcelain Projection Cards (col-5) */}
          <div style={{ gridColumn: 'span 5', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ background: '#ffffff', border: '1px solid rgba(16,185,129,0.22)', padding: '14px 16px', borderRadius: '12px', boxShadow: '0 2px 8px rgba(16,185,129,0.06)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#065f46', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Projected Net Profit Boost
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#059669', marginTop: '3px', fontFamily: 'var(--font-family-number)', letterSpacing: '-0.02em' }}>
                +₹{(simAnnualProfitGain / 100000).toFixed(2)} Lakhs
              </div>
              <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Annual net cash addition straight to EBITDA bottom line.
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid rgba(14,165,233,0.22)', padding: '14px 16px', borderRadius: '12px', boxShadow: '0 2px 8px rgba(14,165,233,0.06)' }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#0369a1', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Liquid Working Capital Unlocked
              </div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#0284c7', marginTop: '3px', fontFamily: 'var(--font-family-number)', letterSpacing: '-0.02em' }}>
                +₹{(simLiquidityUnlocked / 100000).toFixed(2)} Lakhs
              </div>
              <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Freed from pending customer dues without bank credit lines.
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
