
import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

CHUNKS_FILE = BASE_DIR / "data/chunks/consumer_protection_act_chunks.json"
FOOTNOTES_FILE = BASE_DIR / "data/processed/consumer_protection_act_footnotes.json"
OUTPUT_FILE = BASE_DIR / "data/processed/consumer_protection_act_embedding_documents.json"


def load_json(path):
    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


def get_scalar_metadata(record):
    return {
        key: value
        for key, value in record.items()
        if isinstance(value, (str, int, float, bool))
        and value is not None
    }


def prepare_documents():
    chunks = load_json(CHUNKS_FILE)
    footnotes = load_json(FOOTNOTES_FILE)

    documents = []

    # Prepare legal provision chunks
    for chunk in chunks:
        text = (chunk.get("full_text") or chunk.get("content") or "").strip()

        if not text:
            raise ValueError(f"Empty provision text: {chunk.get('chunk_id')}")

        chunk_id = chunk.get("chunk_id") or chunk.get("id")

        if not chunk_id:
            raise ValueError("A provision chunk is missing its ID.")

        metadata = get_scalar_metadata(chunk)
        metadata["source_type"] = "provision_chunk"

        documents.append({
            "id": str(chunk_id),
            "text": text,
            "metadata": metadata
        })

    # Prepare separate searchable footnote records
    for footnote in footnotes:
        text = (footnote.get("footnote_text") or "").strip()
        footnote_id = footnote.get("footnote_id") or footnote.get("id")

        if not text:
            raise ValueError(f"Empty footnote text: {footnote_id}")

        if not footnote_id:
            raise ValueError("A footnote is missing its ID.")

        metadata = get_scalar_metadata(footnote)
        metadata["source_type"] = "footnote"

        linked = footnote.get("linked_provisions", [])
        if linked:
            metadata["linked_provisions"] = json.dumps(
                linked, ensure_ascii=False
            )

        documents.append({
            "id": str(footnote_id),
            "text": text,
            "metadata": metadata
        })

    # Validate IDs and text
    ids = [document["id"] for document in documents]

    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate document IDs found.")

    if any(not document["text"] for document in documents):
        raise ValueError("One or more documents have empty text.")

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

    with open(OUTPUT_FILE, "w", encoding="utf-8") as file:
        json.dump(documents, file, ensure_ascii=False, indent=2)

    print("\nEMBEDDING DOCUMENT PREPARATION REPORT")
    print("=" * 45)
    print(f"Provision chunks: {len(chunks)}")
    print(f"Footnotes: {len(footnotes)}")
    print(f"Total documents: {len(documents)}")
    print(f"Unique IDs: {len(set(ids))}")
    print(f"Empty documents: {sum(not d['text'] for d in documents)}")
    print(f"\nOutput: {OUTPUT_FILE}")
    print("\nPreparation completed successfully.")


if __name__ == "__main__":
    prepare_documents()
