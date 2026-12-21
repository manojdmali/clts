"""Figures for the CLTS Technical Solution Overview, drawn as SVG in the visual style of the
CGPDTM reference document and rendered to PNG with headless Edge.

    python figures.py            -> fig1.png ... fig7.png in ./figures
"""
import os
import subprocess
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / 'figures'
FONT = "Verdana, 'DejaVu Sans', 'Segoe UI', Arial, sans-serif"
TXT = '#262626'
NAVY = '#1F3864'

# colour: (dark text/stroke, band fill, band stroke, soft fill)
P = {
    'gray':   ('#7F7F7F', '#F6F6F6', '#BDBDBD', '#F1F1F1'),
    'green':  ('#548235', '#EFF5EA', '#A9C58F', '#E2EFDA'),
    'red':    ('#C00000', '#FCEBEB', '#E07B7B', '#F8DADA'),
    'blue':   ('#2E75B6', '#ECF3FA', '#8DB3DD', '#DEEAF6'),
    'gold':   ('#BF9000', '#FFF8E6', '#DEC26A', '#FFF2CC'),
    'purple': ('#7030A0', '#F2EBF7', '#B38FD0', '#E8DDF1'),
    'orange': ('#C55A11', '#FDEEE5', '#E5A27A', '#FBE3D4'),
}


class SVG:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.items = []

    def add(self, s):
        self.items.append(s)

    def rect(self, x, y, w, h, stroke, fill='#FFFFFF', sw=3, rx=10, dash=None):
        d = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    def text(self, x, y, s, size=22, color=TXT, bold=False, anchor='middle', italic=False):
        wt = ' font-weight="bold"' if bold else ''
        it = ' font-style="italic"' if italic else ''
        self.add(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" text-anchor="{anchor}"{wt}{it}>{escape(s)}</text>')

    def lines(self, cx, cy, lines, size=22, color=TXT, bold=False, lh=1.3, anchor='middle'):
        """Lines centred vertically on cy."""
        n = len(lines)
        top = cy - (n - 1) * size * lh / 2 + size * 0.36
        for i, s in enumerate(lines):
            self.text(cx, top + i * size * lh, s, size, color, bold, anchor)

    def box(self, x, y, w, h, c, title=None, body=(), tsize=23, bsize=20, fill='#FFFFFF', sw=3, title_bold=True,
            body_color=TXT, dash=None, tcolor=None):
        dark = P[c][0]
        self.rect(x, y, w, h, dark, fill, sw, dash=dash)
        tl = [title] if isinstance(title, str) else (list(title) if title else [])
        body = list(body)
        if tl and body:
            th = len(tl) * tsize * 1.25
            bh = len(body) * bsize * 1.3
            gap = 10
            top = y + (h - th - gap - bh) / 2
            self.lines(x + w / 2, top + th / 2, tl, tsize, tcolor or dark, title_bold, 1.25)
            self.lines(x + w / 2, top + th + gap + bh / 2, body, bsize, body_color, False, 1.3)
        elif tl:
            self.lines(x + w / 2, y + h / 2, tl, tsize, tcolor or dark, title_bold, 1.25)
        else:
            self.lines(x + w / 2, y + h / 2, body, bsize, body_color, False, 1.3)

    def band(self, x, y, w, h, c, sw=3):
        self.rect(x, y, w, h, P[c][2], P[c][1], sw)

    def arrow(self, x1, y1, x2, y2, color='#555555', sw=4, dash=None, both=False, head=14):
        import math
        d = f' stroke-dasharray="{dash}"' if dash else ''
        ang = math.atan2(y2 - y1, x2 - x1)

        def tip(xa, ya, a):
            p1 = (xa - head * math.cos(a - 0.45), ya - head * math.sin(a - 0.45))
            p2 = (xa - head * math.cos(a + 0.45), ya - head * math.sin(a + 0.45))
            return f'<polygon points="{xa},{ya} {p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="{color}"/>'
        sx, sy = x1, y1
        ex, ey = x2 - head * 0.7 * math.cos(ang), y2 - head * 0.7 * math.sin(ang)
        if both:
            sx, sy = x1 + head * 0.7 * math.cos(ang), y1 + head * 0.7 * math.sin(ang)
        self.add(f'<line x1="{sx:.1f}" y1="{sy:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="{color}" stroke-width="{sw}"{d}/>')
        self.add(tip(x2, y2, ang))
        if both:
            self.add(tip(x1, y1, ang + math.pi))

    def path_arrow(self, d, end, ang, color, sw=4, dash=None, head=14):
        import math
        ds = f' stroke-dasharray="{dash}"' if dash else ''
        self.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}"{ds}/>')
        x2, y2 = end
        p1 = (x2 - head * math.cos(ang - 0.45), y2 - head * math.sin(ang - 0.45))
        p2 = (x2 - head * math.cos(ang + 0.45), y2 - head * math.sin(ang + 0.45))
        self.add(f'<polygon points="{x2},{y2} {p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="{color}"/>')

    def circle(self, cx, cy, r, fill, label, size=24):
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"/>')
        self.text(cx, cy + size * 0.36, label, size, '#FFFFFF', True)

    def vertical_word(self, cx, cy, word, color, size=34, step=None):
        step = step or size * 1.08
        top = cy - (len(word) - 1) * step / 2
        for i, ch in enumerate(word):
            self.text(cx, top + i * step + size * 0.36, ch, size, color, True)

    def svg(self):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" '
                f'font-family="{FONT}"><rect width="100%" height="100%" fill="#FFFFFF"/>{"".join(self.items)}</svg>')


