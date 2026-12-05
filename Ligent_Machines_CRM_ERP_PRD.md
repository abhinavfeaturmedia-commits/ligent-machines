**LIGENT MACHINES**  
**PVT. LTD.**

**PRODUCT REQUIREMENTS DOCUMENT**

Full-Stack CRM / ERP Web Application

Version 1.0  |  19 October 2026  |  Draft for stakeholder review

React-based, full-stack platform for sales, projects, procurement, inventory, finance, approvals and management intelligence.

Prepared from Ligent's supplied business-process brief and the follow-up optimization recommendations. Unconfirmed choices are labelled as recommendations.

# **1\. Document purpose and status**

This PRD translates Ligent Machines Pvt. Ltd.’s supplied business-process brief and the follow-up optimization recommendations into a product specification for a full-stack, React-based CRM/ERP web application. It retains the original business requirements while marking unconfirmed choices as recommendations, not approved policies.

* Status: Draft v1.0 for management, product and engineering review.  
* Product goal: connect lead-to-order, project execution, procurement, inventory, finance, compliance workflows and management reporting.  
* Usability goal: make the system understandable to non-technical users through guided forms, plain language, role-specific home screens, sensible defaults and clear next actions.  
* Recommended stack: React \+ TypeScript frontend, Node.js/TypeScript API, PostgreSQL database and a managed/private file-storage service. Exact vendors and hosting remain to be selected.

# **2\. Product vision and objectives**

Create one dependable operating platform where each customer, quotation, purchase order, project, task, inventory movement, approval and financial record is traceable. Management should see what is happening, what is at risk, who owns the next action and what decision is required.

| Objective | Proposed success measure |
| :---- | :---- |
| Sales traceability | At least 95% of sent quotations have customer, owner, version history, terms and outcome recorded after rollout. |
| Project visibility | At least 95% of active projects have owner, scope, approved budget, milestones and current status. |
| Approval control | 100% of controlled purchases and budget exceptions have a recorded approval or authorized override. |
| Cost control | Active projects show approved budget, actual cost, committed cost and forecast final cost. |
| Inventory control | Pilot stock counts reconcile to system records; all stock movements have source, user and timestamp. |
| Management reporting | Scheduled reports show reporting period, generation time, data freshness and links to underlying records. |
| Ease of use | Representative non-technical staff complete key workflows after onboarding without developer assistance. |

# **3\. Scope**

## **In scope**

* Customer, lead, RFQ/BOQ, quotation preparation, quotation revisions, negotiation, approvals, customer PO capture and conversion to project.  
* Project codes, vertical-specific templates, teams, milestones, tasks, dependencies, progress reporting, risks, change orders and closure.  
* Purchase requests, stock checks, reservations, supplier comparison, purchase orders, goods receipt, inventory locations, issues, transfers, returns and consumption.  
* Project budgets, actual/committed/forecast costs, expenses, customer invoices, receivables, supplier bills/payables and profitability reporting.  
* Configurable roles and hierarchy, permissions, audit logs, notifications, escalations, documents, dashboards and director briefings.  
* Support Civil Construction, Machine Repair and Selling, Fabrication, Machine Shop and future business verticals.  
* Quotation, proforma invoice and invoicing workflows; e-invoice/IRN and e-way bill workflows subject to confirmed provider/API, eligibility and compliance requirements.

## **Out of scope for the initial release unless separately approved**

* Full general-ledger accounting replacement, payroll, advanced HRIS or tax-advisory engine.  
* Native iOS/Android applications; initial product is a responsive web app for desktop, tablet and mobile browsers.  
* Unsupervised AI approval of purchases, changes to budgets/permissions or posting of financial transactions.  
* Machine telemetry, custom hardware integrations and advanced production scheduling until confirmed in discovery.  
* Government-system integrations before the provider, API eligibility, credentials, operating cost and fallback process are validated.

# **4\. Users and roles**

