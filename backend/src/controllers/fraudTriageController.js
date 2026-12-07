const FraudTriageService = require('../services/fraudTriageService');
const { sendSuccess, sendError } = require('../utils/response');

/**
 * Controller for Scam / Fraud Triage.
 */
class FraudTriageController {
  /**
   * Evaluate a fraud incident and persist triage record.
   * POST /api/fraud-triage
   */
  static async evaluateTriage(req, res) {
    try {
      const userId = req.user ? req.user.id : null;
      const caseId = req.body.case_id || null;
      const intakeData = req.body.intake_data || req.body;

      if (!userId) {
        return sendError(res, 401, 'Authentication required to evaluate and persist fraud triage.');
      }

      const result = await FraudTriageService.evaluateFraudTriage({
        userId,
        caseId,
        intakeData,
      });

      return sendSuccess(res, result, 201);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * Retrieve a specific fraud triage record by ID or reference.
   * GET /api/fraud-triage/:triageId
   */
  static async getTriageById(req, res) {
    try {
      const triageId = req.params.triageId;
      const userId = req.user.id;

      const record = await FraudTriageService.getTriageRecordById(triageId, userId);
      return sendSuccess(res, record);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * List all fraud triage records for an owned case.
   * GET /api/cases/:id/fraud-triage
   */
  static async getCaseTriage(req, res) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;

      const records = await FraudTriageService.getTriageRecordsByCaseId(caseId, userId);
      return sendSuccess(res, { case_id: String(caseId), fraud_triage_records: records });
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * Update an existing fraud triage record.
   * PATCH /api/fraud-triage/:triageId
   */
  static async updateTriage(req, res) {
    try {
      const triageId = req.params.triageId;
      const userId = req.user.id;
      const updateFields = req.body;

      const updated = await FraudTriageService.updateTriageRecord(triageId, userId, updateFields);
      return sendSuccess(res, updated);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }
}

module.exports = FraudTriageController;
