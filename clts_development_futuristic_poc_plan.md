# Child Labour Tracking System (CLTS) — Comprehensive Development & Futuristic POC Plan

**Client:** Labour Resources & Migrant Workers Welfare Department (LRMWWD), Government of Bihar  
**RFP Reference:** `LRMWWD/CLTS Software/2026-27/04`  
**Core Platform Mandate:** Web Portal (Odoo Community / Subscription-Free Open-Source Stack) + Native/Hybrid Mobile Apps (Android & iOS)  
**Target Scale:** ~750 Concurrent/Authorized Stakeholders across State & District levels (Scalable)

---

## 1. Executive Summary & Highlighted Key Takeaways

*   **End-to-End Lifecycle Automation:** The portal must digitize and unify the entire journey of a rescued child labourer: **Rescue $\rightarrow$ Registration $\rightarrow$ CWC Inquiry $\rightarrow$ Legal Prosecution $\rightarrow$ Multi-Departmental Rehabilitation $\rightarrow$ Entitlement Card Delivery $\rightarrow$ Long-Term Monitoring**.
*   **Zero-License Cost Architecture:** The RFP explicitly mandates using **Odoo Community (subscription-free)** or an equivalent open-source stack to eliminate recurring licensing fees, hosted at the **Bihar State Data Centre (BSDC 2.0)**.
*   **Omnichannel Accessibility:** Must deliver a responsive Web Portal **plus** dedicated **Android and iOS Mobile Applications** featuring offline data sync, geo-tagging, and instant camera evidence capture for field officers.
*   **Multi-Agency Convergence (11 Distinct Roles):** Seamlessly connects Labour Department officials (LEO, LS, LC), Child Welfare Committees (CWC), Child Care Institutions (CCI), DCPU, SCPS, District Magistrates (DM), Police/CID, and Departmental Nodal Officers.
*   **Strict Compliance & Security:** Must pass **CERT-In / STQC Security Audits**, adhere to **OWASP Top 10**, **ISO 27001**, **IT Act 2000/2008**, **2FA (OTP/Biometric/DSC)**, and feature a built-in **SIEM** and **Audit Trail** engine.
*   **Aggressive Delivery Timeline:** **20 Weeks (5 Months)** to Go-Live (`T+20 Weeks`), followed by training (`T+24 Weeks`) and **3 Years of O&M** (extendable by 2 years).
*   **QCBS 70:30 Selection:** **70% Technical / 30% Financial**, with **20 Marks** directly tied to your **Technical Presentation & Live POC Demonstration** (plus tie-breaker preference for AI-powered onboarding/screening capabilities).

---

## 2. Core Functional Modules (17 Mandated Modules + Portal CMS)

Based on **Section 7.2 & 7.6** of the RFP, the following core modules must be architected and developed:

### A. Core Case & Lifecycle Management Modules
1.  **Child Registration Module:**
    *   Captures demographics (Name, DOB/Age, Gender, Religion, Caste, Aadhaar, Photograph).
    *   Records rescue specifics (Date, Place, District, Employer Name, Nature of Work, Rescue Agency: Flying Squad/Police/NGO).
    *   Captures Family/Guardian details and Bank Account/IFSC for Direct Benefit Transfer (DBT).
    *   **Auto-generates a tamper-proof Unique Child ID**.
2.  **After-Rescue Data Management Module:**
    *   Tracks immediate post-rescue actions, CWC referral details, referral dates, district mapping, and physical production logs before the CWC.
3.  **Child Welfare Committee (CWC) Case Management Module:**
    *   Enables CWC members to review submitted cases, conduct inquiries, and upload **Social Investigation Reports (SIR)**.
    *   Supports official placement orders: *Approve Case, Send to CCI, Hand over to Parents/Guardian, or Assign Fit Person/Institution*.
4.  **Act Details & Legal Proceedings Module:**
    *   Tracks FIRs, Rescue Memos, Compensation Notices, and Prosecution status across multiple statutes:
        *   *Child and Adolescent Labour (Prohibition & Regulation) Act*
        *   *Juvenile Justice (JJ) Act*
        *   *POCSO Act*
        *   *Immoral Traffic (Prevention) Act (ITPA)*
        *   *Minimum Wages Act* & *BNS / BNSS / IPC provisions*.
5.  **Rehabilitation Tracking & Department Convergence Module:**
    *   Multi-departmental workflow allowing Nodal Officers (Education, Health, Social Welfare, Rural Development, etc.) to log scheme enrollments, upload sanction orders, and update milestone completion.
6.  **Entitlement Card Generation Module:**
    *   Generates official, digitally signed, **QR-Code verifiable Digital Entitlement Cards** listing all approved schemes, compensation, and benefits for the child/family.
7.  **Additional Child Profile Details Module:**
    *   Maintains longitudinal records maintained by CCIs and DCPUs—covering health checkups, educational progress, psychological/behavioral counseling, and family reintegration status.

### B. Engine, Intelligence & Governance Modules
8.  **Workflow & Case Lifecycle Management Engine:**
    *   Configurable state-machine enforcing strict step-by-step progression (e.g., *Record Locking* once forwarded by LEO/LS to CWC to prevent unauthorized tampering).
