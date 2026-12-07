const { formatError } = require('../utils/response');

/**
 * Validation middleware for Complaint Journey Navigator.
 */
function validateEvaluateJourney(req, res, next) {
  const {
    case_id,
    sector,
    issue_category,
    provider_contacted,
    contact_date,
    provider_response_received,
    response_satisfactory,
    consideration_amount,
  } = req.body;

  const errors = [];

  // Sector validation
  if (!sector || typeof sector !== 'string' || sector.trim().length === 0) {
    errors.push('Field "sector" is required and must be a valid sector name.');
  }

  // Issue category validation
  if (!issue_category || typeof issue_category !== 'string' || issue_category.trim().length === 0) {
    errors.push('Field "issue_category" is required.');
  }

  // Optional case_id validation
  if (case_id !== undefined && case_id !== null) {
    if (typeof case_id !== 'string' && typeof case_id !== 'number') {
      errors.push('Field "case_id" must be a valid numerical identifier or string.');
    }
  }

  // Provider contacted validation
  if (provider_contacted !== undefined && typeof provider_contacted !== 'boolean') {
    errors.push('Field "provider_contacted" must be a boolean.');
  }

  // Contact date validation
  if (contact_date !== undefined && contact_date !== null) {
    if (typeof contact_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(contact_date) || isNaN(Date.parse(contact_date))) {
      errors.push('Field "contact_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  // Cause of action date validation
  const { cause_of_action_date } = req.body;
  if (cause_of_action_date !== undefined && cause_of_action_date !== null) {
    if (typeof cause_of_action_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(cause_of_action_date) || isNaN(Date.parse(cause_of_action_date))) {
      errors.push('Field "cause_of_action_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  // Reject consumer attempts to set system-controlled journey_state or maintainability directly
  if (req.body.journey_state !== undefined) {
    delete req.body.journey_state;
  }
  if (req.body.maintainability_confirmed !== undefined) {
    delete req.body.maintainability_confirmed;
  }

  // Last communication date validation
  const { last_communication_date } = req.body;
  if (last_communication_date !== undefined && last_communication_date !== null) {
    if (typeof last_communication_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(last_communication_date) || isNaN(Date.parse(last_communication_date))) {
      errors.push('Field "last_communication_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  // Provider response received validation
  if (provider_response_received !== undefined && typeof provider_response_received !== 'boolean') {
    errors.push('Field "provider_response_received" must be a boolean.');
  }

  // Response satisfactory validation
  if (response_satisfactory !== undefined && response_satisfactory !== null && typeof response_satisfactory !== 'boolean') {
    errors.push('Field "response_satisfactory" must be a boolean or null.');
  }

  // Consideration amount validation
  if (consideration_amount !== undefined && consideration_amount !== null) {
    const num = Number(consideration_amount);
    if (isNaN(num) || num < 0) {
      errors.push('Field "consideration_amount" must be a non-negative number representing the value of goods or services paid as consideration.');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json(formatError('Journey evaluation validation failed', 400, 'VALIDATION_ERROR', errors));
  }

  next();
}

function validateJourneyId(req, res, next) {
  const { journeyId } = req.params;
  if (!journeyId || (typeof journeyId !== 'string' && typeof journeyId !== 'number') || String(journeyId).trim().length === 0) {
    return res.status(400).json(formatError('Invalid or missing journeyId parameter', 400, 'INVALID_PARAMETER'));
  }
  next();
}

function validateProgressJourney(req, res, next) {
  const {
    provider_contacted,
    contact_date,
    cause_of_action_date,
    provider_response_received,
    response_satisfactory,
    consideration_amount,
  } = req.body;

  const errors = [];

  // Reject consumer attempts to set system-controlled journey_state or maintainability directly
  if (req.body.journey_state !== undefined) {
    delete req.body.journey_state;
  }
  if (req.body.maintainability_confirmed !== undefined) {
    delete req.body.maintainability_confirmed;
  }

  // Last communication date validation
  const { last_communication_date } = req.body;
  if (last_communication_date !== undefined && last_communication_date !== null) {
    if (typeof last_communication_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(last_communication_date) || isNaN(Date.parse(last_communication_date))) {
      errors.push('Field "last_communication_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  if (provider_contacted !== undefined && typeof provider_contacted !== 'boolean') {
    errors.push('Field "provider_contacted" must be a boolean.');
  }

  if (contact_date !== undefined && contact_date !== null) {
    if (typeof contact_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(contact_date) || isNaN(Date.parse(contact_date))) {
      errors.push('Field "contact_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  if (cause_of_action_date !== undefined && cause_of_action_date !== null) {
    if (typeof cause_of_action_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(cause_of_action_date) || isNaN(Date.parse(cause_of_action_date))) {
      errors.push('Field "cause_of_action_date" must be a valid ISO date in YYYY-MM-DD format.');
    }
  }

  if (provider_response_received !== undefined && typeof provider_response_received !== 'boolean') {
    errors.push('Field "provider_response_received" must be a boolean.');
  }

  if (response_satisfactory !== undefined && response_satisfactory !== null && typeof response_satisfactory !== 'boolean') {
    errors.push('Field "response_satisfactory" must be a boolean or null.');
  }

  if (consideration_amount !== undefined && consideration_amount !== null) {
    const num = Number(consideration_amount);
    if (isNaN(num) || num < 0) {
      errors.push('Field "consideration_amount" must be a non-negative number.');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json(formatError('Journey progress validation failed', 400, 'VALIDATION_ERROR', errors));
  }

  next();
}

module.exports = {
  validateEvaluateJourney,
  validateJourneyId,
  validateProgressJourney,
};
