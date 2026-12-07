
import json
import re
from pathlib import Path
from collections import defaultdict

import chromadb
from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer


# --------------------------------------------------
# PATHS AND CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

BENCHMARK_PATH = (
    BASE_DIR / "data/evaluation/consumer_law_benchmark.json"
)

DB_PATH = BASE_DIR / "data/chroma_db"

REPORT_PATH = (
    BASE_DIR / "data/evaluation/retrieval_evaluation_report.json"
)

COLLECTION_NAME = "grahak_ai_legal_knowledge"
MODEL_NAME = "BAAI/bge-small-en-v1.5"

DENSE_TOP_K = 15
BM25_TOP_K = 15
FINAL_TOP_K = 10
RRF_K = 60

QUERY_PREFIX = (
    "Represent this sentence for searching relevant passages: "
)


# --------------------------------------------------
# TEXT PROCESSING
# --------------------------------------------------

def tokenize(text):
    return re.findall(r"[a-zA-Z0-9]+", text.lower())


# --------------------------------------------------
# METRICS
# --------------------------------------------------

def recall_at_k(ranked_ids, relevant):
    relevant_ids = set(relevant)

    if not relevant_ids:
        return 0.0

    retrieved = set(ranked_ids[:5]) & relevant_ids

    return len(retrieved) / len(relevant_ids)


def precision_at_k(ranked_ids, relevant, k=5):
    relevant_ids = set(relevant)

    if k == 0:
        return 0.0

    retrieved = ranked_ids[:k]

    hits = sum(1 for chunk_id in retrieved if chunk_id in relevant_ids)

    return hits / k


def mrr_at_k(ranked_ids, relevant, k=10):
    relevant_ids = set(relevant)

    for rank, chunk_id in enumerate(ranked_ids[:k], start=1):
        if chunk_id in relevant_ids:
            return 1.0 / rank

    return 0.0


def dcg_at_k(ranked_ids, relevance_scores, k=10):
    score = 0.0

    for rank, chunk_id in enumerate(ranked_ids[:k], start=1):
        relevance = relevance_scores.get(chunk_id, 0)

        score += (2 ** relevance - 1) / (
            __import__("math").log2(rank + 1)
        )

    return score


def ndcg_at_k(ranked_ids, relevance_scores, k=10):
    actual_dcg = dcg_at_k(ranked_ids, relevance_scores, k)

    ideal_ids = sorted(
        relevance_scores,
        key=lambda chunk_id: relevance_scores[chunk_id],
        reverse=True
    )

    ideal_dcg = dcg_at_k(ideal_ids, relevance_scores, k)

    if ideal_dcg == 0:
        return 0.0

    return actual_dcg / ideal_dcg


def calculate_metrics(ranked_ids, relevance_scores):
    relevant_ids = {
        chunk_id
        for chunk_id, score in relevance_scores.items()
        if score > 0
    }

    return {
        "recall_at_5": recall_at_k(ranked_ids, relevant_ids),
        "precision_at_5": precision_at_k(ranked_ids, relevant_ids),
        "mrr_at_10": mrr_at_k(ranked_ids, relevant_ids),
        "ndcg_at_10": ndcg_at_k(ranked_ids, relevance_scores)
    }


# --------------------------------------------------
# LOAD BENCHMARK
# --------------------------------------------------

def load_benchmark():
    with BENCHMARK_PATH.open("r", encoding="utf-8") as file:
        benchmark = json.load(file)

    print(f"Benchmark questions loaded: {len(benchmark)}")

    return benchmark


# --------------------------------------------------
# LOAD VECTOR DATABASE
# --------------------------------------------------

def load_collection():
    client = chromadb.PersistentClient(path=str(DB_PATH))

    collection = client.get_collection(
        name=COLLECTION_NAME
    )

    data = collection.get(
        include=["documents", "metadatas"]
    )

    ids = data["ids"]
    documents = data["documents"]
    metadatas = data["metadatas"]

    if not ids or not documents:
        raise ValueError("Vector database contains no documents.")

    print(f"Vector database documents: {len(ids)}")

    return collection, ids, documents, metadatas


# --------------------------------------------------
# BM25 INITIALIZATION
# --------------------------------------------------

def build_bm25(documents):
    tokenized_documents = [
        tokenize(document or "")
        for document in documents
    ]

    return BM25Okapi(tokenized_documents)


# --------------------------------------------------
# RETRIEVAL METHODS
# --------------------------------------------------

def dense_retrieval(query, collection, model, top_k):
    query_embedding = model.encode(
        [QUERY_PREFIX + query],
        normalize_embeddings=True
    )

    results = collection.query(
        query_embeddings=query_embedding.tolist(),
        n_results=top_k,
        include=["distances"]
    )

    return results["ids"][0]


def bm25_retrieval(query, bm25, ids, top_k):
    query_tokens = tokenize(query)
    scores = bm25.get_scores(query_tokens)

    ranked_indices = sorted(
        range(len(scores)),
        key=lambda index: scores[index],
        reverse=True
    )

    valid_indices = [
        index for index in ranked_indices
        if scores[index] > 0.0
    ]

    return [
        ids[index]
        for index in valid_indices[:top_k]
    ]


