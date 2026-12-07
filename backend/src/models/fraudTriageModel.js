const pool = require('../config/db');

/**
 * Model for Scam / Fraud Triage Records.
 *
 * Guarantees:
 * - Scoped strictly to authenticated user_id.
 * - String BIGINT preservation.
 * - Parameterized SQL queries only.
 * - Supports updating triage state (e.g. adding bank reference, marking bank contacted).
 */
class FraudTriageModel {
  /**
   * Save a newly evaluated fraud triage record.
   */
  static async createTriageRecord({
    triage_reference,
    user_id,
    case_id = null,
    incident_category,
    severity,
    urgency,
    status = 'ACTIVE',
    intake_data,
    triage_result,
  }) {
    const sql = `
      INSERT INTO fraud_triage_records (
        triage_reference,
        user_id,
        case_id,
        incident_category,
        severity,
        urgency,
        status,
        intake_data,
        triage_result
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(sql, [
      triage_reference,
      String(user_id),
      case_id ? String(case_id) : null,
      incident_category,
      severity,
      urgency,
      status,
      JSON.stringify(intake_data),
      JSON.stringify(triage_result),
    ]);

    return {
      id: String(result.insertId),
      triage_reference,
      user_id: String(user_id),
      case_id: case_id ? String(case_id) : null,
      incident_category,
      severity,
      urgency,
      status,
      intake_data,
      triage_result,
    };
  }

  /**
   * Find triage record by numeric ID or unique triage_reference with user ownership check.
   */
  static async findByIdAndUserId(idOrRef, userId) {
    const sql = `
      SELECT id, triage_reference, user_id, case_id, incident_category, severity, urgency, status, intake_data, triage_result, created_at, updated_at
      FROM fraud_triage_records
      WHERE (id = ? OR triage_reference = ?) AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await pool.query(sql, [String(idOrRef), String(idOrRef), String(userId)]);
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      id: String(row.id),
      triage_reference: row.triage_reference,
      user_id: String(row.user_id),
      case_id: row.case_id ? String(row.case_id) : null,
      incident_category: row.incident_category,
      severity: row.severity,
      urgency: row.urgency,
      status: row.status,
      intake_data: typeof row.intake_data === 'string' ? JSON.parse(row.intake_data) : row.intake_data,
      triage_result: typeof row.triage_result === 'string' ? JSON.parse(row.triage_result) : row.triage_result,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  /**
   * Find all triage records for a specific case owned by user.
   */
  static async findByCaseIdAndUserId(caseId, userId) {
    const sql = `
      SELECT id, triage_reference, user_id, case_id, incident_category, severity, urgency, status, intake_data, triage_result, created_at, updated_at
      FROM fraud_triage_records
      WHERE case_id = ? AND user_id = ?
      ORDER BY created_at DESC
    `;
    const [rows] = await pool.query(sql, [String(caseId), String(userId)]);
    return rows.map((row) => ({
      id: String(row.id),
      triage_reference: row.triage_reference,
      user_id: String(row.user_id),
      case_id: row.case_id ? String(row.case_id) : null,
      incident_category: row.incident_category,
      severity: row.severity,
      urgency: row.urgency,
      status: row.status,
      intake_data: typeof row.intake_data === 'string' ? JSON.parse(row.intake_data) : row.intake_data,
      triage_result: typeof row.triage_result === 'string' ? JSON.parse(row.triage_result) : row.triage_result,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  }

  /**
   * Update a triage record (e.g. bank contacted update, status change).
   */
  static async updateTriageRecord(id, userId, { intake_data, triage_result, status }) {
    const fields = [];
    const values = [];

    if (intake_data !== undefined) {
      fields.push('intake_data = ?');
      values.push(JSON.stringify(intake_data));
    }
    if (triage_result !== undefined) {
      fields.push('triage_result = ?');
      values.push(JSON.stringify(triage_result));
    }
    if (status !== undefined) {
      fields.push('status = ?');
      values.push(status);
    }

    if (fields.length === 0) return null;

    values.push(String(id), String(userId));
    const sql = `
      UPDATE fraud_triage_records
      SET ${fields.join(', ')}
      WHERE id = ? AND user_id = ?
    `;

    await pool.query(sql, values);
    return this.findByIdAndUserId(id, userId);
  }
}

module.exports = FraudTriageModel;
