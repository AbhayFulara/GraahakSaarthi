require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 3 Database Migration: Consumer Case Dashboard & What-if Case Simulator
 *
 * Safety & Resilience Guarantees:
 * - Requires explicit DB_NAME in environment (never defaults to graahak_ai).
 * - Fully decoupled and idempotent: Checks table existence before DDL.
 * - Non-destructive: Never drops, truncates, or overwrites existing tables or data.
 * - Preserves foreign keys and string BIGINT ID compatibility.
 * - Enforces simulation ownership via fk_cs_user_id.
 */
async function migratePhase3DashboardSimulator() {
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
  console.log('  GraahakSaarthi - Phase 3 Dashboard & Simulator Schema Migration');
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

    // --- STEP 1: Table `case_simulations` ---
    console.log("[Step 1/1] Inspecting table 'case_simulations'...");
    const [simTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_simulations'
    `, [targetDb]);

    if (simTable.length === 0) {
      console.log("  -> Creating table 'case_simulations'...");
      await connection.query(`
        CREATE TABLE \`case_simulations\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`user_id\` BIGINT NOT NULL,
          \`case_id\` BIGINT NULL,
          \`simulation_reference\` VARCHAR(64) NOT NULL,
          \`scenario_inputs\` JSON NOT NULL,
          \`baseline_result\` JSON NULL,
          \`simulated_result\` JSON NOT NULL,
          \`changes_detected\` JSON NULL,
          \`rule_versions\` JSON NOT NULL,
          \`is_hypothetical\` BOOLEAN NOT NULL DEFAULT TRUE,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX \`idx_cs_user_id\` (\`user_id\`),
          INDEX \`idx_cs_case_id\` (\`case_id\`),
          UNIQUE INDEX \`uq_cs_simulation_reference\` (\`simulation_reference\`),
          CONSTRAINT \`fk_cs_user_id\`
            FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
            ON DELETE CASCADE
            ON UPDATE CASCADE,
          CONSTRAINT \`fk_cs_case_id\`
            FOREIGN KEY (\`case_id\`) REFERENCES \`cases\` (\`id\`)
            ON DELETE SET NULL
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'case_simulations' created successfully.");
    } else {
      console.log("  -> Table 'case_simulations' already exists. Verifying indices...");
      const [uqIndex] = await connection.query(`
        SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_simulations' AND INDEX_NAME = 'uq_cs_simulation_reference'
      `, [targetDb]);

      if (uqIndex.length === 0) {
        console.log("  -> Creating missing index 'uq_cs_simulation_reference'...");
        await connection.query(`
          ALTER TABLE \`case_simulations\`
          ADD UNIQUE INDEX \`uq_cs_simulation_reference\` (\`simulation_reference\`)
        `);
      }
    }

    console.log('\n========================================================');
    console.log('     Phase 3 Migration Completed Successfully!          ');
    console.log('========================================================\n');

    return { success: true };
  } catch (error) {
    console.error(`\n[FATAL MIGRATION ERROR]: ${error.message}`);
    throw error;
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

if (require.main === module) {
  migratePhase3DashboardSimulator().catch(() => process.exit(1));
}

module.exports = migratePhase3DashboardSimulator;
