# GraahakSaarthi — AI & Hybrid RAG Pipeline (`AI_PIPELINE.md`)

---

## 1. Retrieval-Augmented Generation (RAG) Pipeline
Implemented in [rag_engine.py](file:///D:/Graahak%20AI%20(Sem-5%20Grp%20project)/GRAAHAKSAARTHI/ai-service/rag_engine.py) & [knowledge_base.py](file:///D:/Graahak%20AI%20(Sem-5%20Grp%20project)/GRAAHAKSAARTHI/ai-service/knowledge_base.py):
- **Knowledge Corpus**: **377** indexed chunks (**374** from Consumer Protection Act, 2019 `A2019-35.pdf` + **3** verified regulatory summaries covering E-Commerce Rules 2020 grievance windows, CCPA Dark Patterns Guidelines 2023, and NCH vs e-Jagriti official roles).
- **Dense Vector Retrieval**: Persistent ChromaDB collection `grahak_ai_legal_knowledge` (`374` vectors embedded with `BAAI/bge-small-en-v1.5`, 384 dimensions, cosine space).
- **Lexical Retrieval**: `BM25Okapi` + sublinear 1–2 gram `TfidfVectorizer` cosine similarity + statutory definition headword boosting + Hinglish/Hindi legal synonym expansion (`wapas` → `refund`, `kharaab` → `defective`, `garanti` → `warranty`, etc.).
- **Fusion**: Reciprocal Rank Fusion (`RRF`, `k = 60`) merges dense ChromaDB + BM25 + TF-IDF rankings.

---

## 2. Document Extraction & OCR Pipeline
Implemented in [document_processor.py](file:///D:/Graahak%20AI%20(Sem-5%20Grp%20project)/GRAAHAKSAARTHI/ai-service/document_processor.py):
1. **PDF Text Layer**: `pymupdf` extracts embedded text cleanly page by page (`PYMUPDF_TEXT_EXTRACTION`).
2. **Scanned PDF & Images**: Renders scanned PDF pages (`180` DPI) or inspects PNG/JPEG/WEBP images using **RapidOCR ONNX Runtime (`RAPIDOCR_ONNXRUNTIME`)** offline with mean confidence reporting (`OCR_ONLY`).
3. **Optional Multimodal Vision**: Uses Google GenAI SDK (`GEMINI_VISION`) when `GEMINI_API_KEY` is configured.
4. **Zero-Hallucination Rule**: Blank or blurred images return `UNREADABLE_OR_BLANK_IMAGE` with empty `extracted_text` (`""`) and explicit user warning — never fabricated OCR.

---

## 3. Transparent Operating Modes
| Mode | Condition | Behavior |
| :--- | :--- | :--- |
| `GEMINI_RAG` | `GEMINI_API_KEY` valid + RAG hits | Real LLM synthesis strictly grounded in retrieved official chunks + untrusted-input injection guard. |
| `LOCAL_HYBRID_RAG` | Default offline / fallback mode | Live Hybrid ChromaDB + BM25 + TF-IDF RRF returning verbatim statutory provisions & citations. |
| `OCR_ONLY` | Scanned PDF or Image via RapidOCR | Real local OCR text + regex extraction (`amounts`, `dates`, `gstins`, `order_or_invoice_ids`). |
| `FACT_GROUNDED_TEMPLATE` | Draft assist without Gemini | Generates structured complaint draft strictly from verified case records and timelines. |
