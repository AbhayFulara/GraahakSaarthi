
import re
from pathlib import Path
from collections import defaultdict

import chromadb
from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).resolve().parent.parent

DB_DIR = BASE_DIR / "data/chroma_db"
COLLECTION_NAME = "grahak_ai_legal_knowledge"
MODEL_NAME = "BAAI/bge-small-en-v1.5"

CANDIDATE_COUNT = 15
FINAL_RESULTS = 5
RRF_K = 60

QUERY_PREFIX = (
    "Represent this sentence for searching relevant passages: "
)

TEST_QUERIES = [
    "I purchased a defective product online and the seller is refusing to refund my money.",
    "A pressure cooker exploded and caused injuries due to a manufacturing defect.",
    "Who is legally considered a consumer under the Consumer Protection Act?",
    "Where can I file a consumer complaint against an online shopping company?",
]


def tokenize(text):
    return re.findall(r"[a-zA-Z0-9]+", text.lower())


def reciprocal_rank_fusion(rankings):
    scores = defaultdict(float)

    for ranking in rankings:
        for rank, doc_id in enumerate(ranking, start=1):
            scores[doc_id] += 1 / (RRF_K + rank)

    return scores


def main():
    print("Loading embedding model...")
    model = SentenceTransformer(MODEL_NAME)

    print("Connecting to ChromaDB...")
    client = chromadb.PersistentClient(path=str(DB_DIR))
    collection = client.get_collection(name=COLLECTION_NAME)

    print("Loading documents for BM25...")

    stored = collection.get(
        include=["documents", "metadatas"]
    )

    documents = stored["documents"]
    metadatas = stored["metadatas"]
    ids = stored["ids"]

    tokenized_documents = [
        tokenize(document) for document in documents
    ]

    bm25 = BM25Okapi(tokenized_documents)

    # Map each document ID to its original content and metadata
    document_lookup = {
        doc_id: {
            "text": document,
            "metadata": metadata
        }
        for doc_id, document, metadata in zip(
            ids, documents, metadatas
        )
    }

    print(f"BM25 documents loaded: {len(documents)}")

    for query in TEST_QUERIES:
        print("\n" + "=" * 75)
        print("QUERY:", query)
        print("=" * 75)

        # Dense retrieval
        query_embedding = model.encode(
            QUERY_PREFIX + query,
            normalize_embeddings=True
        ).tolist()

        dense_results = collection.query(
            query_embeddings=[query_embedding],
            n_results=min(CANDIDATE_COUNT, len(ids))
        )

        dense_ranking = dense_results["ids"][0]

        # BM25 keyword retrieval
        tokenized_query = tokenize(query)
        keyword_scores = bm25.get_scores(tokenized_query)

        keyword_ranking_indices = sorted(
            range(len(keyword_scores)),
            key=lambda i: keyword_scores[i],
            reverse=True
        )
        
        valid_keyword_indices = [
            i for i in keyword_ranking_indices
            if keyword_scores[i] > 0.0
        ][:CANDIDATE_COUNT]

        keyword_ranking = [
            ids[i] for i in valid_keyword_indices
        ]

        # Combine rankings using RRF
        combined_scores = reciprocal_rank_fusion([
            dense_ranking,
            keyword_ranking
        ])

        final_ranking = sorted(
            combined_scores,
            key=combined_scores.get,
            reverse=True
        )[:FINAL_RESULTS]

        for rank, doc_id in enumerate(final_ranking, start=1):
            result = document_lookup[doc_id]
            metadata = result["metadata"]

            print(f"\nRESULT {rank}")
            print("-" * 50)
            print(f"ID: {doc_id}")
            print(f"RRF score: {combined_scores[doc_id]:.6f}")
            print(
                f"Source type: "
                f"{metadata.get('source_type', 'Unknown')}"
            )
            print(
                f"Section: "
                f"{metadata.get('section_number', 'N/A')}"
            )
            print(
                f"Title: "
                f"{metadata.get('section_title', 'N/A')}"
            )
            print(
                f"Unit type: "
                f"{metadata.get('unit_type', 'N/A')}"
            )
            print(f"Text: {result['text'][:500]}")

    print("\nHybrid retrieval testing completed.")


if __name__ == "__main__":
    main()
