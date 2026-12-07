const pool = require('../config/db');

/**
 * Data Access Model for India Consumer Route Catalogue.
 *
 * Guarantees:
 * - Deterministic, rule-based matching.
 * - Stores structured escalation paths, checklists, and statutory source citations.
 * - Distinguishes between Ombudsman, Regulators, Consumer Commissions, and Service Providers.
 */
class RouteCatalogueModel {
  /**
   * Find a specific route by sector and issue category.
   */
  static async findRouteBySectorAndIssue(sectorCode, issueCategoryCode, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        route_code,
        sector_code,
        issue_category_code,
        primary_authority_name,
        primary_authority_type,
        route_rationale,
        first_recommended_action,
        escalation_path,
        required_evidence_checklist,
        official_source_references,
        verification_status,
        is_active,
        created_at,
        updated_at
      FROM consumer_routes
      WHERE sector_code = ? AND issue_category_code = ? AND is_active = TRUE
      LIMIT 1
    `;

    const [rows] = await client.query(query, [sectorCode, issueCategoryCode]);
    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Retrieve all supported routes with optional sector filter.
   */
  static async findAllRoutes({ sector_code, verification_status } = {}, connection = null) {
    const client = connection || pool;
    const whereClauses = ['is_active = TRUE'];
    const queryParams = [];

    if (sector_code) {
      whereClauses.push('sector_code = ?');
      queryParams.push(sector_code);
    }

    if (verification_status) {
      whereClauses.push('verification_status = ?');
      queryParams.push(verification_status);
    }

    const query = `
      SELECT
        id,
        route_code,
        sector_code,
        issue_category_code,
        primary_authority_name,
        primary_authority_type,
        route_rationale,
        first_recommended_action,
        escalation_path,
        required_evidence_checklist,
        official_source_references,
        verification_status,
        created_at
      FROM consumer_routes
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY sector_code ASC, issue_category_code ASC
    `;

    const [rows] = await client.query(query, queryParams);
    return rows;
  }

  /**
   * Retrieve distinct supported sectors and issue categories.
   */
  static async findCatalogueSummary(connection = null) {
    const client = connection || pool;
    const query = `
      SELECT DISTINCT
        sector_code,
        issue_category_code,
        primary_authority_name,
        primary_authority_type,
        verification_status
      FROM consumer_routes
      WHERE is_active = TRUE
      ORDER BY sector_code ASC, issue_category_code ASC
    `;

    const [rows] = await client.query(query);
    return rows;
  }
}

module.exports = RouteCatalogueModel;
