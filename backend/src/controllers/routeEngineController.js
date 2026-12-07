const RouteEngineService = require('../services/routeEngineService');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Controller for India Consumer Route Engine.
 */
class RouteEngineController {
  /**
   * POST /api/route-engine/evaluate
   * Evaluate consumer grievance route based on structured inputs.
   */
  static async evaluateRoute(req, res) {
    try {
      const { sector_code, issue_category_code, jurisdiction, case_id } = req.validatedBody;
      const userId = req.user ? req.user.id : null;

      const result = await RouteEngineService.evaluateRoute({
        sectorCode: sector_code,
        issueCategoryCode: issue_category_code,
        jurisdiction,
        caseId: case_id,
        userId,
      });

      return successResponse(res, {
        statusCode: 200,
        message: result.status === 'ROUTE_IDENTIFIED'
          ? 'Grievance route evaluated successfully.'
          : 'Grievance route requires review.',
        data: result,
      });
    } catch (error) {
      const status = error.statusCode || 500;
      if (status >= 500) {
        console.error('[RouteEngineController.evaluateRoute Error]:', error);
      }
      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Failed to evaluate grievance route.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/route-engine/catalogue
   * Retrieve catalogue of supported sectors, grievance issues, and authorities.
   */
  static async getCatalogue(req, res) {
    try {
      const catalogue = await RouteEngineService.getCatalogue();

      return successResponse(res, {
        statusCode: 200,
        message: 'Route catalogue retrieved successfully.',
        data: catalogue,
      });
    } catch (error) {
      console.error('[RouteEngineController.getCatalogue Error]:', error);
      return errorResponse(res, {
        statusCode: 500,
        message: 'Failed to retrieve route catalogue.',
        error: error.message,
      });
    }
  }
}

module.exports = RouteEngineController;
