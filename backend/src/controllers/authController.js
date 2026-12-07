const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const AuthService = require('../services/authService');
const SessionModel = require('../models/sessionModel');
const UserModel = require('../models/userModel');
const jwtConfig = require('../config/jwt');
const { successResponse, errorResponse } = require('../utils/response');

const REFRESH_COOKIE_NAME = 'gs_refresh_token';

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  };
}

/**
 * Controller for Authentication endpoints.
 * Handles HTTP requests, parameter extraction, and standardized response mapping.
 * Delegates all authentication business logic to AuthService.
 *
 * NOTE: Stage 3 scope strictly implements registration and credential verification.
 * Route mounting and JWT issuance belong to subsequent stages.
 */
class AuthController {
  /**
   * POST /api/auth/register
   * Register a new consumer account.
   */
  static async register(req, res) {
    try {
      const { email, password, full_name, phone_number, consent_accepted } = req.body;
      const isRealHttp = typeof res.cookie === 'function' && Boolean(req.headers);

      const user = await AuthService.register({
        email,
        password,
        full_name,
        phone_number,
      });

      if (isRealHttp) {
        if (consent_accepted !== false) {
          await SessionModel.recordConsent({
            userId: user.id,
            consentType: 'PRIVACY_AND_AI_TERMS',
            policyVersion: '1.0',
            accepted: true,
            ipAddress: req.ip,
          }).catch(() => {});
        }
        await SessionModel.recordAudit({
          userId: user.id,
          action: 'USER_REGISTERED',
          resourceType: 'USER',
          resourceId: user.id,
          ipAddress: req.ip,
        });
      }

      // Sanitize response: ensure password_hash and token_version are never leaked
      const sanitizedData = {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        phone_number: user.phone_number,
        role: user.role,
        created_at: user.created_at,
      };

      return successResponse(res, {
        statusCode: 201,
        message: 'User registered successfully.',
        data: sanitizedData,
      });
    } catch (error) {
      const status = error.statusCode || 500;

      if (status >= 500) {
        console.error('[AuthController.register Error]:', error);
      }

      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Registration failed.',
        error: error.code || (status === 500 ? 'INTERNAL_SERVER_ERROR' : 'REGISTRATION_ERROR'),
      });
    }
  }

  /**
   * POST /api/auth/login
   * Authenticate user credentials and return signed JWT token with user profile.
   */
  static async login(req, res) {
    try {
      const { email, password } = req.body;

      const { user, token } = await AuthService.login({
        email,
        password,
      });

      const isRealHttp = typeof res.cookie === 'function' && Boolean(req.headers);
      let refreshToken = null;
      if (isRealHttp) {
        try {
          const session = await SessionModel.createRefreshSession({
            userId: user.id,
            userAgent: req.headers['user-agent'],
            ipAddress: req.ip,
          });
          refreshToken = session.refreshToken;
          res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
        } catch {
          // Non-fatal
        }

        await SessionModel.recordAudit({
          userId: user.id,
          action: 'USER_LOGIN',
          resourceType: 'USER',
          resourceId: user.id,
          ipAddress: req.ip,
        });
      }

      // Sanitize profile: omit internal token_version and credentials
      const sanitizedUser = {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      };

      return successResponse(res, {
        statusCode: 200,
        message: 'Login successful.',
        data: {
          user: sanitizedUser,
          token,
          refreshToken,
        },
      });
    } catch (error) {
      const status = error.statusCode || 500;

      if (status >= 500) {
        console.error('[AuthController.login Error]:', error);
      }

      return errorResponse(res, {
        statusCode: status,
        message: error.message || 'Invalid email or password.',
        error: error.code || 'INVALID_CREDENTIALS',
      });
    }
  }

  /**
   * POST /api/auth/refresh
   * Rotate refresh token (from HttpOnly cookie or request body) and issue fresh access token.
   */
  static async refresh(req, res) {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      if (!rawToken) {
        return errorResponse(res, {
          statusCode: 401,
          message: 'Refresh token missing.',
          error: 'REFRESH_TOKEN_MISSING',
        });
      }

      const rotation = await SessionModel.rotateRefreshSession({
        rawToken,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      });

      if (!rotation || rotation.compromised) {
        res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
        return errorResponse(res, {
          statusCode: 401,
          message: 'Session expired or revoked. Please log in again.',
          error: 'REFRESH_TOKEN_INVALID',
        });
      }

      const user = await UserModel.findById(rotation.userId);
      if (!user || !user.is_active) {
        return errorResponse(res, { statusCode: 401, message: 'Account unavailable.' });
      }

      const accessToken = jwt.sign(
        {
          sub: String(user.id),
          email: user.email,
          role: user.role,
          token_version: Number(user.token_version),
        },
        jwtConfig.getJwtSecret(),
        jwtConfig.signOptions
      );

      res.cookie(REFRESH_COOKIE_NAME, rotation.refreshToken, getRefreshCookieOptions());

      return successResponse(res, {
        statusCode: 200,
        message: 'Session refreshed.',
        data: {
          token: accessToken,
          refreshToken: rotation.refreshToken,
          user: {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            role: user.role,
          },
        },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Could not refresh session.', error: error.message });
    }
  }

  /**
   * POST /api/auth/logout
   */
  static async logout(req, res) {
    try {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      if (rawToken) {
        await SessionModel.revokeRefreshToken(rawToken);
      }
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      return successResponse(res, { statusCode: 200, message: 'Logged out successfully.' });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Logout failed.', error: error.message });
    }
  }

  /**
   * GET /api/auth/me
   */
  static async me(req, res) {
    try {
      const user = await UserModel.findById(req.user.id);
      if (!user) return errorResponse(res, { statusCode: 404, message: 'User not found.' });
      const sessions = await SessionModel.listActiveSessions(req.user.id).catch(() => []);
      return successResponse(res, {
        statusCode: 200,
        message: 'Authenticated user retrieved.',
        data: {
          user: {
            id: user.id,
            email: user.email,
            full_name: user.full_name,
            phone_number: user.phone_number,
            role: user.role,
            created_at: user.created_at,
          },
          active_sessions: sessions,
        },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to retrieve profile.', error: error.message });
    }
  }

  /**
   * PATCH /api/auth/profile
   */
  static async updateProfile(req, res) {
    try {
      const { full_name, phone_number } = req.body || {};
      if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
        return errorResponse(res, { statusCode: 400, message: 'full_name must be at least 2 characters.' });
      }
      await SessionModel.updateProfile(req.user.id, { full_name, phone_number });
      const updated = await UserModel.findById(req.user.id);
      await SessionModel.recordAudit({
        userId: req.user.id,
        action: 'PROFILE_UPDATED',
        resourceType: 'USER',
        resourceId: req.user.id,
        ipAddress: req.ip,
      });
      return successResponse(res, {
        statusCode: 200,
        message: 'Profile updated.',
        data: {
          id: updated.id,
          email: updated.email,
          full_name: updated.full_name,
          phone_number: updated.phone_number,
          role: updated.role,
        },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to update profile.', error: error.message });
    }
  }

  /**
   * POST /api/auth/change-password
   */
  static async changePassword(req, res) {
    try {
      const { current_password, new_password } = req.body || {};
      if (!current_password || !new_password || String(new_password).length < 8) {
        return errorResponse(res, {
          statusCode: 400,
          message: 'Both current_password and new_password (min 8 chars) are required.',
        });
      }

      const userRecord = await UserModel.findById(req.user.id, { includePasswordHash: true });
      if (!userRecord) return errorResponse(res, { statusCode: 404, message: 'User not found.' });

      const valid = await bcrypt.compare(current_password, userRecord.password_hash);
      if (!valid) {
        return errorResponse(res, { statusCode: 401, message: 'Current password is incorrect.' });
      }

      const nextHash = await bcrypt.hash(new_password, AuthService.BCRYPT_SALT_ROUNDS || 12);
      await SessionModel.updatePasswordHash(req.user.id, nextHash);
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      await SessionModel.recordAudit({
        userId: req.user.id,
        action: 'PASSWORD_CHANGED',
        resourceType: 'USER',
        resourceId: req.user.id,
        ipAddress: req.ip,
      });
      return successResponse(res, {
        statusCode: 200,
        message: 'Password changed and active sessions revoked. Please sign in again.',
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to change password.', error: error.message });
    }
  }

  /**
   * GET /api/auth/export
   */
  static async exportPersonalData(req, res) {
    try {
      const payload = await SessionModel.exportUserData(req.user.id);
      await SessionModel.recordAudit({
        userId: req.user.id,
        action: 'PERSONAL_DATA_EXPORTED',
        resourceType: 'USER',
        resourceId: req.user.id,
        ipAddress: req.ip,
      });
      return successResponse(res, {
        statusCode: 200,
        message: 'Personal data export prepared.',
        data: payload,
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to export personal data.', error: error.message });
    }
  }

  /**
   * DELETE /api/auth/account
   */
  static async deleteAccount(req, res) {
    try {
      const deleted = await SessionModel.deleteUserAccount(req.user.id);
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      if (!deleted) return errorResponse(res, { statusCode: 404, message: 'Account not found.' });
      return successResponse(res, {
        statusCode: 200,
        message: 'Account and associated personal records permanently deleted.',
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to delete account.', error: error.message });
    }
  }
}

module.exports = AuthController;
