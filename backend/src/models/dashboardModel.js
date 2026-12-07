const pool = require('../config/db');

/**
 * Data Access Model for Consumer Case Dashboard.
 *
 * Guarantees:
 * - Strictly owner-scoped queries (WHERE user_id = ?).
 * - Avoids N+1 query patterns using aggregation and efficient joins.
 * - String BIGINT preservation.
 * - Never returns document file contents or internal paths.
 */
class DashboardModel {
  /**
   * Retrieve high-level summary KPIs for the authenticated user.
   */
  static async getSummaryMetrics(userId, connection = null) {
    const client = connection || pool;

    // 1. Total cases & Claimed amount
    const caseMetricsQuery = `
      SELECT
        COUNT(*) AS total_cases,
        COALESCE(SUM(claimed_amount), 0) AS total_claimed_amount
      FROM cases
      WHERE user_id = ?
    `;
    const [caseMetrics] = await client.query(caseMetricsQuery, [userId]);
    const totalCases = Number(caseMetrics[0].total_cases || 0);
    const totalClaimedAmount = Number(caseMetrics[0].total_claimed_amount || 0);

    // 2. Status breakdown
    const statusQuery = `
      SELECT status, COUNT(*) AS count
      FROM cases
      WHERE user_id = ?
      GROUP BY status
    `;
    const [statusRows] = await client.query(statusQuery, [userId]);
    const caseStatusBreakdown = {
      PENDING: 0,
      IN_PROGRESS: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };
    for (const row of statusRows) {
      caseStatusBreakdown[row.status] = Number(row.count);
    }

    // 3. Journey state breakdown
    const journeyStateQuery = `
      SELECT cj.journey_state, COUNT(*) AS count
      FROM complaint_journeys cj
      INNER JOIN cases c ON c.id = cj.case_id
      WHERE c.user_id = ?
      GROUP BY cj.journey_state
    `;
    const [journeyRows] = await client.query(journeyStateQuery, [userId]);
    const journeyStateBreakdown = {
      NOT_STARTED: 0,
      ACTION_REQUIRED: 0,
      WAITING_FOR_PROVIDER: 0,
      ELIGIBILITY_REVIEW_REQUIRED: 0,
      ESCALATION_AVAILABLE: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };
    for (const row of journeyRows) {
      if (journeyStateBreakdown[row.journey_state] !== undefined) {
        journeyStateBreakdown[row.journey_state] = Number(row.count);
      }
    }

    return {
      total_cases: totalCases,
      total_claimed_amount_inr: totalClaimedAmount,
      case_status_breakdown: caseStatusBreakdown,
      journey_state_breakdown: journeyStateBreakdown,
      cases_awaiting_consumer_action: journeyStateBreakdown.ACTION_REQUIRED,
      cases_waiting_for_provider: journeyStateBreakdown.WAITING_FOR_PROVIDER,
      cases_with_potential_escalation: journeyStateBreakdown.ESCALATION_AVAILABLE,
      cases_requiring_eligibility_or_legal_review: journeyStateBreakdown.ELIGIBILITY_REVIEW_REQUIRED,
      cases_resolved_or_closed: caseStatusBreakdown.RESOLVED + caseStatusBreakdown.CLOSED,
    };
  }

