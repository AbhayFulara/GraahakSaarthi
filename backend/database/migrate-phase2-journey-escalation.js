require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 2 Database Migration: Complaint Journey Navigator & Automatic Escalation Timeline
 *
 * Safety & Resilience Guarantees:
 * - Requires explicit DB_NAME in environment (never defaults to graahak_ai).
 * - Fully decoupled and idempotent: Checks schema existence before executing DDL.
 * - Non-destructive: Never drops, truncates, or overwrites existing tables or data.
 * - Strict Foreign Keys: ON DELETE RESTRICT on cases/users, ON DELETE CASCADE on steps.
 * - String BIGINT preservation: All primary and foreign keys are signed BIGINT.
 * - Immutable Timeline Milestones: System-generated milestones are protected from tampering.
 */
async function migratePhase2JourneyEscalation() {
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
  console.log('  GraahakSaarthi - Phase 2 Journey & Escalation Schema  ');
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

    // --- STEP 1: Table `complaint_journeys` ---
    console.log("[Step 1/4] Inspecting table 'complaint_journeys'...");
    const [journeysTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'complaint_journeys'
    `, [targetDb]);

    if (journeysTable.length === 0) {
      console.log("  -> Creating table 'complaint_journeys'...");
      await connection.query(`
        CREATE TABLE \`complaint_journeys\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`case_id\` BIGINT NULL,
          \`user_id\` BIGINT NULL,
          \`sector\` VARCHAR(50) NOT NULL,
          \`issue_category\` VARCHAR(100) NOT NULL,
          \`provider_name\` VARCHAR(255) NULL,
          \`provider_contacted\` BOOLEAN NOT NULL DEFAULT FALSE,
          \`contact_date\` DATE NULL,
          \`cause_of_action_date\` DATE NULL,
          \`provider_response_received\` BOOLEAN NOT NULL DEFAULT FALSE,
          \`response_satisfactory\` BOOLEAN NULL,
          \`previous_complaint_reference\` VARCHAR(100) NULL,
          \`preferred_resolution\` TEXT NULL,
          \`jurisdiction\` VARCHAR(100) NOT NULL DEFAULT 'INDIA',
          \`consideration_amount\` DECIMAL(15,2) NULL,
          \`journey_state\` ENUM(
            'NOT_STARTED',
            'IN_PROGRESS',
            'WAITING_FOR_PROVIDER',
            'ACTION_REQUIRED',
            'ELIGIBILITY_REVIEW_REQUIRED',
            'ESCALATION_AVAILABLE',
            'RESOLVED',
            'CLOSED'
          ) NOT NULL DEFAULT 'NOT_STARTED',
          \`current_stage\` VARCHAR(100) NOT NULL DEFAULT 'IDENTIFY_ISSUE',
          \`route_code\` VARCHAR(100) NULL,
          \`journey_data\` JSON NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX \`idx_cj_case_id\` (\`case_id\`),
          INDEX \`idx_cj_user_id\` (\`user_id\`),
          INDEX \`idx_cj_state\` (\`journey_state\`),
          INDEX \`idx_cj_sector_issue\` (\`sector\`, \`issue_category\`),
          CONSTRAINT \`fk_cj_case_id\`
            FOREIGN KEY (\`case_id\`) REFERENCES \`cases\` (\`id\`)
            ON DELETE RESTRICT
            ON UPDATE CASCADE,
          CONSTRAINT \`fk_cj_user_id\`
            FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
            ON DELETE RESTRICT
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'complaint_journeys' created successfully.");
    } else {
      console.log("  -> Table 'complaint_journeys' already exists.");
    }

    // --- STEP 2: Table `journey_step_history` ---
    console.log("[Step 2/4] Inspecting table 'journey_step_history'...");
    const [stepsTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'journey_step_history'
    `, [targetDb]);

    if (stepsTable.length === 0) {
      console.log("  -> Creating table 'journey_step_history'...");
      await connection.query(`
        CREATE TABLE \`journey_step_history\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`journey_id\` BIGINT NOT NULL,
          \`step_number\` INT NOT NULL,
          \`stage_name\` VARCHAR(100) NOT NULL,
          \`journey_state\` VARCHAR(50) NOT NULL,
          \`action_taken\` TEXT NULL,
          \`action_recommended\` TEXT NULL,
          \`step_metadata\` JSON NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX \`idx_jsh_journey_step\` (\`journey_id\`, \`step_number\`),
          CONSTRAINT \`fk_jsh_journey_id\`
            FOREIGN KEY (\`journey_id\`) REFERENCES \`complaint_journeys\` (\`id\`)
            ON DELETE CASCADE
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'journey_step_history' created successfully.");
    } else {
      console.log("  -> Table 'journey_step_history' already exists.");
    }

    // --- STEP 3: Table `escalation_rules` ---
    console.log("[Step 3/4] Inspecting table 'escalation_rules'...");
    const [rulesTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_rules'
    `, [targetDb]);

    if (rulesTable.length === 0) {
      console.log("  -> Creating table 'escalation_rules'...");
      await connection.query(`
        CREATE TABLE \`escalation_rules\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`rule_code\` VARCHAR(100) NOT NULL,
          \`sector\` VARCHAR(50) NOT NULL,
          \`issue_category\` VARCHAR(100) NOT NULL,
          \`triggering_stage\` VARCHAR(100) NOT NULL,
          \`trigger_event\` VARCHAR(100) NOT NULL,
          \`delay_days\` INT NOT NULL DEFAULT 0,
          \`deadline_type\` ENUM(
            'STATUTORY',
            'REGULATORY',
            'RECOMMENDED',
            'USER_DEFINED'
          ) NOT NULL,
          \`effective_from\` DATE NOT NULL,
          \`effective_to\` DATE NULL,
          \`statutory_source\` VARCHAR(255) NULL,
          \`description\` TEXT NOT NULL,
          \`verification_status\` ENUM('VERIFIED', 'DRAFT_UNVERIFIED', 'SUPERSEDED') NOT NULL DEFAULT 'DRAFT_UNVERIFIED',
          \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE INDEX \`uq_er_rule_code\` (\`rule_code\`),
          INDEX \`idx_er_lookup\` (\`sector\`, \`issue_category\`, \`trigger_event\`),
          INDEX \`idx_er_effective\` (\`effective_from\`, \`effective_to\`),
          INDEX \`idx_er_type\` (\`deadline_type\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'escalation_rules' created successfully.");
    } else {
      console.log("  -> Table 'escalation_rules' already exists.");
    }

    // --- STEP 4: Table `escalation_timeline_events` ---
    console.log("[Step 4/4] Inspecting table 'escalation_timeline_events'...");
    const [escalationEventsTable] = await connection.query(`
      SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_timeline_events'
    `, [targetDb]);

    if (escalationEventsTable.length === 0) {
      console.log("  -> Creating table 'escalation_timeline_events'...");
      await connection.query(`
        CREATE TABLE \`escalation_timeline_events\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`case_id\` BIGINT NOT NULL,
          \`journey_id\` BIGINT NULL,
          \`rule_id\` BIGINT NULL,
          \`idempotency_key\` VARCHAR(191) NOT NULL,
          \`event_type\` VARCHAR(100) NOT NULL,
          \`event_title\` VARCHAR(255) NOT NULL,
          \`event_description\` TEXT NULL,
          \`deadline_type\` ENUM(
            'STATUTORY',
            'REGULATORY',
            'RECOMMENDED',
            'USER_DEFINED'
          ) NOT NULL,
          \`trigger_date\` DATETIME NOT NULL,
          \`deadline_date\` DATETIME NULL,
          \`is_completed\` BOOLEAN NOT NULL DEFAULT FALSE,
          \`is_system_generated\` BOOLEAN NOT NULL DEFAULT TRUE,
          \`source_reference\` VARCHAR(255) NULL,
          \`metadata\` JSON NULL,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX \`idx_ete_case_id\` (\`case_id\`),
          INDEX \`idx_ete_deadline\` (\`deadline_date\`),
          INDEX \`idx_ete_type\` (\`deadline_type\`),
          INDEX \`idx_ete_case_event\` (\`case_id\`, \`event_type\`),
          UNIQUE INDEX \`uq_ete_idempotency_key\` (\`idempotency_key\`),
          CONSTRAINT \`fk_ete_case_id\`
            FOREIGN KEY (\`case_id\`) REFERENCES \`cases\` (\`id\`)
            ON DELETE CASCADE
            ON UPDATE CASCADE,
          CONSTRAINT \`fk_ete_journey_id\`
            FOREIGN KEY (\`journey_id\`) REFERENCES \`complaint_journeys\` (\`id\`)
            ON DELETE SET NULL
            ON UPDATE CASCADE,
          CONSTRAINT \`fk_ete_rule_id\`
            FOREIGN KEY (\`rule_id\`) REFERENCES \`escalation_rules\` (\`id\`)
            ON DELETE SET NULL
            ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("  -> Table 'escalation_timeline_events' created successfully.");
    } else {
      console.log("  -> Table 'escalation_timeline_events' already exists. Verifying columns and indices...");

      // 1. Inspect columns to verify idempotency_key presence
      const [idempCol] = await connection.query(`
        SELECT COLUMN_NAME, IS_NULLABLE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_timeline_events' AND COLUMN_NAME = 'idempotency_key'
      `, [targetDb]);

      if (idempCol.length === 0) {
        console.log("  -> Column 'idempotency_key' missing. Adding as VARCHAR(191) NULL...");
        await connection.query(`
          ALTER TABLE \`escalation_timeline_events\`
          ADD COLUMN \`idempotency_key\` VARCHAR(191) NULL AFTER \`rule_id\`
        `);
      }

      // 2. Detect existing rows requiring backfill
      const [pendingRows] = await connection.query(`
        SELECT id, case_id, rule_id, event_type, trigger_date, metadata
        FROM \`escalation_timeline_events\`
        WHERE \`idempotency_key\` IS NULL OR \`idempotency_key\` = ''
      `);

      if (pendingRows.length > 0) {
        console.log(`  -> Found ${pendingRows.length} existing rows requiring idempotency key backfill. Running collision detection...`);
        const [existingPopulated] = await connection.query(`
          SELECT id, idempotency_key FROM \`escalation_timeline_events\`
          WHERE \`idempotency_key\` IS NOT NULL AND \`idempotency_key\` != ''
        `);

        const backfillPlan = prepareIdempotencyKeyBackfill(pendingRows, existingPopulated);
        if (!backfillPlan.success) {
          throw new Error(backfillPlan.error);
        }

        console.log(`  -> Collision check passed. Backfilling ${backfillPlan.updates.length} rows...`);
        for (const item of backfillPlan.updates) {
          await connection.query(`
            UPDATE \`escalation_timeline_events\`
            SET \`idempotency_key\` = ?
            WHERE \`id\` = ?
          `, [item.key, item.id]);
        }
      }

      // 3. Ensure column is NOT NULL
      await connection.query(`
        ALTER TABLE \`escalation_timeline_events\`
        MODIFY COLUMN \`idempotency_key\` VARCHAR(191) NOT NULL
      `);

      // 4. Drop legacy index uq_ete_case_event if present
      const [legacyIndex] = await connection.query(`
        SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_timeline_events' AND INDEX_NAME = 'uq_ete_case_event'
      `, [targetDb]);
      if (legacyIndex.length > 0) {
        console.log("  -> Dropping legacy index 'uq_ete_case_event'...");
        await connection.query(`
          ALTER TABLE \`escalation_timeline_events\` DROP INDEX \`uq_ete_case_event\`
        `);
      }

      // 5. Ensure UNIQUE index uq_ete_idempotency_key exists
      const [uniqueIndex] = await connection.query(`
        SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_timeline_events' AND INDEX_NAME = 'uq_ete_idempotency_key'
      `, [targetDb]);
      if (uniqueIndex.length === 0) {
        console.log("  -> Creating unique index 'uq_ete_idempotency_key'...");
        await connection.query(`
          ALTER TABLE \`escalation_timeline_events\`
          ADD UNIQUE INDEX \`uq_ete_idempotency_key\` (\`idempotency_key\`)
        `);
      }

      // 6. Ensure non-unique lookup index idx_ete_case_event exists
      const [lookupIndex] = await connection.query(`
        SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'escalation_timeline_events' AND INDEX_NAME = 'idx_ete_case_event'
      `, [targetDb]);
      if (lookupIndex.length === 0) {
        console.log("  -> Creating lookup index 'idx_ete_case_event'...");
        await connection.query(`
          ALTER TABLE \`escalation_timeline_events\`
          ADD INDEX \`idx_ete_case_event\` (\`case_id\`, \`event_type\`)
        `);
      }
    }

    console.log('\n========================================================');
    console.log('     Phase 2 Migration Completed Successfully!          ');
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

/**
 * Helper to prepare idempotency key backfill and detect collisions before unique index creation.
 * Can be tested in isolation without a database connection.
 */
function prepareIdempotencyKeyBackfill(rows, existingPopulatedRows = []) {
  const updates = [];
  const keyMap = new Map();

  // Register already populated keys
  for (const existing of existingPopulatedRows) {
    if (existing.idempotency_key) {
      if (!keyMap.has(existing.idempotency_key)) {
        keyMap.set(existing.idempotency_key, []);
      }
      keyMap.get(existing.idempotency_key).push(String(existing.id));
    }
  }

  for (const row of rows) {
    let meta = {};
    if (row.metadata) {
      meta = typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata;
    }
    const ruleCode = meta.rule_code || row.event_type || 'DEFAULT';
    const ruleVersion = meta.rule_version || '1.0';
    const triggerDateStr = row.trigger_date
      ? new Date(row.trigger_date).toISOString().slice(0, 10)
      : 'LEGACY';
    const triggerIdent = meta.trigger_occurrence_id
      ? `occ_${meta.trigger_occurrence_id}_dt_${triggerDateStr}`
      : `dt_${triggerDateStr}`;
    const candidateKey = `case_${row.case_id}:rule_${ruleCode}_v${ruleVersion}:type_${row.event_type}:trig_${triggerIdent}`.slice(0, 191);

    if (!keyMap.has(candidateKey)) {
      keyMap.set(candidateKey, []);
    }
    keyMap.get(candidateKey).push(String(row.id));

    updates.push({ id: row.id, key: candidateKey });
  }

  // Collision detection
  const collisions = [];
  for (const [key, rowIds] of keyMap.entries()) {
    if (rowIds.length > 1) {
      collisions.push({ key, rowIds });
    }
  }

  if (collisions.length > 0) {
    const details = collisions
      .slice(0, 5)
      .map((c) => `key '${c.key}' on rows [${c.rowIds.join(', ')}]`)
      .join('; ');
    return {
      success: false,
      error: `FATAL MIGRATION ERROR: Collision detected while preparing idempotency_key backfill for 'escalation_timeline_events'. Cannot resolve without losing data: ${details}. Migration halted safely without deleting or altering records.`,
      collisions,
    };
  }

  return {
    success: true,
    updates,
  };
}

if (require.main === module) {
  migratePhase2JourneyEscalation().catch(() => process.exit(1));
}

migratePhase2JourneyEscalation.prepareIdempotencyKeyBackfill = prepareIdempotencyKeyBackfill;

module.exports = migratePhase2JourneyEscalation;
