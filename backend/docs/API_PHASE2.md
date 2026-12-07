# GraahakSaarthi — Phase 2 API Documentation
### Complaint Journey Navigator & Automatic Escalation Timeline

---

## 1. Overview & Architecture

Phase 2 builds upon Phase 0 (Authentication & Case Ownership) and Phase 1 (India Consumer Route Engine & Legal Rule Version Tracking) to deliver two proactive consumer decision-support engines:
1. **Complaint Journey Navigator (`/api/journey`)**: A deterministic, step-by-step workflow guiding the consumer through dispute resolution—from initial seller contact to ombudsman escalation and Consumer Commission filing.
2. **Automatic Escalation Timeline (`/api/cases/:id/escalation-timeline`)**: A configurable, statutory-grounded timeline engine that calculates deadlines, follow-up windows, and regulatory milestones using sector-specific rules.

### Reusability & Zero Duplication Principle
- The Complaint Journey Navigator directly queries the verified route catalogue and legal versioning system from Phase 1.
- No legal rules or routing logic are duplicated.
- Pecuniary jurisdiction is calculated strictly on the **value of goods or services paid as consideration**, not compensation claimed.
- System milestones are saved with `source_type: 'ESCALATION_ENGINE'` (or linked to `case_timeline_events`), preventing unauthorized modification or tampering by consumers.

---

## 2. Complaint Journey Navigator

### 2.1 Workflow Diagram

```
[Consumer Grievance]
         │
         ▼
[1. Identify Sector & Issue]
         │
         ▼
[2. Identify Service Provider / Seller]
         │
         ▼
[3. Contacted Provider?] ─── NO ───► [Action Required: File Written Dispute / TDF]
         │
        YES
         │
         ▼
[4. Provider Response Received?] ─── NO ───► [Waiting: Await Statutory Cooling-Off Window]
         │
        YES
         │
         ▼
[5. Response Satisfactory?] ─── YES ───► [Journey Resolved: Close Dispute]
         │
        NO
         │
         ▼
[6. Regulatory Escalation: Ombudsman / Sector Regulator]
         │
         ▼
[7. Statutory Judicial Escalation: District/State/National Consumer Commission]
```

### 2.2 Journey States & Transitions

| Journey State | Meaning | Trigger Conditions |
|---|---|---|
| `NOT_STARTED` | Grievance identified; journey initialized | Initial state before assessment |
| `ACTION_REQUIRED` | Consumer must take an external action | `provider_contacted = false` |
| `WAITING_FOR_PROVIDER` | Mandatory cooling-off / redressal period | `provider_contacted = true` and `provider_response_received = false` |
| `ELIGIBILITY_REVIEW_REQUIRED` | Potential escalation route identified; statutory maintainability review pending | `provider_response_received = true`, `response_satisfactory = false`, and maintainability conditions are undetermined or unverified |
| `ESCALATION_AVAILABLE` | Internal remedies exhausted and maintainability confirmed | `provider_response_received = true`, `response_satisfactory = false`, all deterministic maintainability conditions verified, zero unmet/undetermined conditions |
| `RESOLVED` | Grievance resolved to consumer satisfaction | `response_satisfactory = true` |
| `CLOSED` | Administrative or withdrawal closure | Case closed |