| Role | Responsibilities and typical access |
| :---- | :---- |
| Director / top management | Company-wide oversight, high-value approvals, exceptions, financial/project performance and policy decisions. |
| Project / business head | Portfolio/vertical performance, resource decisions, project escalations and authorized summaries. |
| Project manager | Assigned projects, teams, scope, milestones, tasks, risks, schedule and budget status. |
| Shop / production manager | Shop-floor workload, capacity, production tasks, material needs and production issues. |
| Supervisor | Team assignments, daily progress verification, blockers and escalations. |
| Executive / engineer / operator | Assigned tasks, progress updates, evidence and material requests; limited related project data. |
| Procurement | Purchase requests, supplier comparisons, purchase orders, delivery tracking and budget status. |
| Stores / inventory | Receipts, locations, reservations, issues, transfers, returns, counts and adjustments. |
| Finance / accounts | Expenses, invoices, receipts, receivables, supplier bills, payables, reconciliations and project cost reports. |
| Sales / marketing | Leads, RFQs, quotations, follow-ups, customer communication and sales reports. |
| HR / admin | Employee profiles and authorized administration; no automatic access to all financial data. |
| System administrator | User setup, configuration and technical operations; business approval authority remains separately controlled. |

## **Access-control requirements**

* Use role-based access control (RBAC) plus scope by project, department, vertical or company.  
* Separate permissions for view, create, edit, submit, approve, reject, export, archive and administer.  
* Enforce permissions on the backend for APIs, documents, reports and exports—not only by hiding interface elements.  
* Prevent requesters from approving their own controlled transactions by default.  
* Allow top management broad access, with audit logging. Technical administrators do not automatically gain business approval authority.  
* Support delegation, expiry of temporary access, employee offboarding and periodic permission review.

# **5\. End-to-end workflows**

## **5.1 Lead → RFQ/BOQ → quotation**

* Capture lead source, customer/contact, business vertical, estimated value, owner, next action and follow-up date; warn about possible duplicates.  
* Record RFQ/BOQ documents, scope, quantities, technical clarifications, due date and estimating owner.  
* Prepare quotation line items, units, quantities, pricing/cost assumptions, tax treatment, validity, exclusions, delivery terms and payment terms.  
* Retain every sent quotation revision with author, timestamp, change note and approval state. Never silently overwrite an accepted/sent version.  
* Route discounts, low margins, high-value quotations and non-standard terms through configurable approvals.  
* Track sent, negotiation, accepted, rejected, expired and lost states; capture loss reason and follow-up.

## **5.2 Customer PO → project kickoff**

* Capture customer PO number/date/value, scope, schedule, payment terms and attachments; compare with accepted quotation and flag material differences.  
* Generate a unique configurable project code and prevent duplicate codes.  
* Create the project from the relevant vertical template with owner, team, milestones, cost categories, budget, reporting cadence and document folder.  
* Validate a kickoff checklist: PO, scope, budget, owner, initial plan, required payment/advance conditions and required documents.  
* Allow authorized exceptions where contract or management policy permits; record approver, reason and timestamp.

## **5.3 Project execution and closure**

* Tasks include owner, status, priority, planned dates, dependencies, checklist/evidence, comments and blocker reason.  
* Support Not Started, In Progress, Blocked, Under Review, Completed and Cancelled statuses, with configurable transition rules.  
* Track planned vs actual progress, next milestone, delay reason, risks, issues and decisions; support daily, weekly, monthly, quarterly and yearly reporting.  
* Escalate overdue tasks based on severity and time. Critical milestone completion may require supervisor sign-off or evidence.  
* Track scope/change requests and their impact on price, budget, delivery dates and resource plan; approved changes revise the baseline with history.  
* Closure checklist: completion sign-off, final billing, cost reconciliation, unused material return, document handover and lessons learned.

## **5.4 Purchase request → stock → procurement → consumption**

* Requester selects project/work order, item, quantity, unit, need-by date and purpose.  
* Check available stock, reserved quantity, location and suitable alternatives before purchasing.  
* Reserve available material when appropriate; send only shortages/non-stock items to procurement.  
* Apply approval rules by request type, amount, project utilization, department, employee authority and supplier status.  
* Track supplier quotations/comparisons, purchase order, expected delivery, goods receipt and discrepancies.  
* Record receipt, reservation, issue, transfer, return, wastage and adjustment as traceable stock movements linked to project/work order.  
* Consider approved open commitments before issuing a new purchase order; release cancelled commitments correctly.

