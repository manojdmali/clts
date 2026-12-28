# CLTS — Development Plan extracted from Summary.pdf, mapped to our plans and the POC

**Source of truth:** `Summary.pdf` — *CLTS Requirements Baseline (RFP + Corrigendum-01)*, 19 pp. It merges the RFP (LRMWWD/CLTS Software/2026-27/04 dt. 06.11.2026) with Pre-bid Clarification-cum-Corrigendum-01 dt. 18.11.2026. Where the two conflict, the corrigendum wins.
**Mapped against:**
- `clts_development_futuristic_poc_plan.md` (called **Plan-A** below)
- `details_plan_points.md`, POC Plan v2.0 (called **Plan-B** below)
- the working demo in `clts-poc/` (called **POC** below)

**Prepared:** 04.12.2026. Bid upload closes **07.12.2026, 6:00 PM**.
**Flow note (28.12.2026):** the working demo now sends a registered child to the Child Welfare Committee and the Labour Superintendent at the same time. The committee verifies or sends the record back. The Labour Superintendent files the FIR; that office does not verify the record. Older rows below that still say LS verify describe the earlier plan.

Status key: ✅ in the POC · 🟡 partly in the POC · ⬜ not in the POC (needed for the production build) · 🏭 production-only by nature (hosting, audit, staffing)

> Summary.pdf is a scan, so text was read visually, page by page. Clause references (RFP §x / C-01 p.y) are copied from it. Re-check the wording against the original RFP before quoting it in the bid.

---

## 1. Development plan: milestones and payments (Summary §18)

T = **LoI date [C]**. Milestone percentages apply to **total CAPEX S1**. Dates assume the tentative LoI of 01.01.2027.

| # | Milestone | T + | Date | Deliverable | Payment |
|---|---|---|---|---|---|
| 1.1 | Mobilisation | 1 wk | 08.01.2027 | Final project plan | — |
| 1.2 | Requirements & SRS | 3 wks | 22.01.2027 | Final requirement report | — |
| 1.3 | SRS approval | 4 wks (penalty only after T+6) | 29.01.2027 | Approved SRS | **20%** |
| 1.4 | Design, development, beta | 9 wks | 05.03.2027 | Beta release | — |
| 1.5 | UAT + bug fixing | 12 wks | 26.03.2027 | Successful UAT report | **40% on UAT sign-off [C]** |
| 1.6 | Security audit (CERT-In) | 15 wks | 16.04.2027 | Sign-off certificate | — |
| 1.7 | Deploy + **Go-Live (T1)** | **20 wks** | **21.05.2027** | Sign-off certificate | **20%** |
| 1.8 | Training complete | 24 wks | 18.06.2027 | Training certificate + project docs (§7.7.9) | **20%** |
| 2.1 | O&M + helpdesk | T1 + 36 months | ~May 2030 | Quarterly SLA reports | 12 equal quarterly payments |

**Penalties:** 0.25% of development cost per week of delay past T+6 (SRS) and past T+20 (Go-Live). Capped at 10% of development cost. Department and third-party delays are excluded, and the same delay is not penalised twice. A phased Go-Live was **refused**.

**Critical constraint:** the real build window is about **5 weeks (T+4 → T+9)**. In that time we need 17 modules, the Android app and the integrations. After it come 3 weeks of UAT and 3 weeks of audit and fixes. That is feasible only with:
1. a framework that provides RBAC, forms, workflow, reports and audit out of the box;
2. a parallel offshore team well beyond the 1 onsite developer;
3. a CERT-In auditor booked before T+12.

### 1a. Week-by-week workstream plan (derived)

Every workstream is pinned to the milestone it must meet.

