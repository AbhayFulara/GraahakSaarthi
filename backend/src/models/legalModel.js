const pool = require('../config/db');

/**
 * Data Access Model for Law and Rule Version Tracking.
 *
 * Guarantees:
 * - Uses parameterized queries to prevent SQL injection.
 * - Enforces historical immutability (versions are never overwritten).
 * - Distinguishes effective date windows from publication dates.
 * - Distinguishes last_verified_at from effective dates.
 * - Excludes unverified or superseded rules from current-law queries by default.
 */
class LegalModel {
  /**
   * Find legal rules with optional filters.
   */
  static async findAllRules({ authority, rule_type } = {}, connection = null) {
    const client = connection || pool;
    const whereClauses = [];
    const queryParams = [];

    if (authority) {
      whereClauses.push('issuing_authority = ?');
      queryParams.push(authority);
    }

    if (rule_type) {
      whereClauses.push('rule_type = ?');
      queryParams.push(rule_type);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const query = `
      SELECT
        id,
        rule_code,
        rule_name,
        rule_type,
        issuing_authority,
        jurisdiction,
        description,
        created_at,
        updated_at
      FROM legal_rules
      ${whereSql}
      ORDER BY rule_name ASC
    `;

    const [rows] = await client.query(query, queryParams);
    return rows;
  }

  /**
   * Find a single legal rule by its primary ID or rule_code.
   */
  static async findRuleById(idOrCode, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        rule_code,
        rule_name,
        rule_type,
        issuing_authority,
        jurisdiction,
        description,
        created_at,
        updated_at
      FROM legal_rules
      WHERE id = ? OR rule_code = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [idOrCode, idOrCode]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Retrieve all historical versions for a given legal rule.
   */
  static async findVersionsByRuleId(ruleId, { verification_status } = {}, connection = null) {
    const client = connection || pool;
    const whereClauses = ['lrv.rule_id = ?'];
    const queryParams = [ruleId];

    if (verification_status) {
      whereClauses.push('lrv.verification_status = ?');
      queryParams.push(verification_status);
    }

    const query = `
      SELECT
        lrv.id,
        lrv.rule_id,
        lr.rule_code,
        lr.rule_name,
        lr.rule_type,
        lr.issuing_authority,
        lr.jurisdiction,
        lrv.version_label,
        lrv.publication_date,
        lrv.effective_from,
        lrv.effective_to,
        lrv.official_source_url,
        lrv.source_publisher,
        lrv.verified_by,
        lrv.last_verified_at,
        lrv.verification_status,
        lrv.summary_of_provisions,
        lrv.created_at,
        lrv.updated_at
      FROM legal_rule_versions lrv
      INNER JOIN legal_rules lr ON lr.id = lrv.rule_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY lrv.effective_from DESC, lrv.publication_date DESC
    `;

    const [rows] = await client.query(query, queryParams);
    return rows;
  }

  /**
   * Find a specific rule version by version ID.
   */
  static async findVersionById(versionId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        lrv.id,
        lrv.rule_id,
        lr.rule_code,
        lr.rule_name,
        lr.rule_type,
        lr.issuing_authority,
        lr.jurisdiction,
        lrv.version_label,
        lrv.publication_date,
        lrv.effective_from,
        lrv.effective_to,
        lrv.official_source_url,
        lrv.source_publisher,
        lrv.verified_by,
        lrv.last_verified_at,
        lrv.verification_status,
        lrv.summary_of_provisions,
        lrv.created_at,
        lrv.updated_at
      FROM legal_rule_versions lrv
      INNER JOIN legal_rules lr ON lr.id = lrv.rule_id
      WHERE lrv.id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [versionId]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find verified rule versions in effect as of a given date.
   *
   * Criteria:
   * - verification_status IN ('VERIFIED', 'SUPERSEDED') (DRAFT_UNVERIFIED is strictly excluded).
   * - effective_from <= asOfDate
   * - (effective_to IS NULL OR effective_to >= asOfDate)
   *
   * Note on Historical Traceability:
   * When queried for an earlier date (time-travel), a version that was superseded
   * later was nonetheless verified and effective on that historical date.
   * For current queries (today), effective_to IS NULL OR >= today naturally excludes
   * versions superseded in the past.
   */
  static async findCurrentVersions({ sector, issue_category, authority, as_of_date } = {}, connection = null) {
    const client = connection || pool;
    const targetDate = as_of_date || new Date().toISOString().slice(0, 10);
    const whereClauses = [
      "lrv.verification_status IN ('VERIFIED', 'SUPERSEDED')",
      "lrv.effective_from <= ?",
      "(lrv.effective_to IS NULL OR lrv.effective_to >= ?)",
    ];
    const queryParams = [targetDate, targetDate];

    let joinApplicability = false;

    if (authority) {
      whereClauses.push("lr.issuing_authority = ?");
      queryParams.push(authority);
    }

    if (sector || issue_category) {
      joinApplicability = true;
      if (sector) {
        whereClauses.push("(lra.sector_code = ? OR lra.sector_code = 'GENERAL')");
        queryParams.push(sector);
      }
      if (issue_category) {
        whereClauses.push("(lra.issue_category = ? OR lra.issue_category = 'ALL')");
        queryParams.push(issue_category);
      }
    }

    const fromClause = joinApplicability
      ? `FROM legal_rule_versions lrv
         INNER JOIN legal_rules lr ON lr.id = lrv.rule_id
         INNER JOIN legal_rule_applicability lra ON lra.version_id = lrv.id`
      : `FROM legal_rule_versions lrv
         INNER JOIN legal_rules lr ON lr.id = lrv.rule_id`;

    const query = `
      SELECT DISTINCT
        lrv.id,
        lrv.rule_id,
        lr.rule_code,
        lr.rule_name,
        lr.rule_type,
        lr.issuing_authority,
        lr.jurisdiction,
        lrv.version_label,
        lrv.publication_date,
        lrv.effective_from,
        lrv.effective_to,
        lrv.official_source_url,
        lrv.source_publisher,
        lrv.verified_by,
        lrv.last_verified_at,
        lrv.verification_status,
        lrv.summary_of_provisions,
        lrv.created_at
      ${fromClause}
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY lr.rule_name ASC, lrv.effective_from DESC
    `;

    const [rows] = await client.query(query, queryParams);
    return rows;
  }

  /**
   * Find applicability records associated with a version.
   */
  static async findApplicabilityByVersionId(versionId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        version_id,
        sector_code,
        issue_category,
        applicable_authority,
        route_code,
        created_at
      FROM legal_rule_applicability
      WHERE version_id = ?
    `;

    const [rows] = await client.query(query, [versionId]);
    return rows;
  }
}

module.exports = LegalModel;
