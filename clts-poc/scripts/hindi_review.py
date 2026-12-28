"""Hindi review workbook.

  python scripts/hindi_review.py export <file.xlsx>   write every line for the reviewer
  python scripts/hindi_review.py apply  <file.xlsx>   put the reviewer's corrections into the app

Only the "Your correction" column is read back. A correction that loses a {{placeholder}} is refused and listed.
"""

import json
import re
import sys
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

SRC = Path(__file__).resolve().parent.parent / "src"
DATA = ("schemes", "acts")

PUBLIC = {"cms", "track", "app", "banner", "verify"}
OFFICE = {
    "admin", "users", "settings", "status_admin", "masters", "access", "audit", "reports", "dash", "arch",
    "cumulative", "legacy", "registers", "institutionKind", "field", "mobile", "search", "queue",
}
SHEETS = ("1 Officer screens", "2 Admin and reports", "3 Public page")
AREAS = {
    "common": "Used everywhere", "nav": "Menu", "roles": "Role names", "status": "Case stages", "next": "Next step", "duty": "Next step",
    "step": "Next step", "childwork": "Everyone's work", "work": "My work", "login": "Sign in", "otp": "Sign in", "session": "Sign out", "case": "Child's record",
    "form": "Registration form", "errors": "Registration form", "profile": "Profile and family", "cwc": "Committee order",
    "legal": "Legal", "prosecution": "Legal", "rehab": "Benefits", "dbt": "Benefits", "converge": "Benefits", "dept": "Benefits",
    "cci": "Care notes", "dcpu": "Follow-up visits", "visitKind": "Follow-up visits", "livingWith": "Follow-up visits",
    "recommend": "Recommendations", "closure": "Closing a case", "compStatus": "Compensation", "relief": "Labour relief",
    "production": "Production", "sir": "Investigation report", "finalOrder": "Committee order", "institution": "Committee order",
    "placement": "Committee order", "card": "Entitlement card", "idcard": "Entitlement card", "alerts": "Alerts", "flash": "Messages after saving",
    "table": "Lists", "files": "Documents", "photo": "Photograph", "cms": "Public page", "track": "Public page", "app": "Public page",
    "banner": "Public page", "verify": "Card check page", "admin": "Administrator", "users": "Users", "settings": "Settings",
    "status_admin": "System status", "masters": "Master data", "access": "Role access", "audit": "Activity log", "reports": "Reports",
    "dash": "Overview", "arch": "Technical page", "field": "Phone app", "mobile": "Phone app", "registers": "Registers",
    "cumulative": "Overview", "legacy": "Overview", "institutionKind": "Master data", "search": "Search", "queue": "Overview",
    "schemes": "Schemes", "acts": "Acts",
}

# (what it means, used now, other word, why it is asked)
TERMS = [
    ("Labour Enforcement Officer (LEO)", "{leo}", "श्रम प्रवर्तन पदाधिकारी", "Which post name does the department use, in Hindi and in English (Extension or Enforcement)?"),
    ("Labour Superintendent", "{ls}", "", "Is this the name used on office orders?"),
    ("Child Care Institution", "{cci}", "बाल देखरेख संस्था", "Which one is used in the Juvenile Justice Act papers?"),
    ("Rescue", "बचाव", "विमुक्ति", "Some reports used the second word. All screens now use the first."),
    ("Record", "अभिलेख", "रिकॉर्ड", "Both were used. All screens now use the first. Is it easy enough for field officers?"),
    ("Entitlement card", "हकदारी कार्ड", "पात्रता कार्ड", "Both were used. All screens now use the first."),
    ("Fit person", "योग्य व्यक्ति", "उपयुक्त व्यक्ति", "Which one is used in the Act and in committee orders?"),
    ("Social investigation report", "सामाजिक जाँच रिपोर्ट", "सामाजिक अन्वेषण रिपोर्ट", "Which one is on the official form?"),
    ("Production before the committee", "प्रस्तुति", "पेशी", "Which one do the committee's papers use?"),
    ("Follow-up", "अनुवर्तन", "अनुश्रवण", "Which one do the child protection units use?"),
    ("Placement order", "{order}", "नियोजन आदेश", "The present word is plain Hindi. What do committee orders call it?"),
    ("Employer", "नियोजक", "नियोक्ता", "Both were used. All screens now use the first."),
    ("FIR", "प्राथमिकी", "एफआईआर", "Both are still used. Which one should every screen use?"),
    ("Child ID", "बच्चे की पहचान संख्या", "बाल आईडी", "Both are still used. Which one should every screen use?"),
    ("Draft", "{draft}", "प्रारूप", "Which one is clearer to officers?"),
    ("Benefit", "लाभ", "योजना", "The first is what the child receives, the second is the scheme. Is the difference clear?"),
]

