# GraahakSaarthi — Phase 1 API Documentation

## Overview
Phase 1 introduces two core backend systems for the GraahakSaarthi platform:
1. **Law & Rule Version Tracking (`/api/legal`)**: Deterministic, temporally accurate, and immutable tracking of Indian consumer laws, regulations, and amendments.
2. **India Consumer Route Engine (`/api/route-engine`)**: Statutory grievance evaluation and procedural routing across 7 major Indian consumer sectors.

---

## 1. Law & Rule Version Tracking API

Base path: `/api/legal`
Authentication: None (Public read-only endpoints).

### 1.1 List All Legal Rules
Retrieves all statutory acts, regulatory directives, and codes registered in the system.

- **URL**: `GET /api/legal/rules`
- **Query Parameters**:
  - `sector` *(optional)*: Filter rules by target industry (e.g., `BANKING`, `INSURANCE`, `TELECOM`, `REAL_ESTATE`, `FOOD`, `AIR_TRAVEL`, `E_COMMERCE`, `GENERAL`).
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "rule_code": "CPA_2019",
      "title": "Consumer Protection Act, 2019",
      "short_name": "CPA 2019",
      "sector": "GENERAL",
      "enacting_body": "Parliament of India",
      "description": "Primary statutory framework for consumer rights protection and adjudication of consumer disputes in India."
    }
  ],
  "meta": {
    "total": 8
  }
}
```

---

### 1.2 Get Legal Rule Detail
Retrieves metadata for a specific statutory rule by its numerical ID or unique rule code.

- **URL**: `GET /api/legal/rules/:ruleId`
  - `:ruleId` can be the rule's primary ID (e.g. `1`) or rule code (e.g. `CPA_2019`).
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": {
    "id": "1",
    "rule_code": "CPA_2019",
    "title": "Consumer Protection Act, 2019",
    "short_name": "CPA 2019",
    "sector": "GENERAL",
    "enacting_body": "Parliament of India",
    "description": "Primary statutory framework for consumer rights protection and adjudication of consumer disputes in India."
  }
}
```
- **Error**: `404 Not Found` if rule code or ID does not exist.

---

### 1.3 Get Historical Version Chain for a Rule
Retrieves every version of a specific legal rule in reverse chronological order (newest effective date first). Demonstrates auditability and historical immutability.

- **URL**: `GET /api/legal/rules/:ruleId/versions`
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": {
    "rule": {
      "id": "1",
      "rule_code": "CPA_2019",
      "title": "Consumer Protection Act, 2019",
      "short_name": "CPA 2019",
      "sector": "GENERAL",
      "enacting_body": "Parliament of India"
    },
    "versions": [
      {
        "id": "2",
        "rule_id": "1",
        "version_tag": "2021.1",
        "publication_date": "2021-12-30",
        "effective_from": "2021-12-30",
        "effective_to": null,
        "verification_status": "VERIFIED",
        "statutory_reference": "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021",
        "gazette_notification_number": "G.S.R. 892(E)",
        "summary": "Revised pecuniary jurisdiction: District Commission up to Rs. 50 Lakhs, State Commission Rs. 50 Lakhs to Rs. 2 Crores, National Commission exceeding Rs. 2 Crores.",
        "full_text": "...",
        "verified_by": "1",
        "verified_at": "2026-11-14T18:30:00.000Z"
      },
      {
        "id": "1",
        "rule_id": "1",
        "version_tag": "2019.1",
        "publication_date": "2019-08-09",
        "effective_from": "2020-07-20",
        "effective_to": "2021-12-29",
        "verification_status": "SUPERSEDED",
        "statutory_reference": "Act No. 35 of 2019",
        "gazette_notification_number": "CG-DL-E-09082019-210420",
        "summary": "Original enactment and notification of CPA 2019.",
        "verified_by": "1",
        "verified_at": "2026-11-14T18:30:00.000Z"
      }
    ]
  }
}
```

---

### 1.4 Get Currently Effective Legal Rules / Time-Travel Query
Resolves active, verified legal provisions effective as of a given date (defaults to the current date). Excludes unverified draft rules (`DRAFT_UNVERIFIED`).

- **URL**: `GET /api/legal/versions/current`
- **Query Parameters**:
  - `effective_date` *(optional)*: ISO date (`YYYY-MM-DD`). Defaults to today's date.
  - `sector` *(optional)*: Sector filter (`BANKING`, `INSURANCE`, etc.).
  - `issue_category` *(optional)*: Issue category filter (`UNAUTHORIZED_TRANSACTION`, `CLAIM_REJECTION`, etc.).
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "version_id": "2",
      "rule_id": "1",
      "rule_code": "CPA_2019",
      "title": "Consumer Protection Act, 2019",
      "sector": "GENERAL",
      "version_tag": "2021.1",
      "publication_date": "2021-12-30",
      "effective_from": "2021-12-30",
      "effective_to": null,
      "verification_status": "VERIFIED",
      "statutory_reference": "Consumer Protection (Jurisdiction of Commissions) Rules, 2021",
      "summary": "Revised pecuniary jurisdiction..."
    }
  ],
  "meta": {
    "effective_date": "2026-11-15",
    "total": 8
  }
}
```

