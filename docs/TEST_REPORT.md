# GraahakSaarthi — Verification & Test Report (`TEST_REPORT.md`)

**Verification Date:** `2026-12-06`  
**Audit Scope:** Full-Stack Post-Cleanup Verification across React 18/Vite 6, Express 5 (`83` routes), MySQL `8.0.44` (`27` tables), and FastAPI AI/RAG/OCR (`377` indexed chunks).

---

## 1. Test Commands & Observed Results

| Suite | Mode | Command | Result |
| :--- | :--- | :--- | :--- |
| **Backend Master Regression** | In-Memory / Mocked Units & Cross-Phase Rules | `cd backend; node tests/test-final-regression.js` | **168 / 168 passed** (`100% pass rate`) |
| **MySQL Connection & Inventory** | Real MySQL `8.0.44` (`graahak_ai`) | `cd backend; node database/test-connection.js` | **Passed** (`27` tables verified) |
| **AI Pipeline & FastAPI Endpoints** | Real `TestClient(app)`, ChromaDB, RapidOCR & `facts.py` | `cd ai-service; python -m unittest tests/test_pipeline.py -v` | **9 / 9 passed** (`42.928s`) |
| **Hybrid RAG Retrieval Evaluation** | 20-Question Legal Benchmark (`evaluate_retrieval.py`) | `cd ai-service; python src/evaluate_retrieval.py` | **Completed** (`Recall@5`: Hybrid `0.6417` vs Dense `0.5833` vs BM25 `0.5167`; `MRR@10`: `0.6947`; `nDCG@10`: `0.6295`) |
| **Master Live E2E Suite** | Real MySQL + Express `:5000` + FastAPI `:8000` | `node backend/tests/test-e2e-master.js` | **All Scenarios Passed** (Auth/Refresh Rotation, IDOR Block, Blank Image `UNREADABLE_OR_BLANK_IMAGE`, Scenario A–E, Action Plan, PDF/DOCX Export, Dark Pattern, Conversation, Hinglish Voice, Dashboard KPIs) |
| **Full Playwright Browser E2E** | Real Headless Microsoft Edge (`1280x800` & `375x812`) | `node tests/e2e/browser-verify.mjs` | **10 / 10 Stages Passed** (Video `848x478 readyState=4`, Tarazu SVG, Dark/Light toggle, `/grievance-platforms`, `0` mobile overflow, Register -> Dashboard, Multi-step Case Create, Real PDF Upload + PyMuPDF Extraction, Hybrid RAG Analysis + Action Plan, AI Draft Save + `.pdf` & `.docx` Export, Logout/Re-Login persistence, `0` console/page errors) |
| **Frontend Production Build** | Vite 6 Production Bundle | `npm.cmd run build` | **Passed** (`1725` modules built in `3.99s`) |

---

## 2. AI, RAG & Verification Boundary
- **Verified Live (`LOCAL_HYBRID_RAG` + `OCR_ONLY` + `FACT_GROUNDED_TEMPLATE`)**:
  - `GET /health` & `GET /api/ai/health` -> `rag_corpus_chunks: 377`, `vector_db_ready: true` (`BAAI/bge-small-en-v1.5`, 384-dim ChromaDB embeddings), `ocr_ready: true` (`RAPIDOCR_ONNXRUNTIME`).
  - Blank PNG OCR returned `extracted_text: ""` with `UNREADABLE_OR_BLANK_IMAGE` (zero hallucination); synthetic invoice PNG extracted exact amounts (`15,499`) and dates (`15/02/2026`).
- **Configuration-Dependent (`GEMINI_RAG` / `GEMINI_VISION`)**:
  - Integrated via official `google-genai` SDK (`ai-service/rag_engine.py`, `ai-service/document_processor.py`, `ai-service/main.py`). When `GEMINI_API_KEY` is blank in `ai-service/.env`, the platform runs offline cleanly via `LOCAL_HYBRID_RAG`, `RAPIDOCR_ONNXRUNTIME`, `PyMuPDF`, and `FACT_GROUNDED_TEMPLATE`.
