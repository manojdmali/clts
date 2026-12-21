# CLTS demonstration script

Open the app, then follow these steps. On the sign-in page, every role is listed. Click a person to fill `demo123`, then enter the one-time password shown on screen (or choose **Fill demo code**). The role list at the top switches users without signing out or OTP. Use **Reset demo data** in the footer if you need the starting cases again. **Reset once after updating the app** so the new seed data (a closed case, prosecution and compensation stages) loads.

1. On the public page, the language is Hindi. Switch to English, then back to Hindi. The notices change language. Open **Technical architecture** from the footer to show the seven-layer design. Green dots mark what is working in this demo.
2. Sign in as **Demo Labour Commissioner** (`lc.state`). An OTP step appears first; a wrong code is refused. The home page is the Bihar command view, with pending cases at each level, the month-on-month chart and compensation recovery. Open **Gaya** from the district list.
3. Switch the demo role to **Ramesh Kumar** (Labour Extension Officer). Open **Rani Kumari**, `BR-CLTS-2026-00041`. Choose **Send to the committee**. The record locks.
4. Switch to **Sunita Devi** (Labour Superintendent). Open the same child. Choose **Verify record**, or type a reason and **Send back** to show the correction loop. In **Legal status**, move the prosecution stage to *Under investigation* and the compensation to *Notice issued to employer*.
5. Switch to **Anil Prasad** (Child Welfare Committee). Write a short inquiry note, keep placement as the child care institution, and pass the order.
6. Switch to **Kavita Kumari** (Education). Enrol the school scheme and save rehabilitation.
7. Switch back to **Anil Prasad**. Choose **Approve entitlement card**. Open the card, then **Open the check page**. The QR uses the same address.
8. Still as **Anil Prasad**, choose **Close this case**, pick a reason (for example *Reintegrated with family*), write a closing note and close. The path shows step 9, **Closed**, and the record locks.
9. Switch to **Demo CID Desk**. The home page is the **Prosecution tracker**: stage counts, cases by act and open prosecutions.
10. Switch to the Labour Commissioner. Open **Reports**, pick *Pending cases by level* or *Compensation recovery*, and choose **Download Excel** or **Print or save PDF**.
11. Use **Search** for `00041`. Open **Alerts** and **Audit log** (commissioner or administrator). The lines just created show the OTP sign-in, prosecution, compensation, close and export.
12. Switch to **System Administrator** and choose **Show the timeout warning**. After 30 minutes idle, this warning counts down 60 seconds and signs the officer out.

**Field app (Android app shown in a phone frame).** As **Ramesh Kumar**, open **Field app** in the menu:

1. Tap the **Online** pill so the phone goes **Offline**. A yellow banner confirms no network.
2. Open **Rescue**. Location falls back to a sample position if the browser does not share GPS. Tap **Take photo** (camera on a phone or tablet) or **Sample photo**; the picture is stamped with the officer, time and GPS. Fill the essentials and tap **Save on this phone**.
3. The record waits in **Outbox** (badge on the tab). It survives closing the browser.
4. Tap **Offline** to go back online. The Outbox sends by itself and shows the new Child ID.
5. Open **Cases** on the web: the record is a **Draft** marked "Captured in the field app", with the stamped photo. Finish the registration there.
6. As **Sunita Devi** or **Anil Prasad**, open the Field app → **Cases** → a case waiting for them, and **Verify record** or **Approve entitlement card** with one tap.

On a real phone, open the same address; the field app fills the screen.

Optional: as the labour extension officer, choose **Register a child** and **Fill from rescue memo**, then register.

A closed case is already in the seed data: **Meera Kumari**, `BR-CLTS-2026-00003` (Patna).

To print the card, open it and choose **Print or save PDF**.

## CLTS Field: the standalone mobile web app

The same field app also runs on its own at **`/mobile/`** (for example `http://127.0.0.1:5173/mobile/`). The sign-in page and the portal's Field app screen show this address with a QR code.

- **On a phone** it fills the screen and can be installed: browser menu → *Install app* / *Add to Home screen*. It then opens full screen with its own icon.
- **On a computer** it is shown at phone size, with the QR code beside it.
- **To open it on a phone on the same Wi-Fi**, start the demo with `npm run dev:mobile` and use the network address Vite prints (for example `http://192.168.1.20:5173/mobile/`).

**Shared data, separate sign-in.** The app uses the same cases, users, audit log and outbox as the portal (one store, the same seed JSON). It signs in on its own, so the phone and the portal can hold different officers at once. Changes made on either side appear on the other immediately, in any open tab.

**Try the end-to-end flow:**

1. Open `/mobile/` and sign in as **Sunita Devi** (tap her name, then **Fill demo code**). On the home screen, choose **Turn on notifications**.
2. In another tab, sign in to the portal as **Ramesh Kumar**, open **Rani Kumari** (`BR-CLTS-2026-00041`) and choose **Send to the committee**.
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

- **Registration** (Register child): time of rescue, whether the date of birth is known (otherwise the assessed age), education, marital status, caste name, father's and mother's names, and the permanent address (village, panchayat, PIN code, home district and home state, for inter-state cases).
- **Case page**:
  - **Labour department relief and compliance**, edited by LEO, LS or the Labour Commissioner: the ₹1,800/₹3,000 relief package, the ₹5,000 DCRWA deposit, the ₹20,000 employer fund, back wages under the Minimum Wages Act, IPC/BNS sections and other laws, and the **CM Relief Fund** (verification, demand, bank, transfer, FD number).
  - **Production before the committee and preliminary order**, edited by the CWC: who produced the child, the interim order, and registration on Track the Child.
  - **Social investigation report**, edited by the CWC or DCPU: eight parts (education, health, family, economy, reasons, status, habits, social).
  - **Type of final order**: the eight options of the earlier final-order screen.
- **Registers** (menu): middlemen and agents (the "Gunda Panji"), NGOs, and Mukhias. Middlemen link to the cases they are named in.
- **Reports**: twelve more, from the earlier MIS list: age-wise, category-wise, education-wise, within/outside the state, repeat rescues, delay in production and order, card generation time, CMRF transactions, labour department rehabilitation, collected wages, children sent to a CCI, and middlemen.
- **Dashboard**: **Cumulative statistics** (this month against last month, with the trend). For the Labour Commissioner, SCPS and the administrator, the **2017 baseline** (3,659 registered; 2,125 by LEO/LS; 473 by the committee; 1,524 cards) shown beside today's shares.
- **Migrated records**: three cases carry IDs from the earlier system (for example `BIH_GAYA_2016_102318`). **Manoj Paswan** (`BR-CLTS-2026-00116`) shows a repeat rescue of a child first rescued in 2016.

The seed fields are generated by `python scripts/enrich_seed.py` (safe to run again). Children's and middlemen's names are fictional.
