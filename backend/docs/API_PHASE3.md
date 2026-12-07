# GraahakSaarthi — Phase 3 API Documentation
### Consumer Case Dashboard & What-if Case Simulator

---

## 1. Overview & Architecture

Phase 3 introduces two critical consumer-facing capabilities built directly on top of Phase 0 (Authentication & Case Ownership), Phase 1 (India Consumer Route Engine & Legal Rule Version Tracking), and Phase 2 (Complaint Journey Navigator & Automatic Escalation Timeline):

1. **Consumer Case Dashboard (`/api/dashboard`)**: A centralized, secure aggregation API providing authenticated consumers with an executive overview of their cases, active journey states, evidence readiness levels, upcoming/overdue statutory milestones, and recent timeline activity.
2. **What-if Case Simulator (`/api/simulator`)**: A pure deterministic scenario simulation engine allowing consumers to evaluate hypothetical procedural scenarios (e.g., varying consideration paid, supplying missing evidence proofs, simulating early provider rejection or statutory expiry) without mutating the actual case records or creating real timeline escalation events.

### Core Architectural Guarantees
- **Backend Only**: Node.js, Express 5, CommonJS, MySQL 8, `mysql2/promise`. Zero Python, FastAPI, NLP, OCR, LLM, RAG, or vector databases.
- **Strict User Ownership Isolation**: All dashboard aggregations and simulations are strictly scoped to the authenticated consumer's `req.user.id`. No consumer can access, enumerate, or evaluate another user's cases or simulations.
- **Non-Destructive Simulation**: Running what-if simulations never mutates the original `cases`, `case_journeys`, `case_evidence`, or `case_loss_calculations` tables. No real escalation timeline events (`case_timeline_events`) are ever inserted.
- **Pecuniary Jurisdiction Integrity**: All pecuniary jurisdiction shifts are calculated strictly based on the **value of goods or services paid as consideration** under Sections 34(1), 47(1)(a)(i), and 58(1)(a)(i) of the Consumer Protection Act, 2019 read with the 2021 Jurisdiction Rules.
- **Statutory Traceability**: All route, forum, and ombudsman maintainability evaluations cite exact, auditable legal rule versions (e.g., RB-IOS 2026, CPA 2019, 2021 Pecuniary Rules).

---

## 2. Consumer Case Dashboard API

Base path: `/api/dashboard` (All endpoints require `Authorization: Bearer <token>`)

### 2.1 Complete Aggregated Dashboard
**`GET /api/dashboard`**

Retrieves a single unified payload summarizing the consumer's entire case portfolio.

