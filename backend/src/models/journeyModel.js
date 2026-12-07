const pool = require('../config/db');

/**
 * Data Access Model for Complaint Journeys and Journey Step History.
 *
 * Guarantees:
 * - Uses parameterized queries to prevent SQL injection.
 * - Preserves string BIGINT representations.
 * - Enforces case ownership filtering on queries.
 * - Preserves historical journey progression immutable audit trail.
 */
class JourneyModel {
  /**
   * Insert a new complaint journey record.
   */
  static async createJourney({
    case_id = null,
    user_id = null,
    sector,
    issue_category,
    provider_name = null,
    provider_contacted = false,
    contact_date = null,
    cause_of_action_date = null,
    provider_response_received = false,
    response_satisfactory = null,
    previous_complaint_reference = null,
    preferred_resolution = null,
    jurisdiction = 'INDIA',
    consideration_amount = null,
    journey_state = 'NOT_STARTED',
    current_stage = 'IDENTIFY_ISSUE',
    route_code = null,
    journey_data = null,
  }, connection = null) {
    const client = connection || pool;
    const query = `
      INSERT INTO complaint_journeys (
        case_id,
        user_id,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        cause_of_action_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
        journey_state,
        current_stage,
        route_code,
        journey_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      case_id || null,
      user_id || null,
      sector,
      issue_category,
      provider_name || null,
      Boolean(provider_contacted),
      contact_date || null,
      cause_of_action_date || null,
      Boolean(provider_response_received),
      response_satisfactory === null || response_satisfactory === undefined ? null : Boolean(response_satisfactory),
      previous_complaint_reference || null,
      preferred_resolution || null,
      jurisdiction || 'INDIA',
      consideration_amount !== null && consideration_amount !== undefined ? Number(consideration_amount) : null,
      journey_state,
      current_stage,
      route_code || null,
      journey_data ? JSON.stringify(journey_data) : null,
    ];

    const [result] = await client.query(query, params);
    return this.findById(result.insertId, connection);
  }

  /**
   * Find journey by primary ID.
   */
  static async findById(id, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        user_id,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        cause_of_action_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
        journey_state,
        current_stage,
        route_code,
        journey_data,
        created_at,
        updated_at
      FROM complaint_journeys
      WHERE id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [id]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Find journey by primary ID and user ID (ownership-constrained).
   */
  static async findByIdAndUserId(id, userId, connection = null) {
    if (!id || !userId) return null;
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        user_id,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        cause_of_action_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
        journey_state,
        current_stage,
        route_code,
        journey_data,
        created_at,
        updated_at
      FROM complaint_journeys
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [String(id), String(userId)]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Find journey by case ID and user ID (ownership-safe).
   */
  static async findByCaseIdAndUserId(caseId, userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        cj.id,
        cj.case_id,
        cj.user_id,
        cj.sector,
        cj.issue_category,
        cj.provider_name,
        cj.provider_contacted,
        cj.contact_date,
        cj.provider_response_received,
        cj.response_satisfactory,
        cj.previous_complaint_reference,
        cj.preferred_resolution,
        cj.jurisdiction,
        cj.consideration_amount,
        cj.journey_state,
        cj.current_stage,
        cj.route_code,
        cj.journey_data,
        cj.created_at,
        cj.updated_at
      FROM complaint_journeys cj
      INNER JOIN cases c ON c.id = cj.case_id
      WHERE cj.case_id = ? AND c.user_id = ?
      ORDER BY cj.created_at DESC
      LIMIT 1
    `;

    const [rows] = await client.query(query, [caseId, userId]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Find latest journey for a case.
   */
  static async findByCaseId(caseId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        case_id,
        user_id,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        cause_of_action_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
        journey_state,
        current_stage,
        route_code,
        journey_data,
        created_at,
        updated_at
      FROM complaint_journeys
      WHERE case_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `;

    const [rows] = await client.query(query, [caseId]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Update journey state, stage, and answer fields.
   */
  static async updateJourney(id, updateData, connection = null) {
    const client = connection || pool;
    const allowedFields = [
      'journey_state',
      'current_stage',
      'provider_name',
      'provider_contacted',
      'contact_date',
      'cause_of_action_date',
      'provider_response_received',
      'response_satisfactory',
      'previous_complaint_reference',
      'preferred_resolution',
      'consideration_amount',
      'route_code',
      'journey_data',
    ];

    const setClauses = [];
    const params = [];

    for (const [key, val] of Object.entries(updateData)) {
      if (allowedFields.includes(key)) {
        setClauses.push(`\`${key}\` = ?`);
        if (key === 'journey_data' && typeof val === 'object' && val !== null) {
          params.push(JSON.stringify(val));
        } else if (key === 'provider_contacted' || key === 'provider_response_received') {
          params.push(Boolean(val));
        } else if (key === 'response_satisfactory') {
          params.push(val === null || val === undefined ? null : Boolean(val));
        } else if (key === 'consideration_amount') {
          params.push(val !== null && val !== undefined ? Number(val) : null);
        } else {
          params.push(val);
        }
      }
    }

