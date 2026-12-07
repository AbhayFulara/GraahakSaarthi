const pool = require('../config/db');

/**
 * Model for Consumer Commission Preparation Packages.
 *
 * Guarantees:
 * - Scoped strictly to authenticated user_id.
 * - String BIGINT preservation.
 * - Parameterized queries only.
 * - Supports historical versions without overwriting previous snapshots.
 */
class PreparationModel {
  /**
   * Save a generated preparation package snapshot.
   */
  static async createPreparationPackage({
    preparation_reference,
    case_id,
    user_id,
    version_number = 1,
    package_data,
  }) {
    const sql = `
      INSERT INTO case_preparation_packages (
        preparation_reference,
        case_id,
        user_id,
        version_number,
        package_data
      ) VALUES (?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(sql, [
      preparation_reference,
      String(case_id),
      String(user_id),
      Number(version_number),
      JSON.stringify(package_data),
    ]);

    return {
      id: String(result.insertId),
      preparation_reference,
      case_id: String(case_id),
      user_id: String(user_id),
      version_number: Number(version_number),
      package_data,
    };
  }

  /**
   * Find highest version number for a case to ensure history preservation.
   */
  static async getLatestVersionNumber(caseId, userId) {
    const sql = `
      SELECT MAX(version_number) AS max_version
      FROM case_preparation_packages
      WHERE case_id = ? AND user_id = ?
    `;
    const [rows] = await pool.query(sql, [String(caseId), String(userId)]);
    if (rows.length === 0 || rows[0].max_version === null) {
      return 0;
    }
    return Number(rows[0].max_version);
  }

  /**
   * Find package by numeric ID or unique preparation_reference with user ownership check.
   */
  static async findByIdAndUserId(idOrRef, userId) {
    const sql = `
      SELECT id, preparation_reference, case_id, user_id, version_number, package_data, created_at, updated_at
      FROM case_preparation_packages
      WHERE (id = ? OR preparation_reference = ?) AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await pool.query(sql, [String(idOrRef), String(idOrRef), String(userId)]);
    if (rows.length === 0) return null;

    const row = rows[0];
    return {
      id: String(row.id),
      preparation_reference: row.preparation_reference,
      case_id: String(row.case_id),
      user_id: String(row.user_id),
      version_number: Number(row.version_number),
      package_data: typeof row.package_data === 'string' ? JSON.parse(row.package_data) : row.package_data,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  /**
   * Find all preparation packages for a specific case owned by user.
   */
  static async findByCaseIdAndUserId(caseId, userId) {
    const sql = `
      SELECT id, preparation_reference, case_id, user_id, version_number, package_data, created_at, updated_at
      FROM case_preparation_packages
      WHERE case_id = ? AND user_id = ?
      ORDER BY version_number DESC, created_at DESC
    `;
    const [rows] = await pool.query(sql, [String(caseId), String(userId)]);
    return rows.map((row) => ({
      id: String(row.id),
      preparation_reference: row.preparation_reference,
      case_id: String(row.case_id),
      user_id: String(row.user_id),
      version_number: Number(row.version_number),
      package_data: typeof row.package_data === 'string' ? JSON.parse(row.package_data) : row.package_data,
      created_at: row.created_at,
      updated_at: row.updated_at,
    }));
  }
}

module.exports = PreparationModel;