HEAD = PatternFill("solid", fgColor="0A5A41")
FILL_IN = PatternFill("solid", fgColor="FFF7D6")
LINE = Border(bottom=Side(style="thin", color="D9DEE5"))


def flat(tree, prefix=""):
    for key, value in tree.items():
        if isinstance(value, dict):
            yield from flat(value, f"{prefix}{key}.")
        else:
            yield f"{prefix}{key}", value


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def lines():
    """(sheet number, area, English, Hindi, keys). The same pair of texts is listed once."""
    en = dict(flat(read(SRC / "i18n/en.json")))
    hi = dict(flat(read(SRC / "i18n/hi.json")))
    found = {}
    for key, text in hi.items():
        if key.endswith("_one") and hi.get(key[:-4] + "_other") == text:
            found_key = key[:-4] + "_other"
        else:
            found_key = key
        top = key.split(".")[0]
        sheet = 2 if top in PUBLIC else 1 if top in OFFICE else 0
        found.setdefault((en[found_key], text), [sheet, AREAS.get(top, top), []])
        entry = found[(en[found_key], text)]
        entry[0] = min(entry[0], sheet)
        entry[2].append(key)
    for name in DATA:
        for item in read(SRC / f"data/{name}.json"):
            for field in ("name", "reason"):
                if item.get(f"{field}Hi"):
                    found.setdefault((item[field], item[f"{field}Hi"]), [0, AREAS[name], []])[2].append(f"data:{name}:{item['id']}:{field}Hi")
    return [(sheet, area, a, b, keys) for (a, b), (sheet, area, keys) in found.items()]


def style(sheet, widths, head_row):
    for column, width in widths.items():
        sheet.column_dimensions[column].width = width
    for cell in sheet[head_row]:
        cell.font = Font(name="Arial", bold=True, color="FFFFFF")
        cell.fill = HEAD
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    for row in sheet.iter_rows(min_row=head_row + 1):
        for cell in row:
            hindi = any("\u0900" <= ch <= "\u097f" for ch in str(cell.value or ""))
            cell.font = Font(name="Nirmala UI" if hindi else "Arial", size=11 if hindi else 10)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = LINE
    sheet.freeze_panes = f"A{head_row + 1}"
    sheet.page_setup.orientation = "landscape"
    sheet.page_setup.paperSize = sheet.PAPERSIZE_A4
    sheet.page_setup.fitToHeight = 0
    sheet.sheet_properties.pageSetUpPr.fitToPage = True
    sheet.print_title_rows = f"{head_row}:{head_row}"


