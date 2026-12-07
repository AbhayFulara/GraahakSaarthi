# GraahakSaarthi — Security & Privacy Controls (`SECURITY.md`)

## 1. Authentication & Session Security
- **Password Hashing**: `bcrypt` cost factor `12` with timing-safe dummy hash comparison on unknown emails (`AuthService.DUMMY_BCRYPT_HASH`).
- **Access Tokens**: HS256-pinned JWTs verified with explicit issuer (`graahak-saarthi-backend`), audience (`graahak-saarthi-client`), and `token_version` revocation checks (`AuthMiddleware`).
- **Refresh Token Rotation**: Cryptographically random 48-byte tokens stored SHA-256 hashed in `refresh_sessions`, issued in `HttpOnly`, `SameSite=Lax` cookies (`/api/auth`). Replaying a revoked refresh token automatically invalidates all active sessions for that user.
- **Rate Limiting**: Dedicated Express rate limiter (`authLimiter`) on `/api/auth/register` and `/api/auth/login`.

## 2. Authorization & Data Isolation
- **Strict Per-User Ownership**: Every case, document, loss snapshot, timeline event, task, action plan, contradiction, simulation, and preparation package verifies `user_id === req.user.id` in SQL (`CaseModel.findByIdAndUserId` / `authorizeCaseOwnership`). Cross-tenant IDOR access attempts return `403`/`404` (verified in Scenario G).
- **Fraud Triage Credential Rejection**: `fraudTriageValidator.js` actively rejects payloads containing OTPs, PINs, CVVs, passwords, or raw 16-digit card numbers (`Security Violation: Sensitive authentication credentials...`).

## 3. File Upload, Transport & AI Guardrails
- **Private Evidence Storage**: Files are uploaded into `backend/uploads/` with randomized `evidence-<timestamp>-<rand>.<ext>` filenames and streamed exclusively via authenticated `GET /api/cases/:id/documents/:docId/file` (no unauthenticated public static directory).
- **Magic-Byte Validation**: `documentValidator.js` verifies binary signatures (`PDF`, `PNG`, `JPEG`, `WEBP`) alongside Multer MIME checks and size limits (`10 MB`).
- **HTTP Hardening**: `helmet`, explicit origin allow-list CORS (`credentials: true`), parameterized SQL queries via `mysql2/promise` everywhere.
- **Prompt Injection & Secret Isolation**: Gemini API keys and MySQL credentials never leave backend/AI `.env` files. Uploaded OCR text and narratives are explicitly labeled as untrusted user input in LLM prompts.
- **User Rights**: Explicit consent logging (`user_consents`), JSON export (`GET /api/auth/export`), password change with full session revocation, and transactional account deletion (`DELETE /api/auth/account`).
