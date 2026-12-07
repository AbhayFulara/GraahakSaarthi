const express = require('express');
const router = express.Router();
const SimulatorController = require('../controllers/simulatorController');
const { authenticateToken } = require('../middleware/authMiddleware');
const {
  validateSimulatorEvaluate,
  validateSimulationId,
} = require('../validators/simulatorValidator');

// All simulator endpoints require valid JWT authentication
router.use(authenticateToken);

/**
 * @route   POST /api/simulator/evaluate
 * @desc    Evaluate hypothetical scenario and return comparison
 * @access  Private
 */
router.post('/evaluate', validateSimulatorEvaluate, SimulatorController.evaluateSimulation);

/**
 * @route   GET /api/simulator/:simulationId
 * @desc    Retrieve a previously generated simulation by ID
 * @access  Private (Owner only)
 */
router.get('/:simulationId', validateSimulationId, SimulatorController.getSimulationById);

module.exports = router;
