const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const jwtConfig = require('../config/jwt');
const { errorResponse } = require('../utils/response');

/**
 * Express middleware to authenticate requests using JWT Bearer tokens.
 *
 * Guarantees:
 * - Reads Bearer token from the standard Authorization header.
 * - Enforces pinned HS256 algorithm, issuer, and audience claims.
 * - Treats subject user ID (sub) strictly as a string, preserving 64-bit BIGINT precision.
 * - Verifies user existence and is_active status in the database.
 * - Asserts token_version matches active database state (enables immediate session revocation).
 * - Sets a sanitized user profile on req.user without credentials or internal fields.
 * - Returns uniform HTTP 401 responses without leaking internal error details.
 */
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers['authorization'];

    // 1. Verify presence and format of Authorization header
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Authentication required. Missing or malformed Bearer token.',
        error: 'UNAUTHORIZED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Authentication required. Empty Bearer token provided.',
        error: 'UNAUTHORIZED',
      });
    }

    // 2. Cryptographically verify token signature, expiry, issuer, and audience
    let decoded;
    try {
      decoded = jwt.verify(
        token,
        jwtConfig.getJwtSecret(),
        jwtConfig.verifyOptions
      );
    } catch (jwtError) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Invalid or expired authentication token.',
        error: 'TOKEN_INVALID',
      });
    }

    // 3. Validate subject claim (must be non-empty string ID)
    if (!decoded.sub || typeof decoded.sub !== 'string') {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Invalid token subject claim.',
        error: 'TOKEN_INVALID',
      });
    }

    // 4. Retrieve user from database (preserving string BIGINT ID)
    const user = await UserModel.findById(decoded.sub);
    if (!user) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'User account is inactive or no longer exists.',
        error: 'ACCOUNT_INACTIVE',
      });
    }

    // 5. Verify account is active
    if (!user.is_active) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'User account is inactive or no longer exists.',
        error: 'ACCOUNT_INACTIVE',
      });
    }

    // 6. Verify token_version matches database (session revocation check)
    if (Number(decoded.token_version) !== Number(user.token_version)) {
      return errorResponse(res, {
        statusCode: 401,
        message: 'Authentication session has been revoked. Please log in again.',
        error: 'SESSION_REVOKED',
      });
    }

    // 7. Attach sanitized user context to request
    req.user = {
      id: String(user.id),
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    };

    return next();
  } catch (error) {
    return next(error); // Express 5 native async error delegation
  }
}

/**
 * Express middleware for optional authentication.
 * If Authorization header is provided, cryptographically authenticates the token.
 * If omitted, proceeds with req.user = null.
 */
async function optionalAuthenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (authHeader && typeof authHeader === 'string' && authHeader.trim().length > 0) {
    return authenticateToken(req, res, next);
  }
  req.user = null;
  return next();
}

module.exports = {
  authenticateToken,
  optionalAuthenticateToken,
};