## **5.5 Finance and profitability**

* Track advances, milestone billing, invoices issued, receipts, due dates, overdue receivables and collection follow-up.  
* Track supplier bills, payables and payment status, or integrate with the accounting system if it remains the source of truth.  
* Record project expenses with category, date, amount, supplier/employee, supporting document, project and approval status.  
* Report approved budget, actual cost, committed cost and forecast final cost separately.  
* Define finance-approved cost-recognition and overhead allocation rules; cash paid is not necessarily the same as cost incurred.  
* Show order/revenue value, invoiced value, cash received, cost-to-date and forecast margin as separate metrics.

# **6\. Functional requirements**

| ID | Requirement | Priority |
| :---- | :---- | :---- |
| FR-001 | Secure login, logout, credential recovery and session management; MFA for privileged roles where appropriate. | Must |
| FR-002 | Manage users, roles, scopes, delegation, activation/deactivation and permission audit history. | Must |
| FR-003 | Customer/supplier master data with contacts, addresses, required tax details and duplicate checks. | Must |
| FR-004 | Lead/opportunity pipeline with source, owner, stage, value, follow-up and conversion. | Must |
| FR-005 | RFQ/BOQ intake with attachments, scope, quantity, deadline and clarification tracking. | Must |
| FR-006 | Quotation builder with line items, terms, tax fields and branded PDF output. | Must |
| FR-007 | Immutable sent quotation versions with author, timestamp, changes and outcome. | Must |
| FR-008 | Configurable commercial approvals for discount, margin, value and non-standard terms. | Must |
| FR-009 | Customer PO capture and comparison to accepted quotation; flag discrepancies. | Must |
| FR-010 | Unique project code generation and links to all related records. | Must |
| FR-011 | Configurable project templates by vertical with milestones, tasks, cost categories and documents. | Must |
| FR-012 | Tasks, milestones, dependencies, owners, dates, statuses, evidence, comments and blockers. | Must |
| FR-013 | Progress reporting, planned-vs-actual, delays, risks and escalation. | Must |
| FR-014 | Scope/change requests with impact analysis, approval and revised baseline. | Should |
| FR-015 | Project-linked purchase requests and configurable approval routing. | Must |
| FR-016 | Approved budget, actual/committed/forecast costs, threshold alerts and overrun blocking. | Must |
| FR-017 | Supplier quote comparison, rationale, approval and purchase order tracking. | Should |
| FR-018 | Goods receipt with quantity discrepancies, documents and storage location. | Must |
| FR-019 | Inventory ledger for receipt, reservation, issue, transfer, return, adjustment and consumption. | Must |
| FR-020 | Item/location search and authorized inventory/consumption exports. | Must |
| FR-021 | Categorized project expenses, attachments, approval and audit history. | Must |
| FR-022 | Customer invoices, due dates, receipts, outstanding balances and overdue follow-up. | Must |
| FR-023 | Supplier bills/payables or accounting integration for these functions. | Should |
| FR-024 | Project profitability, forecast variance and drill-down to source records. | Must |
| FR-025 | Role-based dashboards, filters, drill-down and saved views. | Must |
| FR-026 | Daily, weekly, monthly, quarterly and yearly scheduled reports. | Must |
| FR-027 | Morning/end-of-day director briefing of progress, risks, budget, collections and decisions. | Should |
| FR-028 | Actionable notifications, reminders, escalation and configurable channels. | Must |
| FR-029 | Private document storage, previews, version history and access control. | Must |
| FR-030 | Audit log for sensitive changes, approvals, budget revisions and access changes. | Must |
| FR-031 | Add business verticals and configure templates/workflow settings without core rewrites where feasible. | Must |
| FR-032 | Quotation, proforma invoice, invoice, e-invoice/IRN and e-way bill workflows subject to validated integrations. | Should |
| FR-033 | Permission-checked CSV/XLSX/PDF export with audit trail for sensitive exports. | Should |
| FR-034 | Global search across authorized customers, quotations, POs, projects, tasks, items and invoices. | Must |
| FR-035 | Configure numbering, statuses, thresholds, templates, fiscal/reporting periods and notification timing. | Must |
| FR-036 | Automated backup, documented restore procedure and recovery tests. | Must |

