
import json
import re
from pathlib import Path

import pymupdf


BASE_DIR = Path(__file__).resolve().parent.parent

PDF_PATH = BASE_DIR / "data" / "raw" / "A2019-35.pdf"
JSON_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_footnotes.json"
)


def normalize(text):
    return re.sub(r"\s+", " ", text).strip()


with open(JSON_PATH, "r", encoding="utf-8") as file:
    records = json.load(file)

doc = pymupdf.open(PDF_PATH)

errors = []

expected_ids = {
    "CPA2019-FN-001",
    "CPA2019-FN-002",
    "CPA2019-FN-003",
    "CPA2019-FN-004"
}

actual_ids = {record.get("footnote_id") for record in records}

if len(records) != 4:
    errors.append(f"Expected 4 records, found {len(records)}")

if actual_ids != expected_ids:
    errors.append("Footnote IDs do not match expected IDs")

# Check required fields and original PDF text.
for record in records:
    required_fields = [
        "footnote_id",
        "act",
        "footnote_marker",
        "footnote_type",
        "footnote_text",
        "source_pdf_page",
        "linked_provisions",
        "link_confidence",
        "source_basis"
    ]

    for field in required_fields:
        if field not in record or record[field] is None:
            errors.append(
                f"{record.get('footnote_id')}: missing field {field}"
            )

    page_number = record.get("source_pdf_page")

    if not isinstance(page_number, int) or not 1 <= page_number <= len(doc):
        errors.append(
            f"{record.get('footnote_id')}: invalid PDF page"
        )
        continue

    original_page_text = normalize(
        doc[page_number - 1].get_text("text")
    )

    footnote_text = normalize(record.get("footnote_text", ""))

    if not footnote_text:
        errors.append(
            f"{record.get('footnote_id')}: empty footnote text"
        )
    elif footnote_text not in original_page_text:
        errors.append(
            f"{record.get('footnote_id')}: text not found on source page"
        )

# Check territorial application note.
territorial = normalize(records[0]["footnote_text"])

for term in ["Jammu and Kashmir", "Ladakh"]:
    if term not in territorial:
        errors.append(f"Territorial note missing: {term}")

# Check both commencement dates and notifications.
commencement = records[1]["footnote_text"]

for term in [
    "20th July, 2020",
    "24th July, 2020",
    "S.O. 2351(E)",
    "S.O. 2421(E)"
]:
    if term not in commencement:
        errors.append(f"Commencement note missing: {term}")

# Check amendment records and their provision links.
for record in records[2:]:
    linked = record["linked_provisions"]

    if linked != [{"section": 55, "subsection": "1A"}]:
        errors.append(
            f"{record['footnote_id']}: incorrect provision link"
        )

doc.close()

print("FOOTNOTE VALIDATION REPORT")
print("=" * 55)
print("Records:", len(records))
print("Unique IDs:", len(actual_ids))
print("Source PDF text checks completed.")
print("Commencement date checks completed.")
print("Amendment provision-link checks completed.")

if errors:
    print("\nVALIDATION ERRORS")
    for error in errors:
        print("-", error)

    print("\nVALIDATION FAILED")
else:
    print("\nVALIDATION PASSED")
    print("All 4 footnote records passed the checks.")
