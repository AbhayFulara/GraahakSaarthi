const express = require('express');
const router = express.Router();
const RouteEngineController = require('../controllers/routeEngineController');
const { validateEvaluateRoute } = require('../validators/routeEngineValidator');
const { authenticateToken } = require('../middleware/authMiddleware');

/**
 * Conditional authentication middleware:
 * If Authorization header is present, extracts authenticated user context.
 * If absent, proceeds unauthenticated (RouteEngineService rejects if case_id was passed without auth).
 */
function optionalAuthenticateToken(req, res, next) {
  if (req.headers.authorization && req.headers.authorization.trim().length > 0) {
    return authenticateToken(req, res, next);
  }
  return next();
}

// --- India Consumer Route Engine APIs (Phase 1) ---

// POST /api/route-engine/evaluate - Evaluate grievance route for sector and issue
router.post(
  '/evaluate',
  optionalAuthenticateToken,
  validateEvaluateRoute,
  RouteEngineController.evaluateRoute
);

// GET /api/route-engine/catalogue - Public catalogue of supported sectors and grievance categories
router.get(
  '/catalogue',
  RouteEngineController.getCatalogue
);

module.exports = router;
