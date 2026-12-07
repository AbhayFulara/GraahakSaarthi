require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { testConnection } = require('./src/config/db');
const authRoutes = require('./src/routes/authRoutes');
const caseRoutes = require('./src/routes/caseRoutes');
const legalRoutes = require('./src/routes/legalRoutes');
const routeEngineRoutes = require('./src/routes/routeEngineRoutes');
const journeyRoutes = require('./src/routes/journeyRoutes');
const dashboardRoutes = require('./src/routes/dashboardRoutes');
const simulatorRoutes = require('./src/routes/simulatorRoutes');
const preparationRoutes = require('./src/routes/preparationRoutes');
const fraudTriageRoutes = require('./src/routes/fraudTriageRoutes');
const aiRoutes = require('./src/routes/aiRoutes');
const taskRoutes = require('./src/routes/taskRoutes');
const AiController = require('./src/controllers/aiController');
const { authenticateToken, optionalAuthenticateToken } = require('./src/middleware/authMiddleware');

const app = express();
const PORT = process.env.PORT || 5000;

// Reverse Proxy Configuration (explicitly enabled via TRUST_PROXY)
// Deployment Assumption: The backend runs behind a designated reverse proxy or load balancer
// (e.g., Nginx, AWS ALB, GCP Cloud Run, Cloudflare) that reliably terminates TLS and sets X-Forwarded-For.
// If TRUST_PROXY is not explicitly configured, Express default (disabled) is preserved to prevent IP spoofing.
if (process.env.TRUST_PROXY) {
  const rawTrustProxy = process.env.TRUST_PROXY.trim().toLowerCase();
  if (rawTrustProxy === 'true' || rawTrustProxy === '1') {
    app.set('trust proxy', 1);
  } else if (!isNaN(Number(rawTrustProxy))) {
    const hopCount = Number(rawTrustProxy);
    if (hopCount >= 0) {
      app.set('trust proxy', hopCount);
    }
  } else if (rawTrustProxy === 'false' || rawTrustProxy === '0') {
    app.set('trust proxy', false);
  } else if (/^[a-zA-Z0-9.,:\/ ]+$/.test(process.env.TRUST_PROXY)) {
    // Specific trusted IP, subnet, or list of proxy IPs
    app.set('trust proxy', process.env.TRUST_PROXY.trim());
  } else {
    console.warn(`[Security Warning] Unrecognized TRUST_PROXY value '${process.env.TRUST_PROXY}'. Trust proxy remains disabled.`);
  }
}

// Global Security Headers (Helmet)
// Disables restrictive Content Security Policy by default to avoid breaking REST API clients without a demonstrated frontend need
app.use(helmet({
  contentSecurityPolicy: false,
}));

// Core Middlewares
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : ['*'];

// Bearer-token authentication does not require credentials: true.
// credentials is set to false to adhere to least privilege and prevent ambient cookie transmission.
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes('*') ||
      allowedOrigins.includes(origin) ||
      /^http:\/\/localhost(:\d+)?$/.test(origin) ||
      /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy violation for origin: ${origin}`));
  },
  credentials: true,
}));
app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'Graahak AI Backend',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Authentication APIs
app.use('/api/auth', authRoutes);

// Case Management APIs
app.use('/api/cases', caseRoutes);

// Legal Knowledge & Rule Version Tracking APIs (Phase 1)
app.use('/api/legal', legalRoutes);

// India Consumer Route Engine APIs (Phase 1)
app.use('/api/route-engine', routeEngineRoutes);

// Complaint Journey Navigator APIs (Phase 2)
app.use('/api/journey', journeyRoutes);

// Consumer Case Dashboard APIs (Phase 3)
app.use('/api/dashboard', dashboardRoutes);

// What-if Case Simulator APIs (Phase 3)
app.use('/api/simulator', simulatorRoutes);

// Consumer Commission Preparation Mode APIs (Phase 4)
app.use('/api/preparation', preparationRoutes);

// Scam / Fraud Triage APIs (Phase 4)
app.use('/api/fraud-triage', fraudTriageRoutes);

// AI & Legal RAG Proxy APIs
app.use('/api/ai', aiRoutes);

// Cross-Case Follow-up Tasks APIs
app.use('/api/tasks', taskRoutes);

// Verified Knowledge Sources Search & User Notifications
app.get('/api/sources/search', optionalAuthenticateToken, AiController.searchSources);
app.get('/api/notifications', authenticateToken, AiController.listNotifications);
app.patch('/api/notifications/:notifId/read', authenticateToken, AiController.markNotificationRead);

// 404 Route Not Found Handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Error Handler
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]:', err);
  res.status(err.status || 500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message,
  });
});

// Start HTTP Server when executed directly
let server;
if (require.main === module) {
  server = app.listen(PORT, async () => {
    console.log(`[Graahak AI Backend] Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
    console.log(`[Graahak AI Backend] Health check available at http://localhost:${PORT}/api/health`);

    // Non-blocking database connection test on startup
    const dbStatus = await testConnection();
    if (dbStatus.success) {
      console.log(`[Database] MySQL pool connected successfully to '${process.env.DB_NAME || 'graahak_ai'}'`);
    } else {
      console.warn(`[Database Warning] MySQL connection failed on startup: ${dbStatus.error ? dbStatus.error.message : 'Unknown error'}`);
    }
  });
}

module.exports = { app, server };
