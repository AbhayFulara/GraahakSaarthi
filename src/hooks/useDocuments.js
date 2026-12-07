import { useCallback, useEffect, useState } from 'react';
import { documentRepository } from '../data/repositories/documentRepository';

export function useDocuments(caseId = null) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = caseId
        ? await documentRepository.listByCase(caseId)
        : await documentRepository.listAllDocuments();
      setDocuments(list);
    } catch (err) {
      setError(err.message || 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    refreshDocuments();
  }, [refreshDocuments]);

  const addDocument = useCallback(async (targetCaseId, file, metadata) => {
    const created = await documentRepository.addDocument(targetCaseId, file, metadata);
    setDocuments((prev) => [created, ...prev]);
    return created;
  }, []);

  const resolveCaseId = useCallback(
    (docId, explicitCaseId) => {
      if (explicitCaseId) return explicitCaseId;
      if (caseId) return caseId;
      const match = documents.find((d) => d.id === docId);
      return match?.caseId || null;
    },
    [caseId, documents]
  );

  const updateDocument = useCallback(
    async (docId, patch, explicitCaseId = null) => {
      const targetCaseId = resolveCaseId(docId, explicitCaseId);
      const updated = await documentRepository.updateDocumentMetadata(docId, patch, targetCaseId);
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      return updated;
    },
    [resolveCaseId]
  );

  const deleteDocument = useCallback(
    async (docId, explicitCaseId = null) => {
      const targetCaseId = resolveCaseId(docId, explicitCaseId);
      await documentRepository.deleteDocument(docId, targetCaseId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    },
    [resolveCaseId]
  );

  const getPreviewUrl = useCallback(
    async (docId, explicitCaseId = null) => {
      const targetCaseId = resolveCaseId(docId, explicitCaseId);
      return documentRepository.getDocumentPreviewUrl(docId, targetCaseId);
    },
    [resolveCaseId]
  );

  return {
    documents,
    loading,
    error,
    refreshDocuments,
    addDocument,
    updateDocument,
    deleteDocument,
    getPreviewUrl,
  };
}
