const pool = require('../config/db');

/**
 * Data Access Model for Case Simulations (What-if Case Simulator).
 *
 * Guarantees:
 * - Uses parameterized queries to prevent SQL injection.
 * - Enforces owner-scoped database queries (`user_id = ?`).
 * - Preserves string BIGINT IDs.
 * - Safely handles JSON serialization and deserialization.
 */
class SimulationModel {
  /**
   * Insert a new case simulation snapshot.
   */
  static async createSimulation({
    user_id,
    case_id = null,
    simulation_reference,
    scenario_inputs,
    baseline_result = null,
    simulated_result,
    changes_detected = null,
    rule_versions = {},
    is_hypothetical = true,
  }, connection = null) {
    const client = connection || pool;
    const query = `
      INSERT INTO case_simulations (
        user_id,
        case_id,
        simulation_reference,
        scenario_inputs,
        baseline_result,
        simulated_result,
        changes_detected,
        rule_versions,
        is_hypothetical
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      user_id,
      case_id || null,
      simulation_reference,
      typeof scenario_inputs === 'string' ? scenario_inputs : JSON.stringify(scenario_inputs),
      baseline_result ? (typeof baseline_result === 'string' ? baseline_result : JSON.stringify(baseline_result)) : null,
      typeof simulated_result === 'string' ? simulated_result : JSON.stringify(simulated_result),
      changes_detected ? (typeof changes_detected === 'string' ? changes_detected : JSON.stringify(changes_detected)) : null,
      typeof rule_versions === 'string' ? rule_versions : JSON.stringify(rule_versions),
      Boolean(is_hypothetical),
    ];

    const [result] = await client.query(query, params);
    return this.findByIdAndUserId(result.insertId, user_id, connection);
  }

  /**
   * Find simulation by primary ID scoped to user ID.
   */
  static async findByIdAndUserId(id, userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        user_id,
        case_id,
        simulation_reference,
        scenario_inputs,
        baseline_result,
        simulated_result,
        changes_detected,
        rule_versions,
        is_hypothetical,
        created_at,
        updated_at
      FROM case_simulations
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [id, userId]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Find simulation by reference string scoped to user ID.
   */
  static async findByReferenceAndUserId(reference, userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        user_id,
        case_id,
        simulation_reference,
        scenario_inputs,
        baseline_result,
        simulated_result,
        changes_detected,
        rule_versions,
        is_hypothetical,
        created_at,
        updated_at
      FROM case_simulations
      WHERE simulation_reference = ? AND user_id = ?
      LIMIT 1
    `;

    const [rows] = await client.query(query, [reference, userId]);
    return rows.length > 0 ? this.mapRow(rows[0]) : null;
  }

  /**
   * Find all simulations for a case scoped to user ID.
   */
  static async findByCaseIdAndUserId(caseId, userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        id,
        user_id,
        case_id,
        simulation_reference,
        scenario_inputs,
        baseline_result,
        simulated_result,
        changes_detected,
        rule_versions,
        is_hypothetical,
        created_at,
        updated_at
      FROM case_simulations
      WHERE case_id = ? AND user_id = ?
      ORDER BY created_at DESC
    `;

    const [rows] = await client.query(query, [caseId, userId]);
    return rows.map((r) => this.mapRow(r));
  }

  /**
   * Find all simulations for a user with pagination.
   */
  static async findAllByUserId(userId, { page = 1, limit = 10 } = {}, connection = null) {
    const client = connection || pool;
    const offset = (page - 1) * limit;

    const countQuery = `SELECT COUNT(*) AS total FROM case_simulations WHERE user_id = ?`;
    const [countResult] = await client.query(countQuery, [userId]);
    const total = countResult[0].total;

    const query = `
      SELECT
        id,
        user_id,
        case_id,
        simulation_reference,
        scenario_inputs,
        baseline_result,
        simulated_result,
        changes_detected,
        rule_versions,
        is_hypothetical,
        created_at,
        updated_at
      FROM case_simulations
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await client.query(query, [userId, Number(limit), Number(offset)]);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      simulations: rows.map((r) => this.mapRow(r)),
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

  static mapRow(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      user_id: String(row.user_id),
      case_id: row.case_id ? String(row.case_id) : null,
      simulation_reference: row.simulation_reference,
      scenario_inputs: typeof row.scenario_inputs === 'string' ? JSON.parse(row.scenario_inputs) : row.scenario_inputs,
      baseline_result: row.baseline_result ? (typeof row.baseline_result === 'string' ? JSON.parse(row.baseline_result) : row.baseline_result) : null,
      simulated_result: typeof row.simulated_result === 'string' ? JSON.parse(row.simulated_result) : row.simulated_result,
      changes_detected: row.changes_detected ? (typeof row.changes_detected === 'string' ? JSON.parse(row.changes_detected) : row.changes_detected) : null,
      rule_versions: typeof row.rule_versions === 'string' ? JSON.parse(row.rule_versions) : row.rule_versions,
      is_hypothetical: Boolean(row.is_hypothetical),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}

module.exports = SimulationModel;
