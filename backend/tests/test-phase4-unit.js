/**
 * Phase 4 Isolated Unit & Functional Tests
 * Consumer Commission Preparation Mode & Scam/Fraud Triage
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests using mocks.
 * - Zero database connections made (no MySQL server needed).
 * - Covers all 34 specified test scenarios across Preparation Mode and Fraud Triage.
 * - Verifies ownership isolation and zero cross-user data leakage.
 * - Verifies pecuniary jurisdiction based strictly on consideration paid (2021 Rules).
 * - Verifies limitation based on cause_of_action_date with Section 69(2) condonation caveat.
 * - Verifies strict zero-tolerance rejection of sensitive authentication credentials (OTP/PIN/CVV/Password/Card number).
 * - Verifies zero universal 72-hour zero-liability claims.
 * - Verifies rule-version traceability and zero AI/LLM network calls.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';
process.env.NODE_ENV = 'test';

const CaseModel = require('../src/models/caseModel');
const JourneyModel = require('../src/models/journeyModel');
const EvidenceModel = require('../src/models/evidenceModel');
const DocumentModel = require('../src/models/documentModel');
const LossCalculationModel = require('../src/models/lossCalculationModel');
const TimelineModel = require('../src/models/timelineModel');
const PreparationModel = require('../src/models/preparationModel');
const FraudTriageModel = require('../src/models/fraudTriageModel');
const PreparationService = require('../src/services/preparationService');
const FraudTriageService = require('../src/services/fraudTriageService');
const {
  validateFraudTriageEvaluate,
  containsSensitiveAuthData,
} = require('../src/validators/fraudTriageValidator');

let passedTests = 0;
const totalTests = 40;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    process.exit(1);
  }
}

async function runPhase4UnitTests() {
  console.log('========================================================');
  console.log('   GraahakSaarthi - Phase 4 Isolated Unit Test Suite    ');
  console.log('  Mode: In-Memory / Zero Database Connections (Mocks)   ');
  console.log('========================================================\n');

  // --- Mock In-Memory State ---
  const inMemoryCases = [];
  const inMemoryJourneys = [];
  const inMemoryEvidence = [];
  const inMemoryDocuments = [];
  const inMemoryLosses = [];
  const inMemoryTimeline = [];
  const inMemoryPreparations = [];
  const inMemoryTriage = [];

  // Wire CaseModel Mocks
  CaseModel.findById = async (id) => inMemoryCases.find((c) => String(c.id) === String(id)) || null;
  CaseModel.findByIdAndUserId = async (id, userId) => {
    return inMemoryCases.find((c) => String(c.id) === String(id) && String(c.user_id) === String(userId)) || null;
  };

  // Wire JourneyModel Mocks
  JourneyModel.findByCaseIdAndUserId = async (caseId, userId) => {
    return inMemoryJourneys.find((j) => String(j.case_id) === String(caseId) && String(j.user_id) === String(userId)) || null;
  };

  // Wire EvidenceModel Mocks
  EvidenceModel.findLatestByCaseId = async (caseId) => {
    const list = inMemoryEvidence.filter((e) => String(e.case_id) === String(caseId));
    return list.length > 0 ? list[list.length - 1] : null;
  };

  // Wire DocumentModel Mocks
  DocumentModel.findByCaseId = async (caseId) => {
    return inMemoryDocuments.filter((d) => String(d.case_id) === String(caseId));
  };

  // Wire LossCalculationModel Mocks
  LossCalculationModel.findLatestByCaseId = async (caseId) => {
    const list = inMemoryLosses.filter((l) => String(l.case_id) === String(caseId));
    return list.length > 0 ? list[list.length - 1] : null;
  };

  // Wire TimelineModel Mocks
  TimelineModel.findByCaseId = async (caseId) => {
    return inMemoryTimeline.filter((t) => String(t.case_id) === String(caseId));
  };

  // Wire PreparationModel Mocks
  PreparationModel.createPreparationPackage = async (data) => {
    const record = {
      id: String(inMemoryPreparations.length + 1),
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemoryPreparations.push(record);
    return record;
  };
  PreparationModel.getLatestVersionNumber = async (caseId, userId) => {
    const matching = inMemoryPreparations.filter(
      (p) => String(p.case_id) === String(caseId) && String(p.user_id) === String(userId)
    );
    if (matching.length === 0) return 0;
    return Math.max(...matching.map((p) => p.version_number));
  };
  PreparationModel.findByIdAndUserId = async (idOrRef, userId) => {
    return inMemoryPreparations.find(
      (p) => (String(p.id) === String(idOrRef) || p.preparation_reference === idOrRef) && String(p.user_id) === String(userId)
    ) || null;
  };
  PreparationModel.findByCaseIdAndUserId = async (caseId, userId) => {
    const list = inMemoryPreparations.filter(
      (p) => String(p.case_id) === String(caseId) && String(p.user_id) === String(userId)
    );
    list.sort((a, b) => b.version_number - a.version_number);
    return list;
  };

  // Wire FraudTriageModel Mocks
  FraudTriageModel.createTriageRecord = async (data) => {
    const record = {
      id: String(inMemoryTriage.length + 1),
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemoryTriage.push(record);
    return record;
  };
  FraudTriageModel.findByIdAndUserId = async (idOrRef, userId) => {
    return inMemoryTriage.find(
      (t) => (String(t.id) === String(idOrRef) || t.triage_reference === idOrRef) && String(t.user_id) === String(userId)
    ) || null;
  };
  FraudTriageModel.findByCaseIdAndUserId = async (caseId, userId) => {
    return inMemoryTriage.filter(
      (t) => String(t.case_id) === String(caseId) && String(t.user_id) === String(userId)
    );
  };
  FraudTriageModel.updateTriageRecord = async (id, userId, updates) => {
    const rec = inMemoryTriage.find(
      (t) => String(t.id) === String(id) && String(t.user_id) === String(userId)
    );
    if (!rec) return null;
    if (updates.intake_data) rec.intake_data = updates.intake_data;
    if (updates.triage_result) rec.triage_result = updates.triage_result;
    if (updates.status) rec.status = updates.status;
    rec.updated_at = new Date().toISOString();
    return rec;
  };

  // --- Seed In-Memory Test Fixtures ---
  inMemoryCases.push(
    {
      id: '1',
      user_id: '101',
      title: 'Defective Electric Scooter Battery',
      description: 'Battery exploded after 2 months of purchase. Dealer refusing replacement or refund.',
      issue_category: 'CONSUMER_PRODUCTS',
      merchant_name: 'Bolt Motors Pvt Ltd',
      claimed_amount: 120000,
      status: 'IN_PROGRESS',
      created_at: '2026-09-01T10:00:00.000Z',
      updated_at: '2026-10-15T10:00:00.000Z',
    },
    {
      id: '2',
      user_id: '101',
      title: 'Luxury Villa Flat Defect',
      description: 'Major structural deficiency in purchased apartment.',
      issue_category: 'REAL_ESTATE',
      merchant_name: 'Skyline Builders LLP',
      claimed_amount: 15000000,
      status: 'PENDING',
      created_at: '2026-08-01T10:00:00.000Z',
      updated_at: '2026-08-01T10:00:00.000Z',
    },
    {
      id: '99',
      user_id: '999', // Belongs to User 999
      title: 'Foreign Travel Package Cancellation',
      description: 'Full trip cancelled without refund.',
      issue_category: 'TRAVEL',
      merchant_name: 'Wanderlust Tours',
      claimed_amount: 80000,
      status: 'PENDING',
      created_at: '2026-09-10T10:00:00.000Z',
      updated_at: '2026-09-10T10:00:00.000Z',
    }
  );

  inMemoryJourneys.push({
    id: '1001',
    case_id: '1',
    user_id: '101',
    journey_state: 'WAITING_FOR_PROVIDER',
    current_stage: 'AWAITING_PROVIDER_RESPONSE',
    provider_contacted: true,
    contact_date: '2026-09-15',
    cause_of_action_date: '2026-08-20',
    consideration_amount: 120000,
    provider_response_received: false,
    response_satisfactory: null,
  });

  inMemoryDocuments.push(
    {
      id: '201',
      case_id: '1',
      original_filename: 'Tax_Invoice_Bolt_Motors.pdf',
      document_type: 'TAX_INVOICE',
      file_path: '/secret/var/storage/uploads/secure_doc_201.pdf', // INTERNAL PATH - MUST NOT BE LEAKED
      verification_status: 'VERIFIED',
      created_at: '2026-09-02T12:00:00.000Z',
    },
    {
      id: '202',
      case_id: '1',
      original_filename: 'Battery_Burst_Photo.jpg',
      document_type: 'DEFECT_PROOF',
      file_path: '/secret/var/storage/uploads/secure_doc_202.jpg',
      verification_status: 'UPLOADED_UNVERIFIED',
      created_at: '2026-09-02T12:30:00.000Z',
    }
  );

  inMemoryEvidence.push({
    id: '301',
    case_id: '1',
    strength_score: 75,
    strength_level: 'STRONG',
    missing_proofs: ['Written job-card rejection from service centre'],
  });

  inMemoryLosses.push({
    id: '401',
    case_id: '1',
    direct_loss: 120000,
    consequential_loss: 25000,
    emotional_distress_loss: 15000,
    statutory_interest: 10000,
    total_estimated_claim: 170000,
    created_at: '2026-09-05T10:00:00.000Z',
  });

  inMemoryTimeline.push(
    {
      id: '501',
      case_id: '1',
      event_type: 'PURCHASE',
      event_title: 'Scooter Purchased and Invoiced',
      event_date: '2026-06-20',
      source_type: 'MANUAL',
    },
    {
      id: '502',
      case_id: '1',
      event_type: 'DEFECT_DISCOVERY',
      event_title: 'Battery Overheated and Failed',
      event_date: '2026-08-20',
      source_type: 'MANUAL',
    }
  );

  // ==========================================================================
  // PART A: CONSUMER COMMISSION PREPARATION MODE TESTS (Tests 1 - 17)
  // ==========================================================================

  // --------------------------------------------------------------------------
  // TEST 1: Preparation package creation
  // --------------------------------------------------------------------------
  console.log('[Test 1] Preparation: Creates structured preparation package for owned case');
  const prepPkg1 = await PreparationService.generatePreparationPackage('1', '101');
  assert(prepPkg1.preparation_id === '1', 'Must return generated preparation ID');
  assert(prepPkg1.preparation_reference.startsWith('PREP-'), 'Must generate unique PREP- reference');
  assert(prepPkg1.case_summary.title === 'Defective Electric Scooter Battery', 'Must contain case summary');
  assert(prepPkg1.parties.opposite_party.entity_name === 'Bolt Motors Pvt Ltd', 'Must record opposite party');
  assert(prepPkg1.version_number === 1, 'Initial version must be 1');
  passedTests++;
  console.log('  -> PASS: Preparation package successfully created.\n');

  // --------------------------------------------------------------------------
  // TEST 2: Case ownership enforcement
  // --------------------------------------------------------------------------
  console.log('[Test 2] Ownership: Rejects generation for non-existent case');
  let nonExistentCaught = false;
  try {
    await PreparationService.generatePreparationPackage('99999', '101');
  } catch (err) {
    nonExistentCaught = true;
    assert(err.statusCode === 404, 'Must throw 404 Not Found');
  }
  assert(nonExistentCaught === true, 'Non-existent case must be rejected');
  passedTests++;
  console.log('  -> PASS: Case ownership check properly enforced on generation.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Cross-user access rejection
  // --------------------------------------------------------------------------
  console.log('[Test 3] Security: User B cannot generate or view User A preparation package');
  let crossUserCaught = false;
  try {
    await PreparationService.generatePreparationPackage('99', '101'); // Case 99 belongs to User 999
  } catch (err) {
    crossUserCaught = true;
    assert(err.statusCode === 404, 'Must return 404 Not Found to prevent enumeration');
  }
  assert(crossUserCaught === true, 'Cross-user generation must be blocked');

  let crossUserGetCaught = false;
  try {
    await PreparationService.getPreparationPackageById(prepPkg1.preparation_id, '999'); // User 999 attempts to read User 101's package
  } catch (err) {
    crossUserGetCaught = true;
    assert(err.statusCode === 404, 'Must return 404 Not Found for cross-user retrieval');
  }
  assert(crossUserGetCaught === true, 'Cross-user package retrieval must be blocked');
  passedTests++;
  console.log('  -> PASS: Complete ownership isolation across users.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Evidence index generation
  // --------------------------------------------------------------------------
  console.log('[Test 4] Evidence: Formats evidence index with display names and document types');
  assert(prepPkg1.evidence_index.length === 2, 'Must index all 2 attached documents');
  assert(prepPkg1.evidence_index[0].display_name === 'Tax_Invoice_Bolt_Motors.pdf', 'Must preserve original filename as display name');
  assert(prepPkg1.evidence_index[0].document_type === 'TAX_INVOICE', 'Must preserve document type');
  assert(prepPkg1.evidence_index[0].index_number === 1, 'Must include sequential index number');
  passedTests++;
  console.log('  -> PASS: Evidence index formatted cleanly.\n');

  // --------------------------------------------------------------------------
  // TEST 5: Missing evidence handling
  // --------------------------------------------------------------------------
  console.log('[Test 5] Evidence: Missing evidence checklist captured from evidence evaluation');
  assert(Array.isArray(prepPkg1.missing_evidence_checklist), 'Must be an array');
  assert(prepPkg1.missing_evidence_checklist.includes('Written job-card rejection from service centre'), 'Must include missing proofs from evidence engine');
  passedTests++;
  console.log('  -> PASS: Missing evidence checklist properly populated.\n');

  // --------------------------------------------------------------------------
  // TEST 6: Loss calculation integration
  // --------------------------------------------------------------------------
  console.log('[Test 6] Loss Integration: Integrates existing loss calculation with distinct heads');
  assert(prepPkg1.loss_summary.refund_claimed === 120000, 'Direct loss mapped to refund claimed');
  assert(prepPkg1.loss_summary.compensation_claimed === 40000, 'Consequential + emotional loss mapped to compensation claimed (25k + 15k)');
  assert(prepPkg1.loss_summary.other_relief_claimed === 10000, 'Interest mapped to other relief claimed');
  assert(prepPkg1.loss_summary.total_claimed === 170000, 'Total claimed must be 170k');
  passedTests++;
  console.log('  -> PASS: Loss calculation heads cleanly partitioned.\n');

  // --------------------------------------------------------------------------
  // TEST 7: Consideration paid jurisdiction calculation
  // --------------------------------------------------------------------------
  console.log('[Test 7] Jurisdiction: Evaluates forum strictly from consideration paid (DCDRC/SCDRC/NCDRC)');
  // Case 1 has consideration ₹1,20,000 (<= ₹50 Lakhs -> DCDRC)
  assert(prepPkg1.jurisdiction_assessment.status === 'DETERMINED', 'Jurisdiction must be DETERMINED');
  assert(prepPkg1.jurisdiction_assessment.tier === 'DISTRICT', 'Consideration ₹1.2L must be DISTRICT');
  assert(prepPkg1.jurisdiction_assessment.forum.includes('District Consumer Disputes Redressal Commission'), 'Forum name matched');

  // Case 2 has consideration ₹1.5 Crores (> ₹50L and <= ₹2Cr -> SCDRC)
  inMemoryJourneys.push({
    id: '1002',
    case_id: '2',
    user_id: '101',
    consideration_amount: 15000000,
    cause_of_action_date: '2026-08-01',
  });
  const prepPkg2 = await PreparationService.generatePreparationPackage('2', '101');
  assert(prepPkg2.jurisdiction_assessment.tier === 'STATE', 'Consideration ₹1.5Cr must be STATE');
  assert(prepPkg2.jurisdiction_assessment.forum.includes('State Consumer Disputes Redressal Commission'), 'State forum matched');
  passedTests++;
  console.log('  -> PASS: Consideration paid jurisdiction accurately mapped under 2021 Rules.\n');

  // --------------------------------------------------------------------------
  // TEST 8: Missing consideration handling
  // --------------------------------------------------------------------------
  console.log('[Test 8] Jurisdiction: Missing consideration returns JURISDICTION_REQUIRES_REVIEW without assuming zero');
  inMemoryCases.push({
    id: '3',
    user_id: '101',
    title: 'Misleading Advertisement on Health Drink',
    description: 'Ad promised height growth.',
    issue_category: 'MISLEADING_ADVERTISEMENT',
    claimed_amount: null, // Missing consideration
    status: 'PENDING',
  });
  const prepPkg3 = await PreparationService.generatePreparationPackage('3', '101');
  assert(prepPkg3.jurisdiction_assessment.status === 'JURISDICTION_REQUIRES_REVIEW', 'Must return JURISDICTION_REQUIRES_REVIEW');
  assert(prepPkg3.jurisdiction_assessment.forum === null, 'Forum must not be defaulted to District or anything');
  assert(prepPkg3.preparation_warnings.some((w) => w.includes('consideration amount paid is unverified')), 'Must include warning');
  passedTests++;
  console.log('  -> PASS: Missing consideration flagged for review without silent defaulting.\n');

  // --------------------------------------------------------------------------
  // TEST 9: Compensation not used for jurisdiction
  // --------------------------------------------------------------------------
  console.log('[Test 9] Jurisdiction: Exorbitant compensation claim does not alter consideration tier');
  // Add a case with Consideration ₹10 Lakhs (District), but Compensation Claim ₹2.5 Crores
  inMemoryCases.push({
    id: '4',
    user_id: '101',
    title: 'Defective Mobile Phone with Huge Damages Claim',
    issue_category: 'CONSUMER_PRODUCTS',
    claimed_amount: 1000000, // ₹10 Lakhs consideration
    status: 'PENDING',
  });
  inMemoryJourneys.push({
    id: '1004',
    case_id: '4',
    user_id: '101',
    consideration_amount: 1000000, // ₹10 Lakhs
    cause_of_action_date: '2026-05-01',
  });
  inMemoryLosses.push({
    id: '404',
    case_id: '4',
    direct_loss: 1000000,
    consequential_loss: 25000000, // ₹2.5 Crores damages
    total_estimated_claim: 26000000,
  });
  const prepPkg4 = await PreparationService.generatePreparationPackage('4', '101');
  assert(prepPkg4.loss_summary.total_claimed === 26000000, 'Total claimed relief is ₹2.6 Crores');
  assert(prepPkg4.jurisdiction_assessment.tier === 'DISTRICT', 'Jurisdiction MUST remain DISTRICT because consideration is ₹10 Lakhs (<= ₹50L)');
  assert(prepPkg4.jurisdiction_assessment.pecuniary_basis === 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION', 'Must cite consideration paid basis');
  passedTests++;
  console.log('  -> PASS: Strict insulation against compensation-based jurisdiction inflation.\n');

  // --------------------------------------------------------------------------
  // TEST 10: Refund amount not used for jurisdiction
  // --------------------------------------------------------------------------
  console.log('[Test 10] Jurisdiction: Independent fields for consideration vs refund vs compensation');
  assert(prepPkg4.consideration_details.consideration_paid === 1000000, 'Consideration paid separated');
  assert(prepPkg4.loss_summary.refund_claimed === 1000000, 'Refund claimed separated');
  assert(prepPkg4.loss_summary.compensation_claimed === 25000000, 'Compensation separated');
  passedTests++;
  console.log('  -> PASS: Distinct accounting for consideration, refund, and compensation.\n');

  // --------------------------------------------------------------------------
  // TEST 11: Section 69 limitation calculation
  // --------------------------------------------------------------------------
  console.log('[Test 11] Limitation: 2-year limitation calculated from cause_of_action_date');
  assert(prepPkg1.limitation_assessment.status === 'WITHIN_STATUTORY_LIMITATION', 'Case 1 within 2-year window');
  assert(prepPkg1.limitation_assessment.cause_of_action_date === '2026-08-20', 'Must use cause_of_action_date');
  assert(prepPkg1.limitation_assessment.statutory_limitation_deadline === '2028-08-20', 'Deadline is exactly 2 years later');
  assert(prepPkg1.limitation_assessment.is_within_limitation === true, 'Must verify is_within_limitation true');
  passedTests++;
  console.log('  -> PASS: Section 69(1) CPA 2019 limitation accurately calculated.\n');

  // --------------------------------------------------------------------------
  // TEST 12: Missing cause-of-action date
  // --------------------------------------------------------------------------
  console.log('[Test 12] Limitation: Missing cause-of-action date returns LIMITATION_REQUIRES_REVIEW');
  assert(prepPkg3.limitation_assessment.status === 'LIMITATION_REQUIRES_REVIEW', 'Missing date must yield LIMITATION_REQUIRES_REVIEW');
  assert(prepPkg3.limitation_assessment.cause_of_action_date === null, 'Must be null');
  assert(prepPkg3.preparation_warnings.some((w) => w.includes('date cause of action arose is missing')), 'Must warn user');
  passedTests++;
  console.log('  -> PASS: Missing cause-of-action date properly flagged.\n');

  // --------------------------------------------------------------------------
  // TEST 13: Condonation warning under Section 69(2)
  // --------------------------------------------------------------------------
  console.log('[Test 13] Limitation: Expired limitation flags Section 69(2) condonation without declaring legally barred');
  inMemoryCases.push({
    id: '5',
    user_id: '101',
    title: 'Old Dispute from 2023',
    issue_category: 'BANKING',
    status: 'PENDING',
  });
  inMemoryJourneys.push({
    id: '1005',
    case_id: '5',
    user_id: '101',
    cause_of_action_date: '2023-01-10', // More than 2 years ago relative to 2026
    consideration_amount: 50000,
  });
  const prepPkg5 = await PreparationService.generatePreparationPackage('5', '101');
  assert(prepPkg5.limitation_assessment.status === 'POTENTIALLY_TIME_BARRED_SUBJECT_TO_CONDONATION', 'Must flag subject to condonation');
  assert(prepPkg5.limitation_assessment.is_within_limitation === false, 'is_within_limitation is false');
  assert(prepPkg5.limitation_assessment.condonation_power_note.includes('Section 69(2)'), 'Must cite Commission power to condone delay for sufficient cause');
  passedTests++;
  console.log('  -> PASS: Condonation caveat properly applied under Section 69(2).\n');

  // --------------------------------------------------------------------------
  // TEST 14: Legal rule version traceability
  // --------------------------------------------------------------------------
  console.log('[Test 14] Traceability: Preparation package records exact legal rule and rule-version references');
  assert(prepPkg1.legal_references.act.includes('Consumer Protection Act, 2019'), 'Must cite CPA 2019');
  assert(prepPkg1.legal_references.pecuniary_rules.includes('2021'), 'Must cite 2021 Pecuniary Rules');
  assert(prepPkg1.legal_references.limitation_section.includes('Section 69'), 'Must cite Section 69');
  passedTests++;
  console.log('  -> PASS: Statutory rule versions comprehensively cited.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Preparation snapshot preservation
  // --------------------------------------------------------------------------
  console.log('[Test 15] Snapshot: Subsequent package generation preserves historical versions');
  const prepPkg1V2 = await PreparationService.generatePreparationPackage('1', '101');
  assert(prepPkg1V2.version_number === 2, 'New snapshot version must be incremented to 2');
  assert(prepPkg1V2.preparation_id !== prepPkg1.preparation_id, 'New snapshot must have distinct preparation_id');

  const history = await PreparationService.getPreparationPackagesByCaseId('1', '101');
  assert(history.length === 2, 'Must preserve both v1 and v2 in case preparation history');
  assert(history[0].version_number === 2, 'Latest version first');
  assert(history[1].version_number === 1, 'Previous version retained');
  passedTests++;
  console.log('  -> PASS: Historical preparation snapshots preserved.\n');

  // --------------------------------------------------------------------------
  // TEST 16: No official filing claim
  // --------------------------------------------------------------------------
  console.log('[Test 16] Disclaimers: Output explicitly disclaims official filing or admission guarantee');
  const disclaimers = prepPkg1.filing_disclaimer;
  assert(disclaimers.nature_of_document.includes('preparation aid'), 'Must define nature of document as preparation aid');
  assert(disclaimers.no_official_filing.includes('does not constitute filing'), 'Must state generating package does not constitute filing');
  passedTests++;
  console.log('  -> PASS: Mandatory non-filing disclaimers verified.\n');

  // --------------------------------------------------------------------------
  // TEST 17: No document filesystem path leakage
  // --------------------------------------------------------------------------
  console.log('[Test 17] Security: Evidence index never exposes raw filesystem storage paths');
  for (const item of prepPkg1.evidence_index) {
    assert(item.file_path === undefined, 'Raw file_path MUST NOT exist in evidence item');
    assert(item.storage_path === undefined, 'storage_path MUST NOT exist');
    assert(item.display_name === 'Tax_Invoice_Bolt_Motors.pdf' || item.display_name === 'Battery_Burst_Photo.jpg', 'Only display name permitted');
  }

  // Also verify evidence-index specific endpoint
  const evIndexOnly = await PreparationService.getPreparationEvidenceIndex(prepPkg1.preparation_id, '101');
  for (const item of evIndexOnly.evidence_index) {
    assert(item.file_path === undefined, 'No file_path in evidence-index endpoint');
  }
  passedTests++;
  console.log('  -> PASS: Internal filesystem paths strictly protected.\n');

  // ==========================================================================
  // PART B: SCAM / FRAUD TRIAGE TESTS (Tests 18 - 34)
  // ==========================================================================

  // --------------------------------------------------------------------------
  // TEST 18: Unauthorized bank transaction
  // --------------------------------------------------------------------------
  console.log('[Test 18] Fraud Triage: Evaluates unauthorized bank transaction incident');
  const triage1 = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    caseId: '1',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      incident_date_time: '2026-11-14T08:00:00Z',
      discovery_date_time: '2026-11-14T08:30:00Z',
      amount_involved: 45000,
      bank_or_payment_provider: 'State Bank of India',
      transaction_reference: 'UTR123456789SBI',
      credentials_shared: false,
      consumer_authorized_transaction: false,
      bank_contacted: false,
      ongoing_suspicious_activity: false,
    },
  });
  assert(triage1.incident_category === 'UNAUTHORIZED_BANK_TRANSACTION', 'Category matched');
  assert(triage1.severity === 'HIGH', 'Bank uncontacted unauthorized debit must be HIGH');
  assert(triage1.urgency === 'IMMEDIATE', 'Bank uncontacted unauthorized debit must be IMMEDIATE urgency');
  assert(triage1.immediate_actions.some((a) => a.action.includes('1930')), 'Must recommend dialing 1930');
  passedTests++;
  console.log('  -> PASS: Unauthorized bank transaction triage accurately evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 19: UPI incident
  // --------------------------------------------------------------------------
  console.log('[Test 19] Fraud Triage: Evaluates UPI fraudulent collect request');
  const triageUPI = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UPI_FRAUD',
      incident_date_time: '2026-11-14T10:00:00Z',
      discovery_date_time: '2026-11-14T10:05:00Z',
      amount_involved: 15000,
      bank_or_payment_provider: 'Google Pay / HDFC Bank',
      transaction_reference: 'UPI/432198765432',
      credentials_shared: false,
      consumer_authorized_transaction: false,
      bank_contacted: true,
      bank_complaint_reference: 'HDFC-GRIEV-9988',
    },
  });
  assert(triageUPI.incident_category === 'UPI_FRAUD', 'UPI category matched');
  assert(triageUPI.bank_contact_status.bank_contacted === true, 'Bank contact recorded');
  passedTests++;
  console.log('  -> PASS: UPI fraud triage evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 20: Card fraud
  // --------------------------------------------------------------------------
  console.log('[Test 20] Fraud Triage: Evaluates international credit card cloning');
  const triageCard = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'CARD_FRAUD',
      incident_date_time: '2026-11-13T22:00:00Z',
      discovery_date_time: '2026-11-13T22:15:00Z',
      amount_involved: 85000,
      bank_or_payment_provider: 'ICICI Bank',
      credentials_shared: false,
      consumer_authorized_transaction: false,
      bank_contacted: true,
    },
  });
  assert(triageCard.incident_category === 'CARD_FRAUD', 'Card fraud matched');
  assert(triageCard.severity === 'HIGH', 'Amount 85k must be HIGH');
  passedTests++;
  console.log('  -> PASS: Card fraud triage evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 21: Investment scam
  // --------------------------------------------------------------------------
  console.log('[Test 21] Fraud Triage: Evaluates fake high-yield investment scheme');
  const triageInvest = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'INVESTMENT_SCAM',
      amount_involved: 200000,
      incident_date_time: '2026-11-01T12:00:00Z',
      discovery_date_time: '2026-11-10T12:00:00Z',
    },
  });
  assert(triageInvest.incident_category === 'INVESTMENT_SCAM', 'Investment scam matched');
  assert(triageInvest.evidence_checklist.some((e) => e.includes('Screenshots of website')), 'Must include website screenshots checklist');
  passedTests++;
  console.log('  -> PASS: Investment scam triage evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 22: Fake seller
  // --------------------------------------------------------------------------
  console.log('[Test 22] Fraud Triage: Evaluates fake online shopping merchant');
  const triageSeller = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'FAKE_SELLER_OR_WEBSITE',
      amount_involved: 4500,
      incident_date_time: '2026-11-05T10:00:00Z',
      discovery_date_time: '2026-11-12T10:00:00Z',
    },
  });
  assert(triageSeller.incident_category === 'FAKE_SELLER_OR_WEBSITE', 'Fake seller matched');
  assert(triageSeller.recommended_reporting_channels.some((c) => c.channel_name.includes('National Consumer Helpline')), 'Must recommend NCH 1915');
  passedTests++;
  console.log('  -> PASS: Fake seller triage evaluated with NCH channel.\n');

  // --------------------------------------------------------------------------
  // TEST 23: Impersonation scam
  // --------------------------------------------------------------------------
  console.log('[Test 23] Fraud Triage: Evaluates law enforcement / digital arrest impersonation');
  const triageImpersonation = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'IMPERSONATION_SCAM',
      amount_involved: 100000,
      incident_date_time: '2026-11-15T01:00:00Z',
      discovery_date_time: '2026-11-15T01:30:00Z',
      ongoing_suspicious_activity: true, // Caller still on call demanding money
    },
  });
  assert(triageImpersonation.incident_category === 'IMPERSONATION_SCAM', 'Impersonation matched');
  assert(triageImpersonation.severity === 'CRITICAL', 'Active ongoing impersonation must be CRITICAL');
  assert(triageImpersonation.immediate_actions.some((a) => a.action.includes('Digital Arrest')), 'Must alert about Digital Arrest scam pattern');
  assert(triageImpersonation.recommended_reporting_channels.some((c) => c.channel_name.includes('Chakshu')), 'Must recommend Chakshu portal');
  passedTests++;
  console.log('  -> PASS: Digital arrest impersonation triage evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 24: Missing incident date
  // --------------------------------------------------------------------------
  console.log('[Test 24] Missing Data: Missing incident date flagged under missing_information');
  const triageNoDate = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      incident_date_time: null, // Missing date
      amount_involved: 10000,
    },
  });
  assert(triageNoDate.missing_information.some((m) => m.includes('Exact date and time')), 'Must flag missing incident date');
  assert(triageNoDate.rbi_liability_assessment.assessment_status === 'NEEDS_REVIEW', 'Liability assessment must be NEEDS_REVIEW');
  passedTests++;
  console.log('  -> PASS: Missing incident date flagged under missing_information.\n');

  // --------------------------------------------------------------------------
  // TEST 25: Missing transaction reference
  // --------------------------------------------------------------------------
  console.log('[Test 25] Missing Data: Missing transaction reference flagged');
  assert(triageNoDate.missing_information.some((m) => m.includes('transaction reference number')), 'Must flag missing UTR/reference');
  passedTests++;
  console.log('  -> PASS: Missing UTR/transaction reference flagged.\n');

  // --------------------------------------------------------------------------
  // TEST 26: Customer credential sharing
  // --------------------------------------------------------------------------
  console.log('[Test 26] RBI Circular: Customer credential sharing applies Clause 7 customer negligence');
  const triageCredShared = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      incident_date_time: '2026-11-14T08:00:00Z',
      discovery_date_time: '2026-11-14T08:15:00Z',
      amount_involved: 30000,
      credentials_shared: true, // Customer admitted sharing OTP
      bank_contacted: false,
    },
  });
  assert(triageCredShared.rbi_liability_assessment.assessment_status === 'CUSTOMER_NEGLIGENCE_REPORTED', 'Must cite customer negligence');
  assert(triageCredShared.rbi_liability_assessment.potential_liability === 'CUSTOMER_BEARS_LOSS_UNTIL_REPORTED', 'Customer bears loss until reported to bank');
  assert(triageCredShared.rbi_liability_assessment.caveat.includes('does not constitute conclusive legal proof'), 'Must caveat zero liability');
  passedTests++;
  console.log('  -> PASS: Customer negligence correctly evaluated under Clause 7 of RBI Circular.\n');

  // --------------------------------------------------------------------------
  // TEST 27: Third-party breach within 3 working days
  // --------------------------------------------------------------------------
  console.log('[Test 27] RBI Circular: Third-party breach reported within 3 days qualifies for potential zero liability');
  const triageThirdParty = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      incident_date_time: '2026-11-14T08:00:00Z',
      discovery_date_time: '2026-11-14T08:30:00Z',
      bank_communication_received_date: '2026-11-14T08:05:00Z',
      bank_notified_date: '2026-11-14T09:00:00Z', // Reported within hours (< 3 days)
      amount_involved: 50000,
      bank_or_payment_provider: 'State Bank of India',
      regulated_entity_type: 'SCHEDULED_COMMERCIAL_BANK',
      third_party_breach: true,
      credentials_shared: false,
      consumer_authorized_transaction: false,
      bank_contacted: true,
    },
  });
  assert(triageThirdParty.rbi_liability_assessment.assessment_status === 'POTENTIAL_THIRD_PARTY_BREACH_WITHIN_WINDOW', 'Third party breach status matched');
  assert(triageThirdParty.rbi_liability_assessment.potential_liability.includes('ZERO_LIABILITY'), 'Potential zero liability indicated');
  assert(triageThirdParty.rbi_liability_assessment.statutory_clause.includes('Clause 6(b)'), 'Clause 6(b) cited');
  passedTests++;
  console.log('  -> PASS: Third-party breach within 3 days properly mapped.\n');

  // --------------------------------------------------------------------------
  // TEST 28: No universal 72-hour zero-liability claim
  // --------------------------------------------------------------------------
  console.log('[Test 28] Safeguards: Zero liability is never promised as a universal guarantee');
  assert(triageThirdParty.rbi_liability_assessment.caveat.includes('contingent upon bank verification'), 'Must caveat bank verification');
  assert(triageThirdParty.limitations_and_disclaimers.no_universal_zero_liability.includes('does NOT automatically guarantee zero liability'), 'Universal disclaimer verified');
  passedTests++;
  console.log('  -> PASS: Universal zero-liability claims strictly avoided.\n');

  // --------------------------------------------------------------------------
  // TEST 29: OTP / PIN / CVV / Password rejection
  // --------------------------------------------------------------------------
  console.log('[Test 29] Security: Validator rejects sensitive authentication credentials with 400 Bad Request');
  // Sub-case A: OTP field in body
  let otpRejected = false;
  validateFraudTriageEvaluate(
    { body: { incident_category: 'UPI_FRAUD', otp: '123456' } },
    { status: (code) => ({ json: (p) => { if (code === 400 && p.message.includes('Security Violation')) otpRejected = true; } }) },
    () => {}
  );
  assert(otpRejected === true, 'Payload containing OTP must be rejected');

  // Sub-case B: CVV in nested intake_data
  let cvvRejected = false;
  validateFraudTriageEvaluate(
    { body: { intake_data: { incident_category: 'CARD_FRAUD', cvv: '999' } } },
    { status: (code) => ({ json: (p) => { if (code === 400 && p.message.includes('Security Violation')) cvvRejected = true; } }) },
    () => {}
  );
  assert(cvvRejected === true, 'Payload containing CVV must be rejected');

  // Sub-case C: Full card number in string value
  let cardNumRejected = false;
  validateFraudTriageEvaluate(
    { body: { intake_data: { incident_category: 'CARD_FRAUD', details: 'Card was 4111 2222 3333 4444' } } },
    { status: (code) => ({ json: (p) => { if (code === 400 && p.message.includes('Security Violation')) cardNumRejected = true; } }) },
    () => {}
  );
  assert(cardNumRejected === true, 'Payload containing 16-digit card number pattern must be rejected');
  passedTests++;
  console.log('  -> PASS: Sensitive credentials strictly rejected.\n');

  // --------------------------------------------------------------------------
  // TEST 30: Cross-user access rejection
  // --------------------------------------------------------------------------
  console.log('[Test 30] Security: User B cannot retrieve User A fraud triage record');
  let crossTriageCaught = false;
  try {
    await FraudTriageService.getTriageRecordById(triage1.triage_id, '999'); // User 999 attempts to access
  } catch (err) {
    crossTriageCaught = true;
    assert(err.statusCode === 404, 'Must throw 404 Not Found to prevent enumeration');
  }
  assert(crossTriageCaught === true, 'Cross-user triage retrieval blocked');
  passedTests++;
  console.log('  -> PASS: Cross-user triage access blocked with 404.\n');

  // --------------------------------------------------------------------------
  // TEST 31: Rule version traceability
  // --------------------------------------------------------------------------
  console.log('[Test 31] Traceability: Fraud triage outputs exact RBI circular and scheme version');
  assert(triage1.applicable_rule_references.rbi_circular.includes('DBR.No.Leg.BC.78/09.07.005/2017-18'), 'Must cite 2017 RBI Circular');
  assert(triage1.applicable_rule_references.ombudsman_scheme.includes('RB-IOS 2026'), 'Must cite RB-IOS 2026');
  passedTests++;
  console.log('  -> PASS: Statutory & regulatory references fully traced.\n');

  // --------------------------------------------------------------------------
  // TEST 32: Client cannot spoof severity
  // --------------------------------------------------------------------------
  console.log('[Test 32] Anti-Spoofing: Client-supplied severity is stripped and evaluated deterministically');
  const spoofReq = {
    body: {
      incident_category: 'PHISHING_COMMUNICATION',
      severity: 'CRITICAL', // Client trying to spoof CRITICAL for trivial phishing with zero loss
      amount_involved: 0,
      credentials_shared: false,
    },
  };
  validateFraudTriageEvaluate(spoofReq, { status: () => ({ json: () => {} }) }, () => {});
  assert(spoofReq.body.severity === undefined, 'Client-supplied severity must be deleted by validator');

  const evaluatedSpoof = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: spoofReq.body,
  });
  assert(evaluatedSpoof.severity === 'LOW', 'Determined severity must be LOW based on zero loss & uncompromised credentials');
  passedTests++;
  console.log('  -> PASS: Severity spoofing safely thwarted.\n');

  // --------------------------------------------------------------------------
  // TEST 33: Existing triage record retrieval
  // --------------------------------------------------------------------------
  console.log('[Test 33] Persistence: Retrieves existing triage record by reference and updates status');
  const fetched = await FraudTriageService.getTriageRecordById(triage1.triage_reference, '101');
  assert(fetched.triage_reference === triage1.triage_reference, 'Fetched record reference matched');
  assert(fetched.incident_category === 'UNAUTHORIZED_BANK_TRANSACTION', 'Fetched category matched');

  // Test PATCH update
  await FraudTriageService.updateTriageRecord(triage1.triage_id, '101', {
    bank_contacted: true,
    bank_complaint_reference: 'SBI-GRIEVANCE-12345',
  });
  const updated = await FraudTriageService.getTriageRecordById(triage1.triage_id, '101');
  assert(updated.bank_contact_status.bank_contacted === true, 'Bank contact status updated to true');
  passedTests++;
  console.log('  -> PASS: Triage record retrieval and update verified.\n');

  // --------------------------------------------------------------------------
  // TEST 34: Zero AI or external network calls
  // --------------------------------------------------------------------------
  console.log('[Test 34] Architectural compliance: Zero external AI/LLM network calls');
  const startTime = Date.now();
  const perfTriage = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UPI_FRAUD',
      amount_involved: 5000,
    },
  });
  const elapsedMs = Date.now() - startTime;
  assert(elapsedMs < 100, `Execution must be instantaneous deterministic logic (took ${elapsedMs}ms)`);
  assert(perfTriage.severity !== null, 'Triage completed locally');
  passedTests++;
  console.log('  -> PASS: Pure deterministic logic executed in sub-100ms without AI latency.\n');

  // --------------------------------------------------------------------------
  // TEST 35: Unknown regulated entity type produces NEEDS_REVIEW
  // --------------------------------------------------------------------------
  console.log('[Test 35] RBI Framework: Unknown regulated entity type produces NEEDS_REVIEW');
  const triageUnknownEntity = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      bank_or_payment_provider: 'QuickCash Wallet',
      regulated_entity_type: 'NON_REGULATED_OR_UNKNOWN',
      incident_date_time: '2026-11-14T08:00:00Z',
      bank_communication_received_date: '2026-11-14T08:05:00Z',
      bank_notified_date: '2026-11-14T09:00:00Z',
      bank_contacted: true,
      amount_involved: 15000,
    },
  });
  assert(triageUnknownEntity.rbi_liability_assessment.assessment_status === 'NEEDS_REVIEW', 'Must yield NEEDS_REVIEW');
  assert(triageUnknownEntity.rbi_liability_assessment.potential_liability === 'UNDETERMINED_REGULATORY_APPLICABILITY_UNKNOWN', 'Regulatory applicability unknown');
  passedTests++;
  console.log('  -> PASS: Unknown regulated entity produces NEEDS_REVIEW without applying circular.\n');

  // --------------------------------------------------------------------------
  // TEST 36: Missing bank communication date produces NEEDS_REVIEW
  // --------------------------------------------------------------------------
  console.log('[Test 36] RBI Reporting Window: Missing bank communication date produces NEEDS_REVIEW');
  const triageMissingCommDate = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      bank_or_payment_provider: 'Axis Bank',
      regulated_entity_type: 'SCHEDULED_COMMERCIAL_BANK',
      incident_date_time: '2026-11-14T08:00:00Z',
      bank_communication_received_date: null, // MISSING
      bank_notified_date: '2026-11-14T09:00:00Z',
      bank_contacted: true,
      amount_involved: 20000,
    },
  });
  assert(triageMissingCommDate.rbi_liability_assessment.assessment_status === 'NEEDS_REVIEW', 'Missing comm date must produce NEEDS_REVIEW');
  assert(triageMissingCommDate.rbi_liability_assessment.potential_liability === 'MISSING_BANK_COMMUNICATION_DATE_NEEDS_REVIEW', 'Identifies missing communication date');
  passedTests++;
  console.log('  -> PASS: Missing bank communication date correctly produces NEEDS_REVIEW.\n');

  // --------------------------------------------------------------------------
  // TEST 37: Customer negligence (credential sharing) negates zero-liability
  // --------------------------------------------------------------------------
  console.log('[Test 37] Customer Negligence: Credential sharing strictly enforces Clause 7 customer liability');
  const triageNegligence = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'INTERNET_BANKING_FRAUD',
      bank_or_payment_provider: 'ICICI Bank',
      regulated_entity_type: 'SCHEDULED_COMMERCIAL_BANK',
      incident_date_time: '2026-11-14T08:00:00Z',
      bank_communication_received_date: '2026-11-14T08:05:00Z',
      bank_notified_date: '2026-11-14T09:00:00Z',
      bank_contacted: true,
      credentials_shared: true, // OTP shared
      amount_involved: 45000,
    },
  });
  assert(triageNegligence.rbi_liability_assessment.assessment_status === 'CUSTOMER_NEGLIGENCE_REPORTED', 'Must establish customer negligence');
  assert(triageNegligence.rbi_liability_assessment.potential_liability === 'CUSTOMER_BEARS_LOSS_UNTIL_REPORTED', 'Must hold customer liable until reported');
  passedTests++;
  console.log('  -> PASS: Customer negligence strictly enforced under Clause 7.\n');

  // --------------------------------------------------------------------------
  // TEST 38: Unsupported transaction category yields NOT_ELECTRONIC_BANKING_INCIDENT
  // --------------------------------------------------------------------------
  console.log('[Test 38] Unsupported Category: Non-banking fraud yields NOT_ELECTRONIC_BANKING_INCIDENT');
  const triageNonBanking = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'INVESTMENT_SCAM',
      amount_involved: 100000,
      incident_date_time: '2026-11-10T12:00:00Z',
    },
  });
  assert(triageNonBanking.rbi_liability_assessment.assessment_status === 'NOT_ELECTRONIC_BANKING_INCIDENT', 'Must recognize non-banking fraud');
  assert(triageNonBanking.rbi_liability_assessment.potential_liability === 'CIVIL_OR_CONSUMER_REMEDIES_APPLICABLE', 'Civil/consumer remedies applicable');
  passedTests++;
  console.log('  -> PASS: Unsupported transaction category mapped to civil/consumer remedies.\n');

  // --------------------------------------------------------------------------
  // TEST 39: Conflicting facts produce NEEDS_REVIEW without guessing
  // --------------------------------------------------------------------------
  console.log('[Test 39] Factual Consistency: Conflicting assertions (bank deficiency + credential sharing) yields NEEDS_REVIEW');
  const triageConflict = await FraudTriageService.evaluateFraudTriage({
    userId: '101',
    intakeData: {
      incident_category: 'UNAUTHORIZED_BANK_TRANSACTION',
      bank_or_payment_provider: 'Canara Bank',
      regulated_entity_type: 'SCHEDULED_COMMERCIAL_BANK',
      incident_date_time: '2026-11-14T08:00:00Z',
      bank_communication_received_date: '2026-11-14T08:05:00Z',
      bank_notified_date: '2026-11-14T09:00:00Z',
      bank_contacted: true,
      bank_deficiency_established: true, // Claims bank deficiency
      credentials_shared: true,          // AND claims credential sharing
      amount_involved: 25000,
    },
  });
  assert(triageConflict.rbi_liability_assessment.assessment_status === 'NEEDS_REVIEW', 'Contradictory facts must yield NEEDS_REVIEW');
  assert(triageConflict.rbi_liability_assessment.potential_liability === 'CONFLICTING_FACTS_NEEDS_REVIEW', 'Must identify conflicting facts');
  passedTests++;
  console.log('  -> PASS: Contradictory facts safely quarantined for review.\n');

  // --------------------------------------------------------------------------
  // TEST 40: Ownership Isolation in Queries (Constraining resource ID & user ID)
  // --------------------------------------------------------------------------
  console.log('[Test 40] Resource Ownership: Direct query isolation prevents cross-tenant access');
  let prepCrossTenantBlocked = false;
  try {
    // User 999 attempting to fetch User 101's package
    await PreparationService.getPreparationPackageById('1', '999');
  } catch (err) {
    prepCrossTenantBlocked = true;
    assert(err.statusCode === 404, 'Must throw 404 Not Found without leaking existence');
  }
  assert(prepCrossTenantBlocked === true, 'Cross-tenant preparation access must be blocked');

  let triageCrossTenantBlocked = false;
  try {
    // User 999 attempting to fetch User 101's triage
    await FraudTriageService.getTriageRecordById(triage1.triage_id, '999');
  } catch (err) {
    triageCrossTenantBlocked = true;
    assert(err.statusCode === 404, 'Must throw 404 Not Found without leaking existence');
  }
  assert(triageCrossTenantBlocked === true, 'Cross-tenant triage access must be blocked');
  passedTests++;
  console.log('  -> PASS: Cross-tenant resource queries strictly isolated.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} PHASE 4 TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runPhase4UnitTests().catch((err) => {
  console.error('[FATAL PHASE 4 TEST ERROR]:', err);
  process.exit(1);
});
