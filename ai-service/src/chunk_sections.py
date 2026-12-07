
from pathlib import Path
import json
import re

BASE_DIR = Path(__file__).resolve().parent.parent

INPUT_PATH = (
    BASE_DIR / "data" / "processed"
    / "consumer_protection_act_sections.json"
)

OUTPUT_PATH = (
    BASE_DIR / "data" / "chunks"
    / "consumer_protection_act_chunks.json"
)

sections = json.loads(INPUT_PATH.read_text(encoding="utf-8"))

TARGET_UNITS = {
    (38, "2"),
    (39, "1"),
    (101, "2"),
    (102, "2")
}

EXPECTED_ROMAN_CLAUSES = [
    "i", "ii", "iii", "iv", "v",
    "vi", "vii", "viii", "ix"
]

EXPECTED_LETTER_CLAUSES = list("abcdefghij")


def split_units(content, pattern):
    return [
        part.strip()
        for part in re.split(
            pattern, content, flags=re.MULTILINE
        )
        if part.strip()
    ]


def split_clauses(content):
    return split_units(
        content,
        r"(?=^[ \t]*\([a-z]{1,2}\)[ \t])"
    )


def find_ordered_markers(content, labels):
    matches = []
    cursor = 0

    for label in labels:
        pattern = re.compile(
            rf"(?m)^[ \t]*\({re.escape(label)}\)[ \t]"
        )

        match = pattern.search(content, cursor)

        if not match:
            raise ValueError(
                f"Could not find expected marker ({label})."
            )

        matches.append(match)
        cursor = match.end()

    return matches


def split_definition_47(content):
    matches = find_ordered_markers(
        content, EXPECTED_ROMAN_CLAUSES
    )

    introduction = content[:matches[0].start()].strip()

    clauses = []

    for index, match in enumerate(matches):
        end = (
            matches[index + 1].start()
            if index + 1 < len(matches)
            else len(content)
        )

        clauses.append(
            (
                EXPECTED_ROMAN_CLAUSES[index],
                content[match.start():end].strip()
            )
        )

    return introduction, clauses


def split_definition_47_clause_i(content):
    matches = find_ordered_markers(
        content, EXPECTED_LETTER_CLAUSES
    )

    introduction = content[:matches[0].start()].strip()

    subclauses = []

    for index, match in enumerate(matches):
        end = (
            matches[index + 1].start()
            if index + 1 < len(matches)
            else len(content)
        )

        subclauses.append(
            (
                EXPECTED_LETTER_CLAUSES[index],
                content[match.start():end].strip()
            )
        )

    return introduction, subclauses


def create_chunk(
    section,
    index,
    unit_type,
    unit_label,
    content,
    parent_context=""
):
    section_number = section["section_number"]

    legal_context = (
        f"Consumer Protection Act, 2019\n"
        f"Chapter {section['chapter_number']}: "
        f"{section['chapter_name']}\n"
        f"Section {section_number}: "
        f"{section['section_title']}\n"
        f"{unit_label}"
    )

    retrieval_text = legal_context

    if parent_context:
        retrieval_text += (
            "\nParent provision: " + parent_context
        )

    retrieval_text += "\n\n" + content

    return {
        "chunk_id": (
            f"CPA2019-S{section_number:03d}-U{index:03d}"
        ),
        "act": section["act"],
        "chapter_number": section["chapter_number"],
        "chapter_name": section["chapter_name"],
        "section_number": section_number,
        "section_title": section["section_title"],
        "unit_type": unit_type,
        "unit_label": unit_label,
        "parent_context": parent_context,
        "pdf_pages": section["pdf_pages"],
        "content": content,
        "text": retrieval_text,
        "character_count": len(content)
    }


chunks = []

