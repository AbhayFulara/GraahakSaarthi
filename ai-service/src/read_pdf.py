from pathlib import Path
import pymupdf

BASE_DIR = Path(__file__).resolve().parent.parent

PDF_PATH = BASE_DIR / "data" / "raw" / "A2019-35.pdf"
OUTPUT_PATH = BASE_DIR / "data" / "processed" / "consumer_protection_act_2019.txt"

document = pymupdf.open(PDF_PATH)

with open(OUTPUT_PATH, "w", encoding="utf-8") as file:

    file.write("THE CONSUMER PROTECTION ACT, 2019\n")
    file.write("Source: A2019-35.pdf\n")
    file.write("Edition: As on 1 September 2026\n\n")

    for page_number, page in enumerate(document, start=1):

        file.write("\n")
        file.write("=" * 25)
        file.write(f" PDF PAGE {page_number} ")
        file.write("=" * 25)
        file.write("\n\n")

        file.write(page.get_text())

document.close()

print("Extraction completed successfully.")
print("Total PDF pages:", page_number)
print("Output saved at:", OUTPUT_PATH)