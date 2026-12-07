
from pathlib import Path
import re

# Locate the project root
BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR
    / "data"
    / "processed"
    / "consumer_protection_act_2019.txt"
)

text = INPUT_PATH.read_text(encoding="utf-8")

# PDF pages to inspect
selected_pages = [22, 34]

# Split the extracted text page by page
pages = re.split(
    r"=+ PDF PAGE (\d+) =+",
    text
)

for i in range(1, len(pages), 2):

    page_number = int(pages[i])

    if page_number in selected_pages:

        page_content = pages[i + 1]

        print("\n" + "=" * 60)
        print(f"PDF PAGE {page_number}")
        print("=" * 60)

        print(page_content.strip())
