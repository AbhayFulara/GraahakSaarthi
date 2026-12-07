
from pathlib import Path
import json
import re

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_sections.json"
)

sections = json.loads(INPUT_PATH.read_text(encoding="utf-8"))

# Find the 10 longest sections
longest_sections = sorted(
    sections,
    key=lambda section: len(section["content"]),
    reverse=True
)[:10]

for section in longest_sections:

    content = section["content"]

    subsection_count = len(
        re.findall(r"(?m)^\s*\(\d+\)", content)
    )

    clause_count = len(
        re.findall(r"(?m)^\s*\([a-z]\)", content)
    )

    proviso_count = len(
        re.findall(r"\bProvided that\b", content, re.IGNORECASE)
    )

    explanation_count = len(
        re.findall(r"Explanation[.—]", content)
    )

    print("\n" + "=" * 75)
    print(
        f'SECTION {section["section_number"]}: '
        f'{section["section_title"]}'
    )
    print("Characters:", len(content))
    print("Subsection markers:", subsection_count)
    print("Clause markers:", clause_count)
    print("Provisos:", proviso_count)
    print("Explanations:", explanation_count)

    print("\nCONTENT SAMPLE:")
    print(content[:1000])

print("\nInspection completed.")

print("\nDETAILED STRUCTURE INSPECTION")
print("=" * 70)

target_sections = [2, 38, 58, 101]

for section in sections:

    if section["section_number"] not in target_sections:
        continue

    print(
        f'\nSECTION {section["section_number"]}: '
        f'{section["section_title"]}'
    )

    for line_number, line in enumerate(
        section["content"].splitlines(), start=1
    ):

        stripped = line.strip()

        if (
            re.match(r"^\(\d+\)", stripped)
            or re.match(r"^\([a-z]\)", stripped)
            or re.match(r"^\([ivxlcdm]+\)", stripped)
            or re.match(r"^\d+\.\s+(Ins\.|Subs\.|Am\.|Omit)", stripped)
            or stripped.startswith("Provided that")
            or stripped.startswith("Explanation")
        ):
            print(f"{line_number}: {stripped[:180]}")