> **Maintainability Verification & Anti-Spoofing Policy**:
> 1. Client-supplied booleans (such as `maintainability_confirmed: true`) are **strictly stripped and ignored** by validators. The backend never allows a client to self-certify legal eligibility.
> 2. The engine independently and separately tracks:
>    - `consumer_provided_facts`: Input facts reported by the consumer (e.g., contact date, rejection status, last communication date).
>    - `backend_validated_facts`: Deterministically evaluated facts against official scheme rules (e.g., waiting period elapsed, within 90-day filing window, early rejection exception verified).
>    - `unmet_prerequisites`: Factual prerequisites that fail criteria (e.g., entity not approached, past 90-day limitation window).
>    - `undetermined_conditions`: Conditions that require documentary evidence or external verification (e.g., missing `last_communication_date`, unverified written proof, covered entity status).
>    - `legal_review_status`: Explicit status (`DETERMINISTIC_PREREQUISITES_SATISFIED`, `REQUIRES_DOCUMENT_VERIFICATION`, `TIME_BARRED_UNLESS_EXTENDED`, `PREREQUISITES_NOT_MET`).
> 3. **Transition to ESCALATION_AVAILABLE**: Occurs **only** when all deterministic maintainability conditions are satisfied, and `unmet_prerequisites` and `undetermined_conditions` are both empty. If any condition is undetermined (e.g., missing date of last communication), the journey remains in `ELIGIBILITY_REVIEW_REQUIRED` without fabricating dates.
> 4. **RB-IOS 2026 Maintainability Rules**:
>    - Complainant must first approach the Regulated Entity (RE) and possess written proof of complaint.
>    - Applicable waiting period is generally 30 days (or longer period specified by RBI/NPCI/card-network guidelines).
>    - Early rejection exception: if written reply/rejection is received before the 30-day window expires and consumer is dissatisfied, consumer may approach the Ombudsman immediately.
>    - Filing window: complaint must be filed within **90 days** from the later of the expiry of the applicable turnaround period or the date of last communication from the RE.
>    - Exclusions: complaints pending before or decided by a court, arbitral tribunal, or other forum are non-maintainable.
> 5. **State Machine Enforcement**: State transitions are strictly governed by `ALLOWED_JOURNEY_TRANSITIONS`. Client-supplied `journey_state` fields are stripped to prevent privilege or state manipulation.

---

## 3. Automatic Escalation Timeline

### 3.1 Deadline Types

The system strictly categorizes all dates and milestones to prevent misleading consumers:

| Deadline Type | Nature | Statutory / Regulatory Basis | Example |
|---|---|---|---|
| `STATUTORY` | Legal limitation bar | Prescribed by Parliament in primary legislation | Section 69, CPA 2019: 2 years strictly from `cause_of_action_date` |
| `REGULATORY` | Mandatory prerequisite / Benchmark | Gazetted regulations or Ombudsman scheme clauses | RB-IOS 2026 (Clause 10) / IRDAI Regulations 2024 (Reg 11): 30 days / 15 days internal grievance window; 90 days filing window |
| `RECOMMENDED` | Best-practice reminder | Administrative best practice; non-binding | Follow-up after 7 days if no acknowledgment |
| `USER_DEFINED` | Custom reminder | Configured by consumer | Custom reminder to check email |

> **Critical Rule on Statutory Limitation (Section 69 CPA 2019)**:
> 1. Statutory limitation period is calculated strictly from `cause_of_action_date`. It is **NEVER** calculated from `provider_contact_date` or case creation timestamp.
> 2. If `cause_of_action_date` is omitted, the engine **refuses to fabricate speculative statutory deadlines**.
> 3. If more than 2 years have elapsed, the engine marks the status as `POTENTIALLY_TIME_BARRED_SUBJECT_TO_CONDONATION` rather than an absolute legal bar, referencing Section 69(2) condonation of delay where the complainant satisfies the Commission that there was sufficient cause.

### 3.2 Milestone Idempotency Key & Concurrency Safety
- All backend timestamps are stored in UTC.
- User-facing date representations are calculated using Asia/Kolkata (`+05:30`).
- If an actual trigger date is missing, the engine **refuses to fabricate speculative deadlines**.
- **Stable Milestone Idempotency Key**:
  - `escalation_timeline_events` enforces uniqueness via `idempotency_key VARCHAR(191) NOT NULL UNIQUE`.
  - Format: `case_${caseId}:rule_${ruleCode}_v${ruleVersion}:type_${eventType}:trig_${triggerIdent}`
  - Prevents race conditions and duplicate milestone insertions across concurrent recalculations.
  - Permits legitimate repeated milestones for distinct trigger occurrences (e.g., repeated representations) or rule version upgrades.
  - Safe duplicate conflict handling: upon `ER_DUP_ENTRY`, existing milestone data and original inputs are preserved without overwrite.
  - **Important Notice**: While schema constraints and service logic guard against duplicates, actual database-level concurrent transaction isolation remains unverified without a live MySQL test database.