# **7\. Budget, approvals and financial rules**

| Concept | Definition / expected behaviour |
| :---- | :---- |
| Approved budget | Current authorized expenditure baseline for project/category, including approved revisions. |
| Actual cost | Cost incurred under finance-approved recognition rules; not necessarily equal to cash paid. |
| Committed cost | Approved purchase orders and other obligations not yet fully recognized as actual cost. |
| Forecast final cost | Actual cost plus estimate of remaining cost to complete; show assumptions and update date. |
| Available budget | Recommended display: approved budget minus actual cost minus open commitments, with forecast shown separately; management must confirm formula. |
| Budget utilization | Must state whether percentage is actual, actual+committed or forecast. Avoid a single ambiguous percentage. |

* Default alert points: 50%, 75% and 100%, configurable by authorized administrators.  
* At 50% and 75%, send informative alerts to the project owner/manager; at 100%, create a critical alert and apply the configured blocking rule.  
* Before a new commitment is approved, calculate its effect on budget utilization. If it breaches the approved limit, block purchase-order issuance until an authorized budget revision or exception is recorded.  
* Define whether labor, materials, subcontracting, freight, taxes and overhead count toward each budget category.  
* Every approval stores requester, approver, decision, amount, project, triggered rule, reason, timestamp and any revised budget.  
* Support different rules for emergency purchases, capital items and non-project expenses.  
* Separate requester, approver, goods receiver and finance validation roles where practical; log and review overrides.

# **8\. UX requirements for non-technical users**

* Plain-language labels and business terminology; do not expose database/API/developer terminology in routine workflows.  
* Role-specific home screens show the user's tasks, approvals, projects and important alerts first.  
* Guided step-by-step forms for quotations, kickoff, purchase requests, goods receipt and invoices.  
* Sensible defaults, auto-filled linked fields, templates, recent items and controlled dropdowns reduce typing and errors.  
* Consistent primary actions: Create, Save Draft, Submit for Approval, Approve, Reject, Mark Complete and Cancel.  
* Status text and icons with accessible contrast; never rely on color alone.  
* Inline validation that explains the problem and how to fix it in plain language.  
* Confirm sensitive/irreversible actions; provide safe correction or reversal workflows where appropriate.  
* Responsive desktop/tablet/mobile browser support, keyboard navigation, readable type and accessible controls.  
* Global search, recent records, breadcrumbs, contextual help, empty-state guidance and short onboarding tours.  
* Advanced filters/configuration remain available to power users without overwhelming routine users.

| Usability journey | Acceptance criteria |
| :---- | :---- |
| Create lead | Newly trained user can create a valid lead; duplicate warning is understandable. |
| Prepare quotation | User can create from a template, see approval requirements and preserve revision history. |
| Update task | Staff member can update status, record blocker and attach evidence from a mobile browser. |
| Request material | User can find item, see available/reserved quantity and location, and understand request status. |
| Receive goods | Stores can match delivery to PO, record discrepancy and storage location. |
| Approve request | Approver sees amount, budget impact, evidence and can approve/reject with reason. |
| Review project | Manager sees current status, next milestone, budget position and main blocker on one screen. |
| Read briefing | Director can distinguish verified facts, forecasts, exceptions and required decisions. |

# **9\. Dashboards, reports and notifications**

| Audience | Key dashboard information |
| :---- | :---- |
| Director | Portfolio health, delayed/high-risk projects, forecast overruns, profitability, receivables/payables, high-value approvals, stock risks and decisions required. |
| Project/business head | Portfolio, resource conflicts, schedule/budget variance, escalations and vertical performance. |
| Project manager | Milestones, tasks, workload, budget, actual/committed/forecast cost, blockers and client commitments. |
| Supervisor/shop manager | Today's work, overdue tasks, team assignments, production progress, material availability and escalations. |
| Sales/marketing | Lead funnel, RFQ deadlines, quotations awaiting action, win/loss, follow-ups and turnaround. |
| Procurement | Requests awaiting action, supplier comparisons, open POs, expected deliveries, budget blocks and shortages. |
| Stores | Low stock, reservations, receipts, issues, locations, discrepancies and adjustments. |
| Finance | Invoices due/overdue, collections, supplier bills, expenses, budget variance and profitability. |
| HR/admin | User/role administration and only approved workforce/admin metrics. |