def export(path):
    book = Workbook()
    hi = dict(flat(read(SRC / "i18n/hi.json")))
    names = {"leo": hi["roles.leo"], "ls": hi["roles.ls"], "cci": hi["roles.cci"], "order": "ठहराने का आदेश", "draft": hi["status.draft"]}
    rows = lines()

    start = book.active
    start.title = "Start here"
    start.append(["Hindi review, Child Labour Tracking System"])
    for text in (
        "1. Begin with the sheet \"Terms to decide\". Each answer changes many lines.",
        "2. Then read sheet 1. Officers see these lines every day. Sheets 2 and 3 can follow later.",
        "3. Write only in the yellow columns. If a line is right, leave it empty.",
        "4. In \"Your correction\", write the full new line, not only the changed word.",
        "5. Keep every part in double braces exactly as it is, for example {{count}} or {{name}}. The system puts a number or a name there.",
        "6. Prefer the word an officer says at work over a literary one.",
        "Example. English: Save visit. Hindi now: भेंट सहेजें. Your correction: मुलाकात सहेजें. Remark: more common in our office.",
    ):
        start.append([text])
    start.append([])
    for number, title in enumerate(SHEETS):
        start.append([f"{title}: {sum(1 for row in rows if row[0] == number)} lines"])
    start.append(["Reviewed by:                                        Date:"])
    start.column_dimensions["A"].width = 115
    for row in start.iter_rows():
        row[0].font = Font(name="Nirmala UI", size=11)
        row[0].alignment = Alignment(wrap_text=True, vertical="top")
    start["A1"].font = Font(name="Arial", size=16, bold=True, color="0A5A41")

    terms = book.create_sheet("Terms to decide")
    terms.append(["English", "Used now", "Other word", "Question", "Your choice", "Remark"])
    for english, now, other, why in TERMS:
        terms.append([english, now.format(**names), other, why, None, None])
    style(terms, {"A": 32, "B": 30, "C": 28, "D": 52, "E": 30, "F": 30}, 1)

    for number, title in enumerate(SHEETS):
        sheet = book.create_sheet(title)
        sheet.append(["No.", "Screen", "English", "Hindi now", "Your correction", "Remark", "Code (do not change)"])
        count = 0
        for _, area, english, hindi, keys in sorted((row for row in rows if row[0] == number), key=lambda row: row[1]):
            count += 1
            sheet.append([count, area, english, hindi, None, None, " ".join(keys)])
        style(sheet, {"A": 6, "B": 20, "C": 48, "D": 48, "E": 42, "F": 24, "G": 18}, 1)
        sheet.auto_filter.ref = f"A1:G{count + 1}"
        for row in sheet.iter_rows(min_row=2, min_col=7, max_col=7):
            row[0].font = Font(name="Arial", size=8, color="8A94A3")
            row[0].alignment = Alignment(vertical="top")
    for sheet in book.worksheets[1:]:
        first = "E"
        for cell in (*sheet[first][1:], *sheet["F"][1:]):
            cell.fill = FILL_IN
    book.save(path)
    print(f"{len(rows)} lines written to {path}")


def apply(path):
    hi_path = SRC / "i18n/hi.json"
    tree = read(hi_path)
    data = {name: read(SRC / f"data/{name}.json") for name in DATA}
    slots = lambda text: sorted(re.findall(r"{{\s*\w+\s*}}|\$t\([^)]*\)", text))
    changed, refused = 0, []
    touched = set()
    book = load_workbook(path, data_only=True)
    for title in SHEETS:
        for number, _, _, hindi, correction, _, codes in book[title].iter_rows(min_row=2, max_col=7, values_only=True):
            text = str(correction or "").strip()
            if not text or text == hindi:
                continue
            for code in codes.split():
                if code.startswith("data:"):
                    _, name, item_id, field = code.split(":")
                    next(item for item in data[name] if item["id"] == item_id)[field] = text
                    touched.add(name)
                    changed += 1
                    continue
                *path_keys, last = code.split(".")
                node = tree
                for key in path_keys:
                    node = node[key]
                if slots(node[last]) != slots(text):
                    refused.append(f"{title}, line {number}: keep {' '.join(slots(node[last])) or 'the line free of braces'}")
                    continue
                node[last] = text
                changed += 1
    save = lambda where, value: where.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    save(hi_path, tree)
    for name in touched:
        save(SRC / f"data/{name}.json", data[name])
    print(f"{changed} texts changed")
    for line in dict.fromkeys(refused):
        print("Not applied:", line)
    for english, now, _, _, choice, remark in book["Terms to decide"].iter_rows(min_row=2, max_col=6, values_only=True):
        if choice or remark:
            print(f"Term to change by hand: {english}: {now} -> {choice or ''} {remark or ''}")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("export", "apply"):
        sys.exit(__doc__)
    (export if sys.argv[1] == "export" else apply)(sys.argv[2])
