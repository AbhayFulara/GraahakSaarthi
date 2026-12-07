const express = require('express');
const router = express.Router();
const CaseController = require('../controllers/caseController');
const DocumentController = require('../controllers/documentController');
const EvidenceController = require('../controllers/evidenceController');
const TimelineController = require('../controllers/timelineController');
const LossCalculatorController = require('../controllers/lossCalculatorController');
const JourneyController = require('../controllers/journeyController');
const EscalationTimelineController = require('../controllers/escalationTimelineController');
const SimulatorController = require('../controllers/simulatorController');
const PreparationController = require('../controllers/preparationController');
const FraudTriageController = require('../controllers/fraudTriageController');
const AiController = require('../controllers/aiController');
const TaskController = require('../controllers/taskController');
const { authenticateToken } = require('../middleware/authMiddleware');
const { authorizeCaseOwnership } = require('../middleware/caseOwnershipMiddleware');
const {
  validateCreateCase,
  validateGetCasesQuery,
  validateCaseId,
  validateUpdateCase,
} = require('../validators/caseValidator');
const {
  handleUploadMiddleware,
  validateDocumentUpload,
  validateDocId,
  validateUpdateDocument,
} = require('../validators/documentValidator');
const {
  validateEventId,
  validateCreateEvent,
  validateUpdateEvent,
  validateGetTimelineQuery,
} = require('../validators/timelineValidator');
const {
  validateCalculateLoss,
} = require('../validators/lossValidator');

// --- Global Authentication Guard for All Case Routes ---
// Guarantees no case endpoint is accidentally left public
router.use(authenticateToken);

// --- Case Management Routes (Phase 3) ---
// POST /api/cases - Create a new consumer case
router.post('/', validateCreateCase, CaseController.createCase);

// GET /api/cases - Retrieve paginated and filtered cases for the authenticated user
router.get('/', validateGetCasesQuery, CaseController.getCases);

// GET /api/cases/:id - Retrieve a single case by ID
router.get('/:id', validateCaseId, authorizeCaseOwnership, CaseController.getCaseById);

// PATCH /api/cases/:id - Update an existing case by ID
router.patch('/:id', validateCaseId, authorizeCaseOwnership, validateUpdateCase, CaseController.updateCase);

// DELETE /api/cases/:id - Delete a case and clean up all associated documents
router.delete('/:id', validateCaseId, authorizeCaseOwnership, CaseController.deleteCase);

// --- Document Management Routes (Phase 4B & Phase 7) ---
// POST /api/cases/:id/documents - Upload and attach a document to a case
// authorizeCaseOwnership runs before upload middleware to prevent unauthorized disk writes
router.post(
  '/:id/documents',
  validateCaseId,
  authorizeCaseOwnership,
  handleUploadMiddleware,
  validateDocumentUpload,
  DocumentController.uploadDocument
);

// GET /api/cases/:id/documents - Retrieve all documents attached to a case
router.get(
  '/:id/documents',
  validateCaseId,
  authorizeCaseOwnership,
  DocumentController.getDocuments
);

// GET /api/cases/:id/documents/:docId/file - Stream document binary for inline preview or download
router.get(
  '/:id/documents/:docId/file',
  validateCaseId,
  authorizeCaseOwnership,
  validateDocId,
  DocumentController.getDocumentFile
);

// PATCH /api/cases/:id/documents/:docId - Update document metadata (document_type, description)
router.patch(
  '/:id/documents/:docId',
  validateCaseId,
  authorizeCaseOwnership,
  validateDocId,
  validateUpdateDocument,
  DocumentController.updateDocument
);

// DELETE /api/cases/:id/documents/:docId - Safely delete a case document
router.delete(
  '/:id/documents/:docId',
  validateCaseId,
  authorizeCaseOwnership,
  validateDocId,
  DocumentController.deleteDocument
);

// --- Evidence Evaluation Routes (Phase 4C) ---
// POST /api/cases/:id/evidence/evaluate - Evaluate evidence and persist snapshot
router.post(
  '/:id/evidence/evaluate',
  validateCaseId,
  authorizeCaseOwnership,
  EvidenceController.evaluateEvidence
);

// GET /api/cases/:id/evidence - Retrieve latest evidence evaluation
router.get(
  '/:id/evidence',
  validateCaseId,
  authorizeCaseOwnership,
  EvidenceController.getEvidence
);

// --- Case Timeline Routes (Phase 5) ---
// GET /api/cases/:id/timeline - Retrieve chronologically ordered timeline events
router.get(
  '/:id/timeline',
  validateCaseId,
  authorizeCaseOwnership,
  validateGetTimelineQuery,
  TimelineController.getTimeline
);

// POST /api/cases/:id/timeline - Create a manual timeline event
router.post(
  '/:id/timeline',
  validateCaseId,
  authorizeCaseOwnership,
  validateCreateEvent,
  TimelineController.createEvent
);

// PATCH /api/cases/:id/timeline/:eventId - Update a manual timeline event
router.patch(
  '/:id/timeline/:eventId',
  validateCaseId,
  authorizeCaseOwnership,
  validateEventId,
  validateUpdateEvent,
  TimelineController.updateEvent
);

