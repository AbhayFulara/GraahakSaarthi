require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 4 Database Migration: Consumer Commission Preparation Mode & Scam/Fraud Triage
 *
 * Safety & Resilience Guarantees:
 * - Requires explicit DB_NAME in environment (never defaults to graahak_ai).
 * - Fully decoupled and idempotent: Checks table existence before DDL.
 * - Non-destructive: Never drops, truncates, or overwrites existing tables or data.
 * - Preserves foreign keys and string BIGINT ID compatibility.
 * - Enforces case and triage record ownership via user_id foreign keys.
 * - Zero live database execution during phase development without explicit user approval.
 */
async function migratePhase4PreparationFraud() {
  if (!process.env.DB_NAME || process.env.DB_NAME.trim().length === 0) {
    throw new Error(
      "FATAL CONFIGURATION ERROR: DB_NAME environment variable is required. Explicit database selection is mandatory. Refusing to default to any database."
    );
  }

  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD;
  const targetDb = process.env.DB_NAME.trim();

  console.log('========================================================');
  console.log('  GraahakSaarthi - Phase 4 Preparation & Fraud Schema Migration');
  console.log('========================================================\n');
  console.log(`[Migration] Connecting to MySQL at ${host}:${port} as user '${user}'...`);

  let connection;
  try {
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database: targetDb,
    });
    console.log(`[Migration] Connected to database '${targetDb}'.\n`);

    // --- STEP 1: Table `case_preparation_packages` ---
    console.log("[Step 1/2] Inspecting table 'case_preparation_packages'...");
    const [prepTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_preparation_packages'
    `, [targetDb]);

    if (prepTable.length === 0) {
      console.log("  -> Table 'case_preparation_packages' does not exist. Creating...");
      await connection.query(`
        CREATE TABLE case_preparation_packages (
          id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
          preparation_reference VARCHAR(64) NOT NULL UNIQUE,
          case_id BIGINT NOT NULL,
          user_id BIGINT NOT NULL,
          version_number INT NOT NULL DEFAULT 1,
          package_data JSON NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          CONSTRAINT fk_cpp_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
          CONSTRAINT fk_cpp_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          INDEX idx_cpp_case_created (case_id, created_at DESC),
          INDEX idx_cpp_user_created (user_id, created_at DESC)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'case_preparation_packages' created successfully.");
    } else {
      console.log("  -> Table 'case_preparation_packages' already exists. Skipping.");
    }

    // --- STEP 2: Table `fraud_triage_records` ---
    console.log("\n[Step 2/2] Inspecting table 'fraud_triage_records'...");
    const [fraudTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'fraud_triage_records'
    `, [targetDb]);

    if (fraudTable.length === 0) {
      console.log("  -> Table 'fraud_triage_records' does not exist. Creating...");
      await connection.query(`
        CREATE TABLE fraud_triage_records (
          id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
          triage_reference VARCHAR(64) NOT NULL UNIQUE,
          user_id BIGINT NOT NULL,
          case_id BIGINT NULL,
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
      `);
      console.log("  -> Table 'fraud_triage_records' created successfully.");
    } else {
      console.log("  -> Table 'fraud_triage_records' already exists. Skipping.");
    }

    console.log('\n========================================================');
    console.log('  Phase 4 Migration Completed Successfully!');
    console.log('========================================================\n');
  } catch (error) {
    console.error('\n[FATAL MIGRATION ERROR]:', error.message);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
      console.log('[Migration] Connection closed.');
    }
  }
}

if (require.main === module) {
  migratePhase4PreparationFraud()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { migratePhase4PreparationFraud };
