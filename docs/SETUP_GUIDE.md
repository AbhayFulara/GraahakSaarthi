# GraahakSaarthi — Complete Local Setup Guide (`SETUP_GUIDE.md`)

## Prerequisites
- **Node.js**: v20+ (verified on v24.18.0)
- **Python**: 3.11+ (verified on 3.13)
- **MySQL**: 8.0+ running on `localhost:3306`

---

## Step 1: Environment Configuration
1. **Frontend Root**: Copy `.env.example` → `.env` (`VITE_API_BASE_URL=http://localhost:5000/api`)
2. **Express Backend**: Copy `backend/.env.example` → `backend/.env`, set your MySQL user/password and a 32+ char `JWT_SECRET`.
3. **Python AI Service**: Copy `ai-service/.env.example` → `ai-service/.env` (optional `GEMINI_API_KEY`; works offline in `LOCAL_HYBRID_RAG` + RapidOCR without it).

## Step 2: Install Dependencies
```powershell
npm.cmd install
cd backend; npm.cmd install; cd ..
pip install -r ai-service/requirements.txt
```

## Step 3: Initialize & Verify MySQL (`graahak_ai`)
```powershell
npm.cmd run backend:setup
cd backend; npm.cmd run test:db; cd ..
```
This creates `graahak_ai` and all **27 tables**, seeds the 10 verified `rag_sources`, and confirms MySQL connectivity.

## Step 4: Start All 3 Services
Run `.\start-all.ps1` or open 3 terminals inside `GRAAHAKSAARTHI/`:
```powershell
npm.cmd run ai       # Terminal 1 -> http://localhost:8000/health
npm.cmd run backend  # Terminal 2 -> http://localhost:5000/api/health
npm.cmd run dev      # Terminal 3 -> http://localhost:5173
```

## Step 5: Verify Build & Tests
```powershell
npm.cmd run build
npm.cmd run backend:test
```
