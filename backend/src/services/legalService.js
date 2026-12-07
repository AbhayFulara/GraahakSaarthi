const LegalModel = require('../models/legalModel');

/**
 * Service Layer for Legal Rule Version Tracking.
 *
 * Guarantees:
 * - Read-only access to legal knowledge base.
 * - Enforces historical traceability and immutability.
 * - Distinguishes effective date ranges from publication dates and verification dates.
 * - Excludes unverified and superseded versions from current-law results.
 */
class LegalService {
  /**
   * Retrieve list of legal rules with optional filters.
   */
  static async getRules({ authority, rule_type } = {}) {
    return LegalModel.findAllRules({ authority, rule_type });
  }

  /**
   * Retrieve a single legal rule by ID or code.
   */
  static async getRuleById(ruleId) {
    const rule = await LegalModel.findRuleById(ruleId);
    if (!rule) {
      const error = new Error(`Legal rule with identifier '${ruleId}' not found.`);
      error.statusCode = 404;
      throw error;
    }
    return rule;
  }

  /**
   * Retrieve all historical versions of a rule.
   */
  static async getRuleVersions(ruleId, { verification_status } = {}) {
    // 1. Verify parent rule exists
    await this.getRuleById(ruleId);

    // 2. Fetch all historical versions
    const versions = await LegalModel.findVersionsByRuleId(ruleId, { verification_status });
    return versions;
  }

  /**
   * Retrieve a specific rule version by version ID.
   */
  static async getVersionById(versionId) {
    const version = await LegalModel.findVersionById(versionId);
    if (!version) {
      const error = new Error(`Legal rule version with ID ${versionId} not found.`);
      error.statusCode = 404;
      throw error;
    }

    // Attach applicability mappings
    const applicability = await LegalModel.findApplicabilityByVersionId(versionId);
    return {
      ...version,
      applicability,
    };
  }

  /**
   * Retrieve currently effective and verified rule versions.
   */
  static async getCurrentVersions({ sector, issue_category, authority, as_of_date } = {}) {
    return LegalModel.findCurrentVersions({ sector, issue_category, authority, as_of_date });
  }
}

module.exports = LegalService;
