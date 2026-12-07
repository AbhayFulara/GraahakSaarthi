# GraahakSaarthi — Backend Team Handoff Document
### Complete Architectural Blueprint, Endpoint Inventory, Integration Boundaries & Runbook

---

## 1. Backend Architecture

- **Runtime**: Node.js (v18.0.0+ / v20.0.0+ / v22.0.0+)
- **Web Framework**: Express 5 (CommonJS)
- **Database Engine**: MySQL 8.0+
- **Driver**: `mysql2/promise` configured with `supportBigNumbers: true` and `bigNumberStrings: true`
- **Security Middleware**: Helmet, CORS (`credentials: false`), Express Rate Limit, JWT (HS256)
- **Design Pattern**: Routes → Validators → Controllers → Services → Models → MySQL 8

```
           [ Client / Frontend Application ]
                           │
                 Bearer JWT Authorization
                           │
                           ▼
                  [ Express Router ]
                           │
                 [ Auth & Validation ]
                (authenticateToken, ownership,
                 prohibited credential checks)
                           │
                           ▼
                [ Controllers Layer ]
              (HTTP status, envelope formats)
                           │
                           ▼
                 [ Services Layer ]
              (Deterministic business logic,
               statutory rules, timeline math)
                           │
                           ▼
                  [ Models Layer ]
             (Parameterized SQL, string BIGINTs)
                           │
                           ▼
                   [ MySQL 8 Pool ]
```

---

## 2. Complete API Endpoint Inventory (50 Registered Express Routes)

