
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

target_numbers = [1, 13, 35, 71, 87, 90, 95, 107]

for section in sections:

    if section["section_number"] not in target_numbers:
        continue

    print("\n" + "=" * 70)
    print("SECTION:", section["section_number"])
    print("TITLE:", section["section_title"])
    print("CHAPTER:", section["chapter_number"], section["chapter_name"])
    print("PDF PAGES:", section["pdf_pages"])
    print("CONTENT LENGTH:", len(section["content"]))

    print("\nSTART OF CONTENT:")
    print(section["content"][:350])

    print("\nEND OF CONTENT:")
    print(section["content"][-350:])

    print("=" * 70)

print("\nVerification inspection completed.")