for section in sections:
    section_number = section["section_number"]

    units = split_units(
        section["content"],
        r"(?=^[ \t]*\(\d+\)[ \t])"
    )

    if not units:
        units = [section["content"].strip()]

    for unit in units:
        match = re.match(r"^[ \t]*\((\d+)\)", unit)

        if match:
            number = match.group(1)

            if section_number == 2:
                unit_type = "definition"
                unit_label = f"Definition {number}"
            else:
                unit_type = "numbered_unit"
                unit_label = f"Subsection ({number})"
        else:
            number = None
            unit_type = "introductory_text"
            unit_label = "Introduction"

        # Section 2, Definition 47
        if section_number == 2 and number == "47":
            introduction, clauses = split_definition_47(unit)

            chunks.append(
                create_chunk(
                    section,
                    len(chunks) + 1,
                    "definition_intro",
                    "Definition 47, Introduction",
                    introduction
                )
            )

            for clause_number, clause_content in clauses:

                # Further split Definition 47, Clause (i)
                if clause_number == "i":
                    clause_intro, subclauses = (
                        split_definition_47_clause_i(
                            clause_content
                        )
                    )

                    clause_context = (
                        introduction + "\n" + clause_content
                    )

                    chunks.append(
                        create_chunk(
                            section,
                            len(chunks) + 1,
                            "definition_clause_intro",
                            "Definition 47, Clause (i), Introduction",
                            clause_intro,
                            parent_context=introduction
                        )
                    )

                    for letter, subclause_content in subclauses:
                        chunks.append(
                            create_chunk(
                                section,
                                len(chunks) + 1,
                                "definition_subclause",
                                f"Definition 47, Clause (i), "
                                f"Subclause ({letter})",
                                subclause_content,
                                parent_context=clause_context
                            )
                        )

                else:
                    chunks.append(
                        create_chunk(
                            section,
                            len(chunks) + 1,
                            "definition_clause",
                            f"Definition 47, Clause ({clause_number})",
                            clause_content,
                            parent_context=introduction
                        )
                    )

        # Four subsections requiring clause-level splitting
        elif (section_number, number) in TARGET_UNITS:
            parts = split_clauses(unit)

            if len(parts) <= 1:
                raise ValueError(
                    f"Expected clauses not found in "
                    f"Section {section_number}({number})"
                )

            parent_context = parts[0]

            chunks.append(
                create_chunk(
                    section,
                    len(chunks) + 1,
                    "subsection_intro",
                    f"Subsection ({number}), Introduction",
                    parent_context
                )
            )

            for clause in parts[1:]:
                clause_match = re.match(
                    r"^[ \t]*\(([a-z]{1,2})\)",
                    clause
                )

                if not clause_match:
                    raise ValueError(
                        f"Unrecognized clause in Section "
                        f"{section_number}({number})"
                    )

                clause_label = clause_match.group(1)

                chunks.append(
                    create_chunk(
                        section,
                        len(chunks) + 1,
                        "clause",
                        f"Subsection ({number}), "
                        f"Clause ({clause_label})",
                        clause,
                        parent_context
                    )
                )

        else:
            chunks.append(
                create_chunk(
                    section,
                    len(chunks) + 1,
                    unit_type,
                    unit_label,
                    unit
                )
            )


OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

OUTPUT_PATH.write_text(
    json.dumps(chunks, ensure_ascii=False, indent=2),
    encoding="utf-8"
)

lengths = [chunk["character_count"] for chunk in chunks]

print("\nCHUNK GENERATION REPORT")
print("=" * 50)

print("Source sections:", len(sections))
print("Generated chunks:", len(chunks))
print("Shortest chunk:", min(lengths))
print("Longest chunk:", max(lengths))
print("Average chunk:", round(sum(lengths) / len(lengths)))

print("\nUNIT TYPE DISTRIBUTION")
print("=" * 50)

for unit_type in sorted(
    set(chunk["unit_type"] for chunk in chunks)
):
    count = sum(
        1 for chunk in chunks
        if chunk["unit_type"] == unit_type
    )
    print(f"{unit_type}: {count}")

print("\nOUTPUT:", OUTPUT_PATH)
print("Chunk generation completed.")
