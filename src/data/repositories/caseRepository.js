import { api, extractApiError } from '../../services/api';
import {
  mapBackendCaseToUi,
  normalizeCaseStatus,
  UI_TO_BACKEND_CATEGORY,
  UI_TO_DEFAULT_SECTOR,
} from '../../utils/mappers';
import { generateCaseReference, generateId } from './storageHelper';

function mapTimelineRow(evt) {
  return {
    id: String(evt.id),
    caseId: String(evt.case_id),
    eventType: evt.source_type || 'USER_INPUT',
    sourceType: evt.source_type || 'USER_INPUT',
    eventDate: evt.event_date ? String(evt.event_date).slice(0, 10) : '',
    title: evt.title,
    description: evt.description || '',
    documentId: evt.document_id ? String(evt.document_id) : '',
    documentName: evt.linked_document?.original_filename || '',
    isSystem: ['SYSTEM_MILESTONE', 'DOCUMENT_UPLOAD', 'EVIDENCE_EVALUATION', 'ESCALATION_ENGINE'].includes(
      evt.source_type
    ),
    createdAt: evt.created_at,
  };
}

function mapManualSourceType(eventType) {
  const upper = String(eventType || '').toUpperCase();
  if (upper === 'COMMUNICATION' || upper === 'SELLER_CONTACTED' || upper === 'SELLER_RESPONSE') {
    return 'COMMUNICATION';
  }
  if (upper === 'HEARING') return 'HEARING';
  return 'USER_INPUT';
}

function appendActivity(existingCase, summary) {
  const entry = {
    id: generateId('act'),
    summary,
    timestamp: new Date().toISOString(),
  };
  const current = Array.isArray(existingCase?.recentActivity) ? existingCase.recentActivity : [];
  return [entry, ...current].slice(0, 20);
}

