const crypto = require('crypto');
const pool = require('../config/db');

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

class SessionModel {
  static async createRefreshSession({ userId, userAgent = null, ipAddress = null, ttlDays = 7 }) {
    const rawToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_sessions (user_id, token_hash, user_agent, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, tokenHash, userAgent ? String(userAgent).slice(0, 250) : null, ipAddress || null, expiresAt]
    );

    return { refreshToken: rawToken, expiresAt };
  }

  static async rotateRefreshSession({ rawToken, userAgent = null, ipAddress = null, ttlDays = 7 }) {
    const oldHash = hashToken(rawToken);
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query(
        `SELECT id, user_id, expires_at, revoked_at
         FROM refresh_sessions
         WHERE token_hash = ?
         LIMIT 1`,
        [oldHash]
      );

      if (!rows.length) {
        await connection.rollback();
        return null;
      }

      const existing = rows[0];
      if (existing.revoked_at || new Date(existing.expires_at).getTime() <= Date.now()) {
        // Possible replay of revoked/expired token: revoke all active sessions for safety
        await connection.query(
          'UPDATE refresh_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL',
          [existing.user_id]
        );
        await connection.commit();
        return { compromised: true, userId: String(existing.user_id) };
      }

      const nextRawToken = crypto.randomBytes(48).toString('hex');
      const nextHash = hashToken(nextRawToken);
      const nextExpiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

      await connection.query(
        `UPDATE refresh_sessions
         SET revoked_at = NOW(), replaced_by_hash = ?
         WHERE id = ?`,
        [nextHash, existing.id]
      );

      await connection.query(
        `INSERT INTO refresh_sessions (user_id, token_hash, user_agent, ip_address, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
        [existing.user_id, nextHash, userAgent ? String(userAgent).slice(0, 250) : null, ipAddress || null, nextExpiresAt]
      );

      await connection.commit();
      return {
        compromised: false,
        userId: String(existing.user_id),
        refreshToken: nextRawToken,
        expiresAt: nextExpiresAt,
      };
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }

  static async revokeRefreshToken(rawToken) {
    if (!rawToken) return false;
    const [result] = await pool.query(
      'UPDATE refresh_sessions SET revoked_at = NOW() WHERE token_hash = ? AND revoked_at IS NULL',
      [hashToken(rawToken)]
    );
    return result.affectedRows > 0;
  }

  static async listActiveSessions(userId) {
    const [rows] = await pool.query(
      `SELECT id, user_agent, ip_address, expires_at, created_at
       FROM refresh_sessions
       WHERE user_id = ? AND revoked_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [userId]
    );
    return rows.map((r) => ({ ...r, id: String(r.id) }));
  }

  static async recordConsent({ userId, consentType = 'PRIVACY_AND_AI_TERMS', policyVersion = '1.0', accepted = true, ipAddress = null }) {
    await pool.query(
      `INSERT INTO user_consents (user_id, consent_type, policy_version, accepted, ip_address)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, consentType, policyVersion, Boolean(accepted), ipAddress || null]
    );
  }

  static async recordAudit({ userId = null, action, resourceType, resourceId = null, metadata = null, ipAddress = null }) {
    try {
      await pool.query(
        `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, metadata, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          userId || null,
          action,
          resourceType,
          resourceId ? String(resourceId) : null,
          metadata ? JSON.stringify(metadata) : null,
          ipAddress || null,
        ]
      );
    } catch {
      // Non-fatal in mocked environments
    }
  }

  static async updateProfile(userId, { full_name, phone_number = null }) {
    await pool.query(
      `UPDATE users SET full_name = ?, phone_number = ? WHERE id = ?`,
      [String(full_name).trim(), phone_number ? String(phone_number).trim() : null, userId]
    );
  }

  static async updatePasswordHash(userId, newHash) {
    await pool.query(
      `UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?`,
      [newHash, userId]
    );
    await pool.query(
      'UPDATE refresh_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL',
      [userId]
    );
  }

  static async exportUserData(userId) {
    const [userRows] = await pool.query(
      'SELECT id, email, full_name, phone_number, role, created_at, updated_at FROM users WHERE id = ?',
      [userId]
    );
    const [cases] = await pool.query('SELECT * FROM cases WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    const [tasks] = await pool.query('SELECT * FROM case_tasks WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    const [triages] = await pool.query('SELECT * FROM fraud_triage_records WHERE user_id = ? ORDER BY created_at DESC', [userId]);
    const [consents] = await pool.query('SELECT consent_type, policy_version, accepted, created_at FROM user_consents WHERE user_id = ?', [userId]);

    const caseIds = cases.map((c) => c.id);
    let documents = [];
    let lossCalculations = [];
    let actionPlans = [];
    if (caseIds.length > 0) {
      const [docs] = await pool.query(
        'SELECT id, case_id, original_filename, mime_type, document_type, description, extraction_status, extracted_entities, file_size, created_at FROM case_documents WHERE case_id IN (?)',
        [caseIds]
      );
      const [losses] = await pool.query('SELECT * FROM case_loss_calculations WHERE case_id IN (?)', [caseIds]);
      const [plans] = await pool.query('SELECT * FROM case_action_plans WHERE case_id IN (?)', [caseIds]);
      documents = docs;
      lossCalculations = losses;
      actionPlans = plans;
    }

    return {
      exported_at: new Date().toISOString(),
      user: userRows[0] || null,
      consents,
      cases,
      documents,
      loss_calculations: lossCalculations,
      action_plans: actionPlans,
      tasks,
      fraud_triage_records: triages,
    };
  }

  static async deleteUserAccount(userId) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query('DELETE FROM fraud_triage_records WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM case_preparation_packages WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM case_tasks WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM user_notifications WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM refresh_sessions WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM user_consents WHERE user_id = ?', [userId]);
      await connection.query('DELETE FROM cases WHERE user_id = ?', [userId]);
      const [res] = await connection.query('DELETE FROM users WHERE id = ?', [userId]);
      await connection.commit();
      return res.affectedRows > 0;
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }
}

module.exports = SessionModel;
