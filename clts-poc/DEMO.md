# CLTS demonstration script

Open the app, then follow these steps. On the sign-in page, every role is listed. Click a person to fill `demo123`, then enter the one-time password shown on screen (or choose **Fill demo code**). The role list at the top switches users without signing out or OTP. Use **Restore records** at the bottom of the menu if you need the starting cases again. **Reset once after updating the app** so the new seed data (a closed case, prosecution and compensation stages) loads. Each switch opens that person's own first screen, in every open portal tab. The sign-in page and the list at the top show only the 14 main accounts; the top list starts with the Gaya officers in the order they handle a child. The officers of the other districts are invented samples, marked **Sample** and listed only under **Users**, so that every case has a named officer. To see a post with nobody in it, switch an account off under **Users**. A build with `VITE_DEMO_MODE=off` has no sample officers.

1. On the public page, the language is Hindi. Switch to English, then back to Hindi. The notices change language. Open **Technical architecture** from the footer to show the seven-layer design. Green dots mark what is working in this demo.
2. Sign in as **Demo Labour Commissioner** (`lc.state`). An OTP step appears first; a wrong code is refused. The **Overview** shows four numbers, the cases that need action, the map and pending cases at each level. Choose **Gaya** in the district list. Choose **See all charts and trends** for the month-on-month chart and compensation recovery.
   - For the state picture on one screen, sign in as the **Labour Commissioner** or the **System Administrator** and open **Tracking dashboard**. Every number is counted from the children's records. Choose a district on the map, or a rescue period, and the charts follow. **Table** shows the same counts for all 38 districts; **Full screen** suits a meeting room display.
3. Switch the demo role to **Ramesh Kumar** (Labour Extension Officer). His home is **My work**: records sent back, ready to send and unfinished. Under *Ready to send*, open **Rani Kumari**, `BR-CLTS-2026-00041`. Choose **Send for verification**. The record locks.
4. Switch to **Sunita Devi** (Labour Superintendent). Open the same child. The page has three tabs: **Next step**, **Child's details** and **Case file**, under a five-phase bar. In **Next step**, choose **Verify record**, or **Send back** with a reason to show the correction loop. The main facts of the record are shown above the button. Under *You can also*, open **Legal** to move the prosecution stage to *Under investigation*, and **Compensation** to record *Notice issued to employer* with the amount and notice number.
5. Switch to **Anil Prasad** (Child Welfare Committee). The order form is on **Next step**, with the production record and the investigation report folded inside it. If the date of production is not recorded yet, fill it and choose **Save production details**. Write a short inquiry note, choose **Child care institution**, pick **Children's Home, Gaya** in the list, and pass the order. Only that institution's officer sees the child.
6. Switch to **Kavita Kumari** (Education). Tick **Enrolled** for the school scheme, add the sanction order number and choose **Save benefit**. The child stays on this officer's list until **Benefit completed** is ticked; that needs the money to be *Credited*, or *No money in this benefit*.
7. Switch back to **Anil Prasad**. Choose **Approve entitlement card**. Open the card, then **Open the check page**. The QR uses the same address.
8. Switch to **Rajeev Ranjan** (District Child Protection Unit), open the same child and record a **follow-up visit**: date, kind of contact, who the child lives with, what you found and the next visit date. Visits are added, never overwritten, and are listed under **Case file → Follow-up**. The first visit after the card starts the follow-up stage; a case cannot be closed before it. Then open **Close the case** under *You can also* (it moves to the top once every benefit is completed and no visit is due), pick a reason (for example *Reintegrated with family*), write a closing note and close. The five-phase bar is complete and the record locks. **Case file → History** lists each step.
9. Switch to **Demo CID Desk**. The home page is the **Prosecution tracker**: open prosecutions first, then stage counts and cases by act.
10. Switch to the Labour Commissioner. Open **Reports**, pick *Pending cases by level* or *Compensation recovery*, and choose **Download Excel** or **Print or save PDF**.
11. Type `00041` in the search box at the top; it opens **Cases** with that child. The bell shows only the alerts the signed-in officer can act on. Open **Activity log** (a link on the commissioner's **Reports** page, or the administrator's menu). The lines just created show the OTP sign-in, prosecution, compensation, close and export.
12. Switch to **System Administrator**. The **Overview** follows the child's journey in six steps, with the late cases at each step, then what needs attention, the alerts by reason, officers' work, accounts by role, recent activity and time limits. Every block opens its own screen. **Cases past their time limit** lists the longest delays with the department and officer who must act. The menu holds every main screen in three groups: work, insight and administration. **Cases** shows each child's time limit (SLA): the list is divided into **More than 30 days late**, **Late, up to 30 days**, **Due in 3 days or less**, **Follow-up visit due**, **Within time** and **Closed**, each under a softly coloured heading that folds and shows its first five cases, with **Show more** for the rest. Every case has its due date, department and officer's name. The counts at the top filter the list; **Alerts** is grouped the same way; search also finds a department or an officer; downloads carry the same columns. The days allowed at each step are set under **Settings**. **Officers' work** (also for the Labour Commissioner, the State Child Protection Society and the District Magistrate) lists what waits with each officer and the districts where children wait without one. The **app icon** beside an officer opens the phone app as that officer; the portal stays signed in as the administrator, and the switch is written to the activity log.
    - For now the system accepts any date: dates only have to be filled in. Put the date checks back before real use.
