const { formatError } = require('../utils/response');

const ALLOWED_SECTORS = [
  'BANKING',
  'INSURANCE',
  'TELECOM',
  'REAL_ESTATE',
  'FOOD',
  'AIR_TRAVEL',
  'ECOMMERCE',
  'E_COMMERCE',
  'GENERAL',
];

/**
 * Validation middleware for What-if Case Simulator.
 */
function validateSimulatorEvaluate(req, res, next) {
  const { case_id, scenario_inputs } = req.body;
  const errors = [];

  // Maximum payload size sanity check
  if (JSON.stringify(req.body).length > 20000) {
    return res.status(400).json(formatError('Simulation payload exceeds maximum permitted size of 20KB.', 400, 'PAYLOAD_TOO_LARGE'));
  }

  // Validate case_id if present
  if (case_id !== undefined && case_id !== null) {
    if (typeof case_id !== 'string' && typeof case_id !== 'number') {
      errors.push('Field "case_id" must be a valid numerical identifier or string.');
    }
  }

  // scenario_inputs validation
  if (!scenario_inputs || typeof scenario_inputs !== 'object' || Array.isArray(scenario_inputs)) {
    errors.push('Field "scenario_inputs" is required and must be an object containing hypothetical parameters.');
    return res.status(400).json(formatError('Simulator validation failed', 400, 'VALIDATION_ERROR', errors));
  }

  // If case_id is omitted (standalone simulation), minimum required fields are sector and issue_category
  if (!case_id) {
    if (!scenario_inputs.sector || typeof scenario_inputs.sector !== 'string' || scenario_inputs.sector.trim().length === 0) {
      errors.push('For standalone simulations without a case_id, "scenario_inputs.sector" is required.');
    }
    if (!scenario_inputs.issue_category || typeof scenario_inputs.issue_category !== 'string' || scenario_inputs.issue_category.trim().length === 0) {
      errors.push('For standalone simulations without a case_id, "scenario_inputs.issue_category" is required.');
    }
  }

  // Validate sector if supplied
  if (scenario_inputs.sector) {
    const normSec = String(scenario_inputs.sector).trim().toUpperCase();
    if (!ALLOWED_SECTORS.includes(normSec)) {
      errors.push(`Invalid sector "${scenario_inputs.sector}". Allowed sectors: ${ALLOWED_SECTORS.join(', ')}.`);
    }
  }

  // Validate dates in scenario_inputs
  const dateFields = ['contact_date', 'cause_of_action_date', 'last_communication_date', 'as_of_date'];
  for (const df of dateFields) {
    if (scenario_inputs[df] !== undefined && scenario_inputs[df] !== null) {
      if (typeof scenario_inputs[df] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(scenario_inputs[df]) || isNaN(Date.parse(scenario_inputs[df]))) {
        errors.push(`Field "scenario_inputs.${df}" must be a valid ISO date in YYYY-MM-DD format.`);
      }
    }
  }

  // Validate booleans
  const boolFields = [
    'provider_contacted',
    'provider_response_received',
    'has_written_proof_of_complaint',
    'is_matter_in_court_or_arbitration',
    'is_previous_ombudsman_decision_exists',
  ];
  for (const bf of boolFields) {
    if (scenario_inputs[bf] !== undefined && typeof scenario_inputs[bf] !== 'boolean') {
      errors.push(`Field "scenario_inputs.${bf}" must be a boolean.`);
    }
  }

  if (scenario_inputs.response_satisfactory !== undefined && scenario_inputs.response_satisfactory !== null && typeof scenario_inputs.response_satisfactory !== 'boolean') {
    errors.push('Field "scenario_inputs.response_satisfactory" must be a boolean or null.');
  }

  // Validate numeric amounts
  if (scenario_inputs.consideration_amount !== undefined && scenario_inputs.consideration_amount !== null) {
    const num = Number(scenario_inputs.consideration_amount);
    if (isNaN(num) || num < 0) {
      errors.push('Field "scenario_inputs.consideration_amount" must be a non-negative number.');
    }
  }

  // Anti-spoofing: Delete and strip client-supplied privilege / bypass fields
  const forbiddenKeys = [
    'maintainability_confirmed',
    'is_verified',
    'verification_status',
    'verified_by',
    'journey_state',
    'current_stage',
    'user_id',
    'role',
  ];
  for (const fk of forbiddenKeys) {
    if (scenario_inputs[fk] !== undefined) {
      delete scenario_inputs[fk];
    }
    if (req.body[fk] !== undefined) {
      delete req.body[fk];
    }
  }

  if (errors.length > 0) {
    return res.status(400).json(formatError('Simulator validation failed', 400, 'VALIDATION_ERROR', errors));
  }

  next();
}

function validateSimulationId(req, res, next) {
  const { simulationId } = req.params;
  if (!simulationId || (typeof simulationId !== 'string' && typeof simulationId !== 'number') || String(simulationId).trim().length === 0) {
    return res.status(400).json(formatError('Invalid simulation identifier provided.', 400, 'VALIDATION_ERROR'));
  }
  next();
}

module.exports = {
  validateSimulatorEvaluate,
  validateSimulationId,
};