9.  **Dashboard & Real-Time Analytics Module:**
    *   Role-based executive command centers with drill-down capabilities from State $\rightarrow$ District $\rightarrow$ Block $\rightarrow$ Individual Case.
10. **Advanced Search & MIS Reporting Module:**
    *   Multi-parameter search (Child ID, Aadhaar, FIR No., Employer, District, Act, Date Range) with export to PDF, Excel, and CSV.
11. **Notification & Alert Management Module:**
    *   Automated SLA escalation alerts, pending CWC production reminders, and scheme delivery updates via **SMS Gateway, Email, and Mobile Push Notifications**.
12. **Document Management System (DMS) Module:**
    *   Centralized, encrypted repository for Rescue Memos, FIR copies, Age Verification Certificates, SIRs, CWC Orders, and Sanction Letters with version control.

### C. Administration, Security & Public Interface Modules
13. **User Management & Role-Based Access Control (RBAC) Module:**
    *   Granular permission matrix for all 11 stakeholder personas across State, District, and Institutional hierarchies.
14. **User Profile Management Module:**
    *   Self-service profile updates, password/2FA management, DSC/e-KYC binding, and transfer/posting history for government officials.
15. **Master Data Management (MDM) Module:**
    *   Centralized management of Bihar Districts, Blocks, Police Stations, CWCs, CCIs, Legal Acts/Sections, Welfare Schemes, and Departments.
16. **Audit Trail & Activity Logging Module:**
    *   Immutable, SIEM-ready logging of every login, view, create, edit, lock, and export action (who, what, when, IP address, session duration).
17. **System Administration Module:**
    *   Configuration of session timeouts, single-session enforcement, backup/DR triggers, exception handling, and EMS SLA monitoring.
18. **Public Portal & Content Management System (CMS):**
    *   Dynamic, non-technical admin console to publish *Notifications/Circulars, Department Notices, Photo Gallery, What's New, Tenders, and Contact Us* with subscriber email alerts.

---

## 3. Stakeholder Matrix & Functional Workflows

| Stakeholder Role | Core Responsibilities in CLTS |
| :--- | :--- |
| **LEO (Labour Extension Officer)** | Field rescue entry, Child Registration, Legal/Act initiation, forwards case to LS & CWC, tracks Labour Dept rehabilitation. |
| **LS (Labour Superintendent)** | Verifies registration records, reviews FIR/prosecution, monitors district pending cases, coordinates with CWC/DCPU. |
| **CWC (Child Welfare Committee)** | Reviews locked cases, conducts inquiry, uploads SIR, passes placement orders, approves Entitlement Card generation. |
| **CCI (Child Care Institution)** | Logs institutional admission, ongoing education, health, and behavioral progress updates. |
| **DCPU (District Child Protection Unit)** | Coordinates district-level multi-departmental convergence, tracks reintegration, generates district rehab reports. |
| **Departmental Nodal Officers** | Updates scheme enrollment (Education, Health, Housing, Financial Aid), uploads sanction orders & DBT status. |
| **DM (District Magistrate)** | District-wide executive oversight, reviews critical/delayed cases, enforces inter-departmental convergence. |
| **LC (Labour Commissioner)** | State-wide command center monitoring, district ranking/performance, prosecution & recovery oversight. |
| **SCPS (State Child Protection Society)** | State-level evaluation of child protection interventions and rehabilitation outcomes. |
| **CID / Home Department** | Tracks FIRs, criminal investigations, charge-sheets, and prosecution under JJ/POCSO/BNS/Child Labour Acts. |
| **System Administrator** | RBAC, Master Data, Security/SIEM monitoring, Audit logs, Backup & Disaster Recovery management. |

---

## 4. External Integrations & Mobile App Specifications

### Required Third-Party & Gov Integrations
*   **UIDAI / Aadhaar:** e-KYC & deduplication check to prevent duplicate child records and verify beneficiary identity.
*   **e-Shram Portal:** Cross-referencing unorganized/migrant worker family data for holistic family livelihood convergence.
*   **PFMS / Payment Gateway / Bank APIs:** Validation of Bank/IFSC and tracking Direct Benefit Transfer (DBT) compensation disbursements.
*   **SMS Gateway & Email Services:** Automated OTPs (2FA) and real-time workflow alerts.
*   **GIS / Mapping Services:** Geo-tagging rescue hotspots and plotting district/block heatmaps.

### Mobile Application (Android & iOS) Features
*   **Field-Ready Offline Mode:** Local encrypted storage allowing LEOs/Flying Squads to capture rescue data, photos, and geo-coordinates in low-connectivity zones with automatic background sync.
*   **Smart Evidence Capture:** Direct camera integration for child photograph, rescue memo, and workplace evidence with automatic timestamp & GPS watermarking.
*   **One-Tap Approvals & Push Alerts:** Instant CWC/LS notifications for time-sensitive 24-hour CWC production deadlines.

---

## 5. Futuristic POC Strategy (Winning the 20-Mark Technical Presentation)

