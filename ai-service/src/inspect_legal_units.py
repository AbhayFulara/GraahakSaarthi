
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


def split_units(text, pattern):
    return [
        unit.strip()
        for unit in re.split(pattern, text, flags=re.MULTILINE)
        if unit.strip()
    ]


for section in sections:

    number = section["section_number"]

    if number != 38:
        continue

    content = section["content"]

    subsections = split_units(
        content,
        r"(?=^[ \t]*\(\d+\)[ \t])"
    )

    for subsection in subsections:

        if re.match(r"^\(7\)", subsection):

            print("\n" + "=" * 65)
            print("FULL TEXT OF SUBSECTION (7)")
            print("=" * 65)

            print(subsection)

print("\nInspection completed.")
