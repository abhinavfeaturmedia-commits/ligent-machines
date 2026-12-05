# Directive: Ligent Machines Full-Stack CRM/ERP Web Application

## 1. Goal & Purpose
Deliver a responsive, industrial-grade CRM/ERP web application for Ligent Machines Pvt. Ltd. governing sales, projects, procurement, inventory, finance, approvals, and management reporting across 4 verticals:
- Civil Construction
- Machine Repair & Selling
- Fabrication
- Machine Shop

Usability focus: Non-technical ease of use, guided step-by-step forms, plain business language, smart stock checking, automatic budget overrun blocking, and a visual aesthetic mirroring `ui ux 01.png`.

## 2. Architecture & Design Rules
1. **Apple-Inspired Design System & Porcelain Palette** (governed by `FRONTEND.md`):
   - Background canvas: `#F6F8FA` (porcelain off-white)
   - Cards: `#FFFFFF` (porcelain surfaces, hairline borders `rgba(15,23,42,0.06)`, subtle Apple shadows)
   - Primary: Industrial Obsidian `#0F172A` & Forest Green `#0F291E`
   - Active accent: Apple Emerald `#059669`, Mint `#10B981`, `#ECFDF5`
   - Status indicators: Completed `#16A34A` / `#DCFCE7`, In-Progress `#D97706` / `#FEF3C7`, Alert/Blocked `#DC2626` / `#FEE2E2`
   - Typography: Apple SF Pro hierarchy with crisp tabular numbers for currency, quantities, and codes (`font-variant-numeric: tabular-nums`).
   - Symmetrical Bento grids, macOS-style segmented controls, and subtractive restraint (no duplicate header banners, no loud alarm blocks).
2. **Deterministic Financial & Operational Engine**:
   - `Approved Budget`
   - `Actual Cost Incurred`
   - `Committed Cost` (Open Purchase Orders)
   - `Forecast Cost`
   - `Budget Utilization = (Actual + Committed) / Approved * 100`
   - Auto-lock at 100% threshold unless authorized director override is approved.
3. **Non-Technical User Safeguards**:
   - Step-by-step wizard forms for Quotations, PO Kickoffs, Material Requisitions.
   - Smart Stock Check: Suggest existing warehouse stock before creating supplier POs.
   - Interactive Role Switcher: One-click switch between Director, Project Manager, Procurement, Storekeeper, Finance, and Sales.
   - Morning/EOD Director Briefing with instant status synthesis.

## 3. Directory Structure
- `directives/` - Standard Operating Procedures & rules.
- `src/` - React Application
  - `src/types/` - Core data models (CRM, Project, Inventory, Finance, Approvals)
  - `src/services/` - State storage & mock industrial business engine
  - `src/styles/` - Vanilla CSS design system tokens and component styles matching `ui ux 01.png`
  - `src/components/` - Reusable UI widgets (Bento cards, charts, circular rings, modals, wizards, role switcher)
  - `src/modules/` - Feature views:
    - Dashboard (Executive / Director briefing)
    - Sales & CRM (Leads, RFQs, Quotation Builder with revision history)
    - Projects & Work Orders (Templates, milestones, tasks, blocker logging)
    - Inventory & Stock (Ledger, locations, stock counts, reservations)
    - Procurement (Requisitions, supplier quote comparison, POs, GRN)
    - Finance & Cost Control (Budget vs Actual vs Committed, Invoices, Aging)
    - Approvals Hub (Multi-tier approvals, budget override requests)
