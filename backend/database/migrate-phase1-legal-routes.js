require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 1 Database Migration: India Consumer Route Engine & Law/Rule Version Tracking
 *
 * Safety & Resilience Guarantees:
 * - Requires explicit DB_NAME in environment (never defaults to graahak_ai).
 * - Fully decoupled and idempotent: Checks schema existence before executing DDL.
 * - Non-destructive: Never drops, truncates, or overwrites existing tables or data.
 * - Immutability: Historical legal rule versions are permanently preserved.
 * - Strict Foreign Keys: ON DELETE RESTRICT on rules/versions to prevent accidental deletion.
 */
async function migratePhase1LegalRoutes() {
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
  console.log('  GraahakSaarthi - Phase 1 Legal & Route Schema Migration');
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

    // --- STEP 1: Table `legal_rules` ---
    console.log("[Step 1/4] Inspecting table 'legal_rules'...");
    const [rulesTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'legal_rules'
    `, [targetDb]);

    if (rulesTable.length === 0) {
      console.log("  -> Creating table 'legal_rules'...");
      await connection.query(`
        CREATE TABLE \`legal_rules\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`rule_code\` VARCHAR(64) NOT NULL,
          \`rule_name\` VARCHAR(255) NOT NULL,
          \`rule_type\` ENUM('ACT', 'REGULATION', 'GUIDELINE', 'OMBUDSMAN_SCHEME', 'POLICY', 'CIRCULAR') NOT NULL,
          \`issuing_authority\` VARCHAR(255) NOT NULL,
          \`jurisdiction\` VARCHAR(100) NOT NULL DEFAULT 'INDIA',
          \`description\` TEXT NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE INDEX \`uq_legal_rules_code\` (\`rule_code\`),
          INDEX \`idx_legal_rules_authority\` (\`issuing_authority\`),
          INDEX \`idx_legal_rules_type\` (\`rule_type\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'legal_rules' created successfully.");
    } else {
      console.log("  -> Table 'legal_rules' already exists.");
    }

    // --- STEP 2: Table `legal_rule_versions` ---
    console.log("[Step 2/4] Inspecting table 'legal_rule_versions'...");
    const [versionsTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'legal_rule_versions'
    `, [targetDb]);

    if (versionsTable.length === 0) {
      console.log("  -> Creating table 'legal_rule_versions'...");
      await connection.query(`
        CREATE TABLE \`legal_rule_versions\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`rule_id\` BIGINT NOT NULL,
          \`version_label\` VARCHAR(100) NOT NULL,
          \`publication_date\` DATE NOT NULL,
          \`effective_from\` DATE NOT NULL,
          \`effective_to\` DATE NULL,
          \`official_source_url\` VARCHAR(500) NOT NULL,
          \`source_publisher\` VARCHAR(255) NOT NULL,
          \`verified_by\` VARCHAR(64) NULL,
          \`last_verified_at\` DATE NULL,
          \`verification_status\` ENUM('VERIFIED', 'DRAFT_UNVERIFIED', 'SUPERSEDED', 'REPEALED') NOT NULL DEFAULT 'DRAFT_UNVERIFIED',
          \`summary_of_provisions\` TEXT NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX \`idx_lrv_rule_id\` (\`rule_id\`),
          INDEX \`idx_lrv_effective\` (\`effective_from\`, \`effective_to\`),
          INDEX \`idx_lrv_verification\` (\`verification_status\`),
          INDEX \`idx_lrv_verified_by\` (\`verified_by\`),
          CONSTRAINT \`fk_lrv_rule_id\`
            FOREIGN KEY (\`rule_id\`) REFERENCES \`legal_rules\` (\`id\`)
            ON DELETE RESTRICT
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'legal_rule_versions' created successfully.");
    } else {
      console.log("  -> Table 'legal_rule_versions' already exists. Inspecting verified_by column...");
      const [vByCol] = await connection.query(`
        SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'legal_rule_versions' AND COLUMN_NAME = 'verified_by'
      `, [targetDb]);
      if (vByCol.length === 0) {
        console.log("  -> Adding column 'verified_by VARCHAR(64) NULL'...");
        await connection.query(`
          ALTER TABLE \`legal_rule_versions\`
          ADD COLUMN \`verified_by\` VARCHAR(64) NULL AFTER \`source_publisher\`,
          ADD INDEX \`idx_lrv_verified_by\` (\`verified_by\`)
        `);
      }
    }

    // --- STEP 3: Table `legal_rule_applicability` ---
    console.log("[Step 3/4] Inspecting table 'legal_rule_applicability'...");
    const [applicabilityTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'legal_rule_applicability'
    `, [targetDb]);

    if (applicabilityTable.length === 0) {
      console.log("  -> Creating table 'legal_rule_applicability'...");
      await connection.query(`
        CREATE TABLE \`legal_rule_applicability\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`version_id\` BIGINT NOT NULL,
          \`sector_code\` VARCHAR(50) NOT NULL,
          \`issue_category\` VARCHAR(100) NOT NULL,
          \`applicable_authority\` VARCHAR(255) NOT NULL,
          \`route_code\` VARCHAR(100) NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX \`idx_lra_version_id\` (\`version_id\`),
          INDEX \`idx_lra_sector_issue\` (\`sector_code\`, \`issue_category\`),
          INDEX \`idx_lra_authority\` (\`applicable_authority\`),
          CONSTRAINT \`fk_lra_version_id\`
            FOREIGN KEY (\`version_id\`) REFERENCES \`legal_rule_versions\` (\`id\`)
            ON DELETE CASCADE
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'legal_rule_applicability' created successfully.");
    } else {
      console.log("  -> Table 'legal_rule_applicability' already exists.");
    }

    // --- STEP 4: Table `consumer_routes` ---
    console.log("[Step 4/4] Inspecting table 'consumer_routes'...");
    const [routesTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'consumer_routes'
    `, [targetDb]);

    if (routesTable.length === 0) {
      console.log("  -> Creating table 'consumer_routes'...");
      await connection.query(`
        CREATE TABLE \`consumer_routes\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`route_code\` VARCHAR(100) NOT NULL,
          \`sector_code\` VARCHAR(50) NOT NULL,
          \`issue_category_code\` VARCHAR(100) NOT NULL,
          \`primary_authority_name\` VARCHAR(255) NOT NULL,
          \`primary_authority_type\` ENUM(
            'SERVICE_PROVIDER_GRIEVANCE',
            'SECTOR_REGULATOR',
            'OMBUDSMAN',
            'NATIONAL_CONSUMER_HELPLINE',
            'CONSUMER_COMMISSION',
            'OTHER_STATUTORY_AUTHORITY'
          ) NOT NULL,
          \`route_rationale\` TEXT NOT NULL,
          \`first_recommended_action\` TEXT NOT NULL,
          \`escalation_path\` JSON NOT NULL,
          \`required_evidence_checklist\` JSON NOT NULL,
          \`official_source_references\` JSON NOT NULL,
          \`verification_status\` ENUM('VERIFIED', 'DRAFT_UNVERIFIED', 'SUPERSEDED') NOT NULL DEFAULT 'DRAFT_UNVERIFIED',
          \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE INDEX \`uq_consumer_routes_sector_issue\` (\`sector_code\`, \`issue_category_code\`),
          INDEX \`idx_consumer_routes_authority_type\` (\`primary_authority_type\`),
          INDEX \`idx_consumer_routes_status\` (\`verification_status\`, \`is_active\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'consumer_routes' created successfully.");
    } else {
      console.log("  -> Table 'consumer_routes' already exists.");
    }

    console.log('\n========================================================');
    console.log('     Phase 1 Migration Completed Successfully!          ');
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
  migratePhase1LegalRoutes().catch(() => process.exit(1));
}

module.exports = migratePhase1LegalRoutes;
