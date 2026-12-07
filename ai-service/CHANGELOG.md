# Changelog

## Fixes Implemented
- **src/prepare_embedding_documents.py**: Fixed enriched text selection and metadata/page provenance flattening.
- **src/hybrid_retrieval.py**: Filtered out zero-score BM25 results from RRF to prevent irrelevant document drift.
- **src/build_vector_db.py**: Added synchronization logic to safely diff expected vs. existing ChromaDB documents.
- **tests/test_pipeline.py**: Added foundational unit tests for the pipeline fixes.