  /**
   * Retrieve recent cases for the authenticated user, enriched with journey state and loss/evidence indicators.
   */
  static async getRecentCases(userId, { limit = 5 } = {}, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        c.id,
        c.title,
        c.issue_category,
        c.merchant_name,
        c.claimed_amount,
        c.status,
        c.created_at,
        c.updated_at,
        cj.journey_state,
        cj.current_stage,
        cj.route_code,
        cj.contact_date,
        ee.strength_score AS evidence_score,
        ee.strength_level AS evidence_level,
        lc.total_estimated_claim,
        lc.net_loss
      FROM cases c
      LEFT JOIN complaint_journeys cj ON cj.case_id = c.id
      LEFT JOIN (
        SELECT e1.case_id, e1.strength_score, e1.strength_level
        FROM evidence_evaluations e1
        INNER JOIN (
          SELECT case_id, MAX(id) AS max_id
          FROM evidence_evaluations
          GROUP BY case_id
        ) e2 ON e1.id = e2.max_id
      ) ee ON ee.case_id = c.id
      LEFT JOIN (
        SELECT l1.case_id, l1.total_estimated_claim, l1.net_loss
        FROM case_loss_calculations l1
        INNER JOIN (
          SELECT case_id, MAX(id) AS max_id
          FROM case_loss_calculations
          GROUP BY case_id
        ) l2 ON l1.id = l2.max_id
      ) lc ON lc.case_id = c.id
      WHERE c.user_id = ?
      ORDER BY c.updated_at DESC, c.created_at DESC
      LIMIT ?
    `;

    const [rows] = await client.query(query, [userId, Number(limit)]);
    return rows.map((r) => ({
      id: String(r.id),
      title: r.title,
      issue_category: r.issue_category,
      merchant_name: r.merchant_name,
      claimed_amount: Number(r.claimed_amount || 0),
      status: r.status,
      journey_state: r.journey_state || 'NOT_STARTED',
      current_stage: r.current_stage || 'IDENTIFY_ISSUE',
      route_code: r.route_code || null,
      contact_date: r.contact_date ? new Date(r.contact_date).toISOString().slice(0, 10) : null,
      evidence_summary: r.evidence_score !== null && r.evidence_score !== undefined
        ? { score: Number(r.evidence_score), level: r.evidence_level }
        : null,
      loss_summary: r.total_estimated_claim !== null && r.total_estimated_claim !== undefined
        ? { total_estimated_claim: Number(r.total_estimated_claim), net_loss: Number(r.net_loss) }
        : null,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }

  /**
   * Retrieve upcoming and overdue escalation milestones across the user's cases.
   */
  static async getMilestones(userId, asOfDate = null, connection = null) {
    const client = connection || pool;
    const targetDateStr = asOfDate || new Date().toISOString().slice(0, 10);
    const targetDate = new Date(targetDateStr);

    const query = `
      SELECT
        ete.id,
        ete.case_id,
        c.title AS case_title,
        ete.event_type,
        ete.event_title,
        ete.event_description,
        ete.deadline_type,
        ete.trigger_date,
        ete.deadline_date,
        ete.is_completed,
        ete.source_reference
      FROM escalation_timeline_events ete
      INNER JOIN cases c ON c.id = ete.case_id
      WHERE c.user_id = ? AND ete.is_completed = FALSE AND ete.deadline_date IS NOT NULL
      ORDER BY ete.deadline_date ASC
    `;

    const [rows] = await client.query(query, [userId]);

    const upcomingMilestones = [];
    const overdueMilestones = [];

    for (const row of rows) {
      const deadline = new Date(row.deadline_date);
      const diffMs = deadline.getTime() - targetDate.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      const milestoneItem = {
        id: String(row.id),
        case_id: String(row.case_id),
        case_title: row.case_title,
        event_type: row.event_type,
        event_title: row.event_title,
        event_description: row.event_description,
        deadline_type: row.deadline_type,
        trigger_date: row.trigger_date,
        deadline_date: row.deadline_date,
        days_remaining: daysRemaining,
        source_reference: row.source_reference,
      };

      if (daysRemaining < 0) {
        overdueMilestones.push({
          ...milestoneItem,
          is_overdue: true,
          overdue_days: Math.abs(daysRemaining),
        });
      } else {
        upcomingMilestones.push({
          ...milestoneItem,
          is_overdue: false,
        });
      }
    }

    return {
      upcoming_milestones: upcomingMilestones,
      overdue_milestones: overdueMilestones,
    };
  }

  /**
   * Retrieve aggregated evidence overview across user's cases.
   */
  static async getEvidenceOverview(userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        ee.strength_level,
        COUNT(*) AS count
      FROM (
        SELECT e1.case_id, e1.strength_level
        FROM evidence_evaluations e1
        INNER JOIN (
          SELECT case_id, MAX(id) AS max_id
          FROM evidence_evaluations
          GROUP BY case_id
        ) e2 ON e1.id = e2.max_id
        INNER JOIN cases c ON c.id = e1.case_id
        WHERE c.user_id = ?
      ) ee
      GROUP BY ee.strength_level
    `;

    const [rows] = await client.query(query, [userId]);
    const levelCounts = { STRONG: 0, MODERATE: 0, WEAK: 0 };
    let evaluatedCount = 0;
    for (const r of rows) {
      if (levelCounts[r.strength_level] !== undefined) {
        levelCounts[r.strength_level] = Number(r.count);
      }
      evaluatedCount += Number(r.count);
    }

    return {
      evaluated_cases_count: evaluatedCount,
      strong_evidence_count: levelCounts.STRONG,
      moderate_evidence_count: levelCounts.MODERATE,
      weak_evidence_count: levelCounts.WEAK,
    };
  }

  /**
   * Retrieve aggregated loss overview across user's cases.
   */
  static async getLossOverview(userId, connection = null) {
    const client = connection || pool;
    const query = `
      SELECT
        COUNT(*) AS calculated_cases_count,
        COALESCE(SUM(lc.net_loss), 0) AS total_net_loss,
        COALESCE(SUM(lc.total_estimated_claim), 0) AS total_estimated_claim
      FROM (
        SELECT l1.case_id, l1.net_loss, l1.total_estimated_claim
        FROM case_loss_calculations l1
        INNER JOIN (
          SELECT case_id, MAX(id) AS max_id
          FROM case_loss_calculations
          GROUP BY case_id
        ) l2 ON l1.id = l2.max_id
        INNER JOIN cases c ON c.id = l1.case_id
        WHERE c.user_id = ?
      ) lc
    `;

    const [rows] = await client.query(query, [userId]);
    return {
      calculated_cases_count: Number(rows[0].calculated_cases_count || 0),
      total_net_loss_inr: Number(rows[0].total_net_loss || 0),
      total_estimated_claim_inr: Number(rows[0].total_estimated_claim || 0),
    };
  }

  /**
   * Retrieve recent timeline activity feed for user's cases with pagination.
   */
  static async getActivityFeed(userId, { page = 1, limit = 10 } = {}, connection = null) {
    const client = connection || pool;
    const offset = (page - 1) * limit;

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM case_timeline_events cte
      INNER JOIN cases c ON c.id = cte.case_id
      WHERE c.user_id = ?
    `;
    const [countResult] = await client.query(countQuery, [userId]);
    const total = Number(countResult[0].total || 0);

    const query = `
      SELECT
        cte.id,
        cte.case_id,
        c.title AS case_title,
        cte.event_date,
        cte.title,
        cte.description,
        cte.source_type,
        cte.document_id,
        cte.created_at
      FROM case_timeline_events cte
      INNER JOIN cases c ON c.id = cte.case_id
      WHERE c.user_id = ?
      ORDER BY cte.event_date DESC, cte.created_at DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await client.query(query, [userId, Number(limit), Number(offset)]);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      activity: rows.map((r) => ({
        id: String(r.id),
        case_id: String(r.case_id),
        case_title: r.case_title,
        event_date: r.event_date,
        title: r.title,
        description: r.description,
        source_type: r.source_type,
        document_id: r.document_id ? String(r.document_id) : null,
        created_at: r.created_at,
      })),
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
}

module.exports = DashboardModel;
