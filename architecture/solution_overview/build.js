// Builds CLTS_Technical_Solution_Overview.docx in the format of the CGPDTM
// "Technical Solution Overview - Detailed" reference document.
//
//   python figures.py      (renders ./figures/fig1..fig7.png)
//   node build.js          (writes ../../CLTS_Technical_Solution_Overview.docx)
//
// Clause references are written as "Clause 7.5" (no section sign).

const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType,
  AlignmentType, HeadingLevel, ImageRun, Header, Footer, PageNumber, PageOrientation, BorderStyle,
  LevelFormat, VerticalAlign,
} = require('docx');

const OUT = path.resolve(__dirname, '..', '..', 'CLTS_Technical_Solution_Overview.docx');
const FIG = (n) => fs.readFileSync(path.join(__dirname, 'figures', `fig${n}.png`));

const NAVY = '1F3864', BLUE = '2E75B6', GREY = '404040', CAPTION = '595959', LINE = 'B4C6E7', ALT = 'EEF3FA';
const PORTRAIT_W = 10206;

// ---------------------------------------------------------------- text helpers
// "**bold** plain" -> runs
function runs(text, extra = {}) {
  const out = [];
  text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith('**')) out.push(new TextRun({ text: part.slice(2, -2), bold: true, ...extra }));
    else out.push(new TextRun({ text: part, ...extra }));
  });
  return out;
}
const P = (text, keepNext = false) => new Paragraph({ children: runs(text), keepNext, spacing: { before: 0, after: 90, line: 260 } });
const B = (text) => new Paragraph({ children: runs(text), numbering: { reference: 'bullets', level: 0 }, spacing: { after: 70, line: 264 } });
const H1 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
const H2 = (text, pageBreakBefore = false) => new Paragraph({ text, heading: HeadingLevel.HEADING_2, pageBreakBefore });
const H3 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_3 });

function figure(n, wIn, hPx, wPx, caption) {
  const w = Math.round(wIn * 96);
  const h = Math.round(w * hPx / wPx);
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { after: 40 },
      children: [new ImageRun({ type: 'png', data: FIG(n), transformation: { width: w, height: h },
        altText: { title: caption, description: caption, name: `Figure ${n}` } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 },
      children: [new TextRun({ text: caption, italics: true, color: CAPTION, size: 16 })] }),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const borders = { top: border, bottom: border, left: border, right: border };
const margins = { top: 50, bottom: 50, left: 80, right: 80 };

function cell(text, width, { header = false, shade = false, bold = false } = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders, margins, verticalAlign: VerticalAlign.TOP,
    shading: header ? { fill: NAVY, type: ShadingType.CLEAR, color: 'auto' }
      : shade ? { fill: ALT, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    children: [new Paragraph({ spacing: { after: 0, line: 240 },
      children: runs(text, header ? { bold: true, color: 'FFFFFF', size: 15 } : { size: 15, bold: bold || undefined }) })],
  });
}

// widths are fractions of the portrait text width
function table(headers, rows, fractions, { firstBold = false } = {}) {
  const widths = fractions.map((f) => Math.round(f * PORTRAIT_W));
  widths[widths.length - 1] += PORTRAIT_W - widths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: PORTRAIT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => cell(h, widths[i], { header: true })) }),
      ...rows.map((r, ri) => new TableRow({ cantSplit: true,
        children: r.map((c, i) => cell(c, widths[i], { shade: ri % 2 === 1, bold: firstBold && i === 0 })) })),
    ],
  });
}
const gap = () => new Paragraph({ spacing: { after: 60 }, children: [] });

// ---------------------------------------------------------------- header / footer
const headerText = 'CLTS - Child Labour Tracking System - Technical Solution Overview';
const mkHeader = () => new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
  children: [new TextRun({ text: headerText, color: '7F7F7F', size: 15 })] })] });
const mkFooter = () => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
  new TextRun({ text: 'Draft for discussion  |  Page ', color: '7F7F7F', size: 15 }),
  new TextRun({ children: [PageNumber.CURRENT], color: '7F7F7F', size: 15 }),
  new TextRun({ text: ' of ', color: '7F7F7F', size: 15 }),
  new TextRun({ children: [PageNumber.TOTAL_PAGES], color: '7F7F7F', size: 15 }),
] })] });

const portrait = {
  page: { size: { width: 11906, height: 16838 }, margin: { top: 850, right: 850, bottom: 800, left: 850, header: 400, footer: 400 } },
};
const landscape = {
  page: { size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
    margin: { top: 720, right: 1000, bottom: 720, left: 1000, header: 360, footer: 360 } },
};
const section = (props, children) => ({ properties: props, headers: { default: mkHeader() }, footers: { default: mkFooter() }, children });

