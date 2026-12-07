
from pathlib import Path
from collections import defaultdict
import json
import re

BASE_DIR = Path(__file__).resolve().parent.parent

SOURCE_PATH = (
    BASE_DIR / "data" / "processed"
    / "consumer_protection_act_sections.json"
)

CHUNKS_PATH = (
    BASE_DIR / "data" / "chunks"
    / "consumer_protection_act_chunks.json"
)

sections = json.loads(SOURCE_PATH.read_text(encoding="utf-8"))
chunks = json.loads(CHUNKS_PATH.read_text(encoding="utf-8"))


def normalize(text):
    return re.sub(r"\s+", " ", text).strip()


# Group chunks by their original section.
grouped_chunks = defaultdict(list)

for chunk in chunks:
    grouped_chunks[chunk["section_number"]].append(chunk)


errors = []

# Check duplicate IDs.
chunk_ids = [chunk["chunk_id"] for chunk in chunks]

if len(chunk_ids) != len(set(chunk_ids)):
    errors.append("Duplicate chunk IDs found.")

# Check empty content and metadata.
required_fields = [
    "chunk_id",
    "act",
    "chapter_number",
    "chapter_name",
    "section_number",
    "section_title",
    "unit_type",
    "unit_label",
    "pdf_pages",
    "content",
    "text",
]

for chunk in chunks:

    if not chunk["content"].strip():
        errors.append(f"Empty chunk: {chunk['chunk_id']}")

    for field in required_fields:
        if field not in chunk or chunk[field] is None:
            errors.append(
                f"Missing field '{field}': {chunk['chunk_id']}"
            )


# Compare original text against reassembled chunks.
coverage_errors = []

for section in sections:

    number = section["section_number"]

    section_chunks = sorted(
        grouped_chunks[number],
        key=lambda c: int(c["chunk_id"].split("-U")[-1])
    )

    original = normalize(section["content"])

    reconstructed = normalize(
        " ".join(chunk["content"] for chunk in section_chunks)
    )

    if original != reconstructed:
        coverage_errors.append(number)


# Check missing and unexpected sections.
source_numbers = {s["section_number"] for s in sections}
chunk_numbers = set(grouped_chunks.keys())

missing_sections = sorted(source_numbers - chunk_numbers)
unexpected_sections = sorted(chunk_numbers - source_numbers)

# Identify large chunks.
large_chunks = [
    chunk for chunk in chunks
    if chunk["character_count"] > 2000
]


print("\nCHUNK VALIDATION REPORT")
print("=" * 50)

print("Original sections:", len(sections))
print("Generated chunks:", len(chunks))
print("Sections represented:", len(chunk_numbers))

print("\nINTEGRITY CHECKS")
print("=" * 50)

print("Duplicate IDs:", len(chunk_ids) - len(set(chunk_ids)))
print("Missing sections:", missing_sections)
print("Unexpected sections:", unexpected_sections)
print("Empty or incomplete records:", len(errors))
print("Text coverage mismatches:", coverage_errors)

print("\nOVERSIZED CHUNKS (> 2000 CHARACTERS)")
print("=" * 50)

for chunk in large_chunks:
    print(
        f"Section {chunk['section_number']} | "
        f"{chunk['unit_label']} | "
        f"{chunk['character_count']} characters"
    )

print("\nFINAL RESULT")
print("=" * 50)

if (
    not errors
    and not coverage_errors
    and not missing_sections
    and not unexpected_sections
):
    print("STRUCTURAL AND TEXT COVERAGE CHECKS PASSED")
else:
    print("VALIDATION FAILED")
    for error in errors:
        print(error)
