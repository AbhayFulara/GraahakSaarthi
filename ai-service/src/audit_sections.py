
from pathlib import Path
import json

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_sections.json"
)

sections = json.loads(INPUT_PATH.read_text(encoding="utf-8"))

expected_numbers = set(range(1, 108))

found_numbers = [
    section.get("section_number")
    for section in sections
]

found_set = set(found_numbers)

missing = sorted(expected_numbers - found_set)

duplicates = sorted(
    number for number in found_set
    if found_numbers.count(number) > 1
)

empty_content = []
missing_metadata = []
invalid_pages = []
suspicious_content = []

for section in sections:

    number = section.get("section_number")
    content = section.get("content", "")
    pages = section.get("pdf_pages", [])

    # Check empty content
    if not content.strip():
        empty_content.append(number)

    # Check required metadata
    required_fields = [
        "act",
        "chapter_number",
        "chapter_name",
        "section_title",
    ]

    for field in required_fields:
        if not section.get(field):
            missing_metadata.append((number, field))

    # Check PDF page references
    if not pages or any(
        not isinstance(page, int) or page < 6 or page > 41
        for page in pages
    ):
        invalid_pages.append(number)

    # Check unexpected extraction artefacts
    if "IndiaCode" in content or "PDF PAGE" in content:
        suspicious_content.append(number)


print("\nFULL DOCUMENT AUDIT")
print("=" * 45)

print("Total sections:", len(sections))
print("Missing sections:", missing)
print("Duplicate sections:", duplicates)
print("Empty content:", empty_content)
print("Missing metadata:", missing_metadata)
print("Invalid PDF page references:", invalid_pages)
print("Suspicious extraction artefacts:", suspicious_content)

print("\nCONTENT LENGTH SUMMARY")
print("=" * 45)

lengths = [
    len(section.get("content", ""))
    for section in sections
]

print("Shortest section:", min(lengths))
print("Longest section:", max(lengths))
print("Average section length:", round(sum(lengths) / len(lengths), 2))

print("\nCHAPTER DISTRIBUTION")
print("=" * 45)

chapter_counts = {}

for section in sections:
    chapter = section.get("chapter_number")
    chapter_counts[chapter] = chapter_counts.get(chapter, 0) + 1

for chapter, count in chapter_counts.items():
    print(f"Chapter {chapter}: {count} sections")

print("\nAUDIT RESULT")
print("=" * 45)

if (
    len(sections) == 107
    and not missing
    and not duplicates
    and not empty_content
    and not missing_metadata
    and not invalid_pages
):
    print("STRUCTURAL CHECK PASSED")
else:
    print("ISSUES FOUND - REVIEW REQUIRED")

if suspicious_content:
    print("Please manually inspect suspicious extraction artefacts.")
