require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 5 Database Migration: Frontend Workspace Compatibility & Tasks
 *
 * Adds:
 * 1. `cases.extended_metadata` (JSON NULL) — stores frontend case workspace metadata
 *    (product_name, order_number, purchase_date, incident_date, requested_remedy,
 *     sector_code, ui_category, complaint_draft, tracking, loss_items, evidence_notes, ai_analysis)
 * 2. `case_documents` AI extraction columns (`extraction_status`, `extracted_text`, `extracted_entities`)
 * 3. `case_tasks` table for consumer follow-up tasks across cases
 *
 * Strictly idempotent and non-destructive.
 */
async function migratePhase5FrontendCompat() {
  if (!process.env.DB_NAME || process.env.DB_NAME.trim().length === 0) {
    throw new Error('FATAL CONFIGURATION ERROR: DB_NAME environment variable is required.');
  }

  const targetDb = process.env.DB_NAME.trim();
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD,
    database: targetDb,
  });

  try {
    console.log(`[Migration Phase 5] Connected to '${targetDb}'.`);

    // 1. cases.extended_metadata
    const [caseCols] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cases' AND COLUMN_NAME = 'extended_metadata'`,
      [targetDb]
    );
    if (caseCols.length === 0) {
      await connection.query('ALTER TABLE `cases` ADD COLUMN `extended_metadata` JSON NULL AFTER `status`');
      console.log('  -> Added cases.extended_metadata (JSON)');
    }

    // 2. case_documents extraction columns
    const [docCols] = await connection.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_documents'`,
      [targetDb]
    );
    const docColSet = new Set(docCols.map((c) => c.COLUMN_NAME));
    if (!docColSet.has('extraction_status')) {
      await connection.query("ALTER TABLE `case_documents` ADD COLUMN `extraction_status` VARCHAR(64) NOT NULL DEFAULT 'PENDING' AFTER `description`");
      console.log('  -> Added case_documents.extraction_status');
    }
    if (!docColSet.has('extracted_text')) {
      await connection.query('ALTER TABLE `case_documents` ADD COLUMN `extracted_text` MEDIUMTEXT NULL AFTER `extraction_status`');
      console.log('  -> Added case_documents.extracted_text');
    }
    if (!docColSet.has('extracted_entities')) {
      await connection.query('ALTER TABLE `case_documents` ADD COLUMN `extracted_entities` JSON NULL AFTER `extracted_text`');
      console.log('  -> Added case_documents.extracted_entities');
    }

    // 3. case_tasks table
    const [tasksTable] = await connection.query(
      `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_tasks'`,
      [targetDb]
    );
    if (tasksTable.length === 0) {
      await connection.query(`
        CREATE TABLE \`case_tasks\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`case_id\` BIGINT NOT NULL,
          \`user_id\` BIGINT NOT NULL,
          \`title\` VARCHAR(255) NOT NULL,
          \`due_date\` DATE NULL,
          \`notes\` TEXT NULL,
          \`completed\` BOOLEAN NOT NULL DEFAULT FALSE,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX \`idx_case_tasks_case\` (\`case_id\`),
          INDEX \`idx_case_tasks_user\` (\`user_id\`),
          CONSTRAINT \`fk_case_tasks_case_id\` FOREIGN KEY (\`case_id\`) REFERENCES \`cases\` (\`id\`) ON DELETE CASCADE,
          CONSTRAINT \`fk_case_tasks_user_id\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log('  -> Created case_tasks table');
    }

    console.log('[Migration Phase 5] Completed successfully.');
    return { success: true };
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  migratePhase5FrontendCompat().catch((err) => {
    console.error('[Migration Phase 5 Error]:', err.message);
    process.exit(1);
  });
}

module.exports = migratePhase5FrontendCompat;