#### Response Headers
`Content-Type: application/json`

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "summary": {
      "total_cases": 3,
      "total_claimed_amount_inr": 225000,
      "case_status_breakdown": {
        "PENDING": 1,
        "IN_PROGRESS": 2,
        "RESOLVED": 0,
        "CLOSED": 0
      },
      "journey_state_breakdown": {
        "NOT_STARTED": 0,
        "ACTION_REQUIRED": 1,
        "WAITING_FOR_PROVIDER": 1,
        "ELIGIBILITY_REVIEW_REQUIRED": 0,
        "ESCALATION_AVAILABLE": 1,
        "RESOLVED": 0,
        "CLOSED": 0
      },
      "cases_awaiting_consumer_action": 1,
      "cases_waiting_for_provider": 1,
      "cases_with_potential_escalation": 1,
      "cases_requiring_eligibility_or_legal_review": 0,
      "cases_resolved_or_closed": 0
    },
    "recent_cases": [
      {
        "id": "2",
        "title": "Unauthorized UPI Debit of ₹25,000",
        "status": "IN_PROGRESS",
        "claimed_amount": 25000,
        "issue_category": "UNAUTHORISED_TRANSACTION",
        "merchant_name": "Apex Bank",
        "journey_state": "ESCALATION_AVAILABLE",
        "current_stage": "REGULATORY_ESCALATION",
        "evidence_level": "STRONG",
        "evidence_score": 85,
        "loss_summary": {
          "total_estimated_claim": 28000,
          "direct_loss": 25000,
          "consequential_loss": 3000
        },
        "created_at": "2026-11-14T10:00:00.000Z",
        "updated_at": "2026-11-15T01:00:00.000Z"
      }
    ],
    "action_required": [
      {
        "case_id": "1",
        "title": "Defective Laptop - Refusal to Refund",
        "type": "JOURNEY_ACTION",
        "journey_state": "ACTION_REQUIRED",
        "action": "Submit a formal written complaint to the provider and obtain docket number.",
        "authority": "District Consumer Disputes Redressal Commission"
      }
    ],
    "evidence_overview": {
      "evaluated_cases_count": 2,
      "strong_evidence_count": 1,
      "moderate_evidence_count": 0,
      "weak_evidence_count": 1,
      "unevaluated_cases_count": 1,
      "average_evidence_score": 62.5
    },
    "upcoming_milestones": [
      {
        "id": "101",
        "case_id": "2",
        "case_title": "Unauthorized UPI Debit of ₹25,000",
        "event_type": "ESC_BANK_INTERNAL_FOLLOWUP",
        "event_title": "Internal Grievance Redressal Follow-up",
        "deadline_date": "2026-11-20",
        "days_remaining": 5,
        "is_overdue": false,
        "status": "SCHEDULED"
      }
    ],
    "overdue_milestones": [],
    "recent_activity": [
      {
        "id": "201",
        "case_id": "2",
        "event_type": "JOURNEY_STAGE_ADVANCED",
        "event_title": "Advanced to Regulatory Escalation",
        "event_description": "Service provider failed to respond within statutory 30-day window.",
        "event_date": "2026-11-15T00:30:00.000Z"
      }
    ],
    "last_refreshed_at": "2026-11-15T02:00:00.000Z"
  }
}
```

---

### 2.2 Paginated Dashboard Cases
**`GET /api/dashboard/cases`**

Returns a paginated list of cases belonging to the authenticated consumer, enriched with journey state, evidence level, and loss summary.

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | Integer | No | `1` | Page number (minimum 1) |
| `limit` | Integer | No | `10` | Records per page (maximum 100) |
| `status` | String | No | - | Filter by case status (`PENDING`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`) |

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "cases": [
      {
        "id": "1",
        "title": "Defective Laptop - Refusal to Refund",
        "status": "PENDING",
        "claimed_amount": 50000,
        "issue_category": "DEFECTIVE_PRODUCT",
        "merchant_name": "ElectroMart",
        "journey_state": "ACTION_REQUIRED",
        "current_stage": "CONTACT_PROVIDER",
        "evidence_level": "WEAK",
        "evidence_score": 40,
        "loss_summary": {
          "total_estimated_claim": 55000,
          "direct_loss": 50000,
          "consequential_loss": 5000
        },
        "created_at": "2026-11-14T08:00:00.000Z",
        "updated_at": "2026-11-14T08:30:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 10,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

### 2.3 Dashboard Activity Feed
**`GET /api/dashboard/activity`**

Retrieves the authenticated consumer's unified case activity stream across all owned cases.

#### Query Parameters
| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `limit` | Integer | No | `20` | Maximum number of activity items to return (max 100) |

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "activity": [
      {
        "id": "205",
        "case_id": "2",
        "event_type": "JOURNEY_STAGE_ADVANCED",
        "event_title": "Advanced to Regulatory Escalation",
        "event_description": "Service provider failed to respond within statutory 30-day window.",
        "event_date": "2026-11-15T00:30:00.000Z"
      }
    ]
  }
}
```

---

### 2.4 High-Level Summary Metrics
**`GET /api/dashboard/summary`**

Retrieves numeric totals and status counts for lightweight widget rendering.

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "total_cases": 3,
    "total_claimed_amount_inr": 225000,
    "case_status_breakdown": {
      "PENDING": 1,
      "IN_PROGRESS": 2,
      "RESOLVED": 0,
      "CLOSED": 0
    },
    "journey_state_breakdown": {
      "NOT_STARTED": 0,
      "ACTION_REQUIRED": 1,
      "WAITING_FOR_PROVIDER": 1,
      "ELIGIBILITY_REVIEW_REQUIRED": 0,
      "ESCALATION_AVAILABLE": 1,
      "RESOLVED": 0,
      "CLOSED": 0
    },
    "cases_awaiting_consumer_action": 1,
    "cases_waiting_for_provider": 1,
    "cases_with_potential_escalation": 1,
    "cases_requiring_eligibility_or_legal_review": 0,
    "cases_resolved_or_closed": 0
  }
}
```

---

## 3. What-if Case Simulator API

Base path: `/api/simulator` and `/api/cases/:id/simulations`

### 3.1 Evaluate Hypothetical Simulation
**`POST /api/simulator/evaluate`**

Evaluates a hypothetical dispute scenario against deterministic statutory and regulatory rules. May be run standalone or contextualized against an existing case.

