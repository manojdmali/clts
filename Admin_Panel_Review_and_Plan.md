# CLTS admin panel: review and simplification plan

**Compared:** `Summary.pdf` (CLTS Requirements Baseline, RFP + Corrigendum-01, all 19 pages) against the running demo in `clts-poc/`.
**How:** I read the code and signed in to the demo as all 13 roles. Nothing in the app has been changed.
**Date:** 22.12.2026

---

## 1. The short answer

**Most of the required data is there. The flow is not simple.** The panel shows nearly every officer the same large dashboard, the same menu and up to 11 tabs per child. It should show each officer the one thing they have to do next.

| What an officer meets today | Now | Target |
|---|---|---|
| Menu links | 6 to 9 for officers, 12 for the administrator | 3 for officers, 5 for the administrator |
| Home page | The same "Command dashboard" for 10 of 13 roles: map, 8 charts, 2 to 4 screens of scrolling | "My work" list, or a short overview for supervisors |
| Tabs on a child's page | 11 for LS, CWC and administrator | 3 |
| Controls on the registration form | 47 on one page | About 25, in 4 short steps |
| Search boxes on the Search screen | 3, with district and stage filters shown twice | 1 |

Five problems matter more than the clutter and should be fixed first (section 2).

---

## 2. Fix first: privacy and wrong data

| # | Problem | Evidence | Fix |
|---|---|---|---|
| 1 | **Search ignores the officer's district.** Every district role sees all 44 children in 28 districts, with name, Child ID and FIR number, and gets the download buttons for that list. The Cases screen correctly shows 6. The summary asks for need-to-know access by jurisdiction (§5). | Confirmed live as a Gaya officer. `features/search/SearchPage.tsx` never applies `canViewCase`. | Apply the same district rule as Cases |
| 2 | **Sensitive answers are pre-filled.** A new form starts as Female, Hindu, SC, District Gaya. Untouched, those become the child's record. Category and income also decide scheme eligibility, and a blank income is saved as ₹0. | `CaseForm.tsx`, `blank()` | Start empty and make the officer choose. Fill the district from the officer's posting |
| 3 | **Hidden values are saved.** Each web registration stores compensation of ₹20,000 and a sample map location. The officer never enters either one. | Same function | Leave both blank until really recorded |
| 4 | **Most children cannot reach "Follow-up".** Only a care note from a child care institution moves a case there. A child sent home to parents never gets that stage, and the case can be closed without it. | `addCciNote` in `Store.tsx` is the only step that sets `monitoring` | The DCPU's first follow-up visit starts this stage |
| 5 | **"Transfer to another committee" is saved as "placed with parents".** | `CwcBox` in `CaseDetail.tsx` | Give transfer its own outcome and receiving committee |

Also misleading: after the LEO sends a case, its status reads **"Waiting for committee"**, but it is waiting for the **Labour Superintendent**.

---

## 3. How the portal should work, in plain words

> **Sign in → see your list → open a child → do the one step shown → it moves to the next officer.**

| Phase | Who acts | What they do | Case then goes to |
|---|---|---|---|
| **1. Register** | LEO | Record the child, rescue, family and legal basics. Send (record locks) | LS |
| **2. Verify** | LS | Approve, or send back with a reason | CWC, or back to LEO |
| **3. Committee order** | CWC | Inquiry, investigation report, placement decision | Departments |
| **4. Rehabilitate** | Education, health and social welfare officers, labour, CCI | Record each benefit with its order number. CWC approves the entitlement card | DCPU |
| **5. Follow up and close** | DCPU | Record visits, then close with a reason | Closed |

**Alongside, at any phase:** CID and LS keep the FIR and prosecution up to date.
**Watching, not editing:** DM (own district), LC and SCPS (whole state).
**Running the system:** the administrator looks after users, lists, logs and settings.

The system can keep its nine internal statuses. Officers see only these five phases:

| Internal status | Shown today | Show instead | Phase |
|---|---|---|---|
| draft | Draft | Draft | 1 |
| registered | Registered | Ready to send (or "Sent back") | 1 |
| forwarded_locked | Waiting for committee | **With Labour Superintendent** | 2 |
| ls_verified | Ready for inquiry | With committee | 3 |
| cwc_ordered, rehab_in_progress | Order passed / Rehabilitation on | In rehabilitation | 4 |
| card_issued | Card issued | Card issued | 4 |
| monitoring | Being monitored | In follow-up | 5 |
| closed | Closed | Closed | 5 |

---

## 4. What each role should see

