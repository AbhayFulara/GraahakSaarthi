
from pathlib import Path
import json
import re

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR / "data" / "chunks"
    / "consumer_protection_act_chunks.json"
)

chunks = json.loads(INPUT_PATH.read_text(encoding="utf-8"))

oversized = [
    chunk for chunk in chunks
    if chunk["character_count"] > 2000
]

for chunk in oversized:

    print("\n" + "=" * 75)
    print(
        f"SECTION {chunk['section_number']} | "
        f"{chunk['unit_label']} | "
        f"{chunk['character_count']} characters"
    )
    print("=" * 75)

    lines = chunk["content"].splitlines()

    markers = []

    for line_number, line in enumerate(lines, start=1):

        stripped = line.strip()

        if re.match(
            r"^\((?:\d+|[a-z]{1,2})\)",
            stripped
        ):
            markers.append((line_number, stripped))

        elif re.match(
            r"^(?:Provided|Explanation)\b",
            stripped,
            re.IGNORECASE
        ):
            markers.append((line_number, stripped))

    print("Total lines:", len(lines))
    print("Potential legal markers:", len(markers))

    for line_number, marker in markers:
        print(f"Line {line_number}: {marker[:150]}")

print("\nDiagnostic completed.")