---

### 1.5 Get Legal Rule Version Detail
Retrieves complete legal text, statutory citation, and metadata for a specific version.

- **URL**: `GET /api/legal/versions/:versionId`
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": {
    "id": "2",
    "rule_id": "1",
    "rule_code": "CPA_2019",
    "rule_title": "Consumer Protection Act, 2019",
    "version_tag": "2021.1",
    "publication_date": "2021-12-30",
    "effective_from": "2021-12-30",
    "effective_to": null,
    "verification_status": "VERIFIED",
    "statutory_reference": "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021",
    "gazette_notification_number": "G.S.R. 892(E)",
    "summary": "Revised pecuniary jurisdiction: District Commission up to Rs. 50 Lakhs...",
    "full_text": "..."
  }
}
```
- **Error**: `404 Not Found` if the version ID does not exist.

---

## 2. India Consumer Route Engine API

Base path: `/api/route-engine`

### 2.1 Evaluate Grievance Route
Evaluates an Indian consumer grievance and returns a deterministic, ordered statutory routing decision, escalation pathway, required evidence checklist, and legal disclaimers.

- **URL**: `POST /api/route-engine/evaluate`
- **Authentication**: Optional Bearer Token (`optionalAuthenticateToken`).
  - *Contextual Case Ownership*: If `case_id` is passed in the request body, a valid Bearer Token is **mandatory**, and the token's user must be the verified owner of the case. Unauthenticated or unauthorized requests return `401 Unauthorized` or `404 Not Found` to prevent IDOR enumeration.
- **Request Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <jwt_token>` *(optional, mandatory if case_id provided)*
- **Request Body**:
```json
{
  "case_id": "501",
  "sector": "BANKING",
  "issue_category": "UNAUTHORIZED_TRANSACTION",
  "disputed_amount": 75000,
  "incident_date": "2026-10-15",
  "internal_grievance_filed": true,
  "internal_grievance_date": "2026-10-16",
  "internal_response_received": false,
  "entity_name": "State Bank of India"
}
```

#### Field Specifications:
| Field | Type | Required | Description |
|---|---|---|---|
| `case_id` | String / Integer | No | Reference to an existing case in GraahakSaarthi. Triggers ownership check. |
| `sector` | String | Yes | Must be one of: `BANKING`, `INSURANCE`, `TELECOM`, `REAL_ESTATE`, `FOOD`, `AIR_TRAVEL`, `E_COMMERCE`, `GENERAL`. |
| `issue_category` | String | Yes | Specific grievance category within the sector. |
| `disputed_amount` | Number | No | Monetary amount in INR (>= 0). Used for pecuniary jurisdiction matching. |
| `incident_date` | String (YYYY-MM-DD) | No | Date when the dispute arose. Used for limitation period checks. |
| `internal_grievance_filed` | Boolean | No | Whether consumer has approached entity's internal grievance cell (GRO/Nodal). |
| `internal_grievance_date` | String (YYYY-MM-DD) | No | Date of internal grievance submission. |
| `internal_response_received` | Boolean | No | Whether internal response or rejection was received. |
| `entity_name` | String | No | Name of the bank, insurer, telecom provider, developer, or e-commerce platform. |

