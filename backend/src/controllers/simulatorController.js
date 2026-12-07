const SimulatorService = require('../services/simulatorService');
const { formatSuccess, formatError } = require('../utils/response');

/**
 * Controller for What-if Case Simulator endpoints.
 */
class SimulatorController {
  /**
   * POST /api/simulator/evaluate
   * Evaluate hypothetical scenario and compare with baseline facts.
   */
  static async evaluateSimulation(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const { case_id, scenario_inputs } = req.body;

      const result = await SimulatorService.evaluateSimulation({
        userId,
        caseId: case_id || null,
        scenarioInputs: scenario_inputs,
      });

      return res.status(200).json(formatSuccess('Simulation evaluated successfully.', result));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }

  /**
   * GET /api/simulator/:simulationId
   * Retrieve a previously generated simulation by ID.
   */
  static async getSimulationById(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const { simulationId } = req.params;

      const result = await SimulatorService.getSimulationById(simulationId, userId);
      return res.status(200).json(formatSuccess('Simulation retrieved successfully.', result));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }

  /**
   * GET /api/cases/:id/simulations
   * Retrieve all simulations associated with a specific case.
   */
  static async getSimulationsForCase(req, res, next) {
    try {
      const userId = req.user && req.user.id;
      const caseId = req.params.id;

      const result = await SimulatorService.getSimulationsForCase(caseId, userId);
      return res.status(200).json(formatSuccess('Case simulations retrieved successfully.', result));
    } catch (error) {
      if (error.statusCode) {
        return res.status(error.statusCode).json(formatError(error.message, error.statusCode));
      }
      return next(error);
    }
  }
}

module.exports = SimulatorController;
