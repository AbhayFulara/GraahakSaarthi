const LegalService = require('../services/legalService');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Controller for Law and Rule Version Tracking Endpoints.
 * All legal knowledge endpoints are read-only and publicly accessible.
 */
class LegalController {
  /**
   * GET /api/legal/rules
   * Retrieve list of legal rules with optional authority or rule_type filters.
   */
  static async getRules(req, res) {
    try {
      const filters = req.validatedQuery || req.query;
      const rules = await LegalService.getRules(filters);

      return successResponse(res, {
        statusCode: 200,
        message: 'Legal rules retrieved successfully.',
        data: rules,
      });
    } catch (error) {
      console.error('[LegalController.getRules Error]:', error);
      return errorResponse(res, {
        statusCode: error.statusCode || 500,
        message: error.message || 'Failed to retrieve legal rules.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/legal/rules/:ruleId
   * Retrieve details of a specific legal rule.
   */
  static async getRuleById(req, res) {
    try {
      const { ruleId } = req.params;
      const rule = await LegalService.getRuleById(ruleId);

      return successResponse(res, {
        statusCode: 200,
        message: 'Legal rule retrieved successfully.',
        data: rule,
      });
    } catch (error) {
      const status = error.statusCode || 500;
      if (status >= 500) {
        console.error('[LegalController.getRuleById Error]:', error);
      }
      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Failed to retrieve legal rule.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/legal/rules/:ruleId/versions
   * Retrieve all historical versions for a legal rule.
   */
  static async getRuleVersions(req, res) {
    try {
      const { ruleId } = req.params;
      const filters = req.validatedQuery || req.query;
      const versions = await LegalService.getRuleVersions(ruleId, filters);

      return successResponse(res, {
        statusCode: 200,
        message: 'Rule versions retrieved successfully.',
        data: versions,
      });
    } catch (error) {
      const status = error.statusCode || 500;
      if (status >= 500) {
        console.error('[LegalController.getRuleVersions Error]:', error);
      }
      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Failed to retrieve rule versions.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/legal/versions/current
   * Retrieve all currently effective, verified rule versions.
   */
  static async getCurrentVersions(req, res) {
    try {
      const filters = req.validatedQuery || req.query;
      const currentVersions = await LegalService.getCurrentVersions(filters);

      return successResponse(res, {
        statusCode: 200,
        message: 'Current verified rule versions retrieved successfully.',
        data: currentVersions,
      });
    } catch (error) {
      console.error('[LegalController.getCurrentVersions Error]:', error);
      return errorResponse(res, {
        statusCode: error.statusCode || 500,
        message: error.message || 'Failed to retrieve current rule versions.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/legal/versions/:versionId
   * Retrieve a specific rule version by version ID.
   */
  static async getVersionById(req, res) {
    try {
      const { versionId } = req.params;
      const version = await LegalService.getVersionById(versionId);

      return successResponse(res, {
        statusCode: 200,
        message: 'Legal rule version retrieved successfully.',
        data: version,
      });
    } catch (error) {
      const status = error.statusCode || 500;
      if (status >= 500) {
        console.error('[LegalController.getVersionById Error]:', error);
      }
      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Failed to retrieve rule version.',
        error: error.message,
      });
    }
  }
}

module.exports = LegalController;