| # | Method | Path | Auth Required | Ownership Enforced | Validator | Controller | Service |
|---|---|---|---|---|---|---|---|
| **Health** |
| 1 | `GET` | `/api/health` | No | No | None | Inline | System Uptime |
| **Authentication (Phase 0)** |
| 2 | `POST` | `/api/auth/register` | No | No | `validateRegister` | `AuthController.register` | `AuthService.registerUser` |
| 3 | `POST` | `/api/auth/login` | No | No | `validateLogin` | `AuthController.login` | `AuthService.loginUser` |
| **Case Management & Evidence (Base & Phases 0–4)** |
| 4 | `POST` | `/api/cases` | Yes | Bound to `req.user.id` | `validateCreateCase` | `CaseController.createCase` | `CaseService.createCase` |
| 5 | `GET` | `/api/cases` | Yes | Scoped to `req.user.id` | `validateGetCasesQuery` | `CaseController.getCases` | `CaseService.getCases` |
| 6 | `GET` | `/api/cases/:id` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `CaseController.getCaseById` | `CaseService.getCaseById` |
| 7 | `PATCH`| `/api/cases/:id` | Yes | `authorizeCaseOwnership` | `validateUpdateCase` | `CaseController.updateCase` | `CaseService.updateCase` |
| 8 | `DELETE`| `/api/cases/:id` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `CaseController.deleteCase` | `CaseService.deleteCase` |
| 9 | `POST` | `/api/cases/:id/documents` | Yes | `authorizeCaseOwnership` | `validateDocumentUpload` | `DocumentController.upload` | `DocumentService.uploadDocument` |
| 10| `GET`  | `/api/cases/:id/documents` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `DocumentController.getByCase` | `DocumentService.getDocumentsByCase` |
| 11| `GET`  | `/api/cases/:id/documents/:docId/file` | Yes | `authorizeCaseOwnership` | `validateDocId` | `DocumentController.download` | `DocumentService.getDocumentFile` |
| 12| `PATCH`| `/api/cases/:id/documents/:docId` | Yes | `authorizeCaseOwnership` | `validateUpdateDocument` | `DocumentController.update` | `DocumentService.updateDocument` |
| 13| `DELETE`| `/api/cases/:id/documents/:docId` | Yes | `authorizeCaseOwnership` | `validateDocId` | `DocumentController.delete` | `DocumentService.deleteDocument` |
| 14| `POST` | `/api/cases/:id/evidence/evaluate` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `EvidenceController.evaluate` | `EvidenceService.evaluate` |
| 15| `GET`  | `/api/cases/:id/evidence` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `EvidenceController.getLatest` | `EvidenceService.getLatest` |
| 16| `GET`  | `/api/cases/:id/timeline` | Yes | `authorizeCaseOwnership` | `validateGetTimelineQuery` | `TimelineController.getTimeline` | `TimelineService.getTimeline` |
| 17| `POST` | `/api/cases/:id/timeline` | Yes | `authorizeCaseOwnership` | `validateCreateEvent` | `TimelineController.createEvent` | `TimelineService.createEvent` |
| 18| `PATCH`| `/api/cases/:id/timeline/:eventId` | Yes | `authorizeCaseOwnership` | `validateUpdateEvent` | `TimelineController.updateEvent` | `TimelineService.updateEvent` |
| 19| `DELETE`| `/api/cases/:id/timeline/:eventId` | Yes | `authorizeCaseOwnership` | `validateEventId` | `TimelineController.deleteEvent` | `TimelineService.deleteEvent` |
| 20| `POST` | `/api/cases/:id/loss/calculate` | Yes | `authorizeCaseOwnership` | `validateCalculateLoss` | `LossCalculatorController.calculate` | `LossCalculatorService.calculate` |
| 21| `GET`  | `/api/cases/:id/loss` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `LossCalculatorController.getLatest` | `LossCalculatorService.getLatest` |
| 22| `GET`  | `/api/cases/:id/loss/history` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `LossCalculatorController.getHistory` | `LossCalculatorService.getHistory` |
| 23| `GET`  | `/api/cases/:id/journey` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `JourneyController.getCaseJourney` | `JourneyService.getCaseJourney` |
| 24| `GET`  | `/api/cases/:id/escalation-timeline` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `EscalationTimelineController.get` | `EscalationTimelineService.getTimeline` |
| 25| `POST` | `/api/cases/:id/escalation/recalculate` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `EscalationTimelineController.recalc` | `EscalationTimelineService.recalc` |
| 26| `GET`  | `/api/cases/:id/simulations` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `SimulatorController.getByCase` | `SimulatorService.getByCase` |
| 27| `POST` | `/api/cases/:id/preparation/generate` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `PreparationController.generate` | `PreparationService.generate` |
| 28| `GET`  | `/api/cases/:id/preparation` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `PreparationController.getByCase` | `PreparationService.getByCase` |
| 29| `GET`  | `/api/cases/:id/fraud-triage` | Yes | `authorizeCaseOwnership` | `validateCaseId` | `FraudTriageController.getByCase`| `FraudTriageService.getByCase` |
| **Legal Knowledge & Version Tracking (Phase 1)** |
| 30| `GET`  | `/api/legal/rules` | Yes | No (Public Knowledge) | `validateLegalQuery` | `LegalController.getRules` | `LegalService.getRules` |
| 31| `GET`  | `/api/legal/rules/:ruleId` | Yes | No (Public Knowledge) | `validateRuleId` | `LegalController.getRuleById` | `LegalService.getRuleById` |
| 32| `GET`  | `/api/legal/rules/:ruleId/versions` | Yes | No (Public Knowledge) | `validateRuleId` | `LegalController.getRuleVersions` | `LegalService.getRuleVersions` |
| 33| `GET`  | `/api/legal/versions/current` | Yes | No (Public Knowledge) | `validateLegalQuery` | `LegalController.getCurrentVersions`| `LegalService.getCurrentVersions`|
| 34| `GET`  | `/api/legal/versions/:versionId` | Yes | No (Public Knowledge) | `validateVersionId` | `LegalController.getVersionById` | `LegalService.getVersionById` |
| **India Consumer Route Engine (Phase 1)** |
| 35| `POST` | `/api/route-engine/evaluate` | Optional JWT | If `case_id` provided | `validateEvaluateRoute` | `RouteEngineController.evaluateRoute` | `RouteEngineService.evaluateRoute` |
| 36| `GET`  | `/api/route-engine/catalogue` | No / Optional | No (Public Knowledge) | None | `RouteEngineController.getCatalogue` | `RouteEngineService.getCatalogue` |
| **Complaint Journey Navigator (Phase 2)** |
| 37| `POST` | `/api/journey/evaluate` | Optional JWT | Stateless guest if unauth; bound to user/case if auth | `validateEvaluateJourney` | `JourneyController.evaluateJourney` | `JourneyService.evaluateJourney` |
| 38| `GET`  | `/api/journey/:journeyId` | Yes | Scoped to `req.user.id` (`id = ? AND user_id = ?`) | `validateJourneyId` | `JourneyController.getJourney` | `JourneyService.getJourney` |
| 39| `PATCH`| `/api/journey/:journeyId/progress` | Yes | Scoped to `req.user.id` (`id = ? AND user_id = ?`) | `validateProgressJourney` | `JourneyController.progressJourney` | `JourneyService.progressJourney` |
| **Consumer Case Dashboard (Phase 3)** |
| 40| `GET`  | `/api/dashboard` | Yes | Scoped to `req.user.id` | None | `DashboardController.getDashboard` | `DashboardService.getDashboard` |
| 41| `GET`  | `/api/dashboard/cases` | Yes | Scoped to `req.user.id` | `validateDashboardPagination`| `DashboardController.getCases` | `DashboardService.getCases` |
| 42| `GET`  | `/api/dashboard/activity` | Yes | Scoped to `req.user.id` | `validateDashboardPagination`| `DashboardController.getActivity` | `DashboardService.getActivity` |
| 43| `GET`  | `/api/dashboard/summary` | Yes | Scoped to `req.user.id` | None | `DashboardController.getSummary` | `DashboardService.getSummary` |
| **What-if Case Simulator (Phase 3)** |
| 44| `POST` | `/api/simulator/evaluate` | Yes | If `case_id` provided | `validateSimulatorEvaluate`| `SimulatorController.evaluate` | `SimulatorService.evaluate` |
| 45| `GET`  | `/api/simulator/:simulationId` | Yes | Scoped to `req.user.id` | `validateSimulationId` | `SimulatorController.getById` | `SimulatorService.getById` |
| **Commission Preparation Mode (Phase 4)** |
| 46| `GET`  | `/api/preparation/:preparationId` | Yes | Scoped to `req.user.id` | `validatePreparationLookup`| `PreparationController.getById` | `PreparationService.getById` |
| 47| `GET`  | `/api/preparation/:preparationId/evidence-index`| Yes | Scoped to `req.user.id` | `validatePreparationLookup`| `PreparationController.getEvIndex` | `PreparationService.getEvIndex` |
| **Scam / Fraud Triage (Phase 4)** |
| 48| `POST` | `/api/fraud-triage` | Yes | Scoped to `req.user.id` | `validateFraudTriageEvaluate`| `FraudTriageController.evaluate` | `FraudTriageService.evaluate` |
| 49| `GET`  | `/api/fraud-triage/:triageId` | Yes | Scoped to `req.user.id` | None | `FraudTriageController.getById` | `FraudTriageService.getById` |
| 50| `PATCH`| `/api/fraud-triage/:triageId` | Yes | Scoped to `req.user.id` | `validateFraudTriageUpdate` | `FraudTriageController.update` | `FraudTriageService.update` |

