const express = require('express');
const router = express.Router();
const PreparationController = require('../controllers/preparationController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { validatePreparationLookup } = require('../validators/preparationValidator');

// Protect all preparation routes with JWT authentication
router.use(authenticateToken);

// GET /api/preparation/:preparationId - Retrieve preparation package
router.get('/:preparationId', validatePreparationLookup, PreparationController.getPreparationById);

// GET /api/preparation/:preparationId/evidence-index - Retrieve evidence index
router.get('/:preparationId/evidence-index', validatePreparationLookup, PreparationController.getPreparationEvidenceIndex);

module.exports = router;
