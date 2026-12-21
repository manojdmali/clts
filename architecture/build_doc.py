"""Builds the CLTS technical architecture as three volumes (HTML + PDF).

    python build_doc.py            -> three PDFs (and HTML sources) in ../Architecture_PDFs

    Volume A  Software architecture and technology stack
    Volume B  Flow diagrams and process details
    Volume C  Deployment architecture and operations

Sources: RFP LRMWWD/CLTS Software/2026-27/04 (06.11.2026), Pre-bid Clarification-cum-Corrigendum-01
(18.11.2026) as summarised in Summary.pdf, and the v1.0 draft "CLTS Technical Architecture & Layered Diagram".
Clause references are written as "Clause 7.5" (no section sign).
"""
from html import escape
from pathlib import Path
import sys

import diagrams as d

HERE = Path(__file__).resolve().parent
OUT_DIR = HERE.parent / 'Architecture_PDFs'
VERSION = '2.1'
DATE = '04.12.2026'

VOLUMES = {
    'A': ('CLTS_Vol_A_Architecture_and_Tech_Stack', 'Volume A', 'Software Architecture and Technology Stack',
          'Layered software architecture, modules and services, integrations, security and the open-source technology stack'),
    'B': ('CLTS_Vol_B_Flow_Diagrams_and_Details', 'Volume B', 'Flow Diagrams and Process Details',
          'Case lifecycle flowchart, data flow diagram, offline sync and sign-in flows, roles, delivery plan and assumptions'),
    'C': ('CLTS_Vol_C_Deployment_Architecture', 'Volume C', 'Deployment Architecture and Operations',
          'Technical deployment diagram, network zones, indicative sizing, non-functional requirements, SLAs and operations'),
}

OK = '<span class="tag ok">BASE</span>'
OPT = '<span class="tag opt">OPTION</span>'
SRS = '<span class="tag srs">AT SRS</span>'

CSS = """
@page { size: A4; margin: 16mm 15mm 18mm 15mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: 'Segoe UI', 'Noto Sans', Arial, sans-serif; font-size: 9.6pt; line-height: 1.45; color: #0f172a; margin: 0; }
h1 { font-size: 22pt; line-height: 1.15; margin: 0 0 6pt; color: #10243f; }
h2 { font-size: 14pt; color: #10243f; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 2px solid #0a5a41; break-after: avoid; }
h3 { font-size: 11pt; color: #0a5a41; margin: 12pt 0 4pt; break-after: avoid; }
p { margin: 0 0 6pt; }
ul, ol { margin: 0 0 6pt 16pt; padding: 0; }
li { margin: 0 0 2pt; }
table { width: 100%; border-collapse: collapse; margin: 4pt 0 10pt; font-size: 8.6pt; break-inside: auto; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th { background: #10243f; color: #fff; text-align: left; padding: 4pt 5pt; font-weight: 600; }
td { border-bottom: 1px solid #cbd5e1; padding: 3.5pt 5pt; vertical-align: top; }
tbody tr:nth-child(even) td { background: #f8fafc; }
.page { break-before: page; }
.figure { margin: 0; break-inside: avoid; }
.figure svg { width: 100%; height: auto; max-height: 205mm; display: block; margin: 0 auto; }
figcaption { font-size: 8.8pt; color: #334155; margin-top: 4pt; text-align: center; }
.cover { height: 255mm; display: flex; flex-direction: column; }
.band { height: 7px; background: linear-gradient(90deg, #f97316, #ffffff, #15803d); margin-bottom: 14mm; }
.kicker { font-size: 10pt; font-weight: 700; letter-spacing: .08em; color: #0a5a41; text-transform: uppercase; }
.sub { font-size: 12pt; color: #334155; margin-bottom: 10mm; }
.meta td:first-child { width: 30%; font-weight: 600; color: #334155; }
.meta td { border-bottom: 1px solid #e2e8f0; background: none !important; }
.note { border-left: 4px solid #0a5a41; background: #f0fdf4; padding: 6pt 8pt; margin: 6pt 0 10pt; }
.toc { columns: 2; column-gap: 10mm; font-size: 9.6pt; margin: 0; padding-left: 14pt; }
.toc li { break-inside: avoid; }
.small { font-size: 8.4pt; color: #475569; }
.tag { display: inline-block; padding: 0 4pt; border-radius: 3pt; font-size: 7.8pt; font-weight: 700; }
.ok { background: #dcfce7; color: #166534; } .opt { background: #fef3c7; color: #92400e; } .srs { background: #e0f2fe; color: #075985; }
.vols td:first-child { width: 16%; font-weight: 700; }
"""


def table(header, rows, widths=None):
    cols = ''
    if widths:
        cols = '<colgroup>' + ''.join(f'<col style="width:{w}">' for w in widths) + '</colgroup>'
    head = ''.join(f'<th>{escape(h)}</th>' for h in header)
    body = ''.join('<tr>' + ''.join(f'<td>{c}</td>' for c in row) + '</tr>' for row in rows)
    return f'<table>{cols}<thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'


class Doc:
    """Collects one volume; numbers headings per volume and builds the contents list."""

    def __init__(self, vol):
        self.vol = vol
        self.parts = []
        self.toc = []
        self.n = 0
        self.sub = 0

    def h2(self, title, page=False):
        self.n += 1
        self.sub = 0
        self.toc.append(title)
        cls = ' class="page"' if page else ''
        self.parts.append(f'<h2{cls}>{self.n}. {escape(title)}</h2>')

    def h3(self, title, page=False):
        self.sub += 1
        cls = ' class="page"' if page else ''
        self.parts.append(f'<h3{cls}>{self.n}.{self.sub} {escape(title)}</h3>')

    def add(self, html):
        self.parts.append(html)

    def figure(self, fig_id, svg, caption):
        self.parts.append(f'<figure class="figure">{svg}<figcaption><b>Figure {fig_id}.</b> {caption}</figcaption></figure>')

    def html(self):
        file_stem, vol_label, title, subtitle = VOLUMES[self.vol]
        others = ''.join(
            f'<tr><td>{VOLUMES[k][1]}</td><td>{VOLUMES[k][2]}{" (this document)" if k == self.vol else ""}</td></tr>'
            for k in VOLUMES)
        toc = ''.join(f'<li>{escape(t)}</li>' for t in self.toc)
        cover = f"""
<section class="cover">
  <div class="band"></div>
  <div class="kicker">Technical proposal · Architecture {vol_label}</div>
  <h1>Child Labour Tracking System (CLTS)<br>{title}</h1>
  <div class="sub">{subtitle}</div>
  <table class="meta"><tbody>
    <tr><td>Client</td><td>Labour Resources &amp; Migrant Workers Welfare Department (LRMWWD), Government of Bihar</td></tr>
    <tr><td>Tender</td><td>LRMWWD/CLTS Software/2026-27/04 dated 06.11.2026, read with Pre-bid Clarification-cum-Corrigendum-01 dated 18.11.2026</td></tr>
    <tr><td>Document</td><td>{vol_label}: {title}, version {VERSION}</td></tr>
    <tr><td>Date</td><td>{DATE}</td></tr>
    <tr><td>Supersedes</td><td>v1.0 draft "CLTS Technical Architecture &amp; Layered Diagram"</td></tr>
    <tr><td>Prepared by</td><td>[Bidder name] · System Integrator</td></tr>
    <tr><td>Classification</td><td>Bid document · Confidential to the evaluation committee</td></tr>
  </tbody></table>
  <h3>Architecture volumes</h3>
  <table class="meta vols"><tbody>{others}</tbody></table>
  <h3>Contents</h3>
  <ol class="toc">{toc}</ol>
  <p class="small" style="margin-top:auto">"RFP Clause 7.5" means clause 7.5 of the RFP; "C-01" means Corrigendum-01. Where the two differ, Corrigendum-01 applies (RFP Clause 5.4.2).
  Items marked {OPT} are priced options; items marked {SRS} are settled at the SRS stage (T+3 to T+4 weeks).
  Figures are numbered by volume: A1 in Volume A, B1–B4 in Volume B, C1 in Volume C.</p>
</section>"""
        return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CLTS {vol_label}: {title} v{VERSION}</title>'
                f'<style>{CSS}</style></head><body>{cover}{"".join(self.parts)}'
                f'<p class="small" style="margin-top:10pt">End of {vol_label}.</p></body></html>')


