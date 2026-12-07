import os
import json
import re
from google import genai
import chromadb
from rank_bm25 import BM25Okapi

def tokenize(text):
    return re.findall(r"[a-zA-Z0-9]+", text.lower())

class DenseRetriever:
    def __init__(self, collection):
        self.collection = collection
    def search(self, query: str, top_k: int = 15):
        results = self.collection.query(query_texts=[query], n_results=top_k, include=["documents", "metadatas"])
        formatted = []
        if results and results["ids"] and results["ids"][0]:
            for chunk_id, doc, meta in zip(results["ids"][0], results["documents"][0], results["metadatas"][0]):
                formatted.append({"id": chunk_id, "text": doc, "metadata": meta})
        return formatted

class BM25Retriever:
    def __init__(self, embedding_documents):
        self.documents = embedding_documents
        self.corpus = [doc.get("text", "") for doc in embedding_documents]
        self.tokenized_corpus = [tokenize(doc) for doc in self.corpus]
        self.bm25 = BM25Okapi(self.tokenized_corpus)
    def search(self, query: str, top_k: int = 15):
        scores = self.bm25.get_scores(tokenize(query))
        scored_docs = []
        for idx, score in enumerate(scores):
            doc = self.documents[idx].copy()
            doc["score"] = float(score)
            scored_docs.append(doc)
        scored_docs.sort(key=lambda x: x["score"], reverse=True)
        return scored_docs[:top_k]

def hybrid_search(query, dense_retriever, bm25_retriever, top_k=10, rrf_k=60):
    dense_results = dense_retriever.search(query, top_k=top_k)
    raw_bm25_results = bm25_retriever.search(query, top_k=top_k)
    valid_bm25 = [doc for doc in raw_bm25_results if doc.get("score", 0) > 0.0]
    rrf_scores = {}
    for rank, doc in enumerate(dense_results):
        rrf_scores[doc["id"]] = rrf_scores.get(doc["id"], 0.0) + (1.0 / (rrf_k + rank + 1))
    for rank, doc in enumerate(valid_bm25):
        rrf_scores[doc["id"]] = rrf_scores.get(doc["id"], 0.0) + (1.0 / (rrf_k + rank + 1))
    fused_ids = sorted(rrf_scores.keys(), key=lambda x: rrf_scores[x], reverse=True)[:top_k]
    doc_lookup = {doc["id"]: doc for doc in dense_results + valid_bm25}
    return [doc_lookup[cid] for cid in fused_ids if cid in doc_lookup]

def test_rag():
    print("Initializing ChromaDB and Retrievers...")
    client_db = chromadb.PersistentClient(path="./data/chroma_db")
    collection = client_db.get_collection(name="grahak_ai_legal_knowledge")

    dense_retriever = DenseRetriever(collection)
    with open("data/processed/consumer_protection_act_embedding_documents.json", "r") as f:
        embedding_docs = json.load(f)
    bm25_retriever = BM25Retriever(embedding_docs)

    query = "Who qualifies as a consumer under Indian consumer protection law?"
    print(f"Running test query: {query}")
    search_results = hybrid_search(query, dense_retriever, bm25_retriever, top_k=3)

    context_blocks = [f"--- Document ID: {res['id']} ---\n{res['text']}" for res in search_results]
    citations = [res['id'] for res in search_results]

    print("Calling Gemini API...")
    genai_client = genai.Client()
    prompt = f"""You are GrahakAI, an expert AI legal assistant specializing in Indian Consumer Protection Law.
Answer the user's question accurately using ONLY the provided legal context below. 
Always cite the specific Document IDs / sections when stating legal rules.

Context:
{"\n\n".join(context_blocks)}

User Question: {query}

Answer:"""

    response = genai_client.models.generate_content(model="gemini-3.8-flash", contents=prompt)
    print("\n================ GENERATED ANSWER ================")
    print(response.text)
    print("\n================ SOURCES CITED ================")
    print(citations)

if __name__ == "__main__":
    test_rag()
