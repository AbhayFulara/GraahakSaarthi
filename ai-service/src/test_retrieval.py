
from pathlib import Path

import chromadb
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).resolve().parent.parent

DB_DIR = BASE_DIR / "data/chroma_db"

COLLECTION_NAME = "grahak_ai_legal_knowledge"
MODEL_NAME = "BAAI/bge-small-en-v1.5"

TOP_K = 5

QUERY_PREFIX = (
    "Represent this sentence for searching relevant passages: "
)

TEST_QUERIES = [
    "I purchased a defective product online and the seller is refusing to refund my money.",
    "A pressure cooker exploded and caused injuries due to a manufacturing defect.",
    "Who is legally considered a consumer under the Consumer Protection Act?",
    "Where can I file a consumer complaint against an online shopping company?",
]


def main():
    print("Loading embedding model...")

    model = SentenceTransformer(MODEL_NAME)

    print("Connecting to ChromaDB...")

    client = chromadb.PersistentClient(path=str(DB_DIR))

    collection = client.get_collection(
        name=COLLECTION_NAME
    )

    print(f"Database records: {collection.count()}")

    for query in TEST_QUERIES:
        print("\n" + "=" * 75)
        print("QUERY:", query)
        print("=" * 75)

        query_embedding = model.encode(
            QUERY_PREFIX + query,
            normalize_embeddings=True
        ).tolist()

        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=TOP_K,
            include=[
                "documents",
                "metadatas",
                "distances"
            ]
        )

        ids = results["ids"][0]
        texts = results["documents"][0]
        metadatas = results["metadatas"][0]
        distances = results["distances"][0]

        for rank, (doc_id, text, metadata, distance) in enumerate(
            zip(ids, texts, metadatas, distances),
            start=1
        ):
            print(f"\nRESULT {rank}")
            print("-" * 50)
            print(f"ID: {doc_id}")
            print(f"Cosine distance: {distance:.4f}")
            print(f"Source type: {metadata.get('source_type', 'Unknown')}")
            print(f"Section: {metadata.get('section_number', 'N/A')}")
            print(f"Title: {metadata.get('section_title', 'N/A')}")
            print(f"Unit type: {metadata.get('unit_type', 'N/A')}")
            print(f"Text: {text[:500]}")

    print("\nRetrieval testing completed.")


if __name__ == "__main__":
    main()