#### Security & Anti-Spoofing
- The validator automatically strips privileged or client-supplied verification flags (`maintainability_confirmed`, `is_verified`, `verification_status`, etc.).
- When `case_id` is supplied, ownership is strictly verified against `req.user.id`.

#### Request Body
```json
{
  "case_id": "1",
  "scenario_inputs": {
    "sector": "BANKING",
    "issue_category": "UNAUTHORISED_TRANSACTION",
    "provider_contacted": true,
    "contact_date": "2026-10-01",
    "cause_of_action_date": "2026-09-15",
    "provider_response_received": true,
    "response_satisfactory": false,
    "last_communication_date": "2026-10-15",
    "has_written_proof_of_complaint": true,
    "is_matter_in_court_or_arbitration": false,
    "consideration_amount": 15000000,
    "missing_evidence_supplied": true,
    "as_of_date": "2026-10-20"
  }
}
```

#### Field Specifications (`scenario_inputs`)
| Field | Type | Description |
|---|---|---|
| `sector` | String | Regulatory sector (`BANKING`, `INSURANCE`, `TELECOM`, `ECOMMERCE`, `CONSUMER_PRODUCTS`, etc.) |
| `issue_category` | String | Specific grievance category code |
| `provider_contacted` | Boolean | Whether service provider was formally approached |
| `contact_date` | String (YYYY-MM-DD) | Date formal grievance was submitted to provider |
| `cause_of_action_date` | String (YYYY-MM-DD) | Date dispute, debit, or defect arose |
| `provider_response_received` | Boolean | Whether provider responded |
| `response_satisfactory` | Boolean/null | True if consumer satisfied; False if rejected or deficient |
| `last_communication_date` | String (YYYY-MM-DD) | Date of final communication or rejection letter |
| `has_written_proof_of_complaint` | Boolean | Whether written proof / docket exists |
| `is_matter_in_court_or_arbitration` | Boolean | Statutory bar under ombudsman schemes |
| `consideration_amount` | Number | Value of goods/services paid as consideration in INR |
| `missing_evidence_supplied` | Boolean / Array | True to simulate full evidence coverage, or list of document types |
| `as_of_date` | String (YYYY-MM-DD) | Reference evaluation date (for temporal rule matching) |

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "simulation_id": "1",
    "simulation_reference": "SIM-7C91E5B708CAE910",
    "case_id": "1",
    "user_id": "101",
    "is_hypothetical": true,
    "scenario_inputs": { ... },
    "baseline_result": {
      "journey_state": "ACTION_REQUIRED",
      "current_stage": "CONTACT_PROVIDER",
      "consumer_commission_forum": {
        "tier": "DISTRICT",
        "forum": "District Consumer Disputes Redressal Commission (DCDRC)"
      },
      "evidence_level": "WEAK",
      "evidence_coverage_score": 40
    },
    "simulated_result": {
      "journey_state": "ESCALATION_AVAILABLE",
      "current_stage": "REGULATORY_ESCALATION",
      "consumer_commission_forum": {
        "tier": "STATE",
        "forum": "State Consumer Disputes Redressal Commission (SCDRC)"
      },
      "evidence_level": "STRONG",
      "evidence_coverage_score": 90,
      "route": {
        "status": "VERIFIED_ROUTE_AVAILABLE",
        "applicable_authority": {
          "code": "RBI_OMBUDSMAN",
          "name": "Reserve Bank - Integrated Ombudsman",
          "type": "STATUTORY_OMBUDSMAN"
        }
      }
    },
    "changes_detected": {
      "state_changed": true,
      "stage_changed": true,
      "jurisdiction_changed": true,
      "evidence_score_changed": true,
      "summary_of_changes": [
        "Journey state advanced from ACTION_REQUIRED to ESCALATION_AVAILABLE",
        "Current stage advanced from CONTACT_PROVIDER to REGULATORY_ESCALATION",
        "Consumer Commission forum shifted from DISTRICT to STATE",
        "Evidence score changed from 40 to 90"
      ]
    },
    "jurisdiction_changes": {
      "baseline_tier": "DISTRICT",
      "simulated_tier": "STATE",
      "tier_shifted": true,
      "pecuniary_basis": "VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION"
    },
    "evidence_changes": {
      "baseline_score": 40,
      "simulated_score": 90,
      "baseline_level": "WEAK",
      "simulated_level": "STRONG",
      "remaining_missing_proofs": []
    },
    "deadline_changes": {
      "simulated_filing_deadline": "2027-01-13",
      "days_until_filing_deadline": 85,
      "is_within_filing_window": true
    },
    "legal_rule_versions_used": {
      "cpa_rules_version": "2021.1 (Consumer Protection Jurisdiction Rules, 2021)",
      "rbi_scheme_version": "RB-IOS 2026",
      "evaluated_at": "2026-11-15T02:00:00.000Z"
    },
    "disclaimers": {
      "nature_of_simulation": "This simulation is purely hypothetical and explores alternative procedural possibilities based on deterministic rules.",
      "no_legal_guarantee": "A simulated outcome does not predict or guarantee judicial admission, interim relief, or final award by any Consumer Disputes Redressal Commission or Ombudsman.",
      "no_case_mutation": "This simulation has NOT modified your actual case facts, attached documents, or official progression timeline.",
      "statutory_basis": "Pecuniary jurisdiction is evaluated strictly on the value of goods or services paid as consideration (CPA 2019 Sections 34, 47, 58 read with 2021 Rules)."
    }
  }
}
```

---

### 3.2 Retrieve Simulation by ID
**`GET /api/simulator/:simulationId`**

Retrieves a previously evaluated simulation. The ID parameter accepts either the numeric database ID or the unique `simulation_reference` string (`SIM-XXXXXXXXXXXX`).

#### Security
- Ownership is strictly validated: returns `404 Not Found` if the simulation belongs to a different consumer (preventing enumeration attacks).

---

### 3.3 List Simulations for a Case
**`GET /api/cases/:id/simulations`**

Lists all simulations previously run for a specific owned case.

#### Response Body (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "case_id": "1",
    "simulations": [
      {
        "id": "1",
        "simulation_reference": "SIM-7C91E5B708CAE910",
        "case_id": "1",
        "is_hypothetical": true,
        "scenario_inputs": { ... },
        "baseline_result": { ... },
        "simulated_result": { ... },
        "changes_detected": { ... },
        "created_at": "2026-11-15T02:00:00.000Z"
      }
    ]
  }
}
```

