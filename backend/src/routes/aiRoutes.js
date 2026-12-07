const express = require('express');
const router = express.Router();
const AiController = require('../controllers/aiController');
const { optionalAuthenticateToken } = require('../middleware/authMiddleware');

// GET /api/ai/health - AI service connectivity & mode check
router.get('/health', AiController.health);

// POST /api/ai/rights-assistant - Consumer Rights Q&A powered by CPA 2019 Hybrid RAG
router.post('/rights-assistant', optionalAuthenticateToken, AiController.rightsAssistant);

// POST /api/ai/conversation-analyze - WhatsApp / Email / Support chat analysis
router.post('/conversation-analyze', optionalAuthenticateToken, AiController.analyzeConversation);

// POST /api/ai/dark-pattern-analyze - CCPA Dark Patterns screening
router.post('/dark-pattern-analyze', optionalAuthenticateToken, AiController.analyzeDarkPattern);

// POST /api/ai/transcribe - Voice narrative structuring / transcription
router.post('/transcribe', optionalAuthenticateToken, AiController.transcribeVoice);

module.exports = router;