- **Response (`200 OK`)**:
```json
{
  "success": true,
  "data": {
    "status": "DETERMINISTIC_ROUTE_FOUND",
    "evaluation_timestamp": "2026-11-15T00:36:47.000Z",
    "sector": "BANKING",
    "issue_category": "UNAUTHORIZED_TRANSACTION",
    "primary_authority": {
      "name": "Reserve Bank - Integrated Ombudsman Scheme (RB-IOS 2026)",
      "forum_type": "STATUTORY_OMBUDSMAN",
      "portal_url": "https://cms.rbi.org.in",
      "jurisdiction": "Scheduled commercial banks, NBFCs, payment system operators, Credit Information Companies",
      "statutory_basis": "Reserve Bank - Integrated Ombudsman Scheme, 2026 (effective 1 July 2026)",
      "pecuniary_limit": "Consequential loss up to Rs. 30 Lakhs; Compensation for harassment and mental anguish up to Rs. 3 Lakhs",
      "filing_mode": "Online via RBI CMS portal or physical complaint to CRPC, Chandigarh"
    },
    "escalation_path": [
      {
        "step_number": 1,
        "forum": "Bank Branch / Principal Nodal Officer (PNO)",
        "condition": "Mandatory first step before approaching Ombudsman",
        "statutory_timeframe": "Wait 30 days for bank response, unless written rejection received earlier",
        "action_required": "File written complaint or register on bank grievance portal; preserve ticket ID"
      },
      {
        "step_number": 2,
        "forum": "Banking Ombudsman (RB-IOS 2026)",
        "condition": "If no response within 30 days or unsatisfactory resolution (subject to maintainability verification)",
        "statutory_timeframe": "Within 90 days from the later of applicable timeline expiry or date of last communication from the Regulated Entity (RB-IOS 2026 Clause 10(2) read with RBI FAQ No. 153)",
        "action_required": "File online complaint on RBI CMS portal (cms.rbi.org.in) with copy of bank representation"
      },
      {
        "step_number": 3,
        "forum": "Consumer Disputes Redressal Commission (DCDRC / SCDRC)",
        "condition": "For independent compensation, damages, deficiency of service, or if Ombudsman relief is inadequate",
        "statutory_timeframe": "Within 2 years from date on which cause of action arose (Sec 69 CPA 2019; delay condonation under Sec 69(2))",
        "action_required": "File consumer complaint under CPA 2019 via e-Daakhil (edaakhil.nic.in)"
      }
    ],
    "evidence_checklist": [
      {
        "document_name": "Bank Account / Credit Card Statement",
        "mandatory": true,
        "purpose": "Proof of unauthorized debit transactions and timing"
      },
      {
        "document_name": "Immediate Bank Intimation Proof (SMS / Email / Call Log)",
        "mandatory": true,
        "purpose": "Establishes zero/limited liability under RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18"
      },
      {
        "document_name": "National Cyber Crime Reporting Portal (NCRP) Complaint Ack / Police NCR",
        "mandatory": true,
        "purpose": "Official record of fraudulent transaction and cyber grievance acknowledgment"
      },
      {
        "document_name": "Written Representation to Bank Branch / PNO with Ack / Reference No.",
        "mandatory": true,
        "purpose": "Mandatory prerequisite showing consumer exhausted internal grievance redressal"
      }
    ],
    "statutory_references": [
      {
        "rule_code": "RBI_OMBUDSMAN_2026",
        "title": "Reserve Bank - Integrated Ombudsman Scheme, 2026",
        "statutory_citation": "RBI Press Release No. 2026-2027/3407 (effective 1 July 2026)",
        "official_source_url": "https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407",
        "summary": "Unified grievance redressal for customers of RBI-regulated entities; award limit up to Rs. 30 Lakhs for consequential loss and Rs. 3 Lakhs for harassment."
      },
      {
        "rule_code": "CPA_2019",
        "title": "Consumer Protection Act, 2019",
        "statutory_citation": "Consumer Protection (Jurisdiction of Commissions) Rules, 2021",
        "summary": "Adjudicatory commissions for deficiency in service and monetary compensation."
      }
    ],
    "legal_limitation": {
      "applicable_limitation_period": "Ombudsman (RB-IOS 2026): 90 days from the later of applicable timeline expiry or date of last communication; Consumer Commission: 2 years under Sec 69 CPA 2019 (condonation possible under Sec 69(2))",
      "incident_date_evaluated": "2026-10-15",
      "warning": "Ensure complaint is submitted within statutory period to prevent limitation bars"
    },
    "disclaimer": "This statutory guidance is deterministically generated for informational and procedural assistance under prevailing Indian regulations. It does not constitute formal legal advice. For contentious disputes, consult an advocate."
  }
}
```

#### Unverified or Unknown Categories Policy:
If a sector or issue category is not registered or its route is `DRAFT_UNVERIFIED`, the engine refuses to hallucinate:
```json
{
  "success": true,
  "data": {
    "status": "ROUTE_REQUIRES_REVIEW",
    "evaluation_timestamp": "2026-11-15T00:36:47.000Z",
    "sector": "CRYPTO_ASSETS",
    "issue_category": "TOKEN_LOSS",
    "message": "No verified statutory route found for the given sector and issue category. A legal review is required before procedural escalation can be recommended.",
    "disclaimer": "This statutory guidance is deterministically generated for informational and procedural assistance..."
  }
}
```

