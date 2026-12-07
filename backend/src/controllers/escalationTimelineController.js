const EscalationTimelineService = require('../services/escalationTimelineService');
const { formatSuccess, formatError } = require('../utils/response');

/**
 * Controller for Automatic Escalation Timeline.
 */
class EscalationTimelineController {
  /**
   * GET /api/cases/:id/escalation-timeline
   */
  static async getCaseEscalationTimeline(req, res, next) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;

      const timeline = await EscalationTimelineService.getEscalationTimeline(caseId, userId);
      return res.status(200).json(formatSuccess('Escalation timeline retrieved successfully.', timeline));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }

  /**
   * POST /api/cases/:id/escalation/recalculate
   */
  static async recalculateCaseEscalation(req, res, next) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;
      const { as_of_date } = req.body;

      const timeline = await EscalationTimelineService.recalculateTimeline(caseId, userId, { as_of_date });
      return res.status(200).json(formatSuccess('Escalation timeline recalculated successfully.', timeline));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }
}

module.exports = EscalationTimelineController;
