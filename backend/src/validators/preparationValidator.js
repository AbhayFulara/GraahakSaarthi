const { sendError } = require('../utils/response');

/**
 * Validator for Consumer Commission Preparation Mode endpoints.
 */
function validatePreparationGenerate(req, res, next) {
  const caseId = req.params.id;
  if (!caseId || String(caseId).trim().length === 0) {
    return sendError(res, 400, 'Invalid or missing Case ID in URL parameters.');
  }
  next();
}

function validatePreparationLookup(req, res, next) {
  const prepId = req.params.preparationId;
  if (!prepId || String(prepId).trim().length === 0) {
    return sendError(res, 400, 'Invalid or missing preparationId parameter.');
  }
  next();
}

module.exports = {
  validatePreparationGenerate,
  validatePreparationLookup,
};
