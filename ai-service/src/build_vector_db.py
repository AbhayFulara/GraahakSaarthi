import json
from pathlib import Path
import chromadb
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).resolve().parent.parent
INPUT_FILE = BASE_DIR / "data/processed/consumer_protection_act_embedding_documents.json"
DB_DIR = BASE_DIR / "data/chroma_db"
COLLECTION_NAME = "grahak_ai_legal_knowledge"
MODEL_NAME = "BAAI/bge-small-en-v1.5"
BATCH_SIZE = 32

def main():
    print("Loading embedding documents...")
    with open(INPUT_FILE, "r", encoding="utf-8") as file:
        documents = json.load(file)

    expected_docs = {doc["id"]: doc for doc in documents}
    expected_ids = set(expected_docs.keys())

    print("Connecting to ChromaDB...")
    client = chromadb.PersistentClient(path=str(DB_DIR))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"}
    )
    
    existing_data = collection.get(include=[])
    existing_ids = set(existing_data["ids"])
    
    missing_ids = expected_ids - existing_ids
    stale_ids = existing_ids - expected_ids
    
    print(f"Sync check: {len(missing_ids)} missing documents, {len(stale_ids)} stale documents.")
    
    if stale_ids:
        print(f"WARNING: Deleting {len(stale_ids)} stale IDs...")
        collection.delete(ids=list(stale_ids))
        
    if missing_ids:
        print(f"Upserting {len(missing_ids)} missing documents...")
        model = SentenceTransformer(MODEL_NAME)
        docs_to_insert = [expected_docs[doc_id] for doc_id in missing_ids]
        
        for start in range(0, len(docs_to_insert), BATCH_SIZE):
            batch = docs_to_insert[start:start + BATCH_SIZE]
            
            ids = [item["id"] for item in batch]
            texts = [item["text"] for item in batch]
            metadatas = [item["metadata"] for item in batch]
            
            embeddings = model.encode(
                texts,
                normalize_embeddings=True,
                show_progress_bar=False
            ).tolist()

            collection.upsert(
                ids=ids,
                documents=texts,
                metadatas=metadatas,
                embeddings=embeddings
            )
            print(f"Stored {min(start + BATCH_SIZE, len(docs_to_insert))}/{len(docs_to_insert)} new documents")

    print("\nVector database sync complete.")
    print(f"Expected documents: {len(documents)}")
    print(f"Stored documents: {collection.count()}")

if __name__ == "__main__":
    main()
