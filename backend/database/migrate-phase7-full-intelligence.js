require('dotenv').config();
const mysql = require('mysql2/promise');

const VERIFIED_RAG_SOURCES = [
  {
    source_id: 'CPA_2019',
    title: 'Consumer Protection Act, 2019 (Act No. 35 of 2019)',
    authority: 'Department of Consumer Affairs, Government of India',
    document_type: 'STATUTE',
    official_url: 'https://consumeraffairs.gov.in/pages/consumer-protection-acts',
    sector: 'GENERAL',
    effective_date: '2020-07-20',
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 374,
  },
  {
    source_id: 'ECOMMERCE_RULES_2020',
    title: 'Consumer Protection (E-Commerce) Rules, 2020',
    authority: 'Department of Consumer Affairs, Government of India',
    document_type: 'RULES',
    official_url: 'https://consumeraffairs.gov.in/pages/consumer-protection-acts',
    sector: 'ECOMMERCE',
    effective_date: '2020-07-23',
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'CCPA_DARK_PATTERNS_2023',
    title: 'Guidelines for Prevention and Regulation of Dark Patterns, 2023',
    authority: 'Central Consumer Protection Authority (CCPA)',
    document_type: 'GUIDELINES',
    official_url: 'https://consumeraffairs.gov.in/',
    sector: 'ECOMMERCE',
    effective_date: '2023-11-30',
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'NCH_PORTAL',
    title: 'National Consumer Helpline (NCH / INGRAM) Portal & Helpline 1915',
    authority: 'Department of Consumer Affairs, Government of India',
    document_type: 'PORTAL_GUIDE',
    official_url: 'https://consumerhelpline.gov.in/',
    sector: 'GENERAL',
    effective_date: null,
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'E_JAGRITI_PORTAL',
    title: 'e-Jagriti Consumer Commission e-Filing & Case Monitoring System',
    authority: 'Department of Consumer Affairs / NCDRC',
    document_type: 'PORTAL_GUIDE',
    official_url: 'https://e-jagriti.gov.in/',
    sector: 'GENERAL',
    effective_date: null,
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'RBI_RBIOS_2026',
    title: 'Reserve Bank - Integrated Ombudsman Scheme, 2026 & RBI CMS',
    authority: 'Reserve Bank of India (RBI)',
    document_type: 'SCHEME',
    official_url: 'https://cms.rbi.org.in/',
    sector: 'BANKING',
    effective_date: '2026-07-01',
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'IRDAI_BIMA_BHAROSA',
    title: 'IRDAI Bima Bharosa & Protection of Policyholders Interests Regulations, 2024',
    authority: 'Insurance Regulatory and Development Authority of India (IRDAI)',
    document_type: 'REGULATIONS',
    official_url: 'https://bimabharosa.irdai.gov.in/',
    sector: 'INSURANCE',
    effective_date: '2024-03-20',
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'TRAI_GRIEVANCE',
    title: 'TRAI Consumer Complaint Centre & Appellate Authority Mechanism',
    authority: 'Telecom Regulatory Authority of India (TRAI)',
    document_type: 'REGULATIONS',
    official_url: 'https://trai.gov.in/consumer-info/telecom/grievance-redressal-mechanism',
    sector: 'TELECOM',
    effective_date: null,
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'FSSAI_FOOD_GRIEVANCE',
    title: 'FSSAI FoSCoS Consumer Food Safety Grievance Portal',
    authority: 'Food Safety and Standards Authority of India (FSSAI)',
    document_type: 'PORTAL_GUIDE',
    official_url: 'https://foscos.fssai.gov.in/consumergrievance/',
    sector: 'FOOD',
    effective_date: null,
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
  {
    source_id: 'CYBERCRIME_1930',
    title: 'National Cyber Crime Reporting Portal & Financial Fraud Helpline 1930',
    authority: 'Indian Cyber Crime Coordination Centre (I4C), Ministry of Home Affairs',
    document_type: 'PORTAL_GUIDE',
    official_url: 'https://www.cybercrime.gov.in/',
    sector: 'FRAUD',
    effective_date: null,
    verification_status: 'VERIFIED',
    verified_date: '2026-12-06',
    chunk_count: 1,
  },
];

/**
 * Phase 7 Migration: Refresh Sessions, Consents, AI Intelligence Runs, Contradictions,
 * Action Plans, Complaint Draft Versions, Notifications, Audit Logs & RAG Source Registry.
 * Strictly idempotent and uses signed BIGINT matching `users.id` and `cases.id`.
 */
async function migratePhase7FullIntelligence() {
  if (!process.env.DB_NAME || !process.env.DB_NAME.trim()) {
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
    console.log(`[Migration Phase 7] Connected to '${targetDb}'.`);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS refresh_sessions (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        user_agent VARCHAR(255) NULL,
        ip_address VARCHAR(64) NULL,
        expires_at DATETIME NOT NULL,
        revoked_at DATETIME NULL,
        replaced_by_hash CHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_rs_user (user_id),
        INDEX idx_rs_expires (expires_at),
        CONSTRAINT fk_rs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS user_consents (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        consent_type VARCHAR(64) NOT NULL,
        policy_version VARCHAR(32) NOT NULL DEFAULT '1.0',
        accepted BOOLEAN NOT NULL DEFAULT TRUE,
        ip_address VARCHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_uc_user (user_id),
        CONSTRAINT fk_uc_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS ai_analysis_runs (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        case_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        analysis_reference VARCHAR(64) NOT NULL UNIQUE,
        run_type VARCHAR(48) NOT NULL DEFAULT 'CASE_INTELLIGENCE',
        ai_mode VARCHAR(64) NOT NULL,
        model_name VARCHAR(64) NULL,
        input_snapshot JSON NULL,
        output_payload JSON NOT NULL,
        citations_json JSON NULL,
        warnings_json JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_aar_case_created (case_id, created_at DESC),
        INDEX idx_aar_user (user_id),
        CONSTRAINT fk_aar_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
        CONSTRAINT fk_aar_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS evidence_contradictions (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        case_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        contradiction_type VARCHAR(64) NOT NULL,
        severity VARCHAR(32) NOT NULL DEFAULT 'MEDIUM',
        title VARCHAR(255) NOT NULL,
        explanation TEXT NOT NULL,
        source_a JSON NULL,
        source_b JSON NULL,
        verification_status ENUM('UNVERIFIED','CONFIRMED_BY_USER','DISMISSED') NOT NULL DEFAULT 'UNVERIFIED',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_ec_case (case_id),
        CONSTRAINT fk_ec_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
        CONSTRAINT fk_ec_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS case_action_plans (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        case_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        plan_reference VARCHAR(64) NOT NULL UNIQUE,
        plan_data JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_cap_case_created (case_id, created_at DESC),
        CONSTRAINT fk_cap_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
        CONSTRAINT fk_cap_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS complaint_draft_versions (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        case_id BIGINT NOT NULL,
        user_id BIGINT NOT NULL,
        version_number INT NOT NULL DEFAULT 1,
        draft_format VARCHAR(64) NOT NULL DEFAULT 'CONSUMER_COMMISSION',
        draft_payload JSON NOT NULL,
        user_confirmed_facts BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_cdv_case_ver (case_id, version_number DESC),
        CONSTRAINT fk_cdv_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE,
        CONSTRAINT fk_cdv_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        case_id BIGINT NULL,
        notification_type VARCHAR(64) NOT NULL DEFAULT 'SYSTEM',
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        is_read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_un_user_read (user_id, is_read, created_at DESC),
        CONSTRAINT fk_un_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_un_case_id FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NULL,
        action VARCHAR(64) NOT NULL,
        resource_type VARCHAR(64) NOT NULL,
        resource_id VARCHAR(64) NULL,
        metadata JSON NULL,
        ip_address VARCHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_al_user_created (user_id, created_at DESC),
        INDEX idx_al_action (action)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS rag_sources (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        source_id VARCHAR(64) NOT NULL UNIQUE,
        title VARCHAR(255) NOT NULL,
        authority VARCHAR(255) NOT NULL,
        document_type VARCHAR(64) NOT NULL,
        official_url VARCHAR(500) NOT NULL,
        sector VARCHAR(64) NOT NULL DEFAULT 'GENERAL',
        effective_date DATE NULL,
        verification_status VARCHAR(32) NOT NULL DEFAULT 'VERIFIED',
        verified_date DATE NULL,
        chunk_count INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_rs_sector (sector)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    for (const src of VERIFIED_RAG_SOURCES) {
      await connection.query(
        `INSERT INTO rag_sources (source_id, title, authority, document_type, official_url, sector, effective_date, verification_status, verified_date, chunk_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           authority = VALUES(authority),
           official_url = VALUES(official_url),
           verified_date = VALUES(verified_date),
           chunk_count = VALUES(chunk_count)`,
        [
          src.source_id,
          src.title,
          src.authority,
          src.document_type,
          src.official_url,
          src.sector,
          src.effective_date,
          src.verification_status,
          src.verified_date,
          src.chunk_count,
        ]
      );
    }

    console.log('[Migration Phase 7] 9 Phase 7 tables & 10 verified RAG sources synced successfully.');
    return { success: true };
  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  migratePhase7FullIntelligence()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration Phase 7 Error]:', err.message);
      process.exit(1);
    });
}

module.exports = migratePhase7FullIntelligence;
