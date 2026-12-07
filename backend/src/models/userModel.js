const pool = require('../config/db');

/**
 * Data Access Model for Users.
 *
 * Security & Architectural Guarantees:
 * - Uses parameterized SQL queries strictly preventing SQL injection.
 * - Supports optional transaction connections while preserving pool fallback.
 * - Safely handles 64-bit BIGINT primary identifiers by formatting them as strings.
 * - Consistently normalizes emails (trimmed, lowercased) across all lookups.
 * - Never returns password_hash in user entity representations unless explicitly requested.
 * - Never logs passwords or sensitive credential hashes.
 */
class UserModel {
  /**
   * Helper to format a raw database row into a sanitized User entity.
   * Excludes password_hash by default to prevent inadvertent data exposure.
   *
   * @private
   * @param {object|null} row
   * @param {boolean} [includePasswordHash=false]
   * @returns {object|null}
   */
  static _formatUser(row, includePasswordHash = false) {
    if (!row) return null;

    const user = {
      id: String(row.id),
      email: row.email,
      full_name: row.full_name,
      phone_number: row.phone_number || null,
      role: row.role,
      token_version: Number(row.token_version),
      is_active: Boolean(row.is_active),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };

    if (includePasswordHash) {
      user.password_hash = row.password_hash;
    }

    return user;
  }

  /**
   * Insert a new user record.
   * Always forces email normalization and creates active user with token_version = 1.
   *
   * @param {object} params
   * @param {string} params.email
   * @param {string} params.password_hash
   * @param {string} params.full_name
   * @param {string|null} [params.phone_number=null]
   * @param {string} [params.role='CONSUMER']
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   * @returns {Promise<object>} Sanitized created user entity (without password_hash)
   */
  static async createUser({
    email,
    password_hash,
    full_name,
    phone_number = null,
    role = 'CONSUMER',
  }, connection = null) {
    const client = connection || pool;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const cleanFullName = String(full_name || '').trim();
    const cleanPhone = phone_number ? String(phone_number).trim() : null;

    const query = `
      INSERT INTO users (
        email,
        password_hash,
        full_name,
        phone_number,
        role,
        token_version,
        is_active
      ) VALUES (?, ?, ?, ?, ?, 1, TRUE)
    `;

    const params = [
      normalizedEmail,
      password_hash,
      cleanFullName,
      cleanPhone,
      role,
    ];

    const [result] = await client.query(query, params);
    const insertedId = result.insertId;

    return this.findById(insertedId, { includePasswordHash: false }, connection);
  }

  /**
   * Find a single user by their unique normalized email address.
   *
   * @param {string} email
   * @param {object} [options={}]
   * @param {boolean} [options.includePasswordHash=false] - Only set to true for password verification in auth service
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   * @returns {Promise<object|null>}
   */
  static async findByEmail(email, { includePasswordHash = false } = {}, connection = null) {
    const client = connection || pool;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const query = `
      SELECT
        id,
        email,
        password_hash,
        full_name,
        phone_number,
        role,
        token_version,
        is_active,
        created_at,
        updated_at
      FROM users
      WHERE email = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [normalizedEmail]);
    if (!rows || rows.length === 0) {
      return null;
    }

    return this._formatUser(rows[0], includePasswordHash);
  }

  /**
   * Find a single user by their primary numeric identifier.
   *
   * @param {string|number} id
   * @param {object} [options={}]
   * @param {boolean} [options.includePasswordHash=false]
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   * @returns {Promise<object|null>}
   */
  static async findById(id, { includePasswordHash = false } = {}, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        email,
        password_hash,
        full_name,
        phone_number,
        role,
        token_version,
        is_active,
        created_at,
        updated_at
      FROM users
      WHERE id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [id]);
    if (!rows || rows.length === 0) {
      return null;
    }

    return this._formatUser(rows[0], includePasswordHash);
  }

  /**
   * Increment user token_version.
   * Immediately invalidates all active access tokens for this user across all sessions.
   *
   * @param {string|number} id
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   * @returns {Promise<boolean>} True if user record was found and updated
   */
  static async incrementTokenVersion(id, connection = null) {
    const client = connection || pool;
    const query = `
      UPDATE users
      SET token_version = token_version + 1
      WHERE id = ?
    `;

    const [result] = await client.query(query, [id]);
    return result.affectedRows > 0;
  }

  /**
   * Deactivate a user account.
   * Sets is_active = FALSE and increments token_version to immediately revoke all active sessions.
   *
   * @param {string|number} id
   * @param {import('mysql2/promise').Connection|null} [connection=null]
   * @returns {Promise<boolean>} True if user record was found and updated
   */
  static async deactivateUser(id, connection = null) {
    const client = connection || pool;
    const query = `
      UPDATE users
      SET is_active = FALSE,
          token_version = token_version + 1
      WHERE id = ?
    `;

    const [result] = await client.query(query, [id]);
    return result.affectedRows > 0;
  }
}

module.exports = UserModel;