---

## 4. Database Schema Reference

Table created via `database/migrate-phase3-dashboard-simulator.js`:

```sql
CREATE TABLE IF NOT EXISTS case_simulations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  simulation_reference VARCHAR(64) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NOT NULL,
  case_id BIGINT UNSIGNED NULL,
  is_hypothetical BOOLEAN NOT NULL DEFAULT TRUE,
  scenario_inputs JSON NOT NULL,
  baseline_result JSON NULL,
  simulated_result JSON NOT NULL,
  changes_detected JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_case_simulations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_case_simulations_case FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
  INDEX idx_simulations_user_created (user_id, created_at DESC),
  INDEX idx_simulations_case_created (case_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. Verification & Testing

The Phase 3 test suite (`tests/test-phase3-unit.js`) verifies all 30 functional and security requirements in in-memory isolated mode:

| Test # | Category | Scenario Verified |
|---|---|---|
| 1–3 | Dashboard | Empty portfolio handling, multi-case aggregation, and status partitioning |
| 4–5 | Dashboard | Chronological sorting and pagination boundaries |
| 6–7 | Security | Ownership isolation (zero cross-user case or activity leakage) |
| 8–9 | Dashboard | Evidence overview metrics and action-required indicators |
| 10–11 | Dashboard | Upcoming and overdue milestone scheduling |
| 12–13 | Dashboard | Graceful fallback for missing journey or loss data |
| 14–17 | Simulator | Baseline vs. hypothetical comparison, uncontacted vs. contacted, satisfactory response |
| 18 | Simulator | Unsatisfactory response with missing communication date |
| 19–20 | Simulator | Missing evidence vs. full evidence elevation scoring |
| 21 | Legal | Pecuniary jurisdiction shift strictly based on consideration paid |
| 22 | Legal | Cause-of-action date evaluated against 2-year statutory boundary |
| 23 | Legal | RB-IOS 2026 maintainability, 90-day window, early rejection exception |
| 24 | Legal | Unknown sector returns `ROUTE_REQUIRES_REVIEW` without hallucinating |
| 25–26 | Safety | Non-mutation guarantee (original cases and timeline are never modified) |
| 27 | Security | Simulation ownership isolation (404 on cross-user access) |
| 28 | Security | Anti-spoofing stripping of client-supplied verification flags |
| 29 | Traceability | Exact statutory rule versions cited in simulation outputs |
| 30 | Architecture | Zero AI/LLM/external latency (sub-100ms deterministic execution) |
