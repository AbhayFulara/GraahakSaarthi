# GraahakSaarthi (ग्राहक सारथी)

**AI-Powered Consumer Case Intelligence & Resolution Assistant**  
*Shikayat Se Samadhan Tak — Understand Your Rights. Strengthen Your Case. Take Informed Action.*

GraahakSaarthi is a full-stack, India-focused consumer grievance intelligence, evidence evaluation, statutory routing, and complaint-preparation platform built with **React 18 + Vite 6**, **Express 5 + MySQL 8 (`83` REST endpoints, `27` tables)**, and a **Python FastAPI AI & Unified Hybrid RAG Microservice**.

> **Important Disclosure:** GraahakSaarthi is an assistive consumer intelligence and document-preparation workspace — **not** an official government portal or law firm. Formal grievances must be filed directly by the consumer on official portals such as [National Consumer Helpline (NCH / INGRAM — 1915)](https://consumerhelpline.gov.in/), [e-Jagriti](https://e-jagriti.gov.in/), or [RBI CMS](https://cms.rbi.org.in/). Document OCR and RAG outputs never fabricate legal citations, case rulings, or unreadable text.

---

## Core Architecture & Tech Stack

```text
┌────────────────────────────┐      Axios + JWT / Cookies       ┌──────────────────────────────────────────┐
│  React 18 + Vite 6 UI      │ ───────────────────────────────▶ │  Express 5 Backend API (Port 5000)       │
│  (Light & Dark Themes)     │ ◀─────────────────────────────── │  • 83 REST Endpoints & IDOR Protection   │
│  • Consumer Rights RAG UI  │                                  │  • HttpOnly Refresh Session Rotation     │
│  • 5-Step Case Builder     │                                  │  • PDF (pdfkit) & DOCX (docx) Exports    │
│  • Evidence Vault & OCR    │                                  │  • Deterministic Sector Route Engine     │
│  • NCH & e-Jagriti Guide   │                                  └───────────────┬──────────────┬───────────┘
└────────────────────────────┘                                                  │              │
                                                                    MySQL2 Pool │              │ Internal HTTP
                                                                                ▼              ▼
                                                           ┌─────────────────────┐  ┌──────────────────────────────┐
                                                           │ MySQL 8 (graahak_ai)│  │ FastAPI AI Service (:8000)   │
                                                           │ • 27 Normalized     │  │ • 377 Base CPA 2019 Chunks   │
                                                           │   Tables & FKs      │  │   (ChromaDB BAAI/bge-small)  │
                                                           │ • Refresh Sessions  │  │ • 134 Multi-Act Statutes     │
                                                           │ • AI Run Provenance │  │ • 188 Supreme Court Rulings  │
                                                           │ • Consent & Audits  │  │ • Facts Engine (Forum & Fee) │
                                                           └─────────────────────┘  │ • RapidOCR + PyMuPDF         │
                                                                                    └──────────────────────────────┘
```

---

## Key Capabilities

- **Unified Hybrid Legal RAG (`GrahakLiteRAG` + ChromaDB):**
  - Combines **377 Consumer Protection Act, 2019 chunks** (ChromaDB `BAAI/bge-small-en-v1.5` dense vectors + BM25 + sublinear TF-IDF RRF), **134 statutory & CCPA guideline provisions** (CPA 2019, Consumer Protection E-Commerce Rules 2020, Dark Patterns Guidelines 2023, Misleading Advertisements Guidelines 2022), and **188 Supreme Court of India consumer protection precedents** (`ai-service/data/rag_lite/`).
  - Supports **English, Hindi, and Hinglish** query expansion plus deterministic INR pecuniary jurisdiction, statutory filing fee schedule (Rule 7), and Section 69 limitation calculations (`ai-service/facts.py`).
  - Operates **100% locally offline** (`LOCAL_HYBRID_RAG` / `OCR_ONLY` / `FACT_GROUNDED_TEMPLATE`) and upgrades automatically to **Gemini (`GEMINI_RAG` / `GEMINI_VISION` / 768-dim `.npy` dense dot-product)** when `GEMINI_API_KEY` is configured in `ai-service/.env`.
- **Evidence Intelligence & OCR (`RapidOCR ONNX` + `PyMuPDF`):**
  - Multi-format evidence vault with magic-byte upload validation, automated PDF/image entity extraction (amounts, GSTINs, invoice/order IDs, dates), and zero-hallucination guards returning empty text warnings on blank or unreadable images.
- **Discrepancy, Chat & Dark-Pattern Analyzers:**
  - Cross-checks claimed refund amounts, timeline events, and seller replies (`evidence_contradictions`); parses WhatsApp/email transcripts for promises and refusals; screens checkout flows against CCPA Dark Patterns Guidelines 2023.
- **Deterministic Route Engine, Loss Calculator, Action Plan & Exports:**
  - Sector-specific grievance routing (E-Commerce, Banking RB-IOS 2026, Insurance IRDAI, Telecom, Real Estate, Airlines, Food Safety), simple-interest documented loss calculator, 7-category actionable checklists, structured complaint drafting (4 formats + version history), binary `.pdf` & `.docx` downloads, What-If Readiness Simulator, and `1930` Fraud Triage (with strict PAN/OTP/CVV rejection guards).
- **Security & Auth:**
  - `bcrypt` password hashing, JWT access tokens + rotating `HttpOnly` refresh cookies (`refresh_sessions`), strict user ownership isolation across every case resource, Helmet, rate limiting, data export, and account deletion.

---

## Repository Structure

```text
GRAAHAKSAARTHI/
├── ai-service/               # FastAPI AI microservice, Unified Hybrid RAG, RapidOCR, PyMuPDF & facts engine
│   ├── data/
│   │   ├── chroma_db/        # Persistent ChromaDB vector store (BAAI/bge-small-en-v1.5)
│   │   ├── rag_lite/         # 134 multi-act statutes + 188 SC rulings (.json/.npy/bm25_tokens)
│   │   ├── chunks/           # Structured CPA 2019 provision chunks
│   │   ├── processed/        # Processed corpus & embedding documents
│   │   └── evaluation/       # 20-question legal retrieval benchmark & reports
│   ├── src/                  # Corpus ingestion, chunking & benchmark evaluation scripts
│   ├── tests/                # AI unit & FastAPI TestClient suite (test_pipeline.py)
│   ├── document_processor.py # PyMuPDF + RapidOCR + entity extraction pipeline
│   ├── facts.py              # Statutory Forum (Rules 2021), Filing Fee (Rules 2020) & Section 69 engine
│   ├── rag_lite_engine.py    # Dual-corpus RRF retriever (statutes + 188 SC precedents)
│   ├── rag_engine.py         # Unified LegalRAGEngine merging ChromaDB + GrahakLiteRAG
│   └── main.py               # FastAPI application (/health, /ai/v1/*, /api/ask)
├── backend/                  # Express 5 + MySQL 8 backend API (83 registered endpoints)
│   ├── database/             # Idempotent DDL setup & Phase 0–7 migrations (27 tables)
│   ├── src/                  # Config, controllers, middleware, models, routes, services, validators
│   └── tests/                # 168-test master regression + live MySQL/AI E2E suites
├── docs/                     # Architecture, DB Schema, API, AI Pipeline, Security & Test Reports
├── public/                   # Brand media assets (brand-bg.mp4, story-video.mp4, logos, posters)
├── src/                      # React 18 frontend (pages, hooks, services, context, CSS tokens)
├── tests/e2e/                # Full-stack headless Playwright browser E2E suite (browser-verify.mjs)
├── start-all.ps1             # Pre-flight DB check & unified PowerShell service launcher
└── package.json              # Root scripts (`dev`, `build`, `backend`, `ai`, `test`, `test:e2e`, `test:browser`)
```

---

## Quick Setup & Local Startup

### 1. Prerequisites
- **Node.js** `v20+` (`npm`)
- **Python** `3.11+` (`pip`)
- **MySQL Server** `8.0+`

### 2. Configure Environment Files
Copy the `.env.example` templates and fill in your local credentials:
- Root: `.env.example` → `.env` (`VITE_API_BASE_URL=http://localhost:5000/api`)
- Backend: `backend/.env.example` → `backend/.env` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=graahak_ai`, `JWT_SECRET`)
- AI Service: `ai-service/.env.example` → `ai-service/.env` (`GEMINI_API_KEY=` optional; leave blank for offline `LOCAL_HYBRID_RAG` mode)

### 3. Install Dependencies & Initialize MySQL (`graahak_ai`)
```powershell
npm install
cd backend; npm install; cd ..
pip install -r ai-service/requirements.txt

# Create & migrate all 27 MySQL tables cleanly:
npm run backend:setup
cd backend; npm run test:db; cd ..
```

### 4. Run All 3 Services
Use the unified launcher:
```powershell
./start-all.ps1
```
Or run each layer in separate terminals:
```powershell
npm run ai       # FastAPI AI & Unified RAG (http://localhost:8000/health)
npm run backend  # Express + MySQL API       (http://localhost:5000/api/health)
npm run dev      # React + Vite Frontend     (http://localhost:5173)
```

---

## Automated Verification Suites

| Suite | Scope | Command | Status |
| :--- | :--- | :--- | :--- |
| **Backend Master Regression** | 7 phase suites + 8 cross-phase statutory invariants | `npm.cmd test` | **168 / 168 Passed** |
| **AI & RAG Unit / API Suite** | `facts.py`, Unified RAG, OCR, Dark Patterns, `TestClient` | `cd ai-service; python -m unittest tests/test_pipeline.py -v` | **9 / 9 Passed** |
| **Live Full-Stack E2E API** | Real MySQL + Express + FastAPI + PDF/DOCX exports | `npm.cmd run test:e2e` | **Passed** |
| **Playwright Browser E2E** | Video, Tarazu, Auth, Case Wizard, Upload, RAG, Exports | `npm.cmd run test:browser` | **Passed (`0` errors)** |
| **Frontend Production Build** | Vite 6 bundle optimization check | `npm.cmd run build` | **Passed** |

---

## Documentation Index
- [CLEANUP_REPORT.md](./CLEANUP_REPORT.md) — Final audit cleanup & optimization summary
- [PROJECT_AUDIT.md](./PROJECT_AUDIT.md) — Audit of original baseline & resolved gaps
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System architecture & service boundaries
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md) — 27 MySQL tables & ER relationships
- [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) — Complete 83-endpoint REST specification
- [docs/AI_PIPELINE.md](./docs/AI_PIPELINE.md) — Unified Hybrid RAG, RapidOCR, Contradictions & AI modes
- [docs/RAG_SOURCE_REGISTRY.md](./docs/RAG_SOURCE_REGISTRY.md) — Official Indian legal & SC data sources
- [docs/SECURITY.md](./docs/SECURITY.md) — Refresh rotation, IDOR prevention & upload validation
- [docs/SETUP_GUIDE.md](./docs/SETUP_GUIDE.md) — Detailed environment & MySQL walkthrough
- [docs/FEATURE_STATUS.md](./docs/FEATURE_STATUS.md) — Complete feature status matrix
- [docs/TEST_REPORT.md](./docs/TEST_REPORT.md) — Recorded verification & benchmark results
- [docs/DEPLOYMENT_GUIDE.md](./docs/DEPLOYMENT_GUIDE.md) — Production deployment checklist