* Daily project report: completed/blocked/overdue tasks, next milestone, issues, material needs and owner.  
* Weekly status: schedule variance, risk trend, cost variance, decisions and next-week plan.  
* Finance report: receivables ageing, payables due, collections, expenses and project profitability using approved definitions.  
* Inventory report: stock on hand, reserved stock, movements, consumption, low stock and discrepancies.  
* Director briefing: material changes since prior report, top exceptions and actions requiring decisions.  
* Critical alerts should be immediate; low-priority updates can be batched into a digest to avoid notification fatigue.  
* Every alert includes the affected record, reason, owner, due date and next action.

# **10\. Technical architecture**

| Layer | Recommendation |
| :---- | :---- |
| Frontend | React \+ TypeScript; Next.js recommended; responsive component system such as Tailwind CSS with an accessible component library. |
| Backend/API | Node.js \+ TypeScript using NestJS (recommended) or a well-structured Express API. Centralize business rules and authorization here. |
| Database | PostgreSQL with managed migrations and constraints; Prisma ORM or equivalent typed data-access layer. |
| Authentication | Secure server-managed sessions or reputable identity provider; MFA for privileged users where appropriate. |
| File storage | Private object storage with short-lived/signed links, access checks and malware scanning where available. |
| Background jobs | Queue/worker for scheduled reports, notifications, PDF processing and external integrations, with retries. |
| Observability | Centralized application logs, error monitoring, performance metrics and audit events. |
| Deployment | Managed cloud or containerized deployment; separate development, staging and production environments; CI/CD. |
| Testing | Unit, API integration, end-to-end, permission, concurrency and accessibility tests. |

* React must not connect directly to the production database. Protected actions go through an authenticated API or secure server-side layer.  
* Server-side authorization and validation are mandatory; client-side checks are only for usability.  
* Use database transactions for multi-record operations such as approval, stock issue, invoice posting and budget revisions.  
* Inventory and audit history should be ledger-like and append-only where appropriate; corrections use reversal/adjustment entries instead of silently rewriting history.  
* Use idempotency protection for external integrations and background jobs to prevent duplicate transactions.  
* Keep secrets out of frontend code and repositories. Use environment/secret management and documented migration/rollback procedures.

# **11\. Conceptual data model**

| Entity group | Key records and relationships |
| :---- | :---- |
| Identity and organization | User, Role, Permission, Scope, Department, BusinessVertical, delegation. |
| Master data | Customer, Contact, Supplier, Employee, Item, UnitOfMeasure, StockLocation. |
| Sales | Lead, Opportunity, RFQ, BOQ, Quotation, QuotationVersion, QuotationLine, CustomerPO, Contract. |
| Projects | Project, ProjectTemplate, Milestone, Task, Dependency, Risk, Issue, ChangeOrder, ClosureChecklist. |
| Cost control | Budget, BudgetRevision, CostEntry, Commitment, Expense, ApprovalRequest, ApprovalStep. |
| Procurement | PurchaseRequest, SupplierQuote, PurchaseOrder, GoodsReceipt, SupplierBill. |
| Inventory | StockReservation, StockMovement, StockCount, StockAdjustment, MaterialIssue/Return. |
| Finance | CustomerInvoice, Receipt, SupplierBill, Payment, ReconciliationRecord. |
| Platform | Document, Notification, ReportRun, AuditEvent, IntegrationEvent. |

*The data model is conceptual. Detailed schema, indexes, deletion/retention policy, tax treatment and accounting mappings are part of technical design.*

# **12\. Security, privacy and audit**

* HTTPS, secure session handling, rate limiting, input validation and protection against common web vulnerabilities.  
* Least-privilege access and backend authorization for records, files, exports and actions.  
* Audit sensitive changes: authentication, permissions, quotation versions, approvals, budgets, inventory adjustments, financial edits and administrative actions.  
* Private storage for confidential documents; do not expose public object URLs.  
* Define retention, employee exit, account deactivation, backup/restore, incident response and access-review procedures.  
* Do not place passwords, secrets or unnecessary personal data in logs or AI prompts.  
* If AI is enabled, approve provider/data handling explicitly; AI output remains advisory and cannot autonomously approve or post financial actions.