13. Open **Settings**. Change the days allowed at a step, download a backup, or choose **Show the timeout warning**. After the set minutes without activity (30 to start with), this warning counts down 60 seconds and signs the officer out.

**Field app (Android app shown in a phone frame).** As **Ramesh Kumar**, open **Field app** from the profile button at the top right:

1. Tap the **Online** pill so the phone goes **Offline**. A yellow banner confirms no network.
2. Open **Rescue**. Location falls back to a sample position if the browser does not share GPS. Tap **Take photo** (camera on a phone or tablet) or **Sample photo**; the picture is stamped with the officer, time and GPS. Fill the essentials and tap **Save on this phone**.
3. The record waits in **Outbox** (badge on the tab). It survives closing the browser.
4. Tap **Offline** to go back online. The Outbox sends by itself and shows the new Child ID.
5. Open **Cases** on the web: the record is a **Draft** marked "Captured in the field app", with the stamped photo. Finish the registration there.
6. As **Sunita Devi** or **Anil Prasad**, open the Field app → **Cases** → a case waiting for them, and **Verify record** or **Approve entitlement card** with one tap.

On a real phone, open the same address; the field app fills the screen.

Optional, transfer between committees: as **Anil Prasad** (Gaya), open a case that is *With committee*, write a note, choose **Transfer to another committee**, pick **Patna** and transfer. Switch to **Nirmala Sinha** (Patna committee), open the same case and pass the order there.

Optional, accounts: as **System Administrator**, open **Users → Add an account**. Fill in the name, role, district, username and phone. The temporary password is shown once. Sign in as that person: **Profile** asks them to choose their own password. **Switch off** signs an officer out at once, on the portal and the phone. **What each role can do** is a read-only tab.

