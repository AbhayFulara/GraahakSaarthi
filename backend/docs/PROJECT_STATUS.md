# GraahakSaarthi — Project Status & Architecture Report
### Phase 0 through Phase 6 Backend Integration Status

**Last Updated:** November 15, 2026  
**Git Branch:** `feature/auth-and-user-ownership`  
**Git Working Tree:** Uncommitted changes present (23 modified files, new untracked modules/tests/docs; not staged or committed per project rules)  
**Backend Framework:** Node.js (v24.15.0) / Express 5.3.0 (CommonJS)  
**Database Architecture:** MySQL 8 (`mysql2/promise` with string BIGINT preservation)  
**Live MySQL Integration:** BLOCKED (Access denied for user 'root'@'localhost' using password: YES; credentials confirmation required from team/DBA)  
**Total Registered Express Endpoints:** 50 endpoints  
**Total Automated Tests:** 168 tests passing (160 individual phase unit tests + 8 cross-phase tests; 100% pass rate in in-memory isolated mode)  

---

## 1. Executive Implementation Summary

The GraahakSaarthi backend is fully implemented across all planned feature and hardening phases (Phase 0 through Phase 5). All core routing, legal knowledge versioning, procedural escalation, dashboard aggregation, what-if simulation, commission preparation package generation, and scam/fraud triage modules have been designed, coded, hardened, and verified with zero external AI/LLM network dependencies. Live database integration remains PENDING until executed by the designated team member.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        GRAAHAK SAARTHI BACKEND                         │
├───────────────────┬────────────────────────────────────────────────────┤
│ Phase 0           │ Authentication, JWT HS256, Case Ownership Scoping   │
├───────────────────┼────────────────────────────────────────────────────┤
│ Phase 1           │ India Consumer Route Engine & Legal Rule Versions  │
├───────────────────┼────────────────────────────────────────────────────┤
│ Phase 2           │ Complaint Journey Navigator & Automatic Escalation │
├───────────────────┼────────────────────────────────────────────────────┤
│ Phase 3           │ Consumer Case Dashboard & What-if Case Simulator   │
├───────────────────┼────────────────────────────────────────────────────┤
│ Phase 4           │ Commission Preparation Mode & Scam / Fraud Triage  │
├───────────────────┼────────────────────────────────────────────────────┤
│ Phase 5           │ Final Master Regression, Security Audit & Handoff │
└───────────────────┴────────────────────────────────────────────────────┘
```

---

## 2. Phase-by-Phase Module Breakdown

### Phase 0: Authentication & User Ownership
- User registration (`POST /api/auth/register`) with bcrypt cost 12, complexity requirements, 72-byte password protection, and forced `CONSUMER` role assignment.
- User login (`POST /api/auth/login`) with constant-time dummy bcrypt hash evaluation for non-existent users (mitigating account enumeration attacks).
- Strict HS256 JWT issuance with verified `sub`, `iss`, `aud`, `iat`, `exp`, and `token_version`.
- Case ownership middleware (`authorizeCaseOwnership`) preventing cross-user access to cases, documents, evidence, timeline, loss calculations, journeys, and simulations (returns `404 Not Found`).
- Security hardening: Helmet mounted at the root, CORS `credentials: false`, strict `trust proxy` environment parsing, and rate limiting.

### Phase 1: India Consumer Route Engine & Legal Rule Version Tracking
- Authoritative statutory knowledge base tracking versions and temporal effective dates (`CPA 2019`, `CPA 1986`, `RB-IOS 2021`, `RB-IOS 2026`, `Insurance Ombudsman Rules 2017`).
- Rule-based route engine (`POST /api/route-engine/evaluate`) evaluating jurisdiction, regulatory pathways, maintainability prerequisites, and evidence checklists.
- Unverified draft rule quarantining (`DRAFT_UNVERIFIED` rules excluded from production routing).
- Pure deterministic logic with zero AI/LLM latency or hallucination risks.

### Phase 2: Complaint Journey Navigator & Automatic Escalation Timeline
- State machine workflow (`NOT_STARTED`, `ACTION_REQUIRED`, `WAITING_FOR_PROVIDER`, `ELIGIBILITY_REVIEW_REQUIRED`, `ESCALATION_AVAILABLE`, `RESOLVED`, `CLOSED`).
- Regulatory distinction: Sector regulators (RBI, IRDAI, TRAI, FSSAI, DGCA) for regulatory compliance vs Consumer Commissions (DCDRC/SCDRC/NCDRC) for financial damages/compensation.
- Automatic escalation timeline with deterministic idempotency keys, avoiding duplicate event insertion during timeline recalculations.
- Strict calendar-date Section 69 limitation calculation and condonation awareness.

### Phase 3: Consumer Case Dashboard & What-if Case Simulator
- Unified aggregation API (`GET /api/dashboard`, `/cases`, `/activity`, `/summary`) summarizing cases, milestones, and evidence coverage.
- Pure deterministic scenario simulator (`POST /api/simulator/evaluate`) projecting outcomes without mutating original cases or inserting real escalation timeline events.
- Pecuniary jurisdiction determined strictly on the **value of goods or services paid as consideration** under the 2021 Jurisdiction Rules.

### Phase 4: Commission Preparation Mode & Scam/Fraud Triage
- Preparation package generator (`POST /api/cases/:id/preparation/generate`) structuring case facts, parties, chronological history, evidence inventory, loss calculations, and statutory references.
- Evidence index masks raw storage paths and includes legal admissibility disclaimers.
- Real-time fraud triage (`POST /api/fraud-triage`) covering 10 incident categories (unauthorized debits, UPI fraud, card skimming, fake sellers, digital arrest impersonation).
- Prohibited authentication data filter rejecting OTPs, PINs, CVVs, passwords, and 16-digit card numbers with `400 Bad Request`.
- RBI customer liability framework under Circular `DBR.No.Leg.BC.78/09.07.005/2017-18` distinguishing customer negligence, third-party breach, and bank negligence without false promises of universal 72-hour zero liability.

---

## 3. Automated Test Metrics

All 168 tests pass with 100% success rate in in-memory execution mode without requiring a live MySQL daemon:

| Suite File | Scope | Test Count | Status |
|---|---|---|---|
| `tests/test-phase0-stage3-unit.js` | Auth & Registration | 13 | PASSED |
| `tests/test-phase0-stage4-unit.js` | JWT & Role Middleware | 16 | PASSED |
| `tests/test-phase0-stage5-unit.js` | Case Ownership & Security | 18 | PASSED |
| `tests/test-phase1-unit.js` | Legal Route Engine & Rule Versions | 20 | PASSED |
| `tests/test-phase2-unit.js` | Journey Navigator & Escalation Timeline | 23 | PASSED |
| `tests/test-phase3-unit.js` | Case Dashboard & What-if Simulator | 30 | PASSED |
| `tests/test-phase4-unit.js` | Commission Preparation & Fraud Triage | 40 | PASSED |
| `tests/test-final-regression.js` | Cross-Phase Master Integration Battery | 8 | PASSED |
| **Total Test Count** | **Master Regression Suite** | **168** | **100% PASSED** |

### Phase 5.2 Security Hardening Enhancements
1. **Direct Parameterized Query Scoping**:
   - Every lookup for persisted resources (`/api/journey/:journeyId`, `/api/simulator/:simulationId`, `/api/preparation/:preparationId`, `/api/fraud-triage/:triageId`) scopes queries directly in SQL (`id = ? AND user_id = ?`).
   - Non-owners or non-existent resources return a uniform `404 Not Found` without revealing existence or data.
2. **Journey Navigator Access & Guest Exploration**:
   - `POST /api/journey/evaluate` accepts unauthenticated requests for stateless pre-complaint legal exploration (returning `journey_id: null` without creating database records).
   - `GET /api/journey/:journeyId` and `PATCH /api/journey/:journeyId/progress` require authenticated tokens and strictly enforce ownership.
3. **Fraud Negligence Separation**:
   - `fraudTriageService` explicitly distinguishes consumer-reported facts (`consumer_reported_credential_sharing`), backend liability mapping under RBI Circular Clause 7, and investigative status (`PENDING_BANK_OR_FORENSIC_INVESTIGATION`), safely flagging contradictory facts (`NEEDS_REVIEW`).
4. **Verified 50 Route Inventory**:
   - Express router reflection confirms exactly 50 registered routes.
   - Clarified that `/api/auth/me` is not implemented; consumer profile is encoded in the JWT token.

---

### Phase 6 Live Database Integration Audit
- **Pre-Integration Code Audit:**
  - `src/config/db.js` audited and hardened: `DB_NAME` environment variable is strictly mandatory; throws fatal configuration error if empty, refusing fallback to `graahak_ai`.
  - All five migration scripts (`migrate-phase0-auth.js` through `migrate-phase4-preparation-fraud.js`) verified for restartability and idempotent `INFORMATION_SCHEMA` existence checks before DDL execution.
  - Foreign key dependency hierarchy verified: `users` → `cases` → child tables (`case_documents`, `evidence_evaluations`, `case_timeline_events`, `case_loss_calculations`, `complaint_journeys`, `whatif_simulations`, `case_preparation_packages`, `fraud_triage_records`).
- **Database Identity & Connectivity Check:**
  - Configured target database: `graahak_ai_test` (local isolated test database; verified that production/staging databases are never referenced).
  - Local host detected: macOS arm64 running `MySQL 8.0.44 Community Server`.
  - Read-only connection attempt with configured user `root` resulted in `ER_ACCESS_DENIED_ERROR (errno 1045, sqlState 28000): Access denied for user 'root'@'localhost' (using password: YES)`.
  - Direct passwordless connection attempt also returned error 1045.
  - Per strict safety directives, database permissions were not modified and retries were halted.
- **Phase 6 Status:** **BLOCKED** pending DBA/teammate credential authorization.

---

## 4. Pending Tasks for Team Handoff

1. **MySQL 8 Database Credential Provisioning (BLOCKER)**:
   - Provide valid credentials for `localhost:3306` with permissions on `graahak_ai_test`.
   - Once authorized, run migrations sequentially as specified in `docs/DATABASE_INTEGRATION_RUNBOOK.md`.
2. **Frontend Wiring**:
   - Consume standardized REST endpoints documented in `docs/API_REFERENCE.md` and `docs/TEAM_HANDOFF.md`.
3. **AI Team Integration Boundary**:
   - The AI team owns Python, FastAPI, OCR, NLP, RAG, and LLM processing. The Node.js backend serves as the source of truth for case management and statutory workflows.