def spread(x0, x1, weights, gap=16):
    total = x1 - x0 - gap * (len(weights) - 1)
    s = sum(weights)
    out, x = [], x0
    for wgt in weights:
        w = total * wgt / s
        out.append((x, w))
        x += w + gap
    return out


def layer_row(g, x, y, w, h, c, label, items, label_w=250, label_size=26, inner_pad=10, gap=16,
              tsize=23, bsize=20):
    """items: list of (weight, title, body) - body may be ()."""
    g.band(x, y, w, h, c)
    g.lines(x + label_w / 2, y + h / 2, label if isinstance(label, list) else [label], label_size, P[c][0], True, 1.2)
    for (bx, bw), (wt, title, body) in zip(spread(x + label_w + 5, x + w - 15, [i[0] for i in items], gap), items):
        g.box(bx, y + inner_pad, bw, h - 2 * inner_pad, c, title, body, tsize, bsize)


def side_bars(g, top, bottom, left_x, right_x, bw, left_items=(), right_items=(), word_size=34,
              lword='SECURITY', rword='MONITORING'):
    for x, word, c, items in ((left_x, lword, 'red', left_items), (right_x, rword, 'purple', right_items)):
        g.rect(x, top, bw, bottom - top, P[c][0], P[c][3] if c == 'red' else P[c][3], 3)
        if items:
            step = word_size * 1.0
            wh = (len(word) - 1) * step
            ih = len(items) * 21 * 1.25
            start = top + (bottom - top - wh - ih - 40) / 2
            g.vertical_word(x + bw / 2, start + wh / 2, word, P[c][0], word_size, step)
            g.lines(x + bw / 2, start + wh + 40 + ih / 2, list(items), 18, '#333333', False, 1.25)
        else:
            g.vertical_word(x + bw / 2, (top + bottom) / 2, word, P[c][0], word_size)


# ------------------------------------------------------------------ Figure 1
def fig1():
    g = SVG(1750, 1270)
    side_bars(g, 45, 1232, 30, 1590, 130)
    X, W = 175, 1400
    y = 45
    layer_row(g, X, y, W, 112, 'gray', 'USERS', [
        (1, None, ['Field & verification', '(LEO, LS, Police / CID)']),
        (1, None, ['Child protection', '(CWC, DCPU, CCI, nodal)']),
        (1, None, ['Monitoring', '(DM, LC, SCPS, Admin)']),
        (0.8, None, ['Public', '(card QR, portal)'])], bsize=20)
    y += 128
    layer_row(g, X, y, W, 112, 'green', 'CHANNELS', [
        (1, None, ['Web portal', '(Hindi + English)']), (1, None, ['Android app', '(works offline)']),
        (1, None, ['Public portal', '+ CMS']), (1, None, ['QR card', 'verification'])], bsize=23)
    y += 128
    layer_row(g, X, y, W, 112, 'red', 'EDGE SECURITY', [
        (1, None, ['Anti-DDoS +', 'rate limiting']), (1, None, ['Firewall + WAF', '(OWASP rules)']),
        (1, None, ['TLS 1.3 with', 'PKI certificates'])], label_size=25, bsize=23)
    y += 128
    layer_row(g, X, y, W, 112, 'blue', 'ACCESS LAYER', [
        (1, None, ['API gateway (single front door)']), (1, None, ['Single sign-on + SMS OTP (Keycloak)'])],
        label_size=25, bsize=23)
    y += 128
    # business services
    h = 290
    g.band(X, y, W, h, 'gold')
    g.text(X + W / 2, y + 30, 'BUSINESS SERVICES  (modular services on Kubernetes)', 27, P['gold'][0], True)
    groups = [('gold', ['Case &', 'registration'], ['Child ID, rescue,', 'after-rescue']),
              ('gold', ['CWC &', 'legal'], ['inquiry, orders,', 'FIR, prosecution']),
              ('gold', ['Rehabilitation', '& card'], ['schemes, DBT,', 'entitlement card']),
              ('gold', ['Common'], ['workflow, alerts,', 'documents, MIS']),
              ('purple', ['Value-adds'], ['OCR, scheme', 'eligibility'])]
    for (bx, bw), (c, t, b) in zip(spread(X + 25, X + W - 25, [1] * 5, 16), groups):
        g.box(bx, y + 52, bw, 160, c, t, b, 23, 20, title_bold=True, tcolor='#1a1a1a' if c == 'gold' else None)
    g.rect(X + 25, y + 226, W - 50, 50, P['orange'][0], P['orange'][3], 3)
    g.text(X + W / 2, y + 259, 'Event bus (RabbitMQ)  -  services talk through events and APIs', 24, P['orange'][0], True)
    y += h + 16
    layer_row(g, X, y, W, 115, 'green', 'INTEGRATION', [
        (1.6, None, ['Aadhaar (AUA/KUA), SMS, e-mail,', 'e-Shram, payment gateway']),
        (1.1, None, ['PFMS, CCTNS, e-Courts,', 'DigiLocker (options)'])], bsize=23)
    y += 131
    layer_row(g, X, y, W, 115, 'blue', 'DATA', [
        (1, None, ['PostgreSQL', '(cases, PostGIS)']), (1, None, ['MinIO', '(documents)']),
        (1, None, ['Redis', '(sessions, cache)']), (1, None, ['Read replica', '(dashboards, MIS)'])], bsize=23)
    y += 131
    g.rect(X, y, W, 95, '#808080', '#F2F2F2', 3)
    g.text(X + W / 2, y + 56, 'BSDC 2.0 or MeitY-empanelled cloud, provisioned by the SI  -  DR site as a priced option',
           24, '#1a1a1a', True)
    return g


