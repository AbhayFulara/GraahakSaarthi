const PreparationService = require('../services/preparationService');
const { sendSuccess, sendError } = require('../utils/response');

/**
 * Controller for Consumer Commission Preparation Mode.
 */
class PreparationController {
  /**
   * Generate and persist a preparation package for an owned case.
   * POST /api/cases/:id/preparation/generate
   */
  static async generatePreparation(req, res) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;

      const packageData = await PreparationService.generatePreparationPackage(caseId, userId);
      return sendSuccess(res, packageData, 201);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * List all preparation packages generated for an owned case.
   * GET /api/cases/:id/preparation
   */
  static async getCasePreparations(req, res) {
    try {
      const caseId = req.params.id;
      const userId = req.user.id;

      const packages = await PreparationService.getPreparationPackagesByCaseId(caseId, userId);
      return sendSuccess(res, { case_id: String(caseId), preparation_packages: packages });
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * Retrieve a specific preparation package by ID or reference.
   * GET /api/preparation/:preparationId
   */
  static async getPreparationById(req, res) {
    try {
      const preparationId = req.params.preparationId;
      const userId = req.user.id;

      const pkg = await PreparationService.getPreparationPackageById(preparationId, userId);
      return sendSuccess(res, pkg);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }

  /**
   * Retrieve only the evidence index for a specific preparation package.
   * GET /api/preparation/:preparationId/evidence-index
   */
  static async getPreparationEvidenceIndex(req, res) {
    try {
      const preparationId = req.params.preparationId;
      const userId = req.user.id;

      const evidenceData = await PreparationService.getPreparationEvidenceIndex(preparationId, userId);
      return sendSuccess(res, evidenceData);
    } catch (error) {
      const status = error.statusCode || 500;
      return sendError(res, status, error.message);
    }
  }
}

module.exports = PreparationController;
