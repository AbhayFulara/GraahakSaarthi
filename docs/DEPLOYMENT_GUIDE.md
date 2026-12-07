# GraahakSaarthi — Production Deployment Guide (`DEPLOYMENT_GUIDE.md`)

## 1. Environment Hardening Checklist
1. **Generate Strong Cryptographic Secrets** (`>= 32` random hex bytes):
   - Set distinct `JWT_SECRET` in `backend/.env`.
   - Set `NODE_ENV=production` so `HttpOnly` refresh cookies enforce `Secure: true` over HTTPS.
2. **Least-Privilege MySQL User**:
   Instead of `root`, grant privileges only on `graahak_ai` to `graahak_user`:
   ```sql
   CREATE USER 'graahak_user'@'%' IDENTIFIED BY '<strong_password>';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON graahak_ai.* TO 'graahak_user'@'%';
   FLUSH PRIVILEGES;
   ```
3. **CORS & Reverse Proxy**:
   - Set `CORS_ORIGIN=https://your-domain.example` in `backend/.env`.
   - If behind Nginx / Cloud Load Balancer terminating TLS, set `TRUST_PROXY=1`.
4. **Internal AI Service Isolation**:
   - Bind FastAPI to `127.0.0.1:8000` (or private VPC subnet) so browsers only reach React/Nginx + Express `:5000`, never `:8000` directly.
5. **Production Build Serving**:
   - Build static frontend assets via `npm.cmd run build` (outputs `GRAAHAKSAARTHI/dist/`).
   - Serve `dist/` behind Nginx / CDN with `/api` proxied to Express `:5000`.
6. **Optional Gemini AI Activation**:
   - Set `GEMINI_API_KEY=<valid_key>` and `GEMINI_MODEL=gemini-2.5-flash` in `ai-service/.env` and restart the FastAPI process.
