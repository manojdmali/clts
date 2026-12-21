"""Print an HTML file to PDF with headless Edge (or Chrome) and optionally rasterise pages for checking.

Usage: python render.py input.html output.pdf [png_dir]
"""
import os
import subprocess
import sys
from pathlib import Path

BROWSERS = [
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
]


def print_pdf(html: Path, pdf: Path):
    exe = next((b for b in BROWSERS if os.path.exists(b)), None)
    if not exe:
        raise SystemExit('Edge or Chrome not found')
    if pdf.exists():
        pdf.unlink()
    profile = html.parent / '.render-profile'
    cmd = [exe, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--no-first-run',
           f'--user-data-dir={profile}', f'--print-to-pdf={pdf}', html.resolve().as_uri()]
    subprocess.run(cmd, check=True, timeout=180, capture_output=True)
    if not pdf.exists():
        raise SystemExit('PDF was not produced')


def rasterise(pdf: Path, out_dir: Path, dpi=80):
    import pymupdf
    out_dir.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(pdf)
    for i, page in enumerate(doc):
        page.get_pixmap(dpi=dpi).save(out_dir / f'page{i + 1:02d}.png')
    return doc.page_count


if __name__ == '__main__':
    html, pdf = Path(sys.argv[1]), Path(sys.argv[2])
    print_pdf(html, pdf)
    if len(sys.argv) > 3:
        print('pages:', rasterise(pdf, Path(sys.argv[3])))
    else:
        print('ok')
