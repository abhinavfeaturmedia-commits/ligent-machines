# Ligent Machines — Frontend UI/UX Design System & Standards (`FRONTEND.md`)

> **Executive Mandate:**  
> "Redesign the UI/UX and layout of every page in our admin panel with a premium Apple-inspired aesthetic: clean, minimalistic, elegant, intuitive, and modern. Keep the core identity and essence of our existing UI/UX, improving it rather than replacing it entirely.  
>  
> Maintain a perfect balance between simplicity and functionality. Avoid clutter, excessive information, unnecessary elements, and overwhelming layouts. Use clear visual hierarchy, generous whitespace, refined typography, consistent spacing, subtle borders, and elegant components.  
>  
> Make every page informative, easy to navigate, visually consistent, and effortless to use, even for non-technical users. Prioritize usability, accessibility, responsiveness, and a polished desktop and mobile experience.  
>  
> Apply a consistent design system across all pages, including dashboards, tables, forms, filters, modals, navigation, and settings. Preserve existing functionality and workflows while improving their presentation.  
>  
> **Important:** Audit the entire admin panel and implement the improvements across every page, not just the dashboard. Avoid unnecessary redesigns that compromise familiarity or usability. The final result should feel premium, cohesive, lightweight, and production-ready."

---

## 1. The 5 Apple Design Foundations

### 1.1 Subtraction & Restraint
- **Eliminate Redundancy:** Never repeat page titles or subtitles in nested cards when the top navigation bar already communicates them.
- **Tone Down Alarm Colors:** Avoid loud, saturated red/yellow/blue warning blocks ("dashboard slop"). Use pure white porcelain cards with subtle hairline borders, micro-dot indicators, and elegant status pills.
- **Prioritize High-Signal Information:** Show the primary metric in large tabular type, supported by one line of micro-context.

### 1.2 Optical Hierarchy & Whitespace
- **Generous Padding:** All bento cards must breathe with `18px–22px` internal padding and `14px–18px` grid gaps.
- **Symmetrical Grids:** Avoid awkward, mismatched column spans (e.g. `col-3, col-3, col-2, col-2, col-2`). Use balanced CSS grids (`repeat(4, 1fr)` or `repeat(5, 1fr)`).
- **Clear Scannability:** An executive or shop supervisor must grasp the state of any module within **3 to 5 seconds**.

### 1.3 Porcelain Surfaces & Translucent Materials
- **Canvas:** `--bg-canvas: #f6f8fa` (porcelain off-white canvas).
- **Cards:** `--bg-card: #ffffff` with hairline border `--border-hairline: 1px solid rgba(15, 23, 42, 0.06)` and soft Apple shadow (`0 2px 6px rgba(15,23,42,0.03)`).
- **Translucent Glass:** Floating toolbars, sidebars, and overlays use `backdrop-filter: blur(20px) saturate(180%)` with `rgba(255, 255, 255, 0.82)`.

### 1.4 Typography & Tabular Figures
- **Font Stack:** Apple SF Pro display & text hierarchy (`-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', sans-serif`).
- **Tabular Numbers:** All financial figures, quantities, project codes, and metrics **MUST** use tabular figures:  
  `font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;`
- **Label Hierarchy:**
  - Section Eyebrow: `10.5px`, uppercase, bold, letter-spacing `0.05em`.
  - Body / Subtitles: `11.5px – 12.5px`, regular/medium, color `var(--text-muted)`.
  - Section Titles: `14px – 16px`, bold (700), color `var(--color-primary-dark)`.
  - KPI Numbers: `22px – 26px`, bold/heavy (700/800), letter-spacing `-0.025em`.

### 1.5 Tactile Physics & Micro-Interactions
- **Spring Curves:** Transitions use Apple spring curve: `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Active Press Feedback:** Buttons scale to `0.975` on `:active` with smooth pointer release.
- **Hover Elevation:** Porcelain cards elevate by `-2px` with a subtle soft shadow on hover.

---

## 2. Standardized Component Library

### 2.1 Floating Glassmorphic Toolbars
Floating rounded pill container for page-level controls (scope selection, timeframe, search, print):
```tsx
<div className="analytics-glass-toolbar">
  {/* Left: Scope or Status */}
  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>...</div>
  {/* Right: Segmented Controls & Actions */}
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>...</div>
</div>
```

### 2.2 macOS-Style Segmented Controls
Tactile sliding pill button group for period filters, view toggles, or tab bars:
```tsx
<div className="apple-segmented-group">
  <button className="apple-segmented-btn active">30 Days</button>
  <button className="apple-segmented-btn">Quarter</button>
  <button className="apple-segmented-btn">FY 2026-27</button>
