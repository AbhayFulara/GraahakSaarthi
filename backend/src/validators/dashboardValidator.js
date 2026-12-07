const { formatError } = require('../utils/response');

/**
 * Validation middleware for Consumer Case Dashboard endpoints.
 */
function validateDashboardPagination(req, res, next) {
  const { page, limit, status } = req.query;
  const errors = [];

  if (page !== undefined) {
    const pageNum = Number(page);
    if (!Number.isInteger(pageNum) || pageNum < 1) {
      errors.push('Query parameter "page" must be a positive integer greater than or equal to 1.');
    }
  }

  if (limit !== undefined) {
    const limitNum = Number(limit);
    if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
      errors.push('Query parameter "limit" must be an integer between 1 and 100.');
    }
  }

  if (status !== undefined && status !== null && String(status).trim().length > 0) {
    const allowedStatuses = ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    if (!allowedStatuses.includes(String(status).trim().toUpperCase())) {
      errors.push(`Query parameter "status" must be one of: ${allowedStatuses.join(', ')}.`);
    }
  }

  if (errors.length > 0) {
    return res.status(400).json(formatError('Dashboard query validation failed', 400, 'VALIDATION_ERROR', errors));
  }

  next();
}

module.exports = {
  validateDashboardPagination,
};