# ------------------------------------------------------------------ Figure 2
def fig2():
    g = SVG(1750, 1160)
    g.text(875, 62, 'Architecture approach - how the services are built and talk to each other', 33, NAVY, True)
    X0, X1 = 90, 1660
    num = lambda y, n: g.circle(58, y, 28, NAVY, str(n), 26)
    # 1 channels
    g.rect(X0, 120, X1 - X0, 100, P['green'][0], P['green'][3], 3)
    g.text(875, 180, 'Web portal  |  Android app (offline)  |  Public QR verification  |  Partner systems', 26, TXT)
    num(170, 1)
    g.arrow(875, 225, 875, 265, '#555555')
    # 2 gateway
    g.rect(X0, 270, X1 - X0, 100, P['blue'][0], P['blue'][3], 3)
    g.text(875, 330, 'API gateway (single front door)  +  Single sign-on with OTP (token on every call)', 26, P['blue'][0], True)
    num(320, 2)
    # 3 services
    names = [['Registration', 'service'], ['Workflow', 'service'], ['CWC', 'service'],
             ['Rehabilitation', 'service'], ['Notification', 'service']]
    cols = spread(X0, X1, [1] * 5, 50)
    for (x, w), nm in zip(cols, names):
        cx = x + w / 2
        g.arrow(cx, 375, cx, 465, P['blue'][0], 4)
        g.rect(x, 470, w, 150, P['gold'][0], P['gold'][3], 3)
        g.lines(cx, 545, nm, 27, '#1a1a1a', True, 1.25)
        g.arrow(cx, 640, cx, 662, P['blue'][0], 4, both=True, head=11)
        g.rect(cx - 70, 665, 140, 78, P['blue'][0], P['blue'][3], 3, rx=22)
        g.lines(cx, 704, ['own', 'schema'], 20, P['blue'][0], False, 1.2)
        g.arrow(x + 40, 630, x + 40, 782, P['orange'][0], 4, dash='10,7', both=True)
    x0, w0 = cols[0]
    g.arrow(x0 + w0 + 4, 545, cols[1][0] - 4, 545, P['blue'][0], 4)
    g.text(x0 + w0 + 25, 520, 'REST', 18, P['blue'][0])
    num(545, 3)
    num(704, 4)
    # 5 event bus
    g.rect(X0, 790, X1 - X0, 86, P['orange'][0], P['orange'][3], 3)
    g.text(875, 842, 'Event bus (RabbitMQ) - "case registered", "record locked", "order passed", "SLA overdue"   (outbox: no event lost)',
           22, P['orange'][0], True)
    num(833, 5)
    # 6 bottom boxes
    bottom = spread(X0, X1, [1, 1, 1], 66)
    texts = [('purple', ['Workflow & SLA engine', 'states, transitions and timers', 'kept as configuration']),
             ('blue', ['Reporting replica', 'feeds dashboards and MIS -', 'reports never slow data entry']),
             ('blue', ['Audit trail (append-only)', 'every view, change and export;', 'feeds the SIEM'])]
    for (x, w), (c, t) in zip(bottom, texts):
        g.arrow(x + w / 2, 882, x + w / 2, 930, P['orange'][0], 4, both=(c == 'purple'))
        g.rect(x, 935, w, 145, P[c][0], P[c][3], 3)
        g.lines(x + w / 2, 1007, t, 23, TXT, False, 1.3)
    num(1007, 6)
    return g