| Role | Its job (summary §3) | Home today | Proposed home | Proposed menu |
|---|---|---|---|---|
| **LEO** | Register and send | State-style dashboard with map | Drafts, sent back, ready to send + **Register a child** button | My work · Children · Reports |
| **LS** | Verify, labour benefits, prosecution review | Same dashboard | To verify · Labour benefits · Overdue | My work · Children · Reports |
| **CWC** | Inquiry, order, approve card | Same dashboard | Awaiting order · Cards to approve | My work · Children · Reports |
| **CCI** | Care records | Same dashboard | Children in this institution, last note date | My work · Children · Reports |
| **DCPU** | Coordinate, monitor delivery, reintegrate | Same dashboard | Visits due · Benefits not delivered · Ready to close | My work · Children · Reports |
| **Nodal officers (3)** | Record own department's benefits | Good: already a work queue | Keep it, and keep children listed until the benefit is **completed** | My work · Children · Reports |
| **CID** | FIR, investigation, prosecution | Same dashboard. A prosecution tracker exists in the code but is no longer connected | Reconnect the prosecution tracker | My work · Children · Reports |
| **DM** | District supervision | Dashboard + map | District overview: stuck and critical cases first | Overview · Children · Reports |
| **LC, SCPS** | State monitoring | Dashboard, about 4 screens long | State overview: 4 numbers, the map, pending by level. Other charts move to Reports | Overview · Children · Reports |
| **Administrator** | Users, lists, security, logs, backup | Same dashboard, plus all 12 menu items | System status | Overview · Users · Master data · Activity log · Settings |

**Where the other menu links go**

| Today | Becomes |
|---|---|
| Register child | A button on My work and Children (LEO only) |
| Search | The search box on Children, with "More filters" |
| Alerts | The bell at the top, showing only alerts *this* role can act on. Today all nine district roles get the same 4 |
| Field app | A link in the profile menu. It is a separate phone app, not a daily web screen |
| Registers | A group inside Reports |
| Profile | The name at top right |
| Access | A read-only tab inside Users |
| "Restore records" and the role switcher | Demo tools: show in demo mode only |

---

## 5. Field-by-field check

✅ matches · 🟡 partly or in the wrong place · ❌ missing

### 5a. Registration (summary §4, steps 1 to 5)

| Summary asks for | In the panel | |
|---|---|---|
| Child: name, gender, DoB/age | Present. DoB takes 3 controls | ✅ Merge into one |
| Religion, caste | Present but pre-filled | 🟡 See section 2 |
| Aadhaar | Last 4 digits, optional | ✅ Suits the "optional, masked" advice |
| Photograph | Present but not required, although the summary lists it as mandatory | 🟡 Require it, with a "not available" reason |
| Unique Child ID | Automatic | ✅ |
| Rescue: date, place, district, employer, work, agency, memo | Present | ✅ |
| Family: parent/guardian, address, contact | Present. Only the guardian's name is required | 🟡 Require address, and phone or "no phone" |
| Bank account, IFSC (if available) | Present, optional | ✅ |
| **CWC referred to, referral date, CWC district** | Not recorded. Only "Produced before the committee" exists | ❌ Add, with the committee filled from the district |
| Production details | Split: date on the form, the rest on a separate tab | 🟡 One place, filled by CWC |
| Acts | All present except BNSS. IPC sections are typed under *Relief → Funds and wages* | 🟡 Move to Legal |
| FIR number and prosecution | Present | ✅ |
| Compensation notice | Only a status. No notice number, date or amount | 🟡 Add these |
| Duplicate / repeat rescue | Warns only on exact name + DoB + district. A child without a DoB is never checked, and no screen lets you link the earlier record, so that report cannot grow | ❌ Wider match and a "same child" button |

### 5b. Fields the summary does not ask for

These appear to come from the earlier CLTS (cpmis.org). They add length for every officer.

| Field | Suggestion |
|---|---|
| Name, place and work **in Hindi**, plus 8 more "in Hindi" boxes across the case page | **Remove.** Type once in either language |
| Caste name, education, marital status, time of rescue | Move to "More details", to be completed later. Education feeds an existing report |
| Village, panchayat, PIN, home district, home state | Group as one address block. State defaults to Bihar |
| Block, police station | Keep. Useful for legal work |
| Family income | Keep. Scheme rules use it |
| CM Relief Fund, ₹5,000 and ₹20,000 deposits, immediate relief | Keep, for labour roles only |

### 5c. After registration

| Area | What is there | Gap |
|---|---|---|
| **CWC order** | Note, report, 4 choices | The summary's four are Approve, CCI, Parents, Fit person. The panel has Transfer instead of Approve. A fit person can be saved without a name |
| **Investigation report** | Entered in 8 parts **and** uploaded as a file on another tab | One place, with the upload optional |
| **Rehabilitation** | Enrolled, note, benefit transfer | "Order number" on one screen is "Sanction or note" on another. No **completed** status |
| **CCI care** | Education, health, counselling | **Behaviour** and **progress** missing. Access is by district, not by institution |
| **DCPU follow-up** | One text box that overwrites the last note | No visit dates, schedule or history |
| **Compensation** | In three places: Legal status, Relief fund, and a labour scheme | One compensation record, shown everywhere |
| **LC recommendations** to DCPU and Labour | None | Missing |