    if (setClauses.length === 0) {
      return this.findById(id, connection);
    }

    params.push(id);
    const query = `
      UPDATE complaint_journeys
      SET ${setClauses.join(', ')}
      WHERE id = ?
    `;

    await client.query(query, params);
    return this.findById(id, connection);
  }

  /**
   * Update journey record constrained by both primary ID and user ID (ownership-safe).
   */
  static async updateJourneyByIdAndUserId(id, userId, updateData, connection = null) {
    if (!id || !userId) return null;
    const client = connection || pool;
    const allowedFields = [
      'journey_state',
      'current_stage',
      'provider_name',
      'provider_contacted',
      'contact_date',
      'cause_of_action_date',
      'provider_response_received',
      'response_satisfactory',
      'previous_complaint_reference',
      'preferred_resolution',
      'consideration_amount',
      'route_code',
      'journey_data',
    ];

    const setClauses = [];
    const params = [];

    for (const [key, val] of Object.entries(updateData)) {
      if (allowedFields.includes(key)) {
        setClauses.push(`\`${key}\` = ?`);
        if (key === 'journey_data' && typeof val === 'object' && val !== null) {
          params.push(JSON.stringify(val));
        } else if (key === 'provider_contacted' || key === 'provider_response_received') {
          params.push(Boolean(val));
        } else if (key === 'response_satisfactory') {
          params.push(val === null || val === undefined ? null : Boolean(val));
        } else if (key === 'consideration_amount') {
          params.push(val !== null && val !== undefined ? Number(val) : null);
        } else {
          params.push(val);
        }
      }
    }

    if (setClauses.length === 0) {
      return this.findByIdAndUserId(id, userId, connection);
    }

    params.push(String(id), String(userId));
    const query = `
      UPDATE complaint_journeys
      SET ${setClauses.join(', ')}
      WHERE id = ? AND user_id = ?
    `;

    await client.query(query, params);
    return this.findByIdAndUserId(id, userId, connection);
  }

  /**
   * Record a progression step into immutable history.
   */
  static async addStepHistory({
    journey_id,
    step_number,
    stage_name,
    journey_state,
    action_taken = null,
    action_recommended = null,
    step_metadata = null,
  }, connection = null) {
    const client = connection || pool;
    const query = `
      INSERT INTO journey_step_history (
        journey_id,
        step_number,
        stage_name,
        journey_state,
        action_taken,
        action_recommended,
        step_metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      journey_id,
      step_number,
      stage_name,
      journey_state,
      action_taken || null,
      action_recommended || null,
      step_metadata ? JSON.stringify(step_metadata) : null,
    ];

    const [result] = await client.query(query, params);
    return {
      id: String(result.insertId),
      journey_id: String(journey_id),
      step_number,
      stage_name,
      journey_state,
      action_taken,
      action_recommended,
      step_metadata,
    };
  }

  /**
   * Find all step history records for a journey.
   */
  static async findStepHistory(journeyId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        journey_id,
        step_number,
        stage_name,
        journey_state,
        action_taken,
        action_recommended,
        step_metadata,
        created_at
      FROM journey_step_history
      WHERE journey_id = ?
      ORDER BY step_number ASC, created_at ASC
    `;

    const [rows] = await client.query(query, [journeyId]);
    return rows.map((r) => ({
      id: String(r.id),
      journey_id: String(r.journey_id),
      step_number: r.step_number,
      stage_name: r.stage_name,
      journey_state: r.journey_state,
      action_taken: r.action_taken,
      action_recommended: r.action_recommended,
      step_metadata: typeof r.step_metadata === 'string' ? JSON.parse(r.step_metadata) : r.step_metadata,
      created_at: r.created_at,
    }));
  }

  /**
   * Map database row to sanitized domain object.
   */
  static mapRow(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      case_id: row.case_id ? String(row.case_id) : null,
      user_id: row.user_id ? String(row.user_id) : null,
      sector: row.sector,
      issue_category: row.issue_category,
      provider_name: row.provider_name,
      provider_contacted: Boolean(row.provider_contacted),
      contact_date: row.contact_date,
      cause_of_action_date: row.cause_of_action_date,
      provider_response_received: Boolean(row.provider_response_received),
      response_satisfactory: row.response_satisfactory === null ? null : Boolean(row.response_satisfactory),
      previous_complaint_reference: row.previous_complaint_reference,
      preferred_resolution: row.preferred_resolution,
      jurisdiction: row.jurisdiction,
      consideration_amount: row.consideration_amount !== null ? Number(row.consideration_amount) : null,
      journey_state: row.journey_state,
      current_stage: row.current_stage,
      route_code: row.route_code,
      journey_data: typeof row.journey_data === 'string' ? JSON.parse(row.journey_data) : row.journey_data,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}

module.exports = JourneyModel;
