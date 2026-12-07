const { errorResponse } = require('../utils/response');

/**
 * Reusable Role Authorization Middleware.
 *
 * Guarantees:
 * - Requires authenticated user context on req.user.
 * - Asserts that req.user.role matches one of the explicitly allowed roles.
 * - Enforces least privilege: An ADMIN role does not grant automatic access to private
 *   consumer cases or documents without explicit endpoint authorization.
 * - Advisor privileges remain unimplemented pending client-advisor consent model.
 *
 * @param {...string} allowedRoles - List of permitted roles (e.g. 'ADMIN', 'CONSUMER')
 * @returns {import('express').RequestHandler}
 */
function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    // 1. Ensure user has been authenticated
    if (!req.user || !req.user.role) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Authentication required before verifying permissions.',
        error: 'UNAUTHORIZED',
      });
    }

    // 2. Check if user's role is in the allowed list
    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(res, {
        statusCode: 403,
        message: 'Forbidden: You do not possess the required permissions to access this resource.',
        error: 'FORBIDDEN_ROLE',
      });
    }

    return next();
  };
}

module.exports = {
  authorizeRole,
};
