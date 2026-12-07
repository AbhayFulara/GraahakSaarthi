
from pathlib import Path
import json
import re

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR / "data" / "processed"
    / "consumer_protection_act_sections.json"
)

sections = json.loads(INPUT_PATH.read_text(encoding="utf-8"))

section_2 = next(s for s in sections if s["section_number"] == 2)
section_101 = next(s for s in sections if s["section_number"] == 101)

# Inspect Definition 47
definitions = re.split(
    r"(?=^[ \t]*\(\d+\)[ \t])",
    section_2["content"],
    flags=re.MULTILINE
)

definition_47 = next(
    unit.strip() for unit in definitions
    if re.match(r"^\(47\)", unit.strip())
)

print("=" * 70)
print("SECTION 2: DEFINITION 47")
print("Characters:", len(definition_47))
print("\nSTRUCTURAL MARKERS:")

for line in definition_47.splitlines():
    line = line.strip()

    if (
        re.match(r"^\([a-z]\)", line)
        or re.match(r"^\([ivxlcdm]+\)", line)
        or line.startswith("Provided that")
        or line.startswith("Explanation")
    ):
        print(line[:200])

# Inspect Section 101, clause (z)
subsections = re.split(
    r"(?=^[ \t]*\(\d+\)[ \t])",
    section_101["content"],
    flags=re.MULTILINE
)

subsection_2 = next(
    unit.strip() for unit in subsections
    if re.match(r"^\(2\)", unit.strip())
)

clauses = re.split(
    r"(?=^[ \t]*\([a-z]\)[ \t])",
    subsection_2,
    flags=re.MULTILINE
)

clause_z = next(
    unit.strip() for unit in clauses
    if re.match(r"^\(z\)", unit.strip())
)

print("\n" + "=" * 70)
print("SECTION 101: CLAUSE (z)")
print("Characters:", len(clause_z))
print("\nCOMPLETE CONTENT:")
print(clause_z)

print("\n" + "=" * 70)
print("AMENDMENT FOOTNOTE LINES IN SECTION 101:")

for line in section_101["content"].splitlines():
    if re.match(r"^\s*\d+\.\s+(Ins\.|Subs\.|Am\.|Omit)", line):
        print(line.strip())
print("\n" + "=" * 70)
print("FULL DEFINITION 47")
print(definition_47)

print("\n" + "=" * 70)
print("DEFINITION 47: TOP-LEVEL CLAUSE ANALYSIS")

roman_clauses = re.split(
    r"(?=^[ \t]*\((?:i|ii|iii|iv|v|vi|vii|viii|ix)\)[ \t])",
    definition_47,
    flags=re.MULTILINE
)

for unit in roman_clauses:

    unit = unit.strip()

    if not unit:
        continue

    first_line = unit.splitlines()[0].strip()

    print("\n", first_line)
    print("Characters:", len(unit))

    for line in unit.splitlines():

        line = line.strip()

        if (
            re.match(r"^\([a-z]\)", line)
            or re.match(r"^\([A-Z]\)", line)
            or line.startswith("Provided that")
            or line.startswith("Explanation")
        ):
            print("   ", line[:120])

print("\nInspection completed.")
