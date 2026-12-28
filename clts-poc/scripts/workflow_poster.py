"""Draws the one-page workflow poster (A3, landscape).

python scripts/workflow_poster.py   ->  docs/workflow-poster.svg, .pdf and .png   (the last two need Microsoft Edge)
"""

import subprocess
import tempfile
from html import escape
from pathlib import Path

W, H = 2020, 1428
INK, SOFT, LINE, RED, AMBER = "#10243f", "#475569", "#475569", "#b91c1c", "#b45309"
out = []

# name, second line, top, bottom, strong colour, soft colour
LANES = {
    "leo": (["Labour", "Enforcement", "Officer (LEO)"], 160, 285, "#0369a1", "#f0f9ff"),
    "sys": (["The system", "(automatic)"], 285, 425, "#475569", "#f1f5f9"),
    "cwc": (["Child Welfare", "Committee", "(CWC)"], 425, 565, "#0a5a41", "#ecfaf3"),
    "cci": (["Child Care", "Institution", "(CCI)"], 565, 685, "#c2410c", "#fff7ed"),
    "sir": (["Probation", "Officer / Social", "Worker"], 685, 805, "#6d28d9", "#f5f3ff"),
    "nod": (["Department", "Nodal Officers"], 805, 925, "#a16207", "#fefce8"),
    "dm": (["DCPU and", "District", "Magistrate"], 925, 1065, "#1e3a8a", "#eff6ff"),
    "ls": (["Labour", "Superintendent", "/ LEO"], 1085, 1215, "#be123c", "#fff1f2"),
}
COLS = [(180, 385, "At the rescue"), (385, 575, "Immediately"), (575, 915, "Within 24 hours"), (915, 1105, "Day 1 to 2"),
        (1105, 1305, "Within 15 days"), (1305, 1635, "Within 4 months"), (1635, 1810, "Month 1 to 4+"), (1810, 2005, "Until age 18 and beyond")]
KEY_LIMITS = {"Within 24 hours", "Within 15 days", "Within 4 months", "Until age 18 and beyond"}


