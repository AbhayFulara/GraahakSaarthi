# GraahakSaarthi — Database Integration Runbook
### Complete Guide for MySQL 8 Integration, Migrations, Verification & Troubleshooting

---

## 1. Prerequisites & Environment Specifications

- **Database Engine**: MySQL 8.0 or higher (MySQL 8.4 LTS recommended)
- **Character Set**: `utf8mb4`
- **Collation**: `utf8mb4_unicode_ci`
- **Node.js**: v18.0.0+ / v20.0.0+ / v22.0.0+
- **Driver**: `mysql2/promise` with `supportBigNumbers: true` and `bigNumberStrings: true`

### Environment Configuration (.env)
```ini
DB_HOST=localhost
DB_PORT=3306
DB_USER=your_local_test_user
DB_PASSWORD=your_local_test_password
DB_NAME=graahak_ai_test
NODE_ENV=test
```

> [!WARNING]
> **SAFETY DIRECTIVE**: Never run migration scripts against a production or shared database without explicit written approval and verified backup. All migrations strictly mandate an explicit `DB_NAME` environment variable and refuse to default to `graahak_ai`.

---

## 2. Test Database Provisioning Procedure

Log in to the local MySQL 8 instance using an administrative CLI account:

```bash
mysql -u root -p
```

Execute the isolated database creation statements:

```sql
-- 1. Create dedicated test database if not exists
CREATE DATABASE IF NOT EXISTS graahak_ai_test
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- 2. Verify active database identity
USE graahak_ai_test;
SELECT DATABASE() AS current_database, @@version AS mysql_version;

-- Expected Output:
-- +------------------+---------------+
-- | current_database | mysql_version |
-- +------------------+---------------+
-- | graahak_ai_test  | 8.0.x / 8.4.x |
-- +------------------+---------------+
```

---

## 3. Mandatory Migration Execution Order

Migrations must be executed strictly in sequential order to respect foreign key constraints and schema dependencies:

```
[Phase 0: Base Schema + Users + Cases Alterations]
                      │
                      ▼
[Phase 1: Legal Rules + Rule Versions + Route Catalogue]
                      │
                      ▼
[Phase 2: Case Journeys + Escalation Rules + Case Timeline Events]
                      │
                      ▼
[Phase 3: Case Simulations]
                      │
                      ▼
[Phase 4: Preparation Packages + Fraud Triage Records]
```

### Execution Commands:

```bash
# Step 0: Base table initialization (Cases, Documents, Evidence, Timeline, Loss Calculations)
node database/init-db.js

# Step 1: Phase 0 Migration (Users, Authentication, Case Ownership foreign keys)
node database/migrate-phase0-auth.js

# Step 2: Phase 1 Migration (Legal Rules, Versions, Applicability, Route Catalogue)
node database/migrate-phase1-legal-routes.js

# Step 3: Phase 2 Migration (Complaint Journeys, Escalation Rules, System Timeline Events)
node database/migrate-phase2-journey-escalation.js

# Step 4: Phase 3 Migration (Case Simulations)
node database/migrate-phase3-dashboard-simulator.js

# Step 5: Phase 4 Migration (Consumer Commission Preparation Packages, Fraud Triage Records)
node database/migrate-phase4-preparation-fraud.js
```

---

## 4. Expected Tables & Schema Inventory

After all 5 migration steps complete, `graahak_ai_test` will contain exactly **12 core relational tables**:

