# GraahakSaarthi Backend

Production-ready backend API for **GraahakSaarthi** — India Consumer Case Intelligence, Rights Escalation, Legal Journey Navigation, and Document Preparation Assistant.

---

## Technology Stack & Architecture

- **Runtime:** Node.js (CommonJS, Express 5)
- **Database:** MySQL 8 (`mysql2/promise` connection pooling, `graahak_ai` schema with 27 tables)
- **Security:** JWT authentication + HttpOnly refresh-token cookie rotation, user ownership isolation, bcrypt password hashing, Helmet, strict rate limiting, credential/privilege filtering, parameterized SQL queries
- **Architecture Pattern:** `Routes -> Validators / Auth Middleware -> Controllers -> Services -> Models -> MySQL 8`
- **Service Boundaries:** Node.js Express owns persistence, statutory rules, RB-IOS escalation logic, loss calculation, PDF/DOCX exports, case tracking, and consumer REST APIs. The FastAPI microservice (`../ai-service`) owns RapidOCR/PyMuPDF extraction, Hybrid Vector+BM25+TF-IDF RAG, conversation/dark-pattern/contradiction analysis, and fact-grounded drafting.

---

## Implementation Status & Modules

| Phase / Layer | Module / Capability | Status | Test Coverage |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Authentication, JWT, Refresh Sessions, Case User Ownership & Isolation | Complete | 47 unit tests |
| **Phase 1** | India Consumer Route Engine & Law/Rule Version Tracking | Complete | 20 unit tests |
| **Phase 2** | Complaint Journey Navigator & Automatic Escalation Timeline | Complete | 23 unit tests |
| **Phase 3** | Consumer Case Dashboard & What-if Case Simulator | Complete | 30 unit tests |
| **Phase 4** | Consumer Commission Preparation Mode & Scam / Fraud Triage Engine | Complete | 40 unit tests |
| **Phase 5–6** | Evidence Centre, Chronological Timeline Builder & Documented Loss Calculator | Complete | Integrated + E2E |
| **Phase 7** | Live AI Bridge (`/api/ai/*`), Action Plans, Complaint PDF/DOCX Exports, Consents, Account Delete/Export | Complete | Integrated + E2E |
| **Regression Suite** | Master In-Memory + Contract Regression Suite (`test-final-regression.js`) | Passing | **168 / 168 tests** |
| **Live MySQL & E2E** | Connected MySQL 8 `graahak_ai` (27 tables) + FastAPI AI Bridge (`test-e2e-master.js`) | Passing | **100% live E2E** |

---

## Directory Structure

```
backend/
├── .env.example              # Sanitized environment variable template
├── .gitignore                # Git ignore rules for node_modules, .env, uploads, logs
├── package.json              # Express dependencies & npm scripts (`start`, `test`, `db:setup`)
├── server.js                 # Express 5 entrypoint & HTTP server bootstrap
├── database/                 # Idempotent MySQL DDL migrations (27 tables)
│   ├── init.sql                               # Base schema initialization
│   ├── setup-all.js                           # Ordered full migration runner
│   ├── test-connection.js                     # Non-destructive DB health & table check
│   ├── migrate-phase0-auth.js                 # Users & cases ownership
│   ├── migrate-phase1-legal-routes.js         # Legal rules, versions & routes
│   ├── migrate-phase2-journey-escalation.js   # Journey & escalation milestones
│   ├── migrate-phase3-dashboard-simulator.js  # Simulator scenarios
│   ├── migrate-phase4.js                      # Evidence document classifications
│   ├── migrate-phase4-preparation-fraud.js    # Preparation packs & fraud triage
│   ├── migrate-phase5-frontend-compat.js      # Action tasks & compatibility fields
│   ├── migrate-phase6-loss-calculator.js      # Documented financial loss calculator
│   └── migrate-phase7-full-intelligence.js    # Refresh sessions, consents, AI runs, contradictions, action plans, drafts, rag_sources
├── docs/                     # Phase-by-phase backend reference documents
├── tests/                    # Automated unit, regression & E2E test suites
│   ├── test-final-regression.js               # Master regression suite (168 tests)
│   ├── test-e2e-master.js                     # Full live MySQL + AI + PDF/DOCX E2E test
│   └── test-phase*.js                         # Individual phase test suites
├── uploads/                  # Uploaded case documents (git-ignored)
└── src/
    ├── config/               # MySQL pool, environment, and AI service client config
    ├── controllers/          # HTTP controllers (auth, case, evidence, timeline, loss, dashboard, ai, etc.)
    ├── middleware/           # Auth (`authenticateToken`, `requireRole`), multer uploads, error handling
    ├── models/               # Parameterized MySQL data access layer with isolated mock support for tests
    ├── routes/               # Modular Express routers (83 registered endpoints)
    ├── services/             # Statutory rules, journey, loss calculator, action plans, PDF/DOCX export, fraud triage
    ├── utils/                # Standard response helpers, statutory constants, sanitizers
    └── validators/           # Request validation schemas, credential & privilege guards
```

---

## Automated Commands

```bash
# Run database connection verification:
npm.cmd run test:db

# Run idempotent schema migrations (all 27 tables):
npm.cmd run db:setup

# Run the 168-test master regression suite:
npm.cmd test

# Run full live E2E verification (requires Express :5000, AI :8000, MySQL):
npm.cmd run test:e2e
```

For full integrated architecture and API specs across Frontend + Backend + AI, see [../docs/API_DOCUMENTATION.md](../docs/API_DOCUMENTATION.md) and [../docs/DATABASE_SCHEMA.md](../docs/DATABASE_SCHEMA.md).