// ================================================================ CONTENT
const s1 = [
  new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Technical Solution Overview - Detailed Draft for Discussion', bold: true, color: BLUE, size: 20 })] }),
  new Paragraph({ spacing: { after: 80 }, border: { bottom: { style: BorderStyle.SINGLE, color: BLUE, size: 8, space: 4 } },
    children: [new TextRun({ text: 'Child Labour Tracking System (CLTS) for LRMWWD, Government of Bihar', bold: true, color: NAVY, size: 32 })] }),
  new Paragraph({ spacing: { before: 0, after: 140, line: 260 }, children: [
    ['Version', ' 1.0 draft  |  '], ['Date', ' 4 December 2026  |  '], ['Prepared by', ' Solution Architecture Team  |  '],
    ['For', ' Pre-Sales team and LRMWWD stakeholders'],
  ].flatMap(([k, v]) => [new TextRun({ text: k, bold: true, color: GREY, size: 17 }), new TextRun({ text: v, color: GREY, size: 17 })]) }),

  H1('1. Purpose and scope'),
  P('This document explains how we propose to build and run the Child Labour Tracking System (CLTS), layer by layer and component by component, with the reason behind each choice. It is written so that someone new to the bid can read it once, understand the solution, and explain it to colleagues or to the Department. **Section 3** is the heart of it: a simplified view, the architecture approach (how services are built and talk to each other), a detailed logical view, a deployment view, a worked example of one rescue travelling through the system, and the case lifecycle. **Section 4** maps every product to its layer and explains why it was chosen.'),
  P('The RFP (LRMWWD/CLTS Software/2026-27/04, read with Pre-bid Clarification-cum-Corrigendum-01) has two scopes, and it helps to keep them apart when explaining:'),
  B('**Build (new):** a statewide, workflow-driven case management system that follows every rescued child from **rescue and registration through CWC inquiry, rehabilitation, the entitlement card, monitoring and closure** - a responsive web portal, an Android app and a public portal, covering the 17 modules of RFP Clause 7.2 (RFP Clauses 4, 7.2, 7.5 and 7.9.5).'),
  B('**Host, connect and run:** hosting at BSDC 2.0 or a MeitY-empanelled cloud, **provisioned and paid for by the SI** together with the WAF, SIEM, EMS and backup tools; integrations with Aadhaar, SMS, e-mail, e-Shram and a payment gateway; migration of legacy data; a CERT-In empanelled security audit before Go-Live; and three years of operations and maintenance (RFP Clauses 7.7.4 to 7.7.8, as amended by Corrigendum-01).'),
  P('**Timeline:** Go-Live 20 weeks from the Letter of Intent (T+20), training complete by T+24, then 36 months of operations and maintenance (O&M) paid quarterly.'),
  P('**Users:** about 750 registered officials in 11 role groups - labour, child protection, police/CID, district administration and the departments that deliver benefits - plus citizens who verify an entitlement card.'),

  H1('2. What the solution must deliver and how we respond'),
  P('Each row pairs an RFP requirement with what it means in practice and how the design meets it. These are the points most likely to be asked about in any discussion. "C-01" means Corrigendum-01, which prevails where it differs from the RFP.', true),
  table(['RFP requirement (reference)', 'What it means in practice', 'How the design responds'], [
    ['End-to-end case lifecycle, rescue to entitlement card (Clauses 4, 7.5)', 'One record per child follows the child through every department; nothing is re-typed between offices', 'Workflow engine with configurable states; unique Child ID; record locks when forwarded; return-for-correction loop; closure state (Figure 6)'],
    ['Role-based access for 11 stakeholder groups (7.1)', 'Each officer sees only their role\'s screens and their own district or institution', 'Keycloak roles plus jurisdiction attributes inside a signed token, checked at the gateway and again in every service'],
    ['17 functional modules (7.2; indicative - the approved SRS is the baseline, C-01)', 'Registration, CWC, legal, rehabilitation, card, dashboards, MIS, workflow, alerts, documents, audit, admin', 'Grouped into five service areas behind one API gateway; additions after SRS through a Change Control Note'],
    ['Android app; iOS optional but priced (7.9.5; C-01)', 'Field officers work at brick kilns, dhabas and workshops with weak signal', 'Flutter app with an encrypted offline outbox, GPS-stamped photos and safe sync; the same codebase builds iOS'],
    ['Role-based dashboards with drill-down and KPIs (7.3)', 'Pending cases by level, prosecutions, compensation recovery, rehabilitation progress', 'Dashboard service on a separate reporting replica; State to district to block to case drill-down; district maps'],
    ['Integration with Aadhaar, SMS, e-mail, e-Shram, payment gateway (7.7.4, 9.1; C-01 line A-2)', 'Verify identity where available, send OTP and alerts, look up worker data, take payments', 'One adapter per system with time-outs and retries; further integrations priced at the Annexure II line A-2 unit rate'],
    ['Hosting with WAF, SIEM, EMS and backup at SI cost (C-01, amending 7.7.6)', 'The SI provisions and pays for the whole hosting stack', 'Full design and sizing for the primary site; DR site priced as an option; RPO / RTO fixed at SRS'],
    ['At least 99% availability; average response 4 s or less at peak (Clauses 12, 13)', 'At most about 7 hours of unplanned downtime a month; screens answer within 4 seconds', 'No single point of failure; caching; heavy reports on a replica and background workers; load test before UAT sign-off'],
    ['Security controls, CERT-In empanelled audit, VAPT (8.2, 7.7.6, 7.7.8; C-01)', 'Two-factor sign-in, one session per user, idle timeout, injection protection; Go-Live depends on the audit', 'Controls mapped one by one (Section 6); auditor booked at T+0; half-yearly VAPT during O&M'],
    ['Open source, no lock-in (7.7.3, 9.3; C-01)', 'Any open-source platform is acceptable; no Enterprise licence', 'All components open source; Annexure II line B (software subscription) quoted at zero'],
    ['Migration of legacy data (7.7.5)', 'Existing spreadsheet and database records must come across without loss', 'Templates, extraction, validation and reconciliation before load (Section 3.8)'],
  ], [0.28, 0.32, 0.40]),

  H1('3. Solution architecture'),
  H2('3.1 Architecture principles in plain words'),
  P('The RFP sets out its design expectations in Clauses 7.7.3, 8 and 9. Knowing them makes every later decision easy to explain, because each choice traces back to one of these.', true),
  table(['RFP principle', 'Plain meaning', 'How we apply it'], [
    ['Three-tier, with integration and security layers (Clause 9)', 'Screens, business logic and data are kept apart', 'React / Flutter screens, Python services, PostgreSQL and MinIO, with a gateway in front and an integration layer beside'],
    ['Open, scalable, open standards (7.7.3)', 'No lock-in to one vendor or cloud', 'Open-source products in containers; REST, OIDC and JSON interfaces; runs unchanged at BSDC or any MeitY cloud'],
    ['Scale up and scale out (8.1)', 'Grow by adding servers, not by redesigning', 'Stateless services add copies under load; database read replicas; storage adds nodes'],
    ['Configurable workflow (7.2)', 'Case steps, timers and escalation change with orders and rules', 'States, transitions and SLA timers stored as settings that authorised officers change, without a code release'],
    ['Single source of truth', 'Each fact about a child is owned in one place', 'Child identity lives only in the registration service; others refer to the Child ID'],
    ['Daily work kept apart from reporting', 'Reports must not slow down data entry', 'Dashboards and MIS read a replica; exports run as background jobs'],
    ['Privacy by design for minors (IT Act, DPDP Act, JJ Act)', 'Children\'s data is the most sensitive data in the system', 'Aadhaar masked or vaulted; field-level encryption; jurisdiction checks; every read logged'],
    ['Offline-first field work (7.9.5)', 'Rescues happen where there is no signal', 'The app saves locally, encrypted, and syncs without creating duplicates'],
    ['Bilingual (Clause 13, localisation)', 'Officials work in Hindi and English', 'Unicode data; Hindi and English on web, app, SMS and the card'],
    ['Defence in depth (8.2)', 'Several security layers, least privilege', 'Edge filtering, OTP login, roles, network zones, encryption, audit'],
    ['Observability and SLA evidence (12, 13)', 'See everything and prove the SLAs', 'Central metrics and logs feed the EMS, which calculates SLA and penalties'],
  ], [0.28, 0.30, 0.42], { firstBold: true }),

  H2('3.2 Simplified view - start here', true),
  P('When explaining to anyone for the first time, use this picture. Read it top to bottom: **who** uses the system, **how** they reach it, how traffic is **protected**, the **front door** and login, the **services** that do the work, **what** the system connects to, and **where** data is kept. The two side bars mean security and monitoring apply to every layer.'),
  ...figure(1, 6.04, 1270, 1750, 'Figure 1 - Simplified layered view'),
  P('A useful way to say it in one sentence: officers come in through the web portal or the Android app, pass one front door and one login, the right service does the work and records it, other officers are told through events and alerts, and everything is stored safely in India with backups - and a live copy at a DR site if the Department takes that option.'),

  H2('3.3 Architecture approach - how the system is built'),
  P('The architecture approach is the set of building rules we follow. In one line: **modular services behind one front door, each owning its own data, cooperating through APIs and events, with workflow kept configurable and reporting kept separate.** Figure 2 shows the rules on a few example services; the numbers match the table below.'),
  ...figure(2, 5.21, 1160, 1750, 'Figure 2 - Architecture approach shown on a few example services'),
  table(['#', 'Building rule (pattern)', 'What it means', 'Why we use it'], [
    ['1', 'Multiple channels, one back end', 'Web portal, Android app, public QR page and partner systems all use the same services', 'Rules written once; the same answer on every channel'],
    ['2', 'API gateway + single sign-on', 'Every request enters through one controlled door carrying a login token with role and jurisdiction', 'One place for security checks, rate limits and logging'],
    ['3', 'Services by business area', 'One service per module group (registration, workflow, CWC, legal, rehabilitation, card, notifications, documents, MIS ...), about 12 deployable services', 'A change to the card does not require re-testing registration; busy services scale on their own'],
    ['4', 'Each service owns its data', 'Each service has its own database schema, reached only through that service', 'Single source of truth; a schema change does not break other services'],
    ['5', 'Events for \'something happened\'', 'Services publish events (e.g. \'case forwarded\') on RabbitMQ and others react. The outbox pattern saves the event with the data, so none is lost', 'Alerts, SLA timers and dashboards react without the registration service knowing about them'],
    ['6', 'Configurable workflow; separate reporting; audit everywhere', 'The workflow engine holds states and timers; a read replica feeds dashboards; an append-only audit trail records every action', 'Officers change steps without code; reports never slow data entry; every action is traceable'],
  ], [0.04, 0.22, 0.40, 0.34]),
  H3('Why modular services and not one large application (monolith)?'),
  table(['Question', 'Monolith (one large application)', 'Modular services (our approach)'], [
    ['Releasing a change', 'Whole application re-tested and redeployed', 'Only the changed service is deployed, usually with no downtime'],
    ['Scaling for peak load', 'Whole application copied, wasting resources', 'Only busy services (e.g. dashboards, mobile sync) get more copies'],
    ['Failure impact', 'One fault can stop everything', 'Faults stay in one service: an SMS gateway outage does not stop registration'],
    ['Fit with RFP', 'Harder to scale out each tier (Clause 8.1)', 'Matches the three-tier, scalable design of Clauses 8.1 and 9'],
    ['Trade-off to manage', 'Simpler to start', 'More moving parts - kept to about 12 services, not dozens, because of the 750-user scale and 20-week timeline; handled with Kubernetes, central monitoring and automated releases'],
  ], [0.22, 0.34, 0.44], { firstBold: true }),
  gap(),
  P('Also: services are stateless (any copy can serve any request; sessions live in Redis); all settings are kept as code in Git, so staging, production and DR are identical; releases are rolling, with instant rollback.'),
];

