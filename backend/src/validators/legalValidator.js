const { errorResponse } = require('../utils/response');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

const VALID_VERIFICATION_STATUSES = new Set([
  'VERIFIED',
  'DRAFT_UNVERIFIED',
  'SUPERSEDED',
  'REPEALED',
]);

/**
 * Validates :ruleId parameter in legal routes.
 */
function validateRuleId(req, res, next) {
  const { ruleId } = req.params;
  if (!ruleId || typeof ruleId !== 'string' || ruleId.trim().length === 0) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Parameter ruleId is required and must be a non-empty string or identifier.',
      error: 'INVALID_RULE_ID',
    });
  }
  req.params.ruleId = ruleId.trim();
  return next();
}

/**
 * Validates :versionId parameter in legal routes.
 */
function validateVersionId(req, res, next) {
  const { versionId } = req.params;
  if (!versionId || !POSITIVE_INT_REGEX.test(String(versionId).trim())) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Parameter versionId must be a positive integer identifier.',
      error: 'INVALID_VERSION_ID',
    });
  }
  req.params.versionId = String(versionId).trim();
  return next();
}

/**
 * Validates query parameters for legal rules and versions.
 */
function validateLegalQuery(req, res, next) {
  const { sector, issue_category, authority, rule_type, verification_status, as_of_date } = req.query;
  const errors = [];

  if (verification_status && !VALID_VERIFICATION_STATUSES.has(verification_status.toUpperCase())) {
    errors.push(`verification_status must be one of: ${Array.from(VALID_VERIFICATION_STATUSES).join(', ')}`);
  }

  if (as_of_date && (!DATE_REGEX.test(as_of_date) || isNaN(Date.parse(as_of_date)))) {
    errors.push('as_of_date must be a valid date in YYYY-MM-DD format.');
  }

  if (errors.length > 0) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Invalid query parameters.',
      errors,
    });
  }

  req.validatedQuery = {
    sector: sector ? sector.trim().toUpperCase() : undefined,
    issue_category: issue_category ? issue_category.trim().toUpperCase() : undefined,
    authority: authority ? authority.trim() : undefined,
    rule_type: rule_type ? rule_type.trim().toUpperCase() : undefined,
    verification_status: verification_status ? verification_status.toUpperCase() : undefined,
    as_of_date: as_of_date ? as_of_date.trim() : undefined,
  };

  return next();
}

module.exports = {
  validateRuleId,
  validateVersionId,
  validateLegalQuery,
};
