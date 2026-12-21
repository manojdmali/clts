Child Labour Tracking System (CLTS): POC Development Plan v2.0
Client: Labour Resources & Migrant Workers Welfare Department (LRMWWD), Government of Bihar RFP Ref: LRMWWD/CLTS Software/2026-27/04 Purpose: A live, clickable, end-to-end Proof of Concept for the Technical Presentation & POC Demonstration (20 marks) for evaluators and senior officials of the Government of Bihar Version: 2.0 (enhanced and regenerated from the RFP extract) · December 2026

1. POC Objectives (What the evaluators must see)
#	Objective	How the POC proves it
O1	End-to-end lifecycle	One child case travels live: Rescue → Registration → Lock & Forward → CWC Inquiry → Legal → Rehabilitation → Entitlement Card → Monitoring
O2	Multi-agency convergence (11 roles)	Persona Switcher with a separate dashboard, inbox and permissions for every role
O3	Multilingual & easy to use	Full English / हिन्दी switch on every screen, plus large touch targets, stepper forms and voice-friendly field labels
O4	Field-ready mobile experience	Mobile-frame "Field App" view (installable PWA) with offline queue simulation, camera capture and GPS tag
O5	Governance & security	Record locking, RBAC matrix, audit trail, 2FA OTP login screen, session timeout, masked Aadhaar
O6	Innovation (tie-breaker)	AI OCR auto-fill, AI Scheme Recommender, Dropout-Risk scoring, Bihar 38-district heatmap
O7	Government standards	GIGW 3.0 / WCAG 2.1 AA styling: accessibility bar, font resize, high contrast, skip-to-content, Bihar Govt branding
Success criterion: A full lifecycle demo in under 7 minutes, with any screen reachable in 2 clicks.