Optional, institution: after step 5, switch to **Meera Singh** (Children's Home, Gaya). Only the children placed there are listed. Add a care note with education, health, counselling, behaviour and progress.

Optional, recommendation: as the **Labour Commissioner**, open any open case and use **You can also → Recommend** to write to the child protection unit or the Labour Superintendent. It comes first on that officer's **My work** until they answer. The **Recommendations** report lists all of them.

Optional, registration: as the labour extension officer, choose **Register a child** and **Fill from rescue memo**. **Sample** adds a portrait for the ID card. Go through the four steps (**Child**, **Rescue**, **Family**, **Legal and committee**), choose a photograph or a reason there is none, then **Register and send for verification**. Every step is saved as a draft.

Optional, repeat rescue: register **Manoj Pasvan**, date of birth 15/06/2013. The form asks whether he is already on record; choose **Same child** to link the two rescues.

A closed case is already in the seed data: **Meera Kumari**, `BR-CLTS-2026-00003` (Patna).

To print the card, open it and choose **Print or save PDF**.

## Trial with officers and Hindi review

The folder `Phase5_Trial` holds what is needed:

- `Task_Sheets.pdf`: a guide for the person running the trial, one task sheet per officer (Hindi and English) and a result sheet. Use one computer and one browser, because the demo keeps its data there.
- `Hindi_Review.xlsx`: every Hindi line beside its English, with a column for corrections. To put the corrections into the app, run `python scripts/hindi_review.py apply <file>` in `clts-poc`. To make a fresh file, use `export`.

## CLTS Field: the standalone mobile web app

The same field app also runs on its own at **`/mobile/`** (for example `http://127.0.0.1:5173/mobile/`). The sign-in page and the portal's Field app screen show this address with a QR code.

- **On a phone** it fills the screen and can be installed: browser menu → *Install app* / *Add to Home screen*. It then opens full screen with its own icon.
- **On a computer** it is shown at phone size, with the QR code beside it.
- **To change officer**, tap the round initial at the top right and pick a name under *Switch officer*. No new sign-in is needed in the demo. *Open the web portal* goes back to the portal with the officer who is signed in there.
- **Home** has *New rescue*, the open work and new alerts, records waiting to be sent, and *Do these first*: the late cases come first.
- **To open it on a phone on the same Wi-Fi**, start the demo with `npm run dev:mobile` and use the network address Vite prints (for example `http://192.168.1.20:5173/mobile/`).

**Shared data, linked sign-in.** The app uses the same cases, users, audit log and outbox as the portal (one store, the same seed JSON). When the officer is changed in the portal (the list at the top, or signing in), the phone app in the same browser changes to that officer too, and signing out of the portal signs out the phone app. Changing the officer on the phone, or opening it from the app icon under **Users**, does not change the portal, so the two can still hold different officers: choose the portal's officer first, then the phone's. Changes made on either side appear on the other immediately, in any open tab.

**Try the end-to-end flow:**

1. Sign in to the portal as **Ramesh Kumar**. In another tab, open `/mobile/`, tap the round initial and pick **Sunita Devi** under *Switch officer*. In the same panel, turn on notifications.
2. In the portal tab, open **Rani Kumari** (`BR-CLTS-2026-00041`) and choose **Send for verification**.
3. Back on the phone, a banner says **New case waiting for you**. If the phone tab was in the background, a system notification appears instead; tapping it brings the app forward.
4. Open the case on the phone and tap **Verify record**. The portal tab updates at once, and the audit log marks the step **Mobile app**.
5. Sign in on the phone as **Ramesh Kumar** to capture a rescue offline. A sample record is already waiting in the **Outbox** after **Reset demo data**. Going back online sends it, and a banner shows the new Child ID.

**Configuration (plug-and-play)** is in `src/data/mobile-app.json`:

- the roles that may use the app, and what each role sees;
- the demonstration accounts on the phone sign-in page;
- notification wording (English and Hindi), banner timing and vibration;
- sync behaviour and the sample outbox record;
- the storage keys and the public address of the app (`app.publicUrl`; or set `VITE_MOBILE_URL` at build time).

`npm run build` produces both pages: `dist/index.html` (portal) and `dist/mobile/` (app, manifest, service worker, icons). When hosting, serve `/mobile/` from `dist/mobile/index.html`.

## Fields and reports carried over from the earlier Bihar CLTS (cpmis.org)

Based on the Labour Commissioner's 2017 presentation of the earlier system. **Reset demo data once** so the cases load the new fields.

- **Registration** (Register a child), in four steps and a last check. A photograph (or the reason there is none), the home address, a phone number (or "The family has no phone"), and the date of referral to the committee are required. Time of rescue, education, caste name, marital status, parents' names, income, bank account and sections applied are under **More details**. The committee records the date of production, not the labour officer.
- **Case page** (forms under **Next step**, what is recorded under **Case file**; compensation from the employer is one record, kept by the Labour Superintendent):
  - **Labour department relief and compliance**, edited by LEO, LS or the Labour Commissioner: the ₹1,800/₹3,000 relief package, the ₹5,000 DCRWA deposit, back wages under the Minimum Wages Act, and the **CM Relief Fund** (verification, demand, bank, transfer, FD number).
  - **Production before the committee and preliminary order**, edited by the CWC: the date of production (needed before the order), who produced the child, the interim order, and registration on Track the Child.
  - **Sections applied and other laws**, entered at registration and updated under **Legal**.
  - **Social investigation report**, edited by the CWC or DCPU: eight parts (education, health, family, economy, reasons, status, habits, social).
  - **Type of final order**: the eight options of the earlier final-order screen.
- **Registers** (menu): middlemen and agents (the "Gunda Panji"), NGOs, and Mukhias. Middlemen link to the cases they are named in.
- **Reports**: twelve more, from the earlier MIS list: age-wise, category-wise, education-wise, within/outside the state, repeat rescues, delay in production and order, card generation time, CMRF transactions, labour department rehabilitation, collected wages, children sent to a CCI, and middlemen.
- **Dashboard**: **Cumulative statistics** (this month against last month, with the trend). For the Labour Commissioner, SCPS and the administrator, the **2017 baseline** (3,659 registered; 2,125 by LEO/LS; 473 by the committee; 1,524 cards) shown beside today's shares.
- **Migrated records**: three cases carry IDs from the earlier system (for example `BIH_GAYA_2016_102318`). **Manoj Paswan** (`BR-CLTS-2026-00116`) shows a repeat rescue of a child first rescued in 2016.

The seed fields are generated by `python scripts/enrich_seed.py` (safe to run again). Children's and middlemen's names are fictional.