# ======================================================================= Volume A
def volume_a():
    D = Doc('A')
    D.h2('Purpose, scope and sources', page=True)
    D.add("""
<p>This volume describes how the proposed Child Labour Tracking System (CLTS) is built: the layered software architecture, the services behind the
17 functional modules, integrations, security, and the open-source technology stack. Process flows are in Volume B; the production deployment is in Volume C.</p>
<p><b>The system in one sentence.</b> One statewide, workflow-driven case management system that follows every rescued child from
<b>Rescue → Registration → CWC inquiry → Rehabilitation → Entitlement Card → Monitoring → Closure</b>, used by about 750 officials of labour, child protection,
police/CID, district administration and benefit-delivering departments, on a responsive web portal and an Android app (RFP Clauses 4, 4.2 and 7.5).</p>
<h3>Scope covered by the architecture</h3>
<ul>
  <li>All 17 functional modules of RFP Clause 7.2, the public portal CMS, and the Android application (RFP Clause 7.9.5).</li>
  <li>Base-scope integrations: Aadhaar, SMS, email, e-Shram and payment gateway, with further integrations at the Annexure II line A-2 unit rate (C-01).</li>
  <li>Hosting at BSDC 2.0 or a MeitY-empanelled cloud, provisioned and paid for by the SI, including WAF, SIEM, EMS and backup tooling (C-01).</li>
  <li>Security controls of RFP Clause 8.2, the CERT-In empanelled pre-Go-Live audit and half-yearly VAPT (RFP Clauses 7.7.6, 7.7.8 and 13; C-01).</li>
  <li>Three years of O&amp;M with automated SLA reporting (RFP Clauses 7.9, 12 and 13).</li>
</ul>
<h3>Sources</h3>
<ul>
  <li>RFP LRMWWD/CLTS Software/2026-27/04 dated 06.11.2026 (80 pages).</li>
  <li>Pre-bid Clarification-cum-Corrigendum-01 dated 18.11.2026 (55 pages, 25 bidders' queries).</li>
  <li>v1.0 draft of the architecture document; the CLTS proof-of-concept built for the technical presentation.</li>
</ul>""")

    D.h2('Architecture principles')
    D.add(table(['Principle', 'What it means for CLTS', 'RFP basis'], [
        ['Three-tier, services-ready', 'Presentation, application and data tiers with separate integration and security layers. Business logic runs in stateless services that scale out on their own. Includes the RFP-named Exception Manager, Session &amp; Transaction Manager and activity-log module.', 'Clauses 9, 9.1'],
        ['Open source, no lock-in', 'Every component is subscription-free open source. Odoo is not required; Odoo-compatible schemas can be exposed if the Department wants them. No Enterprise licence anywhere in the stack.', 'Clauses 7.7.3, 9.3; C-01'],
        ['Workflow as configuration', 'Case states, transitions, SLA timers and escalation are data, not code, so changes found at SRS or in O&amp;M do not need a rebuild.', 'Clause 7.2 (Workflow engine)'],
        ['Privacy by design for minors', 'Aadhaar stored masked or in a reference vault, field-level encryption for child, legal and health data, need-to-know access by jurisdiction, and a log of every read of a child record.', 'IT Act, DPDP Act, Aadhaar Act, JJ Act (C-01)'],
        ['Offline-first field work', 'The Android app records rescues, photos and GPS with no network and sends them when the signal returns, without creating duplicates.', 'Clause 7.9.5; C-01 (SRS stage)'],
        ['Bilingual from day one', 'Unicode data and a Hindi + English interface on web and app, including notifications and the entitlement card.', 'Clause 13 (localisation); C-01'],
        ['No single point of failure', 'Redundant load balancers, application nodes, database standby and object storage; monitored against the 99% availability SLA.', 'Clauses 12, 13'],
        ['Everything audited', 'Append-only audit trail for sign-in, view, create, change, lock, export and admin actions, fed to the SIEM.', 'Clauses 8.2 (k–l), 9'],
    ], ['20%', '58%', '22%']))

    D.h2('Requirement-to-architecture traceability', page=True)
    D.add('<p>How each major RFP requirement is met, and where it is shown across the three volumes.</p>')
    D.add(table(['RFP clause', 'Requirement', 'Architecture response', 'See'], [
        ['4, 7.5', 'End-to-end lifecycle, rescue to entitlement card', 'Workflow engine with configurable states; record lock on forward; return-for-correction loop; closure state', 'Fig B1'],
        ['7.1', 'Role-based access for 11 stakeholder groups', 'Keycloak roles + jurisdiction attributes in signed tokens; RBAC + ABAC at the gateway and in services', 'Fig B4; Vol B roles'],
        ['7.2', '17 functional modules', 'One service per module group behind a single API gateway', 'Modules (this volume)'],
        ['7.3', 'Role-based, drill-down dashboards and KPIs', 'Dashboard service reading a reporting replica; PostGIS district maps; pending-by-level, prosecution and compensation KPIs', 'Modules; Fig C1'],
        ['7.5 (step 3)', 'Unique Child ID; mandatory field validation', 'ID service with collision-free sequence per year; de-duplication on name, DOB, guardian and district', 'Fig B1'],
        ['7.5 (step 6)', 'Record locked against unauthorised editing', 'Lock flag enforced in the service layer; changes only through return-for-correction, all logged', 'Fig B1'],
        ['7.7.4, 9.1', 'Integration with Aadhaar, SMS, email, e-Shram, payment gateway', 'Adapters with circuit breakers behind an egress proxy; asynchronous bus for retries', 'Integrations; Fig C1'],
        ['7.7.5', 'Data migration from legacy data', 'Migration templates, extraction programs and a validation step before load', 'Vol B delivery plan'],
        ['7.7.6, 7.7.8', 'Security audit; VAPT; reports in PDF and Excel', 'CERT-In audit window T+12 to T+15; half-yearly VAPT in O&amp;M; report workers export PDF and Excel', 'Security; Vol B delivery plan'],
        ['7.9.5', 'Mobile app with role-based access, notifications, image capture', 'Flutter Android app (iOS priced as an option) with offline outbox, stamped photos and push notifications', 'Fig B3'],
        ['8.1', 'Scale-up and scale-out at web, app and DB tiers', 'Kubernetes horizontal scaling; read replicas; connection pooling', 'Fig C1; Vol C'],
        ['8.2', 'Security controls (2FA, WAF, PKI, SIEM, one session, idle timeout, injection protection)', 'Mapped control by control', 'Security; Fig B4'],
        ['9', 'Three-tier; Exception Manager; Session &amp; Transaction Manager; activity log', 'Named services in Layer 4; sessions in Redis; activity log feeds the audit trail', 'Fig A1'],
        ['12, 13', '99% availability, 4 s response, SLA reporting system', 'HA design; Prometheus metrics into the EMS, which calculates SLA and penalties', 'Vol C'],
        ['C-01', 'Hosting, WAF, SIEM, EMS and backup at SI cost', 'Full primary-site design and sizing; DR site priced as an option', 'Fig C1; Vol C'],
    ], ['12%', '26%', '46%', '16%']))

    D.h2('Software architecture', page=True)
    D.add('<p>Figure A1 shows the logical architecture in seven layers. Requests flow from the user channels down through security, identity and application services to the data layer; every layer writes to the shared audit trail and is monitored for the SLAs. Components marked with a green dot already work in the CLTS proof-of-concept that will be shown at the technical presentation.</p>')
    D.figure('A1', d.software_architecture(), 'CLTS software architecture: seven layers and cross-cutting concerns.')
    D.h3('Layer by layer', page=True)
    D.add(table(['Layer', 'Responsibility', 'Key components'], [
        ['L1 Presentation', 'All screens for officials, field officers and citizens. Responsive on desktop, laptop, tablet and phone; major browsers (RFP Clause 7.7.3).', 'React + TypeScript SPA, public portal and CMS, QR verification page; Flutter Android app with encrypted local store and background sync; iOS build priced as an option.'],
        ['L2 Perimeter', 'Stop attacks before they reach the application; spread load.', 'Anti-DDoS and rate limiting; ModSecurity WAF with OWASP Core Rule Set; NGINX/HAProxy active-passive pair; TLS 1.3 with PKI certificates.'],
        ['L3 Identity', 'Who the user is and what they may touch.', 'Keycloak (OIDC); SMS OTP two-factor sign-in; short-lived JWTs carrying role and jurisdiction; RBAC + ABAC; one session per user per channel; idle timeout. Jan Parichay SSO adapter optional; DSC/biometric settled at SRS.'],
        ['L4 Application', 'Business rules for every module, stateless so any node can serve any request.', 'Python FastAPI (or NestJS) services for registration, workflow, CWC, legal, rehabilitation, card, MIS, notifications, documents, users, masters and CMS; Exception Manager; Session &amp; Transaction Manager; activity-log module; OCR and scheme-eligibility engine as value-adds.'],
        ['L5 Integration', 'Talk to other government systems safely and retry on failure.', 'Adapters with circuit breakers and time-outs; RabbitMQ / Redis Streams for asynchronous work (bulk reports, card PDFs, SMS/email, SLA alerts); egress proxy with allow-list.'],
        ['L6 Data', 'Keep data safe, consistent and fast to query.', 'PostgreSQL 16 primary, synchronous standby and read replica; PgBouncer; PostGIS; MinIO object store with AES-256; Redis for sessions and cache; partitioning by year and district.'],
        ['L7 Hosting and SecOps', 'Run, watch and recover the system (detailed in Volume C).', 'BSDC 2.0 or MeitY-empanelled cloud; Docker + Kubernetes; separate web, app and database zones; Wazuh SIEM; Prometheus + Grafana feeding the EMS; backup and DR; staging and UAT; CI/CD with Git.'],
    ], ['16%', '34%', '50%']))

    D.h2('Functional modules and services')
    D.add('<p>The 17 modules of RFP Clause 7.2 are "indicative and not exhaustive"; the approved SRS is the baseline and later additions go through a Change Control Note (C-01). Each module maps to a service in Layer 4.</p>')
    D.add(table(['#', 'RFP module', 'Service and main capabilities', 'Main users'], [
        ['1', 'User management &amp; RBAC', 'Identity service + Keycloak: users, roles, jurisdictions, access lifecycle from registration to deregistration (RFP Clause 8.2 d)', 'Admin'],
        ['2', 'Child registration', 'Registration service: Clause 7.5 fields, photo, Aadhaar optional and masked, de-duplication, unique Child ID', 'LEO'],
        ['3', 'After-rescue data', 'Registration service: CWC referral, referral date, CWC district, production details, mandatory-field checks', 'LEO, LS'],
        ['4', 'Act details &amp; legal proceedings', 'Legal service: Acts and sections, FIR, rescue memo, compensation notice, prosecution stages, compensation recovery', 'LEO, LS, CID'],
        ['5', 'CWC case management', 'CWC service: inquiry, SIR, four placement outcomes, order templates, entitlement-card approval', 'CWC'],
        ['6', 'Entitlement card', 'Card service: bilingual card, QR code verifiable on a public page with masked identity, PDF for print', 'CWC, citizens'],
        ['7', 'Additional child profile', 'Profile service: education, health, counselling and behaviour logs from CCI and DCPU', 'CCI, DCPU'],
        ['8', 'Rehabilitation &amp; convergence', 'Rehabilitation service: scheme catalogue per department, enrolment, sanction orders, DBT status, DCPU monitoring', 'Nodal officers, DCPU'],
        ['9', 'Dashboard &amp; analytics', 'Dashboard service on the reporting replica: KPIs of RFP Clause 7.3, state → district → block → case drill-down, maps', 'DM, LC, SCPS'],
        ['10', 'Advanced search &amp; MIS', 'Search and report service: multi-parameter search, standard and custom reports, daily/weekly/monthly exports to PDF and Excel', 'All'],
        ['11', 'User profile', 'Identity service: self-service profile, password and OTP settings, posting history', 'All'],
        ['12', 'Workflow &amp; lifecycle engine', 'Workflow service: configurable states and transitions, record lock, return for correction, closure, SLA timers', 'All'],
        ['13', 'Notifications &amp; alerts', 'Notification service: SMS (DLT templates), email, push and in-app alerts; SLA escalation LS → DM → LC', 'All'],
        ['14', 'Document management', 'Document service on MinIO: upload, image capture, versions, virus scan, access control, encryption', 'All'],
        ['15', 'Master data', 'Masters service: districts, blocks, police stations, CWCs, CCIs, Acts and sections, schemes, departments', 'Admin'],
        ['16', 'Audit trail &amp; activity log', 'Audit service: append-only log of who accessed what and for how long, all security events, SIEM feed', 'Admin, LC'],
        ['17', 'System administration', 'Admin console: configuration, security settings, session rules, backup and recovery status', 'Admin'],
        ['+', 'Public portal CMS (scope at SRS)', "CMS service: notifications and circulars, notices, gallery, what's new, tenders, contact; subscriber email alerts", 'Admin, citizens'],
        ['+', 'Mobile application', 'Flutter Android app over the same APIs: registration, case tracking, approvals, dashboards, notifications, image capture', 'Field roles'],
    ], ['4%', '22%', '58%', '16%']))

    D.h2('Integration architecture', page=True)
    D.add("<p>Corrigendum-01 places all base-scope integrations under Annexure II line A-2, whose unit cost is also the price of each additional integration. The exhaustive list is settled at SRS. We propose the five integrations below as base scope; each depends on API access from the owning department, and third-party delays are excluded from penalties (C-01 p.24).</p>")
    D.add(table(['System', 'Purpose', 'Pattern', 'Scope'], [
        ['Aadhaar (UIDAI)', 'Verification of the child or guardian where available; most rescued children may not have Aadhaar', 'Through the State AUA/KUA; result stored as masked number or vault reference', OK + ' ' + SRS + ' mode'],
        ['SMS gateway', 'OTP for sign-in; alerts and escalations', 'DLT-registered templates; queued with retry; usage charges on SI', OK],
        ['Email (SMTP)', 'Notifications; CMS subscriber alerts', 'Queued with retry', OK],
        ['e-Shram', 'Family and worker lookup; employer details', 'Read-only API adapter with circuit breaker', OK + ' ' + SRS],
        ['Payment gateway', 'Compensation or penalty deposits (purpose to confirm)', 'Hosted payment page; webhook to the legal service', OK + ' ' + SRS],
        ['PFMS / bank', 'DBT status, account validation', 'Adapter at the A-2 unit rate', OPT],
        ['CCTNS, e-Courts', 'FIR and case-status lookup', 'Adapter at the A-2 unit rate', OPT],
        ['Mission Vatsalya, DigiLocker', 'Child-protection data exchange; issuing the card to DigiLocker', 'Adapter at the A-2 unit rate', OPT],
    ], ['17%', '35%', '33%', '15%']))
    D.add("<p class=\"small\">Every adapter has time-outs, a circuit breaker and a dead-letter queue, and every call is logged. Failures surface on the admin dashboard and never block the user's screen.</p>")

    D.h2('Security and data protection')
    D.add(table(['RFP Clause 8.2 control', 'How it is met'], [
        ['Identification, authentication, access control, identity management (a–c)', 'Keycloak with RBAC + ABAC; access lifecycle from registration to deregistration; quarterly access review report'],
        ['ISO 27001, OWASP Top 10 (d–e)', 'Secure coding standard, SAST/DAST in CI, dependency scanning, OWASP ASVS checklist per release'],
        ['Firewalls, IPS, SSL; encrypted authentication', 'Zone firewalls, WAF with OWASP CRS, TLS 1.3 everywhere, PKI certificates'],
        ['Two-factor authentication (OTP or soft token)', 'SMS OTP at every sign-in; soft-token (TOTP) option; DSC and biometric settled at SRS'],
        ['OS hardening; free of OWASP/SANS/CERT-In vulnerabilities', 'CIS-benchmark images, monthly patching, internal VAPT before the CERT-In audit'],
        ['Event logging of who accessed what and for how long', 'Append-only audit trail including read access to child records and session duration'],
        ['No copying to external media; PKI for network data; document protection', 'Downloads controlled by role and logged; documents encrypted (AES-256) with signed URLs'],
        ['One session per user / process; idle timeout', 'One active session per user per channel (web, app); 30-minute idle timeout with warning'],
        ['DBA-only database prompt; super-user logging; app server segregated', 'Bastion host with MFA; separate data zone; super-user actions logged to the SIEM'],
        ['SIEM for real-time alert analysis', 'Wazuh SIEM with correlation rules for failed sign-ins, privilege use and data export spikes'],
        ['HTML/SQL injection protection, stored procedures (Clause 7.7.6)', 'Parameterised queries and ORM, output encoding, WAF rules, input validation on every API'],
    ], ['40%', '60%']))
    D.h3("Protecting children's data")
    D.add('<ul><li><b>Aadhaar:</b> optional; stored masked (last four digits) or as a reference into a separate vault; never printed in full.</li>'
          '<li><b>Field-level encryption</b> for child identity, POCSO/JJ legal details and health records; keys held outside the database.</li>'
          '<li><b>Need-to-know:</b> jurisdiction checks on every request; the public card page shows a masked identity only.</li>'
          '<li><b>Retention and archival</b> rules per record type, agreed at SRS (RFP Clause 13 security review); the Department owns all data (C-01).</li>'
          '<li><b>Audit:</b> pre-Go-Live audit by a CERT-In empanelled agency (Go-Live depends on it), yearly audit and half-yearly VAPT in O&amp;M, all at SI cost (C-01).</li></ul>')

    D.h2('Technology stack', page=True)
    D.add('<p>All components are open source and subscription-free, so Annexure II line B (software subscription) can be quoted at zero. Licences are listed so the Department can confirm there is no lock-in.</p>')
    D.add(table(['Tier', 'Technology', 'Licence', 'Why it fits'], [
        ['Web frontend', 'React, TypeScript, Tailwind CSS, Leaflet, i18next', 'MIT / BSD', 'Responsive, bilingual, accessible; GIS maps'],
        ['Mobile app', 'Flutter (Dart), Drift/SQLite, flutter_secure_storage, Geolocator', 'BSD / MIT', 'One codebase for Android and iOS; offline store; GPS'],
        ['Backend API', 'Python FastAPI (or NestJS), Celery / BullMQ', 'MIT', 'Async, high concurrency, OpenAPI documentation, OCR libraries'],
        ['Identity', 'Keycloak (OIDC), optional Jan Parichay adapter', 'Apache 2.0', 'OTP two-factor, sessions, roles and attributes'],
        ['Database', 'PostgreSQL 16, PostGIS, PgBouncer', 'PostgreSQL / GPL', 'Proven, replication, spatial queries'],
        ['Cache and messaging', 'Redis, RabbitMQ', 'BSD / MPL 2.0', 'Sessions, cache, reliable queues'],
        ['Document store', 'MinIO', 'AGPL v3', 'S3-compatible, encryption, erasure coding'],
        ['Edge and security', 'NGINX / HAProxy, ModSecurity + OWASP CRS', 'BSD / Apache 2.0', 'Load balancing, WAF'],
        ['Operations', 'Docker, Kubernetes, Prometheus, Grafana, Wazuh', 'Apache 2.0 / AGPL / GPL', 'Orchestration, monitoring, SIEM, SLA data'],
        ['Delivery', 'Git, CI/CD pipeline, container image scanning', 'Open source', 'Source and version control (RFP Clause 13 acceptance)'],
    ], ['15%', '38%', '17%', '30%']))
    D.h3('Stack mapped to the RFP')
    D.add(table(['RFP expectation', 'Met by'], [
        ['Open, scalable, open standards, no lock-in (Clause 7.7.3; C-01: any open-source platform, no Enterprise licence)', 'All components open source; REST, OIDC and JSON interfaces; containerised, portable between BSDC and any MeitY-empanelled cloud'],
        ['Three-tier with integration and security layers (Clause 9)', 'React / Flutter → FastAPI services → PostgreSQL + MinIO, with NGINX/WAF in front and the integration bus beside'],
        ['Browser-based on desktop, laptop, tablet and mobile (Clause 7.7.3)', 'Responsive React SPA; Flutter app for field work'],
        ['Android app; iOS optional but priced (Clause 7.9.5; C-01)', 'Single Flutter codebase builds both'],
        ['SIEM, EMS, backup as part of hosting (C-01)', 'Wazuh, Prometheus + Grafana + EMS, PostgreSQL WAL archiving and MinIO replication'],
    ], ['48%', '52%']))

    D.h2('Changes from v1.0')
    D.add('<p>v1.0 was written before Corrigendum-01 was read in full. These points were corrected across the three volumes:</p>')
    D.add(table(['Topic', 'v1.0 said', 'v2.1 says (basis)'], [
        ['Diagrams', 'Layered diagram page was blank', 'Six drawn figures across three volumes: software architecture (A1), lifecycle flowchart, data flow, offline sequence, sign-in flow (B1–B4), deployment (C1)'],
        ['Hosting', 'BSDC 2.0, as if provided by the State', 'BSDC 2.0 or MeitY-empanelled cloud, provisioned and paid for by the SI, incl. WAF/SIEM/EMS/backup (C-01)'],
        ['Users', '750+ concurrent users', '~750 registered users; sized for ~150 concurrent, scalable (C-01 p.7, p.8, p.52)'],
        ['Mobile', 'Flutter for Android and iOS', 'Android mandatory; iOS optional but priced; same Flutter codebase (C-01)'],
        ['Two-factor', 'Mandatory 2FA via SMS OTP, DSC or biometric', 'SMS OTP (or soft token) is base; DSC, biometric and endpoint DLP settled at SRS (C-01)'],
        ['Roles', 'Diagram listed 8 roles', 'All 11 roles, including SCPS, nodal officers and system administrator (RFP Clause 7.1)'],
        ['Integrations', 'Aadhaar e-KYC/dedup and PFMS implied as base', 'Base set of five; others at the A-2 unit rate (C-01)'],
        ['RFP Clause 9 items', 'Not named', 'Exception Manager, Session &amp; Transaction Manager and activity-log module shown in Layer 4'],
        ['Workflow', 'Ended at closure without criteria', 'Return for correction, duplicate/repeat rescue, closure reasons and SLA escalation added (Volume B)'],
        ['Platform', '"Section 7.2 &amp; 7.7.3" cited for open source', 'Any open-source platform; Odoo references are platform-neutral; no Enterprise licence (C-01)'],
        ['Security audit', '"CERT-In audit guidelines"', 'Pre-Go-Live audit by a CERT-In empanelled agency; Go-Live depends on it; costs on SI (C-01)'],
        ['Value-adds', 'AI OCR presented against the tie-breaker', 'Kept as value-adds; the AI tie-breaker was replaced by Govt/PSU experience (C-01)'],
    ], ['14%', '33%', '53%']))
    return D


