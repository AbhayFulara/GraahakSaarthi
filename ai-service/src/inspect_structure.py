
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

current_page = None

for line in text.splitlines():

    page_match = re.search(r"PDF PAGE (\d+)", line)

    if page_match:
        current_page = int(page_match.group(1))
        continue

    if current_page is None or not 6 <= current_page <= 41:
        continue

    line = line.strip()

    if re.match(r"^CHAPTER\s+[IVXLCDM]+$", line):
        print(f"\n{line} (PDF page {current_page})")

    elif (
    re.match(r"^\d+\.\s+[A-Z]", line)
    and not re.match(r"^\d+\.\s+(Ins\.|Subs\.)", line)
):
        print(f"  {line} (PDF page {current_page})")
