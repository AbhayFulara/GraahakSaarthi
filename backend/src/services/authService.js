const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const jwtConfig = require('../config/jwt');

const BCRYPT_SALT_ROUNDS = 12;

// Verified, valid 60-character bcrypt hash (cost 12) for timing-safe non-existent account comparison
const DUMMY_BCRYPT_HASH = '$2b$12$lW0jJEMpBYAnkFQMOqZlCOmHpF.AMXMBKR252V0o1CLMbXMgroVca';

/**
 * Service Layer for User Authentication, Registration, and JWT Issuance.
 * Handles credential hashing, constant-response timing defense, and cryptographic token issuance.
 */
class AuthService {
  /**
   * Register a new consumer user account.
   *
   * @param {object} params
   * @param {string} params.email
   * @param {string} params.password
   * @param {string} params.full_name
   * @param {string|null} [params.phone_number=null]
   * @returns {Promise<object>} Created safe user profile (without password_hash)
   */
  static async register({ email, password, full_name, phone_number = null }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();

    // 1. Hash password with bcrypt cost 12
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    // 2. Persist user strictly with role 'CONSUMER'
    try {
      const createdUser = await UserModel.createUser({
        email: normalizedEmail,
        password_hash: passwordHash,
        full_name: String(full_name || '').trim(),
        phone_number: phone_number ? String(phone_number).trim() : null,
        role: 'CONSUMER', // Enforce CONSUMER role strictly regardless of client input
      });

      return createdUser;
    } catch (dbError) {
      // 3. Handle MySQL duplicate-key violations gracefully
      if (dbError.code === 'ER_DUP_ENTRY' || dbError.errno === 1062) {
        const error = new Error('An account with this email already exists.');
        error.statusCode = 409;
        error.code = 'EMAIL_ALREADY_EXISTS';
        throw error;
      }
      throw dbError;
    }
  }

  /**
   * Authenticate user credentials safely.
   * Employs constant-response timing defense via dummy bcrypt hash comparison.
   * Does NOT issue JWT tokens in this stage.
   *
   * @param {object} params
   * @param {string} params.email
   * @param {string} params.password
   * @returns {Promise<object>} Safe authenticated user profile
   */
  static async login({ email, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();

    // 1. Retrieve internal user record including password_hash
    const userRecord = await UserModel.findByEmail(normalizedEmail, {
      includePasswordHash: true,
    });

    // 2. Perform bcrypt comparison against real hash or verified dummy hash
    const hashToCompare = userRecord ? userRecord.password_hash : DUMMY_BCRYPT_HASH;
    const isPasswordMatch = await bcrypt.compare(password, hashToCompare);

    // 3. Reject with generic error if user does not exist or password does not match
    if (!userRecord || !isPasswordMatch) {
      const error = new Error('Invalid email or password.');
      error.statusCode = 401;
      error.code = 'INVALID_CREDENTIALS';
      throw error;
    }

    // 4. Verify account active status
    if (!userRecord.is_active) {
      const error = new Error('Account is deactivated. Please contact support.');
      error.statusCode = 401;
      error.code = 'ACCOUNT_INACTIVE';
      throw error;
    }

    // 5. Sanitize profile (exclude password_hash strictly)
    const safeUser = { ...userRecord };
    delete safeUser.password_hash;

    // 6. Issue cryptographically pinned JWT token (HS256 only)
    const tokenPayload = {
      sub: String(userRecord.id),
      email: userRecord.email,
      role: userRecord.role,
      token_version: Number(userRecord.token_version),
    };

    const token = jwt.sign(
      tokenPayload,
      jwtConfig.getJwtSecret(),
      jwtConfig.signOptions
    );

    return {
      user: safeUser,
      token,
    };
  }
}

AuthService.BCRYPT_SALT_ROUNDS = BCRYPT_SALT_ROUNDS;
AuthService.DUMMY_BCRYPT_HASH = DUMMY_BCRYPT_HASH;

module.exports = AuthService;