// landscape: Figure 3
const s2 = [
  H2('3.4 Detailed logical architecture'),
  ...figure(3, 8.96, 1450, 2050, 'Figure 3 - Detailed logical architecture, mapped to the RFP modules (Clause 7.2) and the three-tier design (Clause 9)'),
];

const s3 = [
  H3('How to read Figure 3, layer by layer'),
  P('Figure 3 is Figure 1 with every component named, using the module names of RFP Clause 7.2 so evaluators can tick them off. The two side bars apply to every layer: **security** (Section 6) and **observability** - metrics and logs from all components, dashboards, alerts that open helpdesk tickets, and the SLA reports the RFP asks the EMS to produce.', true),
  table(['Layer', 'Components', 'What each does and why'], [
    ['Users', 'Field and verification, child protection, monitoring and admin, public', '**Field and verification:** Labour Enforcement Officers (LEO), Labour Superintendents (LS), CID / Police. **Child protection:** Child Welfare Committees (CWC), District Child Protection Units (DCPU), Child Care Institutions (CCI), departmental nodal officers. **Monitoring:** District Magistrates (DM), Labour Commissioner (LC), State Child Protection Society (SCPS), system administrator. **Public:** anyone verifying an entitlement card or reading the portal. Each group gets its own workspace and permissions (RFP Clause 7.1).'],
    ['Access channels', 'Web portal, Android app, iOS (option), public portal and CMS, QR verification', 'The web portal (React) is the main channel, responsive on desktop, laptop, tablet and phone, in Hindi and English. The Android app (Flutter) handles rescue registration offline, worklists, approvals and notifications; the same codebase builds iOS if the Department takes that option. The public portal carries notices, circulars, gallery and tenders through a CMS. The QR page confirms a card is genuine and shows only a masked identity.'],
    ['Edge security', 'Anti-DDoS, NGFW, WAF, TLS / PKI, load-balancer pair', 'Anti-DDoS and rate limits absorb floods. Zone firewalls allow only permitted traffic. The WAF (ModSecurity with OWASP rules) blocks web attacks such as SQL injection and cross-site scripting. TLS 1.3 with PKI certificates encrypts every connection. A load-balancer pair spreads traffic and removes a single point of failure.'],
    ['Service exposure', 'API gateway (NGINX ingress), IAM (Keycloak)', 'The gateway is the single front door: it checks the login token, routes to the right service, limits request rates and logs every call. Keycloak provides single sign-on, SMS OTP two-factor login, password rules, one active session per user per channel and idle time-out. Role and jurisdiction travel inside the token. Jan Parichay single sign-on can be added; DSC and biometric login are settled at SRS (C-01).'],
    ['Business services', 'Case core, welfare and rehabilitation, common, monitoring and admin', 'One service area per group of RFP modules. For example: the registration service checks mandatory fields, looks for duplicates and issues the unique Child ID; the CWC service records the inquiry, social investigation report and one of four placement outcomes; the rehabilitation service tracks scheme enrolment, sanction orders and DBT status; the card service produces the bilingual entitlement card with a QR code.'],
    ['RFP Clause 9 components', 'Exception Manager, Session & Transaction Manager, activity log', 'Named in the RFP and shown explicitly. The Exception Manager catches and records every error with a reference number shown to the user; the Session & Transaction Manager keeps sessions in Redis and wraps each business action in one database transaction; the activity log feeds the audit trail.'],
    ['Value-adds', 'OCR, scheme eligibility, duplicate detection, bilingual SMS', 'Explained in Section 3.9. Optional helpers; the officer always decides.'],
    ['Event backbone', 'RabbitMQ, outbox, Celery workers, Redis', 'When something important happens (e.g. \'case forwarded\'), the service records it and publishes an event; alerts, SLA timers and dashboards react. The outbox pattern guarantees no event is lost if a server fails. Celery workers produce card PDFs, bulk reports and SMS / e-mail in the background so screens stay fast.'],
    ['Integration', 'Base adapters; options at the A-2 rate', 'Each external system - Aadhaar through the State AUA/KUA, the SMS gateway with DLT templates, e-mail, e-Shram and the payment gateway - has its own adapter with time-outs and a circuit breaker, so a change or outage at their end touches only one component. PFMS, CCTNS, e-Courts, Mission Vatsalya and DigiLocker can be added at the Annexure II line A-2 unit rate.'],
    ['Data', 'PostgreSQL, PostGIS, read replica, MinIO, Redis, backups', 'PostgreSQL holds cases and transactions, with automatic failover. PostGIS adds district and block maps. A read replica serves dashboards and MIS. MinIO holds photos, rescue memos and orders, encrypted. Redis holds sessions and cache. Backups combine continuous WAL archiving with a daily full copy.'],
    ['Infrastructure', 'BSDC 2.0 or MeitY-empanelled cloud', 'Provisioned and paid for by the SI. Kubernetes runs the services; databases run on dedicated VMs; separate DMZ, application, data and management zones.'],
  ], [0.14, 0.22, 0.64], { firstBold: true }),
];