| Workstream | T+0–1 | T+1–4 | T+4–9 (build) | T+9–12 (UAT) | T+12–15 (audit) | T+15–20 (Go-Live) | T+20–24 |
|---|---|---|---|---|---|---|---|
| PM, governance, Quality Review Team | Project plan | SRS, traceability matrix | Weekly reviews | UAT sign-off | Audit closure | Go-Live readiness | Docs handover |
| Requirements | Kick-off | As-is/to-be, SRS, settle the 15 open items (§9) | Change Control Notes only | — | — | — | — |
| Core platform: 17 modules + CMS | Framework set-up | Data model, masters, RBAC design | **Build all modules** | Fix | Fix audit findings | Production hardening | — |
| Android app (iOS priced, optional) | — | UI design, offline/geo design | **Build** | Device testing | Mobile VAPT | Store release | — |
| Integrations (base set of 5) | Ask for API access | Agreements, sandbox keys | **Build** | Integration testing | — | Production keys | — |
| Hosting (BSDC or MeitY cloud, at SI cost) | Size and order | Dev + staging up | UAT environment | Load test | Production + WAF/SIEM/EMS | **Go-Live** | Backup/DR drill |
| Security | Threat model | Privacy design (Aadhaar vault, encryption) | Secure coding | **Internal VAPT** | **CERT-In audit + re-audit** | Closure | — |
| Testing | Test strategy | Test plan + cases signed off | Unit / integration | **Initial + final UAT**, load/stress | Re-test | SLA measurement | — |
| Data migration | — | Templates, specification | Extraction programs | Trial load | Data-quality review | Production load | — |
| Training | — | Training Needs Analysis | Material, online self-learning | Master trainers | — | District / admin batches | **Complete** |
| Documentation | — | BRD, SRS | HLD, LLD, data dictionary | Test reports | Security docs | SOPs, user manual | **Handover (hard + soft copies)** |
| SLA tooling (EMS) | — | Severity definitions | Build the SLA reporting system | Certification by acceptance agency | — | Live | Quarterly reports |

---

## 2. Functional modules: Summary → Plan-A → POC

The scope baseline is the 17 modules in RFP §7.2. They are "indicative", but **the approved SRS is the baseline, and anything beyond it needs a Change Control Note [C]**. All 17 are priced in **CAPEX A-1**.

| # (Summary §6) | Module | Plan-A # | POC status | Where in the POC / gap |
|---|---|---|---|---|
| 1 | User Mgmt & RBAC | 13 | 🟡 | `features/admin/AdminPages.tsx` (access matrix, 13 demo users, 11 roles). No real create/deactivate lifecycle (§8.2 d). |
| 2 | Child Registration | 1 | ✅ | `features/cases/CaseForm.tsx`: all §7.5 fields, Child ID, duplicate warning, Aadhaar last-4 only. Photo is a file name, not a camera capture. |
| 3 | After-Rescue Data | 2 | ✅ | "After rescue" section in `CaseDetail.tsx` (CWC referral and production date). |
| 4 | Act Details & Legal | 4 | ✅ | Legal section with acts, FIR, legal events, a **prosecution stepper** (CID/LS update it) and **compensation recovery status** (LS). CID home is the prosecution tracker. |
| 5 | CWC Case Mgmt | 3 | ✅ | Inquiry note, SIR file, 4 outcomes (approve, CCI, parent, fit person), card approval. Order eSign is TBD in the RFP. |
| 6 | Entitlement Card | 6 | ✅ | `features/card/CardPages.tsx`: QR, print/PDF, public `/verify/:childId`. |
| 7 | Additional Child Profile | 7 | ✅ | CCI notes (education, health, counselling) and DCPU reintegration. |
| 8 | Rehab & Dept Convergence | 5 | ✅ | Rehab section: nodal officers for education, health and social welfare; sanction note and DBT status. |
| 9 | Dashboard & Analytics | 9 | 🟡 | `Dashboards.tsx`: state (LC/SCPS), district (DM/DCPU), Bihar map, Recharts. Check against the KPI list in §3 below. |
| 10 | Advanced Search & MIS | 10 | ✅ | `SearchPage.tsx` plus `features/reports/ReportsPage.tsx`: 6 standard reports, period filter, **Excel (.xlsx) / PDF / CSV** export (`lib/export.ts`). |
| 11 | User Profile Mgmt | 14 | 🟡 | Profile page with a note about OTP. No self-service edit. |
| 12 | Workflow & Lifecycle Engine | 8 | 🟡 | `store/workflow.ts`: role guards, lock, return with reason, **`closed` state with reasons**. Still no SLA timers; not configurable. |
| 13 | Notification & Alerts | 11 | 🟡 | `AlertsPage.tsx` with overdue alerts (`store/alerts.ts`). In-app only (SMS, email and push are production). |
| 14 | DMS | 12 | 🟡 | File-name fields on the case. No repository, versioning or virus-scan view. |
| 15 | Master Data Mgmt | 15 | ✅ | `MastersPage` covering districts, blocks, police stations, acts and schemes. |
| 16 | Audit Trail | 16 | ✅ | `AuditPage.tsx` logs login, view, create, edit, lock, export and more, with CSV export. The `view` action matches the RFP's ask for read-access logging. |
| 17 | System Administration | 17 | 🟡 | Admin home lists settings (e.g. session timeout). Read-only. |
| + | Public portal CMS (scope at SRS) | 18 | ✅ | `features/cms/*`: home, notices, tenders, gallery, FAQ, contact, track page. Subscriber email alerts ⬜. |
| + | Bilingual UI (languages at SRS) | — | ✅ | `i18n/en.json`, `hi.json`. Default language is Hindi. |
| + | Android app (§7.9.5) | §4 | ✅ | `features/field/FieldApp.tsx` at `/app/field`: phone-frame app with offline toggle, outbox saved in the browser, auto-sync to draft cases, camera photo stamped with time + GPS (`lib/fieldDevice.ts`), device GPS with sample fallback, one-tap LS verify / CWC card approval. Native Flutter build is production scope. |
| + | Integrations (§7.7.4) | §4 | ⬜ | None simulated. Plan-B §11 calls for an "Integration Status" panel. |

