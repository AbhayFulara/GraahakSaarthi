const { errorResponse } = require('../utils/response');

// Strict email regex complying with standard RFC 5322 subset
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Disallowed privilege / internal fields that client must never supply during registration
const FORBIDDEN_REGISTRATION_FIELDS = new Set([
  'role',
  'is_active',
  'token_version',
  'id',
  'created_at',
  'updated_at',
]);

const ALLOWED_REGISTRATION_FIELDS = new Set([
  'email',
  'password',
  'full_name',
  'phone_number',
  'consent_accepted',
]);

const ALLOWED_LOGIN_FIELDS = new Set([
  'email',
  'password',
]);

/**
 * Validates request body for user registration (POST /api/auth/register).
 *
 * Rules:
 * - Rejects any attempt to supply role, is_active, or token_version.
 * - Enforces email format, trimming, and lowercasing.
 * - Enforces password complexity (min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char).
 * - Strictly enforces bcrypt's maximum 72-byte input boundary (prevents silent truncation).
 * - Validates full_name (2-150 chars) and optional phone_number (10-15 digits).
 */
function validateRegister(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Request body must be a valid JSON object.',
      error: 'INVALID_REQUEST_BODY',
    });
  }

  const errors = [];

  // 1. Reject unexpected or privilege fields
  for (const field of Object.keys(req.body)) {
    if (FORBIDDEN_REGISTRATION_FIELDS.has(field)) {
      errors.push(`Field '${field}' is restricted and cannot be set during registration.`);
    } else if (!ALLOWED_REGISTRATION_FIELDS.has(field)) {
      errors.push(`Unexpected field '${field}' in request body.`);
    }
  }

  const { email, password, full_name, phone_number } = req.body;

  // 2. Validate email
  if (!email || typeof email !== 'string' || email.trim().length === 0) {
    errors.push('email is required and must be a valid email address.');
  } else {
    const trimmedEmail = email.trim();
    if (trimmedEmail.length > 255) {
      errors.push('email must not exceed 255 characters.');
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.push('email must be a valid, well-formed email address.');
    }
  }

  // 3. Validate password
  if (!password || typeof password !== 'string') {
    errors.push('password is required and must be a string.');
  } else {
    // Bcrypt 72-byte boundary validation
    const byteLength = Buffer.byteLength(password, 'utf8');
    if (byteLength > 72) {
      errors.push('password must not exceed 72 bytes in length (bcrypt limit).');
    } else if (password.length < 8) {
      errors.push('password must be at least 8 characters in length.');
    } else {
      if (!/[A-Z]/.test(password)) {
        errors.push('password must contain at least one uppercase letter (A-Z).');
      }
      if (!/[a-z]/.test(password)) {
        errors.push('password must contain at least one lowercase letter (a-z).');
      }
      if (!/[0-9]/.test(password)) {
        errors.push('password must contain at least one numeric digit (0-9).');
      }
      if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
        errors.push('password must contain at least one special character.');
      }
    }
  }

  // 4. Validate full_name
  if (!full_name || typeof full_name !== 'string' || full_name.trim().length === 0) {
    errors.push('full_name is required and must be a non-empty string.');
  } else if (full_name.trim().length < 2 || full_name.trim().length > 150) {
    errors.push('full_name must be between 2 and 150 characters.');
  }

  // 5. Validate phone_number (optional)
  if (phone_number !== undefined && phone_number !== null) {
    if (typeof phone_number !== 'string' || phone_number.trim().length === 0) {
      errors.push('phone_number must be a string if provided.');
    } else {
      const cleanPhone = phone_number.trim();
      // Allow optional leading +, followed by 10 to 15 digits
      if (!/^\+?[0-9]{10,15}$/.test(cleanPhone)) {
        errors.push('phone_number must be a valid phone number containing 10 to 15 digits.');
      }
    }
  }

  if (errors.length > 0) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Validation failed for registration.',
      errors,
    });
  }

  // Normalize inputs onto req.body for controller and service layers
  req.body.email = email.trim().toLowerCase();
  req.body.full_name = full_name.trim();
  if (phone_number) {
    req.body.phone_number = phone_number.trim();
  }

  return next();
}

/**
 * Validates request body for user login (POST /api/auth/login).
 *
 * Rules:
 * - Requires email and password.
 * - Rejects non-string and empty inputs.
 * - Does not reveal account existence through validation messages.
 */
function validateLogin(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Request body must be a valid JSON object.',
      error: 'INVALID_REQUEST_BODY',
    });
  }

  const errors = [];

  for (const field of Object.keys(req.body)) {
    if (!ALLOWED_LOGIN_FIELDS.has(field)) {
      errors.push(`Unexpected field '${field}' in request body.`);
    }
  }

  const { email, password } = req.body;

  if (!email || typeof email !== 'string' || email.trim().length === 0) {
    errors.push('email is required.');
  }

  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push('password is required.');
  }

  if (errors.length > 0) {
    return errorResponse(res, {
      statusCode: 400,
      message: 'Validation failed for login.',
      errors,
    });
  }

  // Normalize email onto req.body
  req.body.email = email.trim().toLowerCase();

  return next();
}

module.exports = {
  validateRegister,
  validateLogin,
  EMAIL_REGEX,
  FORBIDDEN_REGISTRATION_FIELDS,
  ALLOWED_REGISTRATION_FIELDS,
};
