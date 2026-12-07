# GraahakSaarthi — Phase 4 API Documentation
### Consumer Commission Preparation Mode & Scam/Fraud Triage

---

## 1. Overview & Architecture

Phase 4 introduces two critical consumer advocacy capabilities:

1. **Consumer Commission Preparation Mode (`/api/cases/:id/preparation`, `/api/preparation`)**:
   Assembles existing case data, documents, loss calculations, complaint journey progress, and timeline events into a structured, auditable preparation package before approaching a Consumer Disputes Redressal Commission or legal professional.
2. **Scam / Fraud Triage (`/api/fraud-triage`, `/api/cases/:id/fraud-triage`)**:
   A deterministic, rule-grounded triage intake and emergency guidance engine for reporting unauthorized banking transactions, UPI fraud, card skimming, fake shopping portals, impersonation ("digital arrest"), and phishing attacks.

### Core Architectural Guarantees
- **Backend Only**: Node.js, Express 5, CommonJS, MySQL 8, `mysql2/promise`. Zero Python, FastAPI, NLP, OCR, LLMs, embeddings, or vector databases.
- **Strict Ownership Isolation**: Access to preparation packages and case-linked fraud records is strictly scoped to the authenticated consumer's `req.user.id`. Cross-user access returns `404 Not Found`.
- **Zero Live Database Connections**: All business logic is fully verified in isolated in-memory unit tests; migrations are idempotent and non-destructive.
- **Pecuniary Jurisdiction Integrity**: Evaluated strictly from the **value of goods or services paid as consideration** (Sections 34(1), 47(1)(a)(i), 58(1)(a)(i) CPA 2019 read with the 2021 Rules). Compensation, refund, and damages claimed are strictly isolated and excluded from jurisdiction calculations.
- **Limitation Evaluation Safeguards**: Limitation is calculated strictly from `cause_of_action_date` (not provider contact date) against Section 69(1) CPA 2019 (2 years), with explicit warnings regarding Section 69(2) condonation power for sufficient cause. Complaints are never automatically declared legally barred.
- **Zero-Tolerance for Sensitive Credentials**: OTPs, PINs, CVVs, passwords, netbanking passwords, UPI PINs, and full 16-digit card numbers are rejected with `400 Bad Request`.
- **No Universal Zero-Liability Claims**: Follows RBI Circular `DBR.No.Leg.BC.78/09.07.005/2017-18` by distinguishing customer negligence (credential sharing), third-party breaches, and bank negligence without false promises of universal reimbursement.

---

## 2. Consumer Commission Preparation Mode APIs

### 2.1 Generate Preparation Package
**`POST /api/cases/:id/preparation/generate`**

Assembles and snapshots all recorded case facts, parties, chronological history, evidence inventory, loss calculations, jurisdiction, and limitation into a structured preparation package.

#### Headers
`Authorization: Bearer <token>`