---

## 3. Dashboard KPIs (Summary §7) → POC

| KPI the RFP asks for | POC |
|---|---|
| Total rescued, total rehabilitated, under inquiry, cards generated | ✅ KPI tiles |
| District-wise rescue and rehabilitation performance | ✅ Bihar map + district view |
| **Pending at LEO, LS, CWC and DCPU levels** | ✅ State and district dashboards, plus the *Pending cases by level* report |
| FIR / prosecution status | ✅ Prosecution stages + CID tracker + report |
| **Compensation recovery status** | ✅ State, district and CID views + report |
| Month-on-month rescue vs rehabilitation | ✅ 6-month chart on state dashboards |
| Benefits delivered across departments | ✅ Rehab / DBT |
| Age-wise and gender-wise analysis | ✅ Age bands and gender counts on state dashboards |
| State consolidated dashboard (LC) | ✅ `StateDashboard mode="command"` |
| Daily/weekly/monthly reports as PDF/Excel | ✅ Reports page (today / 7 days / 30 days) |

---

## 4. Case lifecycle: Summary states → POC `CaseStatus`

Summary §4 proposes this sequence for the SRS: **LEO → LS verification → CWC**, configurable, plus a return-for-correction loop.

| Summary state | POC state (`store/types.ts`) | Notes |
|---|---|---|
| Draft | `draft` | ✅ |
| Submitted | `registered` | ✅ |
| (Forward + lock) | `forwarded_locked` | ✅ The POC locks at the forward to LS. The RFP locks at the forward to CWC. Both readings are defensible; say which one we chose. |
| LS-verified → At CWC | `ls_verified` | ✅ |
| CWC order (4 outcomes) | `cwc_ordered` | ✅ |
| In rehabilitation | `rehab_in_progress` | ✅ |
| Entitlement card issued | `card_issued` | ✅ |
| Under follow-up | `monitoring` | ✅ |
| **Closed** (rehab complete, reintegrated, aged out) | `closed` | ✅ CWC or DCPU closes with a reason and a note (Meera Kumari, `00003`, is pre-closed). |
| **Returned for correction** | `returnCase()` + `returnReason` | ✅ Exists. Make sure the presentation shows it. |
| Duplicate / repeat rescue linked to the same Child ID | Duplicate warning in `CaseForm` | 🟡 Warns only; no "repeat rescue" link. |

---

## 5. Stakeholders (Summary §3) → POC demo users

All 11 roles exist in the POC (`data/users.json`, 13 users). The nodal officer role is split into education, health and social welfare.

| Role | Access scope | POC home | Gaps |
|---|---|---|---|
| LEO | District | Case list + register | Title: *Extension* vs *Enforcement* officer. Confirm at SRS (the POC uses "Extension", matching the glossary). |
| LS | District | Verify queue | — |
| CWC | CWC jurisdiction | Inquiry / order / card | — |
| CCI | Institution | CCI notes | Institution-level scoping is not modelled (district only). |
| DCPU | District | `DistrictDashboard mode="dcpu"` | Follow-up schedule (3/6/12/24 months) ⬜ |
| Nodal officers | Own department | Rehab entries | — |
| LC | State | Command dashboard | — |
| SCPS | State | Outcomes dashboard | — |
| DM | District | District dashboard | — |
| CID / Home | State / district | Role home | Prosecution tracker ⬜ |
| Sys Admin | System | Admin home | Read-only settings |