# ======================================================================= Volume B
def volume_b():
    D = Doc('B')
    D.h2('Purpose', page=True)
    D.add("""<p>This volume shows how work and data move through CLTS: the case lifecycle from rescue to closure, the data flows between users, processes and data stores,
the offline field capture and sync used by the Android app, and the sign-in and authorisation checks. It closes with the role matrix, the 20-week delivery plan
and the assumptions to confirm at SRS. The software architecture is in Volume A; the production deployment is in Volume C.</p>""")
    D.add(table(['Figure', 'Type', 'What it shows'], [
        ['B1', 'Flowchart', 'Case lifecycle with decision points, parallel legal track and SLA escalation'],
        ['B2', 'Data flow diagram (level 1)', 'External users and systems, processes P1–P9, data stores D1–D5'],
        ['B3', 'Sequence diagram', 'Offline field capture, background sync, de-duplication and alerts'],
        ['B4', 'Flow diagram', 'Sign-in with SMS OTP, and role + jurisdiction checks on every request'],
    ], ['10%', '28%', '62%']))

    D.h2('Case lifecycle flowchart', page=True)
    D.add("<p>Figure B1 is the core workflow from RFP Clauses 4.2 and 7.5–7.6, with the gaps the RFP leaves open closed in our design: offline capture, duplicate and repeat rescues, return for correction after the record lock, and closure criteria. Prosecution and compensation recovery run in parallel and never block the child's rehabilitation.</p>")
    D.figure('B1', d.lifecycle_flowchart(), 'Case lifecycle flowchart with decision points, parallel legal track and SLA escalation.')
    D.h3('Case states', page=True)
    D.add(table(['State', 'Owner', 'Leaves the state when', 'SLA timer'], [
        ['Draft', 'LEO', 'Mandatory fields complete and the case is registered', '—'],
        ['Registered', 'LEO', 'Forwarded to the Labour Superintendent (record locks)', 'Production before CWC: 24 h from rescue'],
        ['Waiting for verification (locked)', 'LS', 'Verified, or returned for correction with a reason', 'Escalates to DM when overdue'],
        ['Ready for inquiry', 'CWC', 'Placement order passed (one of four outcomes)', 'Inquiry period (configured at SRS)'],
        ['Order passed', 'Nodal officers, DCPU', 'First scheme enrolment recorded', 'Scheme sanction: 30 days (configurable)'],
        ['Rehabilitation in progress', 'Nodal officers, DCPU', 'CWC approves the entitlement card', '—'],
        ['Card issued', 'CWC, DCPU', 'Follow-up begins', '—'],
        ['Being monitored', 'CCI, DCPU', 'Closure criteria met', 'Follow-ups at 3, 6, 12 and 24 months'],
        ['Closed', 'CWC or DCPU', 'Read-only; legal track may continue', '—'],
    ], ['24%', '17%', '35%', '24%']))
    D.add('<div class="note"><b>Lock point.</b> RFP Clause 7.5 locks the record when it is forwarded to the CWC; the stakeholder matrix has the LEO forwarding to the LS first. We lock at the forward to the LS and keep the sequence configurable, to be confirmed at SRS. Every change after the lock goes through return-for-correction and is logged.</div>')
    D.h3('Parallel legal track')
    D.add(table(['Stage', 'Updated by', 'Notes'], [
        ['FIR registered', 'LEO, LS', 'FIR number, police station, Acts and sections (Child Labour Act, JJ Act, POCSO, ITPA, Minimum Wages Act, BNS/BNSS)'],
        ['Under investigation → charge-sheet filed', 'CID / Police, LS', 'Dates and documents stored against the Child ID'],
        ['Trial → convicted / acquitted', 'CID / Police', 'Outcome feeds the prosecution KPIs on dashboards'],
        ['Compensation: notice → recovered → paid', 'LS', 'Recovery status is a Clause 7.3 dashboard KPI; payment to the child via DBT'],
    ], ['30%', '20%', '50%']))

    D.h2('Data flow diagram', page=True)
    D.add('<p>Figure B2 is a level-1 data flow diagram: the external users and systems, the main processes, and the data stores they read and write.</p>')
    D.figure('B2', d.data_flow(), 'Level-1 data flow diagram: external entities, processes P1–P9 and data stores D1–D5.')
    D.add(table(['Process', 'Inputs', 'Outputs', 'Stores'], [
        ['P1 Register child', 'Rescue details, photo, GPS, family and bank details', 'Draft case, unique Child ID', 'D1, D2'],
        ['P2 Verify and workflow', 'Forward, verify or return actions', 'State changes, locks, events', 'D1, D4'],
        ['P3 CWC proceedings', 'Inquiry notes, SIR, order', 'Placement order, rehabilitation plan', 'D1, D2'],
        ['P4 Legal and prosecution', 'FIR, Acts, charge-sheet, court outcome, compensation status', 'Prosecution and recovery status', 'D1, D2'],
        ['P5 Rehabilitation and DBT', 'Scheme enrolment, sanction orders, care logs', 'Benefits delivered, DBT status', 'D1, D2'],
        ['P6 Entitlement card', 'Approved benefits, CWC approval', 'Card PDF, QR verification page (masked)', 'D1, D2'],
        ['P7 MIS and dashboards', 'Queries from officials', 'Dashboards, PDF/Excel reports', 'D5'],
        ['P8 Notifications and SLA', 'Events from P2, P3, P5', 'SMS, email, push and in-app alerts; escalations', 'D1'],
        ['P9 Audit and access log', 'Every sign-in, view, change and export', 'Audit trail, SIEM feed', 'D4'],
    ], ['22%', '32%', '32%', '14%']))

    D.h2('Offline capture and sync flow', page=True)
    D.add('<p>Rescues happen at brick kilns, dhabas and workshops where the signal is weak. Figure B3 shows how the Android app keeps working with no network and sends records safely once it returns. Each record carries an idempotency key, so a retry on a flaky network never creates a second case.</p>')
    D.figure('B3', d.offline_sequence(), 'Sequence diagram: offline field capture, background sync, de-duplication and alerting.')

    D.h2('Sign-in and authorisation flow', page=True)
    D.add("<p>Figure B4 shows the two flows behind RFP Clause 8.2: signing in with two factors, and the checks on every request. Role and jurisdiction travel inside a signed token, so a district officer can never open another district's child record, even by guessing an address.</p>")
    D.figure('B4', d.access_flow(), 'Flow diagram: sign-in with SMS OTP, and role + jurisdiction checks on every request.')

    D.h2('Role and permission matrix')
    D.add('<p>Permissions are enforced at the gateway and again in each service using the role and jurisdiction claims in the signed token (RFP Clause 7.1).</p>')
    D.add(table(['Role', 'Scope', 'Allowed actions'], [
        ['Labour Extension / Enforcement Officer (LEO)', 'District (block)', 'Register the child, rescue and after-rescue details, initiate legal details, upload evidence, forward to LS (locks the record), update labour-department rehabilitation; search, reports, district dashboard'],
        ['Labour Superintendent (LS)', 'District', 'Verify or return for correction; review rescue and prosecution details; update compensation recovery; monitor district pending cases'],
        ['Child Welfare Committee (CWC)', 'CWC jurisdiction', 'Inquiry, SIR, placement order (four outcomes), approve entitlement card, close a case'],
        ['Child Care Institution (CCI)', 'Institution', 'Care records: education, health, behaviour, progress'],
        ['District Child Protection Unit (DCPU)', 'District', 'Coordinate rehabilitation, monitor benefit delivery, reintegration, follow-up visits, close a case, district rehabilitation reports'],
        ['Departmental nodal officers', 'Own department', 'Scheme enrolment, order numbers and sanction documents, DBT and completion status'],
        ['District Magistrate (DM)', 'District', 'District dashboard, pending and critical cases, convergence review (read-only)'],
        ['Labour Commissioner (LC)', 'State', 'State dashboard, district performance, prosecutions and outcomes, management reports, audit log'],
        ['State Child Protection Society (SCPS)', 'State', 'Statewide rehabilitation monitoring and outcome statistics (read-only)'],
        ['CID / Home Department', 'State / district', 'FIRs, investigations, charge-sheets and prosecution status'],
        ['System administrator', 'System', 'Users and roles, masters, CMS, security settings, SIEM alerts, backup and recovery'],
    ], ['27%', '15%', '58%']))
    D.add('<p class="small">Rescuing agencies (flying squad, police, NGOs) appear as the source of a rescue, not as users. The LEO title (Extension or Enforcement Officer) is confirmed at SRS.</p>')

    D.h2('Delivery alignment (20-week plan)', page=True)
    D.add('<p>T = date of the Letter of Intent (C-01). The build window is about five weeks, so the architecture deliberately uses components that give RBAC, forms, workflow, reports and audit out of the box, and the proof-of-concept data model is reused.</p>')
    D.add(table(['Milestone', 'When', 'Architecture work', 'Payment'], [
        ['Mobilisation', 'T+1 week', 'Final project plan; request integration API access; order hosting', '—'],
        ['Requirements and SRS', 'T+3 weeks', 'Settle open items (assumptions below); HLD; data model; workflow configuration', '—'],
        ['SRS approval', 'T+4 weeks', 'Approved SRS, HLD and LLD baseline', '20%'],
        ['Design, build, beta', 'T+9 weeks', 'All services, Android app, base integrations, migration templates; staging live', '—'],
        ['UAT and fixes', 'T+12 weeks', 'Initial and final UAT; load test (4 s target); internal VAPT', '40% on UAT sign-off'],
        ['Security audit', 'T+15 weeks', 'CERT-In empanelled audit and re-audit (auditor booked at T+0)', '—'],
        ['Go-Live', 'T+20 weeks', 'Production deployment, data migration (RFP Clause 7.7.5), monitoring and EMS live', '20%'],
        ['Training complete', 'T+24 weeks', 'Documentation of RFP Clause 7.7.9 handed over (HLD, LLD, data dictionary, manuals, SOPs)', '20%'],
        ['O&amp;M', '36 months', 'Helpdesk, patches, quarterly SLA reports, yearly audit, half-yearly VAPT', '12 quarterly payments'],
    ], ['20%', '13%', '50%', '17%']))

    D.h2('Assumptions to confirm at SRS')
    D.add(table(['#', 'Open item', 'Assumption in this design'], [
        ['A1', 'Concurrent users and peak', 'About 20% of 750 (~150) at the same time; peak 10:00–17:00 on working days'],
        ['A2', 'Case and document volume', 'Sizing in Volume C with yearly storage growth; revised at SRS'],
        ['A3', 'Base integrations', 'Aadhaar (verification via State AUA/KUA), SMS, email, e-Shram, payment gateway'],
        ['A4', 'SMS and email volume', 'A monthly volume is included in the price; excess at cost'],
        ['A5', 'Aadhaar handling', 'Optional field; masked or vaulted; AUA/KUA access arranged by the Department'],
        ['A6', 'Legacy data', 'Structured electronic data (Excel/DB) via templates; paper digitisation excluded or priced separately'],
        ['A7', 'Mobile scope', 'Android app for LEO, LS, CWC, DCPU and CCI plus dashboards; offline and geo-tagging for registration'],
        ['A8', 'Biometric, DSC, endpoint DLP', 'Not in base scope; SMS OTP two-factor; endpoints owned by the Department'],
        ['A9', 'Disaster recovery', 'Backup with defined RPO/RTO in base scope; full DR site priced as an option'],
        ['A10', 'Languages', 'English and Hindi; Unicode data'],
        ['A11', 'Public portal CMS', 'Small public section (about 20 pages) if confirmed'],
        ['A12', 'Sessions', 'One active session per user per channel (web and app)'],
        ['A13', 'Severity definitions', 'Critical / High / Medium / Low with response and resolution times proposed at SRS'],
        ['A14', 'Change requests in O&amp;M', 'Minor changes within the PM-cum-DBA effort; new modules or integrations via CCN at quoted rates'],
    ], ['6%', '28%', '66%']))
    return D


