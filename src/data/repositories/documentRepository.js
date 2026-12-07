import { api, extractApiError } from '../../services/api';
import { normalizeDocType } from '../../utils/mappers';

function mapBackendDocToUi(raw) {
  return {
    id: String(raw.id),
    caseId: String(raw.case_id),
    fileName: raw.original_filename,
    storedFilename: raw.stored_filename,
    fileSize: Number(raw.file_size || 0),
    mimeType: raw.mime_type || 'application/octet-stream',
    documentType: raw.document_type || 'OTHER',
    notes: raw.description || '',
    storageMode: 'mysql+disk',
    extractionStatus: raw.extraction_status || 'pending',
    extractedText: raw.extracted_text || '',
    classification: 'UNVERIFIED',
    createdAt: raw.created_at,
  };
}

export const documentRepository = {
  async listAllDocuments() {
    try {
      const { data: casesRes } = await api.get('/cases', { params: { page: 1, limit: 100 } });
      const cases = Array.isArray(casesRes?.data) ? casesRes.data : [];
      if (cases.length === 0) return [];

      const results = await Promise.all(
        cases.map((c) =>
          api
            .get(`/cases/${c.id}/documents`)
            .then((res) => (Array.isArray(res.data?.data) ? res.data.data : []))
            .catch(() => [])
        )
      );

      return results
        .flat()
        .map(mapBackendDocToUi)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load documents.'));
    }
  },

  async listByCase(caseId) {
    try {
      const { data } = await api.get(`/cases/${caseId}/documents`);
      const rows = Array.isArray(data?.data) ? data.data : [];
      return rows
        .map(mapBackendDocToUi)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } catch (err) {
      throw new Error(extractApiError(err, 'Unable to load case documents.'));
    }
  },

  async addDocument(caseId, file, metadata = {}) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('document_type', normalizeDocType(metadata.documentType));
      if (metadata.notes && metadata.notes.trim()) {
        formData.append('description', metadata.notes.trim().slice(0, 255));
      }

      const { data } = await api.post(`/cases/${caseId}/documents`, formData);
      return mapBackendDocToUi(data?.data);
    } catch (err) {
      throw new Error(extractApiError(err, `Could not upload "${file.name}".`));
    }
  },

  async updateDocumentMetadata(docId, patch, caseId) {
    try {
      if (!caseId) throw new Error('Case ID is required to update document.');
      const body = {};
      if (patch.documentType !== undefined) body.document_type = normalizeDocType(patch.documentType);
      if (patch.notes !== undefined) body.description = patch.notes ? patch.notes.slice(0, 255) : null;

      const { data } = await api.patch(`/cases/${caseId}/documents/${docId}`, body);
      return mapBackendDocToUi(data?.data);
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not update document metadata.'));
    }
  },

  async getDocumentPreviewUrl(docId, caseId) {
    try {
      if (!caseId) return null;
      const response = await api.get(`/cases/${caseId}/documents/${docId}/file`, {
        responseType: 'blob',
      });
      return URL.createObjectURL(response.data);
    } catch {
      return null;
    }
  },

  async deleteDocument(docId, caseId) {
    try {
      if (!caseId) throw new Error('Case ID is required to delete document.');
      await api.delete(`/cases/${caseId}/documents/${docId}`);
      return true;
    } catch (err) {
      throw new Error(extractApiError(err, 'Could not delete document.'));
    }
  },

  async deleteByCase() {
    // Cascade handled on backend when deleting a case
    return true;
  },

  async clearAll() {
    // No-op in backend-persisted mode
  },
};
