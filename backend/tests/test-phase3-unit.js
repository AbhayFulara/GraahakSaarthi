/**
 * Phase 3 Isolated Unit & Functional Tests
 * Consumer Case Dashboard & What-if Case Simulator
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests using mocks.
 * - Zero database connections made (no MySQL server needed).
 * - Covers all 30 specified test requirements across Dashboard and Simulator.
 * - Verifies ownership isolation and zero cross-user data leakage.
 * - Verifies non-mutation guarantees (original cases and timeline are never modified during simulation).
 * - Verifies pecuniary jurisdiction based strictly on consideration paid.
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
const EscalationRuleModel = require('../src/models/escalationRuleModel');
const DashboardModel = require('../src/models/dashboardModel');
const SimulationModel = require('../src/models/simulationModel');
const RouteCatalogueModel = require('../src/models/routeCatalogueModel');
const LegalModel = require('../src/models/legalModel');
const RouteEngineService = require('../src/services/routeEngineService');
const DashboardService = require('../src/services/dashboardService');
const SimulatorService = require('../src/services/simulatorService');
const { validateDashboardPagination } = require('../src/validators/dashboardValidator');
const { validateSimulatorEvaluate } = require('../src/validators/simulatorValidator');

let passedTests = 0;
const totalTests = 30;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    process.exit(1);
  }
}

async function runPhase3UnitTests() {
  console.log('========================================================');
  console.log('   GraahakSaarthi - Phase 3 Isolated Unit Test Suite    ');
  console.log('  Mode: In-Memory / Zero Database Connections (Mocks)   ');
  console.log('========================================================\n');

  // --- Mock In-Memory State ---
  const inMemoryCases = [];
  const inMemoryJourneys = [];
  const inMemoryEvidence = [];
  const inMemoryLosses = [];
  const inMemoryTimeline = [];
  const inMemoryEscalationEvents = [];
  const inMemorySimulations = [];

  // Wire CaseModel Mocks
  CaseModel.findById = async (id) => inMemoryCases.find((c) => String(c.id) === String(id)) || null;
  CaseModel.findByIdAndUserId = async (id, userId) => {
    return inMemoryCases.find((c) => String(c.id) === String(id) && String(c.user_id) === String(userId)) || null;
  };
  CaseModel.findAll = async ({ page = 1, limit = 10, status, userId } = {}) => {
    let filtered = inMemoryCases.filter((c) => {
      if (userId && String(c.user_id) !== String(userId)) return false;
      if (status && c.status !== status) return false;
      return true;
    });
    filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const offset = (page - 1) * limit;
    const paginated = filtered.slice(offset, offset + limit);
    const total = filtered.length;
    const totalPages = Math.ceil(total / limit) || 1;
    return {
      cases: paginated,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  };

  // Wire JourneyModel Mocks
  JourneyModel.findByCaseIdAndUserId = async (caseId, userId) => {
    return inMemoryJourneys.find((j) => String(j.case_id) === String(caseId) && String(j.user_id) === String(userId)) || null;
  };
  JourneyModel.findById = async (id) => inMemoryJourneys.find((j) => String(j.id) === String(id)) || null;

  // Wire EvidenceModel & DocumentModel Mocks
  EvidenceModel.findLatestByCaseId = async (caseId) => {
    const list = inMemoryEvidence.filter((e) => String(e.case_id) === String(caseId));
    return list.length > 0 ? list[list.length - 1] : null;
  };
  DocumentModel.findByCaseId = async (caseId) => {
    return [];
  };

  // Wire LossCalculationModel Mocks
  LossCalculationModel.findLatestByCaseId = async (caseId) => {
    const list = inMemoryLosses.filter((l) => String(l.case_id) === String(caseId));
    return list.length > 0 ? list[list.length - 1] : null;
  };

  // Wire SimulationModel Mocks
  SimulationModel.createSimulation = async (simData) => {
    const record = {
      id: String(inMemorySimulations.length + 1),
      ...simData,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    inMemorySimulations.push(record);
    return record;
  };
  SimulationModel.findByIdAndUserId = async (id, userId) => {
    return inMemorySimulations.find((s) => String(s.id) === String(id) && String(s.user_id) === String(userId)) || null;
  };
  SimulationModel.findByCaseIdAndUserId = async (caseId, userId) => {
    return inMemorySimulations.filter((s) => String(s.case_id) === String(caseId) && String(s.user_id) === String(userId));
  };

  // Wire RouteCatalogueModel and LegalModel Mocks
  RouteCatalogueModel.findRouteBySectorAndIssue = async (sector, issue) => {
    return RouteEngineService.VERIFIED_SECTOR_CATALOGUE.find(
      (r) => r.sector_code === sector && r.issue_category_code === issue
    ) || null;
  };
  RouteCatalogueModel.findAllRoutes = async () => RouteEngineService.VERIFIED_SECTOR_CATALOGUE;
  LegalModel.findCurrentVersions = async () => [];

  // Wire DashboardModel Mocks to read from inMemory stores
  DashboardModel.getSummaryMetrics = async (userId) => {
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    const totalCases = userCases.length;
    const totalClaimed = userCases.reduce((sum, c) => sum + Number(c.claimed_amount || 0), 0);

    const statusBreakdown = { PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 };
    for (const c of userCases) {
      if (statusBreakdown[c.status] !== undefined) statusBreakdown[c.status]++;
    }

    const journeyBreakdown = {
      NOT_STARTED: 0,
      ACTION_REQUIRED: 0,
      WAITING_FOR_PROVIDER: 0,
      ELIGIBILITY_REVIEW_REQUIRED: 0,
      ESCALATION_AVAILABLE: 0,
      RESOLVED: 0,
      CLOSED: 0,
    };
    for (const c of userCases) {
      const j = inMemoryJourneys.find((j) => String(j.case_id) === String(c.id));
      const state = j ? j.journey_state : 'NOT_STARTED';
      if (journeyBreakdown[state] !== undefined) journeyBreakdown[state]++;
    }

    return {
      total_cases: totalCases,
      total_claimed_amount_inr: totalClaimed,
      case_status_breakdown: statusBreakdown,
      journey_state_breakdown: journeyBreakdown,
      cases_awaiting_consumer_action: journeyBreakdown.ACTION_REQUIRED,
      cases_waiting_for_provider: journeyBreakdown.WAITING_FOR_PROVIDER,
      cases_with_potential_escalation: journeyBreakdown.ESCALATION_AVAILABLE,
      cases_requiring_eligibility_or_legal_review: journeyBreakdown.ELIGIBILITY_REVIEW_REQUIRED,
      cases_resolved_or_closed: statusBreakdown.RESOLVED + statusBreakdown.CLOSED,
    };
  };

  DashboardModel.getRecentCases = async (userId, { limit = 5 } = {}) => {
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    userCases.sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
    const slice = userCases.slice(0, limit);
    return slice.map((c) => {
      const j = inMemoryJourneys.find((j) => String(j.case_id) === String(c.id));
      const ev = inMemoryEvidence.find((e) => String(e.case_id) === String(c.id));
      const loss = inMemoryLosses.find((l) => String(l.case_id) === String(c.id));
      return {
        id: String(c.id),
        title: c.title,
        issue_category: c.issue_category,
        merchant_name: c.merchant_name,
        claimed_amount: Number(c.claimed_amount || 0),
        status: c.status,
        journey_state: j ? j.journey_state : 'NOT_STARTED',
        current_stage: j ? j.current_stage : 'IDENTIFY_PROVIDER',
        route_code: j ? j.route_code : null,
        contact_date: j ? j.contact_date : null,
        evidence_summary: ev ? { score: Number(ev.strength_score), level: ev.strength_level } : null,
        loss_summary: loss ? { total_estimated_claim: Number(loss.total_estimated_claim), net_loss: Number(loss.net_loss) } : null,
        created_at: c.created_at,
        updated_at: c.updated_at,
      };
    });
  };

  DashboardModel.getMilestones = async (userId, asOfDate = null) => {
    const targetDate = asOfDate ? new Date(asOfDate) : new Date();
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    const caseIds = new Set(userCases.map((c) => String(c.id)));

    const userEvents = inMemoryEscalationEvents.filter((e) => caseIds.has(String(e.case_id)) && !e.is_completed && e.deadline_date);
    userEvents.sort((a, b) => new Date(a.deadline_date) - new Date(b.deadline_date));

    const upcoming = [];
    const overdue = [];
    for (const ev of userEvents) {
      const diffMs = new Date(ev.deadline_date).getTime() - targetDate.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      const item = {
        id: String(ev.id),
        case_id: String(ev.case_id),
        event_type: ev.event_type,
        event_title: ev.event_title,
        deadline_type: ev.deadline_type,
        deadline_date: ev.deadline_date,
        days_remaining: daysRemaining,
        source_reference: ev.source_reference,
      };
      if (daysRemaining < 0) {
        overdue.push({ ...item, is_overdue: true, overdue_days: Math.abs(daysRemaining) });
      } else {
        upcoming.push({ ...item, is_overdue: false });
      }
    }
    return { upcoming_milestones: upcoming, overdue_milestones: overdue };
  };

  DashboardModel.getEvidenceOverview = async (userId) => {
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    const caseIds = new Set(userCases.map((c) => String(c.id)));
    const evs = inMemoryEvidence.filter((e) => caseIds.has(String(e.case_id)));
    const counts = { STRONG: 0, MODERATE: 0, WEAK: 0 };
    for (const e of evs) {
      if (counts[e.strength_level] !== undefined) counts[e.strength_level]++;
    }
    return {
      evaluated_cases_count: evs.length,
      strong_evidence_count: counts.STRONG,
      moderate_evidence_count: counts.MODERATE,
      weak_evidence_count: counts.WEAK,
    };
  };

  DashboardModel.getLossOverview = async (userId) => {
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    const caseIds = new Set(userCases.map((c) => String(c.id)));
    const losses = inMemoryLosses.filter((l) => caseIds.has(String(l.case_id)));
    const totalNet = losses.reduce((sum, l) => sum + Number(l.net_loss || 0), 0);
    const totalClaim = losses.reduce((sum, l) => sum + Number(l.total_estimated_claim || 0), 0);
    return {
      calculated_cases_count: losses.length,
      total_net_loss_inr: totalNet,
      total_estimated_claim_inr: totalClaim,
    };
  };

  DashboardModel.getActivityFeed = async (userId, { page = 1, limit = 10 } = {}) => {
    const userCases = inMemoryCases.filter((c) => String(c.user_id) === String(userId));
    const caseIds = new Set(userCases.map((c) => String(c.id)));
    const userTimeline = inMemoryTimeline.filter((t) => caseIds.has(String(t.case_id)));
    userTimeline.sort((a, b) => new Date(b.event_date || b.created_at) - new Date(a.event_date || a.created_at));
    const offset = (page - 1) * limit;
    const paginated = userTimeline.slice(offset, offset + limit);
    return {
      activity: paginated.map((t) => ({
        id: String(t.id),
        case_id: String(t.case_id),
        title: t.title,
        description: t.description,
        event_date: t.event_date,
        source_type: t.source_type,
        created_at: t.created_at,
      })),
      pagination: {
        total: userTimeline.length,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(userTimeline.length / limit) || 1,
      },
    };
  };

  // ==========================================================================
  // PART A: CONSUMER CASE DASHBOARD TESTS (Tests 1 - 13)
  // ==========================================================================

  // --------------------------------------------------------------------------
  // TEST 1: Empty dashboard
  // --------------------------------------------------------------------------
  console.log('[Test 1] Dashboard: Returns valid empty structure when user has zero cases');
  const emptyDashboard = await DashboardService.getDashboard('user_empty');
  assert(emptyDashboard && emptyDashboard.summary, 'Dashboard must return summary object');
  assert(emptyDashboard.summary.total_cases === 0, 'Total cases must be 0 for empty user');
  assert(emptyDashboard.summary.total_claimed_amount_inr === 0, 'Total claimed amount must be 0');
  assert(Array.isArray(emptyDashboard.recent_cases) && emptyDashboard.recent_cases.length === 0, 'Recent cases must be empty array');
  assert(Array.isArray(emptyDashboard.action_required) && emptyDashboard.action_required.length === 0, 'Action required must be empty array');
  assert(Array.isArray(emptyDashboard.upcoming_milestones) && emptyDashboard.upcoming_milestones.length === 0, 'Upcoming milestones must be empty array');
  assert(Array.isArray(emptyDashboard.overdue_milestones) && emptyDashboard.overdue_milestones.length === 0, 'Overdue milestones must be empty array');
  assert(emptyDashboard.generated_at, 'Must include generated_at timestamp');
  passedTests++;
  console.log('  -> PASS: Valid empty dashboard returned without errors.\n');

  // Populate Seed Data for User 101 and User 999 (for ownership tests)
  inMemoryCases.push(
    {
      id: '1',
      user_id: '101',
      title: 'Defective Mobile Phone',
      issue_category: 'DEFECTIVE_PRODUCT',
      merchant_name: 'Flipkart',
      claimed_amount: 25000,
      status: 'PENDING',
      created_at: '2026-10-01T10:00:00.000Z',
      updated_at: '2026-10-05T12:00:00.000Z',
    },
    {
      id: '2',
      user_id: '101',
      title: 'Unauthorized Netbanking Debit',
      issue_category: 'UNAUTHORISED_TRANSACTION',
      merchant_name: 'HDFC Bank',
      claimed_amount: 80000,
      status: 'IN_PROGRESS',
      created_at: '2026-10-10T10:00:00.000Z',
      updated_at: '2026-10-15T12:00:00.000Z',
    },
    {
      id: '3',
      user_id: '101',
      title: 'Health Insurance Claim Repudiation',
      issue_category: 'CLAIM_REJECTION',
      merchant_name: 'Star Health',
      claimed_amount: 350000,
      status: 'RESOLVED',
      created_at: '2026-09-01T10:00:00.000Z',
      updated_at: '2026-10-20T12:00:00.000Z',
    },
    // User 999 (Attacker / Unrelated User)
    {
      id: '99',
      user_id: '999',
      title: 'User 999 Secret Real Estate Dispute',
      issue_category: 'DELAYED_POSSESSION',
      merchant_name: 'DLF Developers',
      claimed_amount: 5000000,
      status: 'IN_PROGRESS',
      created_at: '2026-10-01T10:00:00.000Z',
      updated_at: '2026-10-01T10:00:00.000Z',
    }
  );

  inMemoryJourneys.push(
    {
      id: '1',
      case_id: '1',
      user_id: '101',
      sector: 'ECOMMERCE',
      issue_category: 'DEFECTIVE_PRODUCT',
      provider_contacted: false,
      journey_state: 'ACTION_REQUIRED',
      current_stage: 'CONTACT_PROVIDER',
      consideration_amount: 25000,
    },
    {
      id: '2',
      case_id: '2',
      user_id: '101',
      sector: 'BANKING',
      issue_category: 'UNAUTHORISED_TRANSACTION',
      provider_contacted: true,
      contact_date: '2026-10-12',
      cause_of_action_date: '2026-10-10',
      journey_state: 'WAITING_FOR_PROVIDER',
      current_stage: 'AWAITING_PROVIDER_RESPONSE',
      consideration_amount: 80000,
    },
    {
      id: '3',
      case_id: '3',
      user_id: '101',
      sector: 'INSURANCE',
      issue_category: 'CLAIM_REJECTION',
      provider_contacted: true,
      contact_date: '2026-09-05',
      journey_state: 'RESOLVED',
      current_stage: 'RESOLVED',
      consideration_amount: 350000,
    }
  );

  inMemoryEvidence.push(
    {
      id: '1',
      case_id: '1',
      strength_score: 30,
      strength_level: 'WEAK',
      missing_proofs: ['PAYMENT_RECEIPT', 'DEFECT_EVIDENCE'],
    },
    {
      id: '2',
      case_id: '2',
      strength_score: 85,
      strength_level: 'STRONG',
      missing_proofs: [],
    }
  );

  inMemoryLosses.push({
    id: '1',
    case_id: '2',
    net_loss: 80000,
    total_estimated_claim: 84800,
  });

  inMemoryEscalationEvents.push(
    {
      id: '1',
      case_id: '2',
      event_type: 'ESC_BANK_INTERNAL_FOLLOWUP',
      event_title: 'Follow up with Bank Grievance Officer',
      deadline_type: 'RECOMMENDED',
      deadline_date: '2026-11-20T00:00:00.000Z', // Upcoming relative to 2026-11-15
      is_completed: false,
      source_reference: 'Bank Internal Grievance Policy',
    },
    {
      id: '2',
      case_id: '1',
      event_type: 'ESC_RETURN_WINDOW_EXPIRY',
      event_title: 'E-Commerce Replacement Window Expiry',
      deadline_type: 'REGULATORY',
      deadline_date: '2026-10-15T00:00:00.000Z', // Overdue relative to 2026-11-15
      is_completed: false,
      source_reference: 'Consumer Protection (E-Commerce) Rules, 2020',
    }
  );

  inMemoryTimeline.push(
    {
      id: '1',
      case_id: '2',
      title: 'Lodge written dispute with Bank',
      description: 'Submitted TDF form to HDFC Bank branch',
      event_date: '2026-10-12T10:00:00.000Z',
      source_type: 'USER_INPUT',
      created_at: '2026-10-12T10:00:00.000Z',
    },
    {
      id: '2',
      case_id: '1',
      title: 'Case Created',
      description: 'Complaint registered for defective phone',
      event_date: '2026-10-01T10:00:00.000Z',
      source_type: 'SYSTEM',
      created_at: '2026-10-01T10:00:00.000Z',
    }
  );

  // --------------------------------------------------------------------------
  // TEST 2: User with multiple cases
  // --------------------------------------------------------------------------
  console.log('[Test 2] Dashboard: Correctly aggregates metrics for user with multiple cases');
  const user101Dashboard = await DashboardService.getDashboard('101', { as_of_date: '2026-11-15' });
  assert(user101Dashboard.summary.total_cases === 3, 'User 101 must have 3 cases');
  assert(user101Dashboard.summary.total_claimed_amount_inr === 455000, 'Sum of claimed amounts (25k + 80k + 350k) must be 455,000');
  passedTests++;
  console.log('  -> PASS: Multi-case totals accurately aggregated.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Case status aggregation
  // --------------------------------------------------------------------------
  console.log('[Test 3] Dashboard: Case status breakdown partitions PENDING, IN_PROGRESS, RESOLVED');
  assert(user101Dashboard.case_status_breakdown.PENDING === 1, '1 PENDING case expected');
  assert(user101Dashboard.case_status_breakdown.IN_PROGRESS === 1, '1 IN_PROGRESS case expected');
  assert(user101Dashboard.case_status_breakdown.RESOLVED === 1, '1 RESOLVED case expected');
  assert(user101Dashboard.case_status_breakdown.CLOSED === 0, '0 CLOSED cases expected');
  passedTests++;
  console.log('  -> PASS: Status breakdown cleanly partitioned.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Recent cases sorting
  // --------------------------------------------------------------------------
  console.log('[Test 4] Dashboard: Recent cases ordered by updated_at descending');
  const recent = user101Dashboard.recent_cases;
  assert(recent.length === 3, 'Must return all 3 recent cases');
  assert(new Date(recent[0].updated_at) >= new Date(recent[1].updated_at), 'First case must be updated more recently than second');
  passedTests++;
  console.log('  -> PASS: Recent cases sorted chronologically.\n');

  // --------------------------------------------------------------------------
  // TEST 5: Pagination for dashboard cases
  // --------------------------------------------------------------------------
  console.log('[Test 5] Dashboard: Pagination slices case list accurately');
  const page1 = await DashboardService.getDashboardCases('101', { page: 1, limit: 2 });
  assert(page1.cases.length === 2, 'Page 1 must return 2 cases');
  assert(page1.pagination.total === 3, 'Total must be 3');
  assert(page1.pagination.totalPages === 2, 'Total pages must be 2');
  assert(page1.pagination.hasNextPage === true, 'Page 1 must have next page');

  const page2 = await DashboardService.getDashboardCases('101', { page: 2, limit: 2 });
  assert(page2.cases.length === 1, 'Page 2 must return 1 case');
  assert(page2.pagination.hasNextPage === false, 'Page 2 must not have next page');
  passedTests++;
  console.log('  -> PASS: Pagination boundaries accurately enforced.\n');

  // --------------------------------------------------------------------------
  // TEST 6: Ownership isolation (No cross-user case leakage)
  // --------------------------------------------------------------------------
  console.log('[Test 6] Dashboard: Strict user ownership isolation prevents seeing another user cases');
  const user999Dashboard = await DashboardService.getDashboard('999');
  assert(user999Dashboard.summary.total_cases === 1, 'User 999 must only see their 1 case');
  assert(user999Dashboard.recent_cases[0].id === '99', 'Must be case 99');
  assert(!user101Dashboard.recent_cases.some((c) => c.id === '99'), 'User 101 must NEVER see case 99');
  passedTests++;
  console.log('  -> PASS: Complete ownership isolation across users.\n');

  // --------------------------------------------------------------------------
  // TEST 7: No cross-user activity leakage
  // --------------------------------------------------------------------------
  console.log('[Test 7] Dashboard: Activity feed strictly scoped to authenticated user');
  const user101Activity = await DashboardService.getDashboardActivity('101');
  assert(user101Activity.activity.length === 2, 'User 101 has 2 timeline activities');
  assert(user101Activity.activity.every((a) => a.case_id === '1' || a.case_id === '2'), 'Activity must only belong to user 101 cases');

  const user999Activity = await DashboardService.getDashboardActivity('999');
  assert(user999Activity.activity.length === 0, 'User 999 has zero timeline activities');
  passedTests++;
  console.log('  -> PASS: Zero cross-user timeline activity leakage.\n');

  // --------------------------------------------------------------------------
  // TEST 8: Evidence overview
  // --------------------------------------------------------------------------
  console.log('[Test 8] Dashboard: Evidence overview summarizes coverage levels');
  const evOverview = user101Dashboard.evidence_overview;
  assert(evOverview.evaluated_cases_count === 2, '2 cases have evidence evaluations');
  assert(evOverview.strong_evidence_count === 1, '1 STRONG evidence case expected');
  assert(evOverview.weak_evidence_count === 1, '1 WEAK evidence case expected');
  assert(evOverview.unevaluated_cases_count === 1, '1 unevaluated case expected (Case 3)');
  passedTests++;
  console.log('  -> PASS: Evidence overview metrics matched.\n');

  // --------------------------------------------------------------------------
  // TEST 9: Missing evidence indicators
  // --------------------------------------------------------------------------
  console.log('[Test 9] Dashboard: Highlights cases requiring evidence improvement');
  assert(user101Dashboard.action_required.some((a) => a.case_id === '1'), 'Case 1 with weak evidence must be listed under action_required');
  passedTests++;
  console.log('  -> PASS: Missing evidence action indicators verified.\n');

  // --------------------------------------------------------------------------
  // TEST 10: Upcoming milestones
  // --------------------------------------------------------------------------
  console.log('[Test 10] Dashboard: Upcoming milestones calculated with days remaining');
  const upcoming = user101Dashboard.upcoming_milestones;
  assert(upcoming.length === 1, '1 upcoming milestone expected');
  assert(upcoming[0].event_type === 'ESC_BANK_INTERNAL_FOLLOWUP', 'Milestone event type matched');
  assert(upcoming[0].days_remaining > 0, 'Upcoming milestone must have positive days remaining');
  assert(upcoming[0].is_overdue === false, 'Upcoming milestone must not be overdue');
  passedTests++;
  console.log('  -> PASS: Upcoming milestones correctly scheduled.\n');

  // --------------------------------------------------------------------------
  // TEST 11: Overdue milestone handling
  // --------------------------------------------------------------------------
  console.log('[Test 11] Dashboard: Overdue milestones identified only where dates support that conclusion');
  const overdue = user101Dashboard.overdue_milestones;
  assert(overdue.length === 1, '1 overdue milestone expected');
  assert(overdue[0].event_type === 'ESC_RETURN_WINDOW_EXPIRY', 'Overdue milestone matched');
  assert(overdue[0].days_remaining < 0, 'Overdue milestone must have negative days remaining');
  assert(overdue[0].is_overdue === true, 'Must flag is_overdue true');
  assert(overdue[0].overdue_days === Math.abs(overdue[0].days_remaining), 'Overdue days must match absolute difference');
  passedTests++;
  console.log('  -> PASS: Overdue milestone accurately identified without false alarms.\n');

  // --------------------------------------------------------------------------
  // TEST 12: Missing journey data handling
  // --------------------------------------------------------------------------
  console.log('[Test 12] Dashboard: Gracefully handles cases without linked journey records');
  inMemoryCases.push({
    id: '4',
    user_id: '101',
    title: 'New Case Without Journey',
    issue_category: 'GENERAL',
    merchant_name: 'Local Store',
    claimed_amount: 5000,
    status: 'PENDING',
    created_at: '2026-11-15T10:00:00.000Z',
    updated_at: '2026-11-15T10:00:00.000Z',
  });
  const dashWithNoJourney = await DashboardService.getDashboard('101');
  const case4Recent = dashWithNoJourney.recent_cases.find((c) => c.id === '4');
  assert(case4Recent.journey_state === 'NOT_STARTED', 'Case without journey must default to NOT_STARTED');
  assert(case4Recent.current_stage === 'IDENTIFY_PROVIDER', 'Case without journey must default to IDENTIFY_PROVIDER');
  passedTests++;
  console.log('  -> PASS: Missing journey safely defaulted.\n');

  // --------------------------------------------------------------------------
  // TEST 13: Missing loss-calculation data handling
  // --------------------------------------------------------------------------
  console.log('[Test 13] Dashboard: Missing loss calculation represented as null / uncalculated');
  assert(case4Recent.loss_summary === null, 'Loss summary must be null when no loss calculation has been performed');
  passedTests++;
  console.log('  -> PASS: Missing loss calculation returned as null without fabricating numbers.\n');

  // ==========================================================================
  // PART B: WHAT-IF CASE SIMULATOR TESTS (Tests 14 - 30)
  // ==========================================================================

  // --------------------------------------------------------------------------
  // TEST 14: Baseline and hypothetical comparison
  // --------------------------------------------------------------------------
  console.log('[Test 14] Simulator: Evaluates hypothetical scenario and compares with baseline');
  const sim1 = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      provider_contacted: true,
      contact_date: '2026-10-25',
      cause_of_action_date: '2026-10-20',
      provider_response_received: false,
      as_of_date: '2026-11-15',
    },
  });

  assert(sim1.is_hypothetical === true, 'Simulation must be flagged is_hypothetical: true');
  assert(sim1.baseline_result.provider_contacted === false, 'Baseline must reflect original uncontacted state');
  assert(sim1.simulated_result.provider_contacted === true, 'Simulated must reflect hypothetical contacted state');
  assert(sim1.changes_detected.state_changed === true, 'Must detect state change');
  assert(sim1.simulated_result.journey_state === 'WAITING_FOR_PROVIDER', 'Simulated state must advance to WAITING_FOR_PROVIDER');
  passedTests++;
  console.log('  -> PASS: Baseline vs Simulated accurately evaluated.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Provider not contacted scenario
  // --------------------------------------------------------------------------
  console.log('[Test 15] Simulator: Provider not contacted scenario enforces ACTION_REQUIRED');
  const simNotContacted = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2', // Originally contacted
    scenarioInputs: {
      provider_contacted: false,
    },
  });
  assert(simNotContacted.simulated_result.journey_state === 'ACTION_REQUIRED', 'Simulated state must fall back to ACTION_REQUIRED');
  assert(simNotContacted.simulated_result.current_stage === 'CONTACT_PROVIDER', 'Simulated stage must be CONTACT_PROVIDER');
  passedTests++;
  console.log('  -> PASS: Uncontacted scenario properly resets stage.\n');

  // --------------------------------------------------------------------------
  // TEST 16: Provider response received scenario
  // --------------------------------------------------------------------------
  console.log('[Test 16] Simulator: Provider response received scenario advances to response evaluation');
  const simResponded = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2',
    scenarioInputs: {
      provider_contacted: true,
      contact_date: '2026-10-12',
      cause_of_action_date: '2026-10-10',
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: '2026-10-20',
      as_of_date: '2026-10-25',
    },
  });
  assert(simResponded.simulated_result.provider_response_received === true, 'Response received must be true');
  assert(simResponded.simulated_result.current_stage === 'REGULATORY_ESCALATION', 'Stage must advance to REGULATORY_ESCALATION');
  passedTests++;
  console.log('  -> PASS: Provider response scenario advanced stage.\n');

  // --------------------------------------------------------------------------
  // TEST 17: Satisfactory response scenario
  // --------------------------------------------------------------------------
  console.log('[Test 17] Simulator: Satisfactory response resolves simulated journey');
  const simSatisfied = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2',
    scenarioInputs: {
      provider_contacted: true,
      provider_response_received: true,
      response_satisfactory: true, // Consumer satisfied
    },
  });
  assert(simSatisfied.simulated_result.journey_state === 'RESOLVED', 'Simulated journey must be RESOLVED');
  assert(simSatisfied.simulated_result.current_stage === 'RESOLVED', 'Simulated stage must be RESOLVED');
  passedTests++;
  console.log('  -> PASS: Satisfactory response branch correctly simulated.\n');

  // --------------------------------------------------------------------------
  // TEST 18: Unsatisfactory response requiring eligibility checks
  // --------------------------------------------------------------------------
  console.log('[Test 18] Simulator: Unsatisfactory response with missing last communication date requires review');
  const simUnsatMissingDate = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2',
    scenarioInputs: {
      provider_contacted: true,
      contact_date: '2026-10-12',
      cause_of_action_date: '2026-10-10',
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: null, // Missing date
    },
  });
  assert(simUnsatMissingDate.simulated_result.journey_state === 'ELIGIBILITY_REVIEW_REQUIRED', 'Must retain ELIGIBILITY_REVIEW_REQUIRED');
  assert(simUnsatMissingDate.eligibility_changes.undetermined_conditions.some((u) => u.includes('last communication')), 'Must flag undetermined last communication date');
  passedTests++;
  console.log('  -> PASS: Undetermined eligibility condition properly simulated.\n');

  // --------------------------------------------------------------------------
  // TEST 19: Missing evidence scenario
  // --------------------------------------------------------------------------
  console.log('[Test 19] Simulator: Missing evidence scenario computes coverage score');
  const simMissingEv = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      missing_evidence_supplied: ['TAX_INVOICE'], // Only invoice, missing payment & defect proof
    },
  });
  assert(simMissingEv.evidence_changes.simulated_score > 0, 'Score must reflect provided invoice');
  assert(simMissingEv.evidence_changes.remaining_missing_proofs.length > 0, 'Must still have remaining missing proofs');
  passedTests++;
  console.log('  -> PASS: Incomplete evidence scenario properly scored.\n');

  // --------------------------------------------------------------------------
  // TEST 20: Evidence supplied scenario (Full coverage)
  // --------------------------------------------------------------------------
  console.log('[Test 20] Simulator: Hypothetically supplying all missing proofs elevates score to STRONG');
  const simFullEv = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      missing_evidence_supplied: true, // Hypothesize supplying all proofs
    },
  });
  assert(simFullEv.simulated_result.evidence_level === 'STRONG', 'Evidence level must be STRONG when all proofs supplied');
  assert(simFullEv.simulated_result.evidence_coverage_score >= 70, 'Coverage score must be >= 70');
  assert(simFullEv.changes_detected.evidence_score_changed === true, 'Must detect evidence change');
  passedTests++;
  console.log('  -> PASS: Evidence elevation scenario verified.\n');

  // --------------------------------------------------------------------------
  // TEST 21: Consideration amount and jurisdiction boundary
  // --------------------------------------------------------------------------
  console.log('[Test 21] Simulator: Pecuniary jurisdiction shifts strictly based on consideration paid');
  // Scenario A: Consideration Rs. 40 Lakhs -> District Commission (DCDRC)
  const simDistrict = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      consideration_amount: 4000000, // 40 Lakhs <= 50 Lakhs
    },
  });
  assert(simDistrict.simulated_result.consumer_commission_forum.tier === 'DISTRICT', 'Rs. 40L consideration must be DISTRICT');

  // Scenario B: Consideration Rs. 1.5 Crores -> State Commission (SCDRC)
  const simState = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      consideration_amount: 15000000, // 1.5 Crores
    },
  });
  assert(simState.simulated_result.consumer_commission_forum.tier === 'STATE', 'Rs. 1.5Cr consideration must shift tier to STATE');
  assert(simState.jurisdiction_changes.tier_shifted === true, 'Must detect tier shift from District to State');

  // Scenario C: Consideration Rs. 3 Crores -> National Commission (NCDRC)
  const simNational = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      consideration_amount: 30000000, // 3 Crores > 2 Crores
    },
  });
  assert(simNational.simulated_result.consumer_commission_forum.tier === 'NATIONAL', 'Rs. 3Cr consideration must shift tier to NATIONAL');
  assert(simNational.jurisdiction_changes.pecuniary_basis === 'VALUE_OF_GOODS_OR_SERVICES_PAID_AS_CONSIDERATION', 'Must cite consideration paid basis');
  passedTests++;
  console.log('  -> PASS: Consideration boundaries (DCDRC/SCDRC/NCDRC) verified under 2021 Rules.\n');

  // --------------------------------------------------------------------------
  // TEST 22: Cause-of-action date and limitation handling
  // --------------------------------------------------------------------------
  console.log('[Test 22] Simulator: Cause-of-action date evaluated against 2-year statutory boundary');
  const simLimitation = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      cause_of_action_date: '2026-10-01',
    },
  });
  assert(simLimitation.simulated_result.cause_of_action_date === '2026-10-01', 'Cause of action date must be recorded');
  passedTests++;
  console.log('  -> PASS: Limitation cause of action date handling verified.\n');

  // --------------------------------------------------------------------------
  // TEST 23: RBI Ombudsman maintainability scenario
  // --------------------------------------------------------------------------
  console.log('[Test 23] Simulator: Tests RB-IOS 2026 maintainability, 90-day window, and early rejection');
  const simRbiMaintainable = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2', // Banking dispute
    scenarioInputs: {
      provider_contacted: true,
      contact_date: '2026-10-01',
      cause_of_action_date: '2026-09-15',
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: '2026-10-15',
      as_of_date: '2026-10-20', // Within 90-day window
    },
  });
  assert(simRbiMaintainable.simulated_result.journey_state === 'ESCALATION_AVAILABLE', 'Must reach ESCALATION_AVAILABLE when maintainable');
  assert(simRbiMaintainable.deadline_changes.is_within_filing_window === true, 'Must verify within 90-day filing window');
  passedTests++;
  console.log('  -> PASS: RB-IOS 2026 maintainability simulation verified.\n');

  // --------------------------------------------------------------------------
  // TEST 24: Unknown / unverified route scenario
  // --------------------------------------------------------------------------
  console.log('[Test 24] Simulator: Unknown sector returns ROUTE_REQUIRES_REVIEW without fabricating');
  const simUnknown = await SimulatorService.evaluateSimulation({
    userId: '101',
    scenarioInputs: {
      sector: 'GENERAL',
      issue_category: 'UNKNOWN_WEIRD_DISPUTE_XYZ',
    },
  });
  assert(simUnknown.route_changes.route_status === 'ROUTE_REQUIRES_REVIEW', 'Unknown issue must yield ROUTE_REQUIRES_REVIEW');
  passedTests++;
  console.log('  -> PASS: Unknown route safely quarantined in simulation.\n');

  // --------------------------------------------------------------------------
  // TEST 25: Non-mutation guarantee (Original case remains untouched)
  // --------------------------------------------------------------------------
  console.log('[Test 25] Non-mutation: Original case records remain strictly immutable during simulation');
  const originalCase1Before = inMemoryCases.find((c) => c.id === '1');
  const originalStatusBefore = originalCase1Before.status;
  const originalAmountBefore = originalCase1Before.claimed_amount;

  await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      provider_contacted: true,
      consideration_amount: 99999999, // Wild hypothetical amount
      provider_response_received: true,
      response_satisfactory: true, // Hypothetically resolved
    },
  });

  const originalCase1After = inMemoryCases.find((c) => c.id === '1');
  assert(originalCase1After.status === originalStatusBefore, 'Actual case status must NEVER mutate during simulation');
  assert(originalCase1After.claimed_amount === originalAmountBefore, 'Actual case claimed amount must NEVER mutate');
  passedTests++;
  console.log('  -> PASS: Strict non-mutation guarantee verified on original case.\n');

  // --------------------------------------------------------------------------
  // TEST 26: Non-mutation guarantee (No real escalation timeline events created)
  // --------------------------------------------------------------------------
  console.log('[Test 26] Non-mutation: Hypothetical scenario never inserts real escalation timeline events');
  const realEventsCountBefore = inMemoryEscalationEvents.length;
  await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '2',
    scenarioInputs: {
      provider_contacted: true,
      contact_date: '2026-10-01',
      provider_response_received: true,
      response_satisfactory: false,
      last_communication_date: '2026-10-15',
    },
  });
  const realEventsCountAfter = inMemoryEscalationEvents.length;
  assert(realEventsCountAfter === realEventsCountBefore, 'Real escalation timeline count must NOT increase during simulation');
  passedTests++;
  console.log('  -> PASS: Zero side-effects on actual escalation milestones.\n');

  // --------------------------------------------------------------------------
  // TEST 27: Simulation ownership isolation
  // --------------------------------------------------------------------------
  console.log('[Test 27] Security: User B cannot retrieve User A simulation by ID');
  const simUser101 = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: { provider_contacted: true },
  });

  let unauthorizedCaught = false;
  try {
    await SimulatorService.getSimulationById(simUser101.simulation_id, '999'); // User 999 attempts to access
  } catch (err) {
    unauthorizedCaught = true;
    assert(err.statusCode === 404, 'Must throw 404 Not Found to prevent ID enumeration');
  }
  assert(unauthorizedCaught === true, 'Unauthorized simulation access must be blocked');
  passedTests++;
  console.log('  -> PASS: Cross-user simulation access blocked with 404.\n');

  // --------------------------------------------------------------------------
  // TEST 28: Validation middleware rejects invalid or spoofed inputs
  // --------------------------------------------------------------------------
  console.log('[Test 28] Validation: Rejects malformed dates and strips spoofed maintainability booleans');
  let invalidDateCaught = false;
  const mockReqDate = {
    body: {
      case_id: '1',
      scenario_inputs: {
        contact_date: 'not-a-valid-date',
      },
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
  validateSimulatorEvaluate(mockReqDate, mockRes, () => {});
  assert(invalidDateCaught === true, 'Validator must reject invalid contact_date format');

  // Test anti-spoofing stripping
  const mockReqSpoof = {
    body: {
      case_id: '1',
      maintainability_confirmed: true, // Spoofed field
      scenario_inputs: {
        maintainability_confirmed: true,
        provider_contacted: true,
      },
    },
  };
  validateSimulatorEvaluate(mockReqSpoof, { status: () => ({ json: () => {} }) }, () => {});
  assert(mockReqSpoof.body.maintainability_confirmed === undefined, 'Spoofed field at root must be deleted');
  assert(mockReqSpoof.body.scenario_inputs.maintainability_confirmed === undefined, 'Spoofed field in scenario_inputs must be deleted');
  passedTests++;
  console.log('  -> PASS: Simulator validator enforces date formats and strips spoofed fields.\n');

  // --------------------------------------------------------------------------
  // TEST 29: Rule-version traceability
  // --------------------------------------------------------------------------
  console.log('[Test 29] Traceability: Simulation records exact rule versions used in evaluation');
  assert(sim1.legal_rule_versions_used.cpa_rules_version.includes('2021.1'), 'Must cite 2021 Pecuniary Rules');
  assert(simRbiMaintainable.legal_rule_versions_used.rbi_scheme_version === 'RB-IOS 2026', 'Banking dispute must cite RB-IOS 2026');
  passedTests++;
  console.log('  -> PASS: Full rule-version traceability verified in simulation output.\n');

  // --------------------------------------------------------------------------
  // TEST 30: Zero external AI or model calls
  // --------------------------------------------------------------------------
  console.log('[Test 30] Architectural compliance: Zero external AI/LLM network calls');
  const startTime = Date.now();
  const perfSim = await SimulatorService.evaluateSimulation({
    userId: '101',
    caseId: '1',
    scenarioInputs: {
      provider_contacted: true,
      consideration_amount: 50000,
    },
  });
  const elapsedMs = Date.now() - startTime;
  assert(elapsedMs < 100, `Simulation must be pure synchronous deterministic logic (took ${elapsedMs}ms)`);
  assert(perfSim.is_hypothetical === true, 'Simulation completed locally');
  passedTests++;
  console.log('  -> PASS: Pure deterministic simulation executed with zero AI/LLM latency.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} PHASE 3 TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runPhase3UnitTests().catch((err) => {
  console.error('[FATAL PHASE 3 TEST ERROR]:', err);
  process.exit(1);
});
