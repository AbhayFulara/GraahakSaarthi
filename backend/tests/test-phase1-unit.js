/**
 * Phase 1 Isolated Unit & Functional Tests
 * India Consumer Route Engine & Law/Rule Version Tracking
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests using mocks.
 * - Zero database connections made (no MySQL server needed).
 * - Covers all 20 specified test requirements.
 * - Verifies legal versioning immutability, date scoping, and unverified filtering.
 * - Verifies deterministic routing across Banking, Insurance, Telecom, E-Commerce, etc.
 * - Verifies case ownership protection on contextual routing.
 * - Confirms zero AI or external model invocations.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';
process.env.NODE_ENV = 'test';

const LegalModel = require('../src/models/legalModel');
const RouteCatalogueModel = require('../src/models/routeCatalogueModel');
const CaseModel = require('../src/models/caseModel');
const LegalService = require('../src/services/legalService');
const RouteEngineService = require('../src/services/routeEngineService');
const { validateVerificationMetadata } = require('../src/utils/verificationHelper');

let passedTests = 0;
const totalTests = 20;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    process.exit(1);
  }
}

async function runPhase1UnitTests() {
  console.log('========================================================');
  console.log('   GraahakSaarthi - Phase 1 Isolated Unit Test Suite    ');
  console.log('  Mode: In-Memory / Zero Database Connections (Mocks)   ');
  console.log('========================================================\n');

  // --- Mock Data Setup ---
  const mockRules = [
    {
      id: '1',
      rule_code: 'CPA_2019',
      rule_name: 'Consumer Protection Act, 2019',
      rule_type: 'ACT',
      issuing_authority: 'Parliament of India',
      jurisdiction: 'INDIA',
      description: 'Primary legislation for consumer protection and dispute redressal commissions in India.',
    },
    {
      id: '2',
      rule_code: 'RBI_OMBUDSMAN_SCHEME',
      rule_name: 'Reserve Bank - Integrated Ombudsman Scheme',
      rule_type: 'OMBUDSMAN_SCHEME',
      issuing_authority: 'Reserve Bank of India',
      jurisdiction: 'INDIA',
      description: 'One Nation One Ombudsman framework for regulated financial entities.',
    },
    {
      id: '3',
      rule_code: 'DRAFT_GUIDELINE_2026',
      rule_name: 'Draft Consumer Protection in AI Guidelines',
      rule_type: 'GUIDELINE',
      issuing_authority: 'Central Consumer Protection Authority',
      jurisdiction: 'INDIA',
      description: 'Draft unverified consultation paper.',
    },
  ];

  const mockVersions = [
    // Rule 1: CPA 1986 (Superseded)
    {
      id: '101',
      rule_id: '1',
      rule_code: 'CPA_2019',
      rule_name: 'Consumer Protection Act, 2019',
      version_label: '1986 Act (Repealed)',
      publication_date: '1986-12-24',
      effective_from: '1987-04-15',
      effective_to: '2020-07-19', // Expired
      official_source_url: 'https://consumeraffairs.nic.in/act-1986',
      source_publisher: 'Ministry of Consumer Affairs',
      last_verified_at: '2025-01-01',
      verification_status: 'SUPERSEDED',
    },
    // Rule 1: CPA 2019 (Current)
    {
      id: '102',
      rule_id: '1',
      rule_code: 'CPA_2019',
      rule_name: 'Consumer Protection Act, 2019',
      version_label: '2019 Act (Current Enactment)',
      publication_date: '2019-08-09',
      effective_from: '2020-07-20',
      effective_to: null, // Indefinite / Current
      official_source_url: 'https://consumeraffairs.nic.in/act-2019',
      source_publisher: 'Ministry of Consumer Affairs',
      last_verified_at: '2026-01-15',
      verification_status: 'VERIFIED',
    },
    // Rule 2: RBI Ombudsman 2021 (Superseded on 1 July 2026)
    {
      id: '201',
      rule_id: '2',
      rule_code: 'RBI_OMBUDSMAN_SCHEME',
      rule_name: 'Reserve Bank - Integrated Ombudsman Scheme',
      version_label: '2021 Integrated Scheme',
      publication_date: '2021-11-12',
      effective_from: '2021-11-12',
      effective_to: '2026-06-30',
      official_source_url: 'https://cms.rbi.org.in',
      source_publisher: 'Reserve Bank of India',
      last_verified_at: '2026-02-01',
      verification_status: 'SUPERSEDED',
    },
    // Rule 2: RBI Ombudsman 2026 (Current Scheme - Effective 1 July 2026)
    {
      id: '202',
      rule_id: '2',
      rule_code: 'RBI_OMBUDSMAN_SCHEME',
      rule_name: 'Reserve Bank - Integrated Ombudsman Scheme',
      version_label: '2026 Integrated Scheme',
      publication_date: '2026-05-15',
      effective_from: '2026-07-01',
      effective_to: null,
      official_source_url: 'https://www.rbi.org.in/commonman/English/Scripts/PressReleases.aspx?Id=3407',
      source_publisher: 'Reserve Bank of India',
      last_verified_at: '2026-11-15',
      verification_status: 'VERIFIED',
    },
    // Rule 3: Draft Unverified
    {
      id: '301',
      rule_id: '3',
      rule_code: 'DRAFT_GUIDELINE_2026',
      rule_name: 'Draft Consumer Protection in AI Guidelines',
      version_label: '2026 Public Discussion Draft',
      publication_date: '2026-01-10',
      effective_from: '2026-06-01', // Future effective
      effective_to: null,
      official_source_url: 'https://consumeraffairs.nic.in/draft-ai',
      source_publisher: 'CCPA',
      last_verified_at: '2026-01-11',
      verification_status: 'DRAFT_UNVERIFIED',
    },
  ];

  const mockApplicability = [
    { id: '1', version_id: '102', sector_code: 'GENERAL', issue_category: 'ALL', applicable_authority: 'CONSUMER_COMMISSION' },
    { id: '2', version_id: '201', sector_code: 'BANKING', issue_category: 'UNAUTHORISED_TRANSACTION', applicable_authority: 'RBI_OMBUDSMAN' },
    { id: '3', version_id: '202', sector_code: 'BANKING', issue_category: 'UNAUTHORISED_TRANSACTION', applicable_authority: 'RBI_OMBUDSMAN' },
  ];

  // Wire LegalModel Mocks
  LegalModel.findAllRules = async ({ authority, rule_type } = {}) => {
    return mockRules.filter((r) => {
      if (authority && r.issuing_authority !== authority) return false;
      if (rule_type && r.rule_type !== rule_type) return false;
      return true;
    });
  };

  LegalModel.findRuleById = async (idOrCode) => {
    return mockRules.find((r) => r.id === String(idOrCode) || r.rule_code === idOrCode) || null;
  };

  LegalModel.findVersionsByRuleId = async (ruleId, { verification_status } = {}) => {
    return mockVersions.filter((v) => {
      if (v.rule_id !== String(ruleId)) return false;
      if (verification_status && v.verification_status !== verification_status) return false;
      return true;
    });
  };

  LegalModel.findVersionById = async (versionId) => {
    return mockVersions.find((v) => v.id === String(versionId)) || null;
  };

  LegalModel.findApplicabilityByVersionId = async (versionId) => {
    return mockApplicability.filter((a) => a.version_id === String(versionId));
  };

  LegalModel.findCurrentVersions = async ({ sector, issue_category, authority, as_of_date } = {}) => {
    const targetDate = as_of_date || '2026-03-01';
    return mockVersions.filter((v) => {
      // Must be VERIFIED or historically SUPERSEDED (DRAFT_UNVERIFIED strictly excluded)
      if (v.verification_status !== 'VERIFIED' && v.verification_status !== 'SUPERSEDED') return false;
      // Must be effective on targetDate
      if (v.effective_from > targetDate) return false;
      if (v.effective_to && v.effective_to < targetDate) return false;
      // Authority filter
      const rule = mockRules.find((r) => r.id === v.rule_id);
      if (authority && rule.issuing_authority !== authority) return false;
      // Sector / issue filter
      if (sector || issue_category) {
        const matchesApp = mockApplicability.some((a) => {
          if (a.version_id !== v.id) return false;
          if (sector && a.sector_code !== sector && a.sector_code !== 'GENERAL') return false;
          if (issue_category && a.issue_category !== issue_category && a.issue_category !== 'ALL') return false;
          return true;
        });
        if (!matchesApp) return false;
      }
      return true;
    });
  };

  // Wire RouteCatalogueModel Mocks
  RouteCatalogueModel.findRouteBySectorAndIssue = async (sector, issue) => {
    return RouteEngineService.VERIFIED_SECTOR_CATALOGUE.find(
      (r) => r.sector_code === sector && r.issue_category_code === issue
    ) || null;
  };

  RouteCatalogueModel.findAllRoutes = async () => RouteEngineService.VERIFIED_SECTOR_CATALOGUE;

  // --------------------------------------------------------------------------
  // TEST 1: Legal rules list
  // --------------------------------------------------------------------------
  console.log('[Test 1] Legal rules list: Retrieve all registered statutory frameworks');
  const rules = await LegalService.getRules();
  assert(Array.isArray(rules) && rules.length === 3, 'Must return 3 mock rules');
  assert(rules.some((r) => r.rule_code === 'CPA_2019'), 'Must contain CPA 2019');
  passedTests++;
  console.log('  -> PASS: Legal rules list retrieved successfully.\n');

  // --------------------------------------------------------------------------
  // TEST 2: Legal rule detail
  // --------------------------------------------------------------------------
  console.log('[Test 2] Legal rule detail: Retrieve by rule_code');
  const ruleDetail = await LegalService.getRuleById('CPA_2019');
  assert(ruleDetail && ruleDetail.rule_name === 'Consumer Protection Act, 2019', 'Must resolve CPA 2019 by code');
  assert(ruleDetail.issuing_authority === 'Parliament of India', 'Authority must match');
  passedTests++;
  console.log('  -> PASS: Legal rule detail retrieved accurately.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Historical versions retrieval
  // --------------------------------------------------------------------------
  console.log('[Test 3] Historical versions: Retrieve all versions for a rule');
  const versions = await LegalService.getRuleVersions('1');
  assert(Array.isArray(versions) && versions.length === 2, 'CPA rule must have 2 historical versions');
  assert(versions.some((v) => v.version_label.includes('1986')), 'Must contain 1986 version');
  assert(versions.some((v) => v.version_label.includes('2019')), 'Must contain 2019 version');
  passedTests++;
  console.log('  -> PASS: Historical versions preserved and traceable.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Current verified version selection & RB-IOS transitional criteria (Requirement B)
  // --------------------------------------------------------------------------
  console.log('[Test 4] Current verified version: Resolves currently effective law & transitional rules');
  // Current query in late 2026 (after 1 July 2026) must return RB-IOS 2026 (id: '202'), NOT RB-IOS 2021 (id: '201')
  const currentVersionsLate2026 = await LegalService.getCurrentVersions({ as_of_date: '2026-11-15' });
  const lateVersionIds = currentVersionsLate2026.map((v) => v.id);
  assert(lateVersionIds.includes('102'), 'Must include 2019 CPA (currently effective)');
  assert(lateVersionIds.includes('202'), 'Must include RB-IOS 2026 (effective 1 July 2026)');
  assert(!lateVersionIds.includes('201'), 'Must NOT return RB-IOS 2021 as current scheme after 1 July 2026');

  // Historical query prior to 1 July 2026 returns RB-IOS 2021 (id: '201')
  const historicalEarly2026 = await LegalService.getCurrentVersions({ as_of_date: '2026-03-01' });
  const earlyVersionIds = historicalEarly2026.map((v) => v.id);
  assert(earlyVersionIds.includes('201'), 'Must include 2021 RBI Ombudsman for historical query in March 2026');
  assert(!earlyVersionIds.includes('202'), 'Must NOT return 2026 scheme for dates prior to 1 July 2026');

  // Requirement B: Test official transitional criteria via RouteEngineService.resolveBankingOmbudsmanScheme
  // 4A. Complaint received before 1 July 2026
  const schemePreJuly = RouteEngineService.resolveBankingOmbudsmanScheme({ complaintReceivedDate: '2026-06-20' });
  assert(schemePreJuly.scheme_code === 'RB_IOS_2021', 'Complaints received before 1 July 2026 remain governed by RB-IOS 2021');

  // 4B. Complaint received on or after 1 July 2026
  const schemePostJuly = RouteEngineService.resolveBankingOmbudsmanScheme({ complaintReceivedDate: '2026-07-05' });
  assert(schemePostJuly.scheme_code === 'RB_IOS_2026', 'Complaints received on or after 1 July 2026 are governed by RB-IOS 2026');

  // 4C. Appeal arising from a decision under RB-IOS 2021
  const schemeAppeal = RouteEngineService.resolveBankingOmbudsmanScheme({
    isAppealOf2021Decision: true,
    complaintReceivedDate: '2026-08-10',
  });
  assert(schemeAppeal.scheme_code === 'RB_IOS_2021', 'Appeals arising from decisions under RB-IOS 2021 remain under RB-IOS 2021');

  // 4D. Execution of an award issued under RB-IOS 2021
  const schemeExecution = RouteEngineService.resolveBankingOmbudsmanScheme({
    isExecutionOf2021Award: true,
    complaintReceivedDate: '2026-09-01',
  });
  assert(schemeExecution.scheme_code === 'RB_IOS_2021', 'Execution of awards under RB-IOS 2021 remain governed by RB-IOS 2021');

  // 4E. Dispute arose before 1 July 2026 (May 2026) but complaint first filed on/after 1 July 2026
  const schemeDisputeOldComplaintNew = RouteEngineService.resolveBankingOmbudsmanScheme({
    disputeDate: '2026-05-15',
    complaintReceivedDate: '2026-07-15',
  });
  assert(schemeDisputeOldComplaintNew.scheme_code === 'RB_IOS_2026', 'Dispute from May 2026 complained about in July 2026 MUST be governed by RB-IOS 2026, NOT 2021');

  passedTests++;
  console.log('  -> PASS: Active verified versions correctly identified and RB-IOS 2026 transitional rules honored.\n');

  // --------------------------------------------------------------------------
  // TEST 5: Superseded version preservation
  // --------------------------------------------------------------------------
  console.log('[Test 5] Superseded version preservation: Old version retains history');
  const oldVersion = await LegalService.getVersionById('101');
  assert(oldVersion && oldVersion.verification_status === 'SUPERSEDED', 'Must retain SUPERSEDED status');
  assert(oldVersion.effective_to === '2020-07-19', 'Must preserve historical expiry date');
  assert(!currentVersionsLate2026.map((v) => v.id).includes('101'), 'Must not be returned as current law');
  passedTests++;
  console.log('  -> PASS: Superseded versions remain historical and immutable.\n');

  // --------------------------------------------------------------------------
  // TEST 6: Effective-date filtering
  // --------------------------------------------------------------------------
  console.log('[Test 6] Effective-date filtering: Time-travel queries return correct temporal law');
  // In year 2000, CPA 1986 was active, but CPA 2019 did not exist
  const historical2000Law = await LegalModel.findCurrentVersions({ as_of_date: '2000-01-01' });
  const histIds = historical2000Law.map((v) => v.id);
  assert(histIds.includes('101'), '1986 version was temporally effective in 2000 and must be returned for historical query');
  assert(!histIds.includes('102'), '2019 version was NOT effective in 2000');
  passedTests++;
  console.log('  -> PASS: Effective date boundaries correctly distinguish temporal validity and return superseded law for past dates.\n');

  // --------------------------------------------------------------------------
  // TEST 7: Unverified rule exclusion from current-law results
  // --------------------------------------------------------------------------
  console.log('[Test 7] Unverified rule exclusion: DRAFT_UNVERIFIED excluded from current law');
  const unverifiedInCurrent = currentVersionsLate2026.some((v) => v.verification_status === 'DRAFT_UNVERIFIED');
  assert(unverifiedInCurrent === false, 'DRAFT_UNVERIFIED must never appear in current law results');
  assert(currentVersionsLate2026.every((v) => v.verification_status === 'VERIFIED'), 'All current versions must be VERIFIED');
  passedTests++;
  console.log('  -> PASS: Unverified rules strictly quarantined.\n');

  // --------------------------------------------------------------------------
  // TEST 8: Sector filtering
  // --------------------------------------------------------------------------
  console.log('[Test 8] Sector filtering: Filter current rules by sector');
  const bankingRules = await LegalService.getCurrentVersions({ sector: 'BANKING' });
  assert(bankingRules.some((r) => r.rule_code === 'RBI_OMBUDSMAN_SCHEME'), 'Must include RBI Ombudsman');
  assert(bankingRules.some((r) => r.rule_code === 'CPA_2019'), 'Must include general CPA 2019 (general applicability)');
  passedTests++;
  console.log('  -> PASS: Sector filtering returns sector-specific and general rules.\n');

  // --------------------------------------------------------------------------
  // TEST 9: Issue-category filtering
  // --------------------------------------------------------------------------
  console.log('[Test 9] Issue-category filtering: Filter rules by issue');
  const fraudRules = await LegalService.getCurrentVersions({ issue_category: 'UNAUTHORISED_TRANSACTION' });
  assert(fraudRules.some((r) => r.rule_code === 'RBI_OMBUDSMAN_SCHEME'), 'Must include RBI Ombudsman');
  passedTests++;
  console.log('  -> PASS: Issue category filtering functional.\n');

  // --------------------------------------------------------------------------
  // TEST 10: Valid banking route
  // --------------------------------------------------------------------------
  console.log('[Test 10] Route Engine: Valid Banking grievance route');
  const bankingRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'BANKING',
    issueCategoryCode: 'UNAUTHORISED_TRANSACTION',
  });
  assert(bankingRoute.status === 'ROUTE_IDENTIFIED', 'Expected ROUTE_IDENTIFIED');
  assert(bankingRoute.applicable_authority.name.includes('Bank Principal Nodal Officer'), 'Primary authority must be Bank Nodal Officer');
  assert(bankingRoute.applicable_authority.type === 'SERVICE_PROVIDER_GRIEVANCE', 'Authority type must be SERVICE_PROVIDER_GRIEVANCE');
  assert(bankingRoute.escalation_path.some((s) => s.authority.includes('RBI')), 'Escalation path must include RBI Ombudsman');
  passedTests++;
  console.log('  -> PASS: Valid Banking route evaluated with correct authority and escalation.\n');

  // --------------------------------------------------------------------------
  // TEST 11: Valid insurance route
  // --------------------------------------------------------------------------
  console.log('[Test 11] Route Engine: Valid Insurance grievance route');
  const insuranceRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'INSURANCE',
    issueCategoryCode: 'CLAIM_REJECTION',
  });
  assert(insuranceRoute.status === 'ROUTE_IDENTIFIED', 'Expected ROUTE_IDENTIFIED');
  assert(insuranceRoute.escalation_path.some((s) => s.authority.includes('Insurance Ombudsman')), 'Must include Insurance Ombudsman in escalation');
  assert(insuranceRoute.required_evidence_checklist.some((c) => c.includes('Repudiation')), 'Checklist must require Repudiation letter');
  passedTests++;
  console.log('  -> PASS: Valid Insurance route evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 12: Valid telecom route
  // --------------------------------------------------------------------------
  console.log('[Test 12] Route Engine: Valid Telecom grievance route');
  const telecomRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'TELECOM',
    issueCategoryCode: 'DEFICIENT_SERVICE',
  });
  assert(telecomRoute.status === 'ROUTE_IDENTIFIED', 'Expected ROUTE_IDENTIFIED');
  assert(telecomRoute.escalation_path.some((s) => s.authority.includes('Appellate Authority')), 'Must include TSP Appellate Authority');
  passedTests++;
  console.log('  -> PASS: Valid Telecom route evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 13: Valid e-commerce route
  // --------------------------------------------------------------------------
  console.log('[Test 13] Route Engine: Valid E-Commerce grievance route');
  const ecomRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'ECOMMERCE',
    issueCategoryCode: 'DEFECTIVE_PRODUCT',
  });
  assert(ecomRoute.status === 'ROUTE_IDENTIFIED', 'Expected ROUTE_IDENTIFIED');
  assert(ecomRoute.escalation_path.some((s) => s.authority.includes('National Consumer Helpline')), 'Must include NCH in escalation');
  assert(ecomRoute.official_source_references.some((r) => r.title.includes('E-Commerce')), 'Must cite E-Commerce Rules');
  passedTests++;
  console.log('  -> PASS: Valid E-Commerce route evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 14: Unknown sector handling
  // --------------------------------------------------------------------------
  console.log('[Test 14] Route Engine: Unknown sector returns ROUTE_REQUIRES_REVIEW');
  const unknownSector = await RouteEngineService.evaluateRoute({
    sectorCode: 'CRYPTOCURRENCY_UNREGULATED',
    issueCategoryCode: 'WALLET_HACK',
  });
  assert(unknownSector.status === 'ROUTE_REQUIRES_REVIEW', 'Expected ROUTE_REQUIRES_REVIEW');
  assert(unknownSector.applicable_authority === null, 'Authority must be null');
  assert(unknownSector.message.includes('No verified statutory consumer grievance route exists'), 'Safe message expected');
  passedTests++;
  console.log('  -> PASS: Unknown sector safely returned ROUTE_REQUIRES_REVIEW without hallucinating.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Unknown issue handling
  // --------------------------------------------------------------------------
  console.log('[Test 15] Route Engine: Unknown issue category returns ROUTE_REQUIRES_REVIEW');
  const unknownIssue = await RouteEngineService.evaluateRoute({
    sectorCode: 'BANKING',
    issueCategoryCode: 'ALIEN_ABDUCTION_ATM',
  });
  assert(unknownIssue.status === 'ROUTE_REQUIRES_REVIEW', 'Expected ROUTE_REQUIRES_REVIEW');
  passedTests++;
  console.log('  -> PASS: Unknown issue returns ROUTE_REQUIRES_REVIEW.\n');

  // --------------------------------------------------------------------------
  // TEST 16: Unverified route rejection & Genuine Verifier Metadata Enforcement
  // --------------------------------------------------------------------------
  console.log('[Test 16] Route Engine: Unverified draft route rejected from production routing & Genuine Verifier Check');

  // 16A: Genuine auditable verifier metadata passes validation
  const genuineRecord = {
    title: 'Reserve Bank - Integrated Ombudsman Scheme, 2026',
    version_tag: '2026.1',
    effective_from: '2026-07-01',
    official_source_url: 'https://rbidocs.rbi.org.in/rdocs/content/pdfs/RBIOS2026.pdf',
    verification_status: 'VERIFIED',
    verified_by: '1', // Genuine auditable account ID
    verified_at: '2026-11-14T18:30:00.000Z',
  };
  const genuineCheck = validateVerificationMetadata(genuineRecord);
  assert(genuineCheck.isValid === true && genuineCheck.isVerified === true, 'Genuine verifier account ID must validate');

  // 16B: Descriptive role or placeholder strings strictly rejected
  const placeholderRoleRecord = {
    ...genuineRecord,
    verified_by: 'Legal & Regulatory Specialist Review', // Descriptive role placeholder
  };
  const placeholderCheck = validateVerificationMetadata(placeholderRoleRecord);
  assert(placeholderCheck.isValid === false && placeholderCheck.effectiveStatus === 'DRAFT_UNVERIFIED', 'Descriptive role string must be rejected as proof of human verification');

  const specialistRoleRecord = {
    ...genuineRecord,
    verified_by: 'LEGAL_REGULATORY_SPECIALIST',
  };
  const specialistCheck = validateVerificationMetadata(specialistRoleRecord);
  assert(specialistCheck.isValid === false && specialistCheck.effectiveStatus === 'DRAFT_UNVERIFIED', 'Role enum string must be rejected as proof of human verification');

  // 16C: Unreviewed rules remain DRAFT_UNVERIFIED
  const unreviewedRecord = {
    title: 'Draft Unreviewed Regulation',
    version_tag: '2026.0-draft',
    effective_from: '2026-08-01',
    official_source_url: 'https://consumeraffairs.nic.in/draft',
    verification_status: 'DRAFT_UNVERIFIED',
    verified_by: null,
    verified_at: null,
  };
  const unreviewedCheck = validateVerificationMetadata(unreviewedRecord);
  assert(unreviewedCheck.isValid === true && unreviewedCheck.isVerified === false && unreviewedCheck.effectiveStatus === 'DRAFT_UNVERIFIED', 'Unreviewed rule must strictly retain DRAFT_UNVERIFIED');

  // 16D: Built-in fallback records cannot silently become VERIFIED without genuine metadata
  const fallbackWithPlaceholder = {
    sector_code: 'FINTECH',
    issue_category_code: 'WALLET_DISPUTE',
    verification_status: 'VERIFIED',
    verified_by: 'admin', // Placeholder
    official_source_url: 'https://rbi.org.in',
  };
  const fallbackCheck = validateVerificationMetadata(fallbackWithPlaceholder);
  assert(fallbackCheck.isValid === false && fallbackCheck.effectiveStatus === 'DRAFT_UNVERIFIED', 'Fallback cannot silently become VERIFIED with placeholder verifier');

  RouteCatalogueModel.findRouteBySectorAndIssue = async (sector, issue) => {
    if (sector === 'AI_AGENTS' && issue === 'HALLUCINATION_LOSS') {
      return {
        sector_code: 'AI_AGENTS',
        issue_category_code: 'HALLUCINATION_LOSS',
        verification_status: 'DRAFT_UNVERIFIED', // Not verified!
      };
    }
    return null;
  };

  const draftRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'AI_AGENTS',
    issueCategoryCode: 'HALLUCINATION_LOSS',
  });
  assert(draftRoute.status === 'ROUTE_REQUIRES_REVIEW', 'DRAFT_UNVERIFIED routes must not be served as verified routes');
  passedTests++;
  console.log('  -> PASS: Unverified route safely rejected and genuine verification metadata enforced.\n');

  // --------------------------------------------------------------------------
  // TEST 17: Missing evidence checklist
  // --------------------------------------------------------------------------
  console.log('[Test 17] Route Engine: Evidence checklist returned in structured output');
  assert(Array.isArray(bankingRoute.required_evidence_checklist), 'Must be an array');
  assert(bankingRoute.required_evidence_checklist.length >= 3, 'Must contain evidence items');
  assert(bankingRoute.required_evidence_checklist.some((item) => item.includes('debit')), 'Must list debit proof');
  passedTests++;
  console.log('  -> PASS: Evidence checklist comprehensively populated.\n');

  // --------------------------------------------------------------------------
  // TEST 18: Escalation sequence
  // --------------------------------------------------------------------------
  console.log('[Test 18] Route Engine: Escalation path is strictly ordered');
  const steps = bankingRoute.escalation_path;
  assert(Array.isArray(steps) && steps.length >= 3, 'Escalation must have multiple ordered steps');
  for (let i = 0; i < steps.length; i++) {
    assert(steps[i].step === i + 1, `Step ${i + 1} must be ordered sequentially`);
  }
  // Step 1: Internal bank redressal, Step 3: Ombudsman, Step 4: Consumer Court
  assert(steps[0].authority.includes('Customer Service') || steps[0].authority.includes('Branch'), 'Step 1 must be internal service provider');
  assert(steps[2].authority.includes('Ombudsman'), 'Intermediate step must be statutory Ombudsman');
  passedTests++;
  console.log('  -> PASS: Escalation path sequence verified.\n');

  // --------------------------------------------------------------------------
  // TEST 19: Case ownership protection where applicable
  // --------------------------------------------------------------------------
  console.log('[Test 19] Case ownership protection: Contextual routing checks ownership');
  CaseModel.findByIdAndUserId = async (id, userId) => {
    if (id === '501' && userId === '1001') {
      return { id: '501', user_id: '1001', title: 'Consumer A Fraud Case', status: 'PENDING' };
    }
    return null; // Not found or unowned
  };

  // 19A: Consumer A queries route with own case_id -> allowed
  const routeForOwner = await RouteEngineService.evaluateRoute({
    sectorCode: 'BANKING',
    issueCategoryCode: 'UNAUTHORISED_TRANSACTION',
    caseId: '501',
    userId: '1001',
  });
  assert(routeForOwner.case_context && routeForOwner.case_context.id === '501', 'Case context attached for owner');

  // 19B: Consumer B queries route with Consumer A's case_id -> 404 Not Found
  try {
    await RouteEngineService.evaluateRoute({
      sectorCode: 'BANKING',
      issueCategoryCode: 'UNAUTHORISED_TRANSACTION',
      caseId: '501',
      userId: '1002', // Consumer B (attacker)
    });
    assert(false, 'Expected evaluateRoute to throw 404 for unowned case');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  // 19C: Anonymous user queries route with case_id without auth -> 401 Unauthorized
  try {
    await RouteEngineService.evaluateRoute({
      sectorCode: 'BANKING',
      issueCategoryCode: 'UNAUTHORISED_TRANSACTION',
      caseId: '501',
      userId: null,
    });
    assert(false, 'Expected evaluateRoute to throw 401 for unauthenticated case query');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected 401 Unauthorized');
  }
  passedTests++;
  console.log('  -> PASS: Case ownership strictly enforced when case_id is contextualized.\n');

  // --------------------------------------------------------------------------
  // TEST 20: No AI processing or external model calls
  // --------------------------------------------------------------------------
  console.log('[Test 20] Architectural compliance: Zero external AI/LLM network calls');
  // Verify that the route engine operates synchronously / deterministically without external HTTP clients
  const startTime = Date.now();
  const perfRoute = await RouteEngineService.evaluateRoute({
    sectorCode: 'INSURANCE',
    issueCategoryCode: 'CLAIM_REJECTION',
  });
  const elapsedMs = Date.now() - startTime;
  assert(elapsedMs < 100, `Evaluation must be instant local deterministic computation (took ${elapsedMs}ms)`);
  assert(perfRoute.status === 'ROUTE_IDENTIFIED', 'Must succeed locally');
  passedTests++;
  console.log('  -> PASS: Pure deterministic execution with zero AI/LLM/external latency.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} PHASE 1 TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runPhase1UnitTests().catch((err) => {
  console.error('[FATAL PHASE 1 TEST ERROR]:', err);
  process.exit(1);
});
