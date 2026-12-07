const express = require('express');
const router = express.Router();
const JourneyController = require('../controllers/journeyController');
const { authenticateToken, optionalAuthenticateToken } = require('../middleware/authMiddleware');
const {
  validateEvaluateJourney,
  validateJourneyId,
  validateProgressJourney,
} = require('../validators/journeyValidator');

/**
 * Complaint Journey Navigator Routes
 *
 * Base Path: /api/journey
 *
 * Access Control Model:
 * - POST /api/journey/evaluate: Accessible with optional authentication.
 *   Unauthenticated requests run statelessly for exploratory evaluation (journey_id: null).
 *   Authenticated requests persist the journey attached to req.user.id.
 *   If case_id is supplied, authentication and case ownership are strictly enforced.
 * - GET /api/journey/:journeyId: Requires valid JWT (authenticateToken).
 *   Database query strictly constrains by both journeyId and req.user.id (404 on mismatch).
 * - PATCH /api/journey/:journeyId/progress: Requires valid JWT (authenticateToken).
 *   Database mutation strictly constrains by both journeyId and req.user.id (404 on mismatch).
 */

// POST /api/journey/evaluate - Evaluate a complaint journey (stateless for guests, persisted for authenticated users)
router.post(
  '/evaluate',
  optionalAuthenticateToken,
  validateEvaluateJourney,
  JourneyController.evaluate
);

// GET /api/journey/:journeyId - Retrieve persistent journey details (owner only)
router.get(
  '/:journeyId',
  authenticateToken,
  validateJourneyId,
  JourneyController.getJourney
);

// PATCH /api/journey/:journeyId/progress - Update journey answers and advance state (owner only)
router.patch(
  '/:journeyId/progress',
  authenticateToken,
  validateJourneyId,
  validateProgressJourney,
  JourneyController.progressJourney
);

module.exports = router;
