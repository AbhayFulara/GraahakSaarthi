import { api, extractApiError } from './api';

export const intelligenceService = {
  // --- Health ---
  async getSystemHealth() {
    try {
      const [backendRes, aiRes] = await Promise.allSettled([
        api.get('/health'),
        api.get('/ai/health'),
      ]);
      return {
        backend: backendRes.status === 'fulfilled' ? backendRes.value.data : null,
        ai: aiRes.status === 'fulfilled' ? aiRes.value.data?.data : null,
      };
    } catch {
      return { backend: null, ai: null };
    }
  },

  // --- Dashboard ---
  async getDashboard() {
    try {
      const { data } = await api.get('/dashboard');
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load consumer dashboard.'));
    }
  },

  // --- Evidence Strength Engine ---
  async getEvidenceEvaluation(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/evidence`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load evidence evaluation.'));
    }
  },

  async evaluateEvidence(caseId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/evidence/evaluate`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to run evidence evaluation.'));
    }
  },

  // --- AI Document OCR / Extraction ---
  async analyzeDocument(caseId, docId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/documents/${docId}/analyze`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to inspect document.'));
    }
  },

  // --- AI Case Analysis ---
  async analyzeCase(caseId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/analyze`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to run AI case analysis.'));
    }
  },

  // --- AI Consumer Rights Assistant (RAG) ---
  async askRightsAssistant({ question, caseId = null }) {
    try {
      const payload = { question };
      if (caseId) payload.case_id = String(caseId);
      const { data } = await api.post('/ai/rights-assistant', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Consumer Rights AI service unavailable.'));
    }
  },

  // --- AI Complaint Draft Assist ---
  async assistComplaintDraft(caseId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/draft/assist`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to generate AI complaint draft.'));
    }
  },

  // --- India Consumer Route Engine ---
  async getRouteCatalogue() {
    try {
      const { data } = await api.get('/route-engine/catalogue');
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load grievance route catalogue.'));
    }
  },

  async evaluateRoute(payload) {
    try {
      const { data } = await api.post('/route-engine/evaluate', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to evaluate grievance route.'));
    }
  },

  // --- Complaint Journey & Escalation Timeline ---
  async evaluateJourney(payload) {
    try {
      const { data } = await api.post('/journey/evaluate', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to evaluate complaint journey.'));
    }
  },

  async getCaseJourney(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/journey`);
      return data.data;
    } catch (err) {
      if (err?.response?.status === 404) return null;
      throw new Error(extractApiError(err, 'Unable to load case journey.'));
    }
  },

  async progressJourney(journeyId, patch) {
    try {
      const { data } = await api.patch(`/journey/${journeyId}/progress`, patch);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to progress journey.'));
    }
  },

  async getEscalationTimeline(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/escalation-timeline`);
      return data.data;
    } catch (err) {
      if (err?.response?.status === 404) return null;
      throw new Error(extractApiError(err, 'Unable to load escalation timeline.'));
    }
  },

  async recalculateEscalation(caseId, payload = {}) {
    try {
      const { data } = await api.post(`/cases/${caseId}/escalation/recalculate`, payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to recalculate escalation timeline.'));
    }
  },

  // --- Legal Knowledge & Versions ---
  async getLegalRules(sector) {
    try {
      const { data } = await api.get('/legal/rules', { params: sector ? { sector } : {} });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load legal rules.'));
    }
  },

  async getCurrentLegalVersions(params = {}) {
    try {
      const { data } = await api.get('/legal/versions/current', { params });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load current legal rule versions.'));
    }
  },

  async getRuleVersions(ruleId) {
    try {
      const { data } = await api.get(`/legal/rules/${ruleId}/versions`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load rule version history.'));
    }
  },

  // --- Consumer Loss Calculator ---
  async getLatestLoss(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/loss`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load financial loss assessment.'));
    }
  },

  async calculateLoss(caseId, payload) {
    try {
      const { data } = await api.post(`/cases/${caseId}/loss/calculate`, payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to calculate financial loss.'));
    }
  },

  async getLossHistory(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/loss/history`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load loss history.'));
    }
  },

  // --- What-if Case Simulator ---
  async evaluateSimulation(payload) {
    try {
      const { data } = await api.post('/simulator/evaluate', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to run simulation.'));
    }
  },

  async getCaseSimulations(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/simulations`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load saved simulations.'));
    }
  },

  // --- Commission Preparation Mode ---
  async generatePreparation(caseId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/preparation/generate`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to generate preparation package.'));
    }
  },

  async getCasePreparations(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/preparation`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load preparation packages.'));
    }
  },

  async getPreparationById(preparationId) {
    try {
      const { data } = await api.get(`/preparation/${preparationId}`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load preparation package details.'));
    }
  },

  // --- Scam / Fraud Triage ---
  async evaluateFraudTriage(payload) {
    try {
      const { data } = await api.post('/fraud-triage', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to run fraud triage.'));
    }
  },

  async getCaseFraudTriage(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/fraud-triage`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load case fraud triage records.'));
    }
  },

  async getFraudTriageById(triageId) {
    try {
      const { data } = await api.get(`/fraud-triage/${triageId}`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load fraud triage record.'));
    }
  },

  async updateFraudTriage(triageId, patch) {
    try {
      const { data } = await api.patch(`/fraud-triage/${triageId}`, patch);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to update fraud triage record.'));
    }
  },

  // --- Personalized Action Plan ---
  async getActionPlan(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/action-plan`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load action plan.'));
    }
  },

  async generateActionPlan(caseId) {
    try {
      const { data } = await api.post(`/cases/${caseId}/action-plan/generate`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to generate action plan.'));
    }
  },

  async convertActionToTask(caseId, payload) {
    try {
      const { data } = await api.post(`/cases/${caseId}/action-plan/convert-task`, payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to convert action to task.'));
    }
  },

  // --- AI Conversation, Dark Patterns, Voice & Contradictions ---
  async analyzeConversation(payload) {
    try {
      const { data } = await api.post('/ai/conversation-analyze', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to analyze conversation text.'));
    }
  },

  async analyzeDarkPattern(payload) {
    try {
      const { data } = await api.post('/ai/dark-pattern-analyze', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to analyze dark patterns.'));
    }
  },

  async transcribeVoice(payload) {
    try {
      const { data } = await api.post('/ai/transcribe', payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to process voice transcript.'));
    }
  },

  async getFindings(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/findings`);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load persisted findings.'));
    }
  },

  async detectContradictions(caseId, sellerResponseText = '') {
    try {
      const { data } = await api.post(`/cases/${caseId}/contradictions/detect`, {
        seller_response_text: sellerResponseText,
      });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to run contradiction check.'));
    }
  },

  async updateContradictionStatus(caseId, contradictionId, verificationStatus) {
    try {
      const { data } = await api.patch(`/cases/${caseId}/contradictions/${contradictionId}`, {
        verification_status: verificationStatus,
      });
      return data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to update discrepancy status.'));
    }
  },

  // --- Complaint Draft Versions & PDF / DOCX Exports ---
  async listDraftVersions(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/draft/versions`);
      return data.data;
    } catch {
      return [];
    }
  },

  async saveDraftVersion(caseId, payload) {
    try {
      const { data } = await api.post(`/cases/${caseId}/draft/versions`, payload);
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to save draft version.'));
    }
  },

  async exportDraftFile(caseId, format, draft) {
    try {
      const res = await api.post(
        `/cases/${caseId}/draft/export/${format}`,
        { draft },
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `GraahakSaarthi-Complaint-${caseId}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    } catch (err) {
      throw new Error(extractApiError(err, `Failed to export ${format.toUpperCase()} complaint.`));
    }
  },

  // --- Verified RAG Sources Search & Notifications ---
  async searchSources(params = {}) {
    try {
      const { data } = await api.get('/sources/search', { params });
      return data.data;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to search official knowledge sources.'));
    }
  },

  async getNotifications() {
    try {
      const { data } = await api.get('/notifications');
      return data.data;
    } catch {
      return [];
    }
  },

  async markNotificationRead(notifId) {
    try {
      await api.patch(`/notifications/${notifId}/read`);
    } catch {
      // Ignore
    }
  },
};
