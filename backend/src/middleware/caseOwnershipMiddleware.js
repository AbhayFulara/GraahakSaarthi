const CaseModel = require('../models/caseModel');
const { errorResponse } = require('../utils/response');

/**
 * Route-level Case Ownership Authorization Middleware.
 *
 * Guarantees:
 * - Enforces that req.user.id exists (set by authenticateToken).
 * - Extracts caseId from req.params.id.
 * - Executes owner-scoped database query: WHERE id = ? AND user_id = ?
 * - If no matching case exists for this user, returns 404 Not Found (protects against IDOR enumeration).
 * - Legacy unassigned cases (user_id IS NULL) strictly return 404 Not Found.
 * - ADMIN users do not automatically bypass ownership checks.
 * - Attaches verified case to req.case for downstream handlers.
 */
async function authorizeCaseOwnership(req, res, next) {
  try {
    const caseId = req.params.id;
    if (!caseId) {
      return next();
    }

    if (!req.user || !req.user.id) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Authentication required to access case resources.',
        error: 'UNAUTHORIZED',
      });
    }

    const caseRecord = await CaseModel.findByIdAndUserId(caseId, req.user.id);
    if (!caseRecord) {
      return errorResponse(res, {
        statusCode: 404,
        message: `Case with ID ${caseId} not found.`,
        error: 'CASE_NOT_FOUND',
      });
    }

    req.case = caseRecord;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  authorizeCaseOwnership,
};
