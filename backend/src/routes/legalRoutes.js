const express = require('express');
const router = express.Router();
const LegalController = require('../controllers/legalController');
const {
  validateRuleId,
  validateVersionId,
  validateLegalQuery,
} = require('../validators/legalValidator');

// --- Law & Rule Version Tracking APIs (Phase 1) ---
// All legal knowledge endpoints are read-only and publicly accessible.

// GET /api/legal/rules - Retrieve all legal rules with optional filters
router.get('/rules', validateLegalQuery, LegalController.getRules);

// GET /api/legal/rules/:ruleId - Retrieve a single legal rule by ID or rule_code
router.get('/rules/:ruleId', validateRuleId, LegalController.getRuleById);

// GET /api/legal/rules/:ruleId/versions - Retrieve all historical versions of a rule
router.get('/rules/:ruleId/versions', validateRuleId, validateLegalQuery, LegalController.getRuleVersions);

// GET /api/legal/versions/current - Retrieve all currently effective, verified rule versions
// Note: Mounted before /versions/:versionId to prevent route parameter collision
router.get('/versions/current', validateLegalQuery, LegalController.getCurrentVersions);

// GET /api/legal/versions/:versionId - Retrieve a specific rule version by version ID
router.get('/versions/:versionId', validateVersionId, LegalController.getVersionById);

module.exports = router;