# ======================================================================= Volume C
def volume_c():
    D = Doc('C')
    D.h2('Purpose and hosting obligations', page=True)
    D.add("""<p>This volume describes how CLTS runs in production: the network zones of the primary site, external connections, disaster recovery and the
non-production environments, with indicative sizing, the non-functional requirements and the operations that keep the SLAs. The software architecture is in
Volume A; the process flows are in Volume B.</p>""")
    D.add(table(['Obligation', 'Source', 'How this design meets it'], [
        ['Host at BSDC 2.0 or a MeitY-empanelled cloud, provisioned at SI cost', 'C-01 (changes RFP Clause 7.7.6)', 'Primary site in Figure C1; containerised so it runs unchanged on either'],
        ['WAF, SIEM, EMS and backup tools are part of hosting; open source acceptable', 'C-01', 'ModSecurity WAF, Wazuh SIEM, Prometheus + Grafana + EMS, PostgreSQL WAL archiving, MinIO replication'],
        ['Staging and UAT environments', 'C-01', 'Separate non-production environments with masked data'],
        ['Remote development environment and connectivity by the SI', 'RFP Clause 7.7.3', 'Development at SI premises; CI/CD pushes signed images to staging'],
        ['Install and maintain software, anti-virus and patches; keep CPU/SAN/server utilisation optimal', 'RFP Clause 7.7.6', 'Monthly patch cycle with advance notice; utilisation alerts in Grafana; capacity reviews each quarter'],
        ['DR, RPO/RTO and utilisation thresholds', 'C-01 (SRS stage)', 'Backup + point-in-time recovery in base scope; warm DR site priced as an option'],
    ], ['36%', '22%', '42%']))

    D.h2('Technical deployment diagram', page=True)
    D.add("<p>Figure C1 shows the production deployment. The primary site is split into four network zones with firewalls between them; only the DMZ is reachable from the internet or SWAN, and all outbound calls to other government systems leave through an egress proxy.</p>")
    D.figure('C1', d.deployment(), 'Technical deployment diagram: primary site zones, external systems, DR and non-production environments.')
    D.h3('Zones and controls', page=True)
    D.add(table(['Zone', 'Contains', 'Controls'], [
        ['DMZ', 'Anti-DDoS and rate limiting, WAF, load balancer pair', 'Only zone reachable from internet/SWAN; TLS 1.3 terminates here; WAF blocks OWASP Top 10 attacks'],
        ['Application', 'Kubernetes cluster: ingress/API gateway, web and CMS pods, Keycloak, case and workflow services, workers, RabbitMQ, Redis, Exception Manager and activity-log service', 'Internal firewall; no direct internet access; outbound calls only through the egress proxy allow-list; pods auto-scale and self-heal'],
        ['Data', 'PgBouncer, PostgreSQL primary + synchronous standby + read replica (PostGIS), MinIO object store', 'Reachable only from the application zone and bastion; database prompt restricted to the DBA (RFP Clause 8.2); encryption at rest'],
        ['Management and SecOps', 'Bastion host, Wazuh SIEM, Prometheus + Grafana, EMS, backup server, CI/CD + Git', 'MFA on the bastion; super-user actions logged; SIEM alerts in real time'],
        ['DR site ' + OPT, 'Async PostgreSQL replica, MinIO bucket replication, off-site backup copies', 'RPO/RTO set at SRS; DR drill each year'],
        ['Non-production', 'Staging, UAT, development', 'Separate data with masking; no production credentials'],
    ], ['16%', '42%', '42%']))

    D.h2('Indicative sizing')
    D.add('<p class="small">Sized for about 750 registered users with roughly 150 working at the same time at peak (assumption A1 in Volume B). Final figures are fixed at SRS once case and document volumes are confirmed.</p>')
    D.add(table(['Environment', 'Component', 'Indicative size', 'Notes'], [
        ['Production', 'Load balancer + WAF', '2 × (4 vCPU, 8 GB)', 'Active-passive pair'],
        ['Production', 'Kubernetes worker nodes', '3 × (8 vCPU, 32 GB)', 'Web, API, workers, Keycloak, RabbitMQ, Redis; scale out on load'],
        ['Production', 'PostgreSQL primary + standby', '2 × (8 vCPU, 32 GB, 1 TB SSD)', 'Synchronous standby, automatic failover'],
        ['Production', 'PostgreSQL read replica', '1 × (8 vCPU, 32 GB, 1 TB SSD)', 'Dashboards, MIS, exports'],
        ['Production', 'MinIO object store', '4 nodes, 2 TB usable to start', 'Erasure coding; grows with documents'],
        ['Production', 'Management zone', '3 × (4 vCPU, 16 GB)', 'Wazuh, Prometheus/Grafana/EMS, backup, bastion'],
        ['Non-production', 'Staging + UAT', 'About 40% of production', 'Separate data; masked copies only'],
        ['DR ' + OPT, 'Warm standby', 'About 50% of production', 'Async replication; RPO/RTO set at SRS'],
    ], ['17%', '28%', '27%', '28%']))

    D.h2('Non-functional requirements', page=True)
    D.add(table(['Area', 'RFP requirement', 'Design response'], [
        ['Users', '~750 registered, scalable without re-architecture (RFP Clauses 4.2, 7.7.3)', 'Sized for ~150 at the same time; horizontal scaling of stateless pods; read replicas'],
        ['Availability', 'At least 99% monthly in the DC; no single point of failure (RFP Clauses 12, 13)', 'Redundant LB, app nodes, DB standby with auto-failover, erasure-coded storage; health checks and self-healing pods'],
        ['Performance', 'Average response of 4 s or less at peak, server side (RFP Clause 12)', 'Caching in Redis, pooled DB connections, heavy reports on replicas and async workers; load test at T+9 to T+12'],
        ['Scalability', 'Scale up and out at web, app and DB tiers (RFP Clause 8.1)', 'Kubernetes autoscaling; DB vertical scaling and more replicas; MinIO adds nodes'],
        ['Maintenance', 'Outside 7:30 AM–11:30 PM Mon–Sat, with prior permission (RFP Clause 12)', 'Rolling updates with zero downtime; scheduled windows; change calendar'],
        ['Backup and DR', 'Backup, recovery and DR (RPO/RTO at SRS)', 'Daily full backup + continuous WAL archiving; point-in-time recovery; DR site priced as an option'],
        ['Access', 'Browser-based; desktop, laptop, tablet, mobile; major browsers (RFP Clause 7.7.3)', 'Responsive SPA tested on Chrome, Edge, Firefox, Safari; Android app'],
        ['Localisation', 'Localisation review at acceptance (RFP Clause 13)', 'English + Hindi UI; Unicode data; date and number formats per locale'],
        ['Standards', 'GoI / GoB e-Gov standards, ISO 27001, OWASP (RFP Clauses 8.2, 9.4–9.5)', 'GIGW-aligned UI, WCAG 2.1 AA accessibility, open standards (REST, OIDC, JSON)'],
    ], ['14%', '38%', '48%']))

    D.h2('SLAs, monitoring and operations')
    D.add('<p>The RFP asks the SI to provide automated SLA tools and to customise the EMS so that it produces monthly and quarterly SLA reports and calculates the payable amount after penalties (RFP Clauses 12 and 13). This is treated as a build item, not a report written by hand.</p>')
    D.add(table(['SLA (all High severity)', 'Target', 'Measured by', 'Penalty basis'], [
        ['Application availability (in DC)', 'At least 99% monthly', 'Prometheus blackbox probes every minute; maintenance windows and approved third-party outages excluded on evidence', 'Below 99% and down to 97%: 2 violations; below 97%: 3 per % drop'],
        ['Average response time at peak (server side)', '4 s or less', 'Application metrics at the gateway, peak hours only', 'Over 4 s up to 6 s: 2 violations; over 6 s: 3 per second'],
        ['Issue resolution', '95% within 24 business hours', 'Helpdesk ticket timestamps (call logging with severity and incident IDs)', 'Below 95%: 1–3 violations per % drop'],
    ], ['24%', '16%', '34%', '26%']))
    D.add('<p class="small">Penalty: 1% of the quarterly payment per High-severity violation, capped at 10% of the quarterly amount (RFP Clause 12; C-01).</p>')
    D.h3('Operations during O&M')
    D.add(table(['Activity', 'Frequency', 'Owner'], [
        ['Server, middleware and application monitoring; uptime with the data centre', 'Continuous', 'SI (PM cum DBA + offshore NOC)'],
        ['Helpdesk 9:30 AM–6:30 PM, Monday to Saturday; onsite executive', 'Daily', 'SI'],
        ['Backups verified by test restore', 'Monthly', 'SI DBA'],
        ['OS, middleware and anti-virus patching with advance notice and approval', 'Monthly', 'SI'],
        ['SLA report from the EMS with penalty calculation', 'Monthly and quarterly', 'SI; certified by acceptance agency'],
        ['VAPT', 'Half-yearly', 'SI-funded CERT-In empanelled agency'],
        ['Security audit', 'Yearly', 'SI-funded CERT-In empanelled agency'],
        ['DR drill (if DR site taken)', 'Yearly', 'SI with the Department'],
        ['Capacity review (CPU, SAN, server utilisation)', 'Quarterly', 'SI; upgrade on threshold breach'],
    ], ['56%', '20%', '24%']))
    return D


