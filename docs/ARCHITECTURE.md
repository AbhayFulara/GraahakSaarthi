# GraahakSaarthi — System Architecture (`ARCHITECTURE.md`)

**Tagline:** *Shikayat Se Samadhan Tak*  
**Role:** AI-Powered Consumer Case Intelligence & Resolution Assistant for Indian Consumers.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    U["Browser (React 18 + Vite 6)"] -->|"REST JSON + Bearer JWT + HttpOnly Refresh Cookie"| EX["Express 5 API Gateway (:5000)"]
    EX -->|"Parameterized SQL (mysql2/promise)"| DB[("MySQL 8.0 'graahak_ai' (27 Tables)")]
    EX -->|"Private File Stream (Multer)"| FS[("backend/uploads/ (Private Storage)")]
    EX -->|"Internal HTTP (/ai/v1/*)"| AI["Python FastAPI AI Service (:8000)"]
    AI -->|"Dense Vectors + BM25 + TF-IDF RRF"| CH[("ChromaDB + CPA 2019 Corpus (377 Chunks)")]
    AI -->|"PyMuPDF + RapidOCR ONNX"| OCR["Document & Image OCR"]
    AI -->|"Optional Synthesis / Vision OCR (GEMINI_API_KEY)"| GEM["Google Gemini GenAI SDK"]
```

---

## 2. Strict Boundary Rules
1. **Frontend → Express Only**: React never connects to MySQL, ChromaDB, FastAPI `:8000`, or external LLM APIs directly.
2. **Express Owns Security & Persistence**: Handles JWT HS256 access tokens, SHA-256 rotated refresh sessions (`refresh_sessions`), bcrypt (cost 12) password hashing, strict IDOR ownership guards (`user_id`), rate limiting, Helmet, and deterministic rule engines (Route Engine, Evidence 4-Pillar Engine, Loss Calculator, Action Plan, Fraud Triage).
3. **FastAPI Owns Extraction & Grounded AI**: Handles PDF text layer extraction (PyMuPDF), offline OCR (RapidOCR), hybrid retrieval (ChromaDB `BAAI/bge-small-en-v1.5` + BM25Okapi + TF-IDF RRF), conversation & dark-pattern analysis, contradiction checking, and optional Gemini generation.
4. **Non-Government Portal Guardrail**: GraahakSaarthi never submits grievances to `consumerhelpline.gov.in` or `e-jagriti.gov.in` automatically and never fabricates docket numbers or legal citations.

---

## 3. Canonical Directory Layout
- `GRAAHAKSAARTHI/src/` — React frontend components, pages, hooks, repositories, Axios client, contexts.
- `GRAAHAKSAARTHI/public/media/` — Homepage background video (`brand-bg.mp4`), customer journey story media (`story-video.mp4`, `customer-journey.jpg`).
- `GRAAHAKSAARTHI/backend/` — Express API server (`server.js`), controllers, services, models, validators, database migrations (`setup-all.js`), and test suites (`tests/`).
- `GRAAHAKSAARTHI/ai-service/` — Python FastAPI service (`main.py`), Hybrid RAG (`rag_engine.py`, `knowledge_base.py`), OCR (`document_processor.py`), Chroma vector store (`data/chroma_db/`).
- `GRAAHAKSAARTHI/tests/e2e/` — Playwright end-to-end browser verification tests.
- `GRAAHAKSAARTHI/docs/` — System, schema, API, security, setup, test, and deployment documentation.
