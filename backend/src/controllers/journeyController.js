const JourneyService = require('../services/journeyService');
const { formatSuccess, formatError } = require('../utils/response');

/**
 * Controller for Complaint Journey Navigator.
 */
class JourneyController {
  /**
   * POST /api/journey/evaluate
   */
  static async evaluate(req, res, next) {
    try {
      const userId = req.user ? req.user.id : null;
      const {
        case_id,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
      } = req.body;

      const result = await JourneyService.evaluateJourney({
        case_id,
        user_id: userId,
        sector,
        issue_category,
        provider_name,
        provider_contacted,
        contact_date,
        provider_response_received,
        response_satisfactory,
        previous_complaint_reference,
        preferred_resolution,
        jurisdiction,
        consideration_amount,
      });

      return res.status(200).json(formatSuccess('Complaint journey evaluated successfully.', result));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }

  /**
   * GET /api/journey/:journeyId
   */
  static async getJourney(req, res, next) {
    try {
      const { journeyId } = req.params;
      const userId = req.user ? req.user.id : null;

      const journey = await JourneyService.getJourneyById(journeyId, userId);
      return res.status(200).json(formatSuccess('Complaint journey retrieved successfully.', journey));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }

  /**
   * PATCH /api/journey/:journeyId/progress
   */
  static async progressJourney(req, res, next) {
    try {
      const { journeyId } = req.params;
      const userId = req.user ? req.user.id : null;

      const result = await JourneyService.progressJourney(journeyId, req.body, userId);
      return res.status(200).json(formatSuccess('Complaint journey progressed successfully.', result));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }

  /**
   * GET /api/cases/:id/journey
   */
  static async getCaseJourney(req, res, next) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;

      const journey = await JourneyService.getJourneyByCaseId(caseId, userId);
      return res.status(200).json(formatSuccess('Case complaint journey retrieved successfully.', journey));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      next(error);
    }
  }
}

module.exports = JourneyController;