> [!IMPORTANT]
> **Authentication & Endpoint Scope Clarifications:**
> - **Total Express Routes:** Exactly 50 endpoints are registered in `server.js`.
> - **`/api/auth/me` Status:** Does **NOT** exist and is not registered. User identity (`id`, `name`, `email`, `role`) is embedded inside the issued JWT token. Frontend applications decode the JWT client-side or validate identity via protected endpoints.
> - **Resource Ownership Security:** Direct parameterized SQL queries enforce `id = ? AND user_id = ?` across all persisted entity lookups (`/api/journey/:journeyId`, `/api/simulator/:simulationId`, `/api/preparation/:preparationId`, `/api/fraud-triage/:triageId`). Non-owners receive 404 without leaking resource existence.
> - **Journey Authentication Model:** `POST /api/journey/evaluate` accepts optional authentication for guest pre-complaint exploration (returns `journey_id: null` statelessly). Stored journey viewing (`GET /:journeyId`) and progress (`PATCH /:journeyId/progress`) strictly enforce authenticated ownership.

---

## 3. Division of Responsibilities with the AI Team

| Functional Area | Backend (Node.js / Express 5) | AI Team (Python / FastAPI / Cloud AI) |
|---|---|---|
| **Case Management & CRUD** | Sole Owner (MySQL 8 persistence) | Consumer of REST APIs |
| **Document Storage & Upload** | Sole Owner (Multer storage & metadata) | Consumer (reads staged files for OCR) |
| **OCR & Text Extraction** | Out of scope | Sole Owner |
| **LLM, Embeddings, Vector DB & RAG**| Out of scope | Sole Owner |
| **Statutory Knowledge & Rule Versions**| Sole Owner (Deterministic law engine) | Out of scope |
| **Pecuniary Jurisdiction Calculation** | Sole Owner (Strict 2021 Rules consideration) | Out of scope |
| **Complaint Journey State Machine** | Sole Owner (Deterministic state transitions)| Out of scope |
| **Escalation Timeline Math** | Sole Owner (Idempotent deadline scheduler) | Out of scope |
| **What-if Case Simulator** | Sole Owner (Deterministic rule overrides) | Out of scope |
| **Commission Preparation Packaging**| Sole Owner (Snapshot assembly & disclaimers) | Out of scope |
| **Fraud & Scam Rule-based Triage** | Sole Owner (RBI circular rule evaluation) | Out of scope (AI fraud detection is separate) |