# ======================================================================= build
def stamp_footer(pdf_path: Path, vol_label: str, title: str):
    """Adds a running footer with page numbers (skips the cover)."""
    import pymupdf
    doc = pymupdf.open(pdf_path)
    n = doc.page_count
    for i, page in enumerate(doc):
        if i == 0:
            continue
        r = page.rect
        page.draw_line((42, r.height - 34), (r.width - 42, r.height - 34), color=(0.8, 0.84, 0.88), width=0.6)
        page.insert_text((42, r.height - 22), f'CLTS {vol_label}: {title} · v{VERSION} · {DATE}',
                         fontsize=7.5, fontname='helv', color=(0.28, 0.33, 0.41))
        label = f'Page {i + 1} of {n}'
        page.insert_text((r.width - 42 - pymupdf.get_text_length(label, 'helv', 7.5), r.height - 22), label,
                         fontsize=7.5, fontname='helv', color=(0.28, 0.33, 0.41))
    doc.set_metadata({'title': f'CLTS {vol_label}: {title} v{VERSION}',
                      'subject': 'RFP LRMWWD/CLTS Software/2026-27/04', 'creator': 'build_doc.py'})
    tmp = pdf_path.with_suffix('.tmp.pdf')
    doc.save(tmp, garbage=3, deflate=True)
    doc.close()
    tmp.replace(pdf_path)


if __name__ == '__main__':
    from render import print_pdf, rasterise
    OUT_DIR.mkdir(exist_ok=True)
    png_root = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    for key, builder in (('A', volume_a), ('B', volume_b), ('C', volume_c)):
        stem, vol_label, title, _ = VOLUMES[key]
        html = builder().html()
        if '§' in html:
            raise SystemExit(f'{vol_label} still contains a section sign')
        html_path = OUT_DIR / f'{stem}.html'
        pdf_path = OUT_DIR / f'{stem}.pdf'
        html_path.write_text(html, encoding='utf-8')
        print_pdf(html_path, pdf_path)
        stamp_footer(pdf_path, vol_label, title)
        pages = rasterise(pdf_path, png_root / key, dpi=40) if png_root else '?'
        print(f'{pdf_path.name}: {pages} pages')
