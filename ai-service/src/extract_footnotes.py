
import json
import re
from pathlib import Path

import pymupdf


BASE_DIR = Path(__file__).resolve().parent.parent

PDF_PATH = BASE_DIR / "data" / "raw" / "A2019-35.pdf"
OUTPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_footnotes.json"
)

doc = pymupdf.open(PDF_PATH)

# PDF page 6 contains territorial and commencement notes.
page_6_text = doc[5].get_text("text")

start = page_6_text.find("*. Vide Notifn.")
end = page_6_text.find("IndiaCode", start)

if start == -1 or end == -1:
    raise ValueError("Could not reliably locate footnotes on PDF page 6.")

page_6_notes = page_6_text[start:end].strip()

commencement_start = re.search(
    r"\n\s*1\.\s*20th July",
    page_6_notes
)

if not commencement_start:
    raise ValueError("Could not locate commencement footnote on page 6.")

territorial_text = page_6_notes[:commencement_start.start()].strip()
commencement_text = page_6_notes[commencement_start.start():].strip()

# PDF page 28 contains two amendment notes.
page_28_text = doc[27].get_text("text")

amendment_1 = re.search(
    r"1\.\s*Ins\.\s+by Act 33 of 2021[^\n]*",
    page_28_text
)

amendment_2 = re.search(
    r"2\.\s*Subs\.\s+by Act 17 of 2026[^\n]*",
    page_28_text
)

if not amendment_1 or not amendment_2:
    raise ValueError("Could not reliably locate both amendment notes.")

records = [
    {
        "footnote_id": "CPA2019-FN-001",
        "act": "Consumer Protection Act, 2019",
        "footnote_marker": "*",
        "footnote_type": "territorial_application",
        "footnote_text": territorial_text,
        "source_pdf_page": 6,
        "linked_provisions": [],
        "link_confidence": "act_wide",
        "source_basis": "Original PDF footnote"
    },
    {
        "footnote_id": "CPA2019-FN-002",
        "act": "Consumer Protection Act, 2019",
        "footnote_marker": "1",
        "footnote_type": "commencement",
        "footnote_text": commencement_text,
        "source_pdf_page": 6,
        "linked_provisions": [],
        "link_confidence": "multiple_provisions_explicitly_listed",
        "source_basis": "Original PDF commencement note"
    },
    {
        "footnote_id": "CPA2019-FN-003",
        "act": "Consumer Protection Act, 2019",
        "footnote_marker": "1",
        "footnote_type": "amendment",
        "footnote_text": amendment_1.group(0).strip(),
        "source_pdf_page": 28,
        "linked_provisions": [
            {
                "section": 55,
                "subsection": "1A"
            }
        ],
        "link_confidence": "high",
        "source_basis": "Superscript marker positioned immediately before subsection (1A)"
    },
    {
        "footnote_id": "CPA2019-FN-004",
        "act": "Consumer Protection Act, 2019",
        "footnote_marker": "2",
        "footnote_type": "amendment",
        "footnote_text": amendment_2.group(0).strip(),
        "source_pdf_page": 28,
        "linked_provisions": [
            {
                "section": 55,
                "subsection": "1A"
            }
        ],
        "link_confidence": "high",
        "source_basis": "Superscript marker positioned immediately before subsection (1A)"
    }
]

doc.close()

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

with open(OUTPUT_PATH, "w", encoding="utf-8") as file:
    json.dump(records, file, indent=4, ensure_ascii=False)

print("FOOTNOTE EXTRACTION REPORT")
print("=" * 50)
print("Total footnote records:", len(records))

for record in records:
    print(
        record["footnote_id"],
        "|",
        record["footnote_type"],
        "| PDF page:",
        record["source_pdf_page"]
    )

print("\nOUTPUT:", OUTPUT_PATH)
print("Footnote extraction completed.")