# **13\. Non-functional requirements**

| Category | Requirement |
| :---- | :---- |
| Performance | Target p95 under 2 seconds for common reads and under 3 seconds for standard saves on typical office connections, excluding large exports/integrations; validate with realistic data. |
| Search | Common searches should return useful results within 1 second at pilot scale, subject to test conditions. |
| Availability | Proposed initial target 99.5% monthly, excluding agreed maintenance; confirm with hosting provider. |
| Scale | Confirm expected staff, concurrent users, projects, transactions and file volumes during discovery; support growth without core redesign. |
| Accessibility | Target WCAG 2.2 AA practices for keyboard use, focus, labels, contrast and screen-reader semantics. |
| Compatibility | Current major desktop browsers and responsive tablet/mobile-browser layouts. |
| Recovery | Agree RPO/RTO with management and hosting provider; automate backups and test restoration before go-live. |
| Maintainability | TypeScript, linting, code review, documented modules, automated tests and versioned migrations. |
| Monitoring | Monitor errors, latency, job failures, database health, storage and integration status. |
| Localization | Configurable currency/date/number formats; default currency, fiscal year and reporting cutoffs to be confirmed. |

# **14\. Integrations and compliance**

* Identify existing accounting software and decide whether it remains the source of truth for ledger, GST returns, payments and reconciliation.  
* Validate eligibility, provider/API, credentials, cancellation/amendment flows and legal requirements for IRN/e-invoice and e-way bill before implementation commitments.  
* Choose approved email/messaging provider, templates, consent rules, delivery logs and retry behaviour.  
* Generate quotations, proforma invoices, invoices, purchase orders and reports from controlled templates with version history.  
* CSV/XLSX imports need field validation, duplicate preview, error reports and permission checks.  
* Each integration has an owner, secrets management, retries, idempotency, audit events and a documented manual fallback.

# **15\. Testing and acceptance criteria**

## **Required testing**

* Unit tests for calculations, status transitions, approval rules, budget thresholds and permission policies.  
* API integration tests for database transactions, document access, purchase-to-inventory flow and financial links.  
* End-to-end tests for lead-to-quotation, PO-to-project, purchase-to-receipt-to-consumption and invoice-to-receivable workflows.  
* Authorization tests using direct API calls and exports, not only UI visibility.  
* Concurrency tests for simultaneous stock issues, approvals and budget checks.  
* Usability tests with staff from sales, execution, stores, procurement and finance.  
* Backup restoration, audit review, integration failure and retry tests before production.

## **Release acceptance criteria**

* A quotation can be created, revised, approved, sent and accepted with version history intact.  
* An accepted PO creates one unique project with a validated kickoff checklist and correct vertical template.  
* Task/milestone progress, blockers and escalations follow configured rules.  
* Stock is checked before purchase; over-budget commitments are blocked until approved.  
* Goods receipts, issues, transfers, returns and consumption update traceable stock movements accurately.  
* Dashboards reconcile to underlying records using finance-approved definitions.  
* Users cannot access unauthorized records/actions through UI, API, documents or exports.  
* Scheduled reports show reporting period, generation time and data freshness.  
* Representative non-technical users complete key tasks after onboarding; critical data-integrity/security defects are resolved before go-live.

# **16\. Delivery roadmap**