### 5d. Administration

| Summary module | In the panel | |
|---|---|---|
| Users: create, change, deactivate (§6 no. 1) | Only a read-only access table. **About 750 users cannot be managed** | ❌ Biggest missing screen |
| Master lists (no. 15) | Districts, blocks, police stations, acts, schemes | 🟡 **CWCs, CCIs and departments missing.** Demo figures can be edited in the district form |
| Self-service profile (no. 11) | View only | ❌ |
| Workflow timers (no. 12) | Overdue alerts only | 🟡 Show "days waiting" and set limits per step |
| Alerts by SMS and email (no. 13) | In-app only | 🟡 Production scope |
| Documents (no. 14) | File names only | 🟡 Production scope |
| Activity log (no. 16) | Present, including who viewed what | ✅ |
| Settings, security, backup (no. 17) | No screen | ❌ |

---

## 6. The new child page

Eleven tabs become three.

| Tab | Contents |
|---|---|
| **Next step** (opens first) | One sentence, one form, one main button. If it is not your turn: "With the Labour Superintendent for 2 days" |
| **Child's details** | Child, rescue, family and documents on one readable page |
| **Case file** | Foldable sections in case order: Legal · Committee · Benefits · Care · Follow-up · History. Each role sees only its allowed sections |

The five-phase bar appears once, at the top. Today the nine-stage path appears twice.

**New registration steps:** 1. Child → 2. Rescue → 3. Family → 4. Legal and committee → Check and send. Each step saves a draft, and errors show beside the field instead of in one list at the top.

---

## 7. Plan of changes

Do the phases in this order. Each one can be shown and approved on its own.

| Phase | What changes | Main files | Size | Done when |
|---|---|---|---|---|
| **0. Safety fixes** | The five items in section 2 and the wrong status label | `SearchPage`, `CaseForm`, `CaseDetail`, `Store`, `FieldPhone`, `en/hi.json` | Small | A Gaya officer finds only Gaya children everywhere. A new form is blank |
| **1. Menu and home** | Three-link menus, "My work" home, role-specific alerts, search merged into Children, tracker back for CID | `access.ts`, `Shell`, `Dashboards`, `CaseList`, `AlertsPage` | Medium | Each role's first screen shows its next task without scrolling |
| **2. Child page** | Three tabs, five phases, no Hindi duplicates, one compensation record, one investigation report | `CaseDetail`, `CaseJourney`, `RecordPanels` | Large | Any step is done from "Next step" without changing tab |
| **3. Registration** | Four steps, required fields, committee referral, repeat-rescue link | `CaseForm`, `types`, `records` | Medium | About 25 controls, and every field in the summary has a home |
| **4. Missing screens** | Users (add, change, deactivate), CWC/CCI/department lists, institution access, dated follow-up visits, LC recommendations, benefit completion, settings | `AdminPages`, `MastersPage`, new Users page | Large | Every row marked ❌ in section 5 is closed |
| **5. Check with users** | Try it with one officer per role, Hindi review, update `DEMO.md` | – | Small | Each officer finishes their main task unaided |

**Progress (22 December 2026):** phases 0 to 4 are built and tested in the demo. Sections 1 to 6 describe the panel as it was before that work. Phase 5 has started: every role's task was rehearsed and the problems found were fixed; the task sheets and the Hindi review file are in `Phase5_Trial`. The trial with officers and the Hindi speaker's review are still to be done. SMS, email and document storage stay with the hosted system.

**For the demo, phases 0 to 2 make the most visible difference.** Phase 4 matters most for matching the RFP.

**Risks to manage**
- The phone app shares the same data and rules, so phases 0, 2 and 3 must be checked there too.
- `DEMO.md` follows today's screens. Step 9 (CID tracker) is already out of date.
- Some reports use the older fields. Move those fields first, and remove none until the report is checked.

---

## 8. Decisions needed from you

| # | Question | My suggestion |
|---|---|---|
| 1 | Should the administrator see children's records? Today they see everything, including the last Aadhaar digits and bank account | No. The summary gives this role system scope only. Use the role switcher for demos |
| 2 | Keep the older cpmis.org fields? | Keep as optional "More details", except the duplicate Hindi boxes |
| 3 | Keep the registers of middlemen, NGOs and mukhias? They are not in the summary | Keep inside Reports, and confirm at SRS which roles may see middlemen |
| 4 | Is the route LEO → LS → CWC final? The RFP text also reads as LEO → CWC directly | Keep LS in the middle, as the summary proposes, and confirm at SRS |
| 5 | Must the production date be filled before registering? | No. Record the referral at registration, and let CWC record production |
