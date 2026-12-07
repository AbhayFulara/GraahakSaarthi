# GraahakSaarthi — REST API Documentation (`API_DOCUMENTATION.md`)

**Base URL (Backend Express):** `http://localhost:5000/api`  
**Internal AI Service (FastAPI):** `http://localhost:8000` (Swagger UI: `http://localhost:8000/docs`)  
**Standard Envelope:** `{ "success": boolean, "message": string, "data": any, "errors"?: string[] }`

---

## 1. Authentication & Account Management (`/api/auth`)
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register account (`bcrypt` cost 12) + consent log |
| `POST` | `/api/auth/login` | Public | Issue JWT access token + HttpOnly rotated refresh cookie |
| `POST` | `/api/auth/refresh` | Cookie/Body | Single-use refresh rotation + new access token |
| `POST` | `/api/auth/logout` | Cookie/Body | Revoke refresh session & clear cookie |
| `GET` | `/api/auth/me` | JWT | Current user profile & active sessions |
| `PATCH` | `/api/auth/profile` | JWT | Update full name & phone number |
| `POST` | `/api/auth/change-password` | JWT | Verify current password, update hash, revoke all sessions |
| `GET` | `/api/auth/export` | JWT | Export complete personal data JSON |
| `DELETE` | `/api/auth/account` | JWT | Permanently delete user account & owned data |

## 2. Cases, Documents, Evidence, Timeline & Loss (`/api/cases`)
- `POST /api/cases`, `GET /api/cases`, `GET /api/cases/:id`, `PATCH /api/cases/:id`, `DELETE /api/cases/:id`
- `POST /api/cases/:id/documents`, `GET /api/cases/:id/documents`, `GET /api/cases/:id/documents/:docId/file`, `PATCH /api/cases/:id/documents/:docId`, `DELETE /api/cases/:id/documents/:docId`
- `POST /api/cases/:id/documents/:docId/analyze` — PyMuPDF / RapidOCR / Gemini Vision inspection
- `POST /api/cases/:id/evidence/evaluate`, `GET /api/cases/:id/evidence` — 4-pillar strength assessment
- `GET/POST/PATCH/DELETE /api/cases/:id/timeline/*` — Chronological timeline management
- `POST /api/cases/:id/loss/calculate`, `GET /api/cases/:id/loss`, `GET /api/cases/:id/loss/history`

## 3. Case Intelligence, Contradictions, Action Plan & Exports
- `POST /api/cases/:id/analyze` — Structured AI intelligence + "Why This Finding?" provenance + MySQL run persistence
- `GET /api/cases/:id/findings` — Retrieve saved AI runs & detected contradictions
- `POST /api/cases/:id/contradictions/detect` & `PATCH /api/cases/:id/contradictions/:cId`
- `GET /api/cases/:id/action-plan`, `POST /api/cases/:id/action-plan/generate`, `POST /api/cases/:id/action-plan/convert-task`
- `POST /api/cases/:id/draft/assist`, `GET/POST /api/cases/:id/draft/versions`, `POST /api/cases/:id/draft/export/pdf`, `POST /api/cases/:id/draft/export/docx`
- `GET/POST /api/cases/:id/tasks`, `GET/PATCH/DELETE /api/tasks/:taskId`

## 4. Routing, Simulator, Preparation, Fraud Triage & AI Proxies
- `GET /api/route-engine/catalogue`, `POST /api/route-engine/evaluate`
- `POST /api/journey/evaluate`, `GET /api/cases/:id/journey`, `PATCH /api/journey/:journeyId/progress`
- `GET /api/cases/:id/escalation-timeline`, `POST /api/cases/:id/escalation/recalculate`
- `GET /api/legal/rules`, `GET /api/legal/versions/current`, `GET /api/legal/rules/:ruleId/versions`
- `GET /api/dashboard`, `GET /api/dashboard/cases`, `GET /api/dashboard/activity`, `GET /api/dashboard/summary`
- `POST /api/simulator/evaluate`, `GET /api/cases/:id/simulations`, `GET /api/simulator/:simulationId`
- `POST /api/cases/:id/preparation/generate`, `GET /api/cases/:id/preparation`, `GET /api/preparation/:preparationId`
- `POST /api/fraud-triage`, `GET /api/fraud-triage/:triageId`, `PATCH /api/fraud-triage/:triageId`, `GET /api/cases/:id/fraud-triage`
- `GET /api/ai/health`, `POST /api/ai/rights-assistant`, `POST /api/ai/conversation-analyze`, `POST /api/ai/dark-pattern-analyze`, `POST /api/ai/transcribe`
- `GET /api/sources/search`, `GET /api/notifications`, `PATCH /api/notifications/:notifId/read`
