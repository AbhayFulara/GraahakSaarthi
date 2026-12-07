require('dotenv').config();
const axios = require('axios');

const AI_SERVICE_BASE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_SERVICE_TIMEOUT = parseInt(process.env.AI_SERVICE_TIMEOUT_MS, 10) || 45000;

const apiClient = axios.create({
  baseURL: AI_SERVICE_BASE_URL,
  timeout: AI_SERVICE_TIMEOUT,
  proxy: false,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

async function checkHealth() {
  try {
    const response = await apiClient.get('/health', { timeout: 5000 });
    return {
      isHealthy: true,
      status: response.status,
      data: response.data,
      message: 'AI microservice is reachable and healthy',
    };
  } catch (error) {
    return {
      isHealthy: false,
      status: error.code || (error.response ? error.response.status : 'UNREACHABLE'),
      message: `AI service unreachable at ${AI_SERVICE_BASE_URL}: ${error.message}`,
    };
  }
}

async function analyzeCase({
  caseId,
  title = '',
  issueCategory = 'GENERAL',
  merchantName = null,
  claimedAmount = 0,
  userNarrative,
  extractedDocuments = [],
  timelineEvents = [],
}) {
  try {
    const response = await apiClient.post('/ai/v1/analyze-case', {
      case_id: caseId,
      title,
      issue_category: issueCategory,
      merchant_name: merchantName,
      claimed_amount: Number(claimedAmount || 0),
      user_narrative: userNarrative,
      extracted_documents: extractedDocuments,
      timeline_events: timelineEvents,
    });
    return response.data;
  } catch (error) {
    console.error(`[AI Client Error] Failed to call /ai/v1/analyze-case: ${error.message}`);

    if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      return {
        status: 'OFFLINE_FALLBACK',
        ai_mode: 'UNAVAILABLE',
        message: 'AI microservice is currently unreachable. Please start the FastAPI AI service on port 8000.',
        identified_issue: {
          category: issueCategory,
          summary: 'AI analysis pending — Python FastAPI AI service is offline.',
        },
        extracted_facts: {},
        seller_statements: [],
        evidence_observations: [],
        missing_proof: [],
        possible_inconsistencies: [],
        important_findings: [],
        rag_citations: [],
        precedents: [],
        deterministic_facts: [],
        confidence_and_verification: {
          confidence_level: 'UNAVAILABLE',
          verification_status: 'SERVICE_OFFLINE',
          disclaimer: 'Automated AI analysis could not run because the AI microservice is offline.',
        },
      };
    }

    throw error;
  }
}

async function askRightsAssistant({ question, caseContext = null, topK = 5 }) {
  const response = await apiClient.post('/ai/v1/rights-assistant', {
    question,
    case_context: caseContext,
    top_k: topK,
  });
  return response.data;
}

async function analyzeDocument({ filePath, mimeType = '', documentType = 'OTHER' }) {
  const response = await apiClient.post('/ai/v1/analyze-document', {
    file_path: filePath,
    mime_type: mimeType,
    document_type: documentType,
  });
  return response.data;
}

async function draftComplaint({ caseContext, documents = [], timelineEvents = [], lossSummary = null, draftFormat = 'CONSUMER_COMMISSION' }) {
  const response = await apiClient.post('/ai/v1/draft-complaint', {
    case_context: caseContext,
    documents,
    timeline_events: timelineEvents,
    loss_summary: lossSummary,
    draft_format: draftFormat,
  });
  return response.data;
}

async function analyzeConversation({ transcriptText, sourceChannel = 'WHATSAPP_OR_CHAT', caseContext = null }) {
  const response = await apiClient.post('/ai/v1/analyze-conversation', {
    transcript_text: transcriptText,
    source_channel: sourceChannel,
    case_context: caseContext,
  });
  return response.data;
}

async function analyzeDarkPattern({ descriptionOrText = '', screenType = 'CHECKOUT', filePath = null, mimeType = null }) {
  const response = await apiClient.post('/ai/v1/analyze-dark-pattern', {
    description_or_text: descriptionOrText,
    screen_type: screenType,
    file_path: filePath,
    mime_type: mimeType,
  });
  return response.data;
}

async function detectContradictions({ claimedAmount = 0, userNarrative = '', documents = [], timelineEvents = [], sellerResponseText = '' }) {
  const response = await apiClient.post('/ai/v1/detect-contradictions', {
    claimed_amount: Number(claimedAmount || 0),
    user_narrative: userNarrative,
    documents,
    timeline_events: timelineEvents,
    seller_response_text: sellerResponseText,
  });
  return response.data;
}

async function transcribeVoice({ transcriptText = null, languageHint = 'auto', audioBase64 = null, audioMimeType = 'audio/webm' }) {
  const response = await apiClient.post('/ai/v1/transcribe', {
    transcript_text: transcriptText,
    language_hint: languageHint,
    audio_base64: audioBase64,
    audio_mime_type: audioMimeType,
  });
  return response.data;
}

module.exports = {
  apiClient,
  checkHealth,
  analyzeCase,
  askRightsAssistant,
  analyzeDocument,
  draftComplaint,
  analyzeConversation,
  analyzeDarkPattern,
  detectContradictions,
  transcribeVoice,
};