// DELETE /api/cases/:id/timeline/:eventId - Delete a manual timeline event
router.delete(
  '/:id/timeline/:eventId',
  validateCaseId,
  authorizeCaseOwnership,
  validateEventId,
  TimelineController.deleteEvent
);

// --- Consumer Loss Calculator Routes (Phase 6) ---
// POST /api/cases/:id/loss/calculate - Calculate and persist consumer financial loss snapshot
router.post(
  '/:id/loss/calculate',
  validateCaseId,
  authorizeCaseOwnership,
  validateCalculateLoss,
  LossCalculatorController.calculateLoss
);

// GET /api/cases/:id/loss - Retrieve latest consumer loss calculation or fallback baseline
router.get(
  '/:id/loss',
  validateCaseId,
  authorizeCaseOwnership,
  LossCalculatorController.getLoss
);

// GET /api/cases/:id/loss/history - Retrieve calculation history snapshots
router.get(
  '/:id/loss/history',
  validateCaseId,
  authorizeCaseOwnership,
  LossCalculatorController.getLossHistory
);

// --- Complaint Journey Navigator & Automatic Escalation Timeline (Phase 2) ---
// GET /api/cases/:id/journey - Retrieve complaint journey for a case
router.get(
  '/:id/journey',
  validateCaseId,
  authorizeCaseOwnership,
  JourneyController.getCaseJourney
);

// GET /api/cases/:id/escalation-timeline - Retrieve automatic escalation timeline
router.get(
  '/:id/escalation-timeline',
  validateCaseId,
  authorizeCaseOwnership,
  EscalationTimelineController.getCaseEscalationTimeline
);

// POST /api/cases/:id/escalation/recalculate - Recalculate escalation timeline
router.post(
  '/:id/escalation/recalculate',
  validateCaseId,
  authorizeCaseOwnership,
  EscalationTimelineController.recalculateCaseEscalation
);

// --- What-if Case Simulator (Phase 3) ---
// GET /api/cases/:id/simulations - Retrieve all simulations associated with a case
router.get(
  '/:id/simulations',
  validateCaseId,
  authorizeCaseOwnership,
  SimulatorController.getSimulationsForCase
);

// --- Consumer Commission Preparation Mode (Phase 4) ---
// POST /api/cases/:id/preparation/generate - Generate preparation package
router.post(
  '/:id/preparation/generate',
  validateCaseId,
  authorizeCaseOwnership,
  PreparationController.generatePreparation
);

// GET /api/cases/:id/preparation - Retrieve preparation packages for a case
router.get(
  '/:id/preparation',
  validateCaseId,
  authorizeCaseOwnership,
  PreparationController.getCasePreparations
);

// --- Scam / Fraud Triage Case Links (Phase 4) ---
// GET /api/cases/:id/fraud-triage - Retrieve fraud triage records associated with a case
router.get(
  '/:id/fraud-triage',
  validateCaseId,
  authorizeCaseOwnership,
  FraudTriageController.getCaseTriage
);

// --- AI Case Intelligence, Contradictions, Action Plan & Draft Export ---
router.post('/:id/analyze', validateCaseId, authorizeCaseOwnership, AiController.analyzeCase);
router.get('/:id/findings', validateCaseId, authorizeCaseOwnership, AiController.getFindings);
router.post('/:id/contradictions/detect', validateCaseId, authorizeCaseOwnership, AiController.detectContradictions);
router.patch('/:id/contradictions/:cId', validateCaseId, authorizeCaseOwnership, AiController.updateContradiction);

router.post(
  '/:id/documents/:docId/analyze',
  validateCaseId,
  authorizeCaseOwnership,
  validateDocId,
  AiController.analyzeDocument
);

router.post('/:id/action-plan/generate', validateCaseId, authorizeCaseOwnership, AiController.generateActionPlan);
router.get('/:id/action-plan', validateCaseId, authorizeCaseOwnership, AiController.getActionPlan);
router.post('/:id/action-plan/convert-task', validateCaseId, authorizeCaseOwnership, AiController.convertActionToTask);

router.post('/:id/draft/assist', validateCaseId, authorizeCaseOwnership, AiController.assistDraft);
router.get('/:id/draft/versions', validateCaseId, authorizeCaseOwnership, AiController.listDraftVersions);
router.post('/:id/draft/versions', validateCaseId, authorizeCaseOwnership, AiController.saveDraftVersion);
router.post('/:id/draft/export/pdf', validateCaseId, authorizeCaseOwnership, AiController.exportDraftPdf);
router.post('/:id/draft/export/docx', validateCaseId, authorizeCaseOwnership, AiController.exportDraftDocx);

// --- Case Follow-up Tasks ---
router.get(
  '/:id/tasks',
  validateCaseId,
  authorizeCaseOwnership,
  TaskController.listByCase
);

router.post(
  '/:id/tasks',
  validateCaseId,
  authorizeCaseOwnership,
  TaskController.createForCase
);

module.exports = router;