---

## 4. API Endpoints

### 4.1 Evaluate Complaint Journey
- **URL**: `POST /api/journey/evaluate`
- **Authentication**: Optional Bearer Token (`optionalAuthenticateToken`). Mandatory if `case_id` is supplied.
- **Request Body**:
```json
{
  "case_id": "501",
  "sector": "BANKING",
  "issue_category": "UNAUTHORISED_TRANSACTION",
  "provider_name": "State Bank of India",
  "provider_contacted": true,
  "contact_date": "2026-10-15",
  "provider_response_received": false,
  "response_satisfactory": null,
  "consideration_amount": 75000,
  "jurisdiction": "INDIA"
}
```
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "message": "Complaint journey evaluated successfully.",
  "data": {
    "journey_id": "1",
    "case_id": "501",
    "current_stage": "AWAITING_PROVIDER_RESPONSE",
    "journey_state": "WAITING_FOR_PROVIDER",
    "completed_steps": [
      {
        "step": "IDENTIFY_SECTOR_AND_ISSUE",
        "label": "Sector and grievance issue identified",
        "completed": true
      },
      {
        "step": "CONTACT_PROVIDER",
        "label": "Provider contacted on 2026-10-15",
        "completed": true
      }
    ],
    "pending_steps": [
      {
        "step": "EVALUATE_RESPONSE",
        "label": "Assess provider response once received"
      },
      {
        "step": "REGULATORY_OMBUDSMAN",
        "label": "Escalate to Reserve Bank - Integrated Ombudsman Scheme (RB-IOS) on expiry of window"
      },
      {
        "step": "CONSUMER_COMMISSION",
        "label": "File complaint before District Consumer Disputes Redressal Commission (DCDRC) if needed"
      }
    ],
    "recommended_next_action": {
      "title": "Await Statutory Response Window & Prepare Evidence",
      "action": "Wait for the provider's response window to elapse while collecting transaction statements and delivery proofs.",
      "timeframe": "Follow regulatory benchmarks (e.g. 30 days for Banking/Insurance, 15 days for E-Commerce).",
      "authority": "Reserve Bank - Integrated Ombudsman Scheme (RB-IOS)"
    },
    "explanation": "The provider has been contacted. You are in the mandatory cooling-off / redressal window...",
    "applicable_route_id": "ROUTE_BANKING_UNAUTHORISED_TXN",
    "consumer_commission_forum": {
      "forum": "District Consumer Disputes Redressal Commission (DCDRC)",
      "tier": "DISTRICT",
      "pecuniary_basis": "VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION",
      "max_consideration_inr": 5000000,
      "statutory_reference": "CPA 2019 Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) read with Consumer Protection (Jurisdiction of Commissions) Rules, 2021"
    },
    "verification_status": "VERIFIED"
  }
}
```

---

### 4.2 Get Journey Details & History
- **URL**: `GET /api/journey/:journeyId`
- **Authentication**: Optional Bearer Token. If journey belongs to a user, caller must be the owner.
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "message": "Complaint journey retrieved successfully.",
  "data": {
    "id": "1",
    "case_id": "501",
    "sector": "BANKING",
    "issue_category": "UNAUTHORISED_TRANSACTION",
    "journey_state": "WAITING_FOR_PROVIDER",
    "current_stage": "AWAITING_PROVIDER_RESPONSE",
    "step_history": [
      {
        "id": "1",
        "step_number": 1,
        "stage_name": "AWAITING_PROVIDER_RESPONSE",
        "journey_state": "WAITING_FOR_PROVIDER",
        "action_taken": "Provider contacted on 2026-10-15",
        "created_at": "2026-11-15T00:50:00.000Z"
      }
    ]
  }
}
```

---

