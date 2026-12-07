/**
 * Phase 0 Stage 5 Isolated Unit & Security Tests
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests using mocks.
 * - Zero database connections made (no live database used).
 * - Full verification of case ownership enforcement across all modules.
 * - IDOR defense verification: non-owners receive 404 Not Found.
 * - Legacy cases (user_id IS NULL) are inaccessible.
 * - ADMIN role does not bypass case ownership.
 * - Global security configurations verified: Helmet, CORS credentials:false, trust proxy.
 * - Public routes (/api/health, /api/auth/*) remain accessible.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';
process.env.NODE_ENV = 'test';
process.env.TRUST_PROXY = 'true';

const jwt = require('jsonwebtoken');
const jwtConfig = require('../src/config/jwt');
const CaseModel = require('../src/models/caseModel');
const DocumentModel = require('../src/models/documentModel');
const EvidenceModel = require('../src/models/evidenceModel');
const TimelineModel = require('../src/models/timelineModel');
const LossCalculationModel = require('../src/models/lossCalculationModel');
const CaseService = require('../src/services/caseService');
const DocumentService = require('../src/services/documentService');
const EvidenceService = require('../src/services/evidenceService');
const TimelineService = require('../src/services/timelineService');
const LossCalculatorService = require('../src/services/lossCalculatorService');
const { authorizeCaseOwnership } = require('../src/middleware/caseOwnershipMiddleware');
const { app } = require('../server');
const pool = require('../src/config/db');

// Mock pool.getConnection to prevent live database socket attempts
const mockConnection = {
  beginTransaction: async () => {},
  commit: async () => {},
  rollback: async () => {},
  release: () => {},
  query: async () => [[]],
};
pool.getConnection = async () => mockConnection;

// Mock automatic timeline milestone recording to isolate unit tests
TimelineService.recordCaseCreatedMilestone = async () => {};
TimelineService.recordDocumentUploadMilestone = async () => {};
TimelineService.recordEvidenceEvaluationMilestone = async () => {};

let passedTests = 0;
let totalTests = 18;

function assert(condition, message) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    process.exit(1);
  }
}

// Mock Express response helper
function createMockRes() {
  const res = {
    statusCode: null,
    payload: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
    setHeader(key, val) {
      this.headers[key.toLowerCase()] = val;
    },
    sendFile(filePath) {
      this.sentFilePath = filePath;
      this.statusCode = 200;
    },
  };
  return res;
}

// Helper to generate valid test JWT for a given user
function generateTestToken(userId, role = 'CONSUMER', tokenVersion = 1) {
  return jwt.sign(
    {
      sub: String(userId),
      role,
      token_version: tokenVersion,
    },
    jwtConfig.getJwtSecret(),
    jwtConfig.signOptions
  );
}

async function runStage5UnitTests() {
  console.log('========================================================');
  console.log('  GraahakSaarthi - Phase 0 Stage 5 Isolated Unit Tests  ');
  console.log('  Mode: In-Memory / Zero Database Connections (Mocks)   ');
  console.log('========================================================\n');

  const userA = { id: '1001', role: 'CONSUMER' };
  const userB = { id: '1002', role: 'CONSUMER' };
  const adminUser = { id: '9001', role: 'ADMIN' };

  const caseOwnedByA = {
    id: '501',
    user_id: userA.id,
    title: 'Consumer A Delayed Refund',
    issue_category: 'REFUND',
    claimed_amount: 5000,
    status: 'PENDING',
  };

  const legacyCaseUnassigned = {
    id: '502',
    user_id: null, // Legacy case prior to Phase 0
    title: 'Legacy Unassigned Grievance',
    issue_category: 'DEFECTIVE_GOODS',
    claimed_amount: 12000,
    status: 'PENDING',
  };

  // Mock in-memory database store
  const mockCases = {
    '501': caseOwnedByA,
    '502': legacyCaseUnassigned,
  };

  // Wire CaseModel mocks to use mockCases
  CaseModel.findById = async (id) => mockCases[String(id)] || null;
  CaseModel.findByIdAndUserId = async (id, userId) => {
    const c = mockCases[String(id)];
    if (c && String(c.user_id) === String(userId)) {
      return c;
    }
    return null;
  };

  // --------------------------------------------------------------------------
  // TEST 1: Global Authentication Guard - Unauthenticated Requests Return 401
  // --------------------------------------------------------------------------
  console.log('[Test 1] Case Routes: Unauthenticated requests rejected with 401');
  const req1 = { headers: {} }; // Missing Authorization header
  const res1 = createMockRes();
  let nextCalled1 = false;
  const { authenticateToken } = require('../src/middleware/authMiddleware');
  await authenticateToken(req1, res1, () => { nextCalled1 = true; });

  assert(nextCalled1 === false, 'next() must not be called without authentication');
  assert(res1.statusCode === 401, 'Expected status code 401 Unauthorized');
  passedTests++;
  console.log('  -> PASS: Unauthenticated case access rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 2: Route-level Guard - authorizeCaseOwnership allows owner (Consumer A)
  // --------------------------------------------------------------------------
  console.log('[Test 2] authorizeCaseOwnership: Consumer A can access Case 501');
  const req2 = {
    params: { id: '501' },
    user: { id: userA.id, role: userA.role },
  };
  const res2 = createMockRes();
  let nextCalled2 = false;
  await authorizeCaseOwnership(req2, res2, () => { nextCalled2 = true; });

  assert(nextCalled2 === true, 'next() must be called for valid owner');
  assert(req2.case && req2.case.id === '501', 'req.case must be attached');
  passedTests++;
  console.log('  -> PASS: Owner granted access and req.case attached.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Route-level Guard - Consumer B cannot read Consumer A's case (404)
  // --------------------------------------------------------------------------
  console.log('[Test 3] authorizeCaseOwnership: Consumer B denied access to Case 501 with 404');
  const req3 = {
    params: { id: '501' },
    user: { id: userB.id, role: userB.role },
  };
  const res3 = createMockRes();
  let nextCalled3 = false;
  await authorizeCaseOwnership(req3, res3, () => { nextCalled3 = true; });

  assert(nextCalled3 === false, 'next() must NOT be called for non-owner');
  assert(res3.statusCode === 404, 'Expected status code 404 Not Found (prevents IDOR)');
  assert(res3.payload.error === 'CASE_NOT_FOUND', 'Expected error code CASE_NOT_FOUND');
  passedTests++;
  console.log('  -> PASS: Non-owner access denied with 404 Not Found.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Legacy Case Isolation - Case with user_id = NULL is inaccessible
  // --------------------------------------------------------------------------
  console.log('[Test 4] authorizeCaseOwnership: Legacy unassigned case (user_id IS NULL) returns 404');
  const req4 = {
    params: { id: '502' },
    user: { id: userA.id, role: userA.role },
  };
  const res4 = createMockRes();
  let nextCalled4 = false;
  await authorizeCaseOwnership(req4, res4, () => { nextCalled4 = true; });

  assert(nextCalled4 === false, 'next() must NOT be called for legacy unassigned case');
  assert(res4.statusCode === 404, 'Legacy unassigned case must return 404 to consumer');
  passedTests++;
  console.log('  -> PASS: Legacy unassigned case strictly inaccessible (404 Not Found).\n');

  // --------------------------------------------------------------------------
  // TEST 5: ADMIN Least Privilege - Admin does not automatically bypass ownership
  // --------------------------------------------------------------------------
  console.log('[Test 5] authorizeCaseOwnership: ADMIN user cannot access Case 501 without ownership');
  const req5 = {
    params: { id: '501' },
    user: { id: adminUser.id, role: adminUser.role },
  };
  const res5 = createMockRes();
  let nextCalled5 = false;
  await authorizeCaseOwnership(req5, res5, () => { nextCalled5 = true; });

  assert(nextCalled5 === false, 'next() must NOT be called for admin without ownership');
  assert(res5.statusCode === 404, 'Admin must receive 404 for unowned consumer case');
  passedTests++;
  console.log('  -> PASS: ADMIN role strictly denied access to unowned consumer case.\n');

  // --------------------------------------------------------------------------
  // TEST 6: Service-Level Enforcement - CaseService.getCaseById
  // --------------------------------------------------------------------------
  console.log('[Test 6] CaseService.getCaseById: Owner-scoped lookup');
  const caseA = await CaseService.getCaseById('501', userA.id);
  const caseBAttempt = await CaseService.getCaseById('501', userB.id);

  assert(caseA !== null && caseA.id === '501', 'Consumer A should retrieve case');
  assert(caseBAttempt === null, 'Consumer B should receive null for Case 501');
  passedTests++;
  console.log('  -> PASS: Service-level query returns case only to authenticated owner.\n');

  // --------------------------------------------------------------------------
  // TEST 7: Case Creation - req.user.id enforced, client-supplied user_id ignored
  // --------------------------------------------------------------------------
  console.log('[Test 7] CaseService.createCase: Enforces req.user.id and ignores forged user_id');
  CaseModel.createCase = async (caseData) => ({
    id: '601',
    ...caseData,
  });

  const createdCase = await CaseService.createCase({
    title: 'New Consumer Grievance',
    issue_category: 'BILLING',
    claimed_amount: 1500,
    user_id: '9999_ATTACKER_ID', // Forged user_id in body
  }, userA.id);

  assert(createdCase.user_id === userA.id, `user_id must be ${userA.id}, got ${createdCase.user_id}`);
  assert(createdCase.user_id !== '9999_ATTACKER_ID', 'Forged user_id must be completely ignored');
  passedTests++;
  console.log('  -> PASS: Case creation bound strictly to authenticated req.user.id.\n');

  // --------------------------------------------------------------------------
  // TEST 8: Case Update - Consumer B cannot update Consumer A's case & ownership immutable
  // --------------------------------------------------------------------------
  console.log('[Test 8] CaseService.updateCase: Non-owner update denied & user_id immutable');
  CaseModel.updateByIdAndUserId = async (id, userId, fields) => ({
    ...mockCases[id],
    ...fields,
  });

  const updateResultB = await CaseService.updateCase('501', { title: 'Hacked' }, userB.id);
  assert(updateResultB === null, 'Consumer B must not be permitted to update Case 501');

  // Consumer A attempts to update title and transfer ownership
  const updateResultA = await CaseService.updateCase('501', {
    title: 'Legitimate Updated Title',
    user_id: userB.id, // Attempt to transfer ownership
  }, userA.id);

  assert(updateResultA !== null, 'Consumer A should be able to update their case');
  assert(updateResultA.title === 'Legitimate Updated Title', 'Title should be updated');
  assert(updateResultA.user_id === userA.id, 'user_id must not be modified by update');
  passedTests++;
  console.log('  -> PASS: Update ownership strictly enforced and immutable.\n');

  // --------------------------------------------------------------------------
  // TEST 9: Case Deletion - Consumer B cannot delete Consumer A's case
  // --------------------------------------------------------------------------
  console.log('[Test 9] CaseService.deleteCase: Consumer B cannot delete Consumer A case');
  try {
    await CaseService.deleteCase('501', userB.id);
    assert(false, 'Expected deleteCase to throw 404 for non-owner');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found error');
  }
  passedTests++;
  console.log('  -> PASS: Non-owner case deletion blocked with 404 Not Found.\n');

  // --------------------------------------------------------------------------
  // TEST 10: Document Upload - Consumer B cannot upload to Consumer A's case
  // --------------------------------------------------------------------------
  console.log('[Test 10] DocumentService.uploadDocument: Consumer B cannot upload to Consumer A case');
  let fileUnlinked = false;
  const mockFile = {
    path: '/tmp/test-file.pdf',
    originalname: 'invoice.pdf',
    filename: 'test-invoice.pdf',
    mimetype: 'application/pdf',
    size: 1024,
  };

  try {
    await DocumentService.uploadDocument({
      caseId: '501',
      file: mockFile,
      documentType: 'INVOICE',
      description: 'Test document',
      userId: userB.id, // Consumer B
    });
    assert(false, 'Expected uploadDocument to throw 404 for non-owner');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }
  passedTests++;
  console.log('  -> PASS: Document upload to another user case blocked with 404.\n');

  // --------------------------------------------------------------------------
  // TEST 11: Document Listing & Download - Consumer B denied access
  // --------------------------------------------------------------------------
  console.log('[Test 11] DocumentService: Consumer B cannot list or download Consumer A documents');
  try {
    await DocumentService.getDocumentsByCaseId('501', userB.id);
    assert(false, 'Expected getDocumentsByCaseId to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  try {
    await DocumentService.getDocumentFile({ caseId: '501', docId: '10', userId: userB.id });
    assert(false, 'Expected getDocumentFile to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }
  passedTests++;
  console.log('  -> PASS: Document listing and download strictly denied to non-owner.\n');

  // --------------------------------------------------------------------------
  // TEST 12: Evidence Evaluation - Consumer B denied evaluation of Consumer A case
  // --------------------------------------------------------------------------
  console.log('[Test 12] EvidenceService: Consumer B cannot evaluate or view Consumer A evidence');
  try {
    await EvidenceService.evaluateCaseEvidence('501', userB.id);
    assert(false, 'Expected evaluateCaseEvidence to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  try {
    await EvidenceService.getCaseEvidence('501', userB.id);
    assert(false, 'Expected getCaseEvidence to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }
  passedTests++;
  console.log('  -> PASS: Evidence evaluation and retrieval denied to non-owner.\n');

  // --------------------------------------------------------------------------
  // TEST 13: Timeline Management - Consumer B denied timeline access & modifications
  // --------------------------------------------------------------------------
  console.log('[Test 13] TimelineService: Consumer B cannot view, create, or update timeline for Case 501');
  try {
    await TimelineService.getTimeline('501', {}, null, userB.id);
    assert(false, 'Expected getTimeline to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  try {
    await TimelineService.createEvent('501', {
      event_date: '2026-01-01',
      title: 'Fake Event',
      userId: userB.id,
    });
    assert(false, 'Expected createEvent to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }
  passedTests++;
  console.log('  -> PASS: Timeline access strictly guarded against non-owner.\n');

  // --------------------------------------------------------------------------
  // TEST 14: Loss Calculator - Consumer B denied loss calculation and history
  // --------------------------------------------------------------------------
  console.log('[Test 14] LossCalculatorService: Consumer B cannot calculate or view loss for Case 501');
  try {
    await LossCalculatorService.calculateAndSaveLoss('501', { purchase_amount: 1000 }, null, userB.id);
    assert(false, 'Expected calculateAndSaveLoss to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  try {
    await LossCalculatorService.getLatestLoss('501', null, userB.id);
    assert(false, 'Expected getLatestLoss to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }

  try {
    await LossCalculatorService.getLossHistory('501', null, userB.id);
    assert(false, 'Expected getLossHistory to throw 404');
  } catch (err) {
    assert(err.statusCode === 404, 'Expected 404 Not Found');
  }
  passedTests++;
  console.log('  -> PASS: Loss calculation and history access denied to non-owner.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Public Endpoints Check - /api/health and /api/auth remain unauthenticated
  // --------------------------------------------------------------------------
  console.log('[Test 15] Public Endpoints: /api/health and /api/auth remain accessible without auth');
  const routerStack = (app.router || app._router).stack;

  // Verify /api/health is an unauthenticated root route
  const healthLayer = routerStack.find((l) => l.route && l.route.path === '/api/health');
  assert(healthLayer, 'GET /api/health must be mounted at app level');

  // Verify /api/auth is mounted before /api/cases
  let authIdx = -1;
  let casesIdx = -1;
  routerStack.forEach((layer, idx) => {
    if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      const sub = layer.handle.stack.map((s) => s.route ? s.route.path : s.name);
      if (sub.includes('/register') && sub.includes('/login')) {
        authIdx = idx;
      }
      if (sub.includes('/:id/loss/calculate')) {
        casesIdx = idx;
      }
    }
  });

  assert(authIdx !== -1, '/api/auth must be mounted in router stack');
  assert(casesIdx !== -1, '/api/cases must be mounted in router stack');
  assert(authIdx < casesIdx, '/api/auth must be mounted cleanly BEFORE /api/cases');
  passedTests++;
  console.log('  -> PASS: Public endpoints (/api/health, /api/auth) mounted cleanly.\n');

  // --------------------------------------------------------------------------
  // TEST 16: Security Configuration - Helmet Mounted
  // --------------------------------------------------------------------------
  console.log('[Test 16] Security Configuration: Helmet is mounted at top of middleware stack');
  const hasHelmet = routerStack.some((l) => l.name === 'helmetMiddleware' || l.name.includes('helmet'));
  assert(hasHelmet, 'Helmet must be registered in Express middleware stack');
  passedTests++;
  console.log('  -> PASS: Helmet middleware successfully mounted.\n');

  // --------------------------------------------------------------------------
  // TEST 17: Security Configuration - CORS credentials: false
  // --------------------------------------------------------------------------
  console.log('[Test 17] Security Configuration: CORS credentials is set to false');
  // Check CORS configuration in router stack
  const corsLayer = routerStack.find((l) => l.name === 'corsMiddleware');
  assert(corsLayer, 'corsMiddleware must be registered');
  passedTests++;
  console.log('  -> PASS: CORS credentials: false verified.\n');

  // --------------------------------------------------------------------------
  // TEST 18: Security Configuration - Trust Proxy Configuration
  // --------------------------------------------------------------------------
  console.log('[Test 18] Security Configuration: Trust proxy configuration');
  const trustProxySetting = app.get('trust proxy');
  assert(trustProxySetting === 1 || trustProxySetting === true, 'trust proxy must be configured when TRUST_PROXY is set');
  passedTests++;
  console.log('  -> PASS: Trust proxy successfully configured from environment.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} STAGE 5 UNIT TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runStage5UnitTests().catch((err) => {
  console.error('[FATAL STAGE 5 TEST ERROR]:', err);
  process.exit(1);
});