| Phase | Deliverables | Gate |
| :---- | :---- | :---- |
| 0\. Discovery | Process maps, current-system inventory, approved roles, approval matrix, cost definitions, MVP scope and integration assessment. | Management signs off critical rules. |
| 1\. Foundation | Authentication, roles/scopes, master data, documents, audit, notifications framework and settings. | Access/data-model tests pass. |
| 2\. Commercial | Leads, RFQ/BOQ, quotations/versions, approvals, customer PO and project conversion. | Order-to-project flow passes tests. |
| 3\. Project execution | Templates, teams, milestones, tasks, dependencies, progress and escalations. | Pilot teams can run projects. |
| 4\. Procurement/inventory | Purchase requests, approvals, supplier POs, goods receipt, locations and stock movements. | Pilot stock reconciles. |
| 5\. Finance/cost control | Budgets, commitments, expenses, billing, receivables/payables and profitability. | Finance validates calculations. |
| 6\. Intelligence/integrations | Dashboards, director briefing, scheduled reports and approved integrations. | Reports and fallback paths verified. |
| 7\. Pilot/rollout | Migration, training, access review, backups, monitoring and staged rollout. | Go-live checklist approved. |

*MVP recommendation: include identity/access, master data, lead/RFQ/quotation/PO, project setup, tasks/milestones, purchase requests/approvals, basic inventory movements, project expenses, core dashboards, notifications and audit logs. Do not defer security, budget blocking, backup or auditability. Advanced forecasting and deeper integrations can follow.*

# **17\. Risks and mitigations**

| Risk | Mitigation |
| :---- | :---- |
| Unclear rules cause rework | Approve process maps, decision log, cost definitions and approval matrix before building affected workflows. |
| Users avoid a complex system | Co-design, guided forms, role-specific screens, training and usability tests. |
| Incorrect profitability | Finance-approved recognition/allocation rules and reconciliation to source accounting records. |
| Inventory drift | Controlled stock ledger, cycle counts, role separation and adjustment audit trails. |
| Approval bottlenecks | Lowest-authorized-level routing, delegation and time-based escalation. |
| Over-customization | Shared core with configurable templates, fields and policies. |
| Sensitive data exposure | Backend authorization, private storage, least privilege and access tests. |
| Integration delay | Assess provider/APIs early and retain a documented manual fallback. |
| Misleading AI briefing | Use verified metrics, show freshness, label forecasts and require human decisions. |

# **18\. Open management decisions**

| Decision | Recommended starting assumption (not yet approved) |
| :---- | :---- |
| Approval model | Hybrid: amount \+ department \+ project/budget utilization \+ role authority. |
| Budget logic | Track actual, committed and forecast costs separately; explicitly define threshold formula. |
| Project kickoff | Validate PO, scope, budget, owner and required payment conditions; allow documented authorized exceptions. |
| Finance scope | Operational project finance plus accounting integration if existing software is used; do not assume full ledger replacement. |
| Verticals | Shared core with configurable vertical-specific templates. |
| Hosting | Managed cloud or containers with staging/production, backups and monitoring; provider TBD. |
| Scale | Confirm staff count, concurrency, projects, transaction and file volumes. |
| Integrations | Confirm accounting, messaging, IRN/e-invoice, e-way bill and document providers. |
| Approval bands | Management supplies actual monetary limits, roles, escalation times and emergency policy. |
| Reporting/tax settings | Confirm currency, fiscal year, tax treatment, numbering and reporting cutoffs with finance. |

# **19\. Glossary**

| Term | Meaning |
| :---- | :---- |
| CRM | Customer Relationship Management: leads, customers, quotations and commercial follow-up. |
| ERP | Enterprise Resource Planning: connected operations, inventory and financial workflows. |
| RFQ / BOQ | Request for Quotation / Bill of Quantities. |
| Customer PO | Customer's Purchase Order; distinguish it clearly from Ligent's supplier purchase order. |
| IRN | Invoice Reference Number used in the applicable Indian e-invoicing process. |
| RBAC | Role-Based Access Control. |
| Actual / committed cost | Cost incurred under policy / approved obligations not yet fully recognized as actual cost. |
| Forecast final cost | Estimate of total project cost at completion. |
| Audit trail | Record of who performed a sensitive action, what changed and when. |

# **20\. Recommended next deliverables**

* Signed-off process maps and decision log for unresolved rules.  
* Detailed role-permission matrix and approval matrix with actual monetary bands.  
* Wireframes/prototype for director dashboard and key non-technical workflows.  
* Technical design: API contracts, database schema, security/hosting plan and integration specifications.  
* MVP backlog with user stories, acceptance criteria, dependencies and release plan.  
* Test plan, migration plan, training plan and go-live checklist.