# ------------------------------------------------------------------ Figure 3
def fig3():
    g = SVG(2050, 1450)
    g.text(1025, 42, 'CLTS - Logical Architecture (Proposed)', 36, NAVY, True)
    side_bars(g, 140, 1375, 26, 1886, 142,
              ['Keycloak', 'SMS OTP 2FA', 'RBAC + ABAC', '(jurisdiction)', 'WAF / DDoS', 'Field-level', 'encryption',
               'Aadhaar vault', 'SAST / DAST', 'Wazuh SIEM', 'Audit trail'],
              ['Prometheus', 'Grafana', 'Loki', 'EMS + SLA', 'reports', 'Alerts ->', 'helpdesk', 'Uptime', 'probes'],
              word_size=33, rword='OBSERVABILITY')
    X, W, LW = 190, 1675, 245
    y = 62

    marks = []

    def row(h, c, label, items, ls=24, ts=22, bs=18):
        nonlocal y
        layer_row(g, X, y, W, h, c, label, items, LW, ls, 8, 14, ts, bs)
        y += h + 12
        marks.append(y - 6)

    row(125, 'gray', 'USERS', [
        (1, 'Field & verification', ['Labour Enforcement Officers,', 'Labour Superintendents, CID']),
        (1, 'Child protection', ['CWC, DCPU, CCI,', 'departmental nodal officers']),
        (1, 'Monitoring & admin', ['DM, Labour Commissioner,', 'SCPS, system administrator']),
        (0.85, 'Public', ['Citizens verifying a card,', 'portal visitors'])])
    row(120, 'green', ['ACCESS', 'CHANNELS'], [
        (1, 'Web portal', ['React + TypeScript;', 'Hindi / English; GIGW']),
        (1, 'Android app', ['Flutter, offline outbox,', 'GPS-stamped photos']),
        (0.8, 'iOS app (option)', ['same Flutter', 'codebase']),
        (0.9, 'Public portal + CMS', ['notices, circulars,', 'gallery, tenders']),
        (0.9, 'QR verification', ['entitlement card check,', 'masked identity'])])
    row(105, 'red', ['EDGE', 'SECURITY'], [
        (1, ['Anti-DDoS +', 'rate limiting'], ()), (1, ['NGFW', '(zone firewalls)'], ()),
        (1, ['WAF: ModSecurity', '+ OWASP CRS'], ()), (1, ['TLS 1.3 / PKI', 'certificates'], ()),
        (1, ['Load balancer', 'pair (HAProxy)'], ())], ts=21)
    row(110, 'blue', ['SERVICE', 'EXPOSURE'], [
        (1, 'API gateway (NGINX ingress)', ['Routing, rate limits, request logging,', 'OpenAPI catalogue, versioning']),
        (1, 'IAM / SSO (Keycloak)', ['OIDC, SMS OTP 2FA, RBAC + ABAC by jurisdiction,', 'one session per channel, idle timeout'])])
    # business services
    h = 470
    g.band(X, y, W, h, 'gold')
    g.text(X + 14, y + 32, 'BUSINESS & PLATFORM SERVICES  (containerised services on Kubernetes, event-driven) - 17 RFP modules',
           23, P['gold'][0], True, 'start')
    groups = [
        ('gold', 'Case core', ['Child registration', '+ unique Child ID', 'After-rescue data', 'Additional child', 'profile', 'Act details & legal', 'proceedings']),
        ('gold', 'Welfare & rehab', ['CWC case', 'management', 'Rehabilitation &', 'convergence (DBT)', 'Entitlement card', '+ QR code']),
        ('gold', 'Common', ['Workflow &', 'lifecycle engine', 'Notifications', '& alerts', 'Documents', 'Master data', 'Users & profile']),
        ('gold', 'Monitoring & admin', ['Dashboards &', 'analytics', 'Search & MIS', '(PDF / Excel)', 'Audit trail', 'System admin', 'Portal CMS']),
        ('purple', 'Value-adds', ['OCR of rescue', 'documents', 'Scheme eligibility', 'suggestions', 'Duplicate', 'detection', 'Bilingual SMS']),
    ]
    for (bx, bw), (c, t, b) in zip(spread(X + 14, X + W - 14, [1] * 5, 14), groups):
        g.box(bx, y + 50, bw, 262, c, t, b, 25, 19)
    g.rect(X + 14, y + 324, W - 28, 58, P['gold'][0], '#FFFFFF', 3)
    g.text(X + W / 2, y + 361, 'RFP Clause 9 components:  Exception Manager  |  Session & Transaction Manager  |  Activity log module',
           22, P['gold'][0], True)
    g.rect(X + 14, y + 394, W - 28, 60, P['orange'][0], P['orange'][3], 3)
    g.text(X + W / 2, y + 432, 'Event backbone: RabbitMQ + transactional outbox  |  Celery workers (card PDFs, reports, SMS)  |  Redis cache & sessions',
           21, P['orange'][0], True)
    y += h + 12
    marks.append(y - 6)
    row(120, 'green', 'INTEGRATION', [
        (1.35, 'Base scope (Annexure II line A-2)', ['Aadhaar via State AUA/KUA  |  SMS gateway (DLT)  |', 'e-mail (SMTP)  |  e-Shram  |  payment gateway']),
        (1, 'Options at the A-2 unit rate', ['PFMS / bank  |  CCTNS  |  e-Courts  |', 'Mission Vatsalya  |  DigiLocker'])])
    row(112, 'blue', 'DATA', [
        (1, 'Transactional', ['PostgreSQL 16', '(Patroni HA)']), (1, 'Spatial', ['PostGIS', '(district maps)']),
        (1, 'Reporting', ['read replica', '(dashboards, MIS)']), (1, 'Documents', ['MinIO object store', '(AES-256)']),
        (1, 'Cache', ['Redis', '(sessions)']), (1, 'Backup', ['WAL archive +', 'daily full'])], ts=21)
    g.band(X, y, W, 95, 'gray')
    g.lines(X + LW / 2, y + 47, ['INFRA-', 'STRUCTURE'], 22, P['gray'][0], True, 1.2)
    g.rect(X + LW + 5, y + 8, W - LW - 20, 79, '#808080', '#FFFFFF', 3)
    g.lines(X + LW + 5 + (W - LW - 20) / 2, y + 47,
            ['BSDC 2.0 or MeitY-empanelled cloud, provisioned and paid for by the SI (incl. WAF, SIEM, EMS, backup tools)',
             'Kubernetes + VMs  |  separate DMZ, application, data and management zones  |  DR site priced as an option'], 20, TXT, False, 1.35)
    for my in marks:
        g.add(f'<polygon points="1138,{my - 9} 1156,{my - 9} 1147,{my + 9}" fill="{NAVY}"/>')
    g.text(1025, 1430, 'Module names follow RFP Clause 7.2 (17 modules, indicative); the final list is fixed in the approved SRS. Requests flow top to bottom.',
           19, '#808080', italic=True)
    return g


