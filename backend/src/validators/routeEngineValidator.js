const { errorResponse } = require('../utils/response');

const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

/**
 * Validates request body for evaluating a consumer grievance route.
 */
function validateEvaluateRoute(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Request body must be a valid JSON object.',
      error: 'INVALID_REQUEST_BODY',
    });
  }

  const { sector_code, issue_category_code, jurisdiction, case_id } = req.body;
  const errors = [];

  // sector_code: required, non-empty string
  if (!sector_code || typeof sector_code !== 'string' || sector_code.trim().length === 0) {
    errors.push('sector_code is required and must be a non-empty string (e.g. BANKING, INSURANCE, TELECOM).');
  }

  // issue_category_code: required, non-empty string
  if (!issue_category_code || typeof issue_category_code !== 'string' || issue_category_code.trim().length === 0) {
    errors.push('issue_category_code is required and must be a non-empty string (e.g. UNAUTHORISED_TRANSACTION, CLAIM_REJECTION).');
  }

  // jurisdiction: optional string
  if (jurisdiction !== undefined && (typeof jurisdiction !== 'string' || jurisdiction.trim().length === 0)) {
    errors.push('jurisdiction, if provided, must be a non-empty string.');
  }

  // case_id: optional integer or numeric string
  if (case_id !== undefined && case_id !== null && !POSITIVE_INT_REGEX.test(String(case_id).trim())) {
    errors.push('case_id, if provided, must be a valid positive integer.');
  }

  if (errors.length > 0) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Validation failed for route evaluation request.',
      errors,
    });
  }

  req.validatedBody = {
    sector_code: sector_code.trim().toUpperCase(),
    issue_category_code: issue_category_code.trim().toUpperCase(),
    jurisdiction: jurisdiction ? jurisdiction.trim().toUpperCase() : 'INDIA',
    case_id: case_id !== undefined && case_id !== null ? String(case_id).trim() : null,
  };

  return next();
}

module.exports = {
  validateEvaluateRoute,
};