### 4.3 Progress Journey
- **URL**: `PATCH /api/journey/:journeyId/progress`
- **Authentication**: Optional Bearer Token (enforced if journey is associated with an account).
- **Request Body**:
```json
{
  "provider_response_received": true,
  "response_satisfactory": false,
  "action_taken": "Received formal claim rejection letter from insurer GRO citing pre-existing condition clause"
}
```
- **Response (`200 OK`)**: Returns updated journey, transitioned state (`ESCALATION_AVAILABLE`), and appended step history.

---

### 4.4 Get Case Journey
- **URL**: `GET /api/cases/:id/journey`
- **Authentication**: Required (`Bearer <token>`). Ownership enforced.
- **Response (`200 OK`)**: Retrieves the latest complaint journey linked to the case.

---

### 4.5 Get Case Escalation Timeline
- **URL**: `GET /api/cases/:id/escalation-timeline`
- **Authentication**: Required (`Bearer <token>`). Ownership enforced.
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "message": "Escalation timeline retrieved successfully.",
  "data": {
    "case_id": "501",
    "total_events": 3,
    "events": [
      {
        "id": "1",
        "event_type": "ESC_BANK_INTERNAL_FOLLOWUP",
        "event_title": "Recommended reminder to follow up with Bank Branch Manager / Customer Care...",
        "deadline_type": "RECOMMENDED",
        "trigger_date": "2026-10-15T00:00:00.000Z",
        "deadline_date": "2026-10-22T00:00:00.000Z",
        "deadline_date_ist": "2026-10-22",
        "days_remaining": -24,
        "is_breached": true,
        "source_reference": "Best Practice Consumer Follow-Up Guideline"
      },
      {
        "id": "2",
        "event_type": "ESC_BANK_OMBUDSMAN_ELIGIBILITY",
        "event_title": "Regulatory milestone: 30 days mandatory internal grievance window expires (or earlier if rejected)...",
        "deadline_type": "REGULATORY",
        "trigger_date": "2026-10-15T00:00:00.000Z",
        "deadline_date": "2026-11-14T00:00:00.000Z",
        "deadline_date_ist": "2026-11-14",
        "days_remaining": -1,
        "is_breached": true,
        "source_reference": "Reserve Bank - Integrated Ombudsman Scheme, 2026, Clause 10(1)(a)"
      },
      {
        "id": "3",
        "event_type": "ESC_CPA_STATUTORY_LIMITATION_BANKING",
        "event_title": "Statutory limitation period: Consumer Commission complaint must be filed within 2 years from cause of action date...",
        "deadline_type": "STATUTORY",
        "trigger_date": "2026-10-15T00:00:00.000Z",
        "deadline_date": "2028-10-15T00:00:00.000Z",
        "deadline_date_ist": "2028-10-15",
        "days_remaining": 699,
        "is_breached": false,
        "condonation_applicable": true,
        "source_reference": "Section 69 of the Consumer Protection Act, 2019 (delay condonation under Section 69(2))"
      }
    ]
  }
}
```

---

### 4.6 Recalculate Escalation Timeline
- **URL**: `POST /api/cases/:id/escalation/recalculate`
- **Authentication**: Required (`Bearer <token>`). Ownership enforced.
- **Request Body**:
```json
{
  "as_of_date": "2026-11-15"
}
```
- **Response (`200 OK`)**: Re-evaluates case facts and generates any newly unlocked milestones without duplicating existing ones.

---

## 5. Security & Ownership Rules

1. **IDOR & Multi-Tenant Protection**:
   - `validateCaseId` and `authorizeCaseOwnership` guard all `/api/cases/:id/*` endpoints.
   - Non-owners receive `404 Not Found` to prevent account/case enumeration.
2. **Immutable Milestones**:
   - Escalation events registered on the timeline carry `source_type: 'ESCALATION_ENGINE'`.
   - `TimelineService.updateEvent` and `deleteEvent` explicitly reject consumer attempts to edit or delete system-generated milestones with `403 Forbidden`.
3. **Deterministic Quarantine**:
   - Unknown sectors or unverified routes return `ROUTE_REQUIRES_REVIEW` with `verification_status: 'DRAFT_UNVERIFIED'`.