def reciprocal_rank_fusion(dense_ids, bm25_ids, k=60):
    scores = defaultdict(float)

    for rank, chunk_id in enumerate(dense_ids, start=1):
        scores[chunk_id] += 1.0 / (k + rank)

    for rank, chunk_id in enumerate(bm25_ids, start=1):
        scores[chunk_id] += 1.0 / (k + rank)

    ranked_ids = sorted(
        scores,
        key=lambda chunk_id: scores[chunk_id],
        reverse=True
    )

    return ranked_ids


# --------------------------------------------------
# BENCHMARK VALIDATION
# --------------------------------------------------

def validate_chunk_ids(benchmark, database_ids):
    database_id_set = set(database_ids)

    missing_ids = set()

    for question in benchmark:
        for item in question["relevant_chunks"]:
            chunk_id = item["chunk_id"]

            if chunk_id not in database_id_set:
                missing_ids.add(chunk_id)

    if missing_ids:
        raise ValueError(
            "Benchmark contains chunk IDs missing from ChromaDB:\n"
            + "\n".join(sorted(missing_ids))
        )

    print("All benchmark chunk IDs exist in ChromaDB.")


# --------------------------------------------------
# EVALUATION
# --------------------------------------------------

def main():
    print("\n" + "=" * 65)
    print("GRAHAK AI - RETRIEVAL EVALUATION")
    print("=" * 65)

    benchmark = load_benchmark()

    collection, ids, documents, metadatas = load_collection()

    validate_chunk_ids(benchmark, ids)

    print("\nLoading embedding model...")

    model = SentenceTransformer(MODEL_NAME)

    print("Embedding model loaded.")

    print("\nBuilding BM25 index...")

    bm25 = build_bm25(documents)

    print("BM25 index ready.")

    methods = {
        "dense": [],
        "bm25": [],
        "hybrid": []
    }

    query_reports = []

    for question in benchmark:
        query_id = question["id"]
        query = question["query"]

        relevance_scores = {
            item["chunk_id"]: item["relevance"]
            for item in question["relevant_chunks"]
        }

        dense_ids = dense_retrieval(
            query,
            collection,
            model,
            min(DENSE_TOP_K, len(ids))
        )

        bm25_ids = bm25_retrieval(
            query,
            bm25,
            ids,
            min(BM25_TOP_K, len(ids))
        )

        hybrid_ids = reciprocal_rank_fusion(
            dense_ids,
            bm25_ids,
            RRF_K
        )

        rankings = {
            "dense": dense_ids,
            "bm25": bm25_ids,
            "hybrid": hybrid_ids
        }

        question_report = {
            "id": query_id,
            "query": query,
            "category": question["category"],
            "results": {}
        }

        for method, ranked_ids in rankings.items():
            metrics = calculate_metrics(
                ranked_ids,
                relevance_scores
            )

            methods[method].append(metrics)

            question_report["results"][method] = {
                "metrics": metrics,
                "top_5": ranked_ids[:5]
            }

        query_reports.append(question_report)

        print(
            f"Evaluated {query_id}: {query[:65]}"
        )

    # --------------------------------------------------
    # AVERAGE METRICS
    # --------------------------------------------------

    metric_names = [
        "recall_at_5",
        "precision_at_5",
        "mrr_at_10",
        "ndcg_at_10"
    ]

    summary = {}

    for method, results in methods.items():
        summary[method] = {}

        for metric in metric_names:
            average = sum(
                result[metric] for result in results
            ) / len(results)

            summary[method][metric] = round(average, 4)

    # --------------------------------------------------
    # PRINT RESULTS
    # --------------------------------------------------

    print("\n" + "=" * 65)
    print("AVERAGE RETRIEVAL METRICS")
    print("=" * 65)

    print(
        f"{'METRIC':<20}"
        f"{'DENSE':>12}"
        f"{'BM25':>12}"
        f"{'HYBRID':>12}"
    )

    print("-" * 56)

    labels = {
        "recall_at_5": "Recall@5",
        "precision_at_5": "Precision@5",
        "mrr_at_10": "MRR@10",
        "ndcg_at_10": "nDCG@10"
    }

    for metric in metric_names:
        print(
            f"{labels[metric]:<20}"
            f"{summary['dense'][metric]:>12.4f}"
            f"{summary['bm25'][metric]:>12.4f}"
            f"{summary['hybrid'][metric]:>12.4f}"
        )

    # --------------------------------------------------
    # SAVE REPORT
    # --------------------------------------------------

    report = {
        "benchmark_questions": len(benchmark),
        "database_documents": len(ids),
        "model": MODEL_NAME,
        "collection": COLLECTION_NAME,
        "metrics": summary,
        "per_question_results": query_reports
    }

    REPORT_PATH.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    with REPORT_PATH.open("w", encoding="utf-8") as file:
        json.dump(
            report,
            file,
            indent=2,
            ensure_ascii=False
        )

    print("\n" + "=" * 65)
    print("EVALUATION COMPLETED")
    print("=" * 65)

    print(f"Report saved to: {REPORT_PATH}")


if __name__ == "__main__":
    main()