#### Response Body (`201 Created`)
```json
{
  "status": "success",
  "data": {
    "preparation_id": "1",
    "preparation_reference": "PREP-8F3A29B0D91E45C2",
    "case_id": "1",
    "user_id": "101",
    "version_number": 1,
    "generated_at": "2026-11-15T02:00:00.000Z",
    "case_summary": {
      "case_id": "1",
      "title": "Defective Electric Scooter Battery",
      "description": "Battery exploded after 2 months of purchase.",
      "issue_category": "CONSUMER_PRODUCTS",
      "status": "IN_PROGRESS"
    },
    "parties": {
      "complainant": {
        "user_id": "101",
        "role": "CONSUMER / COMPLAINANT"
      },
      "opposite_party": {
        "entity_name": "Bolt Motors Pvt Ltd",
        "category": "CONSUMER_PRODUCTS"
      }
    },
    "facts_and_events": [
      {
        "event_id": "501",
        "event_type": "PURCHASE",
        "event_title": "Scooter Purchased and Invoiced",
        "event_date": "2026-06-20",
        "source_type": "MANUAL"
      }
    ],
    "evidence_index": [
      {
        "evidence_id": "201",
        "index_number": 1,
        "display_name": "Tax_Invoice_Bolt_Motors.pdf",
        "document_type": "TAX_INVOICE",
        "upload_date": "2026-09-02T12:00:00.000Z",
        "verification_status": "VERIFIED",
        "admissibility_notice": "Inclusion in preparation index does not certify legal admissibility under the Indian Evidence Act."
      }
    ],
    "missing_evidence_checklist": [
      "Written job-card rejection from service centre"
    ],
    "loss_summary": {
      "consideration_paid": 120000,
      "refund_claimed": 120000,
      "compensation_claimed": 40000,
      "other_relief_claimed": 10000,
      "total_claimed": 170000
    },
    "consideration_details": {
      "consideration_paid": 120000,
      "currency": "INR",
      "is_ambiguous_or_missing": false
    },
    "jurisdiction_assessment": {
      "status": "DETERMINED",
      "tier": "DISTRICT",
      "forum": "District Consumer Disputes Redressal Commission (DCDRC)",
      "pecuniary_basis": "VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION",
      "max_consideration_inr": 5000000,
      "statutory_reference": "Section 34(1) CPA 2019 read with Rule 3 Consumer Protection (Jurisdiction of Commissions) Rules, 2021",
      "rule_version": "2021.1"
    },
    "limitation_assessment": {
      "status": "WITHIN_STATUTORY_LIMITATION",
      "cause_of_action_date": "2026-08-20",
      "statutory_limitation_deadline": "2028-08-20",
      "days_remaining": 643,
      "is_within_limitation": true,
      "statutory_provision": "Section 69(1) of the Consumer Protection Act, 2019",
      "condonation_provision": "Section 69(2) of the Consumer Protection Act, 2019",
      "condonation_power_note": "Under Section 69(2), the Commission may entertain a complaint after two years if sufficient cause is demonstrated."
    },
    "legal_references": {
      "act": "Consumer Protection Act, 2019 (Act No. 35 of 2019)",
      "pecuniary_rules": "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021",
      "limitation_section": "Section 69 of the Consumer Protection Act, 2019"
    },
    "preparation_warnings": [],
    "filing_disclaimer": {
      "nature_of_document": "This is a preparation aid generated from information recorded in GraahakSaarthi. It is not an official filing, legal opinion, or confirmation that a Consumer Commission will admit the complaint.",
      "no_official_filing": "Saving or generating a preparation package inside GraahakSaarthi does not constitute filing before a District, State, or National Consumer Disputes Redressal Commission."
    }
  }
}
```

---

### 2.2 List Case Preparation Packages
**`GET /api/cases/:id/preparation`**

Returns all historical and current preparation package snapshots generated for an owned case.

---

### 2.3 Retrieve Specific Preparation Package
**`GET /api/preparation/:preparationId`**

Retrieves a preparation package by numeric ID or unique string reference (`PREP-XXXXXXXXXXXXXXXX`).

---

### 2.4 Retrieve Evidence Index Only
**`GET /api/preparation/:preparationId/evidence-index`**

Returns only the indexed evidence list and missing proof checklist (without filesystem paths).

---

## 3. Scam / Fraud Triage APIs

### 3.1 Evaluate Fraud Incident
**`POST /api/fraud-triage`**

Submits structured incident details to obtain real-time emergency guidance, severity tiering, urgency classification, RBI Circular liability assessment, and reporting channels.

#### Headers
`Authorization: Bearer <token>`

#### Prohibited Fields Check
Requests containing any sensitive authentication data (`otp`, `pin`, `cvv`, `password`, `upi_pin`, full 16-digit card number) are immediately rejected with `400 Bad Request`:
```json
{
  "success": false,
  "message": "Security Violation: Sensitive authentication credentials (OTPs, PINs, CVVs, passwords, full card numbers) must never be shared or stored in GraahakSaarthi."
}
```

#### Request Body
```json
{
  "case_id": "1",
  "intake_data": {
    "incident_category": "UNAUTHORIZED_BANK_TRANSACTION",
    "incident_date_time": "2026-11-14T08:00:00Z",
    "discovery_date_time": "2026-11-14T08:30:00Z",
    "amount_involved": 45000,
    "currency": "INR",
    "bank_or_payment_provider": "State Bank of India",
    "transaction_reference": "UTR123456789SBI",
    "credentials_shared": false,
    "consumer_authorized_transaction": false,
    "bank_contacted": false,
    "ongoing_suspicious_activity": false
  }
}
```

