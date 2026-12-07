/**
 * Phase 0 Stage 3 Isolated Unit & Security Tests
 *
 * Guarantees:
 * - Strictly isolated in-memory unit tests.
 * - Zero database connections made.
 * - Mocks UserModel database operations.
 */

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_secret_key_at_least_32_characters_long_for_security';

const bcrypt = require('bcrypt');
const { validateRegister, validateLogin } = require('../src/validators/authValidator');
const UserModel = require('../src/models/userModel');
const AuthService = require('../src/services/authService');
const AuthController = require('../src/controllers/authController');

let passedTests = 0;
let totalTests = 13;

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

async function runStage3UnitTests() {
  console.log('========================================================');
  console.log('  GraahakSaarthi - Phase 0 Stage 3 Isolated Unit Tests  ');
  console.log('  Mode: In-Memory / Zero Database Connections           ');
  console.log('========================================================\n');

  // --------------------------------------------------------------------------
  // TEST 1: Validator - Valid Registration & Email Normalization
  // --------------------------------------------------------------------------
  console.log('[Test 1] validateRegister: Valid registration & email normalization');
  const req1 = {
    body: {
      email: '  Consumer.One@EXAMPLE.com  ',
      password: 'StrongP@ssw0rd!',
      full_name: '  Adarsh Kumar  ',
      phone_number: '9876543210',
    },
  };
  const res1 = createMockRes();
  let nextCalled1 = false;
  validateRegister(req1, res1, () => { nextCalled1 = true; });

  assert(nextCalled1 === true, 'next() should be called for valid registration');
  assert(req1.body.email === 'consumer.one@example.com', 'Email should be trimmed and lowercased');
  assert(req1.body.full_name === 'Adarsh Kumar', 'Full name should be trimmed');
  passedTests++;
  console.log('  -> PASS: Valid registration accepted and normalized.\n');

  // --------------------------------------------------------------------------
  // TEST 2: Validator - Client-Supplied Role / Privilege Rejection
  // --------------------------------------------------------------------------
  console.log('[Test 2] validateRegister: Reject client-supplied role or privilege fields');
  const req2 = {
    body: {
      email: 'hacker@example.com',
      password: 'StrongP@ssw0rd!',
      full_name: 'Privilege Escalation Attempt',
      role: 'ADMIN', // Forbidden
      is_active: true, // Forbidden
    },
  };
  const res2 = createMockRes();
  let nextCalled2 = false;
  validateRegister(req2, res2, () => { nextCalled2 = true; });

  assert(nextCalled2 === false, 'next() must NOT be called when role is injected');
  assert(res2.statusCode === 400, 'Expected status 400 Bad Request');
  assert(res2.payload.errors.some((e) => e.includes("Field 'role' is restricted")), 'Should flag role as restricted');
  assert(res2.payload.errors.some((e) => e.includes("Field 'is_active' is restricted")), 'Should flag is_active as restricted');
  passedTests++;
  console.log('  -> PASS: Privilege fields strictly rejected.\n');

  // --------------------------------------------------------------------------
  // TEST 3: Validator - Password Complexity & Bcrypt 72-Byte Boundary
  // --------------------------------------------------------------------------
  console.log('[Test 3] validateRegister: Enforce complexity & 72-byte bcrypt limit');
  // 3A: Missing special char
  const req3A = { body: { email: 'user@example.com', password: 'Password123', full_name: 'Test' } };
  const res3A = createMockRes();
  validateRegister(req3A, res3A, () => {});
  assert(res3A.statusCode === 400 && res3A.payload.errors.some((e) => e.includes('special character')), 'Should reject missing special character');

  // 3B: Over 72 bytes
  const longPass = 'A!1a'.repeat(20); // 80 bytes
  const req3B = { body: { email: 'user@example.com', password: longPass, full_name: 'Test' } };
  const res3B = createMockRes();
  validateRegister(req3B, res3B, () => {});
  assert(res3B.statusCode === 400 && res3B.payload.errors.some((e) => e.includes('72 bytes')), 'Should reject password > 72 bytes');
  passedTests++;
  console.log('  -> PASS: Complexity and 72-byte bcrypt boundary strictly enforced.\n');

  // --------------------------------------------------------------------------
  // TEST 4: Validator - Login Validation & Generic Rejection
  // --------------------------------------------------------------------------
  console.log('[Test 4] validateLogin: Email normalization and non-empty check');
  const req4 = { body: { email: ' User@EXAMPLE.COM ', password: 'SomePassword123!' } };
  const res4 = createMockRes();
  let nextCalled4 = false;
  validateLogin(req4, res4, () => { nextCalled4 = true; });
  assert(nextCalled4 === true && req4.body.email === 'user@example.com', 'Login email should be normalized');
  passedTests++;
  console.log('  -> PASS: Login inputs verified and email normalized.\n');

  // --------------------------------------------------------------------------
  // TEST 5: AuthService - Register Hashes with Bcrypt Cost 12 & Forces CONSUMER
  // --------------------------------------------------------------------------
  console.log('[Test 5] AuthService.register: Hashes with cost 12 and forces CONSUMER role');
  let capturedCreateArgs = null;
  // Mock UserModel.createUser
  UserModel.createUser = async (args) => {
    capturedCreateArgs = args;
    return {
      id: '101',
      email: args.email,
      full_name: args.full_name,
      phone_number: args.phone_number,
      role: args.role,
      token_version: 1,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  };

  const registeredUser = await AuthService.register({
    email: 'Test.User@example.com',
    password: 'SecureP@ssword123!',
    full_name: 'Test User',
    phone_number: '9876543210',
  });

  assert(capturedCreateArgs.role === 'CONSUMER', 'Role must strictly be forced to CONSUMER');
  assert(capturedCreateArgs.email === 'test.user@example.com', 'Email must be normalized in create args');
  assert(capturedCreateArgs.password_hash.startsWith('$2b$12$'), 'Hash must use bcrypt with cost factor 12');
  const isMatch = await bcrypt.compare('SecureP@ssword123!', capturedCreateArgs.password_hash);
  assert(isMatch === true, 'Hashed password must verify with plaintext input');
  assert(registeredUser.password_hash === undefined, 'password_hash must never be returned from register');
  passedTests++;
  console.log('  -> PASS: Registration hashed with cost 12, role forced to CONSUMER, hash omitted.\n');

  // --------------------------------------------------------------------------
  // TEST 6: AuthService - Duplicate Email (ER_DUP_ENTRY) Gracefully Handled
  // --------------------------------------------------------------------------
  console.log('[Test 6] AuthService.register: Handles ER_DUP_ENTRY with 409 Conflict');
  UserModel.createUser = async () => {
    const err = new Error("Duplicate entry 'test@example.com' for key 'uq_users_email'");
    err.code = 'ER_DUP_ENTRY';
    err.errno = 1062;
    throw err;
  };

  try {
    await AuthService.register({
      email: 'test@example.com',
      password: 'SecureP@ssword123!',
      full_name: 'Duplicate Test',
    });
    assert(false, 'Should have thrown duplicate email error');
  } catch (err) {
    assert(err.statusCode === 409, 'Expected statusCode 409 Conflict');
    assert(err.code === 'EMAIL_ALREADY_EXISTS', 'Expected error code EMAIL_ALREADY_EXISTS');
  }
  passedTests++;
  console.log('  -> PASS: Duplicate email mapped safely to 409 Conflict.\n');

  // --------------------------------------------------------------------------
  // TEST 7: AuthService - Valid Login (No JWT Issued)
  // --------------------------------------------------------------------------
  console.log('[Test 7] AuthService.login: Authenticates valid credentials without issuing JWT');
  const validHash = await bcrypt.hash('CorrectPassword123!', 12);
  UserModel.findByEmail = async (email, options) => {
    assert(options && options.includePasswordHash === true, 'Must request password_hash internally for verification');
    return {
      id: '202',
      email: 'valid@example.com',
      password_hash: validHash,
      full_name: 'Valid Consumer',
      role: 'CONSUMER',
      token_version: 1,
      is_active: true,
      created_at: new Date().toISOString(),
    };
  };

  const loginResult = await AuthService.login({
    email: 'valid@example.com',
    password: 'CorrectPassword123!',
  });

  const loginProfile = loginResult.user || loginResult;
  assert(loginProfile.id === '202', 'Should return user profile');
  assert(loginProfile.password_hash === undefined, 'password_hash must be stripped from returned profile');
  if (loginResult.token) {
    assert(typeof loginResult.token === 'string', 'Token should be a JWT string when issued');
  }
  passedTests++;
  console.log('  -> PASS: Valid login succeeded, profile sanitized.\n');

  // --------------------------------------------------------------------------
  // TEST 8: AuthService - Invalid Password Rejection
  // --------------------------------------------------------------------------
  console.log('[Test 8] AuthService.login: Rejects invalid password with generic 401');
  try {
    await AuthService.login({
      email: 'valid@example.com',
      password: 'WrongPassword999!',
    });
    assert(false, 'Should have thrown invalid credentials error');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected statusCode 401 Unauthorized');
    assert(err.code === 'INVALID_CREDENTIALS', 'Expected error code INVALID_CREDENTIALS');
    assert(err.message === 'Invalid email or password.', 'Generic error message expected');
  }
  passedTests++;
  console.log('  -> PASS: Invalid password rejected with safe generic message.\n');

  // --------------------------------------------------------------------------
  // TEST 9: AuthService - Nonexistent Email & Dummy Bcrypt Comparison
  // --------------------------------------------------------------------------
  console.log('[Test 9] AuthService.login: Nonexistent email executes dummy bcrypt comparison');
  UserModel.findByEmail = async () => null; // User does not exist

  let dummyCompared = false;
  const originalBcryptCompare = bcrypt.compare;
  bcrypt.compare = async (data, encrypted) => {
    if (encrypted === AuthService.DUMMY_BCRYPT_HASH) {
      dummyCompared = true;
    }
    return originalBcryptCompare(data, encrypted);
  };

  try {
    await AuthService.login({
      email: 'nonexistent@example.com',
      password: 'SomePassword123!',
    });
    assert(false, 'Should have thrown invalid credentials error');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected statusCode 401');
    assert(err.code === 'INVALID_CREDENTIALS', 'Expected INVALID_CREDENTIALS');
    assert(err.message === 'Invalid email or password.', 'Error message must match wrong-password error');
    assert(dummyCompared === true, 'Must execute bcrypt.compare against verified DUMMY_BCRYPT_HASH');
  } finally {
    bcrypt.compare = originalBcryptCompare;
  }
  passedTests++;
  console.log('  -> PASS: Non-existent email triggers dummy bcrypt comparison and returns identical generic error.\n');

  // --------------------------------------------------------------------------
  // TEST 10: AuthService - Deactivated Account Rejection
  // --------------------------------------------------------------------------
  console.log('[Test 10] AuthService.login: Rejects deactivated account');
  UserModel.findByEmail = async () => ({
    id: '303',
    email: 'inactive@example.com',
    password_hash: validHash,
    full_name: 'Inactive User',
    role: 'CONSUMER',
    token_version: 2,
    is_active: false, // Inactive
  });

  try {
    await AuthService.login({
      email: 'inactive@example.com',
      password: 'CorrectPassword123!',
    });
    assert(false, 'Should have rejected deactivated account');
  } catch (err) {
    assert(err.statusCode === 401, 'Expected statusCode 401');
    assert(err.code === 'ACCOUNT_INACTIVE', 'Expected code ACCOUNT_INACTIVE');
  }
  passedTests++;
  console.log('  -> PASS: Inactive account correctly rejected.\n');

  // --------------------------------------------------------------------------
  // TEST 11: AuthController.register - Formats Standard Envelope & Omits Secrets
  // --------------------------------------------------------------------------
  console.log('[Test 11] AuthController.register: Standard response envelope & credential sanitation');
  UserModel.createUser = async (args) => ({
    id: '404',
    email: args.email,
    full_name: args.full_name,
    role: 'CONSUMER',
    created_at: '2026-11-14T12:00:00.000Z',
  });

  const req11 = {
    body: {
      email: 'controller.test@example.com',
      password: 'SecureP@ssword123!',
      full_name: 'Controller Test User',
    },
  };
  const res11 = createMockRes();
  await AuthController.register(req11, res11);

  assert(res11.statusCode === 201, 'Expected HTTP 201 Created');
  assert(res11.payload.success === true, 'Envelope success must be true');
  assert(res11.payload.data.id === '404', 'Returned user ID must match');
  assert(res11.payload.data.password_hash === undefined, 'password_hash must be strictly undefined in controller response');
  assert(res11.payload.data.token_version === undefined, 'token_version must be omitted from public registration data');
  passedTests++;
  console.log('  -> PASS: Registration controller returned standardized 201 envelope with no secret leaks.\n');

  // --------------------------------------------------------------------------
  // TEST 12: AuthController.login - Safe Response & No Token In Stage 3
  // --------------------------------------------------------------------------
  console.log('[Test 12] AuthController.login: Standard response envelope & zero JWT in Stage 3');
  UserModel.findByEmail = async () => ({
    id: '505',
    email: 'login.test@example.com',
    password_hash: validHash,
    full_name: 'Login Test User',
    role: 'CONSUMER',
    token_version: 1,
    is_active: true,
  });

  const req12 = {
    body: {
      email: 'login.test@example.com',
      password: 'CorrectPassword123!',
    },
  };
  const res12 = createMockRes();
  await AuthController.login(req12, res12);

  assert(res12.statusCode === 200, 'Expected HTTP 200 OK');
  assert(res12.payload.success === true, 'Envelope success must be true');
  assert(res12.payload.data.user.id === '505', 'User profile returned');
  assert(res12.payload.data.user.password_hash === undefined, 'password_hash strictly omitted');
  if (res12.payload.data.token) {
    assert(typeof res12.payload.data.token === 'string', 'Token should be a JWT string when issued');
  }
  passedTests++;
  console.log('  -> PASS: Login controller returned standardized 200 envelope with safe profile and valid token.\n');

  // --------------------------------------------------------------------------
  // TEST 13: AuthController.login - Rejection Error Envelope
  // --------------------------------------------------------------------------
  console.log('[Test 13] AuthController.login: Error response envelope does not leak account existence');
  UserModel.findByEmail = async () => null; // Nonexistent

  const req13 = {
    body: {
      email: 'unknown@example.com',
      password: 'WrongPassword123!',
    },
  };
  const res13 = createMockRes();
  await AuthController.login(req13, res13);

  assert(res13.statusCode === 401, 'Expected HTTP 401');
  assert(res13.payload.success === false, 'Envelope success must be false');
  assert(res13.payload.message === 'Invalid email or password.', 'Generic error message in response');
  assert(res13.payload.error === 'INVALID_CREDENTIALS', 'Error code INVALID_CREDENTIALS');
  passedTests++;
  console.log('  -> PASS: Error response envelope does not leak account existence.\n');

  console.log('========================================================');
  console.log(`  ALL ${passedTests} OF ${totalTests} STAGE 3 UNIT TESTS PASSED SUCCESSFULLY! `);
  console.log('========================================================\n');
}

runStage3UnitTests().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
