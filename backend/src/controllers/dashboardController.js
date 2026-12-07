const DashboardService = require('../services/dashboardService');
const { formatSuccess, formatError } = require('../utils/response');

/**
 * Controller for Consumer Case Dashboard endpoints.
 */
class DashboardController {
  /**
   * GET /api/dashboard
   * Aggregated dashboard overview for the authenticated consumer.
   */
  static async getDashboard(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const { as_of_date } = req.query;

      const data = await DashboardService.getDashboard(userId, { as_of_date });
      return res.status(200).json(formatSuccess('Dashboard data retrieved successfully.', data));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }

  /**
   * GET /api/dashboard/cases
   * Paginated cases list enriched with journey state and quick actions.
   */
  static async getDashboardCases(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const { page, limit, status, issue_category } = req.query;

      const data = await DashboardService.getDashboardCases(userId, {
        page,
        limit,
        status,
        issue_category,
      });

      return res.status(200).json(formatSuccess('Dashboard cases retrieved successfully.', data.cases, {
        pagination: data.pagination,
      }));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }

  /**
   * GET /api/dashboard/activity
   * Paginated recent timeline and case activity feed.
   */
  static async getDashboardActivity(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const { page, limit } = req.query;

      const data = await DashboardService.getDashboardActivity(userId, { page, limit });
      return res.status(200).json(formatSuccess('Dashboard activity retrieved successfully.', data.activity, {
        pagination: data.pagination,
      }));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }

  /**
   * GET /api/dashboard/summary
   * High-level KPI counts and status distribution.
   */
  static async getDashboardSummary(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const data = await DashboardService.getDashboardSummary(userId);
      return res.status(200).json(formatSuccess('Dashboard summary retrieved successfully.', data));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }
}

module.exports = DashboardController;