def text(x, y, value, size=14, weight=400, color=INK, anchor="start"):
    out.append(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{color}" text-anchor="{anchor}">{escape(value)}</text>')


def box(lane, x, y, w, h, title, lines, module="", number=0, kind="manual"):
    color = LANES[lane][3]
    dash = ' stroke-dasharray="7 4"' if kind == "auto" else ""
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#ffffff" stroke="{color}" stroke-width="2.2"{dash}/>')
    if kind == "approval":
        out.append(f'<rect x="{x + 4}" y="{y + 4}" width="{w - 8}" height="{h - 8}" rx="5" fill="none" stroke="{color}" stroke-width="1.2"/>')
    left = x + 11
    if number:
        out.append(f'<circle cx="{x + 4}" cy="{y + 4}" r="15" fill="{color}" stroke="#ffffff" stroke-width="2"/>')
        text(x + 4, y + 10, str(number), 17, 700, "#ffffff", "middle")
    text(left + (12 if number else 0), y + 22, title, 15, 700, color)
    for i, line in enumerate(lines):
        text(left, y + 41 + i * 17, line, 13.5)
    if module:
        text(left, y + h - 9, module, 12.5, 700, SOFT)


def diamond(cx, y, *lines, w=136, h=88):
    m = y + h / 2
    out.append(f'<path d="M{cx} {y} L{cx + w / 2} {m} L{cx} {y + h} L{cx - w / 2} {m} Z" fill="#fffbeb" stroke="{AMBER}" stroke-width="2.2"/>')
    for i, line in enumerate(lines):
        text(cx, m + 5 + (i - (len(lines) - 1) / 2) * 16, line, 13.5, 700, INK, "middle")


def arrow(path, color=LINE, dashed=False):
    dash = ' stroke-dasharray="7 5"' if dashed else ""
    out.append(f'<path d="{path}" fill="none" stroke="{color}" stroke-width="2.4"{dash} stroke-linejoin="round" marker-end="url(#{"r" if color == RED else "a"})"/>')


# --- heading, columns and lanes ---
text(24, 48, "Child Labour Tracking System: from rescue to a safe future", 34, 700)
text(24, 82, "Nine steps, who does each one, and by when. After step 2 the child's care (track A) and the legal action (track B) go on at the same time.", 18, 400, SOFT)
for x1, x2, label in COLS:
    key = label in KEY_LIMITS
    out.append(f'<rect x="{x1 + 2}" y="108" width="{x2 - x1 - 4}" height="42" rx="6" fill="{INK if key else "#e2e8f0"}"/>')
    text((x1 + x2) / 2, 135, label, 16 if x2 - x1 > 200 or len(label) < 18 else 14.5, 700, "#ffffff" if key else INK, "middle")
for names, top, bottom, strong, soft in LANES.values():
    out.append(f'<rect x="15" y="{top}" width="1990" height="{bottom - top}" fill="{soft}" stroke="#cbd5e1"/>')
    out.append(f'<rect x="15" y="{top}" width="150" height="{bottom - top}" fill="{strong}"/>')
    middle = (top + bottom) / 2 + 5
    for i, line in enumerate(names):
        text(90, middle + (i - (len(names) - 1) / 2) * 20, line, 16, 700, "#ffffff", "middle")

# --- connections, under the boxes ---
arrow("M282 272 V294")
arrow("M356 338 H392")
arrow("M567 340 H675 V436")
arrow("M480 408 V1150 H582")
arrow("M765 495 H775")
arrow("M912 495 H1010 V573")
arrow("M1010 495 H1205 V693")
arrow("M1205 795 V936")
arrow("M1137 980 H1099", RED)
arrow("M1273 980 H1312 V600 H1386 V543")
arrow("M1454 495 H1462")
arrow("M1545 440 V411")
arrow("M1722 408 V811")
arrow("M1722 921 V995 H1817")
arrow("M1907 935 V907")
arrow("M1907 815 V205 H379", RED, dashed=True)
for x in (765, 965, 1165, 1385):
    arrow(f"M{x} 1150 H{x + 17}")

# --- track A: the child's care ---
box("leo", 192, 173, 183, 99, "Add the child", ["Details, photo, place, ID.", "Works without a network"], "Field app: New rescue", 1)
diamond(282, 296, "Child ID", "already exists?", "", w=146, h=84)
text(282, 396, "Yes: keep the ID, flag it", 13.5, 700, RED, "middle")
text(282, 414, "No: create a new Child ID", 13.5, 700, INK, "middle")
box("sys", 395, 298, 172, 110, "Send to two offices", ["CWC and the Labour", "Superintendent get it at", "once, with an alert"], "Module: My work", 2, "auto")
box("cwc", 585, 440, 180, 110, "Verify the record", ["Meet and check the child,", "decide the stay for now,", "request the SIR"], "Verify the record", 3, "approval")
diamond(844, 451, "Record", "approved?")
text(776, 557, "No: LEO corrects, change kept", 13.5, 700, RED)
text(920, 486, "Yes", 14, 700, "#0a5a41")
box("cci", 925, 577, 170, 98, "Admit the child", ["Health check, food,", "attendance, care plan"], "Admit; Care note", 4)
box("sir", 1115, 697, 180, 98, "Investigate (SIR)", ["Family, school, reasons", "for work. File the report"], "Investigation report", 5)
diamond(1205, 940, "SIR filed in", "15 days?", h=80)
text(1277, 972, "Yes", 14, 700, "#0a5a41")
text(1205, 1050, "No: automatic escalation", 13.5, 700, RED, "middle")
out.append(f'<rect x="925" y="940" width="171" height="112" rx="8" fill="#fef2f2" stroke="{RED}" stroke-width="2.2"/>')
text(936, 962, "Late report alert", 15, 700, RED)
for i, line in enumerate(["Goes to the DCPU and", "District Magistrate until", "the report is filed"]):
    text(936, 981 + i * 17, line, 13.5)
text(936, 1042, "Module: Alerts", 12.5, 700, SOFT)
diamond(1386, 451, "Family or", "rehabilitation?", "")
text(1400, 578, "Back to the family,", 13.5, 700)
text(1400, 595, "or to an institution or fit person", 13.5, 700)
box("cwc", 1465, 440, 160, 110, "Final order", ["Review the SIR,", "pass the order,", "issue the card"], "Pass the final order", 7, "approval")
box("sys", 1465, 298, 335, 110, "QR card and department tasks", ["Digital Entitlement Card with a QR code. The public", "check hides personal details. Each approved benefit", "becomes a task for its department"], "Entitlement card; Department work queue", 0, "auto")
box("nod", 1645, 815, 155, 106, "Give benefits", ["School, health,", "money and schemes.", "Upload the proof"], "Give the benefits", 8)
box("dm", 1820, 935, 175, 126, "Follow up", ["With CWC and CCI:", "school, health, skills.", "Out of school: alert.", "Next visit is planned"], "Follow-up visit", 9)
diamond(1907, 818, "Rescued", "again?", w=130, h=86)
text(1897, 780, "No: visits go on", 13.5, 700, "#0a5a41", "end")
text(1897, 797, "until 18, then close", 13.5, 700, "#0a5a41", "end")
out.append('<rect x="700" y="190" width="700" height="30" fill="#f0f9ff"/>')
text(1050, 211, "Yes, rescued again: same Child ID, flagged as a failed rehabilitation, cause recorded. Back to step 1", 14.5, 700, RED, "middle")

# --- track B: legal action ---
B = [(585, 180, "File the FIR", ["FIR number, copy and", "sections of law"], "File the FIR"),
     (785, 180, "Recover money", ["Wages and compensation", "from the employer"], "Recover compensation"),
     (985, 180, "Track the funds", ["Labour relief and", "CM Relief Fund"], "Labour relief"),
     (1185, 200, "Court case", ["Case against the", "employer, fines. With CID"], "Court case"),
     (1405, 220, "Link the result", ["Every legal result is saved", "under the same Child ID"], "Case file")]
for i, (x, w, title, lines, module) in enumerate(B):
    box("ls", x, 1101, w, 98, title, lines, module, 6 if i == 0 else 0)
text(1650, 1140, "No fixed limit: runs beside steps 3 to 9", 15.5, 700, "#be123c")
text(1650, 1162, "and never holds up the child's care.", 15.5, 700, "#be123c")
for y, h, label, color in ((425, 640, "TRACK A: CHILD CARE AND REHABILITATION", "#0a5a41"), (1085, 130, "TRACK B: LEGAL", "#be123c")):
    out.append(f'<rect x="165" y="{y}" width="20" height="{h}" fill="{color}" opacity="0.16"/>')
    out.append(f'<text transform="translate(180 {y + h / 2}) rotate(-90)" font-size="{13.5 if h > 200 else 12.5}" font-weight="700" fill="{color}" text-anchor="middle">{label}</text>')
out.append(f'<rect x="15" y="1227" width="1990" height="40" rx="8" fill="{INK}"/>')
text(1010, 1253, "Both tracks update the same Child ID, so the child can be followed for years and a second rescue is noticed.", 18, 700, "#ffffff", "middle")

# --- key ---
text(24, 1298, "How to read the chart", 17, 700)
KEY = [(24, "manual", "Done by an officer"), (250, "approval", "Approval by the committee"), (520, "auto", "Automatic, by the system")]
for x, kind, label in KEY:
    dash = ' stroke-dasharray="7 4"' if kind == "auto" else ""
    out.append(f'<rect x="{x}" y="1312" width="42" height="26" rx="5" fill="#ffffff" stroke="{INK}" stroke-width="2"{dash}/>')
    if kind == "approval":
        out.append(f'<rect x="{x + 4}" y="1316" width="34" height="18" rx="3" fill="none" stroke="{INK}"/>')
    text(x + 52, 1331, label, 15)
out.append(f'<path d="M45 1352 L68 1367 L45 1382 L22 1367 Z" fill="#fffbeb" stroke="{AMBER}" stroke-width="2"/>')
text(76, 1372, "Decision", 15)
out.append(f'<rect x="250" y="1354" width="42" height="26" rx="5" fill="#fef2f2" stroke="{RED}" stroke-width="2"/>')
text(302, 1372, "Alert or escalation", 15)
text(520, 1372, "Bold grey words in a box: the screen used", 15, 700, SOFT)
text(900, 1298, "Automatic notifications", 17, 700)
for i, line in enumerate(["New record: committee and Labour Superintendent", "Child placed: the institution. Report filed: the committee", "Order passed: each department with a benefit to give", "Late work, a missed visit or a school dropout: an alert"]):
    text(900, 1322 + i * 21, "•  " + line, 15)
text(1390, 1298, "Time limits", 17, 700)
for i, line in enumerate(["24 hours: the child is before the committee", "15 days: investigation report, from that day", "4 months: final order, from that day", "Until 18 and beyond: follow-up visits"]):
    text(1390, 1322 + i * 21, "•  " + line, 15)
text(24, 1414, "These time limits are proposed. The Department must confirm them against the law before use.   DCPU: District Child Protection Unit. SIR: Social Investigation Report. In the demo, the DCPU login files the SIR.", 13.5, 400, SOFT)

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Segoe UI, Noto Sans, Arial, sans-serif" role="img" aria-label="Swimlane chart of the nine steps of a child's case, by role and time limit">
<defs>{"".join(f'<marker id="{i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="{c}"/></marker>' for i, c in (("a", LINE), ("r", RED)))}</defs>
<rect width="{W}" height="{H}" fill="#ffffff"/>
{chr(10).join(out)}
</svg>
"""
docs = Path(__file__).resolve().parent.parent / "docs"
docs.mkdir(exist_ok=True)
(docs / "workflow-poster.svg").write_text(svg, encoding="utf-8", newline="\n")

edge = next((p for p in (Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"), Path("C:/Program Files/Microsoft/Edge/Application/msedge.exe")) if p.exists()), None)
if edge:
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page = Path(tmp) / "poster.html"
        page.write_text(f'<!doctype html><meta charset="utf-8"><title>CLTS workflow poster</title><style>@page{{size:420mm 297mm;margin:0}}html,body{{margin:0}}svg{{display:block;width:100vw}}@media print{{svg{{width:420mm;height:296.5mm}}}}</style>{svg}', encoding="utf-8")
        base = [str(edge), "--headless", "--disable-gpu", f"--user-data-dir={tmp}/profile"]
        subprocess.run([*base, "--no-pdf-header-footer", f"--print-to-pdf={docs / 'workflow-poster.pdf'}", page.as_uri()], check=True, capture_output=True, timeout=60)
        subprocess.run([*base, "--hide-scrollbars", f"--window-size={W},{H}", "--force-device-scale-factor=2", f"--screenshot={docs / 'workflow-poster.png'}", page.as_uri()], check=True, capture_output=True, timeout=60)
print("saved in", docs)
