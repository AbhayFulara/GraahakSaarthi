/**
 * Verification Metadata Validator for Law and Rule Version Tracking.
 *
 * Guarantees:
 * - verified_by must identify a genuine authenticated verifier or an auditable verifier account ID.
 * - A descriptive role or placeholder string is NOT treated as proof of human verification.
 * - verified_at is recorded only when an actual verification action has occurred.
 * - The exact source document reviewed is recorded (title, official URL, effective date, version).
 * - Unreviewed rules strictly remain DRAFT_UNVERIFIED.
 * - Built-in fallback records cannot silently become VERIFIED without genuine verification metadata.
 * - Refuses to invent verifier identities or mark records verified merely because source URL is official.
 */

const PLACEHOLDER_VERIFIER_PATTERNS = [
  /^legal\s*&\s*regulatory/i,
  /^specialist/i,
  /^reviewer/i,
  /^admin$/i,
  /^placeholder/i,
  /^role_/i,
  /specialist\s*review/i,
  /regulatory\s*specialist/i,
  /^n\/?a$/i,
  /^none$/i,
  /^unknown$/i,
  /^test$/i,
  /^system$/i,
  /^[A-Z_]+_ROLE$/,
  /^[A-Z_]+_SPECIALIST$/,
];

function validateVerificationMetadata(record) {
  if (!record || typeof record !== 'object') {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Record is null, undefined, or not an object.',
    };
  }

  const claimedStatus = record.verification_status;

  // Unreviewed or explicitly draft rules
  if (claimedStatus === 'DRAFT_UNVERIFIED' || !claimedStatus) {
    return {
      isValid: true,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      verifiedBy: null,
      verifiedAt: null,
      reason: 'Rule is unreviewed and correctly carries DRAFT_UNVERIFIED status.',
    };
  }

  // To claim VERIFIED or SUPERSEDED status, genuine verification metadata is mandatory
  const verifier = record.verified_by ? String(record.verified_by).trim() : '';
  if (!verifier) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Missing verified_by: A genuine authenticated verifier account ID is required for verification.',
    };
  }

  // Check against descriptive role / placeholder patterns
  if (PLACEHOLDER_VERIFIER_PATTERNS.some((pattern) => pattern.test(verifier))) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: `Descriptive role or placeholder string '${verifier}' cannot serve as proof of human verification. An auditable verifier account ID is required.`,
    };
  }

  // Verifier must be an auditable account ID (e.g. numeric ID "1", "104" or UUID/user identifier)
  const isAuditableId = /^\d+$/.test(verifier) || /^(usr_|acc_)?[a-zA-Z0-9_-]{3,64}$/.test(verifier);
  if (!isAuditableId) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: `Verifier '${verifier}' is not an auditable account ID.`,
    };
  }

  // verified_at must be recorded and be an actual valid ISO timestamp / date
  const verifiedAtStr = record.verified_at || record.last_verified_at;
  if (!verifiedAtStr) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'verified_at is missing: verified_at must be recorded when verification has occurred.',
    };
  }

  const verifiedAt = new Date(verifiedAtStr);
  if (isNaN(verifiedAt.getTime())) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: `verified_at '${verifiedAtStr}' is an invalid date.`,
    };
  }

  // Distinct handling for Consumer Routes vs Legal Rule Versions
  const isConsumerRoute = Boolean(record.route_code);
  if (isConsumerRoute) {
    const hasRefs = Array.isArray(record.official_source_references) && record.official_source_references.length > 0;
    const hasUrl = record.official_source_url && /^https?:\/\//i.test(record.official_source_url);
    if (!hasRefs && !hasUrl) {
      return {
        isValid: false,
        isVerified: false,
        effectiveStatus: 'DRAFT_UNVERIFIED',
        reason: 'Consumer route must have official source references or official source URL.',
      };
    }
    return {
      isValid: true,
      isVerified: true,
      effectiveStatus: claimedStatus,
      verifiedBy: verifier,
      verifiedAt: verifiedAt.toISOString(),
    };
  }

  // Exact source document reviewed for Legal Rule Versions: title, official URL, effective date, and version
  const docTitle = record.scheme_name || record.rule_name || record.title || record.statutory_reference;
  if (!docTitle || !String(docTitle).trim()) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Exact document title or statutory reference is missing.',
    };
  }

  const officialUrl = record.official_source_url ? String(record.official_source_url).trim() : '';
  if (!officialUrl || !/^https?:\/\//i.test(officialUrl)) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Official source URL is missing or invalid.',
    };
  }

  const effectiveFrom = record.effective_from ? String(record.effective_from).trim() : '';
  if (!effectiveFrom || isNaN(Date.parse(effectiveFrom))) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Effective from date is missing or invalid.',
    };
  }

  const version = record.version_tag || record.version_label;
  if (!version || !String(version).trim()) {
    return {
      isValid: false,
      isVerified: false,
      effectiveStatus: 'DRAFT_UNVERIFIED',
      reason: 'Version tag or version label is missing.',
    };
  }

  return {
    isValid: true,
    isVerified: true,
    effectiveStatus: claimedStatus,
    verifiedBy: verifier,
    verifiedAt: verifiedAt.toISOString(),
  };
}

module.exports = {
  validateVerificationMetadata,
  PLACEHOLDER_VERIFIER_PATTERNS,
};