#### Supported Incident Categories
| Category Code | Description |
|---|---|
| `UNAUTHORIZED_BANK_TRANSACTION` | Fraudulent electronic debit from savings/current account |
| `UPI_FRAUD` | Fraudulent collect request, QR code scam, or fake refund link |
| `CARD_FRAUD` | Unauthorized card-not-present (CNP), cloning, or skimming |
| `INTERNET_BANKING_FRAUD` | Unauthorized netbanking login / beneficiary addition |
| `INVESTMENT_SCAM` | Fake stock trading apps, crypto Ponzi, or part-time task scams |
| `FAKE_SELLER_OR_WEBSITE` | Bogus e-commerce storefront, non-delivery, counterfeit goods |
| `IMPERSONATION_SCAM` | Digital arrest, fake CBI/police/customs/courier officers |
| `PHISHING_COMMUNICATION` | Smishing, deceptive SMS/WhatsApp links, APK malware |
| `LOAN_FINANCIAL_SCAM` | Illegal instant loan apps, blackmail, harassment |
| `OTHER_SUSPECTED_FRAUD` | Miscellaneous fraudulent practices |

#### Response Body (`201 Created`)
```json
{
  "status": "success",
  "data": {
    "triage_id": "1",
    "triage_reference": "FRD-3B7D149AE28C10F9",
    "incident_category": "UNAUTHORIZED_BANK_TRANSACTION",
    "severity": "HIGH",
    "urgency": "IMMEDIATE",
    "immediate_actions": [
      {
        "priority": 1,
        "action": "Immediately contact your bank via official 24x7 fraud reporting helpline or mobile banking app to hotlist cards, block netbanking, and freeze affected accounts.",
        "timeframe": "IMMEDIATELY (Within minutes of detection)"
      },
      {
        "priority": 2,
        "action": "Dial 1930 (National Cyber Crime Reporting Helpline) to report online financial fraud and trigger financial interdiction on recipient accounts under the Indian Cyber Crime Coordination Centre (I4C).",
        "timeframe": "IMMEDIATELY (Within golden hours of transaction)"
      },
      {
        "priority": 3,
        "action": "Lodge a formal cybercrime complaint at https://cybercrime.gov.in and obtain an acknowledgment / reference number.",
        "timeframe": "Within 24 hours"
      }
    ],
    "recommended_reporting_channels": [
      {
        "channel_name": "Bank / Payment Provider Fraud Helpline",
        "purpose": "Immediate card/account freeze and internal chargeback dispute",
        "official_contact": "Refer to the 24x7 customer care number printed on payment card or official bank website",
        "is_emergency": true
      },
      {
        "channel_name": "National Cyber Crime Reporting Portal & Helpline 1930",
        "purpose": "Financial fraud reporting to initiate real-time interdiction of stolen funds across bank accounts",
        "official_url": "https://cybercrime.gov.in",
        "helpline": "1930",
        "is_emergency": true
      },
      {
        "channel_name": "Reserve Bank - Integrated Ombudsman Scheme, 2026 (RB-IOS 2026)",
        "purpose": "Statutory escalation if the regulated financial entity rejects the grievance or fails to reply within 30 days",
        "official_url": "https://cms.rbi.org.in",
        "statutory_scheme": "RB-IOS 2026",
        "is_emergency": false
      }
    ],
    "bank_contact_status": {
      "bank_contacted": false,
      "bank_complaint_reference": null,
      "action_needed": "Contact bank immediately to obtain formal dispute acknowledgment"
    },
    "evidence_checklist": [
      "Official bank / wallet statement highlighting the fraudulent debit",
      "SMS alerts received from the bank regarding the transaction",
      "Transaction reference number / UTR / UPI Ref ID",
      "Written acknowledgment or docket number of dispute lodged with the bank",
      "Copy of formal complaint filed on National Cyber Crime Portal (cybercrime.gov.in) / 1930 acknowledgment"
    ],
    "missing_information": [
      "Proof of formal grievance submitted to bank / payment provider."
    ],
    "rbi_liability_assessment": {
      "assessment_status": "POTENTIAL_THIRD_PARTY_BREACH_WITHIN_WINDOW",
      "potential_liability": "POTENTIAL_ZERO_LIABILITY_SUBJECT_TO_BANK_VERIFICATION",
      "statutory_clause": "Clause 6(b) of RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18",
      "explanation": "Where a third-party breach occurs without customer negligence and the customer reports within 3 working days of receiving bank communication, the customer has potential entitlement to zero liability.",
      "caveat": "Zero liability is contingent upon bank verification that no customer negligence (credential compromise) was involved."
    },
    "applicable_rule_references": {
      "rbi_circular": "RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 dated July 6, 2017 (Customer Protection – Limiting Liability of Customers in Unauthorised Electronic Banking Transactions)",
      "ombudsman_scheme": "Reserve Bank - Integrated Ombudsman Scheme, 2026 (RB-IOS 2026 - Effective 1 July 2026)",
      "consumer_protection_act": "Consumer Protection Act, 2019 (Deficiency in Banking / E-commerce Service)",
      "information_technology_act": "Information Technology Act, 2000 (Section 43A & Section 66D)"
    },
    "limitations_and_disclaimers": {
      "nature_of_service": "This triage assessment provides structured rule-based emergency guidance and regulatory reference. It does not constitute a police FIR, a bank investigation, or a legal finding of liability.",
      "no_recovery_guarantee": "GraahakSaarthi cannot guarantee the reversal of transactions, retrieval of stolen funds, or award of zero-liability reimbursement.",
      "no_universal_zero_liability": "Under RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18, reporting an unauthorized transaction within 3 working days does NOT automatically guarantee zero liability if customer negligence (such as sharing OTPs, passwords, or PINs) is established."
    }
  }
}
```

