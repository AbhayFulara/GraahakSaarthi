
from pathlib import Path
import re
import json

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_2019.txt"
)

OUTPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_sections.json"
)

text = INPUT_PATH.read_text(encoding="utf-8")
lines = text.splitlines()

sections = []
current_section = None

current_page = None
current_chapter = None
current_chapter_name = None
pending_chapter_name = False

expected_section = 1

page_pattern = re.compile(r"=+\s*PDF PAGE (\d+)\s*=+")
chapter_pattern = re.compile(r"^\s*CHAPTER\s+([IVXLCDM]+)\s*$")
section_start_pattern = re.compile(r"^\s*(\d{1,3})\.\s+(.+)$")


def save_current_section():

    if current_section is None:
        return

    content = "\n".join(current_section.pop("content_lines")).strip()

    current_section["content"] = content

    current_section["full_text"] = (
        f'{current_section["section_number"]}. '
        f'{current_section["section_title"]}.—'
        f'{content}'
    )

    current_section["pdf_pages"] = sorted(
        set(current_section["pdf_pages"])
    )

    sections.append(current_section)


i = 0

while i < len(lines):

    line = lines[i]

    page_match = page_pattern.match(line)

    if page_match:
        current_page = int(page_match.group(1))
        i += 1
        continue

    if current_page is None or not 6 <= current_page <= 41:
        i += 1
        continue

    stripped = line.strip()

    if not stripped or stripped == "IndiaCode":
        i += 1
        continue

    if re.fullmatch(r"\d+", stripped):
        i += 1
        continue

    chapter_match = chapter_pattern.match(stripped)

    if chapter_match:

        save_current_section()
        current_section = None

        current_chapter = chapter_match.group(1)
        current_chapter_name = None
        pending_chapter_name = True

        i += 1
        continue

    if pending_chapter_name:

        current_chapter_name = stripped
        pending_chapter_name = False

        i += 1
        continue

    section_match = section_start_pattern.match(stripped)

    if (
        section_match
        and int(section_match.group(1)) == expected_section
    ):

        heading_parts = [stripped]
        heading_pages = [current_page]

        heading_text = stripped
        j = i

        # Join wrapped heading lines until the legal heading delimiter.
        while ".—" not in heading_text and j + 1 < len(lines):

            next_line = lines[j + 1]

            # Do not cross into another PDF page.
            if page_pattern.match(next_line):
                break

            next_stripped = next_line.strip()

            if not next_stripped:
                break

            heading_parts.append(next_stripped)
            heading_text += " " + next_stripped

            j += 1

        if ".—" not in heading_text:

            print(
                f"WARNING: Could not complete heading "
                f"for section {expected_section}"
            )

            i += 1
            continue

        save_current_section()

        heading, first_content = heading_text.split(".—", 1)

        heading_match = re.match(
            r"^\s*\d{1,3}\.\s*(.+)$",
            heading
        )

        section_title = heading_match.group(1).strip()

        current_section = {
            "act": "Consumer Protection Act, 2019",
            "chapter_number": current_chapter,
            "chapter_name": current_chapter_name,
            "section_number": expected_section,
            "section_title": section_title,
            "content_lines": [first_content.strip()],
            "pdf_pages": heading_pages
        }

        expected_section += 1
        i = j + 1
        continue

    if current_section is not None:

        current_section["content_lines"].append(stripped)
        current_section["pdf_pages"].append(current_page)

    i += 1


save_current_section()


# Validate all 107 sections.

found_numbers = [
    section["section_number"]
    for section in sections
]

expected_numbers = set(range(1, 108))
found_set = set(found_numbers)

missing_sections = sorted(expected_numbers - found_set)

duplicates = sorted(
    number
    for number in found_set
    if found_numbers.count(number) > 1
)

print("\nEXTRACTION REPORT")
print("=" * 40)
print("Total sections extracted:", len(sections))
print("Missing sections:", missing_sections)
print("Duplicate sections:", duplicates)

if len(sections) == 107 and not missing_sections and not duplicates:

    OUTPUT_PATH.write_text(
        json.dumps(sections, indent=4, ensure_ascii=False),
        encoding="utf-8"
    )

    print("\nExtraction successful!")
    print("Output saved at:", OUTPUT_PATH)

else:

    print("\nValidation failed.")
    print("JSON file was not saved.")