</div>
```

### 2.3 Symmetrical Porcelain KPI Cards (`.apple-kpi-card`)
Equal-width cards with pastel rounded icon bubbles:
```tsx
<div className="analytics-kpi-grid">
  <div className="apple-kpi-card">
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <div style={{ width: '30px', height: '30px', borderRadius: '9px', background: '#ecfdf5', color: '#059669' }}>
          <DollarSign size={15} />
        </div>
        <span style={{ fontSize: '11.5px', fontWeight: 600 }}>Realized Revenue</span>
      </div>
      <span className="eyebrow-pill">+28.4%</span>
    </div>
    <div style={{ fontSize: '24px', fontWeight: 700, fontFamily: 'var(--font-family-number)' }}>
      ₹2.48 Cr
    </div>
  </div>
</div>
```

### 2.4 Apple Card-Style Area & Spline Charts
- High-fidelity cubic bezier spline paths (`C cx,prevY cx,y x,y`).
- Subtle vertical gradient glow fading to 0% opacity.
- Dashed forecast/budget baseline curve in slate.
- Frosted glass floating tooltip (`backdrop-filter: blur(16px)`).

### 2.5 iPhone Storage / Screen Time Capsule Bars
Multi-segment horizontal progress bars with rounded capsule ends (`border-radius: 9999px`) for age distribution, budget utilization, or inventory categories:
```tsx
<div style={{ display: 'flex', height: '8px', borderRadius: '9999px', overflow: 'hidden', gap: '2px' }}>
  <div style={{ width: '60%', background: '#10b981' }} />
  <div style={{ width: '25%', background: '#f59e0b' }} />
  <div style={{ width: '15%', background: '#ef4444' }} />
</div>
```

### 2.6 Custom Apple Sliders (`.apple-slider`)
Clean, minimalist range inputs with a 5px track and custom porcelain circular thumb (`18px`) that scales on hover/press.

### 2.7 Tables & Ledgers
- Pure white porcelain container with hairline border.
- Table headers: `10.5px`, uppercase, letter-spacing `0.05em`, color `var(--text-muted)`.
- Rows: `padding: 10px 14px`, hairline bottom divider `rgba(15,23,42,0.05)`.
- Financial and quantitative columns right-aligned with monospace/tabular numbers.
- Hover state: subtle background tint `#f8fafc`.

### 2.8 Modals & Slide-Overs
- Backdrop: `rgba(15, 23, 42, 0.45)` with `backdrop-filter: blur(8px)`.
- Modal card: `border-radius: var(--radius-xl)`, shadow `var(--shadow-modal)`.
- Always support instant keyboard dismissal (`Esc`) and universal search trigger (`Ctrl+K` / `⌘K`).

---

## 3. Module-by-Module Audit & Improvement Checklist

Apply these exact standards across all existing and upcoming modules:

| Module | Core Function | Apple Aesthetic Checklist |
| :--- | :--- | :--- |
| **Executive Dashboard** (`DashboardView.tsx`) | Operations, cashflow, and department overview | Symmetrical bento grid, Apple spline cashflow chart, role-specific focus, no duplicate headers. |
| **Business Analytics** (`AnalyticsModule.tsx`) | 360° commercial intelligence & "Goldmine" | Floating glass toolbar, 5-column balanced KPI bar, Apple Card trajectory, stepped funnel, Pareto matrix, custom sliders. |
| **Sales & Quotations** (`SalesModule.tsx`) | Leads, RFQs, quotation builder, revisions | Guided step-by-step revision modal, clean margin lock indicators, clear revision history tree. |
| **Projects Execution** (`ProjectsModule.tsx`) | Active jobs, milestones, site blockers | Kanban with soft card elevation, timeline milestone capsules, clear blocker badges. |
| **Warehouse & Stock** (`InventoryModule.tsx`) | Peenya yard ledger, bins, stock alerts | Clean search bar, stock level indicators (mint/amber/red), batch receiving ledger. |
| **Procurement & POs** (`ProcurementModule.tsx`) | Vendor quotes, budget overrun locks | 100% budget breach lock card with elegant red hairline border, comparison matrix. |
| **Finance & Cost Control** (`FinanceModule.tsx`) | Budget vs Actual vs Committed vs Forecast | Clean waterfall ledger, receivables aging capsule bar, invoice printing modal. |
| **Commercial Approvals** (`ApprovalsModule.tsx`) | Authorization matrix for discounts & locks | One-click sign-off cards with clear delta reasons and reviewer comments. |
| **Master Data Directory** (`MasterDataModule.tsx`) | Central registry for customers & vendors | Clean directory cards with GSTIN tags, bank verification chips, and contact links. |
| **System Settings** (`SettingsModule.tsx`) | Thresholds, numbering formats, backups | Minimalist form groups with toggle switches and 1-click JSON backup. |

---

## 4. Implementation Rules for All Pair Programming & Agent Tasks

1. **Every page edit must adhere to these Apple guidelines.**
2. **Never push code to GitHub unless explicitly instructed.**
3. **Never generate deployment ZIPs unless explicitly commanded.**
4. **Never open preview browser unless the user specifically asks.**
5. **Always provide clear, easy-to-understand explanations with real-world industrial examples.**
6. **Structure all major plans with deep logic, visual Mermaid diagrams, and real-time step checklists.**
