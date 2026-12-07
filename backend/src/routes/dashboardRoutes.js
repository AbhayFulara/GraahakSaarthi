const express = require('express');
const router = express.Router();
const DashboardController = require('../controllers/dashboardController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validateDashboardPagination } = require('../validators/dashboardValidator');

// All dashboard endpoints require valid JWT authentication
router.use(authenticateToken);

/**
 * @route   GET /api/dashboard
 * @desc    Get aggregated dashboard overview for the authenticated consumer
 * @access  Private (Owner only)
 */
router.get('/', DashboardController.getDashboard);

/**
 * @route   GET /api/dashboard/cases
 * @desc    Get paginated cases list for the authenticated consumer
 * @access  Private (Owner only)
 */
router.get('/cases', validateDashboardPagination, DashboardController.getDashboardCases);

/**
 * @route   GET /api/dashboard/activity
 * @desc    Get paginated activity feed for the authenticated consumer
 * @access  Private (Owner only)
 */
router.get('/activity', validateDashboardPagination, DashboardController.getDashboardActivity);

/**
 * @route   GET /api/dashboard/summary
 * @desc    Get high-level summary KPIs and breakdowns
 * @access  Private (Owner only)
 */
router.get('/summary', DashboardController.getDashboardSummary);

module.exports = router;
