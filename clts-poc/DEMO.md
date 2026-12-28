# CLTS demo guide

CLTS (Child Labour Tracking System) follows one rescued child from rescue to a closed case. Every officer works on the same child's record. This guide shows how to run the demo.

The same guide is a web page for big screens and phones: open `/guide/` after the demo address. It also has the architecture diagram.

| Part | Use it to |
|---|---|
| [1. Start the demo](#1-start-the-demo) | Open the app and sign in |
| [2. How a case moves](#2-how-a-case-moves) | See the whole process in one flow chart |
| [3. Who does what](#3-who-does-what) | Find the right account |
| [4. Main demo](#4-main-demo-one-child-from-start-to-close) | Take Rani Kumari from registration to closing |
| [5. Supervisor and administrator screens](#5-supervisor-and-administrator-screens) | Show dashboards, reports and settings |
| [6. Phone app](#6-phone-app) | Show an offline rescue |
| [7. Extra demos](#7-extra-demos) | Answer "what if" questions |
| [8. If something goes wrong](#8-if-something-goes-wrong) | Fix common problems |

## 1. Start the demo

1. Open the demo address you were given.
2. Choose **English** or **हिन्दी** at the top.
3. Open the sign-in page, choose **All roles and users** and click a person. The username and password (`demo123`) fill in.
4. Choose **Sign in**, then **Use this code**, then **Verify and sign in**.
5. Choose **Restore records** at the bottom of the menu. This gives you the starting cases. Do it before every demo.

**To change officer**, use the **Demo** list at the top. No new sign-in is needed. The officer's own home page opens each time.

## 2. How a case moves

![Flow chart of the nine phases: field capture, sending to two offices at once, verification by the committee, then shelter care, investigation and the legal track side by side, the final order with the card, the departments, and long-term tracking](docs/demo-flow.svg)

The numbers match the nine steps at the top of each child's page. The **Who does what** tab on that page shows the same steps for one child, in two groups that run side by side: **A. The child's care** and **B. Legal action**. Below them, **One record across every agency** shows the case by office and by the six phases of the tender (Form 7b), with how far this child is.

**Every child's page answers three questions:**

- **Who is working on this child now?** The cards at the top name each officer, the job and the time left. *Open as* changes to that officer and keeps the same child open.
- **What do I do?** The tab **What to do now** shows one green box with your job and its form. If it is not your turn, it says *Nothing for you to do now* and names your next job.
- **What else is mine?** Your other forms are below, each with the list of what has been added so far. You never see another officer's form.

| Phase | When | Who | What happens | Where in the demo |
|---|---|---|---|---|
| 1. Add the rescued child | At the rescue, also without a network | Labour Enforcement Officer | Name, age, photo, religion, GPS and ID if available. The record gets a Child ID when it is sent. A child already on record keeps the first Child ID | Phone app: **New rescue**, **Offline sync queue** |
| 2. Send the record to two offices | At once | The system | The record goes to the committee as *Provisional* and to the Labour Superintendent for enforcement. Nobody has to check it in between | **My work**: *Pending verification*; *Enforcement and FIR queue* |
| 3. Verify the record and decide the stay | Within 24 hours of the rescue | Child Welfare Committee | The child is produced. The committee checks and locks the record, decides where the child stays for now, adds remarks, and requests the investigation report | **What to do now**: *Request for SIR* |
| 4. Admit the child and give care | Day 1 to 2 after the placement | Child Care Institution | Admission, first health check, nutrition, attendance, individual care plan (ICP) | **My work**: *Admissions to record*; *Attendance and care note due* |
| 5. Investigate the family (SIR) | Within 15 days | Probation Officer, Child Welfare Officer or Social Worker (District Child Protection Unit login) | Family, school and community visits. A late report raises an alert for the District Magistrate | **My work**: *Investigation reports pending* |
| 6. FIR, court case and compensation | Ongoing, beside the care | Labour Superintendent, Labour Enforcement Officer, CID | FIR, prosecution, wages, compensation, relief fund | **What to do now**: *File the FIR*; *Recover compensation*; *Labour relief*; *Court case* |
| 7. Pass the final order and issue the card | Within 4 months of the first production | Child Welfare Committee | The committee reviews the report and passes the final order. The QR card is issued with it | **What to do now**: *Pass final order and issue card* |
| 8. Give school, health and welfare benefits | About month 1 to 4 | Education, Health, Social Welfare | Each recommended scheme is a task in its own department's queue, with proof | **Department work queue** |
| 9. Follow up to the age of 18 | Up to the age of 18 and beyond | Committee, institution, District Child Protection Unit | School, health, skills and visits. A child rescued again is flagged, and the cause must be recorded | **My work**: *Long-term tracking*; *Re-rescue alerts*; *Out of school* |

Good to know:

- Phases 4, 5 and 6 run side by side. A missing FIR never holds up the child's care.
- Until the committee verifies the record, the labour officer can add missing details and correct it. The committee does not edit: it writes remarks.
- The record is append-only. Once it is sent, a correction keeps the old value, the officer and the time under **Child's details**, *Changes to this record*.
- Bank account and IFSC are optional on registration. Rescue memo fill and the memo file are on the registration form.
- The committee's limits follow the Juvenile Justice Act, section 36. The administrator can make them shorter, not longer.
- The final order needs the investigation report first. A transfer to another committee does not.
- Visits are monthly for 6 months, then every 3 months. This schedule is for the department to confirm.
- A case can be closed only after follow-up has started.
- Alerts appear inside the portal and the phone app. SMS and email are planned for the final system.

**Child ID:** `BR-CLTS-GAYA-TEK-2026-00041` is state, system, district (Gaya), sub-district (Tekari), year and a number used only once in the state. The district headquarters block is written `SDR` (Sadar).

## 3. Who does what

All accounts use the password `demo123`. District officers see only their own district. The institution sees only the children placed with it.

| Person | Role | Username | Work on a child |
|---|---|---|---|
| Ramesh Kumar | Labour Enforcement Officer, Gaya | `leo.gaya` | Registers and sends, corrects until verified |
| Sunita Devi | Labour Superintendent, Gaya | `ls.gaya` | Files the FIR, recovers wages and compensation, gives labour relief |
| Anil Prasad | Child Welfare Committee, Gaya | `cwc.gaya` | Verifies with the child present, passes the final order with the card |
| Nirmala Sinha | Child Welfare Committee, Patna | `cwc.patna` | Receives transferred cases |
| Meera Singh | Child Care Institution, Gaya | `cci.gaya` | Records admission, attendance and care |
| Kavita Kumari | Education, Gaya | `edu.gaya` | School benefits |
| Imtiaz Khan | Health, Gaya | `health.gaya` | Health check and nutrition |
| Priya Bharti | Social Welfare, Gaya | `sw.gaya` | Social welfare benefits |
| Rajeev Ranjan | District Child Protection Unit, Gaya | `dcpu.gaya` | Files the investigation report, records visits, closes the case |
| Vikash Kumar | CID / Home Department | `cid.state` | Updates the prosecution |
| Suresh Prasad | Labour Commissioner | `lc.state` | Watches the state, sends recommendations |
| Arun Kumar | District Magistrate, Gaya | `dm.gaya` | View only |
| Anita Singh | State Child Protection Society (SCPS) | `scps.state` | View only |
| System Administrator | Administrator | `admin` | Accounts, lists, settings, activity log |

Other districts have invented officers marked **Sample**. They are listed under **Users**.

## 4. Main demo: one child from start to close

The child is **Rani Kumari**, `BR-CLTS-GAYA-TEK-2026-00041`. Open her once from **My work**. Then use **Open as** on the cards at the top of her page to change officer: she stays open, and the green box shows that officer's job. An officer who is not on the cards is in the **Demo** list; open Rani again by typing `00041` in **Find a child**. **My work** shows all records with the latest change on top, then the same children by type of work. The form to fill is on the **What to do now** tab.

| Step | Phase | Change to | Do this | Result |
|---|---|---|---|---|
| 1 | 1, 2 | Ramesh Kumar | Choose **Send record** | The committee and the Labour Superintendent both have the case |
| 2 | 6 | Sunita Devi | Rani is in *Enforcement and FIR queue*. Enter an FIR number and choose **Save FIR** | The FIR is on file while the committee works |
| 3 | 3 | Anil Prasad | Read the record. Under *Where does the child stay for now?* choose **Interim stay in a child care institution**, then *Children's Home, Gaya*. Add **Remarks** if needed. Choose **Request for SIR** | The record locks and the 15 days start |
| 4 | 4 | Meera Singh | Fill the health check and the care plan, then choose **Record admission**. Then write a care note and choose **Save care note** | The child is admitted |
| 5 | 5 | Rajeev Ranjan | Choose who investigated, fill all eight parts and choose **Save** | The report is with the committee |
| 6 | 7 | Anil Prasad | Read the report, write an **Inquiry note** and choose **Pass final order and issue card**. Then **Open card** and **Open the check page** | The card has a QR code that anyone can check; the name is masked for the public |
| 7 | 8 | Kavita Kumari | For each benefit: tick **Enrolled**, set **Benefit transfer** to *Credited*, tick **Benefit completed**. Choose **Save benefit** | Education is complete |
| 8 | 8 | Imtiaz Khan, then Priya Bharti | Do the same for their benefits | All three departments are complete |
| 9 | 6 | Sunita Devi | Set the status to *Paid to the child*, enter the amount, choose **Save compensation** | Compensation is complete |
| 10 | 9 | Rajeev Ranjan | Under **Follow-up visit**: choose who the child lives with and the schooling, write what you found, untick **Another visit is needed**, choose **Save visit** | The case is in long-term tracking |
| 11 | 9 | Rajeev Ranjan | Under **Close the case**: choose a reason, write a closing note, choose **Close case** | The case is closed |

**Finish on the Who does what tab.** It shows the nine steps and how far each one is. Open **Detailed record** at the bottom: it lists every officer, what they did and when. It also shows work that was never recorded. *Officer posted* means the record does not say who did the work. Each role sees only what it is allowed to see.

The other tabs are **Child's details** (the registration) and **Case file** (everything recorded, with the history).

## 5. Supervisor and administrator screens

| Sign in as | Open | What to show |
|---|---|---|
| Suresh Prasad (Labour Commissioner) | **Overview** | Urgent cases, the Bihar map, and cases waiting at each level. Choose **Gaya**, then **See all charts and trends** |
| Suresh Prasad | **Tracking dashboard** | The state on one screen. Choose a district or a period and the charts follow. **Table** lists all 38 districts |
| Suresh Prasad | **Reports** | **Look at these first** shows late jobs, jobs due in 7 days, children who need attention, and missing information. Open a tile, then choose an office or a status |
| Suresh Prasad | **Reports**, *District performance* | Which districts keep the time limits. *Work of each officer* shows who has late work |
| Suresh Prasad | **Reports** | **Tracking reports in one Excel file** gives one workbook for the review meeting, with a sheet for each report |
| Rajeev Ranjan (Child Protection Unit) | **Reports**, *Who must do what now* | It opens on the officer's own office. Set **Office** to all to see the others |
| Suresh Prasad | **Officers' work** | How many children wait for each officer, and districts with no officer |
| Vikash Kumar (CID) | **My work** | The prosecution tracker: open cases, stages, and cases by act |
| System Administrator | **Overview** | The child's journey in six steps, grouped from the nine phases, with the late cases at each step |
| System Administrator | **Cases** | Every case, the latest change first, with the officers who must act. The tiles on top show only the late ones, or any other time-limit group |
| System Administrator | **Users** | Add an account, switch one off, and see **What each role can do** |
| System Administrator | **Public notices** | Add or edit a notice, choose **Save public page**, then open `/notices` or `/contact` |
| System Administrator | **Settings** | Days allowed at each step, backup, and **Show the timeout warning** |
| System Administrator | **Activity log** | Who did what, when, and from the portal or the phone |

### Which report for which question

| Question | Report | Who can open it |
|---|---|---|
| What must be done now, and by whom? | Who must do what now | Every officer except CID |
| What is late? | Late work | Every officer except CID |
| What must be finished this week? | Due in the next 7 days | Every officer except CID |
| How far is each child? | Nine-step progress of each child | Labour offices, committee, Child Protection Unit, supervisors, administrator |
| Which children are at risk? | Children who need attention | Committee, Child Protection Unit, supervisors, administrator |
| Which records are not complete? | Missing information | Labour offices, committee, Child Protection Unit, District Magistrate, Labour Commissioner, administrator |
| Where does the legal work stand? | Legal work tracker | The same officers as Missing information, and CID |
| Which officer has too much or late work? | Work of each officer | Supervisors and administrator |
| Which district falls behind? | District performance | Supervisors and administrator |
| Which department has not given a benefit? | Benefits waiting with departments | Departments, Labour Superintendent, committee, Child Protection Unit, supervisors, administrator |
| Is there a free bed? | Beds and care in institutions | Institution, committee, Child Protection Unit, supervisors, administrator |
| Is the work growing? | Month by month | Labour Superintendent, committee, Child Protection Unit, supervisors, administrator |

Supervisors are the District Magistrate, the Labour Commissioner and the State Child Protection Society. Every report shows only the children the officer may see. The Child ID in a row opens the child.

## 6. Phone app

Open `/mobile/` after the demo address. On a phone, scan the QR code on the sign-in page.

**How it helps field officers**

- **No signal:** the officer records the rescue on the spot. The photo is stamped with the officer's name, the time and the GPS position. The record waits in the **Offline sync queue**, even if the app is closed.
- **Weak signal:** if sending stops halfway, the record stays in the queue and is sent again when the signal returns. Nothing is typed twice.
- **Signal is back:** waiting records are sent by themselves. The officer sees the new Child ID, and the committee and the superintendent have the record at once.
- **Every day:** the home screen shows late cases first, the **Cases** tab shows all records with the newest first, alerts arrive on the phone, and the committee, the superintendent, the institution and the protection unit can fill their forms on the phone.

In this demo the phone app and the portal share the data of one browser, so the link to the server is simulated.

**Rescue without a network**

1. As **Ramesh Kumar**, tap **Online** so that it shows **Offline**.
2. Open **New rescue** and fill in the child and the rescue.
3. Tap **Take photo** or **Sample photo**, then **Save on this phone**.
4. The record waits in the **Offline sync queue**, even if the browser is closed.
5. Tap **Offline** to go back online. The record is sent and gets a Child ID.
6. In the portal, change to **Anil Prasad**. The child is under *Pending verification*. Change to **Sunita Devi**: the child is also in the *Enforcement and FIR queue*.

**Portal and phone together**

1. Restore the records. Sign in to the portal as **Ramesh Kumar**.
2. In a second tab, open the phone app. Tap the round initial and pick **Anil Prasad** under **Switch officer**.
3. In the portal, send **Rani Kumari** with **Send record**.
4. The phone shows a new case. Open it, choose where the child stays and tap **Request for SIR**. The portal updates at once.

Choose the portal's officer first, then the phone's. Changing the portal's officer also changes the phone's.

## 7. Extra demos

| To show | Do this |
|---|---|
| **A new registration** | As Ramesh Kumar, choose **Register a child** and complete the four steps. The rescue date, time and referral date are already filled with the present day and time; change them only if needed. The date of birth has separate day, month and year lists. Under **IPC / BNS sections**, tap or type as many sections as apply. Choose **Register and send**. The case is *Provisional, with committee*. The case page shows both offices, and the child is on top of the list for the committee and for the superintendent |
| **Send back for correction** | After send, and before verification, as Anil Prasad open the child, write a reason under **Send back to the labour officer**, and send it back. As Ramesh Kumar the child is under *Sent back for correction*. Correct the record and send it again |
| **A correction after sending** | Before step 3, as Ramesh Kumar, choose **Edit details** under **Child's details**, change a field and save. Then open **Child's details**, *Changes to this record*: the old and the new value are both there |
| **The same child rescued again** | On the phone, as Ramesh Kumar, record *Manoj Paswan*, born 15/06/2013. He keeps the Child ID of 2016 and is marked **Re-rescue**. On the portal form, choose **Same child** when asked |
| **Why the first rehabilitation failed** | As Rajeev Ranjan, open *Manoj Paswan* under **Re-rescue alerts** and record the cause |
| **A late investigation report** | As Arun Kumar (District Magistrate), open the bell. *Savita Kumari* is past the 15 days |
| **A transfer to another district** | As Anil Prasad, open a case under *Ready for the final order* or *Waiting for the investigation report*. Write a note, choose **Transfer to another committee**, pick **Patna**, choose **Transfer this case**. Continue as Nirmala Sinha |
| **A recommendation** | As Suresh Prasad, open a case and use **Recommend**. The answer comes from Rajeev Ranjan or Sunita Devi |
| **The court case** | As Vikash Kumar, open a case, change the stage and choose **Save stage**. This also works after the case is closed |
| **Links to other records** | On **Child's details**, see **Linked to this child**: other rescues, middlemen, NGOs and the Mukhia. The labour officer, superintendent and CID can add or remove middlemen and NGOs until the case is closed |
| **A closed case** | Open Meera Kumari, `BR-CLTS-PATN-PHU-2026-00003`, as Suresh Prasad |

## 8. If something goes wrong

| Problem | What to do |
|---|---|
| Rani Kumari is already sent or closed | Choose **Restore records**. Your accounts and settings stay |
| Names or cases look old after an update | Choose **Restore records** once in that browser |
| You cannot find a child | The officer may be from another district, or the case was transferred |
| The order is refused | Read the red message. Usually the note, the institution or the investigation report is missing |
| **Benefit completed** cannot be ticked | Tick **Enrolled** first, then choose *Credited* or *No money in this benefit* |
| **Close the case** is not shown | Save a follow-up visit after the card is approved |
| You were signed out | This happens after 30 minutes without activity. Sign in again |
| A change is missing on another computer | The demo keeps its data in one browser. Use the same browser for the whole demo |

**Limits of this demo:** the one-time code is shown on screen, not sent by SMS. Dates are checked against each other and against today. Names of children and middlemen are fictional.
