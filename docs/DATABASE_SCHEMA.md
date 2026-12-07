# GraahakSaarthi — MySQL Database Schema (`DATABASE_SCHEMA.md`)

**Engine:** MySQL `8.0.44` (`InnoDB`, `utf8mb4_unicode_ci`)  
**Database Name:** `graahak_ai`  
**Total Verified Tables:** **27**

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ refresh_sessions : has
    users ||--o{ user_consents : records
    users ||--o{ cases : owns
    users ||--o{ user_notifications : receives
    users ||--o{ fraud_triage_records : creates
    cases ||--o{ case_documents : attaches
    cases ||--o{ evidence_evaluations : evaluates
    cases ||--o{ case_timeline_events : logs
    cases ||--o{ case_loss_calculations : computes
    cases ||--o{ case_tasks : tracks
    cases ||--o{ ai_analysis_runs : persists
    cases ||--o{ evidence_contradictions : flags
    cases ||--o{ case_action_plans : recommends
    cases ||--o{ complaint_draft_versions : versions
    cases ||--o{ case_simulations : tests
    cases ||--o{ case_preparation_packages : bundles
    cases ||--o{ complaint_journeys : navigates
    complaint_journeys ||--o{ journey_step_history : records
    cases ||--o{ escalation_timeline_events : deadlines
    legal_rules ||--o{ legal_rule_versions : versions
    legal_rules ||--o{ legal_rule_applicability : applies_to
```

---

## 2. Complete Table Inventory (27 Tables)
1. `users` — Consumer accounts (`BIGINT` signed PK, normalized unique `email`, bcrypt `password_hash`, `role`, `token_version`, `is_active`).
2. `refresh_sessions` — Hashed (`SHA-256`) refresh tokens with single-use rotation, revocation, IP, user agent, and replay-detection revocation.
3. `user_consents` — Explicit privacy/AI terms acceptance timestamps & policy versions.
4. `cases` — Core consumer disputes (`user_id` FK, `issue_category`, `merchant_name`, `claimed_amount DECIMAL(12,2)`, `user_narrative`, `status` ENUM, `extended_metadata JSON`).
5. `case_documents` — Stored file metadata (`original_filename`, `stored_filename`, `file_path`, `mime_type`, `document_type`, `description`, `extraction_status`, `extracted_text MEDIUMTEXT`, `extracted_entities JSON`).
6. `evidence_evaluations` — Deterministic 4-pillar readiness snapshots (`strength_score`, `strength_level`, `verified_proofs JSON`, `missing_proofs JSON`, `recommendations JSON`).
7. `case_timeline_events` — Chronological user-entered and document-linked timeline milestones.
8. `case_loss_calculations` — Monetary breakdowns (`purchase_amount`, `delivery_installation_charges`, `repair_replacement_expenses`, `travel_communication_expenses`, `other_documented_expenses`, `refunds_received`, `gross_loss`, `net_loss`, `estimated_interest`, `total_estimated_claim`).
9. `case_tasks` — User follow-up action items linked to `cases` and `users`.
10. `ai_analysis_runs` — Persistent AI case intelligence snapshots (`analysis_reference`, `ai_mode`, `output_payload JSON`, `citations_json JSON`).
11. `evidence_contradictions` — Detected discrepancies across narrative/seller statements and payment/invoice proofs with `verification_status`.
12. `case_action_plans` — Generated 7-category case action plans (`plan_reference`, `plan_data JSON`).
13. `complaint_draft_versions` — Versioned complaint drafts with `draft_format` and `user_confirmed_facts` flag.
14. `case_simulations` — Saved hypothetical What-If simulator runs.
15. `case_preparation_packages` — Versioned Commission Preparation packages (`preparation_reference`, `package_data JSON`).
16. `fraud_triage_records` — Cyber/financial fraud triage assessments (`triage_reference`, `severity`, `urgency`, `intake_data JSON`, `triage_result JSON`).
17. `complaint_journeys` & 18. `journey_step_history` — Decision-tree journey progress & immutable step logs.
19. `escalation_rules` & 20. `escalation_timeline_events` — Sector waiting periods, filing windows & computed escalation deadlines.
21. `legal_rules`, 22. `legal_rule_versions`, 23. `legal_rule_applicability`, 24. `consumer_routes` — Versioned statutory rules & Indian sector route packs.
25. `user_notifications` — In-app user notifications & read status.
26. `audit_logs` — Security & account activity trail (`USER_REGISTERED`, `USER_LOGIN`, `PROFILE_UPDATED`, `PASSWORD_CHANGED`, `PERSONAL_DATA_EXPORTED`).
27. `rag_sources` — Verified official Indian knowledge source registry (10 official portals/statutes/guidelines).

---

## 3. Repeatable Migrations
All schema DDL is idempotent (`IF NOT EXISTS` + `INFORMATION_SCHEMA` column/index checks) and orchestrated in order by [setup-all.js](file:///D:/Graahak%20AI%20(Sem-5%20Grp%20project)/GRAAHAKSAARTHI/backend/database/setup-all.js):
```powershell
npm.cmd run backend:setup
```
