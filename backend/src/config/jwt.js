require('dotenv').config();

const MIN_SECRET_LENGTH = 32;

/**
 * Validates and retrieves the JWT secret from environment variables.
 * Enforces cryptographic strength across all environments with zero fallback secrets.
 * Never logs the secret value, hash, or byte representation.
 *
 * @returns {string} The validated high-entropy JWT secret
 */
function getValidatedJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || typeof secret !== 'string' || secret.trim().length === 0) {
    throw new Error(
      'FATAL CONFIGURATION ERROR: JWT_SECRET environment variable is required in all environments. No fallback secret is permitted.'
    );
  }

  if (secret.trim().length < MIN_SECRET_LENGTH) {
    throw new Error(
      `FATAL CONFIGURATION ERROR: JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters long. Current secret does not meet minimum cryptographic entropy requirements.`
    );
  }

  return secret.trim();
}

// Fail fast on module load if environment configuration is invalid
const jwtSecret = getValidatedJwtSecret();

/**
 * Pinned JWT signing options.
 * Enforces HS256, standard issuer, audience, and configurable expiration.
 */
const signOptions = Object.freeze({
  algorithm: 'HS256',
  expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  issuer: 'graahak-saarthi-backend',
  audience: 'graahak-saarthi-client',
});

/**
 * Pinned JWT verification options.
 * Strictly limits allowed algorithms to HS256 and asserts exact issuer and audience claims.
 */
const verifyOptions = Object.freeze({
  algorithms: ['HS256'],
  issuer: 'graahak-saarthi-backend',
  audience: 'graahak-saarthi-client',
  complete: false,
});

module.exports = {
  getJwtSecret: () => jwtSecret,
  signOptions,
  verifyOptions,
  MIN_SECRET_LENGTH,
};
