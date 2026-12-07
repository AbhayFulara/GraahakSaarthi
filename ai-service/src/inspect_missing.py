
from pathlib import Path
import re

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_2019.txt"
)

text = INPUT_PATH.read_text(encoding="utf-8")

target_numbers = {13, 21, 30, 44, 71, 90, 91, 95}

lines = text.splitlines()
current_page = None

for i, line in enumerate(lines):

    page_match = re.search(r"PDF PAGE (\d+)", line)

    if page_match:
        current_page = int(page_match.group(1))
        continue

    if current_page is None or not 6 <= current_page <= 41:
        continue

    match = re.match(r"^\s*(\d{1,3})\.\s*(.*)$", line.strip())

    if match and int(match.group(1)) in target_numbers:

        print("\n" + "=" * 60)
        print(f"SECTION {match.group(1)} | PDF PAGE {current_page}")
        print("=" * 60)

        for j in range(i, min(i + 6, len(lines))):
            print(lines[j].strip())