# ------------------------------------------------------------------ Figure 4
def fig4():
    g = SVG(2050, 1450)
    g.text(1025, 50, 'Deployment Architecture - Primary Site and Optional DR (Active-Passive)', 36, NAVY, True)
    ext = [(50, 390, ['Internet users', '(citizens, public portal,', 'QR card checks)']),
           (470, 470, ['Department officials (State HQ,', '38 districts) over Internet / SWAN', 'HTTPS + SMS OTP sign-in']),
           (970, 205, ['Field officers', '(Android app,', 'offline sync)']),
           (1210, 190, ['External', 'APIs (UIDAI,', 'SMS, e-Shram)'])]
    for x, w, t in ext:
        g.rect(x, 95, w, 110, '#808080', '#F2F2F2', 3)
        g.lines(x + w / 2, 150, t, 20, '#262626', True, 1.25)
    # primary site
    g.rect(35, 248, 1365, 1145, NAVY, '#FFFFFF', 5)
    g.text(65, 290, 'PRIMARY SITE  (BSDC 2.0 or MeitY-empanelled cloud, production)', 26, NAVY, True, 'start')
    # DMZ
    g.rect(58, 315, 1318, 145, P['red'][2], P['red'][1], 3)
    g.text(72, 345, 'PERIMETER / DMZ', 24, P['red'][0], True, 'start')
    for (x, w), t in zip(spread(80, 1356, [1] * 5, 18), [
            ['Anti-DDoS +', 'NGFW (HA)'], ['Load balancer', 'pair (HAProxy)'], ['WAF (ModSecurity)', '+ TLS 1.3'],
            ['Public portal', 'ingress (cached)'], ['Egress proxy', '(allow-list)']]):
        g.box(x, 362, w, 86, 'red', t, (), 20)
    # app zone
    g.rect(58, 480, 1318, 340, P['gold'][2], P['gold'][1], 3)
    g.text(72, 510, 'APPLICATION ZONE', 24, P['gold'][0], True, 'start')
    g.box(80, 522, 640, 282, 'gold', 'Kubernetes cluster', [
        '3 worker nodes (8 vCPU / 32 GB each)', '',
        'Namespaces: web & CMS | API services |', 'Keycloak | workers (Celery) | RabbitMQ |', 'Redis | exception & activity-log services', '',
        'Autoscaling, min 2 replicas per service,', 'rolling updates with zero downtime'], 25, 19)
    g.box(740, 522, 300, 130, 'gold', 'Background jobs', ['card PDFs, bulk reports,', 'SMS / e-mail, SLA timers'], 23, 18)
    g.box(1060, 522, 296, 130, 'gold', 'Public portal', ['CMS pages, QR', 'verification (read-only)'], 23, 18)
    g.box(740, 668, 616, 136, 'green', 'Integration adapters (egress only)', [
        'Aadhaar (AUA/KUA)  |  SMS  |  e-mail  |  e-Shram  |  payment', 'circuit breakers, time-outs, dead-letter queue'], 23, 18)
    # data zone
    g.rect(58, 842, 1318, 262, P['blue'][2], P['blue'][1], 3)
    g.text(72, 872, 'DATA ZONE  (no Internet route)', 24, P['blue'][0], True, 'start')
    for (x, w), (t, b) in zip(spread(80, 1356, [1] * 5, 18), [
            ('PostgreSQL 16', ['primary + sync', 'standby (Patroni),', 'PgBouncer, PostGIS']),
            ('Read replica', ['dashboards, MIS,', 'PDF / Excel exports']),
            ('MinIO object', ['4 nodes, erasure', 'coding, AES-256,', 'versioning']),
            ('Redis', ['sessions (one per', 'user per channel),', 'cache']),
            ('Backup repository', ['pgBackRest WAL', 'archive, daily full,', 'off-site copy'])]):
        g.box(x, 885, w, 205, 'blue', t, b, 22, 18)
    # mgmt
    g.rect(58, 1124, 1318, 252, P['purple'][2], P['purple'][1], 3)
    g.text(72, 1154, 'MANAGEMENT & SECURITY ZONE', 24, P['purple'][0], True, 'start')
    for (x, w), b in zip(spread(80, 1356, [1] * 5, 18), [
            ['Bastion host + MFA', '(DBA-only database', 'prompt, sessions', 'logged)'],
            ['Wazuh SIEM', '(real-time alerts,', 'correlation rules)'],
            ['Prometheus +', 'Grafana + Loki', 'EMS: SLA and', 'penalty reports'],
            ['CI/CD + Git +', 'image registry', '(signed, scanned', 'images)'],
            ['Backup server,', 'patch and package', 'mirror']]):
        g.box(x, 1168, w, 190, 'purple', None, b, 20, 19)
    # DR
    g.rect(1460, 248, 560, 1145, P['orange'][0], '#FFFFFF', 5, dash='22,12')
    g.text(1490, 285, 'DR SITE  (priced option)', 28, P['orange'][0], True, 'start')
    g.text(1490, 315, 'other seismic zone; RPO / RTO set at SRS', 19, P['orange'][0], False, 'start')
    g.box(1490, 340, 500, 130, 'red', 'Perimeter', ['DDoS, NGFW, LB, WAF', '(scaled down)'], 23, 19, fill=P['red'][3])
    g.box(1490, 500, 500, 190, 'gold', 'App cluster (warm)', ['~50% compute; same images', 'deployed by the pipeline;', 'scaled up on failover'], 23, 19, fill=P['gold'][3])
    g.box(1490, 840, 500, 250, 'blue', 'Data replicas (100%)', ['PostgreSQL async standby,', 'MinIO bucket replication,', 'backup copies'], 23, 19, fill=P['blue'][3])
    g.box(1490, 1168, 500, 190, 'purple', 'Mgmt & security', ['SIEM collector, bastion,', 'backup copy'], 23, 19, fill=P['purple'][3])
    g.arrow(1385, 600, 1478, 600, P['orange'][0], 4, dash='10,7')
    g.lines(1418, 560, ['image', 'sync'], 15, P['orange'][0], True, 1.15)
    g.arrow(1385, 965, 1478, 965, P['orange'][0], 6)
    g.lines(1418, 925, ['async', 'repl.'], 15, P['orange'][0], True, 1.15)
    for x in (245, 705, 1072):
        g.arrow(x, 207, x, 246, NAVY, 4)
    g.arrow(1305, 207, 1305, 246, '#808080', 4, both=True)
    g.arrow(717, 448, 717, 520, NAVY, 4)
    g.arrow(717, 806, 717, 884, NAVY, 4)
    g.text(1025, 1428, 'Non-production (separate, masked data): staging and UAT ~40% of production; development at SI premises. Base scope without DR: daily backup + continuous WAL archive, point-in-time recovery.',
           18, '#808080', italic=True)
    return g


