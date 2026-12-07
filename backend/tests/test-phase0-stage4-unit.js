/**
 * Phase 0 Stage 4 Isolated Unit & Security Tests
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests.
 * - Zero database connections made.
 * - Mocks UserModel database operations.
 * - Validates JWT issuance, claims, signature, and revocation.
 * - Validates authenticateToken and authorizeRole middlewares.
 * - Validates server.js route integration and existing route preservation.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';
process.env.NODE_ENV = 'test';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const UserModel = require('../src/models/userModel');
const AuthService = require('../src/services/authService');
const jwtConfig = require('../src/config/jwt');
const { authenticateToken } = require('../src/middleware/authMiddleware');
const { authorizeRole } = require('../src/middleware/roleMiddleware');
const { app } = require('../server');
const { pool } = require('../src/config/db');

let passedTests = 0;
let totalTests = 16;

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
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    },
  };
  return res;
}

async function runStage4UnitTests() {
  console.log('========================================================');
  console.log('  GraahakSaarthi - Phase 0 Stage 4 Isolated Unit Tests  ');
  console.log('  Mode: In-Memory / Zero Database Connections           ');
  console.log('========================================================\n');

  const testPassword = 'StrongPassword123!';
  const testPasswordHash = await bcrypt.hash(testPassword, 10);
  const testBigIntId = '9007199254740993'; // Exceeds Number.MAX_SAFE_INTEGER

  // --------------------------------------------------------------------------
  // TEST 1: AuthService.login - Successful Login & JWT Claims Verification
  // --------------------------------------------------------------------------
  console.log('[Test 1] AuthService.login: Returns signed JWT with strict claims and BIGINT string ID');
  UserModel.findByEmail = async (email) => {
    if (email === 'consumer.valid@example.com') {
      return {
        id: testBigIntId,
        email: 'consumer.valid@example.com',
        password_hash: testPasswordHash,
        full_name: 'Consumer Test',
        role: 'CONSUMER',
        token_version: 3,
        is_active: true,
      };
    }
    return null;
  };

  const loginResult = await AuthService.login({
    email: 'consumer.valid@example.com',
    password: testPassword,
  });

  assert(loginResult.user, 'Login result must contain user object');
  assert(loginResult.user.id === testBigIntId, 'User ID must be preserved as string');
  assert(loginResult.user.password_hash === undefined, 'password_hash must be omitted');
  assert(typeof loginResult.token === 'string', 'Token must be a string');

  // Decode and verify JWT
  const secretKey = jwtConfig.getJwtSecret();
  const decoded = jwt.verify(loginResult.token, secretKey, {
    algorithms: jwtConfig.verifyOptions.algorithms,
    issuer: jwtConfig.verifyOptions.issuer,
    audience: jwtConfig.verifyOptions.audience,
  });

  assert(decoded.sub === testBigIntId, 'Claim "sub" must match string BIGINT user ID');
  assert(decoded.iss === jwtConfig.signOptions.issuer, `Claim "iss" must match configured issuer (${jwtConfig.signOptions.issuer})`);
  assert(decoded.aud === jwtConfig.signOptions.audience, `Claim "aud" must match configured audience (${jwtConfig.signOptions.audience})`);
  assert(decoded.token_version === 3, 'Claim "token_version" must match user.token_version');
  assert(decoded.role === 'CONSUMER', 'Claim "role" must match user.role');
  assert(typeof decoded.exp === 'number' && decoded.exp > decoded.iat, 'Token must have valid exp > iat');
  passedTests++;
  console.log('  -> PASS: JWT issued with verified HS256 claims and BIGINT preservation.\n');

  // --------------------------------------------------------------------------
  // TEST 2: AuthService.login - Invalid Password Returns Zero Token
  // --------------------------------------------------------------------------
  console.log('[Test 2] AuthService.login: Invalid password throws 401 without issuing token');
  try {
    await AuthService.login({
      email: 'consumer.valid@example.com',
      password: 'WrongPassword999!',
    });
    assert(false, 'Expected AuthService.login to throw on wrong password');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected 401 status code');
    assert(err.code === 'INVALID_CREDENTIALS', 'Expected INVALID_CREDENTIALS code');
    assert(err.message === 'Invalid email or password.', 'Generic error message expected');
  }
  passedTests++;
  console.log('  -> PASS: Invalid password rejected cleanly with generic 401.\n');

  // --------------------------------------------------------------------------
  // TEST 3: AuthService.login - Inactive Account Returns Zero Token
  // --------------------------------------------------------------------------
  console.log('[Test 3] AuthService.login: Inactive account (is_active=false) throws 401');
  UserModel.findByEmail = async () => ({
    id: '1001',
    email: 'inactive@example.com',
    password_hash: testPasswordHash,
    full_name: 'Inactive User',
    role: 'CONSUMER',
    token_version: 1,
    is_active: false,
  });

  try {
    await AuthService.login({
      email: 'inactive@example.com',
      password: testPassword,
    });
    assert(false, 'Expected AuthService.login to throw for deactivated account');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected 401 status code');
    assert(err.code === 'ACCOUNT_INACTIVE' || err.code === 'ACCOUNT_DEACTIVATED', 'Expected ACCOUNT_INACTIVE code');
    assert(err.message === 'Account is deactivated. Please contact support.', 'Deactivated message expected');
  }
  passedTests++;
  console.log('  -> PASS: Inactive account rejected with 401 without issuing token.\n');

  // --------------------------------------------------------------------------
  // TEST 4: authenticateToken - Missing / Empty / Malformed Authorization Header
  // --------------------------------------------------------------------------
  console.log('[Test 4] authenticateToken: Rejects missing, empty, or malformed Authorization header');
  const headersToTest = [
    undefined,
    {},
    { authorization: '' },
    { authorization: 'Basic dXNlcjpwYXNz' },
    { authorization: 'Bearer' },
    { authorization: 'Bearer malformed.jwt.token.here' },
  ];

  for (const headers of headersToTest) {
    const req = { headers: headers || {} };
    const res = createMockRes();
    let nextCalled = false;
    await authenticateToken(req, res, () => { nextCalled = true; });

    assert(nextCalled === false, `next() must not be called for header: ${JSON.stringify(headers)}`);
    assert(res.statusCode === 401, `Expected status 401 for header: ${JSON.stringify(headers)}`);
    assert(res.payload && res.payload.success === false, 'Envelope success must be false');
  }
  passedTests++;
  console.log('  -> PASS: Missing, invalid scheme, or malformed headers rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 5: authenticateToken - Invalid Token Signature
  // --------------------------------------------------------------------------
  console.log('[Test 5] authenticateToken: Rejects token signed with different secret');
  const fakeSecretToken = jwt.sign(
    { sub: testBigIntId, token_version: 1 },
    'an_attacker_controlled_secret_key_at_least_32_chars_long',
    {
      algorithm: 'HS256',
      issuer: jwtConfig.signOptions.issuer,
      audience: jwtConfig.signOptions.audience,
      expiresIn: '1h',
    }
  );

  const req5 = { headers: { authorization: `Bearer ${fakeSecretToken}` } };
  const res5 = createMockRes();
  let nextCalled5 = false;
  await authenticateToken(req5, res5, () => { nextCalled5 = true; });

  assert(nextCalled5 === false, 'next() must not be called for token with invalid signature');
  assert(res5.statusCode === 401, 'Expected 401 status code');
  assert(res5.payload.error === 'TOKEN_INVALID', 'Expected TOKEN_INVALID error code');
  passedTests++;
  console.log('  -> PASS: Tampered/forged token signature rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 6: authenticateToken - Expired Token
  // --------------------------------------------------------------------------
  console.log('[Test 6] authenticateToken: Rejects expired token');
  const expiredToken = jwt.sign(
    { sub: testBigIntId, token_version: 1 },
    jwtConfig.getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: jwtConfig.signOptions.issuer,
      audience: jwtConfig.signOptions.audience,
      expiresIn: '-10s', // Expired 10 seconds ago
    }
  );

  const req6 = { headers: { authorization: `Bearer ${expiredToken}` } };
  const res6 = createMockRes();
  let nextCalled6 = false;
  await authenticateToken(req6, res6, () => { nextCalled6 = true; });

  assert(nextCalled6 === false, 'next() must not be called for expired token');
  assert(res6.statusCode === 401, 'Expected 401 status code');
  assert(res6.payload.error === 'TOKEN_INVALID', 'Expected TOKEN_INVALID error code');
  passedTests++;
  console.log('  -> PASS: Expired token rejected with 401 and TOKEN_INVALID code.\n');

  // --------------------------------------------------------------------------
  // TEST 7: authenticateToken - Wrong Issuer or Audience
  // --------------------------------------------------------------------------
  console.log('[Test 7] authenticateToken: Rejects token with wrong issuer or audience');
  const wrongIssuerToken = jwt.sign(
    { sub: testBigIntId, token_version: 1 },
    jwtConfig.getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: 'unauthorized-external-issuer',
      audience: jwtConfig.signOptions.audience,
      expiresIn: '1h',
    }
  );

  const req7 = { headers: { authorization: `Bearer ${wrongIssuerToken}` } };
  const res7 = createMockRes();
  let nextCalled7 = false;
  await authenticateToken(req7, res7, () => { nextCalled7 = true; });

  assert(nextCalled7 === false, 'next() must not be called for wrong issuer token');
  assert(res7.statusCode === 401, 'Expected 401 status code');
  assert(res7.payload.error === 'TOKEN_INVALID', 'Expected TOKEN_INVALID error code');
  passedTests++;
  console.log('  -> PASS: Token with mismatched issuer/audience rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 8: authenticateToken - Wrong Algorithm (Algorithm Confusion & "none" Attack)
  // --------------------------------------------------------------------------
  console.log('[Test 8] authenticateToken: Rejects tokens with forbidden algorithms (none, RS256, etc.)');
  // Construct a token with "none" algorithm
  const noneTokenHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const noneTokenPayload = Buffer.from(JSON.stringify({
    sub: testBigIntId,
    iss: jwtConfig.signOptions.issuer,
    aud: jwtConfig.signOptions.audience,
    token_version: 1,
    exp: Math.floor(Date.now() / 1000) + 3600,
  })).toString('base64url');
  const noneToken = `${noneTokenHeader}.${noneTokenPayload}.`;

  const req8 = { headers: { authorization: `Bearer ${noneToken}` } };
  const res8 = createMockRes();
  let nextCalled8 = false;
  await authenticateToken(req8, res8, () => { nextCalled8 = true; });

  assert(nextCalled8 === false, 'next() must not be called for alg: none token');
  assert(res8.statusCode === 401, 'Expected 401 status code');
  assert(res8.payload.error === 'TOKEN_INVALID', 'Expected TOKEN_INVALID error code');
  passedTests++;
  console.log('  -> PASS: Algorithm confusion / "none" attack rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 9: authenticateToken - Inactive or Deleted User in Database
  // --------------------------------------------------------------------------
  console.log('[Test 9] authenticateToken: Rejects token when user is deleted or deactivated in database');
  const validTokenForUser = jwt.sign(
    { sub: '777', token_version: 1 },
    jwtConfig.getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: jwtConfig.signOptions.issuer,
      audience: jwtConfig.signOptions.audience,
      expiresIn: '1h',
    }
  );

  // 9A: Deleted user (findById returns null)
  UserModel.findById = async () => null;
  const req9A = { headers: { authorization: `Bearer ${validTokenForUser}` } };
  const res9A = createMockRes();
  let nextCalled9A = false;
  await authenticateToken(req9A, res9A, () => { nextCalled9A = true; });

  assert(nextCalled9A === false, 'next() must not be called for non-existent user');
  assert(res9A.statusCode === 401, 'Expected 401');
  assert(res9A.payload.error === 'ACCOUNT_INACTIVE', 'Expected ACCOUNT_INACTIVE code');

  // 9B: Deactivated user (is_active is false)
  UserModel.findById = async () => ({
    id: '777',
    email: 'user777@example.com',
    role: 'CONSUMER',
    token_version: 1,
    is_active: false, // Deactivated
  });
  const req9B = { headers: { authorization: `Bearer ${validTokenForUser}` } };
  const res9B = createMockRes();
  let nextCalled9B = false;
  await authenticateToken(req9B, res9B, () => { nextCalled9B = true; });

  assert(nextCalled9B === false, 'next() must not be called for deactivated user');
  assert(res9B.statusCode === 401, 'Expected 401');
  assert(res9B.payload.error === 'ACCOUNT_INACTIVE', 'Expected ACCOUNT_INACTIVE code');
  passedTests++;
  console.log('  -> PASS: Deleted and deactivated users rejected with 401.\n');

  // --------------------------------------------------------------------------
  // TEST 10: authenticateToken - Token Revocation via token_version Mismatch
  // --------------------------------------------------------------------------
  console.log('[Test 10] authenticateToken: Revokes token when token_version does not match database');
  // Token was issued with token_version = 1
  const tokenVersion1 = jwt.sign(
    { sub: '888', token_version: 1 },
    jwtConfig.getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: jwtConfig.signOptions.issuer,
      audience: jwtConfig.signOptions.audience,
      expiresIn: '1h',
    }
  );

  // DB now has token_version = 2 (user logged out or password changed)
  UserModel.findById = async () => ({
    id: '888',
    email: 'user888@example.com',
    role: 'CONSUMER',
    token_version: 2,
    is_active: true,
  });

  const req10 = { headers: { authorization: `Bearer ${tokenVersion1}` } };
  const res10 = createMockRes();
  let nextCalled10 = false;
  await authenticateToken(req10, res10, () => { nextCalled10 = true; });

  assert(nextCalled10 === false, 'next() must not be called when token_version is stale');
  assert(res10.statusCode === 401, 'Expected 401 status code');
  assert(res10.payload.error === 'SESSION_REVOKED', 'Expected SESSION_REVOKED code');
  passedTests++;
  console.log('  -> PASS: Token revocation via token_version mismatch verified.\n');

  // --------------------------------------------------------------------------
  // TEST 11: authenticateToken - Valid Token Attaches Sanitized req.user with BIGINT String
  // --------------------------------------------------------------------------
  console.log('[Test 11] authenticateToken: Valid token attaches sanitized req.user with string BIGINT ID');
  const validToken = jwt.sign(
    { sub: testBigIntId, token_version: 4 },
    jwtConfig.getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: jwtConfig.signOptions.issuer,
      audience: jwtConfig.signOptions.audience,
      expiresIn: '1h',
    }
  );

  UserModel.findById = async (id) => {
    assert(id === testBigIntId, 'findById must receive string ID');
    return {
      id: testBigIntId,
      email: 'sanitized@example.com',
      password_hash: '$2b$12$somehashthatmustnotleaktoreq.user',
      full_name: 'Sanitized Consumer',
      phone_number: '9876543210',
      role: 'CONSUMER',
      token_version: 4,
      is_active: true,
    };
  };

  const req11 = { headers: { authorization: `Bearer ${validToken}` } };
  const res11 = createMockRes();
  let nextCalled11 = false;
  await authenticateToken(req11, res11, () => { nextCalled11 = true; });

  assert(nextCalled11 === true, 'next() must be called for valid token');
  assert(req11.user, 'req.user must be populated');
  assert(req11.user.id === testBigIntId, 'req.user.id must match string BIGINT exactly');
  assert(typeof req11.user.id === 'string', 'req.user.id must be of type string');
  assert(req11.user.password_hash === undefined, 'password_hash must be stripped from req.user');
  assert(req11.user.email === 'sanitized@example.com', 'req.user.email must match');
  assert(req11.user.role === 'CONSUMER', 'req.user.role must match');
  passedTests++;
  console.log('  -> PASS: Valid token verified, req.user attached with string BIGINT and no password_hash.\n');

  // --------------------------------------------------------------------------
  // TEST 12: authorizeRole - Role Permitted
  // --------------------------------------------------------------------------
  console.log('[Test 12] authorizeRole: Permits user with authorized role');
  const guard = authorizeRole('ADMIN', 'CONSUMER');

  const req12 = { user: { id: '1', role: 'CONSUMER' } };
  const res12 = createMockRes();
  let nextCalled12 = false;
  guard(req12, res12, () => { nextCalled12 = true; });

  assert(nextCalled12 === true, 'next() must be called when role is permitted');
  passedTests++;
  console.log('  -> PASS: Allowed role granted access.\n');

  // --------------------------------------------------------------------------
  // TEST 13: authorizeRole - Role Disallowed (403 Forbidden)
  // --------------------------------------------------------------------------
  console.log('[Test 13] authorizeRole: Denies user with unauthorized role with 403 Forbidden');
  const adminOnlyGuard = authorizeRole('ADMIN');

  const req13 = { user: { id: '1', role: 'CONSUMER' } };
  const res13 = createMockRes();
  let nextCalled13 = false;
  adminOnlyGuard(req13, res13, () => { nextCalled13 = true; });

  assert(nextCalled13 === false, 'next() must not be called when role is disallowed');
  assert(res13.statusCode === 403, 'Expected status code 403 Forbidden');
  assert(res13.payload.success === false, 'Envelope success must be false');
  assert(res13.payload.error === 'FORBIDDEN_ROLE', 'Expected error code FORBIDDEN_ROLE');
  passedTests++;
  console.log('  -> PASS: Disallowed role rejected with 403 Forbidden and standard envelope.\n');

  // --------------------------------------------------------------------------
  // TEST 14: authorizeRole - Unauthenticated Guard Invocation (Missing req.user)
  // --------------------------------------------------------------------------
  console.log('[Test 14] authorizeRole: Returns 401 when req.user is absent');
  const req14 = {}; // No user attached
  const res14 = createMockRes();
  let nextCalled14 = false;
  adminOnlyGuard(req14, res14, () => { nextCalled14 = true; });

  assert(nextCalled14 === false, 'next() must not be called without req.user');
  assert(res14.statusCode === 401, 'Expected status code 401 Unauthorized');
  assert(res14.payload.error === 'UNAUTHORIZED', 'Expected error code UNAUTHORIZED');
  passedTests++;
  console.log('  -> PASS: Unauthenticated access guarded by authorizeRole safely handled.\n');

  // --------------------------------------------------------------------------
  // TEST 15: Route Integration - Express App Router Wiring Verification
  // --------------------------------------------------------------------------
  console.log('[Test 15] Route Integration: /api/auth, /api/health, and /api/cases mounted in server.js');

  // Inspect Express router stack in app (Express 5 app.router.stack / Express 4 app._router.stack)
  const routerStack = (app.router || app._router).stack;
  let hasHealthRoute = false;
  let authRoutesRegistered = [];
  let caseRoutesRegistered = [];

  routerStack.forEach((layer) => {
    if (layer.route && layer.route.path === '/api/health') {
      hasHealthRoute = true;
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      const subRoutes = layer.handle.stack.map((s) => (s.route ? s.route.path : s.name));
      if (subRoutes.includes('/register') && subRoutes.includes('/login')) {
        authRoutesRegistered = subRoutes;
      }
      if (subRoutes.includes('/:id/loss/calculate') || subRoutes.includes('/:id/evidence/evaluate')) {
        caseRoutesRegistered = subRoutes;
      }
    }
  });

  assert(hasHealthRoute, 'GET /api/health must remain mounted in Express app');
  assert(authRoutesRegistered.includes('/register'), '/api/auth/register must be mounted');
  assert(authRoutesRegistered.includes('/login'), '/api/auth/login must be mounted');
  assert(caseRoutesRegistered.length > 0, '/api/cases routes must remain mounted');
  passedTests++;
  console.log('  -> PASS: /api/auth cleanly mounted alongside /api/health and /api/cases.\n');

  // --------------------------------------------------------------------------
  // TEST 16: Database Configuration - BIGINT String Configuration Check
  // --------------------------------------------------------------------------
  console.log('[Test 16] Database Configuration: mysql2 pool preserves BIGINT as strings');
  // Check that the pool config object contains supportBigNumbers and bigNumberStrings
  const connConfig = pool.config.connectionConfig;
  assert(connConfig.supportBigNumbers === true, 'pool must have supportBigNumbers: true');
  assert(connConfig.bigNumberStrings === true, 'pool must have bigNumberStrings: true');
  passedTests++;
  console.log('  -> PASS: Database pool configured with supportBigNumbers and bigNumberStrings.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} STAGE 4 UNIT TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runStage4UnitTests().catch((err) => {
  console.error('[FATAL STAGE 4 TEST ERROR]:', err);
  process.exit(1);
});