---

### 3.2 Retrieve Triage Record by ID
**`GET /api/fraud-triage/:triageId`**

Retrieves a persistent fraud triage record by numeric ID or string reference (`FRD-XXXXXXXXXXXXXXXX`).

---

### 3.3 List Triage Records for a Case
**`GET /api/cases/:id/fraud-triage`**

Returns all fraud triage records associated with an owned case.

---

### 3.4 Update Triage Record
**`PATCH /api/fraud-triage/:triageId`**

Updates an existing triage record (e.g. marking the bank contacted, adding a bank complaint reference or transaction reference) and re-evaluates triage rules dynamically.

---

## 4. Database Migration Reference

Implemented in `database/migrate-phase4-preparation-fraud.js`:

```sql
CREATE TABLE IF NOT EXISTS case_preparation_packages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  preparation_reference VARCHAR(64) NOT NULL UNIQUE,
  case_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  version_number INT NOT NULL DEFAULT 1,
  package_data JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cpp_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
  CONSTRAINT fk_cpp_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_cpp_case_created (case_id, created_at DESC),
  INDEX idx_cpp_user_created (user_id, created_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fraud_triage_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  triage_reference VARCHAR(64) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NOT NULL,
  case_id BIGINT UNSIGNED NULL,
  incident_category VARCHAR(64) NOT NULL,
  severity VARCHAR(32) NOT NULL,
  urgency VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  intake_data JSON NOT NULL,
  triage_result JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ftr_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_ftr_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL,
  INDEX idx_ftr_user_created (user_id, created_at DESC),
  INDEX idx_ftr_case_created (case_id, created_at DESC),
  INDEX idx_ftr_category (incident_category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. Summary of Test Coverage

`tests/test-phase4-unit.js` tests all 34 functional and security scenarios in isolated in-memory execution mode:

| Scenario Range | Component | Description |
|---|---|---|
| Tests 1–3 | Preparation | Package creation, case ownership enforcement, cross-user rejection |
| Tests 4–5 | Evidence | Evidence index formatting, filename display, missing checklist |
| Tests 6–10 | Jurisdiction & Loss | Distinct loss heads, consideration-paid jurisdiction (DCDRC/SCDRC/NCDRC), missing consideration review, compensation/refund insulation |
| Tests 11–13 | Limitation | Cause-of-action date, Section 69 2-year boundary, Section 69(2) condonation caveat |
| Tests 14–17 | Traceability & Safety | Rule version references, snapshot history preservation, non-filing disclaimer, filesystem path masking |
| Tests 18–23 | Fraud Triage | Unauthorized debit, UPI fraud, card cloning, investment scam, fake seller, digital arrest impersonation |
| Tests 24–25 | Data Completeness | Missing incident date, missing UTR/transaction reference |
| Tests 26–28 | RBI Circular | Customer negligence (credentials shared), 3-day third-party breach, avoidance of universal 72-hour zero-liability guarantee |
| Tests 29–30 | Security & Ownership | Prohibited credentials rejection (OTP/PIN/CVV/card numbers), cross-user retrieval rejection |
| Tests 31–32 | Traceability & Anti-Spoofing | RBI circular and scheme version citation, client severity stripping |
| Tests 33–34 | Persistence & Performance | Record retrieval and PATCH update, sub-100ms deterministic execution without AI/LLM network calls |