# ------------------------------------------------------------------ Figure 5
def flow_cards(g, cards, y0, y1, cw=308, ch=255, x0=38, gap=33):
    """10 cards: 1-5 left to right on row y0, 6-10 right to left on row y1."""
    pos = []
    for i in range(5):
        pos.append((x0 + i * (cw + gap), y0))
    for i in range(5):
        pos.append((x0 + (4 - i) * (cw + gap), y1))
    for n, ((x, y), (c, title, body)) in enumerate(zip(pos, cards), 1):
        g.rect(x, y, cw, ch, P[c][0], P[c][3], 4)
        g.circle(x + 38, y + 38, 31, P[c][0], str(n), 26)
        g.text(x + 78, y + 47, title, 23, P[c][0], True, 'start')
        g.lines(x + cw / 2, y + 150, body, 21, TXT, False, 1.3)
    for i in range(4):
        x, y = pos[i]
        g.arrow(x + cw + 4, y + ch / 2, x + cw + gap - 4, y + ch / 2, '#555555', 5, head=13)
    x, y = pos[4]
    g.arrow(x + cw / 2, y + ch + 6, x + cw / 2, y1 - 12, '#555555', 5)
    for i in range(5, 9):
        x, y = pos[i]
        g.arrow(x - 4, y + ch / 2, x - gap + 4, y + ch / 2, '#555555', 5, head=13)
    return pos