// landscape: Figure 4
const s4 = [
  H2('3.5 Deployment architecture (primary site and DR)'),
  ...figure(4, 8.96, 1450, 2050, 'Figure 4 - Where components run: network zones at the primary site and the optional DR site'),
];

const s5 = [
  H3('How to read Figure 4, zone by zone'),
  P('Figure 3 shows **what** the components are; Figure 4 shows **where** they run. The primary site is split into network zones, like rooms with locked doors between them; traffic can only move between zones through controlled points. This network segmentation is what RFP Clause 8.2 asks for when it separates the application server from the database and restricts the database prompt to the DBA.', true),
  table(['Zone', 'What runs there', 'Why it is arranged this way'], [
    ['Perimeter / DMZ', 'Anti-DDoS and firewall pair, load-balancer pair, WAF with TLS termination, cached public-portal ingress, egress proxy', 'The only zone that touches the Internet or SWAN. Officials and field apps arrive over HTTPS and sign in with OTP; the public portal is served from a cache so heavy public traffic never reaches case data. All calls to UIDAI, SMS, e-Shram and the payment gateway leave through one egress proxy with an allow-list.'],
    ['Application zone', 'Kubernetes cluster (3 worker nodes), background jobs, public portal, integration adapters', 'Kubernetes runs all stateless services, at least two copies each, and restarts or moves them automatically if a server fails. Background jobs run separately so a large report never slows a screen.'],
    ['Data zone', 'PostgreSQL primary + synchronous standby + read replica, PgBouncer, MinIO (4 nodes), Redis, backup repository', 'No route to or from the Internet. The synchronous standby means no data is lost if the primary database server fails; failover is automatic (Patroni).'],
    ['Management and security zone', 'Bastion with MFA, Wazuh SIEM, Prometheus / Grafana / Loki and EMS, CI/CD with Git and image registry, backup server', 'Tools that run and watch the system are separated from the system. Administrators reach servers only through the bastion, which logs every session; super-user actions go to the SIEM.'],
    ['DR site (priced option)', 'Scaled-down perimeter, warm application cluster (~50%), 100% data replicas, management copy', 'Kept up to date continuously. On a declared disaster the standby database is promoted, the cluster scales up and DNS switches users over. RPO and RTO are fixed at SRS (C-01).'],
    ['Non-production', 'Staging and UAT (~40% of production); development at SI premises', 'Separate data with masking; no production credentials. Corrigendum-01 asks for staging and UAT environments.'],
  ], [0.17, 0.33, 0.50], { firstBold: true }),

  H2('3.6 How a request flows - worked example', true),
  P('Walking through one real transaction is the best way to explain how the pieces fit. Figure 5 follows a Labour Enforcement Officer registering a child rescued from a brick kiln.'),
  ...figure(5, 6.25, 1130, 1750, 'Figure 5 - End-to-end flow of a rescue registration'),
  table(['Step', 'What happens', 'Component(s)'], [
    ['1', 'At the site the officer opens the Android app, records the rescue details, takes photos (stamped with GPS and time) and saves. With no signal, the record waits in an encrypted outbox on the phone', 'Android app (Flutter), encrypted local store'],
    ['2', 'When the signal returns the app syncs. The request passes the WAF; the gateway checks the login token with Keycloak and applies rate limits. Each record carries an idempotency key, so a retry never creates a second case', 'WAF, API gateway, Keycloak'],
    ['3', 'The registration service checks the mandatory fields of RFP Clause 7.5, looks for an existing child with the same name, date of birth, guardian and district, and issues a unique Child ID - or links a repeat rescue to the existing ID', 'Registration service, PostgreSQL'],
    ['4', 'Photos and the rescue memo are virus-scanned and stored encrypted, linked to the Child ID', 'Document service, MinIO'],
    ['5', 'The officer forwards the case to the Labour Superintendent. The record locks against editing, and the 24-hour clock for production before the CWC (counted from the rescue) is shown on the case', 'Workflow service'],
    ['6', 'The workflow service records a \'case forwarded\' event in the same database transaction (outbox), which is then published to the event bus', 'Outbox, RabbitMQ'],
    ['7', 'The LS and the CWC receive SMS and in-app alerts; if a timer runs out, the alert escalates to the District Magistrate', 'Notification service, SMS adapter'],
    ['8', 'The LS verifies the case, or returns it for correction with a reason; either way the action is logged', 'Workflow service, audit trail'],
    ['9', 'The CWC records the inquiry, social investigation report and placement order; rehabilitation and scheme enrolment begin', 'CWC service, rehabilitation service'],
    ['10', 'The reporting replica picks up the change; district and State dashboards and MIS reports show the new case and its status', 'Read replica, dashboard service'],
  ], [0.07, 0.65, 0.28]),
  gap(),
  P('Two other journeys are worth being able to describe: **a citizen verifying an entitlement card** (the QR code opens a public page that confirms the card is genuine and shows only a masked identity; it reads a cached copy and never touches the case database), and **an officer opening a case outside their jurisdiction** (the gateway and the service both check the district in the token and refuse; the attempt is logged and raised as an alert in the SIEM).'),

  H2('3.7 Case lifecycle and workflow rules', true),
  P('Figure 6 is the core workflow of RFP Clauses 4.2 and 7.5 to 7.6, with the gaps the RFP leaves open closed in our design: duplicate and repeat rescues, return for correction after the record lock, closure criteria and SLA escalation. Prosecution and compensation recovery run in parallel and never block the child\'s rehabilitation.'),
  ...figure(6, 6.04, 1300, 1750, 'Figure 6 - Case lifecycle with decisions, the parallel legal track and SLA escalation'),
  table(['State', 'Owner', 'Leaves the state when', 'SLA timer'], [
    ['Draft', 'LEO', 'Mandatory fields complete and the case is registered', '-'],
    ['Registered', 'LEO', 'Forwarded to the Labour Superintendent (record locks)', 'Production before CWC: 24 h from rescue'],
    ['Waiting for verification (locked)', 'LS', 'Verified, or returned for correction with a reason', 'Escalates to DM when overdue'],
    ['Ready for inquiry', 'CWC', 'Placement order passed (one of four outcomes)', 'Inquiry period (configured at SRS)'],
    ['Order passed', 'Nodal officers, DCPU', 'First scheme enrolment recorded', 'Scheme sanction: 30 days (configurable)'],
    ['Rehabilitation in progress', 'Nodal officers, DCPU', 'CWC approves the entitlement card', '-'],
    ['Card issued', 'CWC, DCPU', 'Follow-up begins', '-'],
    ['Being monitored', 'CCI, DCPU', 'Closure criteria met', 'Follow-ups at 3, 6, 12 and 24 months'],
    ['Closed', 'CWC or DCPU', 'Read-only; the legal track may continue', '-'],
  ], [0.25, 0.17, 0.34, 0.24], { firstBold: true }),
  gap(),
  P('**Lock point.** RFP Clause 7.5 locks the record when it is forwarded to the CWC, while the stakeholder matrix has the LEO forwarding to the LS first. We lock at the forward to the LS and keep the sequence configurable, to be confirmed at SRS. Every change after the lock goes through return-for-correction and is logged.'),

  H2('3.8 Existing data and systems'),
  P('CLTS is a new system, but it does not start from nothing. Three things already exist and need care:'),
  B('**Legacy records (RFP Clause 7.7.5):** rescue and rehabilitation data held today in spreadsheets and departmental databases. We provide migration templates, extraction programs and a validation step; records are cleaned, de-duplicated, loaded in a rehearsal on staging and reconciled count by count with the Department before the production load at Go-Live. Digitising paper records is outside the base scope (to confirm at SRS).'),
  B('**Government systems that already hold data about the same people:** Aadhaar, e-Shram, the SMS gateway and the State payment systems. CLTS does not copy these databases; it asks them through adapters when needed, stores only the result (for Aadhaar, a masked number or a vault reference) and keeps working if they are unavailable.'),
  B('**Master data:** districts, blocks, police stations, CWCs, CCIs, Acts and sections, schemes and departments are loaded once from the Department\'s lists and then maintained by the system administrator.'),
  P('Each external connection depends on API access from the owning department, and delays on their side are excluded from penalties (C-01). Access requests go out in week 1 so that integration testing is not held up.'),

  H2('3.9 Value-added capabilities explained'),
  P('Corrigendum-01 replaced the AI-based tie-breaker with Government / PSU experience, so these capabilities are offered as value-adds, not as evaluated requirements. All run inside the hosting environment with open-source tools, so no child\'s data leaves India and there are no per-use charges. Every output is a suggestion; the officer makes and records the decision.', true),
  table(['Capability', 'What the user sees', 'How it works (simply)'], [
    ['OCR of rescue documents', 'Fields of a scanned rescue memo, FIR or age certificate filled in, with unclear items flagged', 'Tesseract OCR with Hindi and English models reads the scan; extracted text is matched to form fields; the officer confirms each value'],
    ['Scheme eligibility suggestions', 'A list of schemes the child or family may qualify for, with the rule that matched', 'Each department\'s scheme criteria (age, category, district, family income) are kept as rules and run against the case; nodal officers confirm enrolment'],
    ['Duplicate and repeat-rescue detection', 'A warning that a similar child already exists, with the matching record', 'Name similarity (including Hindi-English spelling variants), date of birth, guardian and district are compared; the officer links the record or confirms a new child'],
    ['Bilingual notifications', 'SMS, e-mail and in-app alerts in Hindi or English, as the user prefers', 'DLT-registered templates in both languages'],
    ['District maps', 'Rescues, pending cases and rehabilitation progress by district and block', 'PostGIS queries on the reporting replica, drawn with Leaflet'],
  ], [0.22, 0.34, 0.44], { firstBold: true }),
  gap(),
  P('Rules and thresholds are kept as settings and reviewed with the Department at SRS and during O&M.'),

  H1('4. Preferred technology stack'),
  H2('4.1 How the products were chosen'),
  P('Every product was checked against the same six criteria, which is also the simplest way to defend a choice in discussion:'),
  B('**RFP fit** - meets the functional and non-functional requirement it is chosen for.'),
  B('**Open and portable** - open source, runs at BSDC 2.0 or on any MeitY-empanelled cloud (RFP Clause 7.7.3; C-01 accepts any open-source platform and rules out Enterprise licences).'),
  B('**Supportable for the whole contract** - mature and actively maintained, with security updates through the build and 36 months of O&M.'),
  B('**Data stays in India** - self-hosted inside the hosting environment; no SaaS processing abroad.'),
  B('**Fast to deliver** - the build window between SRS approval and beta is about five weeks, so products that give login, roles, forms, workflow, reports and audit out of the box are preferred.'),
  B('**Team skills and ecosystem** - widely used, easy to hire for, strong community.'),

  H2('4.2 Stack map', true),
  P('Figure 7 places each product in its layer, using the same layers as the architecture diagrams, so the two can be read side by side.'),
  ...figure(7, 6.15, 1150, 1750, 'Figure 7 - Technology stack map by layer'),

  H2('4.3 Each product, what it does and why'),
  table(['Area', 'Technology', 'What it does', 'Why this choice'], [
    ['Web', 'React + TypeScript, i18next, Leaflet', 'Builds the portal screens in Hindi and English, with maps', 'Very widely used; strong accessibility tooling'],
    ['Mobile', 'Flutter (Drift / SQLite, secure storage)', 'One codebase for Android and iOS; offline store', 'Android now; iOS option without a rewrite'],
    ['Business services', 'Python (FastAPI)', 'Business logic as small services with OpenAPI documentation', 'Fast to build; good OCR and data libraries'],
    ['Workflow and SLA', 'Workflow service on configuration tables', 'Runs case states, transitions, locks and timers', 'Officers change steps and timers through screens; small enough to own fully'],
    ['Background jobs', 'Celery workers', 'Card PDFs, bulk reports, SMS / e-mail, SLA checks', 'Screens stay fast'],
    ['Card and documents', 'WeasyPrint (PDF + QR); MinIO', 'Bilingual card PDF; encrypted document store', 'Open source; S3-compatible storage scales cheaply'],
    ['Containers', 'Kubernetes, Docker, Harbor, Helm', 'Runs, scales and heals services', 'Portable between BSDC and any MeitY cloud'],
    ['API gateway', 'NGINX ingress', 'Single front door: routing, rate limits, logging', 'Proven and light; enough for about 750 users'],
    ['Login', 'Keycloak', 'Single sign-on, SMS OTP two-factor, roles, sessions', 'Open standard (OIDC); mature'],
    ['Transactions', 'PostgreSQL 16 with Patroni, PgBouncer, PostGIS', 'Main database with automatic failover and maps', 'Proven, open source, strong high availability'],
    ['Messaging and cache', 'RabbitMQ; Redis', 'Events between services; sessions and cached reads', 'Reliable and simple at this volume'],
    ['Security', 'ModSecurity WAF, NGFW, Wazuh SIEM, bastion', 'Protection and real-time monitoring', 'Defence in depth; open-source WAF and SIEM are accepted by C-01'],
    ['Operations', 'Prometheus, Grafana, Loki, EMS; GitLab CI; pgBackRest', 'Monitoring, SLA reports, automated releases, backup', 'Full visibility; repeatable, auditable deployments'],
    ['Value-adds', 'Tesseract OCR', 'Reads scanned documents', 'Open source, with Hindi models'],
  ], [0.15, 0.27, 0.30, 0.28], { firstBold: true }),

  H2('4.4 Alternatives considered'),
  P('Expect to be asked \'why not X?\'. These are the common ones and the short answers.', true),
  table(['Area', 'Chosen', 'Alternatives considered', 'Why the chosen option'], [
    ['Platform', 'Purpose-built on open-source components', 'Odoo Community, low-code platforms', 'C-01 makes Odoo optional; a purpose-built case model fits the child lifecycle and needs no Enterprise licence. Odoo-compatible interfaces can be exposed if wanted'],
    ['Services language', 'Python (FastAPI)', 'Java (Spring Boot), Node.js (NestJS)', 'Fast development; best OCR and data libraries; NestJS remains a fallback'],
    ['Workflow', 'Own workflow service', 'Flowable, Camunda', 'The lifecycle is one main process with known states; an engine adds weight without adding value at this size, and Camunda\'s newer versions changed licensing'],
    ['API gateway', 'NGINX ingress', 'Kong, WSO2 API Manager', 'Enough for about 750 users and a handful of integrations; fewer moving parts'],
    ['Messaging', 'RabbitMQ', 'Apache Kafka', 'Simpler to operate and sufficient for this volume'],
    ['Mobile', 'Flutter', 'Native Android, React Native', 'One codebase for Android and iOS; good offline storage'],
    ['Documents', 'MinIO', 'Alfresco, files in the database', 'S3-compatible, encrypted, scales by adding nodes; keeps files out of the database'],
    ['Search', 'PostgreSQL full-text and trigram search', 'OpenSearch, Elasticsearch', 'Case volumes are modest, so one less system to run; OpenSearch can be added if volumes grow'],
    ['OCR', 'Tesseract (self-hosted)', 'Cloud OCR services', 'Data never leaves India; no per-page charges'],
  ], [0.14, 0.20, 0.22, 0.44], { firstBold: true }),

  H1('5. Hosting, availability and disaster recovery'),
  H2('5.1 Where it runs'),
  P('Corrigendum-01 amends RFP Clause 7.7.6: CLTS is hosted at **BSDC 2.0 or on a MeitY-empanelled cloud, provisioned and paid for by the SI**, and the WAF, SIEM, EMS and backup tools are part of that hosting (open source is acceptable). The design is containerised, so it runs unchanged on either. Development happens at SI premises; staging and UAT are separate environments.'),
  H2('5.2 Staying available'),
  P('The rule is simple: **nothing exists only once.** Every service runs at least two copies on different servers; the database has a synchronous standby that takes over automatically; document storage spreads data so that losing a disk or a server loses no data; load balancers and firewalls come in pairs. The targets are at least 99% availability a month and an average response of 4 seconds or less at peak (RFP Clause 12). Planned maintenance happens outside 7:30 AM to 11:30 PM, Monday to Saturday, with the Department\'s prior permission, using rolling updates so that most releases need no downtime.'),
  H2('5.3 Disaster recovery'),
  P('Backup and point-in-time recovery are in the base scope; a full DR site is priced as an option. RPO, RTO and utilisation thresholds are fixed at SRS (C-01).', true),
  table(['Component', 'How it is protected (base scope)', 'With the DR option'], [
    ['Databases (PostgreSQL)', 'Continuous WAL archiving plus a daily full backup; restore to any point in time', 'Asynchronous streaming replica at the DR site'],
    ['Documents (MinIO)', 'Erasure coding across 4 nodes; versioning; daily copy to the backup repository', 'Bucket replication to DR'],
    ['Applications', 'Same container images and settings kept in Git and the registry; redeployable in minutes', 'Warm cluster (~50%) at DR, scaled up on failover'],
    ['Keys and secrets', 'Encrypted backups held separately from data', 'Copy held at DR'],
    ['Backups', 'Off-site copy; test restore every month', 'Also held at DR'],
  ], [0.22, 0.44, 0.34], { firstBold: true }),
  gap(),
  P('If the DR option is taken, failover follows a written runbook: the disaster is declared, the standby database is promoted, the DR cluster is scaled up and tested, and DNS sends users to DR. DR drills are held once a year.'),
  H2('5.4 Environments and indicative capacity'),
  P('Capacity is planned from the RFP\'s numbers: about 750 registered users, roughly 150 working at the same time at peak (an assumption to confirm at SRS). Much of the computing goes into keeping two copies of everything, not into raw load.', true),
  table(['Environment', 'Indicative capacity (to be finalised)', 'Purpose'], [
    ['Production', 'Load balancer + WAF 2 x (4 vCPU, 8 GB); Kubernetes 3 x (8 vCPU, 32 GB); PostgreSQL primary + standby 2 x (8 vCPU, 32 GB, 1 TB SSD); read replica 1 x (8 vCPU, 32 GB, 1 TB SSD); MinIO 4 nodes, 2 TB usable to start; management zone 3 x (4 vCPU, 16 GB)', 'Live service'],
    ['Staging and UAT', 'About 40% of production', 'User acceptance and performance tests (load test against the 4-second target)'],
    ['Development', 'At SI premises', 'Building and unit testing, with masked data'],
    ['DR (option)', 'About 50% of production computing; 100% copy of all data', 'Business continuity'],
  ], [0.17, 0.58, 0.25], { firstBold: true }),
  gap(),
  P('Storage grows mainly with photos and scanned documents. MinIO adds nodes without downtime, and capacity is reviewed every quarter during O&M, since RFP Clause 7.7.6 asks the SI to keep CPU, SAN and server utilisation optimal.'),

  H1('6. Security and data protection'),
  table(['Layer', 'Controls', 'In plain words'], [
    ['Perimeter', 'Anti-DDoS, firewalls, WAF with OWASP rules, rate limiting', 'Bad traffic is stopped before it reaches the application'],
    ['Identity', 'Single sign-on, SMS OTP two-factor login for every user, password rules, lockout, one session per user per channel, 30-minute idle logout, roles plus jurisdiction', 'Only the right people get in, and only to their own district\'s or institution\'s cases'],
    ['Network', 'Separate zones, Kubernetes network policies, no Internet route to data, egress allow-list', 'Even if one part is breached, an attacker cannot move freely'],
    ['Data', 'AES-256 at rest, TLS 1.3 in transit, field-level encryption for child identity, POCSO / JJ legal details and health records, Aadhaar masked or vaulted, masked data outside production', 'A child\'s data is unreadable without the keys; the full Aadhaar number is never shown'],
    ['Application', 'Secure coding to the OWASP Top 10, code and dependency scanning, parameterised queries against SQL and HTML injection, virus scan of uploads, signed images', 'Weaknesses are caught before release (RFP Clause 7.7.6)'],
    ['Privileged access', 'Bastion with MFA; database prompt for the DBA only; super-user actions logged', 'Administrator actions are controlled and recorded (RFP Clause 8.2)'],
    ['Audit and monitoring', 'Append-only audit trail of who viewed or changed what and for how long; Wazuh SIEM with real-time alerts', 'Every action is traceable; misuse is detected fast'],
    ['Compliance', 'IT Act 2000, DPDP Act 2023, Aadhaar Act, JJ Act; CERT-In empanelled audit before Go-Live, yearly audit and half-yearly VAPT at SI cost; data stays in India and belongs to the Department', 'Legal obligations are met throughout the contract, not just at Go-Live'],
  ], [0.17, 0.50, 0.33], { firstBold: true }),

  H1('Annex - Key terms'),
  table(['Term', 'Meaning'], [
    ['API / API gateway', 'An API is how one system asks another for data or action; the gateway is the single controlled entry point for all APIs'],
    ['Modular service', 'An application component for one business area (e.g. registration), deployed and scaled on its own'],
    ['Container / Kubernetes', 'A container packages software with everything it needs; Kubernetes runs many containers, scales them and restarts failed ones'],
    ['Event / event bus', 'A message saying \'something happened\'; the bus (RabbitMQ) delivers it to every service that needs to know'],
    ['Outbox pattern', 'Saving the event in the same database transaction as the business data, so it is never lost'],
    ['Idempotency key', 'A unique tag on each record sent from the app, so a repeated send is recognised and not saved twice'],
    ['Read replica', 'A continuously updated copy of the database used for dashboards and reports'],
    ['RBAC / ABAC', 'Role-based access control (what a role may do) / attribute-based access control (which district or institution it may see)'],
    ['OTP / 2FA', 'One-time password sent by SMS / two-factor authentication: password plus OTP'],
    ['WAF / DDoS', 'Web application firewall that blocks web attacks / distributed denial-of-service flood attacks'],
    ['SIEM / EMS', 'Security information and event management (real-time security alerts) / enterprise management system that measures SLAs and calculates penalties'],
    ['DC / DR, active-passive', 'Primary site and disaster recovery site; only the primary serves users unless a disaster is declared'],
    ['RPO / RTO', 'Recovery point objective (maximum data loss) / recovery time objective (how fast service returns); both fixed at SRS'],
    ['VAPT', 'Vulnerability assessment and penetration testing, done half-yearly during O&M'],
    ['SRS', 'System requirements specification, approved at T+4 weeks; the baseline for scope'],
    ['AUA / KUA', 'Authentication / e-KYC user agency through which Aadhaar verification is done'],
    ['LEO, LS, CWC, DCPU, CCI', 'Labour Enforcement Officer, Labour Superintendent, Child Welfare Committee, District Child Protection Unit, Child Care Institution'],
    ['DM, LC, SCPS', 'District Magistrate, Labour Commissioner, State Child Protection Society'],
  ], [0.26, 0.74], { firstBold: true }),
];

const doc = new Document({
  creator: 'Solution Architecture Team',
  title: 'CLTS Technical Solution Overview',
  description: 'Technical Solution Overview for RFP LRMWWD/CLTS Software/2026-27/04',
  styles: {
    default: { document: { run: { font: 'Arial', size: 19 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 26, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 90 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 22, bold: true, color: BLUE }, paragraph: { spacing: { before: 180, after: 70 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 20, bold: true, color: NAVY }, paragraph: { spacing: { before: 140, after: 60 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '●', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 360, hanging: 240 } }, run: { size: 14, color: BLUE } } }] }] },
  sections: [section(portrait, s1), section(landscape, s2), section(portrait, s3), section(landscape, s4), section(portrait, s5)],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  // drop the ZIP folder entries: Word can refuse such a file when opened through cloud co-editing
  require('child_process').execFileSync('python', ['-c', `
import sys, zipfile, os
src = sys.argv[1]; tmp = src + '.tmp'
with zipfile.ZipFile(src) as zi, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as zo:
    for i in zi.infolist():
        if not i.filename.endswith('/'):
            zo.writestr(i, zi.read(i.filename))
os.replace(tmp, src)`, OUT]);
  console.log('written', OUT);
});
