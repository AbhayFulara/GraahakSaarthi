# GraahakSaarthi — Feature Completion Matrix (`FEATURE_STATUS.md`)

| Feature | Status | Details & Evidence |
| :--- | :--- | :--- |
| **Homepage & Lower Background Video** | Implemented & Verified | Restored `public/media/brand-bg.mp4` (`H.264`), `.gs-lower-video-stage`, `poster`, reduced-motion guard & Play/Pause toggle; verified via Playwright. |
| **Animated Tarazu & Theme (Light/Dark)** | Implemented & Verified | Smooth Tarazu SVG animation + full light/dark CSS tokens verified via Playwright. |
| **Dedicated NCH & e-Jagriti Page (`/grievance-platforms`)** | Implemented & Verified | Clear pre-litigation NCH (`1915`) vs e-Jagriti comparison, verified official links, and non-portal disclosures. |
| **DB-Backed Auth & Session Management** | Implemented & Verified | Register (with consent), Login, Refresh Rotation (`HttpOnly` cookie + DB `refresh_sessions`), `/me`, Profile, Change Password, Export & Delete. |
| **MySQL Relational Database (27 Tables)** | Implemented & Verified | Idempotent setup (`setup-all.js`) & verified foreign-key integrity on MySQL `8.0.44`. |
| **AI Consumer Case Builder + Voice Input** | Implemented & Verified | 5-step wizard + browser Web Speech API (`en-IN`, `hi-IN`) + `/api/ai/transcribe` extraction requiring user confirmation. |
| **Document Upload, PyMuPDF & RapidOCR** | Implemented & Verified | Private disk storage, magic-byte validation, PyMuPDF + RapidOCR extraction, zero-hallucination warning on blank/blurred images. |
| **Evidence 4-Pillar Strength Engine** | Implemented & Verified | Weighted scoring & tailored missing-proof checklist persisted in `evidence_evaluations`. |
| **Automatic Timeline & Contradiction Detector** | Implemented & Verified | Chronological events + conservative discrepancy flags (`evidence_contradictions`) with user Confirm/Dismiss. |
| **Conversation & Dark Pattern Analyzers** | Implemented & Verified | Extract promises/refusals/dates from chats; screen checkout/pricing text/screenshots against CCPA Dark Patterns Guidelines 2023. |
| **Hybrid Vector + BM25 + TF-IDF RAG** | Implemented & Verified | ChromaDB (`BAAI/bge-small-en-v1.5`, 374 vectors) + BM25 + TF-IDF RRF over 377 chunks + Hinglish expansion + validated citations. |
| **Gemini LLM & Vision Integration** | Requires External Configuration | Wired via official `google-genai` SDK (`GEMINI_RAG`, `GEMINI_VISION`); operates cleanly offline via `LOCAL_HYBRID_RAG` / `OCR_ONLY` until `GEMINI_API_KEY` is provided. |
| **India Consumer Route Engine & Journey** | Implemented & Verified | Deterministic sector-aware routing (E-Commerce, Banking RB-IOS 2026, Insurance IRDAI, Telecom, FSSAI, Real Estate, Air Travel). |
| **Loss Calculator & Personalized Action Plan** | Implemented & Verified | Exact monetary breakdown + simple interest snapshots; 7-category Action Plan convertible to `case_tasks`. |
| **Complaint Editor + PDF & DOCX Export** | Implemented & Verified | 4 draft formats, version snapshots (`complaint_draft_versions`), real binary `.pdf` (`pdfkit`) & `.docx` (`docx`) export after review confirmation. |
| **What-If Simulator, Prep Package & Fraud Triage** | Implemented & Verified | Persistent hypothetical scenarios, Commission prep checklist, and urgent `1930` / `cybercrime.gov.in` triage rejecting raw OTP/PIN/CVV/card numbers. |
| **Real MySQL Dashboard & Knowledge Base** | Implemented & Verified | Live user KPIs (`total_estimated_claim_inr`, `total_net_loss_inr`, `strong_evidence_count`) + searchable `rag_sources` registry. |