def fig5():
    g = SVG(1750, 1130)
    g.text(875, 62, 'Example flow - a field officer registers a rescued child', 34, NAVY, True)
    cards = [
        ('green', 'Android app', ['Rescue recorded at', 'site with photo + GPS;', 'saved offline, encrypted']),
        ('red', 'WAF + gateway', ['On signal: sync; attack', 'filtering; token checked', '(Keycloak); rate limit']),
        ('gold', 'Registration', ['Mandatory fields and', 'duplicate check; unique', 'Child ID issued']),
        ('blue', 'Documents', ['Photos, rescue memo', 'scanned for viruses and', 'stored encrypted']),
        ('gold', 'Forward + lock', ['LEO forwards to LS;', 'record locks; 24 h', 'CWC clock shown']),
        ('orange', 'Event bus', ['"Case forwarded"', 'event published', '(outbox -> RabbitMQ)']),
        ('orange', 'Alerts', ['SMS + in-app to LS', 'and CWC; overdue', 'escalates to DM']),
        ('gold', 'LS verifies', ['Verified, or returned', 'for correction with', 'a logged reason']),
        ('gold', 'CWC inquiry', ['Inquiry, SIR and', 'placement order;', 'rehabilitation starts']),
        ('blue', 'Dashboards', ['Replica updated:', 'district and State', 'KPIs, MIS reports']),
    ]
    flow_cards(g, cards, 105, 512)
    g.rect(38, 852, 1672, 225, '#808080', '#F2F2F2', 3)
    g.text(875, 897, 'Running underneath every step', 26, '#404040', True)
    g.lines(875, 990, ['Every view and change written to the append-only audit trail  |  Logs and metrics sent to monitoring (SLA data)',
                       'Child, legal and health fields encrypted  |  Access limited to the officer\'s role and jurisdiction',
                       'Duplicate rescue of a known child is linked to the existing Child ID, not registered again'], 22, '#262626', False, 1.6)
    return g


# ------------------------------------------------------------------ Figure 6
def fig6():
    g = SVG(1750, 1300)
    g.text(875, 58, 'Case lifecycle - states, decisions and the parallel legal track', 33, NAVY, True)
    cards = [
        ('green', 'Rescue', ['LEO records rescue', '(web or offline app);', 'draft saved']),
        ('gold', 'Registered', ['Fields complete;', 'Child ID issued or', 'linked if repeat']),
        ('gold', 'Verification', ['Forwarded to LS;', 'record locked;', 'verify or return']),
        ('blue', 'CWC inquiry', ['Production within', '24 h; inquiry', 'and SIR']),
        ('blue', 'Order passed', ['One of four', 'placement', 'outcomes']),
        ('purple', 'Rehabilitation', ['Nodal officers enrol', 'in schemes; sanction', 'orders, DBT status']),
        ('purple', 'Card issued', ['CWC approves the', 'entitlement card;', 'QR verifiable']),
        ('purple', 'Monitoring', ['CCI / DCPU follow-', 'ups at 3, 6, 12 and', '24 months']),
        ('gray', 'Closure check', ['Closure criteria', 'met? If not, keep', 'monitoring']),
        ('gray', 'Closed', ['Read-only record;', 'legal track may', 'continue']),
    ]
    pos = flow_cards(g, cards, 140, 530, ch=245)
    # return-for-correction loop: from card 3 top back to card 2 top
    (x2, y2), (x3, _) = pos[1], pos[2]
    cx2, cx3 = x2 + 154, x3 + 154
    g.path_arrow(f'M {cx3} {y2 - 4} C {cx3} {y2 - 55}, {cx2} {y2 - 55}, {cx2} {y2 - 8}', (cx2, y2 - 4), 1.5708, P['red'][0], 4, '10,7')
    g.text((cx2 + cx3) / 2, y2 - 48, 'returned for correction (logged)', 19, P['red'][0], True)
    # closure check loop back to monitoring
    (x8, y8), (x9, _) = pos[7], pos[8]
    c8, c9 = x8 + 154, x9 + 154
    g.path_arrow(f'M {c9} {y8 + 249} C {c9} {y8 + 305}, {c8} {y8 + 305}, {c8} {y8 + 253}', (c8, y8 + 249), -1.5708, P['gray'][0], 4, '10,7')
    g.text((c8 + c9) / 2, y8 + 312, 'criteria not met', 19, '#595959', True)
    # legal track
    y = 865
    g.rect(38, y, 1672, 190, P['orange'][2], P['orange'][1], 3)
    g.text(58, y + 34, 'PARALLEL LEGAL TRACK - starts at registration, never blocks rehabilitation', 22, P['orange'][0], True, 'start')
    steps = [['FIR registered', '(Acts and sections)'], ['Investigation', '(CID / Police)'], ['Charge-sheet', 'filed'],
             ['Trial', 'outcome'], ['Compensation: notice', '-> recovered -> paid']]
    sp = spread(58, 1690, [1, 1, 1, 1, 1.35], 40)
    for i, ((x, w), t) in enumerate(zip(sp, steps)):
        g.box(x, y + 55, w, 115, 'orange', None, t, bsize=21, fill='#FFFFFF')
        if i < 4:
            g.arrow(x + w + 4, y + 112, sp[i + 1][0] - 4, y + 112, P['orange'][0], 4, head=12)
    # SLA band
    y = 1075
    g.rect(38, y, 1672, 95, P['red'][0], P['red'][3], 3)
    g.lines(875, y + 47, ['SLA timers on every state: overdue -> alert to the owner -> escalate to DM -> Labour Commissioner',
                          'States, transitions and timers are configuration (changed at SRS or in O&M without a rebuild)'], 21, P['red'][0], True, 1.45)
    g.rect(38, 1190, 1672, 70, '#808080', '#F2F2F2', 3)
    g.text(875, 1233, 'Every transition is written to the audit trail with who, when and why; dashboards show cases pending at each level.',
           21, '#404040')
    return g


