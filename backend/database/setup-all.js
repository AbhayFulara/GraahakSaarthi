const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const initializeDatabase = require('./init-db');
const migratePhase0Auth = require('./migrate-phase0-auth');
const migratePhase4A = require('./migrate-phase4');
const migratePhase6Loss = require('./migrate-phase6-loss-calculator');
const migratePhase1LegalRoutes = require('./migrate-phase1-legal-routes');
const migratePhase2JourneyEscalation = require('./migrate-phase2-journey-escalation');
const migratePhase3DashboardSimulator = require('./migrate-phase3-dashboard-simulator');
const { migratePhase4PreparationFraud } = require('./migrate-phase4-preparation-fraud');
const migratePhase5FrontendCompat = require('./migrate-phase5-frontend-compat');
const migratePhase7FullIntelligence = require('./migrate-phase7-full-intelligence');

async function runAllMigrations() {
  console.log('========================================================');
  console.log('   GraahakSaarthi - Complete MySQL Database Setup       ');
  console.log('========================================================\n');

  const initRes = await initializeDatabase();
  if (!initRes.success) throw initRes.error || new Error('init-db failed');

  const steps = [
    ['Phase 0 (Auth & Ownership)', migratePhase0Auth],
    ['Phase 4A (Document Classification)', migratePhase4A],
    ['Phase 6 (Loss Calculator)', migratePhase6Loss],
    ['Phase 1 (Legal Rules & Routes)', migratePhase1LegalRoutes],
    ['Phase 2 (Journey & Escalation)', migratePhase2JourneyEscalation],
    ['Phase 3 (Dashboard & Simulator)', migratePhase3DashboardSimulator],
    ['Phase 4 (Preparation & Fraud Triage)', migratePhase4PreparationFraud],
    ['Phase 5 (Frontend Compat & Tasks)', migratePhase5FrontendCompat],
    ['Phase 7 (Sessions, AI Runs, Action Plans & Registry)', migratePhase7FullIntelligence],
  ];

  for (const [label, fn] of steps) {
    console.log(`\n>>> Running ${label}...`);
    const res = await fn();
    if (res && res.success === false) {
      throw res.error || new Error(`${label} failed`);
    }
  }

  console.log('\nALL DATABASE MIGRATIONS COMPLETED SUCCESSFULLY.');
}

if (require.main === module) {
  runAllMigrations().catch((err) => {
    console.error('\n[Setup Failed]:', err.message);
    process.exit(1);
  });
}

module.exports = runAllMigrations;
