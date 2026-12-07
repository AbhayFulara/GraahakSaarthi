const pool = require('../config/db');

/**
 * Data Access Model for Cases.
 * Uses parameterized queries to prevent SQL injection.
 * Supports optional transaction connections while preserving pool fallback.
 */
class CaseModel {
  static _parseRow(row) {
    if (!row) return null;
    let ext = row.extended_metadata;
    if (typeof ext === 'string') {
      try {
        ext = JSON.parse(ext);
      } catch {
        ext = null;
      }
    }
    return {
      ...row,
      extended_metadata: ext || null,
    };
  }

  /**
   * Create a new consumer case record.
   *
   * @param {object} caseData
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async createCase({
    title,
    issue_category,
    merchant_name,
    claimed_amount,
    user_narrative,
    status = 'PENDING',
    user_id = null,
    extended_metadata = null,
  }, connection = null) {
    const client = connection || pool;
    const hasMeta = extended_metadata !== null && extended_metadata !== undefined;
    const query = hasMeta
      ? `
        INSERT INTO cases (
          title,
          issue_category,
          merchant_name,
          claimed_amount,
          user_narrative,
          status,
          extended_metadata,
          user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `
      : `
        INSERT INTO cases (
          title,
          issue_category,
          merchant_name,
          claimed_amount,
          user_narrative,
          status,
          user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

    const params = hasMeta
      ? [
          title,
          issue_category,
          merchant_name,
          claimed_amount,
          user_narrative,
          status,
          typeof extended_metadata === 'string' ? extended_metadata : JSON.stringify(extended_metadata),
          user_id !== undefined ? user_id : null,
        ]
      : [
          title,
          issue_category,
          merchant_name,
          claimed_amount,
          user_narrative,
          status,
          user_id !== undefined ? user_id : null,
        ];

    const [result] = await client.query(query, params);
    const insertedId = result.insertId;

    return this.findById(insertedId, connection);
  }

  /**
   * Find a single case by its primary ID.
   *
   * @param {string|number} id
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async findById(id, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT *
      FROM cases
      WHERE id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [id]);
    return rows.length > 0 ? this._parseRow(rows[0]) : null;
  }

  /**
   * Find a single case strictly scoped by primary ID AND authenticated user ID.
   * Enforces owner-scoped database query (WHERE id = ? AND user_id = ?).
   *
   * @param {string|number} id
   * @param {string|number} userId
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async findByIdAndUserId(id, userId, connection = null) {
    if (!userId) return null;
    const client = connection || pool;
    const query = `
      SELECT *
      FROM cases
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [id, userId]);
    return rows.length > 0 ? this._parseRow(rows[0]) : null;
  }

  /**
   * Find all cases matching optional filters with pagination.
   * Scopes results to the authenticated user when userId is provided.
   *
   * @param {object} options
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async findAll({ page = 1, limit = 10, status, issue_category, userId } = {}, connection = null) {
    const client = connection || pool;
    const whereClauses = [];
    const queryParams = [];

    if (userId) {
      whereClauses.push('user_id = ?');
      queryParams.push(userId);
    }

    if (status) {
      whereClauses.push('status = ?');
      queryParams.push(status);
    }

    if (issue_category) {
      whereClauses.push('issue_category = ?');
      queryParams.push(issue_category);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // 1. Get total matching count
    const countQuery = `SELECT COUNT(*) AS total FROM cases ${whereSql}`;
    const [countResult] = await client.query(countQuery, queryParams);
    const total = countResult[0].total;

    // 2. Fetch paginated slice
    const offset = (page - 1) * limit;
    const dataQuery = `
      SELECT *
      FROM cases
      ${whereSql}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [cases] = await client.query(dataQuery, [...queryParams, Number(limit), Number(offset)]);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      cases: cases.map((c) => this._parseRow(c)),
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  /**
   * Update permitted fields of an existing case by its ID.
   *
   * @param {string|number} id
   * @param {object} fields
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async updateById(id, fields, connection = null) {
    const client = connection || pool;
    const fieldEntries = Object.entries(fields).filter(([k]) => k !== 'id' && k !== 'user_id');
    if (fieldEntries.length === 0) {
      return this.findById(id, connection);
    }

    const setClauses = [];
    const params = [];

    for (const [key, value] of fieldEntries) {
      setClauses.push(`\`${key}\` = ?`);
      params.push(value);
    }

    params.push(id);
    const query = `UPDATE cases SET ${setClauses.join(', ')} WHERE id = ?`;

    await client.query(query, params);
    return this.findById(id, connection);
  }

  /**
   * Update permitted fields of an existing case strictly scoped by primary ID AND authenticated user ID.
   *
   * @param {string|number} id
   * @param {string|number} userId
   * @param {object} fields
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async updateByIdAndUserId(id, userId, fields, connection = null) {
    if (!userId) return null;
    const client = connection || pool;
    const fieldEntries = Object.entries(fields).filter(([k]) => k !== 'id' && k !== 'user_id');
    if (fieldEntries.length === 0) {
      return this.findByIdAndUserId(id, userId, connection);
    }

    const setClauses = [];
    const params = [];

    for (const [key, value] of fieldEntries) {
      setClauses.push(`\`${key}\` = ?`);
      if (key === 'extended_metadata' && value !== null && typeof value !== 'string') {
        params.push(JSON.stringify(value));
      } else {
        params.push(value);
      }
    }

    params.push(id, userId);
    const query = `UPDATE cases SET ${setClauses.join(', ')} WHERE id = ? AND user_id = ?`;

    await client.query(query, params);
    return this.findByIdAndUserId(id, userId, connection);
  }

  static async saveExtendedField(id, userId, key, val) {
    const existing = await this.findByIdAndUserId(id, userId);
    if (!existing) return null;
    const nextMeta = { ...(existing.extended_metadata || {}), [key]: val };
    return this.updateByIdAndUserId(id, userId, { extended_metadata: nextMeta });
  }

  /**
   * Delete a case by ID (helper primarily for test cleanup).
   *
   * @param {string|number} id
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async deleteById(id, connection = null) {
    const client = connection || pool;
    const [result] = await client.query('DELETE FROM cases WHERE id = ?', [id]);
    return result.affectedRows > 0;
  }

  /**
   * Delete a case strictly scoped by primary ID AND authenticated user ID.
   *
   * @param {string|number} id
   * @param {string|number} userId
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   */
  static async deleteByIdAndUserId(id, userId, connection = null) {
    if (!userId) return false;
    const client = connection || pool;
    const [result] = await client.query('DELETE FROM cases WHERE id = ? AND user_id = ?', [id, userId]);
    return result.affectedRows > 0;
  }
}

module.exports = CaseModel;