Scale: **~750 registered users** across all departments and districts. This is **not** 750 concurrent.

---

## 6. Non-functional, security, hosting and acceptance → where each lands

| Requirement (Summary §§10–13) | Lands in | Plan-A coverage |
|---|---|---|
| Three-tier architecture; Exception Manager; Session & Transaction Manager; activity-log module | HLD/LLD, T+4–9 | Not stated; add to the architecture slide |
| Any open-source platform; no Enterprise licence | Platform choice | ❌ Plan-A says Odoo is **mandatory** (see §8) |
| ≥99% availability, no single point of failure; ≤4 s average response at peak | Hosting sizing; load test T+9–12 | Partial |
| Maintenance outside 7:30 AM–11:30 PM, Mon–Sat | O&M runbook | — |
| ISO 27001, OWASP Top 10, 2FA (OTP/soft token), WAF, SIEM, OS hardening, PKI, one session per user, idle timeout | Security design + hosting | Mostly ✔ |
| Biometric / DSC / endpoint DLP **deferred to SRS** | Assumption #8 | Plan-A lists them as required; mark them optional |
| **CERT-In empanelled** audit before Go-Live; yearly audit + half-yearly VAPT in O&M; **all audit costs on SI** | T+12–15; OPEX C | Plan-A says "CERT-In / STQC"; drop STQC |
| Hosting at **BSDC or a MeitY cloud, at SI cost**; WAF/SIEM/EMS/backup provisioned by SI; staging + UAT environments | OPEX C; T+0–20 | ❌ Plan-A says the state provides BSDC 2.0 |
| IT Act, **DPDP Act**, Aadhaar Act, JJ Act; Department owns the data | Privacy design | Add: Aadhaar vault/masking, field-level encryption, read logging |
| Traceability matrix; initial + final UAT; Quality Review Team; acceptance across 9 areas incl. **SLA reporting system** and **source code + version control** | Testing plan | Partial |
| Data migration: templates + extraction programs; volume and paper digitisation at SRS | T+4–15 | Plan-A has it in UAT only |
| Training: 4 batch types; venue and boarding by the Department; online self-learning | T+20–24; CAPEX C | ✔ |
| Docs (§7.7.9): BRD, architecture, DB design, data dictionary, HLD/LLD, user manual, SOPs; hard + soft copies | T+24 milestone | Partial |
| O&M: helpdesk 9:30–6:30 Mon–Sat, 1 onsite executive; **EMS producing SLA and penalty calculation** | O&M; real build item | Partial |

**SLAs (all High severity, counted per quarter):**
- availability ≥99%;
- average response ≤4 s;
- 95% of issues resolved within 24 business hours.

**Penalty:** 1% of the quarterly payment per violation, capped at 10%.

---

## 7. Team, commercials and evaluation → bid sections

| Item | Value | Bid section |
|---|---|---|
| Phase 1 onsite (Table D) | PM cum BA, Developer, DBA × 5 months; everyone else may be offshore | CAPEX D; team slide |
| Phase 2 | 1 PM cum DBA × 36 months + 1 helpdesk executive | OPEX A, B |
| Key personnel | B.Tech/B.E./MCA. PM: 10 yrs + 3 e-Gov projects. Dev: 5 yrs + 2. DBA: 7 yrs + 2. CVs on payroll ≥12 months | Form 7 CVs (scored) |
| CAPEX lines | A-1 portal · A-2 integrations (unit = per additional integration) · A-3 mobile · B subscription (₹0 allowed) · C training · D onsite team | Annexure II |
| OPEX C | Platform, licence, SSL, VAPT **plus hosting, WAF/SIEM/EMS/backup, audits, gateway charges** | Biggest under-pricing risk |
| Rules | Fixed price; evaluated on grand total incl. GST; **O&M ≥30% of grand total**; PBG 5%; EMD ₹10 lakh | Commercial bid |
| Technical score | Turnover 20 · Projects 40 · **Presentation 30** · CMMI 10. Cut-off 70 | — |
| Presentation (30) | **Understanding 10 · Proposed solution 10 · Approach, methodology, plan + key personnel CVs 10** | POC demo + plan slides |
| QCBS | S = 0.7·ST + 0.3·SF, 2 decimals | — |

---

## 8. Corrections our existing plans need (stale against Corrigendum-01)

