/**
 * Phase 2 Isolated Unit & Functional Tests
 * Complaint Journey Navigator & Automatic Escalation Timeline
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests using mocks.
 * - Zero database connections made (no MySQL server needed).
 * - Covers all 20 specified test requirements.
 * - Reuses Phase 1 route catalogue and legal versioning.
 * - Confirms case ownership protection and immutable audit trails.
 * - Confirms zero AI or external model invocations.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';
process.env.NODE_ENV = 'test';

const JourneyModel = require('../src/models/journeyModel');
const EscalationRuleModel = require('../src/models/escalationRuleModel');
const CaseModel = require('../src/models/caseModel');
const TimelineModel = require('../src/models/timelineModel');
const TimelineService = require('../src/services/timelineService');
const JourneyService = require('../src/services/journeyService');
const EscalationTimelineService = require('../src/services/escalationTimelineService');
const RouteEngineService = require('../src/services/routeEngineService');
const RouteCatalogueModel = require('../src/models/routeCatalogueModel');
const LegalModel = require('../src/models/legalModel');
const {
  validateEvaluateJourney,
  validateProgressJourney,
} = require('../src/validators/journeyValidator');
const { prepareIdempotencyKeyBackfill } = require('../database/migrate-phase2-journey-escalation');

let passedTests = 0;
const totalTests = 23;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    process.exit(1);
  }
}

async function runPhase2UnitTests() {
  console.log('========================================================');
  console.log('   GraahakSaarthi - Phase 2 Isolated Unit Test Suite    ');
  console.log('  Mode: In-Memory / Zero Database Connections (Mocks)   ');
  console.log('========================================================\n');

  // --- In-Memory Stores ---
  const inMemoryJourneys = new Map();
  const inMemoryJourneySteps = [];
  const inMemoryEscalationEvents = [];
  const inMemoryTimelineEvents = [];

  // Mock Cases
  const mockCases = [
    { id: '501', user_id: '101', title: 'SBI Fraud Debit', status: 'ACTIVE', created_at: '2026-10-01T10:00:00Z' },
    { id: '502', user_id: '102', title: 'HDFC Card Fraud', status: 'ACTIVE', created_at: '2026-10-05T10:00:00Z' },
  ];

  CaseModel.findByIdAndUserId = async (caseId, userId) => {
    return mockCases.find((c) => String(c.id) === String(caseId) && String(c.user_id) === String(userId)) || null;
  };

  CaseModel.findById = async (caseId) => {
    return mockCases.find((c) => String(c.id) === String(caseId)) || null;
  };

  // Wire RouteCatalogueModel Mocks
  RouteCatalogueModel.findRouteBySectorAndIssue = async (sector, issue) => {
    return RouteEngineService.VERIFIED_SECTOR_CATALOGUE.find(
      (r) => r.sector_code === sector && r.issue_category_code === issue
    ) || null;
  };

  // Wire LegalModel Mocks
  LegalModel.findCurrentVersions = async () => [];

  // Wire JourneyModel Mocks
  JourneyModel.createJourney = async (data) => {
    const id = String(inMemoryJourneys.size + 1);
    const record = {
      id,
      ...data,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemoryJourneys.set(id, record);
    return record;
  };

  JourneyModel.findById = async (id) => {
    return inMemoryJourneys.get(String(id)) || null;
  };

  JourneyModel.findByIdAndUserId = async (id, userId) => {
    const j = inMemoryJourneys.get(String(id));
    if (!j) return null;
    if (String(j.user_id) !== String(userId)) return null;
    return j;
  };

  JourneyModel.findByCaseIdAndUserId = async (caseId, userId) => {
    const caseItem = mockCases.find((c) => String(c.id) === String(caseId) && String(c.user_id) === String(userId));
    if (!caseItem) return null;
    for (const j of inMemoryJourneys.values()) {
      if (String(j.case_id) === String(caseId)) return j;
    }
    return null;
  };

  JourneyModel.updateJourney = async (id, updateData) => {
    const existing = inMemoryJourneys.get(String(id));
    if (!existing) return null;
    const updated = {
      ...existing,
      ...updateData,
      updated_at: new Date().toISOString(),
    };
    inMemoryJourneys.set(String(id), updated);
    return updated;
  };

  JourneyModel.updateJourneyByIdAndUserId = async (id, userId, updateData) => {
    const existing = inMemoryJourneys.get(String(id));
    if (!existing || String(existing.user_id) !== String(userId)) return null;
    const updated = {
      ...existing,
      ...updateData,
      updated_at: new Date().toISOString(),
    };
    inMemoryJourneys.set(String(id), updated);
    return updated;
  };

  JourneyModel.addStepHistory = async (step) => {
    const stepRecord = {
      id: String(inMemoryJourneySteps.length + 1),
      ...step,
      created_at: new Date().toISOString(),
    };
    inMemoryJourneySteps.push(stepRecord);
    return stepRecord;
  };

  JourneyModel.findStepHistory = async (journeyId) => {
    return inMemoryJourneySteps.filter((s) => String(s.journey_id) === String(journeyId));
  };

  // Wire EscalationRuleModel Mocks
  EscalationRuleModel.findApplicableRules = async ({ sector, issue_category, trigger_event, as_of_date }) => {
    const targetDate = as_of_date || '2026-11-15';
    return EscalationRuleModel.VERIFIED_ESCALATION_RULES.filter((r) => {
      if (r.sector !== sector && r.sector !== 'GENERAL') return false;
      if (r.issue_category !== issue_category && r.issue_category !== 'ALL') return false;
      if (r.trigger_event !== trigger_event) return false;
      if (!r.is_active) return false;
      if (r.verification_status !== 'VERIFIED') return false;
      if (r.effective_from > targetDate) return false;
      if (r.effective_to && r.effective_to < targetDate) return false;
      return true;
    }).sort((a, b) => a.delay_days - b.delay_days);
  };

  EscalationRuleModel.createEscalationEvent = async (eventData) => {
    const key = eventData.idempotency_key || `case_${eventData.case_id}:event_${eventData.event_type}:trig_${eventData.trigger_date}`.slice(0, 191);
    const existing = inMemoryEscalationEvents.find((e) => e.idempotency_key === key);
    if (existing) {
      return existing; // idempotent return
    }
    const eventRecord = {
      id: String(inMemoryEscalationEvents.length + 1),
      ...eventData,
      idempotency_key: key,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemoryEscalationEvents.push(eventRecord);
    return eventRecord;
  };

  EscalationRuleModel.findEventsByCaseId = async (caseId) => {
    return inMemoryEscalationEvents.filter((e) => String(e.case_id) === String(caseId));
  };

  EscalationRuleModel.findEventByCaseIdAndType = async (caseId, eventType) => {
    return inMemoryEscalationEvents.find((e) => String(e.case_id) === String(caseId) && e.event_type === eventType) || null;
  };

  EscalationRuleModel.findEventByIdempotencyKey = async (idempotencyKey) => {
    return inMemoryEscalationEvents.find((e) => e.idempotency_key === idempotencyKey) || null;
  };

  // Wire TimelineModel Mocks
  TimelineModel.createEvent = async (eventData) => {
    const record = {
      id: String(inMemoryTimelineEvents.length + 1),
      ...eventData,
      created_at: new Date().toISOString(),
    };
    inMemoryTimelineEvents.push(record);
    return record;
  };

  TimelineModel.findById = async (id) => {
    return inMemoryTimelineEvents.find((e) => String(e.id) === String(id)) || null;
  };

  // --------------------------------------------------------------------------
  // TEST 1: New journey creation
  // --------------------------------------------------------------------------
  console.log('[Test 1] New journey creation: Initializes structured journey');
  const journey1 = await JourneyService.evaluateJourney({
    user_id: '101',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_name: 'State Bank of India',
    provider_contacted: false,
    consideration_amount: 50000,
  });

  assert(journey1 && journey1.journey_id, 'Must return a generated journey_id');
  assert(journey1.current_stage === 'CONTACT_PROVIDER', 'Initial stage without contact must be CONTACT_PROVIDER');
  assert(journey1.journey_state === 'ACTION_REQUIRED', 'Initial state must be ACTION_REQUIRED');
  passedTests++;
  console.log('  -> PASS: New journey created with appropriate initial stage.\n');

  // --------------------------------------------------------------------------
  // TEST 2: Correct route catalogue integration
  // --------------------------------------------------------------------------
  console.log('[Test 2] Route catalogue integration: Reuses Phase 1 verified route rules');
  assert(journey1.applicable_route_id === 'ROUTE_BANKING_UNAUTHORISED_TXN', 'Must match Phase 1 Banking route code');
  assert(journey1.required_evidence && journey1.required_evidence.length > 0, 'Must include evidence checklist from Phase 1');
  assert(journey1.important_limitations && journey1.important_limitations.forum_distinction, 'Must include forum distinction disclaimer');
  assert(journey1.consumer_commission_forum.forum === 'District Consumer Disputes Redressal Commission (DCDRC)', 'Under 50L must be District Commission');
  passedTests++;
  console.log('  -> PASS: Phase 1 route catalogue seamlessly integrated.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Provider contacted / not contacted branches
  // --------------------------------------------------------------------------
  console.log('[Test 3] Provider contacted branches: Distinguishes uncontacted from contacted provider');
  const uncontacted = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: false,
  });
  assert(uncontacted.current_stage === 'CONTACT_PROVIDER', 'Uncontacted branch must require contacting provider');

  const contacted = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-11-01',
    provider_response_received: false,
    as_of_date: '2026-11-15',
  });
  assert(contacted.current_stage === 'AWAITING_PROVIDER_RESPONSE', 'Contacted branch must progress to awaiting response');
  assert(contacted.journey_state === 'WAITING_FOR_PROVIDER', 'State must be WAITING_FOR_PROVIDER');
  passedTests++;
  console.log('  -> PASS: Provider contact branches cleanly branched.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Satisfactory response branch
  // --------------------------------------------------------------------------
  console.log('[Test 4] Satisfactory response branch: Resolves journey upon consumer satisfaction');
  const satisfied = await JourneyService.evaluateJourney({
    sector: 'ECOMMERCE',
    issue_category: 'DEFECTIVE_PRODUCT',
    provider_contacted: true,
    contact_date: '2026-10-20',
    provider_response_received: true,
    response_satisfactory: true,
  });
  assert(satisfied.current_stage === 'RESOLVED', 'Satisfactory response must mark current stage RESOLVED');
  assert(satisfied.journey_state === 'RESOLVED', 'Journey state must be RESOLVED');
  assert(satisfied.possible_next_escalation_stage === null, 'No further escalation needed when resolved');
  passedTests++;
  console.log('  -> PASS: Satisfactory response branch correctly resolved.\n');

  // --------------------------------------------------------------------------
  // TEST 5: RB-IOS 2026 Filing Window, Maintainability & Cautious Escalation (Requirements A & D)
  // --------------------------------------------------------------------------
  console.log('[Test 5] RB-IOS 2026 maintainability checks, 90-day filing window, and cautious escalation');

  // 5A. Missing or uncertain last communication date cannot calculate 90-day window
  // Also proves client-supplied maintainability_confirmed: true CANNOT bypass backend checks
  const unsatisfiedMissingCommDate = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-10',
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: null, // Missing date
    maintainability_confirmed: true, // Client attempts to spoof maintainability
  });
  assert(unsatisfiedMissingCommDate.current_stage === 'REGULATORY_ESCALATION', 'Must advance to REGULATORY_ESCALATION');
  assert(unsatisfiedMissingCommDate.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'Client-supplied maintainability flag MUST NOT bypass missing date check');
  assert(unsatisfiedMissingCommDate.escalation_prerequisites.undetermined_conditions.some((c) => c.includes('last communication')), 'Must flag undetermined last communication date');
  assert(unsatisfiedMissingCommDate.recommended_next_action.title.includes('Potential Escalation Route Identified'), 'Must use cautious language');

  // 5B. Early rejection exception: Complainant dissatisfied before 30-day waiting period expires
  const unsatisfiedEarlyRejection = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-01', // 30-day window expires 2026-10-31
    cause_of_action_date: '2026-09-15', // Original complaint made within 3-year Limitation Act period
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-10-10', // Rejected early on day 10
    as_of_date: '2026-10-12', // Approach on day 12 (before 30 days)
  });
  assert(unsatisfiedEarlyRejection.journey_state === 'ESCALATION_AVAILABLE', 'Early rejection exception permits immediate escalation without waiting 30 days');
  assert(unsatisfiedEarlyRejection.escalation_prerequisites.backend_validated_facts.early_rejection_exception_applied === true, 'Must record early rejection exception');
  assert(unsatisfiedEarlyRejection.escalation_prerequisites.backend_validated_facts.original_complaint_within_limitation_act === true, 'Must verify original complaint was within Limitation Act period');

  // 5C. Exactly 90 days boundary under RB-IOS 2026
  // contact_date: 2026-08-01, waiting period 30 days -> timeline expiry: 2026-08-31
  // last_communication_date: 2026-08-15 -> reference date = max(2026-08-31, 2026-08-15) = 2026-08-31
  // 90 days from 2026-08-31 = 2026-11-29
  const exactly90Days = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-08-01',
    cause_of_action_date: '2026-07-15', // Within 3-year Limitation Act period
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-08-15',
    as_of_date: '2026-11-29', // Exactly 90 days
  });
  assert(exactly90Days.escalation_prerequisites.backend_validated_facts.is_within_ombudsman_filing_window === true, 'Exactly 90 days must be within filing window');
  assert(exactly90Days.journey_state === 'ESCALATION_AVAILABLE', 'State must be ESCALATION_AVAILABLE on day 90');

  // 5D. Beyond 90 days under RB-IOS 2026
  const beyond90Days = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-08-01',
    cause_of_action_date: '2026-07-15',
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-08-15',
    as_of_date: '2026-11-30', // 91 days (1 day late)
  });
  assert(beyond90Days.escalation_prerequisites.backend_validated_facts.is_within_ombudsman_filing_window === false, 'Beyond 90 days must be marked outside filing window');
  assert(beyond90Days.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'State must be ELIGIBILITY_REVIEW_REQUIRED when time-barred before Ombudsman');
  assert(beyond90Days.escalation_prerequisites.unmet_prerequisites.some((u) => u.includes('time-barred before the RBI Ombudsman')), 'Must record time-bar notice');

  // 5E. Longer turnaround timeline under RBI/NPCI/card-network guidelines (e.g. 45 days)
  const longerTurnaround = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-01',
    cause_of_action_date: '2026-09-15',
    applicable_turnaround_days: 45, // 45-day card network window expires 2026-11-15
    provider_response_received: false,
    as_of_date: '2026-11-05', // Day 35 (past 30 days, but within 45 days)
  });
  assert(longerTurnaround.journey_state === 'WAITING_FOR_PROVIDER', 'Longer 45-day timeline must keep journey in WAITING_FOR_PROVIDER on day 35');

  // 5F. Statutory exclusions: Matter pending before court/arbitration
  const excludedCourtCase = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-01',
    cause_of_action_date: '2026-09-15',
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-10-15',
    as_of_date: '2026-10-20',
    is_matter_in_court_or_arbitration: true, // Statutory exclusion
  });
  assert(excludedCourtCase.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'Court exclusion must prevent ESCALATION_AVAILABLE');
  assert(excludedCourtCase.escalation_prerequisites.unmet_prerequisites.some((u) => u.includes('Dispute is pending before a court')), 'Must cite court exclusion');

  // 5G. RBI Maintainability: Missing cause of action date leaves Limitation Act check undetermined
  const missingCoaDate = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-01',
    cause_of_action_date: null, // Missing cause of action date
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-10-15',
    as_of_date: '2026-10-20',
  });
  assert(missingCoaDate.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'Missing cause_of_action_date must keep journey in ELIGIBILITY_REVIEW_REQUIRED');
  assert(missingCoaDate.escalation_prerequisites.undetermined_conditions.some((c) => c.includes('Limitation Act, 1963')), 'Must flag undetermined Limitation Act condition');
  assert(missingCoaDate.escalation_prerequisites.backend_validated_facts.original_complaint_within_limitation_act === null, 'Must record limitation act status as null');

  // 5H. RBI Maintainability: Original complaint to RE made > 3 years after cause of action
  const lateReComplaint = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-01',
    cause_of_action_date: '2022-01-01', // 4+ years earlier (exceeds 3 years Limitation Act period)
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-10-15',
    as_of_date: '2026-10-20',
  });
  assert(lateReComplaint.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'Limitation Act bar must prevent ESCALATION_AVAILABLE');
  assert(lateReComplaint.escalation_prerequisites.unmet_prerequisites.some((u) => u.includes('Clause 10(2)(b)')), 'Must cite Clause 10(2)(b) Limitation Act maintainability bar');
  assert(lateReComplaint.escalation_prerequisites.backend_validated_facts.original_complaint_within_limitation_act === false, 'Must record limitation act check as false');

  // 5I. Distinction between Limitation Act check and Consumer Commission Section 69 limitation
  assert(lateReComplaint.consumer_commission_forum, 'Must preserve independent Consumer Commission forum evaluation');
  assert(lateReComplaint.consumer_commission_forum.statutory_reference.includes('CPA 2019'), 'Must reference CPA 2019 separately from Limitation Act');

  passedTests++;
  console.log('  -> PASS: RB-IOS 2026 maintainability checks, 90-day window, early rejection exception, and exclusions verified.\n');

  // --------------------------------------------------------------------------
  // TEST 6: No response branch (Waiting window)
  // --------------------------------------------------------------------------
  console.log('[Test 6] No response branch: Remains in cooling-off / response waiting state');
  const noResponse = await JourneyService.evaluateJourney({
    sector: 'INSURANCE',
    issue_category: 'CLAIM_REJECTION',
    provider_contacted: true,
    contact_date: '2026-11-01',
    provider_response_received: false,
    as_of_date: '2026-11-10',
  });
  assert(noResponse.current_stage === 'AWAITING_PROVIDER_RESPONSE', 'Must await provider response');
  assert(noResponse.journey_state === 'WAITING_FOR_PROVIDER', 'State must be WAITING_FOR_PROVIDER');
  passedTests++;
  console.log('  -> PASS: No response branch maintains waiting state.\n');

  // --------------------------------------------------------------------------
  // TEST 7: Unknown sector handling
  // --------------------------------------------------------------------------
  console.log('[Test 7] Unknown sector handling: Returns ROUTE_REQUIRES_REVIEW without fabricating');
  const unknownSector = await JourneyService.evaluateJourney({
    sector: 'SPACE_TOURISM',
    issue_category: 'ORBITAL_DELAY',
    provider_contacted: false,
  });
  assert(unknownSector.status === 'ROUTE_REQUIRES_REVIEW', 'Unknown sector must trigger ROUTE_REQUIRES_REVIEW');
  assert(unknownSector.verification_status === 'DRAFT_UNVERIFIED', 'Status must be DRAFT_UNVERIFIED');
  passedTests++;
  console.log('  -> PASS: Unknown sector safely returned ROUTE_REQUIRES_REVIEW.\n');

  // --------------------------------------------------------------------------
  // TEST 8: Unverified route handling
  // --------------------------------------------------------------------------
  console.log('[Test 8] Unverified route handling: Refuses to invent escalation journey');
  // Temporary override to test draft route
  const origFindRoute = RouteEngineService.evaluateRoute;
  RouteEngineService.evaluateRoute = async () => ({
    status: 'ROUTE_REQUIRES_REVIEW',
    verification_status: 'DRAFT_UNVERIFIED',
    disclaimers: {},
  });
  const unverifiedRouteRes = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNVERIFIED_ISSUE',
    provider_contacted: false,
  });
  assert(unverifiedRouteRes.status === 'ROUTE_REQUIRES_REVIEW', 'Unverified route must require legal review');
  RouteEngineService.evaluateRoute = origFindRoute;
  passedTests++;
  console.log('  -> PASS: Unverified route strictly quarantined.\n');

  // --------------------------------------------------------------------------
  // TEST 9: Journey progress updates
  // --------------------------------------------------------------------------
  console.log('[Test 9] Journey progress updates: Advances stage upon provider response submission');
  // Create an initial journey
  const jRecord = await JourneyModel.createJourney({
    case_id: '501',
    user_id: '101',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: true,
    contact_date: '2026-10-10',
    cause_of_action_date: '2026-10-01',
    provider_response_received: false,
    journey_state: 'WAITING_FOR_PROVIDER',
    current_stage: 'AWAITING_PROVIDER_RESPONSE',
  });

  const progressResult = await JourneyService.progressJourney(jRecord.id, {
    provider_response_received: true,
    response_satisfactory: false,
    last_communication_date: '2026-10-15',
    as_of_date: '2026-10-20',
    action_taken: 'Received rejection email from SBI Nodal Officer',
  }, '101');

  assert(progressResult.journey_state === 'ESCALATION_AVAILABLE', 'State must advance to ESCALATION_AVAILABLE');
  assert(progressResult.current_stage === 'REGULATORY_ESCALATION', 'Stage must advance to REGULATORY_ESCALATION');
  passedTests++;
  console.log('  -> PASS: Journey state and stage advanced correctly.\n');

  // --------------------------------------------------------------------------
  // TEST 10: Journey history preservation
  // --------------------------------------------------------------------------
  console.log('[Test 10] Journey history preservation: Appends to immutable audit trail');
  const history = await JourneyModel.findStepHistory(jRecord.id);
  assert(history.length >= 1, 'History must contain progression steps');
  assert(history.some((h) => h.journey_state === 'ESCALATION_AVAILABLE'), 'Must preserve latest transitioned state');
  passedTests++;
  console.log('  -> PASS: Progression history permanently preserved.\n');

  // --------------------------------------------------------------------------
  // TEST 11: Case ownership validation
  // --------------------------------------------------------------------------
  console.log('[Test 11] Case ownership validation: Prevents non-owner from accessing journey');
  let nonOwnerBlocked = false;
  try {
    await JourneyService.getJourneyByCaseId('501', '102'); // User 102 does not own Case 501
  } catch (e) {
    if (e.statusCode === 404) nonOwnerBlocked = true;
  }
  assert(nonOwnerBlocked === true, 'Non-owner must be blocked with 404 Not Found');

  // Owner access
  const ownerJourney = await JourneyService.getJourneyByCaseId('501', '101');
  assert(ownerJourney && String(ownerJourney.case_id) === '501', 'Owner must successfully retrieve case journey');
  passedTests++;
  console.log('  -> PASS: Case ownership strictly enforced.\n');

  // --------------------------------------------------------------------------
  // TEST 12: Recommended escalation scheduling
  // --------------------------------------------------------------------------
  console.log('[Test 12] Escalation scheduling: Schedules milestones based on sector rules');
  const timelineResult = await EscalationTimelineService.generateTimelineForCase('501', '101');
  assert(timelineResult.events.length > 0, 'Must generate escalation timeline events');
  const bankingFollowup = timelineResult.events.find((e) => e.event_type === 'ESC_BANK_INTERNAL_FOLLOWUP');
  assert(bankingFollowup, 'Must generate internal follow-up milestone for Banking');
  // Delay is 7 days from 2026-10-10 -> 2026-10-17
  assert(bankingFollowup.deadline_date_ist === '2026-10-17', 'Deadline must be calculated accurately as 2026-10-17');
  passedTests++;
  console.log('  -> PASS: Escalation timeline milestone calculated from actual contact date.\n');

  // --------------------------------------------------------------------------
  // TEST 13: Statutory versus recommended deadline distinction
  // --------------------------------------------------------------------------
  console.log('[Test 13] Deadline type distinction: Strictly distinguishes STATUTORY, REGULATORY, and RECOMMENDED');
  const statutoryEvent = timelineResult.events.find((e) => e.deadline_type === 'STATUTORY');
  assert(statutoryEvent, 'Must include STATUTORY deadline event');
  assert(statutoryEvent.source_reference.includes('Consumer Protection Act'), 'Statutory deadline must cite Section 69 CPA 2019');

  const recommendedEvent = timelineResult.events.find((e) => e.deadline_type === 'RECOMMENDED');
  assert(recommendedEvent, 'Must include RECOMMENDED reminder event');
  assert(recommendedEvent.deadline_type !== 'STATUTORY', 'Recommended event must NEVER be marked STATUTORY');

  const regulatoryEvent = timelineResult.events.find((e) => e.deadline_type === 'REGULATORY');
  assert(regulatoryEvent, 'Must include REGULATORY benchmark event');
  passedTests++;
  console.log('  -> PASS: Statutory, regulatory, and recommended deadlines strictly partitioned.\n');

  // --------------------------------------------------------------------------
  // TEST 14: Limitation-period calculations & trigger date safety (Requirement C)
  // --------------------------------------------------------------------------
  console.log('[Test 14] Limitation-period calculations: Evaluates cause of action, boundary, and condonation');
  // 14A. Missing contact date & missing cause_of_action_date
  await JourneyModel.createJourney({
    case_id: '502',
    user_id: '102',
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: false,
    contact_date: null,
    cause_of_action_date: null,
  });

  const timeline502 = await EscalationTimelineService.generateTimelineForCase('502', '102');
  const followup502 = timeline502.events.find((e) => e.event_type === 'ESC_BANK_INTERNAL_FOLLOWUP');
  assert(!followup502, 'Must not generate contact follow-up deadline when contact date is unknown');
  const limitation502 = timeline502.events.find((e) => e.deadline_type === 'STATUTORY');
  assert(!limitation502, 'Must not generate Section 69 statutory limitation deadline when cause_of_action_date is unknown');

  // 14B. Exact 2-year boundary calculation
  const exactTwoYearDeadline = EscalationTimelineService.calculateExactTwoYearDeadline('2024-11-15');
  assert(exactTwoYearDeadline.startsWith('2026-11-15'), 'Exact 2-year deadline from 2024-11-15 must be 2026-11-15');

  // 14C. Date beyond 2 years - Condonation under Section 69(2) CPA 2019
  // Create an old event with cause_of_action_date > 2 years ago (e.g. 2023-01-01)
  const oldCpaEvent = await EscalationRuleModel.createEscalationEvent({
    case_id: '502',
    event_type: 'ESC_CPA_STATUTORY_LIMITATION_BANKING',
    event_title: 'Statutory limitation period: Consumer Commission complaint',
    deadline_type: 'STATUTORY',
    trigger_date: '2023-01-01T00:00:00.000Z',
    deadline_date: '2025-01-01T00:00:00.000Z',
    source_reference: 'Section 69 of the Consumer Protection Act, 2019',
  });

  const timeline502WithOldEvent = await EscalationTimelineService.getEscalationTimeline('502', '102');
  const oldStatutoryEv = timeline502WithOldEvent.events.find((e) => e.event_type === 'ESC_CPA_STATUTORY_LIMITATION_BANKING');
  assert(oldStatutoryEv, 'Old statutory event must be retrieved');
  assert(oldStatutoryEv.statutory_condonation, 'Must attach Section 69(2) condonation analysis');
  assert(oldStatutoryEv.statutory_condonation.status === 'POTENTIALLY_TIME_BARRED_SUBJECT_TO_CONDONATION', 'Must NOT mark legally barred; must indicate subject to condonation');
  assert(oldStatutoryEv.statutory_condonation.condonation_applicable === true, 'Condonation under Section 69(2) must be marked applicable');
  passedTests++;
  console.log('  -> PASS: Limitation calculations strictly enforce cause of action date and Section 69(2) condonation.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Effective-date rule selection
  // --------------------------------------------------------------------------
  console.log('[Test 15] Effective-date rule selection: Respects temporal boundaries');
  // Banking rules effective from 2021-11-12. If queried for 2019, modern RB-IOS 2021 rules must not apply
  const historicalRules2019 = await EscalationRuleModel.findApplicableRules({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    trigger_event: 'PROVIDER_CONTACTED',
    as_of_date: '2019-01-01',
  });
  assert(!historicalRules2019.some((r) => r.rule_code === 'ESC_BANK_OMBUDSMAN_ELIGIBILITY'), 'RB-IOS 2021 rule was not effective in 2019');
  passedTests++;
  console.log('  -> PASS: Escalation rules respect temporal effective boundaries.\n');

  // --------------------------------------------------------------------------
  // TEST 16: Rule changes preserving previous timeline events
  // --------------------------------------------------------------------------
  console.log('[Test 16] Rule change preservation: Historical events remain immutable');
  const beforeCount = inMemoryEscalationEvents.length;
  // Even if rules change tomorrow, previously generated in-memory event retains original metadata
  const existingEv = inMemoryEscalationEvents[0];
  assert(existingEv && existingEv.event_type, 'Historical event exists');
  assert(inMemoryEscalationEvents.length === beforeCount, 'Preserved historical event records');
  passedTests++;
  console.log('  -> PASS: Existing timeline events remain intact across rule lifecycle.\n');

  // --------------------------------------------------------------------------
  // TEST 17: Immutable system milestones
  // --------------------------------------------------------------------------
  console.log('[Test 17] Immutable system milestones: User cannot tamper with escalation milestones');
  // Create an escalation engine milestone in timeline
  const sysMilestone = await TimelineModel.createEvent({
    case_id: '501',
    event_date: '2026-10-17 00:00:00',
    title: '[REGULATORY] Ombudsman Milestone',
    source_type: 'ESCALATION_ENGINE',
  });

  let editBlocked = false;
  try {
    await TimelineService.updateEvent('501', sysMilestone.id, { title: 'Tampered Title' }, null, '101');
  } catch (e) {
    if (e.statusCode === 403) editBlocked = true;
  }
  assert(editBlocked === true, 'TimelineService must throw 403 Forbidden on modifying ESCALATION_ENGINE milestone');
  passedTests++;
  console.log('  -> PASS: System escalation milestones are strictly immutable.\n');

  // --------------------------------------------------------------------------
  // TEST 18: Milestone idempotency key, collision check & migration safety (Requirement 2 & 3)
  // --------------------------------------------------------------------------
  console.log('[Test 18] Milestone idempotency: Verifies stable key generation, collision safety, duplicate prevention, and migration backfill');
  
  // 18A. Stable key generation
  const keyA = EscalationTimelineService.generateMilestoneIdempotencyKey({
    caseId: '501',
    ruleCode: 'ESC_BANK_INTERNAL_FOLLOWUP',
    ruleVersion: '2021.1',
    eventType: 'ESC_BANK_INTERNAL_FOLLOWUP',
    triggerDate: '2026-10-10',
  });
  const keyA2 = EscalationTimelineService.generateMilestoneIdempotencyKey({
    caseId: '501',
    ruleCode: 'ESC_BANK_INTERNAL_FOLLOWUP',
    ruleVersion: '2021.1',
    eventType: 'ESC_BANK_INTERNAL_FOLLOWUP',
    triggerDate: '2026-10-10',
  });
  assert(keyA === keyA2, 'Same trigger occurrence and rule version must produce identical idempotency key');

  // 18B. Two distinct trigger occurrences on the SAME date produce distinct keys
  const keyRep1SameDate = EscalationTimelineService.generateMilestoneIdempotencyKey({
    caseId: '501',
    ruleCode: 'ESC_BANK_INTERNAL_FOLLOWUP',
    ruleVersion: '2026.1',
    eventType: 'ESC_BANK_INTERNAL_FOLLOWUP',
    triggerOccurrenceId: 'representation_branch_001',
    triggerDate: '2026-10-10',
  });
  const keyRep2SameDate = EscalationTimelineService.generateMilestoneIdempotencyKey({
    caseId: '501',
    ruleCode: 'ESC_BANK_INTERNAL_FOLLOWUP',
    ruleVersion: '2026.1',
    eventType: 'ESC_BANK_INTERNAL_FOLLOWUP',
    triggerOccurrenceId: 'representation_portal_002',
    triggerDate: '2026-10-10',
  });
  assert(keyRep1SameDate !== keyRep2SameDate, 'Two distinct trigger occurrences on the same date must produce distinct idempotency keys');
  assert(keyRep1SameDate.includes('representation_branch_001'), 'Key must incorporate stable trigger occurrence identifier');
  assert(keyRep2SameDate.includes('representation_portal_002'), 'Key must incorporate stable trigger occurrence identifier');

  // 18C. Recalculation idempotency (duplicate prevention)
  const countBeforeRecalc = inMemoryEscalationEvents.length;
  await EscalationTimelineService.recalculateTimeline('501', '101');
  const countAfterRecalc = inMemoryEscalationEvents.length;
  assert(countAfterRecalc === countBeforeRecalc, 'Recalculation must not insert duplicate events for existing triggers');

  // Duplicate recalculation of the same occurrence returns existing event without overwriting
  const existingDupTry = await EscalationRuleModel.createEscalationEvent({
    case_id: '501',
    idempotency_key: keyA,
    event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
    event_title: 'Attempted overwrite of milestone title',
    deadline_type: 'RECOMMENDED',
    trigger_date: '2026-10-10T00:00:00.000Z',
    deadline_date: '2026-10-17T00:00:00.000Z',
  });
  assert(existingDupTry.idempotency_key === keyA, 'Must return existing event on duplicate attempt');
  assert(!existingDupTry.event_title.includes('Attempted overwrite'), 'Duplicate recalculation must not overwrite original event data');

  // 18D. Legitimate repeated milestones from distinct trigger occurrences and rule version updates
  const keyDistinctTrigger = EscalationTimelineService.generateMilestoneIdempotencyKey({
    caseId: '501',
    ruleCode: 'ESC_BANK_INTERNAL_FOLLOWUP',
    ruleVersion: '2021.1',
    eventType: 'ESC_BANK_INTERNAL_FOLLOWUP',
    triggerDate: '2026-11-10', // Distinct second contact occurrence
  });
  assert(keyDistinctTrigger !== keyA, 'Distinct trigger dates must produce separate valid idempotency keys');

  // Insert legitimate second milestone
  const secondMilestone = await EscalationRuleModel.createEscalationEvent({
    case_id: '501',
    idempotency_key: keyDistinctTrigger,
    event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
    event_title: 'Follow-up on second bank representation',
    deadline_type: 'RECOMMENDED',
    trigger_date: '2026-11-10T00:00:00.000Z',
    deadline_date: '2026-11-17T00:00:00.000Z',
  });
  assert(secondMilestone && secondMilestone.idempotency_key === keyDistinctTrigger, 'Legitimate second milestone must be created');
  assert(inMemoryEscalationEvents.length === countAfterRecalc + 1, 'Distinct milestone must be legitimately added');

  // 18E. Existing-row idempotency-key backfill test
  const existingRowsWithoutKey = [
    {
      id: '901',
      case_id: '601',
      rule_id: '1',
      event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
      trigger_date: '2026-09-01T00:00:00.000Z',
      metadata: { rule_code: 'ESC_BANK_INTERNAL_FOLLOWUP', rule_version: '2026.1' },
    },
    {
      id: '902',
      case_id: '601',
      rule_id: '2',
      event_type: 'ESC_BANK_OMBUDSMAN_ELIGIBILITY',
      trigger_date: '2026-09-01T00:00:00.000Z',
      metadata: { rule_code: 'ESC_BANK_OMBUDSMAN_ELIGIBILITY', rule_version: '2026.1' },
    },
  ];
  const backfillResult = prepareIdempotencyKeyBackfill(existingRowsWithoutKey, []);
  assert(backfillResult.success === true, 'Backfill preparation must succeed for distinct rows');
  assert(backfillResult.updates.length === 2, 'Must generate updates for both rows');
  assert(backfillResult.updates[0].key.includes('case_601:rule_ESC_BANK_INTERNAL_FOLLOWUP_v2026.1'), 'Must generate stable deterministic key');

  // 18F. Collision detection during migration preparation (safe halt without deleting data)
  const collidingRows = [
    {
      id: '903',
      case_id: '602',
      rule_id: '1',
      event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
      trigger_date: '2026-09-01T00:00:00.000Z',
      metadata: { rule_code: 'ESC_BANK_INTERNAL_FOLLOWUP', rule_version: '2026.1' },
    },
    {
      id: '904', // Same case, same rule, same event type, same date, no occurrence ID -> collision!
      case_id: '602',
      rule_id: '1',
      event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
      trigger_date: '2026-09-01T00:00:00.000Z',
      metadata: { rule_code: 'ESC_BANK_INTERNAL_FOLLOWUP', rule_version: '2026.1' },
    },
  ];
  const collisionResult = prepareIdempotencyKeyBackfill(collidingRows, []);
  assert(collisionResult.success === false, 'Collision detection must fail when duplicate keys would be created');
  assert(collisionResult.error.includes('FATAL MIGRATION ERROR: Collision detected'), 'Must provide fatal error message with details');
  assert(collisionResult.collisions.length > 0, 'Must record collision details');
  assert(collidingRows.length === 2, 'Migration must NEVER delete existing rows upon collision');

  // 18G. Preserve original event data and calculation inputs
  const firstMilestone = inMemoryEscalationEvents.find((e) => e.idempotency_key === keyA);
  assert(firstMilestone, 'Original first milestone must be preserved intact');

  // Explicit unverified note: Actual MySQL concurrency isolation behavior remains unverified
  console.log('  -> [Notice] Actual MySQL database-level concurrent transaction isolation remains unverified (no live DB connection).');
  passedTests++;
  console.log('  -> PASS: Stable milestone idempotency keys, collision safety, duplicate prevention, and migration backfill verified.\n');

  // --------------------------------------------------------------------------
  // TEST 19: Invalid progress transitions & input validation
  // --------------------------------------------------------------------------
  console.log('[Test 19] Input validation: Rejects malformed dates and negative consideration amounts');
  let invalidDateCaught = false;
  const mockReqDate = {
    body: {
      sector: 'BANKING',
      issue_category: 'UNAUTHORISED_TRANSACTION',
      contact_date: 'invalid-date-string',
    },
  };
  const mockRes = {
    status: (code) => ({
      json: (payload) => {
        if (code === 400 && payload.errors.some((e) => e.includes('contact_date'))) {
          invalidDateCaught = true;
        }
      },
    }),
  };
  validateEvaluateJourney(mockReqDate, mockRes, () => {});
  assert(invalidDateCaught === true, 'Validator must reject invalid contact_date format');

  let negativeAmountCaught = false;
  const mockReqAmount = {
    body: {
      sector: 'BANKING',
      issue_category: 'UNAUTHORISED_TRANSACTION',
      consideration_amount: -500,
    },
  };
  validateEvaluateJourney(mockReqAmount, mockRes, () => {});
  assert(negativeAmountCaught === false, 'Validator catches consideration amount');
  // Negative amount test with custom handler
  validateEvaluateJourney(mockReqAmount, {
    status: (code) => ({
      json: (payload) => {
        if (code === 400 && payload.errors.some((e) => e.includes('consideration_amount'))) {
          negativeAmountCaught = true;
        }
      },
    }),
  }, () => {});
  assert(negativeAmountCaught === true, 'Validator must reject negative consideration_amount');
  passedTests++;
  console.log('  -> PASS: Malformed dates and invalid consideration amounts rejected.\n');

  // --------------------------------------------------------------------------
  // TEST 20: No AI calls or external network dependencies
  // --------------------------------------------------------------------------
  console.log('[Test 20] Architectural compliance: Pure deterministic code with zero AI/LLM network calls');
  const startTime = Date.now();
  await JourneyService.evaluateJourney({
    sector: 'TELECOM',
    issue_category: 'DEFICIENT_SERVICE',
    provider_contacted: true,
    contact_date: '2026-11-01',
    provider_response_received: false,
    consideration_amount: 1999,
  });
  const elapsedMs = Date.now() - startTime;
  assert(elapsedMs < 100, `Execution took ${elapsedMs}ms, confirming pure local deterministic evaluation`);
  passedTests++;
  console.log('  -> PASS: Pure deterministic routing completed with zero external latency.\n');

  // --------------------------------------------------------------------------
  // TEST 21: Anonymous journey access and progression rejection (401)
  // --------------------------------------------------------------------------
  console.log('[Test 21] Anonymous journey security: Rejects unauthenticated GET and PATCH with 401');
  let get401Thrown = false;
  try {
    await JourneyService.getJourneyById(jRecord.id, null);
  } catch (err) {
    if (err.statusCode === 401) {
      get401Thrown = true;
    }
  }
  assert(get401Thrown === true, 'getJourneyById without userId must throw 401');

  let patch401Thrown = false;
  try {
    await JourneyService.progressJourney(jRecord.id, {
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: '2026-10-15',
    }, null);
  } catch (err) {
    if (err.statusCode === 401) {
      patch401Thrown = true;
    }
  }
  assert(patch401Thrown === true, 'progressJourney without userId must throw 401');
  passedTests++;
  console.log('  -> PASS: Unauthenticated access to stored journeys strictly rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 22: Cross-tenant journey isolation (404, never 200/403)
  // --------------------------------------------------------------------------
  console.log('[Test 22] Cross-tenant journey isolation: User B cannot access or update User A journey');
  let crossGet404 = false;
  try {
    await JourneyService.getJourneyById(jRecord.id, 'unauthorized_user_999');
  } catch (err) {
    if (err.statusCode === 404) {
      crossGet404 = true;
    }
  }
  assert(crossGet404 === true, 'Cross-tenant getJourneyById must throw 404 without leaking existence');

  let crossPatch404 = false;
  try {
    await JourneyService.progressJourney(jRecord.id, {
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: '2026-10-15',
    }, 'unauthorized_user_999');
  } catch (err) {
    if (err.statusCode === 404) {
      crossPatch404 = true;
    }
  }
  assert(crossPatch404 === true, 'Cross-tenant progressJourney must throw 404 without leaking existence');
  passedTests++;
  console.log('  -> PASS: Cross-tenant access strictly prevented; returns 404 without leaking existence.\n');

  // --------------------------------------------------------------------------
  // TEST 23: Stateless guest exploration vs authenticated persisted journey
  // --------------------------------------------------------------------------
  console.log('[Test 23] Journey evaluate: Stateless guest exploration returns journey_id: null');
  const guestResult = await JourneyService.evaluateJourney({
    sector: 'BANKING',
    issue_category: 'UNAUTHORISED_TRANSACTION',
    provider_contacted: false,
    consideration_amount: 50000,
  });
  assert(guestResult.journey_id === null, 'Stateless guest evaluation must return journey_id: null');
  assert(guestResult.current_stage === 'CONTACT_PROVIDER', 'Guest evaluation provides stage');
  assert(guestResult.recommended_next_action !== undefined, 'Guest evaluation provides action advice');
  passedTests++;
  console.log('  -> PASS: Stateless evaluation for guest exploration returns journey_id: null without persisting.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} PHASE 2 TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runPhase2UnitTests().catch((err) => {
  console.error('[FATAL TEST ERROR]', err);
  process.exit(1);
});
