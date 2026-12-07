const crypto = require('crypto');
const pool = require('../config/db');

function parseJsonSafe(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

class IntelligenceModel {
  static async saveAiRun({
    caseId,
    userId,
    runType = 'CASE_INTELLIGENCE',
    aiMode,
    modelName = null,
    inputSnapshot = null,
    outputPayload,
    citations = [],
    warnings = [],
  }) {
    const ref = outputPayload?.analysis_id || `ANL-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    await pool.query(
      `INSERT INTO ai_analysis_runs
         (case_id, user_id, analysis_reference, run_type, ai_mode, model_name, input_snapshot, output_payload, citations_json, warnings_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         output_payload = VALUES(output_payload),
         citations_json = VALUES(citations_json)`,
      [
        caseId,
        userId,
        ref,
        runType,
        aiMode || 'LOCAL_HYBRID_RAG',
        modelName,
        inputSnapshot ? JSON.stringify(inputSnapshot) : null,
        JSON.stringify(outputPayload || {}),
        JSON.stringify(citations || []),
        JSON.stringify(warnings || []),
      ]
    );
    return ref;
  }

  static async listAiRunsForCase(caseId, userId) {
    const [rows] = await pool.query(
      `SELECT id, analysis_reference, run_type, ai_mode, model_name, output_payload, citations_json, warnings_json, created_at
       FROM ai_analysis_runs
       WHERE case_id = ? AND user_id = ?
       ORDER BY created_at DESC LIMIT 10`,
      [caseId, userId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      analysis_reference: r.analysis_reference,
      run_type: r.run_type,
      ai_mode: r.ai_mode,
      model_name: r.model_name,
      output_payload: parseJsonSafe(r.output_payload, {}),
      citations: parseJsonSafe(r.citations_json, []),
      warnings: parseJsonSafe(r.warnings_json, []),
      created_at: r.created_at,
    }));
  }

  static async replaceContradictionsForCase(caseId, userId, items = []) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.query(
        "DELETE FROM evidence_contradictions WHERE case_id = ? AND user_id = ? AND verification_status = 'UNVERIFIED'",
        [caseId, userId]
      );
      for (const item of items) {
        await connection.query(
          `INSERT INTO evidence_contradictions
             (case_id, user_id, contradiction_type, severity, title, explanation, source_a, source_b, verification_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED')`,
          [
            caseId,
            userId,
            item.contradiction_type || 'GENERAL_DISCREPANCY',
            item.severity || 'MEDIUM',
            item.title || 'Possible discrepancy',
            item.explanation || '',
            item.source_a ? JSON.stringify(item.source_a) : null,
            item.source_b ? JSON.stringify(item.source_b) : null,
          ]
        );
      }
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
    return this.listContradictionsForCase(caseId, userId);
  }

  static async listContradictionsForCase(caseId, userId) {
    const [rows] = await pool.query(
      `SELECT * FROM evidence_contradictions
       WHERE case_id = ? AND user_id = ?
       ORDER BY created_at DESC`,
      [caseId, userId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      case_id: String(r.case_id),
      contradiction_type: r.contradiction_type,
      severity: r.severity,
      title: r.title,
      explanation: r.explanation,
      source_a: parseJsonSafe(r.source_a, null),
      source_b: parseJsonSafe(r.source_b, null),
      verification_status: r.verification_status,
      created_at: r.created_at,
    }));
  }

  static async updateContradictionStatus(contradictionId, caseId, userId, status) {
    const [res] = await pool.query(
      `UPDATE evidence_contradictions
       SET verification_status = ?
       WHERE id = ? AND case_id = ? AND user_id = ?`,
      [status, contradictionId, caseId, userId]
    );
    return res.affectedRows > 0;
  }

  static async saveActionPlan(caseId, userId, planData) {
    const ref = `PLAN-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    await pool.query(
      `INSERT INTO case_action_plans (case_id, user_id, plan_reference, plan_data)
       VALUES (?, ?, ?, ?)`,
      [caseId, userId, ref, JSON.stringify(planData)]
    );
    return { plan_reference: ref, ...planData };
  }

  static async getLatestActionPlan(caseId, userId) {
    const [rows] = await pool.query(
      `SELECT id, plan_reference, plan_data, created_at, updated_at
       FROM case_action_plans
       WHERE case_id = ? AND user_id = ?
       ORDER BY created_at DESC LIMIT 1`,
      [caseId, userId]
    );
    if (!rows.length) return null;
    return {
      id: String(rows[0].id),
      plan_reference: rows[0].plan_reference,
      ...parseJsonSafe(rows[0].plan_data, {}),
      created_at: rows[0].created_at,
    };
  }

  static async saveDraftVersion({ caseId, userId, draftFormat = 'CONSUMER_COMMISSION', draftPayload, userConfirmedFacts = false }) {
    const [verRows] = await pool.query(
      'SELECT COALESCE(MAX(version_number), 0) AS max_ver FROM complaint_draft_versions WHERE case_id = ?',
      [caseId]
    );
    const nextVer = Number(verRows[0].max_ver || 0) + 1;
    const [res] = await pool.query(
      `INSERT INTO complaint_draft_versions (case_id, user_id, version_number, draft_format, draft_payload, user_confirmed_facts)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [caseId, userId, nextVer, draftFormat, JSON.stringify(draftPayload || {}), Boolean(userConfirmedFacts)]
    );
    return { id: String(res.insertId), version_number: nextVer, draft_format: draftFormat, created_at: new Date().toISOString() };
  }

  static async listDraftVersions(caseId, userId) {
    const [rows] = await pool.query(
      `SELECT id, version_number, draft_format, draft_payload, user_confirmed_facts, created_at
       FROM complaint_draft_versions
       WHERE case_id = ? AND user_id = ?
       ORDER BY version_number DESC LIMIT 15`,
      [caseId, userId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      version_number: r.version_number,
      draft_format: r.draft_format,
      draft_payload: parseJsonSafe(r.draft_payload, {}),
      user_confirmed_facts: Boolean(r.user_confirmed_facts),
      created_at: r.created_at,
    }));
  }

  static async createNotification({ userId, caseId = null, type = 'SYSTEM', title, message }) {
    await pool.query(
      `INSERT INTO user_notifications (user_id, case_id, notification_type, title, message)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, caseId || null, type, title, message]
    );
  }

  static async listNotifications(userId) {
    const [rows] = await pool.query(
      `SELECT id, case_id, notification_type, title, message, is_read, created_at
       FROM user_notifications
       WHERE user_id = ?
       ORDER BY created_at DESC LIMIT 30`,
      [userId]
    );
    return rows.map((r) => ({
      id: String(r.id),
      case_id: r.case_id ? String(r.case_id) : null,
      notification_type: r.notification_type,
      title: r.title,
      message: r.message,
      is_read: Boolean(r.is_read),
      created_at: r.created_at,
    }));
  }

  static async markNotificationRead(notificationId, userId) {
    const [res] = await pool.query(
      'UPDATE user_notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
      [notificationId, userId]
    );
    return res.affectedRows > 0;
  }

  static async searchRagSources({ q = '', sector = '' } = {}) {
    let sql = 'SELECT * FROM rag_sources WHERE 1=1';
    const params = [];
    if (sector && sector.trim() && sector.toUpperCase() !== 'ALL') {
      sql += ' AND sector = ?';
      params.push(sector.trim().toUpperCase());
    }
    if (q && q.trim()) {
      sql += ' AND (title LIKE ? OR authority LIKE ? OR source_id LIKE ?)';
      const like = `%${q.trim()}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY id ASC';
    const [rows] = await pool.query(sql, params);
    return rows.map((r) => ({ ...r, id: String(r.id) }));
  }
}

module.exports = IntelligenceModel;