| # | Plan-A / Plan-B says | Summary (clarified) says | Fix |
|---|---|---|---|
| 1 | Odoo Community **mandated** | **Any open-source platform**; Odoo references are platform-neutral | Present the stack as our choice, not a mandate |
| 2 | BSDC 2.0 hosting **provided by the state** | **BSDC or MeitY cloud, provisioned at SI cost** | Cost hosting in OPEX C; consider ESDS MeitY cloud |
| 3 | Android **and iOS** apps required | **Android mandatory; iOS optional but must be priced** | Price iOS low (cross-platform codebase) |
| 4 | Presentation = **20 marks** | **30 marks** (10 + 10 + 10) | Add plan/methodology and CV slides; the demo covers understanding + solution |
| 5 | AI features target the **AI tie-breaker** | Tie-breaker 3 is now **Govt/PSU dev + O&M experience** | Keep AI as a differentiator only; it no longer scores |
| 6 | "CERT-In / **STQC**" audit | **CERT-In empanelled** only; all costs on SI | Drop STQC |
| 7 | 40% at **beta (T+9)** (implied) | **40% on UAT sign-off** | Update the payment slide |
| 8 | Load test "750+ **concurrent**" | 750 **registered**; concurrency at SRS (assume ~150) | Size for 150 concurrent, scalable |
| 9 | O&M "+2 yrs" mixed with 5-year references | **3 yrs quoted**, extendable by 2; 12 quarterly payments | — |
| 10 | Biometric / DSC listed as required | **Deferred to SRS**; OTP is base scope | Mark as optional |
| 11 | Plan-B tech stack: React 18, Zustand, shadcn/ui | POC actually runs React 19, Context store, Tailwind 4 | Update Plan-B for accuracy |
| 12 | Plan-A roadmap: data migration only in "Testing & UAT" | Migration needs templates and extraction programs during the build | Start at T+4 |

---

## 9. Open items to settle at SRS → assumptions to state in the bid (Summary §22)

| # | Open item | Assumption to state | POC can show it? |
|---|---|---|---|
| 1 | Concurrent users | 20% of 750 ≈ 150; peak 10:00–17:00 | Slide |
| 2 | Case / document volume | State an annual volume and storage growth we sized for | Slide |
| 3 | Base integrations | Aadhaar (verify via State AUA/KUA), SMS, email, e-Shram, payment gateway = 5 | Integration Status panel ⬜ |
| 4 | SMS / email volume | Monthly volume included; excess at cost | — |
| 5 | Aadhaar | Optional; stored masked or vaulted | ✅ last-4 only |
| 6 | Legacy data | Structured electronic data via templates; paper digitisation excluded | Slide |
| 7 | Mobile scope | Android hybrid for LEO/LS/DCPU/CCI + dashboards; offline + geo for registration | ✅ Field app for LEO, LS, CWC, DCPU, CCI |
| 8 | Biometric / DSC / DLP | Not in base scope; OTP 2FA | OTP screen ⬜ |
| 9 | DR | Backup with RPO/RTO; full DR site priced as an option | Slide |
| 10 | Languages | English + Hindi; Unicode data | ✅ |
| 11 | CMS / public portal | Small section (≤20 pages) if confirmed | ✅ |
| 12 | Training batches | Batch count and size per category | Slide |
| 13 | Severity definitions | Critical/High/Medium/Low with times | Slide |
| 14 | CR allowance in O&M | Minor changes within PM effort; new modules via CCN at quoted rates | Slide |
| 15 | Sessions | One active session per user **per channel** (web + app) | — |

---

## 10. Delivery risks (Summary §23) → mitigation owner

