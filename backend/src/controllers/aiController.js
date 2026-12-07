const aiClient = require('../services/aiClient');
const CaseModel = require('../models/caseModel');
const DocumentModel = require('../models/documentModel');
const DocumentService = require('../services/documentService');
const TimelineModel = require('../models/timelineModel');
const LossCalculationModel = require('../models/lossCalculationModel');
const IntelligenceModel = require('../models/intelligenceModel');
const TaskModel = require('../models/taskModel');
const ActionPlanService = require('../services/actionPlanService');
const ExportService = require('../services/exportService');
const { successResponse, errorResponse } = require('../utils/response');

class AiController {
  /**
   * GET /api/ai/health
   */
  static async health(req, res) {
    const status = await aiClient.checkHealth();
    return successResponse(res, {
      statusCode: 200,
      message: status.message,
      data: status,
    });
  }

  /**
   * POST /api/ai/rights-assistant
   * Grounded CPA 2019 RAG Q&A with optional authenticated case context.
   */
  static async rightsAssistant(req, res) {
    try {
      const { question, case_id } = req.body || {};
      if (!question || typeof question !== 'string' || question.trim().length < 2) {
        return errorResponse(res, {
          statusCode: 400,
          message: 'Please provide a valid consumer rights question (minimum 2 characters).',
        });
      }

      let caseContext = null;
      if (case_id) {
        if (!req.user || !req.user.id) {
          return errorResponse(res, {
            statusCode: 401,
            message: 'Authentication required to attach a case context.',
          });
        }
        const caseItem = await CaseModel.findByIdAndUserId(String(case_id), req.user.id);
        if (!caseItem) {
          return errorResponse(res, {
            statusCode: 404,
            message: `Case with ID ${case_id} not found.`,
          });
        }
        caseContext = {
          id: String(caseItem.id),
          title: caseItem.title,
          issue_category: caseItem.issue_category,
          merchant_name: caseItem.merchant_name,
          claimed_amount: Number(caseItem.claimed_amount || 0),
          user_narrative: caseItem.user_narrative,
        };
      }

      const result = await aiClient.askRightsAssistant({
        question: question.trim(),
        caseContext,
      });

      return successResponse(res, {
        statusCode: 200,
        message: 'Consumer rights response retrieved.',
        data: result,
      });
    } catch (error) {
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        return errorResponse(res, {
          statusCode: 503,
          message: 'AI RAG microservice is currently offline. Please ensure the FastAPI service is running on port 8000.',
          error: 'AI_SERVICE_UNAVAILABLE',
        });
      }
      console.error('[AiController.rightsAssistant Error]:', error.message);
      return errorResponse(res, {
        statusCode: 500,
        message: 'Failed to process consumer rights question.',
        error: error.message,
      });
    }
  }

  /**
   * POST /api/cases/:id/analyze
   * Runs AI case intelligence & CPA 2019 RAG citations for an owned case.
   */
  static async analyzeCase(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) {
        return errorResponse(res, { statusCode: 404, message: `Case with ID ${id} not found.` });
      }

      const documents = await DocumentModel.findByCaseId(id);
      let timelineEvents = [];
      try {
        timelineEvents = await TimelineModel.findByCaseId(id);
      } catch {
        timelineEvents = [];
      }

      const analysis = await aiClient.analyzeCase({
        caseId: String(caseItem.id),
        title: caseItem.title,
        issueCategory: caseItem.issue_category,
        merchantName: caseItem.merchant_name,
        claimedAmount: caseItem.claimed_amount,
        userNarrative: caseItem.user_narrative,
        extractedDocuments: documents.map((d) => ({
          id: String(d.id),
          original_filename: d.original_filename,
          document_type: d.document_type,
          description: d.description,
          extracted_text: d.extracted_text || '',
        })),
        timelineEvents,
      });

      // Persist latest AI analysis onto extended_metadata and ai_analysis_runs / evidence_contradictions
      if (analysis && analysis.status === 'COMPLETED') {
        if (CaseModel.saveExtendedField) {
          try {
            await CaseModel.saveExtendedField(id, req.user.id, 'ai_analysis', analysis);
          } catch {
            // Non-fatal
          }
        }
        try {
          await IntelligenceModel.saveAiRun({
            caseId: id,
            userId: req.user.id,
            aiMode: analysis.ai_mode,
            modelName: analysis.model_used || null,
            outputPayload: analysis,
            citations: analysis.rag_citations || [],
          });
          if (Array.isArray(analysis.possible_inconsistencies)) {
            await IntelligenceModel.replaceContradictionsForCase(
              id,
              req.user.id,
              analysis.possible_inconsistencies
            );
          }
        } catch {
          // Non-fatal if Phase 7 tables not present in mocked tests
        }
      }

      return successResponse(res, {
        statusCode: 200,
        message: analysis.status === 'OFFLINE_FALLBACK'
          ? 'AI service offline; returned fallback status.'
          : 'AI case analysis completed.',
        data: analysis,
      });
    } catch (error) {
      console.error('[AiController.analyzeCase Error]:', error.message);
      return errorResponse(res, {
        statusCode: 500,
        message: 'Failed to run AI case analysis.',
        error: error.message,
      });
    }
  }

  /**
   * POST /api/cases/:id/documents/:docId/analyze
   * Extracts real text/entities from an uploaded PDF or image document via FastAPI.
   */
  static async analyzeDocument(req, res) {
    try {
      const { id, docId } = req.params;
      const fileInfo = await DocumentService.getDocumentFile({
        caseId: id,
        docId,
        userId: req.user.id,
      });

      const docMeta = await DocumentModel.findById(docId);
      const extraction = await aiClient.analyzeDocument({
        filePath: fileInfo.filePath,
        mimeType: fileInfo.mimeType,
        documentType: docMeta?.document_type || 'OTHER',
      });

      if (DocumentModel.saveExtractionResult) {
        try {
          await DocumentModel.saveExtractionResult(docId, id, extraction);
        } catch {
          // Non-fatal if extraction columns not migrated yet
        }
      }

      return successResponse(res, {
        statusCode: 200,
        message: 'Document inspection completed.',
        data: {
          document_id: String(docId),
          case_id: String(id),
          ...extraction,
        },
      });
    } catch (error) {
      if (error.statusCode) {
        return errorResponse(res, { statusCode: error.statusCode, message: error.message });
      }
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        return errorResponse(res, {
          statusCode: 503,
          message: 'AI document inspection service is offline. Start FastAPI on port 8000.',
          error: 'AI_SERVICE_UNAVAILABLE',
        });
      }
      console.error('[AiController.analyzeDocument Error]:', error.message);
      return errorResponse(res, {
        statusCode: 500,
        message: 'Failed to analyze document.',
        error: error.message,
      });
    }
  }

  /**
   * POST /api/cases/:id/draft/assist
   * Generates a strictly fact-grounded structured complaint draft suggestion.
   */
  static async assistDraft(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) {
        return errorResponse(res, { statusCode: 404, message: `Case with ID ${id} not found.` });
      }

      const documents = await DocumentModel.findByCaseId(id);
      let timelineEvents = [];
      let lossSummary = null;
      try {
        timelineEvents = await TimelineModel.findByCaseId(id);
      } catch {
        timelineEvents = [];
      }
      try {
        lossSummary = await LossCalculationModel.findLatestByCaseId(id);
      } catch {
        lossSummary = null;
      }

      const result = await aiClient.draftComplaint({
        caseContext: {
          id: String(caseItem.id),
          title: caseItem.title,
          issue_category: caseItem.issue_category,
          merchant_name: caseItem.merchant_name,
          claimed_amount: Number(caseItem.claimed_amount || 0),
          user_narrative: caseItem.user_narrative,
        },
        documents,
        timelineEvents,
        lossSummary,
      });

      return successResponse(res, {
        statusCode: 200,
        message: 'Fact-grounded complaint draft generated.',
        data: result,
      });
    } catch (error) {
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
        return errorResponse(res, {
          statusCode: 503,
          message: 'AI drafting service is offline. Start FastAPI on port 8000.',
          error: 'AI_SERVICE_UNAVAILABLE',
        });
      }
      console.error('[AiController.assistDraft Error]:', error.message);
      return errorResponse(res, {
        statusCode: 500,
        message: 'Failed to generate complaint draft assistance.',
        error: error.message,
      });
    }
  }

  /**
   * GET /api/cases/:id/findings
   */
  static async getFindings(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) return errorResponse(res, { statusCode: 404, message: `Case ${id} not found.` });
      const [runs, contradictions] = await Promise.all([
        IntelligenceModel.listAiRunsForCase(id, req.user.id),
        IntelligenceModel.listContradictionsForCase(id, req.user.id),
      ]);
      return successResponse(res, {
        statusCode: 200,
        message: 'Case AI findings retrieved.',
        data: { runs, contradictions },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to retrieve findings.', error: error.message });
    }
  }

  /**
   * POST /api/cases/:id/contradictions/detect
   */
  static async detectContradictions(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) return errorResponse(res, { statusCode: 404, message: `Case ${id} not found.` });

      const documents = await DocumentModel.findByCaseId(id);
      const timelineEvents = await TimelineModel.findByCaseId(id).catch(() => []);
      const sellerResponseText = req.body?.seller_response_text || '';

      const result = await aiClient.detectContradictions({
        claimedAmount: caseItem.claimed_amount,
        userNarrative: caseItem.user_narrative,
        documents,
        timelineEvents,
        sellerResponseText,
      });

      const saved = await IntelligenceModel.replaceContradictionsForCase(
        id,
        req.user.id,
        result.contradictions || []
      );
      return successResponse(res, {
        statusCode: 200,
        message: 'Contradiction check completed.',
        data: { contradictions: saved, disclaimer: result.disclaimer },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to run contradiction detection.', error: error.message });
    }
  }

  /**
   * PATCH /api/cases/:id/contradictions/:cId
   */
  static async updateContradiction(req, res) {
    try {
      const { id, cId } = req.params;
      const { verification_status } = req.body || {};
      if (!['UNVERIFIED', 'CONFIRMED_BY_USER', 'DISMISSED'].includes(verification_status)) {
        return errorResponse(res, { statusCode: 400, message: 'Invalid verification_status.' });
      }
      const ok = await IntelligenceModel.updateContradictionStatus(cId, id, req.user.id, verification_status);
      if (!ok) return errorResponse(res, { statusCode: 404, message: 'Contradiction record not found.' });
      return successResponse(res, { statusCode: 200, message: 'Contradiction status updated.' });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to update contradiction.', error: error.message });
    }
  }

  /**
   * POST /api/ai/conversation-analyze
   */
  static async analyzeConversation(req, res) {
    try {
      const { transcript_text, source_channel, case_id } = req.body || {};
      if (!transcript_text || typeof transcript_text !== 'string' || transcript_text.trim().length < 5) {
        return errorResponse(res, { statusCode: 400, message: 'Please provide conversation text (min 5 characters).' });
      }
      let caseContext = null;
      if (case_id && req.user?.id) {
        const c = await CaseModel.findByIdAndUserId(case_id, req.user.id);
        if (!c) return errorResponse(res, { statusCode: 404, message: `Case ${case_id} not found.` });
        caseContext = { id: String(c.id), title: c.title, merchant_name: c.merchant_name };
      }
      const result = await aiClient.analyzeConversation({
        transcriptText: transcript_text,
        sourceChannel: source_channel || 'WHATSAPP_OR_CHAT',
        caseContext,
      });
      return successResponse(res, { statusCode: 200, message: 'Conversation evidence analyzed.', data: result });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Conversation analysis failed.', error: error.message });
    }
  }

  /**
   * POST /api/ai/dark-pattern-analyze
   */
  static async analyzeDarkPattern(req, res) {
    try {
      const { description_or_text, screen_type, case_id, document_id } = req.body || {};
      let filePath = null;
      let mimeType = null;
      if (case_id && document_id && req.user?.id) {
        const fileInfo = await DocumentService.getDocumentFile({
          caseId: case_id,
          docId: document_id,
          userId: req.user.id,
        });
        filePath = fileInfo.filePath;
        mimeType = fileInfo.mimeType;
      }
      const result = await aiClient.analyzeDarkPattern({
        descriptionOrText: description_or_text || '',
        screenType: screen_type || 'CHECKOUT',
        filePath,
        mimeType,
      });
      return successResponse(res, { statusCode: 200, message: 'Dark-pattern assessment completed.', data: result });
    } catch (error) {
      return errorResponse(res, { statusCode: error.statusCode || 500, message: error.message || 'Dark-pattern analysis failed.' });
    }
  }

  /**
   * POST /api/ai/transcribe
   */
  static async transcribeVoice(req, res) {
    try {
      const { transcript_text, language_hint, audio_base64, audio_mime_type } = req.body || {};
      const result = await aiClient.transcribeVoice({
        transcriptText: transcript_text || null,
        languageHint: language_hint || 'auto',
        audioBase64: audio_base64 || null,
        audioMimeType: audio_mime_type || 'audio/webm',
      });
      return successResponse(res, { statusCode: 200, message: 'Voice intake processed.', data: result });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Voice processing failed.', error: error.message });
    }
  }

  /**
   * GET /api/cases/:id/action-plan
   */
  static async getActionPlan(req, res) {
    try {
      const { id } = req.params;
      const plan = await IntelligenceModel.getLatestActionPlan(id, req.user.id);
      if (!plan) {
        const generated = await ActionPlanService.generateForCase(id, req.user.id);
        return successResponse(res, { statusCode: 200, message: 'Action plan generated.', data: generated });
      }
      return successResponse(res, { statusCode: 200, message: 'Action plan retrieved.', data: plan });
    } catch (error) {
      return errorResponse(res, { statusCode: error.statusCode || 500, message: error.message });
    }
  }

  /**
   * POST /api/cases/:id/action-plan/generate
   */
  static async generateActionPlan(req, res) {
    try {
      const { id } = req.params;
      const plan = await ActionPlanService.generateForCase(id, req.user.id);
      return successResponse(res, { statusCode: 200, message: 'Personalized action plan updated.', data: plan });
    } catch (error) {
      return errorResponse(res, { statusCode: error.statusCode || 500, message: error.message });
    }
  }

  /**
   * POST /api/cases/:id/action-plan/convert-task
   */
  static async convertActionToTask(req, res) {
    try {
      const { id } = req.params;
      const { title, why_recommended, due_date } = req.body || {};
      if (!title || typeof title !== 'string' || !title.trim()) {
        return errorResponse(res, { statusCode: 400, message: 'Task title is required.' });
      }
      const task = await TaskModel.createTask({
        case_id: id,
        user_id: req.user.id,
        title: title.trim(),
        due_date: due_date || null,
        notes: why_recommended || null,
      });
      return successResponse(res, { statusCode: 201, message: 'Action converted into follow-up task.', data: task });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Could not convert action to task.', error: error.message });
    }
  }

  /**
   * GET /api/cases/:id/draft/versions & POST /api/cases/:id/draft/versions
   */
  static async listDraftVersions(req, res) {
    try {
      const { id } = req.params;
      const versions = await IntelligenceModel.listDraftVersions(id, req.user.id);
      return successResponse(res, { statusCode: 200, message: 'Draft versions retrieved.', data: versions });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Could not retrieve draft versions.', error: error.message });
    }
  }

  static async saveDraftVersion(req, res) {
    try {
      const { id } = req.params;
      const { draft_format, draft, user_confirmed_facts } = req.body || {};
      const saved = await IntelligenceModel.saveDraftVersion({
        caseId: id,
        userId: req.user.id,
        draftFormat: draft_format || 'CONSUMER_COMMISSION',
        draftPayload: draft || {},
        userConfirmedFacts: Boolean(user_confirmed_facts),
      });
      return successResponse(res, { statusCode: 201, message: 'Draft version saved.', data: saved });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Could not save draft version.', error: error.message });
    }
  }

  /**
   * POST /api/cases/:id/draft/export/pdf & /docx
   */
  static async exportDraftPdf(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) return errorResponse(res, { statusCode: 404, message: `Case ${id} not found.` });
      const draft = req.body?.draft || caseItem.extended_metadata?.complaintDraft || {};
      const buf = await ExportService.generatePdfBuffer({ draft, caseItem });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="GraahakSaarthi-Complaint-${id}.pdf"`);
      return res.send(buf);
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to export PDF.', error: error.message });
    }
  }

  static async exportDraftDocx(req, res) {
    try {
      const { id } = req.params;
      const caseItem = await CaseModel.findByIdAndUserId(id, req.user.id);
      if (!caseItem) return errorResponse(res, { statusCode: 404, message: `Case ${id} not found.` });
      const draft = req.body?.draft || caseItem.extended_metadata?.complaintDraft || {};
      const buf = await ExportService.generateDocxBuffer({ draft, caseItem });
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader('Content-Disposition', `attachment; filename="GraahakSaarthi-Complaint-${id}.docx"`);
      return res.send(buf);
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to export DOCX.', error: error.message });
    }
  }

  /**
   * GET /api/sources/search
   */
  static async searchSources(req, res) {
    try {
      const { q = '', sector = '' } = req.query || {};
      const registry = await IntelligenceModel.searchRagSources({ q, sector });
      let ragHits = [];
      if (q && String(q).trim().length >= 2) {
        try {
          const ragRes = await aiClient.askRightsAssistant({ question: String(q).trim(), topK: 5 });
          ragHits = ragRes.citations || [];
        } catch {
          ragHits = [];
        }
      }
      return successResponse(res, {
        statusCode: 200,
        message: 'Verified official knowledge sources retrieved.',
        data: { registry, rag_citations: ragHits },
      });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to search knowledge sources.', error: error.message });
    }
  }

  /**
   * GET /api/notifications & PATCH /api/notifications/:id/read
   */
  static async listNotifications(req, res) {
    try {
      const items = await IntelligenceModel.listNotifications(req.user.id);
      return successResponse(res, { statusCode: 200, message: 'Notifications retrieved.', data: items });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to fetch notifications.', error: error.message });
    }
  }

  static async markNotificationRead(req, res) {
    try {
      const ok = await IntelligenceModel.markNotificationRead(req.params.notifId, req.user.id);
      if (!ok) return errorResponse(res, { statusCode: 404, message: 'Notification not found.' });
      return successResponse(res, { statusCode: 200, message: 'Notification marked read.' });
    } catch (error) {
      return errorResponse(res, { statusCode: 500, message: 'Failed to update notification.', error: error.message });
    }
  }
}

module.exports = AiController;