2. Recommended Tech Stack (POC)
Layer	Choice	Why
Frontend	React 18 + TypeScript + Vite	Fast, modern, matches the RFP's "React/Next.js modern UI" suggestion
Styling	Tailwind CSS + shadcn/ui	Consistent, accessible components, quick theming (Light / Dark / High-Contrast)
Routing	React Router	Deep links for each role and screen (useful for presenting)
State	Zustand (or React Context) + localStorage persistence	Static JSON seed data, but workflow actions (forward, approve, lock) persist across persona switches and page refresh, so the demo feels live
Data	Static JSON seed files (/src/data/*.json)	As agreed for POC, plus a "Reset Demo Data" button
i18n	i18next + react-i18next	Translation files en.json, hi.json; Noto Sans + Noto Sans Devanagari fonts
Charts	Recharts	Dashboards, trends, funnels
Map	SVG Bihar district map (38 districts)	Works offline, no API keys, fully clickable
QR	qrcode.react	Live verifiable Entitlement Card
PDF	Browser print-to-PDF stylesheet / jsPDF	Download Entitlement Card, MIS reports
Export	SheetJS (xlsx) + CSV	MIS export demo
Mobile	Responsive + PWA (installable on Android/iOS home screen)	Shows the mobile experience without native builds
Production positioning (for the presentation slide): The POC frontend is a design and workflow prototype. In production it sits on Odoo Community (subscription-free) as the backend (REST/JSON-RPC), hosted on BSDC 2.0, with native/hybrid Android & iOS apps. The JSON schema in the POC maps 1:1 to the planned Odoo models, so nothing is throwaway.

AI features in the POC: Simulated with realistic, pre-scripted results (no backend needed, zero risk of failure during the live demo). Confirmed.

3. Users & Demo Personas (11 roles + Public)
Login screen offers "Demo Login as…" cards. Each persona sees its own menu, dashboard and inbox.

#	Role	Demo user (fictional)	Jurisdiction	Key POC screens
1	LEO: Labour Enforcement Officer	Rakesh Kumar	Block: Danapur, Patna	Field App, Rescue Entry, Registration, Forward
2	LS: Labour Superintendent	Anjali Sinha	District: Patna	Verification queue, Legal/FIR review, district pending
3	CWC Member / Chairperson	Dr. S. N. Prasad	CWC Patna	Case inbox, Inquiry, SIR upload, Placement order, Card approval
4	CCI Superintendent	Meena Devi	CCI Patna (Boys' Home)	Admissions, health/education/counselling logs
5	DCPU Officer	Imran Ahmad	District: Patna	Convergence tracker, reintegration, district rehab report
6	Departmental Nodal Officer	Education / Health / Social Welfare / RD	District: Patna	Scheme task queue, sanction upload, DBT status
7	DM: District Magistrate	(DM Patna)	District: Patna	District command dashboard, delayed cases, convergence review
8	LC: Labour Commissioner	(State)	State	State Command Center, district ranking, prosecution oversight
9	SCPS	(State)	State	Rehabilitation outcome evaluation
10	CID / Home Dept	(State)	State	FIR, charge-sheet & prosecution tracker
11	System Administrator	Admin	State	Users, RBAC, Masters, Audit, System settings, CMS
+	Public / Citizen	No login	—	Public portal, QR card verification, complaint/tip-off
Persona Switcher: a fixed top bar (demo mode only) to jump between roles instantly while keeping the same case in focus.

4. Case Lifecycle & Workflow Engine (state machine)
[Draft] → [Registered by LEO] → [Verified by LS] → [Forwarded to CWC 🔒 LOCKED]
   → [Produced before CWC (24h SLA)] → [Under Inquiry] → [SIR Submitted]
   → [Order Passed: Restore to Family | Send to CCI | Fit Person/Institution]
   → [Rehabilitation In Progress (multi-dept tasks)]
   → [Entitlement Card Approved & Issued] → [Monitoring (3/6/12/24-month follow-ups)]
   → [Closed]
Parallel track: [Legal: FIR → Investigation → Charge-sheet → Prosecution → Judgement/Fine/Recovery]
Record Locking: once forwarded to CWC, LEO/LS see the record as read-only with a lock badge; changes only via a "Request Correction" flow (logged).
SLA timers: 24h CWC production, 4-month inquiry, 30-day scheme sanction, follow-up schedule. Overdue cases turn amber/red and escalate (LS → DM → LC).
Every transition writes to the Audit Trail and generates notifications.
5. Complete Screen Inventory (all pages + inner screens)
Total: ~65 screens/views grouped into 9 areas. ★ = must-show in the live demo storyline.

A. Public Portal (no login): CMS-driven
ID	Screen	Inner views / elements
P1 ★	Home	Hero banner, live statistics counters (rescued, rehabilitated, cards issued), What's New ticker, quick links, helpline 1098 / 112 banner, language switch, accessibility bar
P2	About CLTS / Department	Vision, Acts covered, organisation chart
P3	Notifications & Circulars	List, filters, PDF viewer
P4	Tenders	List with dates and status
P5	Photo Gallery	Albums → lightbox
P6	Report Child Labour (Tip-off)	Anonymous form, location pin, photo upload, generated reference no.
P7	Track Tip-off Status	Enter reference → status timeline
P8 ★	Verify Entitlement Card	QR scan landing → verified, role-masked card view (masked identity, schemes, DBT status, CWC stamp)
P9	Public Dashboard	District-wise aggregated, anonymised numbers on a map
P10	Contact Us / Helpdesk / FAQ	District offices directory, subscribe to email alerts
P11	Accessibility Statement, Privacy, Terms, Sitemap	GIGW-mandated pages
B. Authentication & Profile
ID	Screen	Inner views
A1 ★	Login	Username/password, CAPTCHA, Demo persona cards
A2 ★	2FA OTP	6-digit OTP (demo OTP shown), resend timer, Biometric/DSC option shown as disabled "Production"
A3	Forgot / Reset Password	Mobile OTP flow
A4	My Profile	Personal info, posting & transfer history, DSC/e-KYC binding status, change password, 2FA settings, language preference
A5	Session timeout modal	Auto-logout warning
C. Common Shell (all roles)
ID	Screen	Inner views
C1	App shell	Role-based sidebar, breadcrumb, global search, notification bell, language switch, theme switch, persona switcher
C2 ★	Notification Centre	All / SLA alerts / approvals / system; mark read; deep link to case
C3 ★	My Tasks / Inbox	Pending actions with SLA countdown
C4 ★	Case 360° View (shared, permission-aware)	Tabs: Overview · Child & Family · Rescue · After-Rescue · CWC · Legal · Rehabilitation · Entitlement Card · Profile Updates (CCI/DCPU) · Documents · Timeline · Audit
C5	Global Search results	Search by Child ID, Aadhaar (masked), FIR no., employer, district
D. LEO: Field & Registration
ID	Screen	Inner views
L1	LEO Dashboard	My rescues, drafts, pending forwards, SLA alerts, mini map of my block
L2 ★	New Rescue: 6-step stepper wizard	Step 1 Rescue details (date, place, GPS, agency: Flying Squad/Police/NGO, employer, nature of work) · Step 2 Child details (name, DOB/age, gender, religion, caste, Aadhaar with dedup check, photo) · Step 3 Family/Guardian · Step 4 Bank/IFSC for DBT (IFSC auto-lookup) · Step 5 Evidence upload (rescue memo, workplace photos, age proof) · Step 6 Review & Submit → Unique Child ID generated (e.g. CLTS-BR-PAT-2026-000123)
L3 ★	AI OCR Auto-Fill	"Scan Aadhaar / Rescue Memo" → scanning animation → fields filled with confidence highlights → officer confirms
L4	Aadhaar dedup alert	"Possible duplicate found" comparison modal
L5	After-Rescue Actions	Medical check, shelter, CWC referral date, production log
L6	Legal Initiation	FIR details, Acts & sections multi-select, compensation notice (₹20,000 per Child Labour Act fund)
L7	My Cases list	Filters, status chips, lock badges
L8 ★	Forward to LS/CWC	Confirmation with lock warning → record locked
E. Field Mobile App (mobile frame / PWA)
ID	Screen	Inner views
M1 ★	Mobile Home	Big tiles: New Rescue, My Cases, Sync, Alerts; online/offline indicator
M2 ★	Quick Rescue Capture	Simplified form, camera capture with GPS + timestamp watermark, voice-note field
M3 ★	Offline Queue	"3 records pending sync" → toggle online → animated sync
M4	Mobile Case Detail	Compact timeline
M5	Mobile Approvals (LS/CWC)	One-tap approve with remarks
F. LS, CWC, CCI, DCPU, Nodal (Operational roles)
ID	Screen	Inner views
S1	LS Dashboard	District pending, verification queue, FIR status, CWC production SLA
S2 ★	LS Verification	Side-by-side record + documents, Verify / Return with remarks
W1	CWC Dashboard	New cases, under inquiry, overdue (4-month limit), orders passed
W2 ★	CWC Case Review & Inquiry	Production entry, hearing schedule, inquiry notes
W3 ★	SIR Upload	Upload / structured SIR form
W4 ★	Placement Order	Options: Approve / Send to CCI (select CCI) / Restore to Parents / Fit Person; order PDF preview with digital-signature stamp
W5 ★	Entitlement Card Approval	Review recommended schemes → approve → card issued
I1	CCI Dashboard	Current residents, admissions, due check-ups
I2	CCI Admission	Accept child from CWC order
I3	Child Progress Log	Health, education, counselling, behaviour entries over time (chart)
D1	DCPU Dashboard	Convergence matrix, reintegration status
D2 ★	Convergence Tracker	Child × Department grid (Education, Health, Social Welfare, RD, Labour) with status chips
D3	Follow-up Schedule	3/6/12/24-month home visits, visit report form
N1	Nodal Officer Dashboard	Department-specific task queue
N2 ★	Scheme Enrolment Update	Enrol, upload sanction order, DBT status (Initiated → PFMS Processed → Credited)
G. Executive Command (DM, LC, SCPS, CID)
ID	Screen	Inner views
E1 ★	State Command Center (LC)	KPI cards, interactive 38-district Bihar heatmap (toggle: rescues / pending CWC / rehab % / cards issued), trend charts, lifecycle funnel, district ranking table
E2 ★	Drill-down	State → District → Block → Case list → Case 360°
E3	DM District Dashboard	Delayed cases, department-wise convergence scorecard, "Issue Directive" action
E4 ★	AI Insights panel	Predictive hotspots (seasonal spikes: brick kilns, hotels, migration months), dropout-risk list with reasons
E5	SCPS Outcome Dashboard	Rehab outcomes, restoration vs CCI, follow-up compliance
E6	CID / Home Prosecution Tracker	FIR → charge-sheet → trial → conviction pipeline; Act-wise breakdown (CALPRA, JJ, POCSO, ITPA, Minimum Wages, BNS/BNSS)
H. Reports, Documents & Card
ID	Screen	Inner views
R1	Advanced Search	Multi-parameter filters, saved searches
R2 ★	MIS Reports library	~10 standard reports (district-wise rescue, pending CWC, prosecution status, compensation recovery, scheme delivery, follow-up compliance…) with export PDF / Excel / CSV
R3	Custom Report Builder	Choose columns, filters, group-by
R4	Document Management	Folder by case/type, version history, preview, encrypted badge
R5 ★	Digital Entitlement Card	Bilingual card, photo, Child ID, schemes and benefits, compensation, QR code, digital signature, Download PDF / Print / Share
R6 ★	AI Scheme Recommender	Eligibility results with reasons (age, gender, caste, income, district) → add to card checklist
I. Administration
ID	Screen	Inner views
X1	Admin Dashboard	Users online, system health, security alerts
X2	User Management	List, create/edit user, assign role & jurisdiction, activate/deactivate, transfer
X3 ★	RBAC Permission Matrix	Role × Module × (View/Create/Edit/Approve/Export) grid
X4	Master Data	Districts (38), Blocks, Police Stations, CWCs, CCIs, Acts & Sections, Schemes, Departments: list + add/edit
X5 ★	Audit Trail	Who / what / when / IP / session; filters; tamper-evident hash column
X6	Security & SIEM view	Failed logins, suspicious activity, alert feed
X7	System Settings	Session timeout, single-session, SLA rules, notification templates (SMS/Email/Push), backup/DR status
X8	Workflow Configuration	Visual state diagram with SLA per stage (view/configure)
X9	CMS Console	Manage notices, circulars, gallery, tenders, What's New, subscribers
X10	Translation Manager	Edit label translations (EN/HI)
6. Multilingual & Ease-of-Use Design (to drive real adoption)
Languages: English and हिन्दी (confirmed). Architecture ready for Urdu (RTL), Maithili, Bhojpuri and Magahi later.

Every label, button, validation message, notification, card and report header is translated; date & number formatting per locale (e.g. ₹ and Indian digit grouping).
Bilingual Entitlement Card (Hindi + English) because families and officers both use it.
Stepper wizards instead of long forms, with autosave as draft.
Plain-language labels with helper text, icons on every action, colour + text status chips (never colour alone).
Large touch targets (≥44px), mobile-first field screens, minimal typing (dropdowns, pickers, OCR, GPS auto-fill).
Smart defaults: jurisdiction pre-filled from the officer's posting; IFSC → bank auto-fill; DOB ↔ age auto-calculation.
"What do I do next?" guidance card on every dashboard; contextual tooltips; first-login guided tour.
Accessibility (GIGW 3.0 / WCAG 2.1 AA): A- / A / A+ font size, high contrast mode, skip to main content, keyboard navigation, screen-reader labels, alt text.
7. Visual Design Standard
Look: Clean, official, trustworthy "Command & Care" style. Government header strip (Bihar Government emblem placeholder, Department name in Hindi + English), Digital India-style footer.
Palette: Deep navy / indigo primary, saffron accent, green for success; Light, Dark (executive) and High-Contrast themes. Subtle glass cards only on executive dashboards, kept restrained for a government audience.
Typography: Noto Sans family (Latin, Devanagari) for consistent multilingual rendering.
Components: shadcn/ui cards, tables with sticky headers, status chips, timelines, steppers, SLA countdown badges, lock badges.
Note: official emblem/logo to be supplied by you; POC uses a placeholder.
8. Static JSON Data Model (maps to future Odoo models)
File	Contents (seed volume)
users.json	15 demo users across 11 roles with jurisdiction
masters/districts.json	All 38 Bihar districts + blocks (Patna, Gaya, Muzaffarpur, Bhagalpur fully detailed)
masters/acts.json	CALPRA, JJ Act, POCSO, ITPA, Minimum Wages, BNS/BNSS sections
masters/schemes.json	~15 State & Central schemes with eligibility rules (used by AI recommender)
masters/institutions.json	CWCs, CCIs, police stations, departments
cases.json	~120 realistic, fictional cases across all lifecycle stages and districts (for meaningful dashboards)
legal.json, rehab_tasks.json, followups.json, documents.json	Linked by caseId
notifications.json, audit.json	Generated on actions + seeded history
cms.json	Notices, circulars, tenders, gallery, What's New
i18n/en.json, hi.json	All UI strings
All child data is fictional; Aadhaar numbers are dummy and always shown masked (XXXX-XXXX-1234).

9. Live Demo Storyline (≈7 minutes)
Min	Persona	Action
0:00	Public	Home page in Hindi → switch to English → accessibility controls
0:45	LEO (Mobile)	Offline rescue capture with photo + GPS → go online → sync
1:45	LEO (Web)	AI OCR auto-fills registration → Unique Child ID → Forward → record locks
2:45	LS	Verifies & initiates FIR under CALPRA + JJ Act
3:15	CWC	Inquiry → SIR → order "Restore to Family" → AI recommends schemes → approve Entitlement Card
4:15	Nodal (Education)	Marks school enrolment, uploads sanction; Social Welfare marks DBT credited
4:45	Public	Scan QR on phone → verified card with live status
5:15	DM / LC	State Command Center → Bihar heatmap → drill to Patna → same case; AI dropout-risk insights
6:15	Admin	Audit trail showing every step of this case, RBAC matrix
6:45	—	Close: architecture slide (Odoo Community + BSDC 2.0 + native apps)
A "Reset Demo" button restores the seed data before each presentation.

10. Development Plan (build phases)
Phase	Scope	Output
1. Foundation	Design system, themes, app shell, i18n (EN/HI), accessibility bar, routing, JSON seed data, state store with persistence, login + OTP + persona switcher	Navigable skeleton in English & Hindi
2. Public Portal	P1–P11 incl. tip-off, QR verify page, public dashboard	Complete public site
3. Field & Registration	LEO dashboard, 6-step wizard, AI OCR simulation, dedup, after-rescue, legal initiation, forward & lock; Mobile Field App frames with offline queue	Rescue → registration working end to end
4. Case 360° & Workflow	Shared case view with all tabs, timeline, state machine, SLA timers, notifications, audit logging	Workflow engine visible
5. CWC, LS, CCI, DCPU, Nodal	All operational screens incl. SIR, placement order, convergence tracker, scheme update, DBT status, follow-ups	Full lifecycle working across roles
6. Entitlement Card & AI	Scheme recommender, card design, QR, PDF/print, public verification	Card live demo ready
7. Executive & Reports	State Command Center, Bihar map, drill-downs, AI insights, DM/SCPS/CID dashboards, MIS reports + exports, advanced search, DMS	Executive demo ready
8. Admin	Users, RBAC matrix, masters, audit, SIEM view, settings, workflow config, CMS, translation manager	Governance demo ready
9. Polish & Rehearsal	Translation review, responsive QA, accessibility check, demo reset, guided tour, publish to a shareable URL	Presentation-ready POC
Each phase is built and reviewed before the next, so you can check progress on a live preview link after every phase.

11. Out of Scope for POC (stated clearly in the presentation)
Real Aadhaar/UIDAI, e-Shram, PFMS, SMS gateway, DSC/biometric and Odoo backend integrations are shown as simulated integration points with realistic screens and an "Integration Status" panel. Native Android/iOS apps are represented by the PWA + mobile frames. CERT-In/STQC audit, BSDC hosting and load testing belong to the production phase.

12. Decisions Confirmed
Languages: English + Hindi.
AI OCR: Simulated.
Hero district: Patna.
Branding (pending): POC uses placeholders for the Bihar Government emblem and company logo until supplied.