| Risk | Mitigation | Where in the plan |
|---|---|---|
| 5-week build with 1 onsite developer | Framework-first approach plus an offshore team; reuse the POC data model | §1a build column |
| Integration dependencies | Assumption #3 plus the third-party delay exclusion (C-01 p.24) | Bid assumptions |
| CERT-In audit inside 3 weeks | Book the auditor at T+0; internal VAPT during UAT | §1a security row |
| Hosting and security tools now our cost | Price OPEX C bottom-up (production HA, staging, UAT, backup, DR option) | Commercial |
| Sensitive data of minors (DPDP/JJ/POCSO) | Privacy by design: vault, encryption, need-to-know access, read logging | Architecture slide |
| Single onsite PM cum DBA in O&M | Define CR boundaries (#14) | Bid assumptions |
| Scope creep | SRS baseline + CCN; quote unit rates carefully | Commercial |

---

## 11. POC gaps to close before the presentation (worth the 30 marks)

The presentation date comes by email after technical opening on 09.12.2026. Priorities, in order:

1. ✅ *Done 04.12.2026.* **Closed state + closure reasons**: CWC or DCPU closes a case that is card-issued or under follow-up, choosing a reason (rehab complete, reintegrated, turned 18, transferred) and writing a required note. The existing **return-for-correction** loop is unchanged. A closed seed case: Meera Kumari, `BR-CLTS-2026-00003`.
2. ✅ *Done.* **Pending at each level** (LEO, LS, CWC, DCPU) now appears on the district dashboards as well as the state dashboard. **Compensation recovery** (notice issued → recovered from employer → paid to the child, with % settled) is on the state, district and CID views. LS updates it on the case page. A **month-on-month rescued vs rehabilitated** chart was added.
3. ✅ *Done.* **CID prosecution tracker** is the CID home page: stage counts, cases by act, and open prosecutions. Each case has a prosecution stepper (FIR → investigation → charge-sheet → trial → convicted/acquitted), updated by CID or LS.
4. ✅ *Done.* **Reports page** with 6 standard MIS reports: district-wise, pending by level, prosecution, compensation, scheme delivery, and case register. Each can be filtered by period (today / 7 days / 30 days) and downloaded as **Excel (.xlsx)**, **PDF** (print / save as PDF) or CSV. Search and the audit log export Excel too. Every export is written to the audit log.
5. ✅ *Done.* **OTP step at sign-in**: a 6-digit demo code is shown on screen (SMS in production). There are resend and wrong-code paths, and the audit log reads "signed in with OTP". The **idle timeout** warns after 30 minutes with a 60-second countdown and signs out on expiry (logged as "timeout"). Admin home has a **"Show the timeout warning"** button so presenters don't have to wait. The demo-role switcher still changes users instantly.
6. ✅ *Done 04.12.2026.* **Phone-frame field app** with offline queue and GPS/photo capture. *(Android is the mandatory deliverable.)*
7. **Integration Status panel** showing the 5 base integrations as simulated.
8. **DCPU follow-up schedule** and **repeat-rescue link** on duplicates.
9. Presentation slides for the third 10-mark block: the 20-week plan (§1), the team and CVs (§7), hosting/security architecture (§6), and the assumptions (§9).

---

## 12. Technical architecture (from *CLTS Technical Architecture & Layered Diagram.pdf*) → RFP and POC

**Source:** `E:\downloads\CLTS Technical Architecture & Layered Diagram.pdf`, 6 pages. Its diagram page (p.2) renders as an empty frame. The 7 layers are listed in text on p.3, and the POC page redraws them.
**In the POC:** a public page at `/architecture`, linked from the footer and sitemap, in Hindi and English. It shows the 7-layer diagram with "working in this demo" markers, layer-by-layer details, the stack table, the RBAC enforcement table, and a "Aligned with RFP + Corrigendum-01" box. Files: `clts-poc/src/data/architecture.ts`, `clts-poc/src/features/cms/ArchitecturePage.tsx`.

### 12a. Layers mapped to RFP clauses and POC status

| Layer (PDF) | Key components | RFP clauses it answers | POC today |
|---|---|---|---|
| 1 · Presentation | React + TS web portal, bilingual CMS; Flutter app (offline sync, GPS, photos) | §7.2, §7.7.3, §7.9.5; localisation (§13) | ✅ Web, CMS, bilingual, 11 roles, field app in a phone frame (offline outbox, GPS, stamped photos) · 🏭 native Flutter build |
| 2 · Perimeter security | ModSecurity WAF + OWASP CRS, NGINX/HAProxy LB, TLS 1.3/PKI, rate limiting | §8.2 (WAF, PKI, SSL, firewalls), §9 | 🏭 production only |
| 3 · Identity & access | Keycloak OIDC, Jan Parichay SSO, 2FA, RBAC + ABAC, single session, JWT | §8.2 (2FA, one session, idle timeout, identity mgmt) | ✅ OTP step, idle timeout, role + district checks · 🏭 SSO, JWT |
| 4 · Application services | FastAPI/NestJS cluster: registration + ID, workflow + lock, CWC, legal/FIR, rehab, QR card, MIS/GIS, OCR + scheme engine | §7.2 modules 1–17, §7.5 lifecycle, §12 (≤4 s) | ✅ all 8 service areas simulated in the browser |
| 5 · Integrations & bus | Aadhaar, e-Shram, PFMS/bank DBT, SMS/email/push; RabbitMQ/Redis | §7.1, §7.7.4, §9.1; Annexure II A-2 | ⬜ none simulated (gap 7: Integration Status panel) |
| 6 · Data & storage | PostgreSQL 16 primary + replicas, PgBouncer, PostGIS, MinIO AES-256, Redis | §9 (3-tier), §8.2 q (document security), DPDP/Aadhaar Act | ✅ masked Aadhaar · 🏭 the rest |
| 7 · Hosting & SecOps | Docker/K8s, Wazuh SIEM, append-only audit, Prometheus + Grafana → EMS SLA reports, SAN + DR | §7.7.6, §8.2 (SIEM, logging), §12–13 (SLA reporting system, availability) | ✅ audit trail of every view/change · 🏭 the rest |

### 12b. Clashes with Corrigendum-01: fixed on the POC page, fix them in the PDF too

| # | PDF says | Should say (clarified baseline) | Fixed on POC page |
|---|---|---|---|
| 1 | Hosting "at the Bihar State Data Centre (BSDC 2.0)" as if provided | **BSDC 2.0 or a MeitY-empanelled cloud, provisioned at SI cost**, incl. WAF/SIEM/EMS/backup | ✅ Layer 7 + alignment box |
| 2 | "750+ **concurrent** departmental users" | **~750 registered**; size for ~150 concurrent, scale out | ✅ alignment box |
| 3 | "Flutter: Android **& iOS**" | **Android mandatory; iOS optional but priced** | ✅ Layer 1 |
| 4 | "Enforces **mandatory** 2FA via SMS OTP, **DSC** … or **biometric**" | **SMS OTP is base scope; DSC / biometric / DLP deferred to SRS** | ✅ Layer 3 |
| 5 | Layer 1 lists "11 Roles: LEO, LS, CWC, CCI, DCPU, DM, LC, CID" (8 names) | All 11: + SCPS, nodal officers, System Admin | ✅ Layer 1 chip |
| 6 | Workflow "LEO/LS forwards a case to the CWC → lock" | POC locks at LEO → LS forward (Summary §4 proposes LEO → LS → CWC). Pick one wording and state it as configurable at SRS | Wording kept neutral ("locks once forwarded") |
| 7 | Integration list implies Aadhaar e-KYC/dedup, PFMS as base | **Base set of 5**: Aadhaar (verify via State AUA/KUA), SMS, email, e-Shram, payment gateway; others at the A-2 unit rate | ✅ Layer 5 |
| 8 | "Section 7.2 & 7.7.3" cited for zero licensing | Also cite C-01: any open-source platform, Odoo optional, **no Enterprise licence** | ✅ alignment box |
| 9 | Security audit under "CERT-In audit guidelines" | Pre-Go-Live audit by a **CERT-In empanelled** agency; Go-Live depends on it; all audit costs on SI | ✅ alignment box |

### 12c. Things the PDF adds that the RFP does not ask for (keep them, label them as value-adds)

- **Jan Parichay / MeriPehchaan SSO.** Not in the RFP. Shown as "optional" so it doesn't look like base scope that has to be priced.
- **AI OCR + scheme engine.** No longer earns tie-breaker marks (C-01). Keep it as a differentiator.
- **Kubernetes.** Fine, but note that one onsite PM cum DBA runs O&M. Pick an ops stack that person can realistically maintain, or plan offshore support.

### 12d. Gaps in the PDF before it goes into the technical proposal

1. **Replace the blank diagram on p.2.** Screenshot the POC `/architecture` diagram, or redraw it in the proposal template.
2. Add the RFP's named **Exception Manager** and **Session & Transaction Manager** (§9). The PDF doesn't name them; put them in Layer 4.
3. Add **deployment topology numbers**: app nodes, DB primary/replica, staging + UAT environments, backup and RPO/RTO. OPEX C pricing depends on them.
4. Add the **data-protection design**: Aadhaar vault or masking, field-level encryption, read-access logging. This is a differentiator for the 30-mark presentation.
5. Add **SLA tooling**: the EMS must calculate monthly/quarterly SLA *and the penalty amount* (RFP §12–13). The PDF only mentions reports.
