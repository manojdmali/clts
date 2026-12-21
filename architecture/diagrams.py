"""SVG diagram builders for the CLTS Technical Architecture document.

Every figure is drawn in a 1000-unit-wide viewBox and scales to the page width.
"""
from html import escape

INK = '#0f172a'
NAVY = '#10243f'
GREEN = '#0a5a41'
MUTED = '#475569'
FONT = "'Segoe UI', 'Noto Sans', Arial, sans-serif"


def _w(text: str, size: float, bold: bool = False) -> float:
    """Rough text width for Segoe UI."""
    return len(text) * size * (0.56 if bold else 0.52)


def text(x, y, s, size=14, weight=400, anchor='middle', fill=INK, italic=False):
    style = ' font-style="italic"' if italic else ''
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" fill="{fill}"{style}>{escape(s)}</text>')


def mtext(x, y, lines, size=14, weight=400, anchor='middle', fill=INK, lh=1.25):
    """Multi-line text; y is the vertical centre of the block."""
    n = len(lines)
    top = y - (n - 1) * size * lh / 2 + size * 0.35
    out = []
    for i, line in enumerate(lines):
        out.append(text(x, top + i * size * lh, line, size, weight, anchor, fill))
    return ''.join(out)


def rect(x, y, w, h, fill='#fff', stroke=INK, rx=8, sw=1.4, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')


def box(x, y, w, h, lines, fill='#fff', stroke=INK, size=14, weight=600, rx=8, color=INK, sw=1.4, dash=None):
    if isinstance(lines, str):
        lines = [lines]
    return rect(x, y, w, h, fill, stroke, rx, sw, dash) + mtext(x + w / 2, y + h / 2, lines, size, weight, 'middle', color)


def oval(x, y, w, h, lines, fill, stroke, size=14, color=INK):
    if isinstance(lines, str):
        lines = [lines]
    return box(x, y, w, h, lines, fill, stroke, size, 700, rx=h / 2, color=color)


def diamond(cx, cy, w, h, lines, fill='#fff7ed', stroke='#c2410c', size=13):
    if isinstance(lines, str):
        lines = [lines]
    pts = f'{cx},{cy - h / 2} {cx + w / 2},{cy} {cx},{cy + h / 2} {cx - w / 2},{cy}'
    return (f'<polygon points="{pts}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>'
            + mtext(cx, cy, lines, size, 600))


def arrow(points, color=INK, dash=None, sw=1.6, label=None, lx=None, ly=None, lsize=12, lanchor='middle', head=True):
    pts = ' '.join(f'{x:.1f},{y:.1f}' for x, y in points)
    d = f' stroke-dasharray="{dash}"' if dash else ''
    marker = ' marker-end="url(#ah)"' if head else ''
    out = f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="{sw}"{d}{marker}/>'
    if label:
        if lx is None:
            (x1, y1), (x2, y2) = points[0], points[-1]
            lx, ly = (x1 + x2) / 2, (y1 + y2) / 2 - 5
        lines = label if isinstance(label, list) else [label]
        for i, line in enumerate(lines):
            tw = _w(line, lsize) + 8
            bx = lx - tw / 2 if lanchor == 'middle' else (lx - 4 if lanchor == 'start' else lx - tw + 4)
            out += (f'<rect x="{bx:.1f}" y="{ly - lsize + i * lsize * 1.25:.1f}" width="{tw:.1f}" height="{lsize + 4}" '
                    f'fill="#ffffff" fill-opacity="0.92"/>')
            out += text(lx, ly + i * lsize * 1.25, line, lsize, 500, lanchor, MUTED)
    return out


def chips(x, y, maxw, labels, fill='#fff', stroke='#94a3b8', size=13, h=30, gap=8, marked=()):
    """Lays out labels as pills, wrapping rows. Returns (svg, height)."""
    out = []
    cx, cy = x, y
    for label in labels:
        star = label in marked
        w = _w(label, size, True) + 22 + (12 if star else 0)
        if cx + w > x + maxw and cx > x:
            cx = x
            cy += h + gap
        out.append(rect(cx, cy, w, h, fill, stroke if not star else GREEN, rx=7, sw=1.5 if star else 1.1))
        tx = cx + 11
        if star:
            out.append(f'<circle cx="{cx + 13:.1f}" cy="{cy + h / 2:.1f}" r="4" fill="{GREEN}"/>')
            tx += 12
        out.append(text(tx, cy + h / 2 + size * 0.36, label, size, 600, 'start'))
        cx += w + gap
    return ''.join(out), (cy - y) + h


def svg(width, height, body, title):
    return (f'<svg viewBox="0 0 {width} {height}" xmlns="http://www.w3.org/2000/svg" role="img" '
            f'aria-label="{escape(title)}" font-family="{FONT}">'
            '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
            'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>'
            f'{body}</svg>')


# ---------------------------------------------------------------- Figure 1
def software_architecture():
    W = 1000
    parts = []
    # channels
    parts.append(text(20, 26, 'USERS AND CHANNELS', 13, 700, 'start', MUTED))
    users = [
        (['Field officers', 'LEO, flying squad', 'Android app (offline)'], '#e0f2fe', '#0369a1'),
        (['District officials', 'LS, CWC, CCI, DCPU,', 'Nodal officers, DM'], '#e0f2fe', '#0369a1'),
        (['State officials', 'LC, SCPS, CID / Home', 'Web dashboards'], '#e0f2fe', '#0369a1'),
        (['System administrator', 'RBAC, masters, CMS,', 'SIEM, backup'], '#e0f2fe', '#0369a1'),
        (['Citizens', 'Public portal, notices,', 'QR card verification'], '#f1f5f9', '#64748b'),
    ]
    bw, gap = 160, 10
    for i, (lines, fill, stroke) in enumerate(users):
        x = 20 + i * (bw + gap)
        parts.append(rect(x, 36, bw, 74, fill, stroke, 10))
        parts.append(mtext(x + bw / 2, 73, lines, 12.5, 600))
    parts.append(arrow([(430, 114), (430, 140)], NAVY, sw=2))
    parts.append(text(440, 133, 'HTTPS (TLS 1.3) over internet / SWAN', 12, 500, 'start', MUTED))

    layers = [
        ('L1 · Presentation and access channels', '#e0f2fe', '#0284c7',
         ['Web portal (React + TypeScript)', 'Role dashboards and MIS', 'Bilingual UI (English, Hindi)',
          'Public portal + CMS', 'QR card verification page', 'Android app (Flutter), iOS option',
          'Offline outbox + background sync']),
        ('L2 · Perimeter security and traffic', '#fee2e2', '#dc2626',
         ['Anti-DDoS, rate limiting', 'WAF: ModSecurity + OWASP CRS', 'Load balancer pair (NGINX / HAProxy)',
          'TLS 1.3 termination, PKI']),
        ('L3 · Identity, sign-in and access control', '#fef3c7', '#d97706',
         ['Keycloak (OIDC)', 'Two-factor sign-in: SMS OTP', 'JWT with role + jurisdiction claims',
          'RBAC (11 roles) + ABAC (district, CWC, CCI)', 'One session per user per channel', 'Idle timeout',
          'Jan Parichay SSO (optional)', 'DSC / biometric (at SRS)']),
        ('L4 · Application services (Python FastAPI or NestJS, stateless)', '#dcfce7', '#16a34a',
         ['Child registration + Child ID', 'De-duplication / repeat rescue', 'Workflow engine + record lock',
          'CWC inquiry, SIR, orders', 'Legal, FIR, prosecution', 'Rehabilitation + convergence',
          'Entitlement card + QR', 'Additional child profile (CCI)', 'Search, MIS, reports',
          'Dashboards + GIS', 'Notifications + SLA timers', 'Document management',
          'Users, profiles, masters', 'CMS', 'Exception Manager', 'Session & Transaction Manager',
          'Activity log module', 'OCR + scheme eligibility (value-add)']),
        ('L5 · Integration and asynchronous messaging', '#ede9fe', '#7c3aed',
         ['API adapters with circuit breakers', 'RabbitMQ / Redis Streams bus', 'Aadhaar (State AUA/KUA)',
          'SMS gateway (DLT templates)', 'Email (SMTP)', 'e-Shram', 'Payment gateway',
          'More via unit rate: PFMS, CCTNS, e-Courts, DigiLocker']),
        ('L6 · Data, cache and document storage', '#cffafe', '#0891b2',
         ['PostgreSQL 16: primary + standby + read replica', 'PgBouncer pooling', 'PostGIS (maps, hotspots)',
          'MinIO object store, AES-256', 'Redis: sessions and cache', 'Aadhaar masked / reference vault',
          'Field-level encryption (child, legal, health)']),
        ('L7 · Hosting, security operations and recovery', '#f1f5f9', '#475569',
         ['BSDC 2.0 or MeitY-empanelled cloud (SI-provisioned)', 'Docker + Kubernetes', 'Separate web / app / DB zones',
          'Wazuh SIEM', 'Prometheus + Grafana → EMS SLA reports', 'Backup, DR (RPO/RTO at SRS)',
          'Staging + UAT environments', 'CI/CD + Git']),
    ]
    marked = {'Web portal (React + TypeScript)', 'Role dashboards and MIS', 'Bilingual UI (English, Hindi)',
              'Public portal + CMS', 'QR card verification page', 'Offline outbox + background sync',
              'Two-factor sign-in: SMS OTP', 'RBAC (11 roles) + ABAC (district, CWC, CCI)', 'Idle timeout',
              'Child registration + Child ID', 'De-duplication / repeat rescue', 'Workflow engine + record lock',
              'CWC inquiry, SIR, orders', 'Legal, FIR, prosecution', 'Rehabilitation + convergence',
              'Entitlement card + QR', 'Additional child profile (CCI)', 'Search, MIS, reports', 'Dashboards + GIS',
              'Notifications + SLA timers', 'Users, profiles, masters', 'CMS', 'Activity log module',
              'OCR + scheme eligibility (value-add)', 'Aadhaar masked / reference vault'}
    y = 150
    LW = 800
    tops = []
    for i, (title, fill, stroke, items) in enumerate(layers):
        chip_svg, ch = chips(36, y + 38, LW - 32, items, '#ffffff', '#94a3b8', 12.5, 28, 7, marked)
        h = 38 + ch + 14
        parts.append(rect(20, y, LW, h, fill, stroke, 12, 1.8))
        parts.append(text(36, y + 25, title, 15, 700, 'start', NAVY))
        parts.append(chip_svg)
        tops.append((y, h))
        y += h
        if i < len(layers) - 1:
            parts.append(arrow([(420, y + 1), (420, y + 17)], '#64748b', sw=1.6))
            parts.append(arrow([(450, y + 17), (450, y + 1)], '#94a3b8', sw=1.2))
            y += 18
    bottom = y
    # cross-cutting rail
    rx, rw = 836, 144
    parts.append(rect(rx, 150, rw, bottom - 150, '#ffffff', NAVY, 12, 1.6, '6 4'))
    parts.append(mtext(rx + rw / 2, 178, ['CROSS-CUTTING', 'CONCERNS'], 12.5, 700, 'middle', NAVY))
    rail = [
        ['Audit trail', 'every view, change,', 'export, sign-in'],
        ['Encryption', 'TLS 1.3 in transit', 'AES-256 at rest'],
        ['Compliance', 'OWASP Top 10,', 'ISO 27001, CERT-In'],
        ['Data law', 'IT Act, DPDP Act,', 'Aadhaar Act, JJ Act'],
        ['SLA monitoring', '99% uptime,', '≤4 s response'],
        ['Configuration', 'workflow, SLA,', 'masters, templates'],
        ['Localisation', 'Unicode, English', '+ Hindi'],
    ]
    ry = 205
    step = (bottom - 215) / len(rail)
    for item in rail:
        parts.append(rect(rx + 10, ry, rw - 20, step - 10, '#f8fafc', '#cbd5e1', 8, 1))
        parts.append(mtext(rx + rw / 2, ry + (step - 10) / 2, item, 11.5, 600))
        ry += step
    # legend
    ly = bottom + 24
    parts.append(f'<circle cx="30" cy="{ly - 4}" r="5" fill="{GREEN}"/>')
    parts.append(text(42, ly, 'Working in the proof-of-concept today', 12, 500, 'start', MUTED))
    parts.append(text(330, ly, 'Arrows: requests flow down, responses flow up.  "(optional)" and "at SRS" items are not base scope.', 12, 500, 'start', MUTED))
    return svg(W, ly + 14, ''.join(parts), 'Figure 1: CLTS software architecture')


# ---------------------------------------------------------------- Figure 2
def deployment():
    parts = []
    # users
    for i, (lines) in enumerate([
        ['Department officials', 'Web browser (desktop, tablet)'],
        ['Field officers', 'Android app (Flutter)'],
        ['Citizens', 'Public portal, QR verification'],
    ]):
        x = 40 + i * 250
        parts.append(box(x, 14, 230, 52, lines, '#e0f2fe', '#0369a1', 12.5, 600))
        parts.append(arrow([(x + 115, 66), (x + 115, 128)], NAVY, sw=1.8))
    parts.append(text(425, 104, 'Internet / SWAN · HTTPS, TLS 1.3', 12, 600, 'start', MUTED))

    # primary boundary
    parts.append(rect(20, 132, 740, 1000, '#ffffff', NAVY, 14, 2, '8 5'))
    parts.append(text(36, 154, 'PRIMARY SITE · BSDC 2.0 or MeitY-empanelled cloud · provisioned and paid for by the SI', 13, 700, 'start', NAVY))

    def zone(y, h, title, fill, stroke):
        parts.append(rect(36, y, 708, h, fill, stroke, 12, 1.6))
        parts.append(text(50, y + 22, title, 13, 700, 'start', stroke))

    zone(168, 118, 'DMZ ZONE', '#fef2f2', '#b91c1c')
    parts.append(box(52, 200, 200, 70, ['Anti-DDoS', 'rate limiting'], '#fff', '#b91c1c', 12.5))
    parts.append(box(270, 200, 220, 70, ['WAF', 'ModSecurity + OWASP CRS'], '#fff', '#b91c1c', 12.5))
    parts.append(box(508, 200, 220, 70, ['Load balancer pair', 'NGINX / HAProxy, active-passive'], '#fff', '#b91c1c', 12.5))
    parts.append(arrow([(252, 235), (270, 235)], '#b91c1c'))
    parts.append(arrow([(490, 235), (508, 235)], '#b91c1c'))
    parts.append(arrow([(618, 270), (618, 314)], NAVY, sw=1.8, label='internal firewall', lx=680, ly=298, lsize=11))

    zone(314, 348, 'APPLICATION ZONE · Kubernetes cluster (3+ worker nodes, stateless pods)', '#f0fdf4', '#15803d')
    row = [
        (52, 346, 220, ['Ingress / API gateway', 'JWT check, routing']),
        (288, 346, 220, ['Web + CMS pods ×2', 'React SPA, public portal']),
        (524, 346, 204, ['Keycloak ×2', 'OIDC, OTP two-factor']),
        (52, 430, 220, ['Case & workflow API ×3', 'FastAPI services']),
        (288, 430, 220, ['Integration + notification', 'workers ×2 (Celery)']),
        (524, 430, 204, ['Report, PDF and QR', 'workers ×2']),
        (52, 514, 220, ['RabbitMQ', 'quorum queues']),
        (288, 514, 220, ['Redis ×3 (sentinel)', 'sessions, cache']),
        (524, 514, 204, ['Exception Manager +', 'activity-log service']),
    ]
    for x, y, w, lines in row:
        parts.append(box(x, y, w, 64, lines, '#fff', '#15803d', 12.5))
    parts.append(text(52, 612, 'All pods: hardened images, horizontal auto-scaling, rolling updates outside 7:30 AM–11:30 PM Mon–Sat.', 11.5, 500, 'start', MUTED))
    parts.append(text(52, 632, 'Sized for ~750 registered users (~150 at the same time), ≤4 s average response at peak.', 11.5, 500, 'start', MUTED))
    parts.append(arrow([(390, 662), (390, 700)], NAVY, sw=1.8, label='DB firewall', lx=450, ly=686, lsize=11))

    zone(700, 210, 'DATA ZONE', '#ecfeff', '#0e7490')
    parts.append(box(52, 732, 150, 64, ['PgBouncer', 'pooling'], '#fff', '#0e7490', 12.5))
    parts.append(box(218, 732, 200, 64, ['PostgreSQL 16 primary', '+ PostGIS'], '#fff', '#0e7490', 12.5))
    parts.append(box(434, 732, 145, 64, ['Sync standby', '(auto-failover)'], '#fff', '#0e7490', 12.5))
    parts.append(box(595, 732, 133, 64, ['Read replica', 'MIS, dashboards'], '#fff', '#0e7490', 12.5))
    parts.append(arrow([(202, 764), (218, 764)], '#0e7490'))
    parts.append(arrow([(418, 764), (434, 764)], '#0e7490'))
    parts.append(arrow([(579, 764), (595, 764)], '#0e7490', dash='4 3'))
    parts.append(box(52, 816, 366, 64, ['MinIO object store ×4 (erasure coded, AES-256)', 'rescue memos, FIRs, SIRs, photos, orders'], '#fff', '#0e7490', 12.5))
    parts.append(box(434, 816, 294, 64, ['Field-level encryption, Aadhaar', 'masked or in reference vault'], '#fff', '#0e7490', 12.5))

    zone(926, 192, 'MANAGEMENT AND SECURITY OPERATIONS ZONE', '#f8fafc', '#334155')
    for (x, y, w, lines) in [
        (52, 958, 160, ['Bastion host', '+ MFA, DBA only']),
        (226, 958, 160, ['Wazuh SIEM', 'real-time alerts']),
        (400, 958, 160, ['Prometheus +', 'Grafana']),
        (574, 958, 154, ['EMS: SLA and', 'penalty reports']),
        (52, 1036, 250, ['Backup server', 'daily full + WAL archiving']),
        (316, 1036, 412, ['CI/CD + Git: source and version control,', 'image scanning, signed releases']),
    ]:
        parts.append(box(x, y, w, 62, lines, '#fff', '#334155', 12.5))
    parts.append(arrow([(560, 989), (574, 989)], '#334155'))

    # external systems
    parts.append(rect(780, 168, 200, 430, '#faf5ff', '#7c3aed', 12, 1.6))
    parts.append(text(880, 192, 'EXTERNAL SYSTEMS', 12.5, 700, 'middle', '#6d28d9'))
    parts.append(box(796, 206, 168, 46, ['Egress proxy', '(allow-list)'], '#fff', '#7c3aed', 12))
    ext = [['Aadhaar via', 'State AUA/KUA'], ['SMS gateway', '(DLT templates)'], ['Email (SMTP)'], ['e-Shram API'], ['Payment gateway']]
    ey = 268
    for lines in ext:
        parts.append(box(796, ey, 168, 44, lines, '#fff', '#a78bfa', 12, 600))
        ey += 52
    parts.append(text(880, ey + 8, 'Further integrations', 11.5, 600, 'middle', MUTED))
    parts.append(text(880, ey + 24, 'at the A-2 unit rate:', 11.5, 600, 'middle', MUTED))
    parts.append(text(880, ey + 40, 'PFMS, CCTNS, e-Courts', 11.5, 500, 'middle', MUTED))
    parts.append(arrow([(398, 494), (398, 504), (760, 504), (760, 229), (796, 229)], '#7c3aed', sw=1.6))

    # DR
    parts.append(rect(780, 640, 200, 230, '#ffffff', '#0e7490', 12, 1.6, '6 4'))
    parts.append(mtext(880, 755, ['DR / BACKUP SITE', '(priced option)', '', 'Async PostgreSQL', 'replica', 'MinIO bucket replication', 'Off-site backup copies', 'RPO / RTO set at SRS'], 12, 600))
    parts.append(arrow([(728, 846), (780, 846)], '#0e7490', dash='5 4', label='async', lx=754, ly=838, lsize=11))

    # non-prod
    parts.append(rect(780, 900, 200, 232, '#f8fafc', '#64748b', 12, 1.4))
    parts.append(text(880, 924, 'NON-PRODUCTION (SI)', 12.5, 700, 'middle', '#334155'))
    for i, lines in enumerate([['Staging'], ['UAT', '(Department testers)'], ['Development', '(remote, SI premises)']]):
        parts.append(box(796, 938 + i * 62, 168, 52, lines, '#fff', '#94a3b8', 12, 600))
    return svg(1000, 1140, ''.join(parts), 'Figure 2: Technical deployment diagram')


# ---------------------------------------------------------------- Figure 3
def lifecycle_flowchart():
    P = []
    cx, bw = 410, 330
    x0 = cx - bw / 2

    def step(y, lines, h=48, fill='#ffffff', stroke=NAVY):
        P.append(box(x0, y, bw, h, lines, fill, stroke, 13, 600))
        return y + h

    def down(y1, y2, label=None):
        P.append(arrow([(cx, y1), (cx, y2)], NAVY, label=label, lx=cx + 10, ly=(y1 + y2) / 2 + 4, lsize=11.5, lanchor='start'))

    P.append(oval(x0 + 15, 10, bw - 30, 52, ['Child rescued', 'Flying squad / Police / NGO / Labour Dept'], '#dcfce7', GREEN, 13))
    down(62, 86)
    step(86, ['LEO signs in: password + SMS OTP'])
    down(134, 158)
    P.append(diamond(cx, 196, 260, 76, ['Network', 'available?']))
    # offline branch (left)
    P.append(arrow([(cx - 130, 196), (205, 196)], '#c2410c', label='No', lx=250, ly=188, lsize=12))
    P.append(box(30, 166, 175, 60, ['Save on device', '(encrypted outbox)'], '#fff7ed', '#c2410c', 12.5, 600))
    P.append(arrow([(117, 226), (117, 266)], '#c2410c'))
    P.append(box(30, 266, 175, 52, ['Auto-sync when', 'network returns'], '#fff7ed', '#c2410c', 12.5, 600))
    P.append(arrow([(205, 292), (x0, 292)], '#c2410c'))
    down(234, 268, 'Yes')
    step(268, ['Capture rescue, child, family, bank details', '(web portal or Android app, photo + GPS)'], 52)
    down(320, 344)
    P.append(diamond(cx, 386, 300, 84, ['Possible duplicate?', '(name, DOB, guardian, district)']))
    P.append(arrow([(cx - 150, 386), (205, 386)], '#c2410c', label='Yes', lx=250, ly=378, lsize=12))
    P.append(box(30, 356, 175, 60, ['Link as repeat rescue', 'to existing Child ID'], '#fff7ed', '#c2410c', 12.5, 600))
    P.append(arrow([(117, 416), (117, 468), (x0, 468)], '#c2410c'))
    down(428, 450, 'No')
    step(450, ['Unique Child ID generated · draft saved'], 40, '#f0fdf4', GREEN)
    down(490, 512)
    step(512, ['After-rescue details (CWC referral, production)', '+ Act details (FIR, Acts, compensation notice)'], 52)
    down(564, 586)
    P.append(diamond(cx, 626, 280, 80, ['Mandatory fields', 'complete?']))
    P.append(arrow([(cx - 140, 626), (40, 626), (40, 538), (x0, 538)], '#c2410c', label='No · keep as draft', lx=110, ly=618, lsize=11.5))
    down(666, 688, 'Yes')
    step(688, ['Forward to Labour Superintendent', 'record LOCKED against editing'], 52, '#fef3c7', '#b45309')
    down(740, 762)
    P.append(diamond(cx, 800, 260, 76, ['LS verifies', 'the record?']))
    P.append(arrow([(cx - 130, 800), (205, 800)], '#c2410c', label='No', lx=250, ly=792, lsize=12))
    P.append(box(30, 766, 175, 68, ['Return for correction', 'reason logged,', 'record unlocked'], '#fff7ed', '#c2410c', 12, 600))
    P.append(arrow([(60, 766), (60, 552), (x0, 552)], '#c2410c'))
    down(838, 860, 'Yes')
    step(860, ['Produce before CWC within 24 h (SLA)', 'Inquiry + Social Investigation Report'], 52)
    down(912, 934)
    P.append(diamond(cx, 970, 240, 70, ['CWC placement', 'order']))
    outs = [['Approve'], ['Restore to', 'parents'], ['Send to CCI'], ['Fit person /', 'institution']]
    ow, ogap = 140, 10
    total = len(outs) * ow + (len(outs) - 1) * ogap
    ox = cx - total / 2
    for i, label in enumerate(outs):
        bx = ox + i * (ow + ogap)
        P.append(arrow([(cx, 1005), (cx, 1014), (bx + ow / 2, 1014), (bx + ow / 2, 1026)], NAVY, sw=1.3))
        P.append(box(bx, 1022, ow, 44, label, '#ede9fe', '#7c3aed', 12, 600))
        P.append(arrow([(bx + ow / 2, 1066), (bx + ow / 2, 1074), (cx, 1074), (cx, 1084)], NAVY, sw=1.3, head=(i == 0)))
    step(1084, ['Rehabilitation: nodal departments enrol schemes,', 'upload sanctions, DBT · DCPU monitors'], 52)
    down(1136, 1158)
    step(1158, ['CWC approves entitlement card', 'QR-verifiable card issued'], 50, '#f0fdf4', GREEN)
    down(1208, 1230)
    step(1230, ['Follow-up at 3 / 6 / 12 / 24 months', 'CCI care logs, DCPU home visits'], 50)
    down(1280, 1302)
    P.append(diamond(cx, 1340, 270, 76, ['Closure criteria', 'met?']))
    P.append(arrow([(cx - 135, 1340), (60, 1340), (60, 1255), (x0, 1255)], '#c2410c', label='No · keep monitoring', lx=120, ly=1332, lsize=11.5))
    down(1378, 1400, 'Yes')
    P.append(oval(x0 + 15, 1400, bw - 30, 52, ['Case closed', 'reason recorded, read-only'], '#e2e8f0', '#334155', 13))

    # parallel legal track
    tx, tw = 650, 330
    P.append(rect(tx, 470, tw, 520, '#ffffff', '#7c3aed', 12, 1.6, '6 4'))
    P.append(text(tx + tw / 2, 494, 'PARALLEL LEGAL TRACK (CID / LS)', 12.5, 700, 'middle', '#6d28d9'))
    legal = ['FIR registered', 'Under investigation', 'Charge-sheet filed', 'Trial in court', 'Convicted  /  Acquitted']
    ly = 510
    for i, label in enumerate(legal):
        P.append(box(tx + 40, ly, tw - 80, 38, [label], '#faf5ff', '#7c3aed', 12.5, 600))
        if i < len(legal) - 1:
            P.append(arrow([(tx + tw / 2, ly + 38), (tx + tw / 2, ly + 56)], '#7c3aed', sw=1.3))
        ly += 56
    P.append(text(tx + tw / 2, ly + 14, 'Compensation recovery', 12.5, 700, 'middle', '#6d28d9'))
    comp = ['Notice issued to employer', 'Recovered from employer', 'Paid to the child (DBT)']
    ly += 26
    for i, label in enumerate(comp):
        P.append(box(tx + 40, ly, tw - 80, 34, [label], '#faf5ff', '#a78bfa', 12, 600))
        if i < len(comp) - 1:
            P.append(arrow([(tx + tw / 2, ly + 34), (tx + tw / 2, ly + 48)], '#a78bfa', sw=1.2))
        ly += 48
    P.append(arrow([(x0 + bw, 538), (tx, 538)], '#7c3aed', dash='5 4', label='FIR / Acts', lx=(x0 + bw + tx) / 2, ly=530, lsize=11.5))

    # SLA + audit notes
    P.append(rect(tx, 1110, tw, 150, '#fef2f2', '#b91c1c', 12, 1.4))
    P.append(mtext(tx + tw / 2, 1185, ['SLA TIMERS AND ESCALATION', 'Overdue at any step (24 h production,', 'inquiry, scheme sanction, follow-up)', '→ alert LS → DM → LC', 'SMS · email · push · in-app'], 12, 600))
    P.append(rect(tx, 1280, tw, 112, '#f8fafc', '#334155', 12, 1.4))
    P.append(mtext(tx + tw / 2, 1336, ['AUDIT', 'Every step, view, export and', 'sign-in is written to the', 'append-only audit trail'], 12, 600))
    return svg(1000, 1462, ''.join(P), 'Figure 3: Case lifecycle flowchart')


# ---------------------------------------------------------------- Figure 4
def data_flow():
    P = []

    def entity(x, y, lines, w=150, h=56):
        P.append(box(x, y, w, h, lines, '#e0f2fe', '#0369a1', 12.5, 600, rx=4))

    def process(cx, cy, num, lines, r=60):
        P.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#f0fdf4" stroke="{GREEN}" stroke-width="1.7"/>')
        P.append(text(cx, cy - r + 20, num, 12, 700, 'middle', GREEN))
        P.append(mtext(cx, cy + 6, lines, 12.5, 600))

    def store(x, y, w, code, label):
        P.append(f'<path d="M{x},{y} H{x + w} M{x},{y + 40} H{x + w}" stroke="#0e7490" stroke-width="1.7" fill="none"/>')
        P.append(rect(x, y, 44, 40, '#ecfeff', '#0e7490', 0, 1.2))
        P.append(text(x + 22, y + 25, code, 12.5, 700, 'middle', '#0e7490'))
        P.append(text(x + 54, y + 25, label, 12.5, 600, 'start'))

    # processes (3 x 3 grid)
    process(320, 120, 'P1', ['Register child', '+ Child ID'])
    process(500, 120, 'P2', ['Verify, lock,', 'workflow'])
    process(680, 120, 'P3', ['CWC inquiry', '+ orders'])
    process(320, 300, 'P4', ['Legal +', 'prosecution'])
    process(500, 300, 'P5', ['Rehabilitation', '+ DBT'])
    process(680, 300, 'P6', ['Entitlement card', '+ QR verify'])
    process(320, 520, 'P7', ['MIS, reports,', 'dashboards'])
    process(500, 520, 'P8', ['Notifications', '+ SLA timers'])
    process(680, 520, 'P9', ['Audit and', 'access log'])

    # entities
    entity(10, 92, ['Field officer', '(LEO)'])
    entity(10, 182, ['Labour', 'Superintendent'])
    entity(10, 272, ['CID / Police'])
    entity(10, 492, ['DM, LC, SCPS'])
    entity(840, 92, ['Child Welfare', 'Committee'])
    entity(840, 272, ['Citizen /', 'card verifier'])
    entity(840, 382, ['Nodal officers,', 'CCI, DCPU'], h=60)

    # entity <-> process
    P.append(arrow([(160, 120), (258, 120)], label='rescue, photo, GPS', lx=209, ly=112, lsize=11))
    P.append(arrow([(160, 210), (500, 210), (500, 182)], label='verify / return for correction', lx=345, ly=202, lsize=11))
    P.append(arrow([(160, 300), (258, 300)], label='FIR, charge-sheet', lx=209, ly=292, lsize=11))
    P.append(arrow([(258, 520), (160, 520)], label='dashboards, MIS', lx=209, ly=512, lsize=11))
    P.append(arrow([(840, 120), (742, 120)], label='inquiry, SIR, order', lx=791, ly=112, lsize=11))
    P.append(arrow([(742, 300), (840, 300)], label='verified card', lx=791, ly=292, lsize=11))
    P.append(arrow([(840, 412), (545, 412), (545, 345)], label='enrolment, sanction, care logs', lx=700, ly=404, lsize=11))

    # process <-> process
    P.append(arrow([(380, 120), (438, 120)], GREEN))
    P.append(arrow([(560, 120), (618, 120)], GREEN))
    P.append(arrow([(320, 180), (320, 238)], GREEN, label='FIR, Acts', lx=328, ly=232, lsize=11, lanchor='start'))
    P.append(arrow([(638, 163), (543, 257)], GREEN, label='placement + plan', lx=618, ly=226, lsize=11))
    P.append(arrow([(560, 300), (618, 300)], GREEN, label='benefits', lx=589, ly=292, lsize=11))
    P.append(arrow([(500, 360), (500, 458)], '#b91c1c', dash='4 3', label='events', lx=490, ly=444, lsize=11, lanchor='end'))

    # data stores
    P.append(rect(220, 640, 580, 210, '#ffffff', '#0e7490', 12, 1.2, '5 4'))
    P.append(text(236, 662, 'DATA STORES', 12.5, 700, 'start', '#0e7490'))
    store(236, 676, 260, 'D1', 'Child and case database')
    store(520, 676, 260, 'D2', 'Documents (MinIO)')
    store(236, 732, 260, 'D3', 'Masters and users')
    store(520, 732, 260, 'D4', 'Audit trail (append-only)')
    store(236, 788, 260, 'D5', 'Reporting replica')
    P.append(text(520, 800, 'All processes read and write D1;', 12, 500, 'start', MUTED))
    P.append(text(520, 818, 'documents go to D2; every action', 12, 500, 'start', MUTED))
    P.append(text(520, 836, 'appends to D4.', 12, 500, 'start', MUTED))
    P.append(arrow([(320, 640), (320, 582)], '#0e7490', dash='4 3', label='D5 queries', lx=328, ly=616, lsize=11, lanchor='start'))
    P.append(arrow([(680, 582), (680, 640)], '#0e7490', dash='4 3', label='append D4', lx=688, ly=632, lsize=11, lanchor='start'))

    # external systems
    P.append(box(840, 560, 150, 190, ['EXTERNAL', 'SYSTEMS', '', 'Aadhaar (AUA/KUA)', 'SMS gateway', 'Email', 'e-Shram', 'Payment gateway'], '#faf5ff', '#7c3aed', 12, 600, rx=4))
    P.append(arrow([(500, 580), (500, 610), (915, 610), (915, 560)], '#7c3aed', dash='4 3', label='SMS / email / push, via integration bus', lx=640, ly=602, lsize=11))
    return svg(1000, 864, ''.join(P), 'Figure 4: Level-1 data flow diagram')


# ---------------------------------------------------------------- Figure 5
def offline_sequence():
    P = []
    lanes = ['Field officer', 'Android app', 'WAF + gateway', 'Keycloak', 'Case service', 'MinIO', 'Bus + notifier']
    xs = [70, 210, 350, 490, 630, 770, 910]
    for x, name in zip(xs, lanes):
        P.append(box(x - 64, 10, 128, 40, [name], '#e0f2fe', '#0369a1', 12.5, 700))
        P.append(f'<line x1="{x}" y1="50" x2="{x}" y2="900" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="5 4"/>')
    y = 82

    def msg(a, b, label, dash=None, color=INK):
        nonlocal y
        x1, x2 = xs[a], xs[b]
        if a == b:
            k = -1 if a == len(xs) - 1 else 1
            P.append(arrow([(x1, y), (x1 + 50 * k, y), (x1 + 50 * k, y + 18), (x1 + 4 * k, y + 18)], color, dash=dash, sw=1.4))
            P.append(text(x1 + 58 * k, y + 12, label, 11.5, 500, 'start' if k == 1 else 'end', MUTED))
            y += 44
            return
        P.append(arrow([(x1, y), (x2 - (6 if x2 > x1 else -6), y)], color, dash=dash, sw=1.4))
        P.append(text((x1 + x2) / 2, y - 7, label, 11.5, 500, 'middle', MUTED))
        y += 38

    def note(text_lines, color='#fff7ed', stroke='#c2410c'):
        nonlocal y
        P.append(box(140, y - 14, 720, 18 * len(text_lines) + 12, text_lines, color, stroke, 12, 600))
        y += 18 * len(text_lines) + 26

    note(['NO NETWORK: the officer keeps working; the app writes to its encrypted local store'])
    msg(0, 1, 'enter rescue, take photo')
    msg(1, 1, 'stamp photo with time + GPS; save to outbox (idempotency key)')
    note(['NETWORK RETURNS: background sync starts on its own'], '#ecfeff', '#0e7490')
    msg(1, 3, 'refresh token (OIDC)')
    msg(3, 1, 'short-lived JWT: role + jurisdiction', '5 3')
    msg(1, 2, 'POST /cases/batch (JWT, idempotency key)')
    msg(2, 4, 'WAF + JWT + RBAC/ABAC passed')
    msg(4, 4, 'de-duplication check; create draft; issue Child ID')
    msg(1, 5, 'upload stamped photo (pre-signed URL)')
    msg(5, 4, 'stored, AES-256', '5 3')
    msg(4, 4, 'append audit: "field capture synced"')
    msg(4, 6, 'event case.created')
    msg(6, 6, 'alert LS / DCPU (SMS, push, in-app)')
    msg(4, 1, 'Child IDs + status', '5 3')
    msg(1, 1, 'clear outbox; show "1 record sent"')
    msg(1, 0, 'confirmation', '5 3')
    note(['A retry with the same idempotency key never creates a second case (no duplicates on flaky networks)'], '#f0fdf4', GREEN)
    return svg(1000, y + 6, ''.join(P), 'Figure 5: Offline capture and sync sequence')


# ---------------------------------------------------------------- Figure 6
def access_flow():
    P = []
    P.append(text(20, 24, 'A · SIGN-IN (once per session)', 13, 700, 'start', NAVY))
    row1 = [
        ['Officer enters', 'user ID + password'],
        ['Keycloak checks', 'password, lockout'],
        ['SMS OTP sent', '(DLT template)'],
        ['OTP verified', '5-minute validity'],
        ['JWT issued: role +', 'jurisdiction claims'],
        ['Session in Redis', '1 per user per channel'],
    ]
    bw, gap = 140, 20
    for i, lines in enumerate(row1):
        x = 20 + i * (bw + gap)
        P.append(box(x, 38, bw, 62, lines, '#fef3c7', '#b45309', 12, 600))
        if i < len(row1) - 1:
            P.append(arrow([(x + bw, 69), (x + bw + gap, 69)], '#b45309'))
    P.append(text(20, 136, 'B · EVERY REQUEST (web portal and Android app)', 13, 700, 'start', NAVY))
    row2 = [
        ['Request with', 'JWT over TLS 1.3'],
        ['WAF filters', 'OWASP Top 10'],
        ['Gateway validates', 'JWT, expiry, session'],
        ['RBAC: role allows', 'this action?'],
        ['ABAC: inside district,', 'CWC or CCI scope?'],
        ['Service runs;', 'Aadhaar masked'],
    ]
    for i, lines in enumerate(row2):
        x = 20 + i * (bw + gap)
        P.append(box(x, 150, bw, 62, lines, '#dcfce7', '#15803d', 12, 600))
        if i < len(row2) - 1:
            P.append(arrow([(x + bw, 181), (x + bw + gap, 181)], '#15803d'))
    # deny + audit
    P.append(box(500, 252, 300, 46, ['Denied → 403 + security event to SIEM'], '#fee2e2', '#b91c1c', 12, 600))
    P.append(arrow([(570, 212), (570, 252)], '#b91c1c', label='no', lx=578, ly=236, lsize=11.5, lanchor='start'))
    P.append(arrow([(730, 212), (730, 252)], '#b91c1c', label='no', lx=738, ly=236, lsize=11.5, lanchor='start'))
    P.append(box(830, 252, 130, 46, ['Audit trail'], '#f1f5f9', '#334155', 12.5, 700))
    P.append(arrow([(895, 212), (895, 252)], '#334155', label='view / change', lx=887, ly=236, lsize=11, lanchor='end'))
    P.append(text(20, 330, 'Idle 30 minutes → 60-second warning → session ends (logged). Super-user and DBA actions are logged separately; database prompt only via bastion.', 11.5, 500, 'start', MUTED))
    return svg(1000, 344, ''.join(P), 'Figure 6: Sign-in and request authorisation flow')
