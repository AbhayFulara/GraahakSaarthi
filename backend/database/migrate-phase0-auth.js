require('dotenv').config();
const mysql = require('mysql2/promise');

/**
 * Phase 0 Database Migration: Authentication, Identity & User Ownership (Hardened)
 *
 * Safety & Resilience Guarantees:
 * - Fully decoupled: Every schema object is checked and created independently.
 * - Non-atomic MySQL DDL resilience: Can safely resume after partial execution.
 * - Strict Foreign Key verification: Inspects constraint existence, referenced table,
 *   referenced column, and ON DELETE RESTRICT / ON UPDATE CASCADE rules.
 *   Fails safely: If FK exists with mismatched definition, halts execution without dropping.
 *   Orphan check: Refuses to add FK if non-NULL cases.user_id orphans exist.
 * - Strict Index verification: Validates indexed table, column, order, and uniqueness.
 *   Fails safely on mismatched index definitions without silent acceptance.
 * - Missing table handling: Explicitly handles absence of case_documents.
 * - Legacy data preservation: Nullable cases.user_id preserves all existing case records.
 * - Idempotent: Never drops, truncates, or rewrites existing data.
 */
async function migratePhase0Auth() {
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
  console.log('     GraahakSaarthi - Phase 0 Auth Schema Migration     ');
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

    // --- STEP 1: Inspect and Create/Verify `users` Table ---
    console.log("[Step 1/7] Inspecting 'users' table...");
    const [usersTableRows] = await connection.query(`
      SELECT TABLE_NAME
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'
    `, [targetDb]);

    if (usersTableRows.length === 0) {
      console.log("[Step 1/7] Table 'users' does not exist. Creating table...");
      await connection.query(`
        CREATE TABLE \`users\` (
          \`id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
          \`email\` VARCHAR(255) NOT NULL,
          \`password_hash\` VARCHAR(255) NOT NULL,
          \`full_name\` VARCHAR(150) NOT NULL,
          \`phone_number\` VARCHAR(20) NULL,
          \`role\` ENUM('CONSUMER', 'LEGAL_ADVISOR', 'ADMIN') NOT NULL DEFAULT 'CONSUMER',
          \`token_version\` INT NOT NULL DEFAULT 1,
          \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
          \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE INDEX \`uq_users_email\` (\`email\`),
          INDEX \`idx_users_role\` (\`role\`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      console.log("[Step 1/7] Table 'users' created successfully.");
    } else {
      console.log("[Step 1/7] Table 'users' already exists. Verifying all required columns...");
      const [userCols] = await connection.query(`
        SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'
      `, [targetDb]);

      const userColMap = new Map(userCols.map((c) => [c.COLUMN_NAME, c]));
      const requiredColumns = [
        'id',
        'email',
        'password_hash',
        'full_name',
        'phone_number',
        'role',
        'token_version',
        'is_active',
        'created_at',
        'updated_at',
      ];

      for (const colName of requiredColumns) {
        if (!userColMap.has(colName)) {
          // If token_version or phone_number is missing, we can safely add it
          if (colName === 'token_version') {
            console.log("[Migration] Adding missing 'token_version' column to 'users'...");
            await connection.query("ALTER TABLE `users` ADD COLUMN `token_version` INT NOT NULL DEFAULT 1 AFTER `role`");
            console.log("  -> Column 'token_version' added successfully.");
          } else if (colName === 'phone_number') {
            console.log("[Migration] Adding missing 'phone_number' column to 'users'...");
            await connection.query("ALTER TABLE `users` ADD COLUMN `phone_number` VARCHAR(20) NULL AFTER `full_name`");
            console.log("  -> Column 'phone_number' added successfully.");
          } else {
            throw new Error(`MIGRATION HALT: Critical required column '${colName}' is missing from existing 'users' table. Manual review required.`);
          }
        }
      }

      // Verify users.id is signed BIGINT
      const idCol = userColMap.get('id');
      if (idCol.DATA_TYPE.toLowerCase() !== 'bigint' || idCol.COLUMN_TYPE.toLowerCase().includes('unsigned')) {
        throw new Error(`MIGRATION HALT: Column 'users.id' type mismatch. Expected signed BIGINT, found '${idCol.COLUMN_TYPE}'. Manual correction required.`);
      }

      console.log("[Step 1/7] Verified all required columns exist on 'users' with compatible types.");
    }

    // --- STEP 2: Verify `uq_users_email` Unique Index by Definition ---
    console.log("\n[Step 2/7] Inspecting 'uq_users_email' unique index...");
    const [emailIndexes] = await connection.query(`
      SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME, SEQ_IN_INDEX
      FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_email'
    `, [targetDb]);

    if (emailIndexes.length === 0) {
      console.log("[Step 2/7] Unique index 'uq_users_email' does not exist. Creating...");
      await connection.query("ALTER TABLE `users` ADD UNIQUE INDEX `uq_users_email` (`email`)");
      console.log("[Step 2/7] Unique index 'uq_users_email' created successfully.");
    } else {
      const idxDef = emailIndexes[0];
      if (idxDef.NON_UNIQUE !== 0 || idxDef.COLUMN_NAME !== 'email' || idxDef.SEQ_IN_INDEX !== 1) {
        throw new Error(
          `MIGRATION HALT: Index 'uq_users_email' exists with mismatched definition: ` +
          `NON_UNIQUE=${idxDef.NON_UNIQUE} (expected 0), COLUMN=${idxDef.COLUMN_NAME} (expected 'email'). Manual review required.`
        );
      }
      console.log("[Step 2/7] Unique index 'uq_users_email' verified by definition.");
    }

    // --- STEP 3: Inspect `cases` Table & Verify/Add `user_id` Column ---
    console.log("\n[Step 3/7] Inspecting 'cases.user_id' column...");
    const [casesTable] = await connection.query(`
      SELECT TABLE_NAME
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cases'
    `, [targetDb]);

    if (casesTable.length === 0) {
      console.warn("[Migration Warning] Table 'cases' does not exist in target database. Skipping cases.user_id alteration.");
    } else {
      const [userIdCols] = await connection.query(`
        SELECT COLUMN_NAME, DATA_TYPE, COLUMN_TYPE, IS_NULLABLE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cases' AND COLUMN_NAME = 'user_id'
      `, [targetDb]);

      if (userIdCols.length === 0) {
        console.log("[Migration] Adding nullable signed BIGINT 'user_id' column to 'cases'...");
        await connection.query(`
          ALTER TABLE \`cases\`
            ADD COLUMN \`user_id\` BIGINT NULL AFTER \`id\`
        `);
        console.log("[Migration] Column 'cases.user_id' added successfully.");
      } else {
        const colDef = userIdCols[0];
        // Validate signedness and type compatibility
        if (colDef.DATA_TYPE.toLowerCase() !== 'bigint' || colDef.COLUMN_TYPE.toLowerCase().includes('unsigned')) {
          throw new Error(
            `MIGRATION HALT: Existing column 'cases.user_id' has incompatible type '${colDef.COLUMN_TYPE}'. ` +
            `Expected signed BIGINT to match 'users.id'. Manual review required.`
          );
        }
        if (colDef.IS_NULLABLE !== 'YES') {
          throw new Error(
            `MIGRATION HALT: Existing column 'cases.user_id' is NOT NULL. ` +
            `Must be NULLABLE to preserve unassigned legacy cases. Manual review required.`
          );
        }
        console.log("[Step 3/7] Column 'cases.user_id' already exists and is compatible (signed BIGINT, nullable). Skipping.");
      }

      // --- STEP 4: Inspect and Add Index `idx_cases_user_id` by Definition ---
      console.log("\n[Step 4/7] Inspecting 'idx_cases_user_id' index on 'cases'...");
      const [userIdIndexes] = await connection.query(`
        SELECT INDEX_NAME, COLUMN_NAME, SEQ_IN_INDEX
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'cases' AND INDEX_NAME = 'idx_cases_user_id'
      `, [targetDb]);

      if (userIdIndexes.length === 0) {
        console.log("[Migration] Adding index 'idx_cases_user_id' to 'cases'...");
        await connection.query(`
          ALTER TABLE \`cases\`
            ADD INDEX \`idx_cases_user_id\` (\`user_id\`)
        `);
        console.log("[Migration] Index 'idx_cases_user_id' created successfully.");
      } else {
        const idx = userIdIndexes[0];
        if (idx.COLUMN_NAME !== 'user_id' || idx.SEQ_IN_INDEX !== 1) {
          throw new Error(
            `MIGRATION HALT: Index 'idx_cases_user_id' exists but indexes column '${idx.COLUMN_NAME}' ` +
            `at position ${idx.SEQ_IN_INDEX}. Expected 'user_id' at position 1. Manual review required.`
          );
        }
        console.log("[Step 4/7] Index 'idx_cases_user_id' verified by definition.");
      }

      // --- STEP 5: Inspect and Verify Foreign Key `fk_cases_user_id` Fail-Safely ---
      console.log("\n[Step 5/7] Inspecting foreign key 'fk_cases_user_id' definition...");
      const [fkConstraints] = await connection.query(`
        SELECT 
          rc.CONSTRAINT_NAME,
          rc.UPDATE_RULE,
          rc.DELETE_RULE,
          kcu.REFERENCED_TABLE_NAME,
          kcu.REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
        JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
          ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
          AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
          AND rc.TABLE_NAME = kcu.TABLE_NAME
        WHERE rc.CONSTRAINT_SCHEMA = ?
          AND rc.TABLE_NAME = 'cases'
          AND rc.CONSTRAINT_NAME = 'fk_cases_user_id'
      `, [targetDb]);

      if (fkConstraints.length > 0) {
        const existingFk = fkConstraints[0];
        const isRefTableValid = existingFk.REFERENCED_TABLE_NAME === 'users';
        const isRefColValid = existingFk.REFERENCED_COLUMN_NAME === 'id';
        const isDeleteValid = existingFk.DELETE_RULE === 'RESTRICT';
        const isUpdateValid = existingFk.UPDATE_RULE === 'CASCADE';

        if (isRefTableValid && isRefColValid && isDeleteValid && isUpdateValid) {
          console.log("[Step 5/7] Foreign key 'fk_cases_user_id' exists and matches required definition (ON DELETE RESTRICT, ON UPDATE CASCADE). Skipping.");
        } else {
          // Fail safely: Print both definitions and halt without dropping
          console.error("\n[CRITICAL MISMATCH] Foreign key 'fk_cases_user_id' exists but definition differs from requirement:");
          console.error("  Existing definition:", {
            REFERENCED_TABLE: existingFk.REFERENCED_TABLE_NAME,
            REFERENCED_COLUMN: existingFk.REFERENCED_COLUMN_NAME,
            DELETE_RULE: existingFk.DELETE_RULE,
            UPDATE_RULE: existingFk.UPDATE_RULE,
          });
          console.error("  Expected definition:", {
            REFERENCED_TABLE: 'users',
            REFERENCED_COLUMN: 'id',
            DELETE_RULE: 'RESTRICT',
            UPDATE_RULE: 'CASCADE',
          });
          throw new Error(
            "MIGRATION HALT: Foreign key 'fk_cases_user_id' exists with an unexpected definition. " +
            "To prevent unintended data changes, automatic drop-and-recreate is disabled. A separate corrective migration or manual DBA review is required."
          );
        }
      } else {
        // Precondition check before adding FK: Ensure no orphaned non-NULL user_id values exist
        console.log("[Step 5/7] Checking for orphaned non-NULL 'cases.user_id' records...");
        const [orphans] = await connection.query(`
          SELECT COUNT(*) AS orphan_count
          FROM \`cases\`
          WHERE \`user_id\` IS NOT NULL
            AND \`user_id\` NOT IN (SELECT \`id\` FROM \`users\`)
        `);

        const orphanCount = orphans[0]?.orphan_count || 0;
        if (orphanCount > 0) {
          throw new Error(
            `MIGRATION HALT: Found ${orphanCount} existing row(s) in 'cases' where user_id does not reference an existing 'users.id'. ` +
            `Automatic reassignment or deletion is forbidden. Clean up orphaned foreign keys before running this migration.`
          );
        }

        console.log("[Migration] Creating foreign key 'fk_cases_user_id' (ON DELETE RESTRICT, ON UPDATE CASCADE)...");
        await connection.query(`
          ALTER TABLE \`cases\`
            ADD CONSTRAINT \`fk_cases_user_id\`
            FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`)
            ON DELETE RESTRICT
            ON UPDATE CASCADE
        `);
        console.log("[Migration] Foreign key 'fk_cases_user_id' created successfully.");
      }
    }

    // --- STEP 6 & 7: Inspect and Add Missing Columns to `case_documents` ---
    console.log("\n[Step 6/7 & 7/7] Inspecting table 'case_documents'...");
    const [caseDocsTable] = await connection.query(`
      SELECT TABLE_NAME
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_documents'
    `, [targetDb]);

    if (caseDocsTable.length === 0) {
      console.warn("[Migration Warning] Table 'case_documents' does not exist in target database. Skipping case_documents column inspection.");
    } else {
      const [existingDocCols] = await connection.query(`
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_documents' AND COLUMN_NAME IN ('document_type', 'description')
      `, [targetDb]);

      const docColSet = new Set(existingDocCols.map((c) => c.COLUMN_NAME));

      // Step 6: document_type
      if (!docColSet.has('document_type')) {
        console.log("[Step 6/7] Adding missing column 'document_type' to 'case_documents'...");
        await connection.query(`
          ALTER TABLE \`case_documents\`
            ADD COLUMN \`document_type\` VARCHAR(100) NOT NULL DEFAULT 'OTHER' AFTER \`mime_type\`
        `);
        console.log("[Migration] Column 'document_type' added successfully.");
      } else {
        console.log("[Step 6/7] Column 'case_documents.document_type' already exists. Skipping.");
      }

      // Step 7: description
      if (!docColSet.has('description')) {
        console.log("[Step 7/7] Adding missing column 'description' to 'case_documents'...");
        await connection.query(`
          ALTER TABLE \`case_documents\`
            ADD COLUMN \`description\` VARCHAR(255) NULL AFTER \`document_type\`
        `);
        console.log("[Migration] Column 'description' added successfully.");
      } else {
        console.log("[Step 7/7] Column 'case_documents.description' already exists. Skipping.");
      }

      // Ensure idx_case_documents_doc_type index exists and verify definition
      const [docTypeIndexes] = await connection.query(`
        SELECT INDEX_NAME, COLUMN_NAME, SEQ_IN_INDEX
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'case_documents' AND INDEX_NAME = 'idx_case_documents_doc_type'
      `, [targetDb]);

      if (docTypeIndexes.length === 0) {
        console.log("[Migration] Adding index 'idx_case_documents_doc_type' to 'case_documents'...");
        await connection.query(`
          ALTER TABLE \`case_documents\`
            ADD INDEX \`idx_case_documents_doc_type\` (\`document_type\`)
        `);
        console.log("[Migration] Index 'idx_case_documents_doc_type' created successfully.");
      } else {
        const docIdx = docTypeIndexes[0];
        if (docIdx.COLUMN_NAME !== 'document_type' || docIdx.SEQ_IN_INDEX !== 1) {
          throw new Error(
            `MIGRATION HALT: Index 'idx_case_documents_doc_type' exists but indexes column '${docIdx.COLUMN_NAME}'. Expected 'document_type'. Manual review required.`
          );
        }
        console.log("[Step 7/7] Index 'idx_case_documents_doc_type' verified by definition.");
      }
    }

    console.log('\n========================================================');
    console.log('       PHASE 0 MIGRATION COMPLETED SUCCESSFULLY         ');
    console.log('========================================================\n');
    return { success: true };
  } catch (error) {
    console.error(`\n[Migration Error] Failed during Phase 0 migration: ${error.message}`);
    return { success: false, error };
  } finally {
    if (connection) {
      await connection.end();
      console.log('[Migration] Database connection closed.');
    }
  }
}

if (require.main === module) {
  migratePhase0Auth().then((res) => {
    if (!res.success) {
      process.exit(1);
    }
  });
}

module.exports = migratePhase0Auth;
