# GraahakSaarthi — Initial Project Audit (`PROJECT_AUDIT.md`)

**Audit Date:** 2026-12-06  
**Scope:** Recursive inspection of `GRAAHAKSAARTHI/`, `graahak-saarthi-backend-delivery/`, `GraahakSarthi-Backend-Share-Updated/`, `GrahakAI-RAG.zip`, `GRAAHAKSAARTHI.zip`, `DOC/`, `videos/`, and runtime environments.

---

## 1. Baseline Architecture Discovered
- **Frontend (`GRAAHAKSAARTHI/src/`)**: React 18 + Vite 6 + React Router 6 + Axios. Approved Three-Part Hero (`HeroSection.jsx`, `AnimatedTarazu.jsx`, `WorkflowCard.jsx`), Light/Dark theme (`ThemeContext.jsx`, `variables.css`), and case workspace architecture are present and building cleanly (`vite build`).
- **Backend (`GRAAHAKSAARTHI/backend/`)**: Express 5 + `mysql2/promise` + JWT + `bcrypt` + `helmet` + `cors` + `express-rate-limit` + `multer`. Consolidated from `graahak-saarthi-backend-delivery` (50 endpoints, superset of 20-endpoint `GraahakSarthi-Backend-Share-Updated`) + Phase 5 integration routes (60 registered routes total).
- **Database (`graahak_ai`, MySQL 8.0.44)**: 18 tables initialized and verified (`users`, `cases`, `case_documents`, `evidence_evaluations`, `case_timeline_events`, `case_loss_calculations`, `case_tasks`, `case_simulations`, `case_preparation_packages`, `fraud_triage_records`, `complaint_journeys`, `journey_step_history`, `escalation_rules`, `escalation_timeline_events`, `legal_rules`, `legal_rule_versions`, `legal_rule_applicability`, `consumer_routes`).
- **AI Microservice (`GRAAHAKSAARTHI/ai-service/`)**: FastAPI + Uvicorn + PyMuPDF + Pillow + `rank-bm25` + `scikit-learn` + `google-genai`. Indexes **374** chunks of the Consumer Protection Act, 2019 (`data/processed/consumer_protection_act_embedding_documents.json`). Runs in `LOCAL_HYBRID_RAG` mode (no `GEMINI_API_KEY` set in `.env`).

---

## 2. Concrete Defects & Missing Features Identified

| Area | Finding | Impact | Remediation Required |
| :--- | :--- | :--- | :--- |
| **Homepage Video** | `GRAAHAKSAARTHI/public/media/brand-bg.mp4` (`2,054,431` B, H.264 `avc1`) and `.gs-lower-video-stage` wrapper in `HomePage.jsx` + `pages.css` (present in `GRAAHAKSAARTHI.zip` & `Video3.mp4`) were missing from the extracted folder. | Lower homepage background video did not exist or play. | Restore `public/media/brand-bg.mp4`, restore `.gs-lower-video-stage` in `HomePage.jsx` & `pages.css`, add `poster="/media/customer-journey.jpg"`, `prefers-reduced-motion`, and a pause/play button. |
| **NCH & e-Jagriti Page** | Dedicated `/grievance-platforms` page is missing from routes and navigation. | Users lack a dedicated structured NCH (`1915` / `consumerhelpline.gov.in`) vs `e-jagriti.gov.in` comparison page. | Build `GrievancePlatformsPage.jsx` at `/grievance-platforms`, wire into Navbar, Sidebar & Footer, and keep detailed gov-portal docs off the homepage. |
| **Info Page Copy** | `CapabilitiesPage.jsx`, `HowItWorksPage.jsx`, `TrustPage.jsx` still display outdated `"Future AI Integration"` and `"browser localStorage only"` disclaimers. | Contradicts live MySQL + AI integration. | Update copy to reflect live MySQL + AI modes (`GEMINI_RAG` vs `LOCAL_HYBRID_RAG` / `FACT_GROUNDED_TEMPLATE`). |
| **Auth & Sessions** | Missing refresh-token rotation (`/api/auth/refresh`), `/logout`, `/me`, password change, profile update, consent logging, personal data export, and account deletion. | Incomplete session lifecycle per Section 12. | Add `refresh_sessions` and `user_consents` tables + auth endpoints + `SettingsPage` security/profile/export controls. |
| **Database Extensions** | Missing tables for `ai_analysis_runs`, `evidence_contradictions`, `case_action_plans`, `complaint_draft_versions`, `user_notifications`, `audit_logs`, and `rag_sources`. | AI runs, contradictions, action plans, notifications, and audit logs lack normalized relational persistence. | Create idempotent `migrate-phase7-full-intelligence.js` and add it to `setup-all.js`. |
| **AI Packages & Endpoints** | `chromadb`, `sentence_transformers`, `pytesseract`/`rapidocr` not installed; `/ai/v1/analyze-conversation`, `/ai/v1/analyze-dark-pattern`, `/ai/v1/transcribe`, `/ai/v1/detect-contradictions` missing; `data/chroma_db` not wired into `rag_engine.py`. | Screenshot/OCR fallback, conversation analyzer, dark-pattern analyzer, contradiction detector, voice intake, and vector semantic search incomplete. | Install OCR/Vector/Export packages, wire ChromaDB + real OCR + new FastAPI endpoints + Pydantic contracts + provenance ("Why This Finding?"). |
| **Personalized Action Plan** | No dedicated Action Plan generator or `/case/:id/action-plan` page converting findings + missing proofs + contradictions + route into prioritized convert-to-task actions. | Missing core Section 39 workflow bridge. | Implement backend Action Plan service/routes and frontend `ActionPlanPage.jsx`. |
| **Complaint PDF/DOCX Export** | `ComplaintEditorPage.jsx` currently only supports Copy Text and Print (`window.print()`). | Missing downloadable `.pdf` and `.docx` exports required by Section 32. | Add real backend/frontend PDF (`pdfkit`/`reportlab`) and DOCX (`docx`) generation verified with edited content. |
| **Frontend Test Gaps** | No Playwright E2E browser tests verifying rendered routes, responsive viewports, dark mode, homepage video playback, or interactive flows. | UI & media regressions could go undetected. | Install Playwright Chromium and run full E2E suite in `tests/e2e/`. |