export const caseRepository = {
  async listCases() {
    try {
      const { data } = await api.get('/cases', { params: { page: 1, limit: 100 } });
      const rows = Array.isArray(data?.data) ? data.data : [];
      return rows.map(mapBackendCaseToUi);
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load cases from server.'));
    }
  },

  async getCaseById(caseId) {
    try {
      const [caseRes, timelineRes] = await Promise.all([
        api.get(`/cases/${caseId}`),
        api.get(`/cases/${caseId}/timeline`, { params: { sort: 'ASC' } }).catch(() => ({ data: { data: [] } })),
      ]);
      const mapped = mapBackendCaseToUi(caseRes.data?.data);
      if (!mapped) return null;
      const timelineRows = Array.isArray(timelineRes.data?.data) ? timelineRes.data.data : [];
      mapped.timelineEvents = timelineRows.map(mapTimelineRow);
      return mapped;
    } catch (err) {
      if (err?.response?.status === 404) return null;
      throw new Error(extractApiError(err, 'Unable to load case details.'));
    }
  },

  async createCase(payload) {
    try {
      const uiCategory = payload.category || 'ecommerce_dispute';
      const backendCategory = UI_TO_BACKEND_CATEGORY[uiCategory] || 'GENERAL';
      const sector = payload.sector || UI_TO_DEFAULT_SECTOR[uiCategory] || 'ECOMMERCE';
      const referenceNumber = generateCaseReference();
      const now = new Date().toISOString();

      const extended_metadata = {
        referenceNumber,
        uiCategory,
        sector,
        productName: payload.productName || '',
        orderNumber: payload.orderNumber || '',
        purchaseDate: payload.purchaseDate || '',
        incidentDate: payload.incidentDate || '',
        requestedRemedy: payload.requestedRemedy || 'full_refund',
        requiresAttention: Boolean(payload.requiresAttention),
        nextRecommendedAction: payload.nextRecommendedAction || '',
        lossItems: [],
        complaintDraft: null,
        evidenceNotes: {},
        tracking: {
          currentStatus: 'PENDING',
          referenceNumbers: payload.orderNumber
            ? [{ id: generateId('ref'), label: 'Order / Reference No.', value: payload.orderNumber }]
            : [],
          milestones: [],
          updates: [],
          nextFollowUpDate: '',
          nextActionNote: '',
        },
        recentActivity: [
          {
            id: generateId('act'),
            summary: 'Case registered in GraahakSaarthi',
            timestamp: now,
          },
        ],
      };

      const { data } = await api.post('/cases', {
        title: payload.title || payload.productName || 'Consumer Dispute',
        issue_category: backendCategory,
        merchant_name: payload.sellerName || null,
        claimed_amount:
          payload.amountInvolved !== undefined && payload.amountInvolved !== ''
            ? Number(payload.amountInvolved)
            : 0,
        user_narrative: payload.description || payload.title || 'Consumer grievance details.',
        extended_metadata,
      });

      return mapBackendCaseToUi(data?.data);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not create consumer case.'));
    }
  },

  async updateCase(caseId, patch, activitySummary = 'Case details updated') {
    try {
      const existing = await this.getCaseById(caseId);
      if (!existing) throw new Error('Case not found.');

      const currentMeta = existing._raw?.extended_metadata || {};
      const nextMeta = { ...currentMeta };

      if (patch.category !== undefined) nextMeta.uiCategory = patch.category;
      if (patch.sector !== undefined) nextMeta.sector = patch.sector;
      if (patch.productName !== undefined) nextMeta.productName = patch.productName;
      if (patch.orderNumber !== undefined) nextMeta.orderNumber = patch.orderNumber;
      if (patch.purchaseDate !== undefined) nextMeta.purchaseDate = patch.purchaseDate;
      if (patch.incidentDate !== undefined) nextMeta.incidentDate = patch.incidentDate;
      if (patch.requestedRemedy !== undefined) nextMeta.requestedRemedy = patch.requestedRemedy;
      if (patch.requiresAttention !== undefined) nextMeta.requiresAttention = Boolean(patch.requiresAttention);
      if (patch.nextRecommendedAction !== undefined) nextMeta.nextRecommendedAction = patch.nextRecommendedAction;
      if (patch.lossItems !== undefined) nextMeta.lossItems = patch.lossItems;
      if (patch.complaintDraft !== undefined) nextMeta.complaintDraft = patch.complaintDraft;
      if (patch.evidenceNotes !== undefined) nextMeta.evidenceNotes = patch.evidenceNotes;
      if (patch.tracking !== undefined) nextMeta.tracking = patch.tracking;
      if (activitySummary) {
        nextMeta.recentActivity = appendActivity(existing, activitySummary);
      }

      const body = { extended_metadata: nextMeta };
      if (patch.title !== undefined) body.title = patch.title;
      if (patch.category !== undefined) {
        body.issue_category = UI_TO_BACKEND_CATEGORY[patch.category] || 'GENERAL';
      }
      if (patch.sellerName !== undefined) body.merchant_name = patch.sellerName || null;
      if (patch.amountInvolved !== undefined && patch.amountInvolved !== null) {
        body.claimed_amount = Number(patch.amountInvolved);
      }
      if (patch.description !== undefined) body.user_narrative = patch.description;
      if (patch.status !== undefined) body.status = normalizeCaseStatus(patch.status);

      const { data } = await api.patch(`/cases/${caseId}`, body);
      const mapped = mapBackendCaseToUi(data?.data);
      mapped.timelineEvents = existing.timelineEvents || [];
      return mapped;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to update case.'));
    }
  },

  async deleteCase(caseId) {
    try {
      await api.delete(`/cases/${caseId}`);
      return true;
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to delete case.'));
    }
  },

  async addTimelineEvent(caseId, eventPayload) {
    try {
      const body = {
        event_date: eventPayload.eventDate,
        title: eventPayload.title,
        description: eventPayload.description || null,
        source_type: mapManualSourceType(eventPayload.eventType),
      };
      if (eventPayload.documentId) {
        body.document_id = String(eventPayload.documentId);
      }
      await api.post(`/cases/${caseId}/timeline`, body);
      return this.getCaseById(caseId);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not add timeline event.'));
    }
  },

  async updateTimelineEvent(caseId, eventId, patch) {
    try {
      const body = {};
      if (patch.eventDate !== undefined) body.event_date = patch.eventDate;
      if (patch.title !== undefined) body.title = patch.title;
      if (patch.description !== undefined) body.description = patch.description || null;
      if (patch.documentId !== undefined) body.document_id = patch.documentId || null;

      await api.patch(`/cases/${caseId}/timeline/${eventId}`, body);
      return this.getCaseById(caseId);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not update timeline event.'));
    }
  },

  async deleteTimelineEvent(caseId, eventId) {
    try {
      await api.delete(`/cases/${caseId}/timeline/${eventId}`);
      return this.getCaseById(caseId);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not delete timeline event.'));
    }
  },

  async addLossItem(caseId, itemPayload) {
    const existing = await this.getCaseById(caseId);
    if (!existing) throw new Error('Case not found.');

    const newItem = {
      id: generateId('loss'),
      category: itemPayload.category || 'product_service',
      label: itemPayload.label,
      amount: Number(itemPayload.amount),
      documentId: itemPayload.documentId || '',
      documentName: itemPayload.documentName || '',
      createdAt: new Date().toISOString(),
    };

    const nextItems = [...(existing.lossItems || []), newItem];
    return this.updateCase(caseId, { lossItems: nextItems }, `Added expense: ${newItem.label}`);
  },

  async updateLossItem(caseId, itemId, patch) {
    const existing = await this.getCaseById(caseId);
    if (!existing) throw new Error('Case not found.');

    const nextItems = (existing.lossItems || []).map((item) =>
      item.id === itemId
        ? {
            ...item,
            ...patch,
            amount: patch.amount !== undefined ? Number(patch.amount) : item.amount,
          }
        : item
    );

    return this.updateCase(caseId, { lossItems: nextItems }, 'Updated financial loss item');
  },

  async deleteLossItem(caseId, itemId) {
    const existing = await this.getCaseById(caseId);
    if (!existing) throw new Error('Case not found.');

    const nextItems = (existing.lossItems || []).filter((item) => item.id !== itemId);
    return this.updateCase(caseId, { lossItems: nextItems }, 'Removed financial loss item');
  },

  async saveComplaintDraft(caseId, draft) {
    const savedDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    return this.updateCase(caseId, { complaintDraft: savedDraft }, 'Saved complaint draft');
  },

  async updateTracking(caseId, trackingPatch) {
    const existing = await this.getCaseById(caseId);
    if (!existing) throw new Error('Case not found.');

    const nextTracking = {
      ...(existing.tracking || {}),
      ...trackingPatch,
    };

    const casePatch = { tracking: nextTracking };
    if (trackingPatch.currentStatus) {
      casePatch.status = normalizeCaseStatus(trackingPatch.currentStatus);
    }
    if (trackingPatch.nextActionNote !== undefined) {
      casePatch.nextRecommendedAction = trackingPatch.nextActionNote;
    }

    return this.updateCase(caseId, casePatch, 'Updated case tracking details');
  },

  async saveEvidenceNote(caseId, docId, noteText) {
    const existing = await this.getCaseById(caseId);
    if (!existing) throw new Error('Case not found.');

    const nextNotes = {
      ...(existing.evidenceNotes || {}),
      [docId]: noteText,
    };
    return this.updateCase(caseId, { evidenceNotes: nextNotes }, null);
  },

  clearAll() {
    // No-op in backend-persisted mode
  },
};