| # | Table Name | Phase Added | Primary Key | Foreign Keys | Key Indexes |
|---|---|---|---|---|---|
| 1 | `users` | Phase 0 | `id` (BIGINT UNSIGNED) | None | `idx_users_email` (UNIQUE), `idx_users_role` |
| 2 | `cases` | Base + Phase 0 | `id` (BIGINT UNSIGNED) | `fk_cases_user_id` -> `users(id)` | `idx_cases_user_created`, `idx_cases_status` |
| 3 | `documents` | Base | `id` (BIGINT UNSIGNED) | `fk_documents_case_id` -> `cases(id)` | `idx_documents_case_id` |
| 4 | `evidence` | Base | `id` (BIGINT UNSIGNED) | `fk_evidence_case_id` -> `cases(id)` | `idx_evidence_case_id` |
| 5 | `loss_calculations` | Base | `id` (BIGINT UNSIGNED) | `fk_loss_case_id` -> `cases(id)` | `idx_loss_case_id` |
| 6 | `legal_rules` | Phase 1 | `id` (BIGINT UNSIGNED) | None | `idx_lr_rule_code` (UNIQUE) |
| 7 | `legal_rule_versions` | Phase 1 | `id` (BIGINT UNSIGNED) | `fk_lrv_rule_id` -> `legal_rules(id)` | `idx_lrv_rule_version` (UNIQUE), `idx_lrv_dates` |
| 8 | `legal_rule_applicability`| Phase 1 | `id` (BIGINT UNSIGNED) | `fk_lra_version_id` -> `legal_rule_versions(id)` | `idx_lra_version_sector_issue` |
| 9 | `route_catalogue` | Phase 1 | `id` (BIGINT UNSIGNED) | None | `idx_rc_sector_issue` (UNIQUE) |
| 10| `case_journeys` | Phase 2 | `id` (BIGINT UNSIGNED) | `fk_cj_case_id` -> `cases(id)`, `fk_cj_user_id` -> `users(id)` | `idx_cj_case_user` (UNIQUE), `idx_cj_state` |
| 11| `escalation_rules` | Phase 2 | `id` (BIGINT UNSIGNED) | None | `idx_er_sector_issue_trigger` |
| 12| `case_timeline_events` | Phase 2 | `id` (BIGINT UNSIGNED) | `fk_cte_case_id` -> `cases(id)`, `fk_cte_rule_id` -> `escalation_rules(id)` | `idx_cte_idempotency_key` (UNIQUE), `idx_cte_case_deadline` |
| 13| `case_simulations` | Phase 3 | `id` (BIGINT UNSIGNED) | `fk_case_simulations_user` -> `users(id)`, `fk_case_simulations_case` -> `cases(id)` | `idx_simulations_user_created`, `idx_simulations_case_created` |
| 14| `case_preparation_packages`| Phase 4 | `id` (BIGINT UNSIGNED) | `fk_cpp_case_id` -> `cases(id)`, `fk_cpp_user_id` -> `users(id)` | `idx_cpp_case_created`, `idx_cpp_user_created` |
| 15| `fraud_triage_records` | Phase 4 | `id` (BIGINT UNSIGNED) | `fk_ftr_user_id` -> `users(id)`, `fk_ftr_case_id` -> `cases(id)` | `idx_ftr_user_created`, `idx_ftr_case_created`, `idx_ftr_category` |

---

## 5. Verification Queries

Run the following verification script in MySQL CLI to validate foreign keys, tables, and string BIGINT compatibility:

```sql
-- Verify table count
SELECT COUNT(*) AS total_tables
FROM information_schema.tables
WHERE table_schema = 'graahak_ai_test';
-- Expected: 15 tables

-- Verify foreign keys
SELECT
  TABLE_NAME,
  COLUMN_NAME,
  CONSTRAINT_NAME,
  REFERENCED_TABLE_NAME,
  REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'graahak_ai_test' AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME;

-- Verify BIGINT precision and JSON column types
SELECT
  TABLE_NAME,
  COLUMN_NAME,
  DATA_TYPE,
  COLUMN_TYPE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'graahak_ai_test'
  AND (DATA_TYPE = 'bigint' OR DATA_TYPE = 'json')
ORDER BY TABLE_NAME, ORDINAL_POSITION;
```

---

## 6. Rollback Considerations in MySQL

> [!CAUTION]
> **Implicit Commits in MySQL DDL**:
> Unlike PostgreSQL, MySQL **does NOT support transactional DDL**. Statements such as `CREATE TABLE`, `ALTER TABLE`, and `DROP TABLE` trigger an immediate implicit commit in InnoDB. They cannot be rolled back with `ROLLBACK`.
> 
> If a migration fails mid-way:
> 1. All migration scripts in this repository are designed to be **restartable** and **idempotent** (they check table and column existence before attempting DDL).
> 2. Re-running the migration script after resolving the environment issue will safely pick up where it left off without failing on already-created tables.

---

## 7. Troubleshooting Common Errors

| Error Code / Symptom | Root Cause | Solution |
|---|---|---|
| `FATAL CONFIGURATION ERROR: DB_NAME environment variable is required` | Environment variable `DB_NAME` is missing or empty. | Set `DB_NAME=graahak_ai_test` in `.env`. |
| `ER_ACCESS_DENIED_ERROR` | Incorrect MySQL user or password in `.env`. | Verify `DB_USER` and `DB_PASSWORD` against local MySQL instance. |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL server is stopped or port is not 3306. | Start MySQL daemon (`brew services start mysql` on macOS or `systemctl start mysql` on Linux). |
| `ER_CANNOT_ADD_FOREIGN` | Migration executed out of order before parent table exists. | Follow the strict sequential execution order in Section 3. |
| `ER_DUP_KEYNAME` | Index already exists from previous partial execution. | Migration scripts guard against duplicate index creation automatically. |
| `JavaScript Number Precision Loss on IDs` | Driver parsing 64-bit integer into 53-bit JS float. | Ensure `supportBigNumbers: true` and `bigNumberStrings: true` remain configured in `src/config/db.js`. |