To captivate the LRMWWD Evaluation Committee and differentiate your bid from standard ERP vendors, your POC should showcase a **Next-Gen "Command & Care" Digital Experience** built on top of Odoo's open-source core:

### 1. "Command Center" UI/UX (Glassmorphism + Dark/Light Executive Mode)
*   **Design Aesthetic:** Replace Odoo's traditional boxy backend with a sleek, futuristic **React/Next.js or OWL-powered modern UI** featuring subtle glassmorphic cards, clean typography, bilingual toggle (**English / हिन्दी**), and intuitive stepper wizards.
*   **Interactive Bihar GIS Heatmap:** An interactive 38-district map of Bihar on the home dashboard displaying real-time rescue hotspots, rehabilitation completion rates, and pending CWC cases with animated drill-downs.

### 2. AI-Powered Differentiators (Aligned with RFP Tie-Breaker & Innovation Criteria)
*   **AI OCR & Auto-Fill from Rescue Memo / Aadhaar:** Demonstrate snapping a photo of an Aadhaar card or handwritten/printed Rescue Memo on the mobile POC and watching AI automatically populate the Child Registration form fields.
*   **AI-Driven Scheme Recommender Engine:** Based on the child's age, gender, caste, family income, and rescue district, the system automatically recommends eligible Bihar & Central Government schemes (e.g., *Bihar Shatabdi Asangathit Karya Kshetra Kamgar Evam Shilpkar Samajik Suraksha Yojana*, *Parvarish*, *RTE admissions*) and pre-generates the Entitlement Card checklist.
*   **Predictive Hotspot & Dropout Risk Alerts:** Visual analytics flagging districts with high seasonal rescue spikes or children at risk of dropping out of rehabilitation follow-ups.

### 3. Tamper-Proof Digital Entitlement Card (Live Demo)
*   Showcase a live **Smart Entitlement Card** with a dynamic **QR Code**. Scanning it during the presentation opens a verified, role-masked mobile view showing real-time DBT compensation status, school enrollment, and CWC approval stamps.

### 4. Interactive Role-Switcher in the POC
*   Build a **"Persona Switcher" bar** at the top of the POC demo allowing evaluators to seamlessly click between **LEO (Field App) $\rightarrow$ LS (Approver) $\rightarrow$ CWC (Inquiry & Card Approval) $\rightarrow$ DM / Labour Commissioner (State Command Dashboard)** in real time to witness the end-to-end record locking and workflow automation in under 5 minutes.

---

## 6. High-Level Implementation Roadmap (20-Week Delivery)

| Phase | Timeline | Key Activities & Deliverables |
| :--- | :--- | :--- |
| **Phase 1: Inception & SRS** | `T + 1` to `T + 4 Weeks` | Team mobilization, Business Process Study, FRS & SRS Sign-off, UI/UX Wireframes. |
| **Phase 2: Core Build & Integrations** | `T + 5` to `T + 9 Weeks` | Odoo Community customization (17 modules), Futuristic Frontend, Android/iOS App build, Aadhaar/SMS/e-Shram APIs, **Beta Release**. |
| **Phase 3: Testing & UAT** | `T + 10` to `T + 12 Weeks` | Unit, Integration, Load/Stress Testing (750+ concurrent users), Legacy Data Migration, **UAT Sign-off**. |
| **Phase 4: Security Audit & Go-Live** | `T + 13` to `T + 20 Weeks` | **CERT-In / STQC Security Audit**, Vulnerability Closure, **BSDC 2.0 Deployment**, **Statewide Go-Live (`T1`)**. |
| **Phase 5: Capacity Building** | `T + 21` to `T + 24 Weeks` | Master Trainer workshops (Patna), District User & Admin training, Online Self-Learning Portal & Manuals. |
| **Phase 6: O&M & Helpdesk** | `T1 + 36 Months` (+2 Yrs) | Onsite PM-cum-DBA + Helpdesk Unit, 99% Uptime SLA (<4s response time), Half-yearly VAPT, Continuous Enhancements. |
```

### Summary of What Was Generated
I have created **`plan.md`** containing:
*   **Highlighted Executive Takeaways:** Critical RFP constraints including the **Odoo Community (free)** mandate, **BSDC 2.0** hosting, **Android/iOS** mobile app requirement, **20-week** Go-Live schedule, and **QCBS 70:30** scoring weights.
*   **Complete Module Breakdown (18 Modules):** Detailed functional scope for all 17 Odoo modules plus the Public Portal CMS.
*   **Stakeholder Matrix & Integrations:** Mapping all 11 user roles (LEO, LS, CWC, CCI, DCPU, DM, LC, SCPS, CID, Nodal Officers, Admin) and mandatory integrations (Aadhaar, e-Shram, PFMS/Bank, SMS/Email).
*   **Futuristic POC Blueprint:** Concrete UI/UX and AI features (Interactive 38-District Bihar GIS Heatmap, AI OCR Auto-Fill, AI Scheme Recommender, Live QR Digital Entitlement Card, and a 1-Click Persona Switcher) designed to maximize your score in the technical demonstration.