# ------------------------------------------------------------------ Figure 7
def fig7():
    g = SVG(1750, 1150)
    g.text(875, 52, 'Technology stack map - which product sits in which layer', 33, NAVY, True)
    X, W, LW = 38, 1672, 250
    rows = [
        ('green', 'Channels', [['React + TypeScript', '(web portal)'], ['Flutter', '(Android; iOS option)'], ['i18next', '(Hindi / English)'], ['Leaflet', '(district maps)']]),
        ('red', 'Edge security', [['Anti-DDoS'], ['NGFW'], ['ModSecurity WAF', '(OWASP CRS)'], ['HAProxy / NGINX', '(load balancing)']]),
        ('blue', 'Access', [['NGINX ingress', '(API gateway)'], ['Keycloak', '(SSO, OTP 2FA, roles)']]),
        ('gold', ['Business &', 'enabling'], [['Python FastAPI', 'services'], ['Workflow & SLA', 'engine'], ['Celery', '(workers)'], ['WeasyPrint', '(card PDF + QR)'], ['Tesseract OCR', '(value-add)']]),
        ('orange', 'Messaging', [['RabbitMQ', '(events)'], ['Redis', '(cache, sessions)'], ['PgBouncer', '(pooling)'], ['Outbox relay', '(no lost events)']]),
        ('blue', 'Data', [['PostgreSQL 16', '+ Patroni'], ['PostGIS', '(spatial)'], ['Read replica', '(MIS)'], ['MinIO', '(documents)'], ['pgBackRest', '(backup)']]),
        ('gray', 'Platform', [['Kubernetes'], ['Docker + Harbor', '(registry)'], ['Helm'], ['GitLab CI', '(build, scans)']]),
        ('gray', ['Operations &', 'security'], [['Prometheus +', 'Grafana'], ['Loki', '(logs)'], ['Wazuh SIEM'], ['EMS', '(SLA reports)'], ['Bastion + MFA']]),
    ]
    y = 80
    for c, label, items in rows:
        layer_row(g, X, y, W, 108, c, label if isinstance(label, list) else [label],
                  [(1, None, it) for it in items], LW, 25, 9, 16, 22, 22)
        y += 120
    g.rect(X, y + 5, W, 88, NAVY, NAVY, 3)
    g.text(875, y + 58, 'Infrastructure: BSDC 2.0 or MeitY-empanelled cloud - production, staging / UAT, DR (option)', 25, '#FFFFFF', True)
    return g


FIGS = {'fig1': fig1, 'fig2': fig2, 'fig3': fig3, 'fig4': fig4, 'fig5': fig5, 'fig6': fig6, 'fig7': fig7}

EDGE = [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        r'C:\Program Files\Microsoft\Edge\Application\msedge.exe']


def render(name, g):
    OUT.mkdir(exist_ok=True)
    svg_path = OUT / f'{name}.svg'
    svg_path.write_text(g.svg(), encoding='utf-8')
    html = OUT / f'{name}.html'
    html.write_text(f'<!doctype html><html><head><meta charset="utf-8"><style>html,body{{margin:0;padding:0;overflow:hidden;background:#fff}}'
                    f'svg{{display:block}}</style></head><body>{g.svg()}</body></html>', encoding='utf-8')
    png = OUT / f'{name}.png'
    if png.exists():
        png.unlink()
    exe = next(e for e in EDGE if os.path.exists(e))
    subprocess.run([exe, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
                    f'--user-data-dir={OUT / ".profile"}', f'--window-size={g.w},{g.h}', '--force-device-scale-factor=1',
                    f'--screenshot={png}', html.resolve().as_uri()], check=True, timeout=120, capture_output=True)
    html.unlink()
    return png


if __name__ == '__main__':
    import shutil
    import sys
    names = sys.argv[1:] or list(FIGS)
    for n in names:
        print(render(n, FIGS[n]()))
    shutil.rmtree(OUT / '.profile', ignore_errors=True)
