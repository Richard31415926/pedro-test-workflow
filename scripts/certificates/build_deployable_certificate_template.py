#!/usr/bin/env python3
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile

try:
    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LTTextContainer, LTTextLine
except ModuleNotFoundError as error:
    raise SystemExit(
        "This script requires pdfminer.six. Install it with: python3 -m pip install --user pdfminer.six"
    ) from error

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / 'resources' / 'certificates' / 'PEDro training certificate template final.docx'
OUT_DIR = ROOT / 'assets' / 'certificates'
TMP_DIR = ROOT / 'storage' / 'certificates' / '_template_build'

PROBE_VALUES = {
    'name': 'NAME PROBE',
    'reason': 'REASON PROBE',
    'day': '28',
    'month': 'May',
    'year': '2026',
}

LAYOUT = {
    'name': {'font': 'bold', 'fontSize': 18, 'clearWidth': 500, 'clearHeight': 34},
    'reason': {'font': 'bold', 'fontSize': 18, 'clearWidth': 500, 'clearHeight': 34},
    'dateLine': {'font': 'regular', 'fontSize': 18, 'clearWidth': 320, 'clearHeight': 34},
}


def replace_merge_field(xml: str, field_name: str, value: str) -> str:
    token = f'«{field_name}»'
    if token not in xml:
        raise RuntimeError(f'Field {field_name!r} not found in certificate template')
    return xml.replace(token, value)


def strip_mail_merge(settings_xml: str) -> str:
    return re.sub(r'<w:mailMerge>.*?</w:mailMerge>', '', settings_xml, flags=re.S)


def build_docx(output_path: Path, replacements: dict[str, str]) -> None:
    with ZipFile(TEMPLATE, 'r') as zin:
        with ZipFile(output_path, 'w') as zout:
            for item in zin.infolist():
                data = zin.read(item.filename)
                if item.filename == 'word/document.xml':
                    xml = data.decode('utf-8')
                    for field_name, value in replacements.items():
                        xml = replace_merge_field(xml, field_name, value)
                    data = xml.encode('utf-8')
                elif item.filename == 'word/settings.xml':
                    xml = strip_mail_merge(data.decode('utf-8'))
                    data = xml.encode('utf-8')
                zout.writestr(item, data)


def export_pdf_with_word(input_docx: Path, output_pdf: Path) -> None:
    script = f'''
set inputAlias to POSIX file "{input_docx}" as alias
set outputPath to POSIX file "{output_pdf}" as text
tell application "Microsoft Word"
  open inputAlias
  delay 1
  save as document 1 file name outputPath file format format PDF
  close document 1 saving no
end tell
'''
    subprocess.run(['osascript', '-e', script], check=True)


def collect_probe_positions(pdf_path: Path) -> dict:
    found = {}
    for page_layout in extract_pages(str(pdf_path)):
        page_width = float(page_layout.width)
        page_height = float(page_layout.height)
        for element in page_layout:
            if isinstance(element, LTTextContainer):
                for line in element:
                    if isinstance(line, LTTextLine):
                        text = line.get_text().strip()
                        bbox = tuple(float(x) for x in line.bbox)
                        if text == PROBE_VALUES['name']:
                            found['name'] = bbox
                        elif text == PROBE_VALUES['reason']:
                            found['reason'] = bbox
                        elif text == f"on {PROBE_VALUES['day']} {PROBE_VALUES['month']} {PROBE_VALUES['year']}":
                            found['dateLine'] = bbox
        if found:
            found['pageWidth'] = page_width
            found['pageHeight'] = page_height
            break

    required = {'name', 'reason', 'dateLine', 'pageWidth', 'pageHeight'}
    missing = required - set(found)
    if missing:
        raise RuntimeError(f'Missing probe positions: {sorted(missing)}')

    layout = {
        'pageWidth': found['pageWidth'],
        'pageHeight': found['pageHeight'],
        'fields': {},
    }

    for key in ('name', 'reason', 'dateLine'):
        bbox = found[key]
        config = LAYOUT[key]
        layout['fields'][key] = {
            'centerX': (bbox[0] + bbox[2]) / 2,
            'baselineY': bbox[1],
            'font': config['font'],
            'fontSize': config['fontSize'],
            'clearWidth': config['clearWidth'],
            'clearHeight': config['clearHeight'],
        }

    return layout


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    probe_docx = TMP_DIR / 'probe.docx'
    probe_pdf = TMP_DIR / 'probe.pdf'
    probe_docx.unlink(missing_ok=True)
    probe_pdf.unlink(missing_ok=True)

    build_docx(probe_docx, PROBE_VALUES)
    export_pdf_with_word(probe_docx, probe_pdf)

    layout = collect_probe_positions(probe_pdf)
    background_pdf = OUT_DIR / 'pedro-certificate-base.pdf'
    layout_json = OUT_DIR / 'pedro-certificate-layout.json'

    background_pdf.write_bytes(probe_pdf.read_bytes())
    layout_json.write_text(json.dumps(layout, indent=2), encoding='utf-8')

    print(background_pdf)
    print(layout_json)


if __name__ == '__main__':
    main()
