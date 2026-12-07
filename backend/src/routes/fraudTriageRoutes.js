const express = require('express');
const router = express.Router();
const FraudTriageController = require('../controllers/fraudTriageController');
const { authenticateToken } = require('../middleware/authMiddleware');
const {
  validateFraudTriageEvaluate,
  validateFraudTriageUpdate,
} = require('../validators/fraudTriageValidator');

// Protect all fraud triage routes with JWT authentication
router.use(authenticateToken);

// POST /api/fraud-triage - Evaluate and persist fraud triage
router.post('/', validateFraudTriageEvaluate, FraudTriageController.evaluateTriage);

// GET /api/fraud-triage/:triageId - Retrieve fraud triage record
router.get('/:triageId', FraudTriageController.getTriageById);

// PATCH /api/fraud-triage/:triageId - Update fraud triage record
router.patch('/:triageId', validateFraudTriageUpdate, FraudTriageController.updateTriage);

module.exports = router;