---

### 2.2 Get Route Catalogue
Retrieves verified routing catalogue entries, listing all supported sector/issue pairs and their designated regulatory forums.

- **URL**: `GET /api/route-engine/catalogue`
- **Query Parameters**:
  - `sector` *(optional)*: Filter by sector.
- **Response**: `200 OK`
```json
{
  "success": true,
  "data": [
    {
      "id": "1",
      "sector": "BANKING",
      "issue_category": "UNAUTHORIZED_TRANSACTION",
      "primary_authority": "Reserve Bank - Integrated Ombudsman Scheme (RB-IOS 2026)",
      "forum_type": "STATUTORY_OMBUDSMAN",
      "statutory_basis": "Reserve Bank - Integrated Ombudsman Scheme, 2026 (effective 1 July 2026; RB-IOS 2021 preserved as historical superseded)",
      "verification_status": "VERIFIED"
    },
    {
      "id": "2",
      "sector": "INSURANCE",
      "issue_category": "CLAIM_REJECTION",
      "primary_authority": "Insurance Ombudsman (Council for Insurance Ombudsmen - CIO)",
      "forum_type": "STATUTORY_OMBUDSMAN",
      "statutory_basis": "Insurance Ombudsman Rules, 2017 (as amended 2021; Rule 17(3) limit up to Rs. 30 Lakhs)",
      "verification_status": "VERIFIED"
    }
  ],
  "meta": {
    "total": 7
  }
}
```

---

## 3. Statutory Authority vs. Consumer Commission Distinction

An essential legal distinction embedded within the Route Engine:
1. **Administrative Regulators / Ombudsmen (RBI, IRDAI, TRAI, RERA, FSSAI, DGCA)**:
   - Provide specialized, low-cost, or free dispute resolution.
   - Enforce regulatory guidelines, service quality benchmarks, and administrative compliance.
   - Ombudsmen have statutory caps on financial compensation awards:
     - **Banking Ombudsman (RB-IOS 2026)**: Up to ₹30 Lakhs for consequential loss, and up to ₹3 Lakhs for harassment/mental anguish. Replaced RB-IOS 2021 (which had ₹20L loss and ₹1L mental harassment limits) effective 1 July 2026.
     - **Insurance Ombudsman**: Up to ₹30 Lakhs under Rule 17(3) of Insurance Ombudsman Rules, 2017 (as amended 2021).
   - Mandatory maintainability checks: Grievance must first be represented to the regulated entity; entity given 30 days (or 15 days under IRDAI (Protection of Policyholders' Interests and Allied Matters of Insurers) Regulations, 2024, Schedule II, Part A / Regulation 11 for insurers; 2017 Reg 8(1) preserved as historical superseded) unless rejected earlier; no parallel court/arbitration proceedings.
   - **Transitional Rules for Banking Ombudsman (RB-IOS 2026 vs RB-IOS 2021)**:
     - Complaints received before 1 July 2026 are governed by RB-IOS 2021.
     - Appeals arising from decisions under RB-IOS 2021 are governed by RB-IOS 2021.
     - Execution of awards issued under RB-IOS 2021 is governed by RB-IOS 2021.
     - A dispute arising before 1 July 2026 but first complained about on or after 1 July 2026 is governed by RB-IOS 2026.
     - Official Sources: Full Scheme PDF (`https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf`), RBI FAQ No. 153 (`https://www.rbi.org.in/Scripts/FAQView.aspx?Id=153`), and RBI Press Release No. 2026-2027/3407.
2. **Consumer Disputes Redressal Commissions (DCDRC, SCDRC, NCDRC under CPA 2019)**:
   - Statutory judicial bodies established under Parliament's Consumer Protection Act, 2019.
   - Have statutory authority to award compensatory damages, mental agony damages, litigation costs, punitive damages, and order replacement/refunds.
   - Pecuniary Jurisdiction (2021 Rules based on consideration paid):
     - **District Commission (DCDRC)**: Claims where value of goods/services paid as consideration does not exceed ₹50 Lakhs.
     - **State Commission (SCDRC)**: Consideration exceeds ₹50 Lakhs but does not exceed ₹2 Crores.
     - **National Commission (NCDRC)**: Consideration exceeds ₹2 Crores.
   - Limitation Period (Section 69 CPA 2019):
     - 2 years strictly from the date on which the cause of action arose.
     - Section 69(2) allows admission after 2 years if complainant demonstrates sufficient cause for not filing within period.
   - Limitation Period: 2 years from date on which cause of action arose (Section 69, CPA 2019).
