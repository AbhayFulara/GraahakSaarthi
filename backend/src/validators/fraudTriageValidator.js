const { sendError } = require('../utils/response');

const PROHIBITED_KEYS = new Set([
  'otp',
  'pin',
  'cvv',
  'cvc',
  'cid',
  'password',
  'pwd',
  'upi_pin',
  'upipin',
  'full_card_number',
  'fullcardnumber',
  'card_number',
  'cardnumber',
  'recovery_code',
  'recoverycode',
  'secret',
]);

const CARD_NUMBER_REGEX = /\b\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}\b/;

/**
 * Recursively inspect payload for prohibited authentication credentials.
 */
function containsSensitiveAuthData(obj) {
  if (!obj || typeof obj !== 'object') return false;

  for (const [key, value] of Object.entries(obj)) {
    const normKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      PROHIBITED_KEYS.has(normKey) ||
      normKey.endsWith('otp') ||
      normKey.endsWith('pin') ||
      normKey.endsWith('cvv') ||
      normKey.endsWith('password')
    ) {
      return true;
    }

    if (typeof value === 'string') {
      // Check for raw 16-digit card patterns
      if (CARD_NUMBER_REGEX.test(value)) {
        return true;
      }
    } else if (typeof value === 'object' && value !== null) {
      if (containsSensitiveAuthData(value)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Strip client-supplied privilege / override fields to prevent spoofing.
 */
function sanitizePrivilegeFields(obj) {
  if (!obj || typeof obj !== 'object') return;
  const privilegeFields = [
    'severity',
    'urgency',
    'is_verified',
    'verification_status',
    'liability_status',
    'zero_liability_eligible',
    'reimbursement_guaranteed',
  ];

  for (const field of privilegeFields) {
    delete obj[field];
  }
}

/**
 * Validate Fraud Triage evaluation intake.
 */
function validateFraudTriageEvaluate(req, res, next) {
  if (!req.body || typeof req.body !== 'object') {
    return sendError(res, 400, 'Invalid request body. JSON payload is required.');
  }

  // 1. Check for sensitive authentication credentials
  if (containsSensitiveAuthData(req.body)) {
    return sendError(
      res,
      400,
      'Security Violation: Sensitive authentication credentials (OTPs, PINs, CVVs, passwords, full card numbers) must never be shared or stored in GraahakSaarthi.'
    );
  }

  // 2. Strip client-supplied spoofed fields
  sanitizePrivilegeFields(req.body);
  if (req.body.intake_data && typeof req.body.intake_data === 'object') {
    sanitizePrivilegeFields(req.body.intake_data);
  }

  const intake = req.body.intake_data || req.body;
  const errors = [];

  // 3. Category Validation
  if (intake.incident_category) {
    if (typeof intake.incident_category !== 'string' || intake.incident_category.trim().length === 0) {
      errors.push("Field 'incident_category' must be a non-empty string.");
    }
  }

  // 4. Amount Validation
  if (intake.amount_involved !== undefined && intake.amount_involved !== null) {
    const amt = Number(intake.amount_involved);
    if (isNaN(amt) || amt < 0) {
      errors.push("Field 'amount_involved' must be a valid non-negative number.");
    }
  }

  // 5. Date Validations
  const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z?)?$/;
  if (intake.incident_date_time && !ISO_DATE_REGEX.test(intake.incident_date_time)) {
    errors.push("Field 'incident_date_time' must be in YYYY-MM-DD or ISO 8601 format.");
  }
  if (intake.discovery_date_time && !ISO_DATE_REGEX.test(intake.discovery_date_time)) {
    errors.push("Field 'discovery_date_time' must be in YYYY-MM-DD or ISO 8601 format.");
  }

  if (errors.length > 0) {
    return sendError(res, 400, 'Validation failed for fraud triage intake.', errors);
  }

  next();
}

/**
 * Validate Fraud Triage update intake.
 */
function validateFraudTriageUpdate(req, res, next) {
  if (!req.params.triageId || String(req.params.triageId).trim().length === 0) {
    return sendError(res, 400, 'Invalid or missing triageId parameter.');
  }

  if (req.body && typeof req.body === 'object') {
    if (containsSensitiveAuthData(req.body)) {
      return sendError(
        res,
        400,
        'Security Violation: Sensitive authentication credentials must never be shared or stored.'
      );
    }
    sanitizePrivilegeFields(req.body);
  }

  next();
}

module.exports = {
  validateFraudTriageEvaluate,
  validateFraudTriageUpdate,
  containsSensitiveAuthData,
  sanitizePrivilegeFields,
};
