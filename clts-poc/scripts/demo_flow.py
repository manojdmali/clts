"""Draws the flow chart of the demo guide.   python scripts/demo_flow.py   ->  docs/demo-flow.svg"""

from html import escape
from pathlib import Path

W, H = 980, 1200
CX = 380  # centre of the main column
GREEN, INK, LINE, AMBER = "#0b5c40", "#10233f", "#64748b", "#b45309"
out = []


def text(x, y, value, size=15, weight=400, color=INK, anchor="middle"):
    out.append(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{color}" text-anchor="{anchor}">{escape(value)}</text>')


def box(x, y, w, title, *lines, fill="#ffffff", stroke=GREEN):
    h = 34 + 20 * len(lines)
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
    text(x + w / 2, y + 23, title, 15, 700, stroke)
    for i, line in enumerate(lines):
        text(x + w / 2, y + 44 + i * 20, line, 14)
    return y + h


def pill(y, label):
    out.append(f'<rect x="{CX - 110}" y="{y}" width="220" height="40" rx="20" fill="{INK}"/>')
    text(CX, y + 26, label, 15, 700, "#ffffff")
    return y + 40


def diamond(y, *lines):
    out.append(f'<path d="M{CX} {y} L{CX + 125} {y + 45} L{CX} {y + 90} L{CX - 125} {y + 45} Z" fill="#fffbeb" stroke="{AMBER}" stroke-width="2"/>')
    for i, line in enumerate(lines):
        text(CX, y + 50 + (i - (len(lines) - 1) / 2) * 18, line, 14, 700)
    return y + 90


def arrow(path, label="", at=(0, 0), dashed=False):
    dash = ' stroke-dasharray="6 5"' if dashed else ""
    out.append(f'<path d="{path}" fill="none" stroke="{LINE}" stroke-width="2"{dash} marker-end="url(#a)"/>')
    if label:
        text(*at, label, 14, 700, AMBER)


def down(y1, y2, label=""):
    arrow(f"M{CX} {y1} V{y2 - 3}", label, (CX + 24, (y1 + y2) / 2 + 4))


BX, BW = CX - 190, 380
LX, RX, SW = 30, 640, 310  # the tracks on each side
y = pill(20, "Child is rescued")
down(y, 90)
y = box(BX, 90, BW, "1. Labour Enforcement Officer", "Records the rescue on the phone, also offline.", "A known child keeps the first Child ID")
down(y, 194)
y = box(BX, 194, BW, "2. The system sends it to two offices at once", "Committee: provisional record, for care", "Labour Superintendent: FIR and enforcement")
down(y, 298)
arrow(f"M{BX + BW} 231 H{RX + SW / 2} V435", "B. Legal action", (RX + SW / 2, 220))
y = box(BX, 298, BW, "3. Child Welfare Committee, within 24 hours", "Meets the child, checks and locks the record,", "places the child for now, requests the SIR")
down(y, 438)
arrow(f"M{BX} 335 H{LX + 75} V435", "If in shelter", (LX + 75, 324))
box(LX, 438, 140, "4. Institution", "Admission,", "health, care", "plan, daily", "attendance")
y = box(BX, 438, BW, "5. Investigate the family (SIR), 15 days", "Probation Officer, Child Welfare Officer or", "Social Worker visits family and school.", "Late: alert to the District Magistrate")
box(RX, 438, SW, "6. Labour Superintendent, CID", "FIR, prosecution, wages,", "compensation and relief fund.", "Runs on until paid and decided", stroke=AMBER)
down(y, 572)
y = diamond(572, "Transfer to another", "district?")
box(RX, 590, SW, "Committee of the other district", "Takes over the case", stroke=LINE)
arrow(f"M{CX + 125} 617 H{RX - 3}", "Yes", ((CX + 125 + RX) / 2, 607))
down(y, 700, "No")
y = box(BX, 700, BW, "7. Child Welfare Committee, within 4 months", "Reviews the report, passes the final order.", "The QR entitlement card is issued with it")
down(y, 804)
y = box(BX, 804, BW, "8. Education, Health, Social Welfare", "Each department enrols the child in its schemes", "and adds the proof, about month 1 to 4")
down(y, 908)
visit = 908
y = box(BX, visit, BW, "9. Follow up to the age of 18", "Child Protection Unit visits; school, health, skills.", "Rescued again: flagged, and the cause recorded")
down(y, 1012)
y = diamond(1012, "Is all support", "complete?")
arrow(f"M{CX - 125} 1057 H110 V{visit + 37} H{BX - 3}", "No: visit again", (180, 1047))
down(y, 1140, "Yes")
pill(1140, "Case closed")
box(RX, 804, SW, "Who watches", "District Magistrate and SCPS: view only.", "Labour Commissioner: recommends,", "and the office answers", stroke=LINE)

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Segoe UI, Noto Sans, Arial, sans-serif" role="img" aria-label="Flow chart of a child's case, from rescue to closing">
<defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="{LINE}"/></marker></defs>
<rect width="{W}" height="{H}" fill="#ffffff"/>
{chr(10).join(out)}
</svg>
"""
target = Path(__file__).resolve().parent.parent / "docs" / "demo-flow.svg"
target.parent.mkdir(exist_ok=True)
target.write_text(svg, encoding="utf-8", newline="\n")
print(target)