---

## 4. Frontend Integration Expectations

1. **Authentication**:
   - Store the returned JWT in a secure client storage mechanism (e.g., HTTP-only cookie or memory).
   - Attach header: `Authorization: Bearer <token>` on all `/api/*` endpoints (except `/api/health` and `/api/auth/register`/`login`).
2. **Response Envelope Format**:
   - Success responses follow: `{ success: true, message: string, data: any, meta?: object }`.
   - Error responses follow: `{ success: false, message: string, error?: string, errors?: string[] }`.
3. **Pecuniary Jurisdiction Rendering**:
   - Always prompt consumers for the **value of goods or services paid as consideration** (invoice total). Do NOT pass compensation claimed or damages as consideration.
4. **Mandatory Non-Filing Declaration**:
   - The frontend UI MUST render the following disclaimer whenever displaying preparation packages or journey escalation steps:
   > *"GraahakSaarthi is an assistive decision-support tool. Generating or saving a preparation package does not constitute formal filing before a District, State, or National Consumer Commission. Official complaint filing must be executed directly by the consumer on official government portals (e.g. e-daakhil.nic.in)."*
5. **Sensitive Authentication Credentials**:
   - The frontend must NEVER prompt for, collect, or transmit OTPs, PINs, CVVs, passwords, UPI PINs, or full credit/debit card numbers. Payloads containing such data are rejected by the backend validator with HTTP 400.

---

## 5. Test Commands & Verification

To execute the entire automated regression suite (163 unit & functional tests):

```bash
# Run complete master regression suite
node tests/test-final-regression.js

# Or run individual phase suites
node tests/test-phase0-stage3-unit.js
node tests/test-phase0-stage4-unit.js
node tests/test-phase0-stage5-unit.js
node tests/test-phase1-unit.js
node tests/test-phase2-unit.js
node tests/test-phase3-unit.js
node tests/test-phase4-unit.js
```
